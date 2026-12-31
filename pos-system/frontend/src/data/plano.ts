// Plano de mesas: reglas para agregarlas, moverlas y agruparlas por zonas. El servidor las vuelve a revisar (validate.ts).
export interface Table {
  id: number;
  name: string;
  zone: string;
  col: number;
  row: number;
}
export const COLS = 6;
export const ROWS = 20;
export const MAX_TABLES = 100;

/** Mientras se edita, la zona se reconoce por `key`: así se puede cambiar su nombre sin perder sus mesas. */
export interface Zone { key: number; name: string }
export interface DraftTable { id: number; name: string; zone: number; col: number; row: number }
export interface Draft { base: Table[]; zones: Zone[]; tables: DraftTable[] }

export const zonesOf = (tables: { zone: string }[]) => [...new Set(tables.map((t) => t.zone))];
export const byPlace = (a: { row: number; col: number }, b: { row: number; col: number }) => a.row - b.row || a.col - b.col;

/** "Mesa 12" se dibuja como "12". Otros nombres se dejan completos. */
export const shortName = (name: string) => /^mesa\s+(\S{1,4})$/i.exec(name)?.[1] ?? name;

export function startDraft(base: Table[]): Draft {
  const names = zonesOf(base);
  const zones = (names.length ? names : ["Salón"]).map((name, key) => ({ key, name }));
  return { base, zones, tables: base.map((t) => ({ ...t, zone: names.indexOf(t.zone) })) };
}

export const tableAt = (d: Draft, zone: number, col: number, row: number) =>
  d.tables.find((t) => t.zone === zone && t.col === col && t.row === row);

/** Filas que se dibujan: siempre queda una libre abajo para seguir agregando. */
export const rowsOf = (d: Draft, zone: number) =>
  Math.min(ROWS, Math.max(4, ...d.tables.filter((t) => t.zone === zone).map((t) => t.row + 2)));

export function addTable(d: Draft, zone: number, col: number, row: number): Draft {
  if (d.tables.length >= MAX_TABLES || tableAt(d, zone, col, row)) return d;
  // El número interno no se reutiliza: una cuenta vieja no puede caer en una mesa nueva.
  const id = Math.max(0, ...d.tables.map((t) => t.id), ...d.base.map((t) => t.id)) + 1;
  const used = new Set(d.tables.map((t) => t.name.trim().toLowerCase()));
  let n = 1;
  while (used.has(`mesa ${n}`)) n++;
  return { ...d, tables: [...d.tables, { id, name: `Mesa ${n}`, zone, col, row }] };
}

/** Mueve una mesa. Si el lugar está ocupado, las dos se cambian de puesto. */
export function placeTable(d: Draft, id: number, col: number, row: number): Draft {
  const t = d.tables.find((x) => x.id === id);
  if (!t || col < 0 || row < 0 || col >= COLS || row >= ROWS) return d;
  const other = tableAt(d, t.zone, col, row);
  return {
    ...d,
    tables: d.tables.map((x) => (x.id === id ? { ...x, col, row } : x.id === other?.id ? { ...x, col: t.col, row: t.row } : x)),
  };
}

/** Pasa la mesa al primer lugar libre de otra zona. */
export function sendToZone(d: Draft, id: number, zone: number): Draft {
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      if (!tableAt(d, zone, col, row)) return { ...d, tables: d.tables.map((t) => (t.id === id ? { ...t, zone, col, row } : t)) };
    }
  }
  return d;
}

export function addZone(d: Draft): Draft {
  const used = new Set(d.zones.map((z) => z.name.trim().toLowerCase()));
  let n = d.zones.length + 1;
  while (used.has(`zona ${n}`)) n++;
  return { ...d, zones: [...d.zones, { key: Math.max(...d.zones.map((z) => z.key)) + 1, name: `Zona ${n}` }] };
}

/** Plano listo para guardar. Falla con un mensaje claro si falta algo. Las zonas sin mesas no se guardan. */
export function finishDraft(d: Draft): Table[] {
  const zones = d.zones.filter((z) => d.tables.some((t) => t.zone === z.key)).map((z) => ({ ...z, name: z.name.trim() }));
  const repeated = (names: string[]) => names.find((n, i) => names.findIndex((x) => x.toLowerCase() === n.toLowerCase()) !== i);
  const tables = zones.flatMap((z) =>
    d.tables.filter((t) => t.zone === z.key).sort(byPlace).map(({ id, name, col, row }) => ({ id, name: name.trim(), zone: z.name, col, row })));
  if (!tables.length) throw new Error("Debe quedar al menos una mesa");
  if (zones.some((z) => !z.name)) throw new Error("Escribe el nombre de la zona");
  if (tables.some((t) => !t.name)) throw new Error("Hay una mesa sin nombre");
  const zone = repeated(zones.map((z) => z.name)), table = repeated(tables.map((t) => t.name));
  if (zone) throw new Error(`Hay dos zonas llamadas "${zone}"`);
  if (table) throw new Error(`Hay dos mesas llamadas "${table}"`);
  return tables;
}
