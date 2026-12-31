// Administración: informe de todas las sucursales, menú, usuarios, sucursales, negocio y registro de actividad.
import React, { useCallback, useEffect, useState } from "react";
import {
  Alert, Box, Button, Checkbox, Chip, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, MenuItem, Paper, Switch, Tab, Tabs, TextField, Typography,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import { formatPrice, loadMenu, moneyText, parseMoney, Product } from "../data/menu";
import { api, Branch, Business, getProfile, Profile, setProfile } from "../data/session";
import { CashClosing, getBusinessDate, getCashClosings, PaymentMethod } from "../data/store";
import { METHODS } from "./Payment";
import { Bar, Page, Panel } from "./ui";

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const ROLES = { owner: "Dueño", admin: "Administrador", waiter: "Mesero" } as const;
type Role = keyof typeof ROLES;
interface User { id: string; username: string; name: string; role: Role; active: boolean; branchIds: string[] }

const card = { p: 2, bgcolor: "var(--panel)", borderRadius: "14px", boxShadow: "none" } as const;
const plain = { textTransform: "none", fontWeight: 700 } as const;

/** Trae datos y muestra el error si falla. */
function useLoad<T>(load: () => Promise<T>, deps: unknown[]): [T | null, string, () => void] {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(() => { setError(""); load().then(setData, (e) => setError(e.message)); }, deps);
  useEffect(run, [run]);
  return [data, error, run];
}

/** Ventana de edición con guardado, espera y error. */
function Editor({ title, onClose, onSave, children, action = "Guardar" }: {
  title: string; onClose: () => void; onSave: () => Promise<unknown>; children: React.ReactNode; action?: string;
}) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try { await onSave(); onClose(); } catch (err) { setError((err as Error).message); setBusy(false); }
  };
  return (
    <Dialog open fullWidth maxWidth="sm" onClose={onClose}>
      <form onSubmit={save}>
        <DialogTitle sx={{ fontWeight: 800 }}>{title}</DialogTitle>
        <DialogContent sx={{ display: "flex", flexDirection: "column", gap: 2, pt: "8px !important" }}>
          {error && <Alert severity="error">{error}</Alert>}
          {children}
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={onClose} sx={plain} color="inherit">Cancelar</Button>
          <Button type="submit" variant="contained" disabled={busy} sx={plain}>{busy ? "Un momento…" : action}</Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

function Row({ title, detail, off, onClick, right }: { title: string; detail: string; off?: boolean; onClick?: () => void; right?: React.ReactNode }) {
  return (
    <Paper sx={{ ...card, p: 1.5, display: "flex", alignItems: "center", gap: 1.5, opacity: off ? 0.55 : 1 }}>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography fontWeight={700} sx={{ overflowWrap: "anywhere" }}>{title}</Typography>
        <Typography variant="body2" sx={{ color: "var(--muted)" }}>{detail}</Typography>
      </Box>
      {right}
      {onClick && <Button onClick={onClick} sx={plain}>Editar</Button>}
    </Paper>
  );
}
const List = ({ children }: { children: React.ReactNode }) => <Box sx={{ display: "grid", gap: 1 }}>{children}</Box>;
const Head = ({ children }: { children: React.ReactNode }) => <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mb: 2, alignItems: "center" }}>{children}</Box>;

export default function Admin({ isOwner, userId }: { isOwner: boolean; userId: string }) {
  const [tab, setTab] = useState("informe");
  const tabs = [["informe", "Informe"], ["cierres", "Cierres"], ["menu", "Menú"], ["usuarios", "Usuarios"], ...(isOwner ? [["sucursales", "Sucursales"], ["negocio", "Negocio"]] : []), ["registro", "Actividad"]];
  return (
    <Page title="Ajustes">
      <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="scrollable" allowScrollButtonsMobile sx={{ mb: 2.5 }}>
        {tabs.map(([id, label]) => <Tab key={id} value={id} label={label} sx={plain} />)}
      </Tabs>
      <Box sx={{ maxWidth: 980 }}>
        {tab === "informe" && <Report />}
        {tab === "cierres" && <Closings />}
        {tab === "menu" && <MenuEditor />}
        {tab === "usuarios" && <Users isOwner={isOwner} userId={userId} />}
        {tab === "sucursales" && <Branches />}
        {tab === "negocio" && <BusinessForm />}
        {tab === "registro" && <Activity />}
      </Box>
    </Page>
  );
}

