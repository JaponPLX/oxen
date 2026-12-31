// Piezas visuales que comparten las pantallas.
import React from "react";
import { Box, Typography } from "@mui/material";
import { formatPrice } from "../data/menu";
import { shortName } from "../data/plano";

/** Un color por categoría, como las teclas de una caja registradora: se aprende dónde está cada cosa. */
const TINTS = ["#ffd866", "#ffb9a6", "#bfe5a0", "#dcc4ef", "#ffc58c", "#abdfe2", "#f8bbd5", "#dade85"];
export const tint = (index: number) => TINTS[((index % TINTS.length) + TINTS.length) % TINTS.length];
export const TINT_INK = "#2a0f2e";

export function Page({ title, note, actions, children }: { title: string; note?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode }) {
  return (
    <Box sx={{ height: "100%", overflowY: "auto", bgcolor: "var(--bg)", color: "var(--ink)", p: { xs: 2, md: 3 } }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 2, flexWrap: "wrap", mb: 2.5 }}>
        <Box sx={{ flex: 1, minWidth: 180 }}>
          <Typography component="h1" variant="h4" sx={{ fontSize: { xs: "1.6rem", md: "2rem" }, lineHeight: 1.1 }}>{title}</Typography>
          {note && <Typography sx={{ color: "var(--muted)", mt: 0.4 }}>{note}</Typography>}
        </Box>
        {actions}
      </Box>
      {children}
    </Box>
  );
}

/** Columna color mora de donde cuelga la comanda. */
export function Board({ children, actions, drawer }: { children: React.ReactNode; actions?: React.ReactNode; drawer?: boolean }) {
  return (
    <Box className="tablero" sx={{ bgcolor: "var(--board)", color: "var(--on-board)", display: "flex", flexDirection: "column", minHeight: 0, height: drawer ? "auto" : "100%", maxHeight: "100%" }}>
      <Box sx={{ flex: 1, overflowY: "auto", minHeight: 0, p: 2, pb: 1 }}>{children}</Box>
      {actions && <Box sx={{ p: 2, pt: 1, display: "grid", gap: 1 }}>{actions}</Box>}
    </Box>
  );
}
export function Ticket({ title, note, children }: { title: string; note?: React.ReactNode; children: React.ReactNode }) {
  return (
    <>
      <div className="riel" />
      <div className="claro">
        <div className="comanda">
          <Typography component="h2" variant="h5" sx={{ fontSize: "1.7rem", lineHeight: 1.1 }}>{title}</Typography>
          {note && <Typography variant="body2" sx={{ color: "var(--muted)", mt: 0.3 }}>{note}</Typography>}
          {children}
        </div>
      </div>
    </>
  );
}
export const boardMain = {
  bgcolor: "var(--brand)", color: "var(--on-brand)", fontWeight: 800, "&:hover": { bgcolor: "#ffd45c" },
  "&.Mui-disabled": { bgcolor: "rgba(255,255,255,0.14)", color: "rgba(255,255,255,0.6)" },
} as const;
export const boardSide = {
  color: "var(--on-board)", border: "1px solid var(--board-line)", px: 1, lineHeight: 1.15, "&:hover": { bgcolor: "rgba(255,255,255,0.1)" },
  "&.Mui-disabled": { color: "rgba(255,255,255,0.5)", borderColor: "rgba(255,255,255,0.16)" },
} as const;

export function Line({ label, value, strong, color }: { label: React.ReactNode; value: number | string; strong?: boolean; color?: string }) {
  return (
    <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 2, py: 0.5, color }}>
      <Typography component="span" sx={{ fontWeight: strong ? 700 : 400 }}>{label}</Typography>
      <Typography component="span" className="cifra" sx={{ fontWeight: strong ? 700 : 600, fontSize: strong ? "1.7rem" : "1rem", whiteSpace: "nowrap" }}>
        {typeof value === "number" ? formatPrice(value || 0) : value}
      </Typography>
    </Box>
  );
}
export const Cut = () => <Box sx={{ borderTop: "2px dashed var(--line-strong)", my: 1.2 }} />;

