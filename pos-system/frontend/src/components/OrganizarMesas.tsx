// Plano de mesas que arma el dueño: tocar un espacio vacío agrega una mesa y arrastrarla la mueve.
import React, { useRef, useState } from "react";
import { Alert, Box, Button, MenuItem, TextField, Typography, useMediaQuery } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import { api, getBranch, getProfile, setProfile, type Profile } from "../data/session";
import { getActiveTableOrders } from "../data/store";
import { syncNow } from "../data/sync";
import { addTable, addZone, COLS, Draft, finishDraft, MAX_TABLES, placeTable, rowsOf, sendToZone, startDraft, tableAt } from "../data/plano";
import { Board, boardMain, boardSide, Cut, Line, Page, TableTop, Ticket, tableText, ZoneTab } from "./ui";

// Lo que se está organizando no se pierde al pasar a otra sección.
let saved: { branch: string; draft: Draft } | null = null;
export const isOrganizing = () => !!saved && saved.branch === getBranch()?.id;
export const startOrganizing = () => { const b = getBranch()!; saved = { branch: b.id, draft: startDraft(b.tables) }; };

const GAP = 8;

export default function OrganizarMesas({ onDone }: { onDone: (message?: string) => void }) {
  const wide = useMediaQuery("(min-width:900px)");
  const [draft, setDraft] = useState(saved!.draft);
  const [zone, setZone] = useState(draft.zones[0].key);
  const [picked, setPicked] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [drag, setDrag] = useState<{ id: number; dx: number; dy: number; col: number; row: number } | null>(null);
  const start = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const grid = useRef<HTMLDivElement>(null);

  const change = (next: Draft) => { saved = { branch: saved!.branch, draft: next }; setDraft(next); setError(""); };
  const table = draft.tables.find((t) => t.id === picked);
  const here = draft.zones.find((z) => z.key === zone)!;
  const tables = draft.tables.filter((t) => t.zone === zone);
  const rows = rowsOf(draft, zone);
  const active = getActiveTableOrders();
  const full = draft.tables.length >= MAX_TABLES;

  const cellAt = (x: number, y: number) => {
    const r = grid.current!.getBoundingClientRect();
    const size = (r.width + GAP) / COLS;
    const clamp = (n: number, max: number) => Math.min(max, Math.max(0, Math.floor(n / size)));
    return { col: clamp(x - r.left, COLS - 1), row: clamp(y - r.top, rows - 1) };
  };
  const onMove = (id: number) => (e: React.PointerEvent) => {
    const s = start.current;
    if (!s || !e.buttons) return;
    const dx = e.clientX - s.x, dy = e.clientY - s.y;
    if (!s.moved && Math.hypot(dx, dy) < 7) return;
    s.moved = true;
    setDrag({ id, dx, dy, ...cellAt(e.clientX, e.clientY) });
  };
  const onDrop = (id: number) => () => {
    if (drag) { change(placeTable(draft, id, drag.col, drag.row)); setPicked(id); }
    setDrag(null);
  };
  const onKey = (t: { id: number; col: number; row: number }) => (e: React.KeyboardEvent) => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!step) return;
    e.preventDefault();
    setPicked(t.id);
    change(placeTable(draft, t.id, t.col + step[0], t.row + step[1]));
  };

  const add = (col: number, row: number) => {
    const next = addTable(draft, zone, col, row);
    change(next);
    setPicked(tableAt(next, zone, col, row)?.id ?? null);
  };
  const remove = () => { change({ ...draft, tables: draft.tables.filter((t) => t.id !== picked) }); setPicked(null); };
  const removeZone = () => {
    const zones = draft.zones.filter((z) => z.key !== zone);
    change({ ...draft, zones });
    setZone(zones[0].key);
  };
  const goZone = (key: number) => { setZone(key); setPicked(null); };

  const cancel = () => {
    const changed = JSON.stringify(startDraft(draft.base)) !== JSON.stringify(draft);
    if (changed && !window.confirm("¿Salir sin guardar los cambios de las mesas?")) return;
    saved = null;
    onDone();
  };
  const save = async () => {
    setError("");
    setSaving(true);
    try {
      const next = finishDraft(draft);
      const p = await api<Profile>(`/branches/${saved!.branch}/tables`, "PUT", { tables: next, base: draft.base });
      setProfile({ ...getProfile()!, branches: p.branches });
      saved = null;
      void syncNow();
      onDone(`Mesas guardadas: ${next.length} en total`);
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  };

  const panel = (
    <Board
      drawer={!wide}
      actions={
        <Box sx={{ display: "grid", gridTemplateColumns: "1fr 2fr", gap: 1 }}>
          <Button sx={boardSide} onClick={cancel}>Cancelar</Button>
          <Button size="large" sx={boardMain} disabled={saving} onClick={save}>{saving ? "Guardando" : "Guardar mesas"}</Button>
        </Box>
      }
    >
      {table ? (
        <Ticket title={table.name.trim() || "Sin nombre"} note={active[table.id] ? "Tiene una cuenta abierta" : undefined}>
          <Cut />
          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr 1fr", md: "1fr" }, gap: 1.5, pt: 0.5 }}>
            <TextField size="small" label="Nombre de la mesa" value={table.name} inputProps={{ maxLength: 20 }}
              onChange={(e) => change({ ...draft, tables: draft.tables.map((t) => (t.id === table.id ? { ...t, name: e.target.value } : t)) })} />
            {draft.zones.length > 1 && (
              <TextField size="small" select label="Zona" value={zone}
                onChange={(e) => { const z = Number(e.target.value); change(sendToZone(draft, table.id, z)); setZone(z); }}>
                {draft.zones.map((z) => <MenuItem key={z.key} value={z.key}>{z.name.trim() || "Sin nombre"}</MenuItem>)}
              </TextField>
            )}
          </Box>
          {active[table.id]
            ? <Typography variant="body2" sx={{ color: "var(--muted)", mt: 1.5 }}>Para quitarla, primero cobra la cuenta o pásala a otra mesa.</Typography>
            : <Button color="error" sx={{ mt: 1, ml: -1 }} onClick={remove}>Quitar mesa</Button>}
        </Ticket>
      ) : (
        <Ticket title={here.name.trim() || "Sin nombre"}>
          <Cut />
          <Line label="Mesas en esta zona" value={String(tables.length)} />
          {draft.zones.length > 1 && <Line label="En toda la sucursal" value={String(draft.tables.length)} />}
          <TextField size="small" fullWidth label="Nombre de la zona" value={here.name} sx={{ mt: 1.5 }} inputProps={{ maxLength: 24 }}
            onChange={(e) => change({ ...draft, zones: draft.zones.map((z) => (z.key === zone ? { ...z, name: e.target.value } : z)) })} />
          {!tables.length && draft.zones.length > 1 && <Button color="error" sx={{ mt: 1, ml: -1 }} onClick={removeZone}>Quitar zona</Button>}
        </Ticket>
      )}
    </Board>
  );

  return (
    <Box sx={{ display: "flex", flexDirection: { xs: "column", md: "row" }, height: "100%" }}>
      <Box sx={{ flex: 1, minWidth: 0, minHeight: 0 }}>
        <Page title="Organizar mesas" note={full ? `Llegaste al máximo de ${MAX_TABLES} mesas` : "Toca un espacio vacío para poner una mesa. Arrástrala para moverla."}>
          {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
          <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mb: 2 }}>
            {draft.zones.map((z) => <ZoneTab key={z.key} on={z.key === zone} onClick={() => goZone(z.key)}>{z.name.trim() || "Sin nombre"}</ZoneTab>)}
            <Button startIcon={<AddIcon />} onClick={() => { const next = addZone(draft); change(next); goZone(next.zones[next.zones.length - 1].key); }}>Agregar zona</Button>
          </Box>
          <Box ref={grid} sx={{ display: "grid", gridTemplateColumns: `repeat(${COLS}, minmax(0, 1fr))`, gap: `${GAP}px`, maxWidth: 900 }}>
            {Array.from({ length: rows * COLS }, (_, i) => {
              const col = i % COLS, row = Math.floor(i / COLS);
              const target = drag?.col === col && drag.row === row;
              return (
                <Box key={`${col}-${row}`} component="button" disabled={full || !!tableAt(draft, zone, col, row)}
                  aria-hidden={!!tableAt(draft, zone, col, row) || undefined} aria-label={`Poner mesa en fila ${row + 1}, columna ${col + 1}`} onClick={() => add(col, row)}
                  sx={{
                    gridColumn: col + 1, gridRow: row + 1, aspectRatio: "1", border: "2px dashed", borderColor: target ? "var(--accent)" : "var(--line-strong)", borderRadius: "14px", p: 0, minWidth: 0,
                    bgcolor: target ? "var(--accent-soft)" : "transparent", color: "var(--muted)", cursor: "pointer", display: "grid", placeItems: "center", "&:hover:enabled": { bgcolor: "var(--panel)" }, "&:disabled": { cursor: "default", "& svg": { display: "none" } },
                  }}>
                  <AddIcon fontSize="small" />
                </Box>
              );
            })}
            {tables.map((t) => {
              const busy = !!active[t.id];
              const moving = drag?.id === t.id;
              return (
                <Box key={t.id} component="button" aria-label={`${t.name}, fila ${t.row + 1}, columna ${t.col + 1}`} aria-pressed={picked === t.id}
                  onPointerDown={(e: React.PointerEvent) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); start.current = { x: e.clientX, y: e.clientY, moved: false }; }}
                  onPointerMove={onMove(t.id)} onPointerUp={onDrop(t.id)} onPointerCancel={() => { start.current = null; setDrag(null); }}
                  onClick={() => { const moved = start.current?.moved; start.current = null; if (!moved) setPicked(picked === t.id ? null : t.id); }}
                  onKeyDown={onKey(t)}
                  sx={{
                    gridColumn: t.col + 1, gridRow: t.row + 1, position: "relative", containerType: "inline-size", aspectRatio: "1", minWidth: 0, border: 0, p: 0, font: "inherit", borderRadius: "14px", bgcolor: "var(--bg)",
                    color: busy ? "var(--on-brand)" : "var(--ink)", cursor: moving ? "grabbing" : "grab", touchAction: "none", userSelect: "none", WebkitTouchCallout: "none",
                    ...(moving && { transform: `translate(${drag!.dx}px, ${drag!.dy}px) scale(1.06)`, zIndex: 2, bgcolor: "transparent" }),
                  }}>
                  <TableTop busy={busy} selected={picked === t.id} />
                  <Box sx={{ position: "absolute", inset: "14%", display: "grid", placeItems: "center" }}>
                    <Typography component="span" className="cifra" sx={tableText(t.name)}>{t.name && tableText.label(t.name)}</Typography>
                  </Box>
                </Box>
              );
            })}
          </Box>
        </Page>
      </Box>
      <Box sx={{ width: { md: 360 }, flexShrink: 0, maxHeight: { xs: "55%", md: "none" }, display: "flex", flexDirection: "column", "& > *": { flex: 1 } }}>{panel}</Box>
    </Box>
  );
}