// ── Informe ──
interface ReportData {
  branches: { id: string; name: string; sales: number; total: number; cash: number; discount: number; tip: number }[];
  days: { day: string; total: number }[];
  products: { name: string; units: number; total: number }[];
}
function Bars({ title, rows }: { title: string; rows: { label: string; total: number; detail?: string }[] }) {
  const max = Math.max(...rows.map((r) => r.total));
  return <Panel title={title}>{rows.map((r) => <Bar key={r.label} {...r} max={max} />)}</Panel>;
}
function Report() {
  const today = getBusinessDate();
  const ago = (n: number) => { const d = new Date(`${today}T12:00:00`); d.setDate(d.getDate() - n); return getBusinessDate(d); };
  const [from, setFrom] = useState(ago(6));
  const [to, setTo] = useState(today);
  const [data, error] = useLoad<ReportData>(() => api(`/report?from=${from}&to=${to}`), [from, to]);
  const total = data?.branches.reduce((n, b) => n + b.total, 0) ?? 0;
  const sales = data?.branches.reduce((n, b) => n + b.sales, 0) ?? 0;
  return (
    <>
      <Head>
        {([["Hoy", 0], ["7 días", 6], ["30 días", 29]] as const).map(([label, n]) => (
          <Chip key={label} label={label} color={from === ago(n) && to === today ? "primary" : "default"} onClick={() => { setFrom(ago(n)); setTo(today); }} />
        ))}
        <TextField size="small" type="date" label="Desde" value={from} onChange={(e) => e.target.value && setFrom(e.target.value)} InputLabelProps={{ shrink: true }} />
        <TextField size="small" type="date" label="Hasta" value={to} onChange={(e) => e.target.value && setTo(e.target.value)} InputLabelProps={{ shrink: true }} />
      </Head>
      {error && <Alert severity="error">{error}</Alert>}
      {data && !sales && <Alert severity="info">No hay ventas en esas fechas.</Alert>}
      {data && sales > 0 && (
        <>
          <Paper sx={{ ...card, mb: 2, display: "flex", gap: 4, flexWrap: "wrap" }}>
            {[["Vendido", formatPrice(total)], ["Ventas", String(sales)], ["Promedio por venta", formatPrice(Math.round(total / sales))]].map(([k, v]) => (
              <Box key={k}><Typography variant="body2" sx={{ color: "var(--muted)" }}>{k}</Typography><Typography variant="h4">{v}</Typography></Box>
            ))}
          </Paper>
          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", md: "repeat(2, minmax(0,1fr))" }, gap: 2, alignItems: "start" }}>
            <Bars title="Por sucursal" rows={data.branches.map((b) => ({ label: b.name, total: b.total, detail: count(b.sales, "venta") }))} />
            <Bars title="Más vendidos" rows={data.products.map((p) => ({ label: p.name, total: p.total, detail: count(p.units, "unidad", "unidades") }))} />
            <Bars title="Por día" rows={data.days.map((d) => ({ label: new Date(`${d.day}T12:00:00`).toLocaleDateString("es-CO", { weekday: "short", day: "numeric", month: "short" }), total: d.total }))} />
          </Box>
        </>
      )}
    </>
  );
}

function Closings() {
  const [rows, error] = useLoad<CashClosing[]>(getCashClosings, []);
  return (
    <>
      {error && <Alert severity="error">{error}</Alert>}
      {rows && !rows.length && <Alert severity="info">Esta sucursal aún no tiene cierres de caja.</Alert>}
      <List>
        {rows?.map((c) => (
          <Row key={c.id} title={`${c.id} · ${new Date(c.closedAt).toLocaleString("es-CO", { dateStyle: "medium", timeStyle: "short" })}`}
            detail={`${c.closedBy} · ${c.ordersCount} ventas · ${formatPrice(c.totalSales)}`}
            right={<Typography fontWeight={800} sx={{ color: c.cashDifference < 0 ? "var(--bad)" : "var(--ok)", textAlign: "right" }}>
              {c.cashDifference === 0 ? "Cuadró" : `${c.cashDifference < 0 ? "Faltó" : "Sobró"} ${formatPrice(Math.abs(c.cashDifference))}`}
            </Typography>} />
        ))}
      </List>
    </>
  );
}