export function Panel({ title, action, children }: { title?: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <Box sx={{ bgcolor: "var(--panel)", borderRadius: "14px", p: 2 }}>
      {title && (
        <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", minHeight: 40, mb: 0.5 }}>
          <Typography component="h2" variant="h6">{title}</Typography>{action}
        </Box>
      )}
      {children}
    </Box>
  );
}
export function Bar({ label, detail, total, max }: { label: string; detail?: string; total: number; max: number }) {
  return (
    <Box sx={{ py: 0.8 }}>
      <Box sx={{ display: "flex", justifyContent: "space-between", gap: 2 }}>
        <Typography>{label}{detail && <Box component="span" sx={{ color: "var(--muted)", ml: 1, fontSize: "0.875rem" }}>{detail}</Box>}</Typography>
        <Typography className="cifra" sx={{ fontWeight: 600, whiteSpace: "nowrap" }}>{formatPrice(total)}</Typography>
      </Box>
      <Box sx={{ height: 10, mt: 0.5, bgcolor: "var(--sunk)", borderRadius: "5px", overflow: "hidden" }}>
        <Box sx={{ height: 1, width: `${max > 0 ? (total / max) * 100 : 0}%`, bgcolor: "var(--brand)" }} />
      </Box>
    </Box>
  );
}
export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <Box sx={{ textAlign: "center", py: 6, px: 2, color: "var(--muted)" }}>
      <Typography variant="h6" sx={{ color: "var(--ink)" }}>{title}</Typography>
      {children && <Typography sx={{ mt: 0.5 }}>{children}</Typography>}
    </Box>
  );
}
export const Tag = ({ children, tone = "accent" }: { children: React.ReactNode; tone?: "accent" | "ok" | "bad" | "info" | "warn" }) => (
  <Box component="span" sx={{ display: "inline-block", px: 1, py: 0.2, borderRadius: "6px", fontSize: "0.82rem", fontWeight: 700, whiteSpace: "nowrap", color: `var(--${tone})`, bgcolor: `var(--${tone}-soft)` }}>{children}</Box>
);

/** Mesa vista desde arriba, con sus sillas. Llena de color cuando hay gente. */
export function TableTop({ busy, selected }: { busy?: boolean; selected?: boolean }) {
  const chair = busy ? "#d99a00" : "var(--line-strong)";
  return (
    <svg viewBox="0 0 120 120" width="100%" height="100%" aria-hidden style={{ display: "block" }}>
      {[[38, 2, 44, 14], [38, 104, 44, 14], [2, 38, 14, 44], [104, 38, 14, 44]].map(([x, y, w, h]) => <rect key={`${x}-${y}`} x={x} y={y} width={w} height={h} rx={7} fill={chair} />)}
      <rect x={13} y={13} width={94} height={94} rx={17} fill={busy ? "var(--brand)" : "var(--panel)"} stroke={selected ? "var(--ink)" : busy ? "#d99a00" : "var(--line-strong)"} strokeWidth={selected ? 5 : 2} />
    </svg>
  );
}

/** Texto dentro de una mesa: los números se ven grandes y los nombres largos caben en dos renglones. Necesita `containerType: "inline-size"`. */
export const tableText = Object.assign(
  (name: string, small = false) => {
    const n = shortName(name).length;
    const size = n <= 3 ? (small ? 25 : 31) : n <= 7 ? 17 : 13.5;
    return { fontWeight: 700, lineHeight: 1.05, textAlign: "center", fontSize: `clamp(0.62rem, ${size}cqw, 2.4rem)`, overflow: "hidden", overflowWrap: "anywhere", maxWidth: "100%" } as const;
  },
  { label: shortName }
);
export function ZoneTab({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <Box component="button" onClick={onClick} aria-pressed={on}
      sx={{ minHeight: 44, px: 2, border: "3px solid", borderColor: on ? "var(--accent)" : "transparent", borderRadius: "12px", bgcolor: "var(--panel)", color: "var(--ink)", font: "inherit", fontWeight: 700, cursor: "pointer" }}>
      {children}
    </Box>
  );
}
