// Envía una copia de cada venta a la API, que la guarda en PostgreSQL.
// La venta se guarda primero en el navegador, así que la caja sigue funcionando sin internet.
// Lo que no se pudo enviar queda en una cola y se reintenta.
import type { Order } from "./store.ts";

const OUTBOX_KEY = "oxen-sales-outbox";
const REJECTED_KEY = "oxen-sales-rejected";
const RETRY_MS = 15_000;

// Los datos del cliente para la factura (`dian`) no se envían.
export type SalePayload = Omit<Order, "dian" | "uid"> & { uid: string };

let apiUrl: string | null = null;
let sending = false;

function readList(key: string): SalePayload[] {
  try {
    return JSON.parse(localStorage.getItem(key) || "[]");
  } catch {
    return [];
  }
}

export const getPendingSales = () => readList(OUTBOX_KEY);
export const getRejectedSales = () => readList(REJECTED_KEY);

/** Deja la venta en la cola. Si ya estaba, la reemplaza por su estado más reciente. */
export function queueSale(order: Order): void {
  if (!apiUrl || !order.uid) return;
  const { dian, ...sale } = order;
  const others = getPendingSales().filter((s) => s.uid !== order.uid);
  localStorage.setItem(OUTBOX_KEY, JSON.stringify([...others, sale]));
  void flushSales();
}

/** Quita de la cola solo la versión enviada: si cambió mientras tanto, se vuelve a enviar. */
function removeSent(sent: SalePayload): void {
  const sentJson = JSON.stringify(sent);
  const rest = getPendingSales().filter((s) => JSON.stringify(s) !== sentJson);
  localStorage.setItem(OUTBOX_KEY, JSON.stringify(rest));
}

export async function flushSales(): Promise<void> {
  if (!apiUrl || sending) return;
  sending = true;
  try {
    let next = getPendingSales()[0];
    while (next) {
      const res = await fetch(`${apiUrl}/sales/${next.uid}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(next),
      });
      if (res.status === 400) {
        // Reintentar no la arregla: se aparta para revisarla y no bloquea a las demás.
        localStorage.setItem(REJECTED_KEY, JSON.stringify([...getRejectedSales(), next]));
      } else if (!res.ok) {
        return;
      }
      removeSent(next);
      next = getPendingSales()[0];
    }
  } catch {
    // Sin conexión: la cola queda guardada para el próximo intento.
  } finally {
    sending = false;
  }
}

export function setSalesApi(url: string | null): void {
  apiUrl = url;
}

export function startSalesSync(url: string): void {
  setSalesApi(url);
  window.addEventListener("online", () => void flushSales());
  setInterval(() => void flushSales(), RETRY_MS);
  void flushSales();
}