// ── Menú ──
/** Una línea por producto: nombre; precio; categoría; descripción (opcional). */
export function parseMenuText(text: string) {
  return text.split("\n").map((l) => l.trim()).filter(Boolean).map((line, i) => {
    const [name, price, category, description = ""] = line.split(/[;\t]/).map((x) => x.trim());
    const value = parseMoney(price ?? "");
    if (!name || value === null || !category) throw new Error(`Línea ${i + 1}: escribe nombre; precio; categoría`);
    return { name, price: value, category, description };
  });
}
function MenuEditor() {
  const [rows, error, reload] = useLoad<Product[]>(() => api("/products"), []);
  const [edit, setEdit] = useState<Partial<Product> | null>(null);
  const [bulk, setBulk] = useState<string | null>(null);
  const [price, setPrice] = useState("");
  const [search, setSearch] = useState("");
  const done = async () => { reload(); await loadMenu(); };
  const open = (p: Partial<Product>) => { setEdit(p); setPrice(p.price === undefined ? "" : moneyText(p.price)); };
  const set = (k: keyof Product) => (e: { target: { value: string } }) => setEdit({ ...edit, [k]: e.target.value });
  const categories = [...new Set(rows?.map((p) => p.category))];
  const shown = rows?.filter((p) => `${p.name} ${p.category}`.toLowerCase().includes(search.toLowerCase()));
  return (
    <>
      <Head>
        <Button variant="contained" startIcon={<AddIcon />} sx={plain} onClick={() => open({ available: true })}>Producto</Button>
        <Button variant="outlined" sx={plain} onClick={() => setBulk("")}>Pegar una lista</Button>
        {!!rows?.length && <TextField size="small" label="Buscar" value={search} onChange={(e) => setSearch(e.target.value)} />}
      </Head>
      {error && <Alert severity="error">{error}</Alert>}
      {rows && !rows.length && <Alert severity="info">Aún no hay productos. Agrégalos uno por uno o pega la lista completa.</Alert>}
      <List>
        {shown?.map((p) => <Row key={p.id} title={p.name} detail={`${p.category} · ${formatPrice(p.price)}${p.available ? "" : " · Agotado"}`} off={!p.available} onClick={() => open(p)} />)}
      </List>
      {edit && (
        <Editor title={edit.id ? "Editar producto" : "Producto nuevo"} onClose={() => setEdit(null)} onSave={async () => {
          const value = parseMoney(price);
          if (value === null) throw new Error("Escribe el precio");
          const body = { ...edit, price: value };
          await (edit.id ? api(`/products/${edit.id}`, "PUT", body) : api("/products", "POST", { products: [body] }));
          await done();
        }}>
          <TextField label="Nombre" value={edit.name ?? ""} onChange={set("name")} autoFocus />
          <TextField label="Precio" value={price} onChange={(e) => setPrice(e.target.value)} inputProps={{ inputMode: "decimal" }} />
          <TextField label="Categoría" value={edit.category ?? ""} onChange={set("category")} inputProps={{ list: "categorias" }} />
          <datalist id="categorias">{categories.map((c) => <option key={c} value={c} />)}</datalist>
          <TextField label="Descripción (opcional)" value={edit.description ?? ""} onChange={set("description")} multiline />
          <TextField label="Enlace de la foto (opcional)" value={edit.image ?? ""} onChange={set("image")} placeholder="https://" />
          <FormControlLabel control={<Switch checked={!!edit.available} onChange={(e) => setEdit({ ...edit, available: e.target.checked })} />} label="Disponible para vender" />
          {edit.id && (
            <Button color="error" sx={{ ...plain, alignSelf: "flex-start" }} onClick={async () => {
              if (!window.confirm(`¿Eliminar ${edit.name}? Las ventas anteriores se conservan.`)) return;
              await api(`/products/${edit.id}`, "DELETE").catch((e) => window.alert(e.message));
              setEdit(null);
              await done();
            }}>Eliminar producto</Button>
          )}
        </Editor>
      )}
      {bulk !== null && (
        <Editor title="Pegar una lista" action="Agregar" onClose={() => setBulk(null)} onSave={async () => { await api("/products", "POST", { products: parseMenuText(bulk) }); await done(); }}>
          <Typography variant="body2">Escribe un producto por línea: nombre; precio; categoría; descripción. También puedes pegar celdas de Excel.</Typography>
          <TextField multiline minRows={7} label="Productos" value={bulk} onChange={(e) => setBulk(e.target.value)} placeholder={`Limonada; ${getProfile()?.business.decimals ? "3.50" : "7000"}; Bebidas`} />
        </Editor>
      )}
    </>
  );
}

