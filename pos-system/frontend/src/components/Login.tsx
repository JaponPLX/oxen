// Entrada, primera instalación, cambio de contraseña y elección de sucursal.
import React, { useEffect, useState } from "react";
import { Alert, Box, Button, IconButton, InputAdornment, MenuItem, TextField, Typography } from "@mui/material";
import StorefrontIcon from "@mui/icons-material/Storefront";
import VisibilityIcon from "@mui/icons-material/Visibility";
import VisibilityOffIcon from "@mui/icons-material/VisibilityOff";
import { api, Branch } from "../data/session";
import Brand from "./Brand";
import { TableTop } from "./ui";

/** Salón visto desde arriba: algunas mesas con gente. */
const FLOOR = [1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0];

export function Screen({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <Box sx={{ minHeight: "100dvh", display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 1.1fr) minmax(420px, 0.9fr)" }, gridTemplateRows: { xs: "148px 1fr", md: "1fr" }, bgcolor: "var(--panel)", color: "var(--ink)" }}>
      <Box aria-hidden sx={{ bgcolor: "#4b1248", overflow: "hidden", position: "relative" }}>
        <Box sx={{ position: "absolute", top: "50%", left: "50%", transform: "translate(-50%, -50%) rotate(-14deg)", width: { xs: 760, md: 980 }, display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: { xs: 4, md: 6 } }}>
          {FLOOR.map((busy, i) => <Box key={i} className="claro" sx={{ "--panel": "#5f2a5c", "--line-strong": "#7b4777" }}><TableTop busy={!!busy} /></Box>)}
        </Box>
      </Box>
      <Box sx={{ display: "flex", alignItems: { xs: "flex-start", md: "center" }, justifyContent: "center", p: { xs: 3, md: 5 } }}>
        <Box sx={{ width: "100%", maxWidth: 400 }}>
          <Brand size={56} />
          <Typography component="h1" variant="h4" sx={{ mt: 2, fontSize: { xs: "2rem", md: "2.6rem" }, lineHeight: 1.05 }}>{title}</Typography>
          <Typography sx={{ color: "var(--muted)", mt: 0.5, mb: 3 }}>{subtitle}</Typography>
          {children}
        </Box>
      </Box>
    </Box>
  );
}

function PasswordField({ label, value, onChange, autoComplete, helperText }: {
  label: string; value: string; onChange: (v: string) => void; autoComplete: string; helperText?: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <TextField
      fullWidth label={label} type={show ? "text" : "password"} value={value} autoComplete={autoComplete} helperText={helperText}
      onChange={(e) => onChange(e.target.value)}
      InputProps={{
        endAdornment: (
          <InputAdornment position="end">
            <IconButton aria-label={show ? "Ocultar contraseña" : "Ver contraseña"} onClick={() => setShow(!show)} edge="end">
              {show ? <VisibilityOffIcon fontSize="small" /> : <VisibilityIcon fontSize="small" />}
            </IconButton>
          </InputAdornment>
        ),
      }}
    />
  );
}

/** Formulario con un solo envío a la vez y el error a la vista. */
function Form({ action, onSubmit, children }: { action: string; onSubmit: () => Promise<void>; children: React.ReactNode }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <Box
      component="form"
      sx={{ display: "flex", flexDirection: "column", gap: 2 }}
      onSubmit={async (e: React.FormEvent) => {
        e.preventDefault();
        setBusy(true);
        setError("");
        try { await onSubmit(); } catch (err) { setError((err as Error).message); }
        setBusy(false);
      }}
    >
      {error && <Alert severity="error">{error}</Alert>}
      {children}
      <Button type="submit" variant="contained" size="large" disabled={busy} sx={{ fontWeight: 800, textTransform: "none" }}>
        {busy ? "Un momento…" : action}
      </Button>
    </Box>
  );
}

