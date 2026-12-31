// Las pruebas corren en Node, que no trae localStorage. La zona horaria es la del restaurante.
process.env.TZ = "America/Bogota";

let data = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => data.get(k) ?? null,
  setItem: (k: string, v: string) => void data.set(k, String(v)),
  removeItem: (k: string) => void data.delete(k),
};
export const BRANCH = "11111111-1111-4111-8111-111111111111";

/** Simula el servidor: guarda documentos con versión, como el de verdad. */
export class FakeServer {
  seq = 0;
  docs: Record<string, { version: number; data: any; seq: number }> = {};
  sales: any[] = [];
  applied = new Map<string, number>();
  online = true;
  loseReply = false;
  requests = 0;
  handle(body: any) {
    const results = body.ops.map((o: any) => {
      if (this.applied.has(o.id)) return { id: o.id, status: "ok", version: this.applied.get(o.id) };
      const id = `${o.kind}/${o.key}`;
      const cur = this.docs[id];
      if ((cur?.version ?? 0) !== o.version) return { id: o.id, status: "conflict" };
      this.docs[id] = { version: o.version + 1, data: o.data, seq: ++this.seq };
      this.applied.set(o.id, o.version + 1);
      return { id: o.id, status: "ok", version: o.version + 1 };
    });
    const saleResults = body.sales.map((s: any) => {
      const old = this.sales.find((x) => x.uid === s.uid);
      if (old && old.total !== s.total) return { uid: s.uid, status: "rejected", error: "Ya se cobró" };
      if (!old) this.sales.push({ ...s, seq: ++this.seq });
      return { uid: s.uid, status: "ok" };
    });
    const conflicts = new Set(body.ops.filter((_: any, i: number) => results[i].status === "conflict").map((o: any) => `${o.kind}/${o.key}`));
    return {
      seq: this.seq, businessVersion: 1, results, saleResults,
      docs: Object.entries(this.docs).filter(([id, d]) => d.seq > body.since || conflicts.has(id)).map(([id, d]) => ({ kind: id.split("/")[0], key: id.split("/").slice(1).join("/"), version: d.version, data: d.data })),
      sales: this.sales.filter((s) => s.seq > body.since),
    };
  }
}
export let server = new FakeServer();
(globalThis as any).fetch = async (_url: string, init: any) => {
  if (!server.online) throw new TypeError("sin red");
  server.requests++;
  const reply = server.handle(JSON.parse(init.body));
  if (server.loseReply) { server.loseReply = false; throw new TypeError("se cortó"); }
  return { ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(reply)) };
};

export function signIn(currency = { currency: "COP", decimals: 0 }) {
  localStorage.setItem("mesavia-profile", JSON.stringify({
    user: { id: "u", username: "ana", name: "Ana", role: "admin", mustChangePassword: false },
    business: { name: "Prueba", ...currency, taxRate: 0, version: 1 },
    branches: [{ id: BRANCH, name: "Centro", tables: Array.from({ length: 8 }, (_, i) => ({ id: i + 1, name: `Mesa ${i + 1}`, zone: "Salón", col: i % 4, row: Math.floor(i / 4) })) }],
  }));
}
export function reset() {
  data = new Map();
  server = new FakeServer();
  signIn();
}
/** Cambia de equipo: cada uno tiene su propia memoria y comparten el servidor. */
const devices = new Map<string, Map<string, string>>();
let current = "A";
export function device(name: string) {
  devices.set(current, data);
  current = name;
  data = devices.get(name) ?? new Map();
  if (!data.size) signIn();
}
export const newDevices = () => { devices.clear(); current = "A"; };