// ── Usuarios ──
function Users({ isOwner, userId }: { isOwner: boolean; userId: string }) {
  const [rows, error, reload] = useLoad<User[]>(() => api("/users"), []);
  const [edit, setEdit] = useState<Partial<User> | null>(null);
  const [password, setPassword] = useState<{ user: string; text: string } | null>(null);
  const branches = getProfile()!.branches;
  const names = (u: User) => (u.role === "owner" ? "Todas las sucursales" : branches.filter((b) => u.branchIds.includes(b.id)).map((b) => b.name).join(", ") || "Sin sucursal");
  return (
    <>
      <Head>
        <Button variant="contained" startIcon={<AddIcon />} sx={plain} onClick={() => setEdit({ role: "waiter", active: true, branchIds: branches.length === 1 ? [branches[0].id] : [] })}>Usuario</Button>
      </Head>
      {error && <Alert severity="error">{error}</Alert>}
      <List>
        {rows?.map((u) => <Row key={u.id} title={u.name} detail={`${u.username} · ${ROLES[u.role]} · ${names(u)}${u.active ? "" : " · Sin acceso"}`} off={!u.active} onClick={() => setEdit(u)} />)}
      </List>
      {edit && (
        <Editor title={edit.id ? "Editar usuario" : "Usuario nuevo"} onClose={() => setEdit(null)} onSave={async () => {
          if (edit.id) await api(`/users/${edit.id}`, "PUT", edit);
          else setPassword({ user: edit.username!, text: (await api("/users", "POST", edit)).temporaryPassword });
          reload();
        }}>
          <TextField label="Nombre" value={edit.name ?? ""} onChange={(e) => setEdit({ ...edit, name: e.target.value })} autoFocus />
          <TextField label="Usuario para entrar" value={edit.username ?? ""} disabled={!!edit.id} onChange={(e) => setEdit({ ...edit, username: e.target.value })} autoComplete="off" />
          <TextField select label="Rol" value={edit.role} disabled={!isOwner || edit.id === userId} onChange={(e) => setEdit({ ...edit, role: e.target.value as Role })}
            helperText={{ owner: "Ve y cambia todo", admin: "Caja, devoluciones, menú y meseros de sus sucursales", waiter: "Vende, cobra y maneja mesas y domicilios" }[edit.role!]}>
            {(Object.keys(ROLES) as Role[]).map((r) => <MenuItem key={r} value={r}>{ROLES[r]}</MenuItem>)}
          </TextField>
          {edit.role !== "owner" && (
            <Box>
              <Typography variant="body2" sx={{ color: "var(--muted)" }}>Sucursales donde trabaja</Typography>
              {branches.map((b) => (
                <FormControlLabel key={b.id} label={b.name} control={
                  <Checkbox checked={!!edit.branchIds?.includes(b.id)} onChange={(e) => setEdit({ ...edit, branchIds: e.target.checked ? [...(edit.branchIds ?? []), b.id] : edit.branchIds?.filter((x) => x !== b.id) })} />
                } />
              ))}
            </Box>
          )}
          {edit.id && edit.id !== userId && (
            <>
              <FormControlLabel control={<Switch checked={!!edit.active} onChange={(e) => setEdit({ ...edit, active: e.target.checked })} />} label="Puede entrar" />
              <Button sx={{ ...plain, alignSelf: "flex-start" }} onClick={async () => {
                if (!window.confirm(`¿Crear una contraseña nueva para ${edit.name}? La anterior dejará de servir.`)) return;
                await api(`/users/${edit.id}/reset-password`, "POST").then((r) => { setPassword({ user: edit.username!, text: r.temporaryPassword }); setEdit(null); }, (e) => window.alert(e.message));
              }}>Restablecer contraseña</Button>
            </>
          )}
        </Editor>
      )}
      {password && (
        <Dialog open>
          <DialogTitle sx={{ fontWeight: 800 }}>Contraseña temporal de {password.user}</DialogTitle>
          <DialogContent>
            <Typography sx={{ fontFamily: "monospace", fontSize: "1.6rem", fontWeight: 700, my: 1, userSelect: "all" }}>{password.text}</Typography>
            <Typography variant="body2">Anótala ahora: no se vuelve a mostrar. Al entrar, la persona tendrá que cambiarla.</Typography>
          </DialogContent>
          <DialogActions><Button variant="contained" sx={plain} onClick={() => setPassword(null)}>Ya la anoté</Button></DialogActions>
        </Dialog>
      )}
    </>
  );
}