export default function Login({ notice, onLogin }: { notice?: string; onLogin: () => Promise<void> }) {
  const [needsSetup, setNeedsSetup] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [f, setF] = useState({ code: "", businessName: "", branchName: "Principal", country: "CO", name: "" });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  useEffect(() => { api("/setup").then((r) => setNeedsSetup(r.needed), () => undefined); }, []);

  const enter = async () => {
    await api("/auth/login", "POST", { username, password });
    await onLogin();
  };

  if (needsSetup) {
    return (
      <Screen title="Crea tu negocio" subtitle="Solo se hace una vez">
        <Form action="Crear negocio" onSubmit={async () => { await api("/setup", "POST", { ...f, username, password }); await enter(); }}>
          <TextField label="Código de instalación" value={f.code} onChange={set("code")} helperText="Aparece en el registro del servidor" autoComplete="off" />
          <TextField label="Nombre del negocio" value={f.businessName} onChange={set("businessName")} />
          <TextField label="Primera sucursal" value={f.branchName} onChange={set("branchName")} />
          <TextField select label="País" value={f.country} onChange={set("country")} helperText="Define la moneda y no se puede cambiar después">
            <MenuItem value="CO">Colombia (pesos)</MenuItem>
            <MenuItem value="GB">Reino Unido (libras)</MenuItem>
            <MenuItem value="IE">Irlanda (euros)</MenuItem>
            <MenuItem value="NL">Países Bajos (euros)</MenuItem>
          </TextField>
          <TextField label="Tu nombre" value={f.name} onChange={set("name")} autoComplete="name" />
          <TextField label="Usuario para entrar" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" />
          <PasswordField label="Contraseña" value={password} onChange={setPassword} autoComplete="new-password" helperText="Mínimo 10 caracteres" />
        </Form>
      </Screen>
    );
  }
  return (
    <Screen title="Mesavia" subtitle="Punto de venta para restaurantes">
      {notice && <Alert severity="info" sx={{ mb: 2 }}>{notice}</Alert>}
      <Form action="Entrar" onSubmit={enter}>
        <TextField label="Usuario" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" autoFocus />
        <PasswordField label="Contraseña" value={password} onChange={setPassword} autoComplete="current-password" />
      </Form>
    </Screen>
  );
}

export function ChangePassword({ forced, onDone, onCancel }: { forced?: boolean; onDone: () => Promise<void>; onCancel: () => void }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  return (
    <Screen title="Cambia tu contraseña" subtitle={forced ? "La que te dieron es temporal. Elige una que solo sepas tú" : undefined}>
      <Form action="Guardar contraseña" onSubmit={async () => { await api("/auth/password", "POST", { current, next }); await onDone(); }}>
        <PasswordField label={forced ? "Contraseña temporal" : "Contraseña actual"} value={current} onChange={setCurrent} autoComplete="current-password" />
        <PasswordField label="Contraseña nueva" value={next} onChange={setNext} autoComplete="new-password" helperText="Mínimo 10 caracteres" />
        <Button onClick={onCancel} sx={{ textTransform: "none", color: "var(--muted)" }}>{forced ? "Salir" : "Cancelar"}</Button>
      </Form>
    </Screen>
  );
}

export function ChooseBranch({ branches, onChoose, onLogout }: { branches: Branch[]; onChoose: (id: string) => void; onLogout: () => void }) {
  return (
    <Screen title="¿En qué sucursal estás?" subtitle={branches.length ? undefined : "Tu usuario no tiene sucursales. Pídele acceso al dueño"}>
      <Box sx={{ display: "flex", flexDirection: "column", gap: 1.2 }}>
        {branches.map((b) => (
          <Button key={b.id} variant="outlined" onClick={() => onChoose(b.id)} startIcon={<StorefrontIcon />}
            sx={{ justifyContent: "flex-start", textAlign: "left", textTransform: "none", py: 1.4, color: "var(--ink)", borderColor: "var(--line-strong)" }}>
            <span><strong>{b.name}</strong>{b.address && <Typography component="span" variant="caption" sx={{ display: "block", color: "var(--muted)" }}>{b.address}</Typography>}</span>
          </Button>
        ))}
        <Button onClick={onLogout} sx={{ textTransform: "none", color: "var(--muted)" }}>Salir</Button>
      </Box>
    </Screen>
  );
}
