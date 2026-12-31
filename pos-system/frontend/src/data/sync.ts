// Datos de la sucursal compartidos entre equipos.
// Cada cambio se guarda primero en este equipo, así que la caja sigue funcionando sin internet, y luego se envía.
// El servidor manda: si dos equipos cambian lo mismo, aquí se combinan los dos cambios sobre la versión del servidor.
import { api, ApiError, getBranch, getProfile, setProfile, type Profile } from "./session.ts";
import { loadMenu } from "./menu.ts";
import type { Order, OrderItem } from "./store.ts";

export type Kind = "table" | "delivery" | "customer" | "expense";
type Doc = Record<string, any> | null;
interface Op { id: string; kind: Kind; key: string; version: number; data: Doc; reason?: string; ref?: string }
interface Entry { v: number; base: Doc; data: Doc; reason?: string; ref?: string; op?: Op }
export interface Notice { id: string; text: string }
interface State {
  seq: number;
  docs: Record<string, Entry>;
  sales: Record<string, Order>;
  outbox: Order[];
  notices: Notice[];
}

const SYNC_MS = 3000;

/** UUID v4. No usa crypto.randomUUID() porque solo existe en HTTPS y en localhost. */
export function newUid(): string {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const hex = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
}

// ── Guardado en este equipo ──
const dbKey = (branchId: string) => `mesavia-db-${branchId}`;
function load(branchId = getBranch()?.id ?? "ninguna"): State {
  try {
    const s = JSON.parse(localStorage.getItem(dbKey(branchId)) || "null");
    if (s) return s;
  } catch { /* dato dañado: se vuelve a pedir al servidor */ }
  return { seq: 0, docs: {}, sales: {}, outbox: [], notices: [] };
}
function save(s: State, branchId = getBranch()?.id ?? "ninguna"): void {
  localStorage.setItem(dbKey(branchId), JSON.stringify(s));
  notify();
}

// ── Aviso a las pantallas ──
let version = 0;
let connected = true;
const listeners = new Set<() => void>();
const notify = () => { version++; listeners.forEach((l) => l()); };
export const subscribe = (fn: () => void) => { listeners.add(fn); return () => void listeners.delete(fn); };
export const getVersion = () => version;
export const isConnected = () => connected;

// ── Lectura y cambios ──
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const dirty = (e: Entry) => !same(e.data, e.base);

export function readDocs<T>(kind: Kind): Record<string, T> {
  const out: Record<string, T> = {};
  for (const [k, e] of Object.entries(load().docs)) if (e.data && k.startsWith(`${kind}/`)) out[k.slice(kind.length + 1)] = e.data as T;
  return out;
}

export function putDoc(kind: Kind, key: string | number, data: Doc, why: { reason?: string; ref?: string } = {}): void {
  const s = load();
  const id = `${kind}/${key}`;
  const e: Entry = s.docs[id] ?? { v: 0, base: null, data: null };
  e.data = data && JSON.parse(JSON.stringify(data));
  if (why.reason) {
    e.reason = why.reason;
    e.ref = why.ref;
    // Lo que se había traído a esta mesa sin enviarse aún sigue el mismo camino que la mesa.
    for (const other of Object.values(s.docs)) {
      if (other !== e && other.reason === "moved" && other.ref === id && dirty(other)) {
        Object.assign(other, { reason: why.reason, ref: why.ref, op: undefined });
      }
    }
  }
  s.docs[id] = e;
  if (!e.data && !e.base && !e.op) delete s.docs[id];
  save(s);
  void syncNow();
}

export function addSale(order: Order): void {
  const s = load();
  s.outbox.push(order);
  save(s);
  void syncNow();
}
export function openSales(): Order[] {
  const s = load();
  const waiting = s.outbox.filter((o) => !s.sales[o.uid!]);
  return [...Object.values(s.sales), ...waiting].sort((a, b) => a.timestamp.localeCompare(b.timestamp));
}
export function storeSale(order: Order): void {
  const s = load();
  s.sales[order.uid!] = order;
  save(s);
}

export function pendingCount(branchId?: string): number {
  const s = load(branchId);
  return s.outbox.length + Object.values(s.docs).filter(dirty).length;
}
/** Cambios sin enviar en cualquier sucursal guardada en este equipo. */
export const allPending = () =>
  (getProfile()?.branches ?? []).reduce((n, b) => n + pendingCount(b.id), 0);
export const getNotices = () => load().notices;
export function dismissNotice(id: string): void {
  const s = load();
  s.notices = s.notices.filter((n) => n.id !== id);
  save(s);
}
/** Borra de este equipo los datos de ventas y clientes. */
export function clearLocalData(): void {
  for (const b of getProfile()?.branches ?? []) localStorage.removeItem(dbKey(b.id));
}