// ── Sucursales y negocio ──
const refreshProfile = async () => setProfile(await api<Profile>("/auth/me"));

function Branches() {
  const [rows, error, reload] = useLoad<Branch[]>(() => api("/branches"), []);
  const [edit, setEdit] = useState<Partial<Branch> | null>(null);
  const [tables, setTables] = useState("8");
  const open = (b: Partial<Branch>) => { setEdit(b); setTables("8"); };
  const set = (k: keyof Branch) => (e: { target: { value: string } }) => setEdit({ ...edit, [k]: e.target.value });
  return (
    <>
      <Head><Button variant="contained" startIcon={<AddIcon />} sx={plain} onClick={() => open({ active: true })}>Sucursal</Button></Head>
      {error && <Alert severity="error">{error}</Alert>}
      <List>{rows?.map((b) => <Row key={b.id} title={b.name} detail={[`${b.tables.length} mesas`, b.address, b.phone, !b.active && "Cerrada"].filter(Boolean).join(" · ")} off={!b.active} onClick={() => open(b)} />)}</List>
      {edit && (
        <Editor title={edit.id ? "Editar sucursal" : "Sucursal nueva"} onClose={() => setEdit(null)} onSave={async () => {
          await api(edit.id ? `/branches/${edit.id}` : "/branches", edit.id ? "PUT" : "POST", { ...edit, tableCount: Number(tables) });
          reload();
          await refreshProfile();
        }}>
          <TextField label="Nombre" value={edit.name ?? ""} onChange={set("name")} autoFocus />
          <TextField label="Dirección" value={edit.address ?? ""} onChange={set("address")} />
          <TextField label="Teléfono" value={edit.phone ?? ""} onChange={set("phone")} />
          {edit.id ? <Typography sx={{ color: "var(--muted)" }}>Tiene {edit.tables?.length} mesas. Para cambiarlas, entra a esta sucursal, abre Mesas y toca "Organizar mesas".</Typography>
            : <TextField label="Número de mesas" value={tables} onChange={(e) => setTables(e.target.value.replace(/\D/g, ""))} inputProps={{ inputMode: "numeric" }} helperText="Después puedes agregar más, moverlas y ponerles nombre" />}
          {edit.id && <FormControlLabel control={<Switch checked={!!edit.active} onChange={(e) => setEdit({ ...edit, active: e.target.checked })} />} label="Abierta" />}
        </Editor>
      )}
    </>
  );
}

function BusinessForm() {
  const initial = getProfile()!.business;
  const [b, setB] = useState<Business>(initial);
  const [rate, setRate] = useState(String(initial.taxRate));
  const [fees, setFees] = useState(initial.deliveryFees.map(moneyText).join("; "));
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const set = (k: keyof Business) => (e: { target: { value: string } }) => setB({ ...b, [k]: e.target.value });
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const deliveryFees = fees.split(";").filter((x) => x.trim()).map((x) => {
        const v = parseMoney(x);
        if (v === null) throw new Error("Revisa los valores de domicilio");
        return v;
      });
      await api("/business", "PUT", { ...b, taxRate: Number(rate.replace(",", ".")), deliveryFees });
      await refreshProfile();
      setResult({ ok: true, text: "Guardado" });
    } catch (err) { setResult({ ok: false, text: (err as Error).message }); }
  };
  return (
    <Box component="form" onSubmit={save} sx={{ display: "grid", gap: 2, maxWidth: 560 }}>
      <TextField label="Nombre del negocio" value={b.name} onChange={set("name")} />
      <TextField label="Identificación fiscal" value={b.taxId} onChange={set("taxId")} helperText="Sale en el recibo. Por ejemplo: NIT o VAT con su número" />
      <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 2 }}>
        <TextField label="Impuesto" value={b.taxName} onChange={set("taxName")} />
        <TextField label="Porcentaje" value={rate} onChange={(e) => setRate(e.target.value)} inputProps={{ inputMode: "decimal" }} />
      </Box>
      <Typography variant="body2" sx={{ color: "var(--muted)", mt: -1 }}>Se muestra como incluido en los precios. Pregunta a tu contador qué porcentaje te corresponde.</Typography>
      <TextField label="Valores de domicilio" value={fees} onChange={(e) => setFees(e.target.value)} helperText="Separados por punto y coma. Escribe 0 para gratis" />
      <TextField label="Mensaje al final del recibo" value={b.receiptFooter} onChange={set("receiptFooter")} />
      <Box>
        <Typography variant="body2" sx={{ color: "var(--muted)" }}>Medios de pago que aceptas</Typography>
        {(Object.keys(METHODS) as PaymentMethod[]).filter((m) => m !== "datafono").map((m) => (
          <FormControlLabel key={m} label={METHODS[m].label} control={
            <Checkbox checked={b.paymentMethods.includes(m)} onChange={(e) => setB({ ...b, paymentMethods: e.target.checked ? [...b.paymentMethods, m] : b.paymentMethods.filter((x) => x !== m) })} />
          } />
        ))}
      </Box>
      {result && <Alert severity={result.ok ? "success" : "error"}>{result.text}</Alert>}
      <Button type="submit" variant="contained" sx={{ ...plain, justifySelf: "start" }}>Guardar</Button>
    </Box>
  );
}

