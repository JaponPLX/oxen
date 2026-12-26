// Las pruebas corren en Node, que no trae localStorage. La zona horaria es la del restaurante.
process.env.TZ = "America/Bogota";

const data = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => data.get(k) ?? null,
  setItem: (k: string, v: string) => void data.set(k, String(v)),
  removeItem: (k: string) => void data.delete(k),
};
export const clearStorage = () => data.clear();