// ── Combinar cambios de dos equipos ──
export function mergeDoc(kind: Kind, base: Doc, local: Doc, server: Doc): Doc {
  if (kind === "table") {
    // Se suman las diferencias: lo que agregó cada equipo se conserva y lo que se cobró se descuenta.
    const count = (d: Doc) => new Map<number, number>((d?.items ?? []).map((i: OrderItem) => [i.productId, i.quantity]));
    const [b, l, s] = [count(base), count(local), count(server)];
    const names = new Map<number, OrderItem>([...(local?.items ?? []), ...(server?.items ?? [])].map((i: OrderItem) => [i.productId, i]));
    const items = [...names.values()]
      .map((i) => ({ ...i, quantity: (s.get(i.productId) ?? 0) + (l.get(i.productId) ?? 0) - (b.get(i.productId) ?? 0) }))
      .filter((i) => i.quantity > 0);
    if (!items.length) return null;
    const head = server ?? local ?? {};
    // Si un equipo ya cobró, lo que queda es una cuenta nueva.
    return { ...head, items, saleUid: server && local ? server.saleUid : newUid() };
  }
  if (!local || !server) return server;
  const rank: Record<string, number> = { preparacion: 0, en_camino: 1, cancelado: 2, entregado: 3 };
  const mine = Object.fromEntries(Object.entries(local).filter(([k, v]) => !same(v, base?.[k])));
  const merged = { ...server, ...mine };
  if (kind === "delivery" && rank[server.status] >= rank[local.status]) merged.status = server.status;
  return kind === "expense" ? server : merged;
}

// ── Envío y recepción ──
let running: Promise<void> | null = null;
let again = false;

export function syncNow(): Promise<void> {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    try {
      do {
        again = false;
        await exchange();
      } while (again);
      if (!connected) { connected = true; notify(); }
    } catch (e) {
      // Pudo cambiar el acceso a la sucursal: se vuelve a preguntar qué puede ver esta persona.
      if (e instanceof ApiError && e.status === 403) await api<Profile>("/auth/me").then((p) => { setProfile(p); notify(); }, () => undefined);
      if (connected && !(e instanceof ApiError && e.status === 401)) { connected = false; notify(); }
    } finally {
      running = null;
    }
  })();
  return running;
}

async function exchange(): Promise<void> {
  const branchId = getBranch()?.id;
  if (!branchId || !getProfile()) return;
  const s = load(branchId);
  const ops: Op[] = [];
  let changed = false;
  for (const [id, e] of Object.entries(s.docs)) {
    if (!e.op && dirty(e)) {
      const cut = id.indexOf("/");
      e.op = { id: newUid(), kind: id.slice(0, cut) as Kind, key: id.slice(cut + 1), version: e.v, data: e.data, reason: e.reason, ref: e.ref };
      changed = true;
    }
    if (e.op && ops.length < 200) ops.push(e.op);
  }
  // El envío queda guardado antes de salir: si se corta, se repite idéntico y el servidor lo reconoce.
  if (changed) localStorage.setItem(dbKey(branchId), JSON.stringify(s));
  const sales = s.outbox.slice(0, 100);
  const r = await api(`/branches/${branchId}/sync`, "POST", { since: s.seq, sales, ops });
  apply(branchId, r);
  if (Object.values(load(branchId).docs).some(dirty) || load(branchId).outbox.length) again = true;

  const profile = getProfile();
  if (profile && r.businessVersion !== profile.business.version) {
    await loadMenu();
    setProfile(await api<Profile>("/auth/me"));
    notify();
  }
}

function apply(branchId: string, r: any): void {
  const s = load(branchId); // pudo cambiar mientras se esperaba la respuesta
  const before = JSON.stringify(s);
  const notice = (text: string) => s.notices.push({ id: newUid(), text });

  for (const x of r.saleResults) {
    const sale = s.outbox.find((o) => o.uid === x.uid);
    if (sale && x.status === "rejected") notice(`Venta ${sale.id}: ${x.error}`);
    s.outbox = s.outbox.filter((o) => o.uid !== x.uid);
  }
  for (const x of r.results) {
    const e = Object.values(s.docs).find((d) => d.op?.id === x.id);
    if (!e) continue;
    const op = e.op!;
    delete e.op;
    if (x.status === "ok") {
      e.v = x.version;
      e.base = op.data;
    } else if (x.status === "rejected") {
      e.data = e.base;
      notice(x.error);
    }
    if (!dirty(e)) { delete e.reason; delete e.ref; }
  }
  for (const d of r.docs) {
    const id = `${d.kind}/${d.key}`;
    const e = s.docs[id];
    if (!e) {
      s.docs[id] = { v: d.version, base: d.data, data: d.data };
    } else if (d.version > e.v) {
      e.data = dirty(e) ? mergeDoc(d.kind, e.base, e.data, d.data) : d.data;
      e.v = d.version;
      e.base = d.data;
      delete e.op;
      if (!dirty(e)) { delete e.reason; delete e.ref; }
    }
  }
  for (const [id, e] of Object.entries(s.docs)) if (!e.data && !e.base && !e.op) delete s.docs[id];
  for (const sale of r.sales) {
    if (sale.closed) delete s.sales[sale.uid];
    else s.sales[sale.uid] = sale;
  }
  s.seq = r.seq;
  if (JSON.stringify(s) !== before) save(s, branchId);
}

/** Envía todo lo pendiente. Falla si no se pudo: se usa antes de cerrar la caja o devolver una venta. */
export async function flushAll(): Promise<void> {
  await syncNow();
  if (pendingCount()) await syncNow();
  if (!connected) throw new ApiError(0, "Sin conexión: esto necesita internet");
  if (pendingCount()) throw new ApiError(0, "Aún hay cambios sin enviar. Intenta de nuevo en unos segundos");
}

let timer: ReturnType<typeof setInterval> | undefined;
export function startSync(): void {
  if (timer) return;
  timer = setInterval(() => void syncNow(), SYNC_MS);
  window.addEventListener("online", () => void syncNow());
  window.addEventListener("storage", notify); // otra pestaña del mismo equipo
  void syncNow();
}
export function stopSync(): void {
  clearInterval(timer);
  timer = undefined;
}