// ── Actividad ──
const ACTIONS: Record<string, string> = {
  "acceso.entrada": "Entró", "acceso.bloqueado": "Cuenta bloqueada por intentos fallidos", "negocio.creado": "Creó el negocio", "negocio.editado": "Cambió los datos del negocio",
  "producto.creado": "Agregó productos", "producto.precio": "Cambió un precio", "producto.eliminado": "Eliminó un producto", "sucursal.creada": "Creó una sucursal", "sucursal.editada": "Editó una sucursal", "sucursal.mesas": "Organizó las mesas",
  "usuario.creado": "Creó un usuario", "usuario.editado": "Editó un usuario", "usuario.contrasena_restablecida": "Restableció una contraseña", "usuario.cambio_contrasena": "Cambió su contraseña",
  "venta.descuento": "Hizo un descuento", "venta.precio_distinto": "Vendió a un precio distinto al del menú", "venta.devolucion": "Devolvió una venta", "caja.gasto": "Registró un gasto", "caja.cierre": "Cerró la caja",
  "mesa.anulada": "Quitó productos de una mesa sin cobrarlos", "mesa.trasladada": "Trasladó una mesa", "domicilio.cancelado": "Canceló un domicilio", "cliente.eliminado": "Borró un cliente",
};
const MONEY = ["valor", "total", "descuento", "ventas", "diferencia", "antes", "ahora"];
const WATCH = ["venta.precio_distinto", "mesa.anulada", "venta.devolucion", "acceso.bloqueado", "venta.descuento", "domicilio.cancelado"];
function Activity() {
  const [rows, error] = useLoad<{ at: string; action: string; detail: Record<string, any>; user: string; branch: string }[]>(() => api("/audit"), []);
  const [onlyWatch, setOnlyWatch] = useState(false);
  const text = (d: Record<string, any>) => Object.entries(d).filter(([k]) => k !== "ip" && k !== "quitados").map(([k, v]) =>
    `${k}: ${MONEY.includes(k) && typeof v === "number" ? formatPrice(v) : Array.isArray(v) ? v.map((x) => (typeof x === "object" ? `${x.quantity} ${x.name} a ${formatPrice(x.price)}` : x)).join(", ") : v === true ? "sí" : v === false ? "no" : k === "rol" ? ROLES[v as Role] : v}`).join(" · ");
  const shown = rows?.filter((r) => !onlyWatch || WATCH.includes(r.action));
  return (
    <>
      <Head><FormControlLabel control={<Switch checked={onlyWatch} onChange={(e) => setOnlyWatch(e.target.checked)} />} label="Solo descuentos, anulaciones y devoluciones" /></Head>
      {error && <Alert severity="error">{error}</Alert>}
      {shown && !shown.length && <Alert severity="info">Nada por mostrar.</Alert>}
      <List>
        {shown?.map((r, i) => (
          <Row key={i} title={`${r.user ?? "Sistema"}: ${ACTIONS[r.action] ?? r.action}`}
            detail={[new Date(r.at).toLocaleString("es-CO", { dateStyle: "short", timeStyle: "short" }), r.branch, text(r.detail)].filter(Boolean).join(" · ")} />
        ))}
      </List>
    </>
  );
}
