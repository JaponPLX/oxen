// Pantalla principal: sesión, sucursal activa, navegación y avisos de envío.
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Badge, Box, Button, Chip, CssBaseline, Menu, MenuItem, Typography } from "@mui/material";
import { ThemeProvider } from "@mui/material/styles";
import AccountBalanceWalletIcon from "@mui/icons-material/AccountBalanceWallet";
import DeliveryDiningIcon from "@mui/icons-material/DeliveryDining";
import LogoutIcon from "@mui/icons-material/Logout";
import PointOfSaleIcon from "@mui/icons-material/PointOfSale";
import ReceiptIcon from "@mui/icons-material/Receipt";
import StorefrontIcon from "@mui/icons-material/Storefront";
import TableRestaurantIcon from "@mui/icons-material/TableRestaurant";
import TuneIcon from "@mui/icons-material/Tune";
import Admin from "./components/Admin";
import Brand from "./components/Brand";
import Cuadre from "./components/Cuadre";
import Domicilios from "./components/Domicilios";
import Login, { ChangePassword, ChooseBranch } from "./components/Login";
import Mesas from "./components/Mesas";
import POS from "./components/POS";
import Ventas from "./components/Ventas";
import { clearMenu, loadMenu } from "./data/menu";
import { api, getBranch, getProfile, Profile, selectBranch, setOnExpired, setProfile } from "./data/session";
import { getCurrentUser, getDeliveryOrders, getOccupiedTablesCount, OrderItem, TableInfo } from "./data/store";
import { allPending, clearLocalData, dismissNotice, getNotices, isConnected, pendingCount, startSync, stopSync, syncNow } from "./data/sync";
import { makeTheme, setNight, useNight } from "./data/tema";
import { useStoreVersion } from "./data/useStore";

type View = "pos" | "mesas" | "domicilios" | "ventas" | "cuadre" | "admin";

export default function App() {
  const night = useNight();
  const theme = useMemo(() => makeTheme(night), [night]);
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Session />
    </ThemeProvider>
  );
}

function Session() {
  useStoreVersion();
  const [signedIn, setSignedIn] = useState(() => !!getProfile());
  const [notice, setNotice] = useState("");
  const [changing, setChanging] = useState(false);
  const [, redraw] = useState(0);

  const refresh = useCallback(async () => {
    const p = await api<Profile>("/auth/me");
    setProfile(p);
    if (!p.user.mustChangePassword) await loadMenu();
    setSignedIn(true);
    redraw((n) => n + 1);
  }, []);

  useEffect(() => {
    // Al vencer la sesión se conserva lo que falte por enviar: sale en cuanto alguien vuelva a entrar.
    setOnExpired(() => {
      stopSync();
      setSignedIn(false);
      setNotice("Tu sesión terminó. Vuelve a entrar para seguir");
    });
    if (getProfile()) refresh().catch(() => undefined);
  }, [refresh]);

  const profile = getProfile();
  const branch = getBranch();
  const ready = signedIn && !!profile && !profile.user.mustChangePassword && !!branch;

  useEffect(() => {
    if (!ready) return;
    startSync();
    void syncNow();
    return stopSync;
  }, [ready, branch?.id]);

  const logout = async () => {
    await syncNow();
    if (allPending() && !window.confirm("Hay ventas o cambios sin enviar en este equipo. Si sales, se enviarán cuando alguien vuelva a entrar aquí. ¿Salir?")) return;
    // Nadie que tome este equipo después debe encontrar datos de clientes.
    if (!allPending()) clearLocalData();
    stopSync();
    setOnExpired(() => undefined);
    await api("/auth/logout", "POST").catch(() => undefined);
    clearMenu();
    if (!allPending()) selectBranch(null);
    setProfile(null);
    window.location.reload();
  };

  if (!signedIn || !profile) return <Login notice={notice} onLogin={refresh} />;
  if (profile.user.mustChangePassword) return <ChangePassword forced onDone={refresh} onCancel={logout} />;
  if (changing) return <ChangePassword onDone={async () => setChanging(false)} onCancel={() => setChanging(false)} />;
  if (!branch) return <ChooseBranch branches={profile.branches} onLogout={logout} onChoose={(id) => { selectBranch(id); redraw((n) => n + 1); }} />;
  return <Till key={branch.id} onLogout={logout} onChangePassword={() => setChanging(true)} onBranch={(id) => { selectBranch(id); redraw((n) => n + 1); }} />;
}

function Till({ onLogout, onChangePassword, onBranch }: { onLogout: () => void; onChangePassword: () => void; onBranch: (id: string) => void }) {
  const currentUser = getCurrentUser();
  const [view, setView] = useState<View>("pos");
  const [refreshKey, setRefreshKey] = useState(0);
  const [posTable, setPosTable] = useState<TableInfo | null>(null);
  const [posCart, setPosCart] = useState<OrderItem[]>([]);
  const refresh = () => setRefreshKey((k) => k + 1);
  const go = (v: View) => { setView(v); refresh(); };

  const active = getDeliveryOrders().filter((d) => d.status === "preparacion" || d.status === "en_camino").length;
  const manager = currentUser.role === "admin";
  const nav: { id: View; label: string; icon: React.ReactElement; badge?: number }[] = [
    { id: "pos", label: "Vender", icon: <PointOfSaleIcon /> },
    { id: "mesas", label: "Mesas", icon: <TableRestaurantIcon />, badge: getOccupiedTablesCount() },
    { id: "domicilios", label: "Domicilios", icon: <DeliveryDiningIcon />, badge: active },
    { id: "ventas", label: "Ventas", icon: <ReceiptIcon /> },
    ...(manager ? [
      { id: "cuadre" as const, label: "Caja", icon: <AccountBalanceWalletIcon /> },
      { id: "admin" as const, label: "Ajustes", icon: <TuneIcon /> },
    ] : []),
  ];

  return (
    <Box sx={{ display: "flex", flexDirection: { xs: "column", md: "row" }, height: "100dvh", bgcolor: "var(--bg)", overflow: "hidden" }}>
      <Box
        component="nav" aria-label="Secciones"
        sx={{
          order: { xs: 2, md: 0 }, flexShrink: 0, bgcolor: "var(--brand)", color: "var(--on-brand)", display: "flex", flexDirection: { xs: "row", md: "column" },
          width: { xs: "100%", md: 104 }, alignItems: "stretch", justifyContent: { xs: "space-around", md: "flex-start" }, gap: 0.5, p: { xs: 0.5, md: 1 },
        }}
      >
        <Box sx={{ display: { xs: "none", md: "flex" }, justifyContent: "center", py: 1.2, mb: 0.5 }}><Brand size={46} invert /></Box>
        {nav.map((n) => {
          const on = view === n.id;
          return (
            <Box
              key={n.id} component="button" onClick={() => go(n.id)} aria-current={on ? "page" : undefined}
              sx={{
                border: 0, cursor: "pointer", font: "inherit", borderRadius: "12px", flex: { xs: 1, md: "none" }, minWidth: 0, minHeight: { xs: 56, md: 66 }, px: 0.2,
                display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 0.3,
                bgcolor: on ? "#4b1248" : "transparent", color: on ? "#ffc629" : "#2a0f2e", "&:hover": { bgcolor: on ? "#4b1248" : "rgba(75,18,72,0.1)" }, "& svg": { fontSize: { xs: 24, md: 27 } },
              }}
            >
              <Badge badgeContent={n.badge} max={99} sx={{ "& .MuiBadge-badge": { bgcolor: "#b81f45", color: "#fff", fontWeight: 700 } }}>{n.icon}</Badge>
              <Typography component="span" sx={{ fontSize: { xs: "0.75rem", md: "0.88rem" }, fontWeight: 700 }}>{n.label}</Typography>
            </Box>
          );
        })}
      </Box>

      <Box sx={{ flex: 1, minWidth: 0, minHeight: 0, display: "flex", flexDirection: "column" }}>
        <StatusBar onLogout={onLogout} onChangePassword={onChangePassword} onBranch={onBranch} />
        <Notices />
        <Box sx={{ flex: 1, minHeight: 0, overflow: "hidden" }}>
          {view === "pos" && (
            <POS
              currentUser={currentUser}
              initialTable={posTable}
              initialCart={posCart}
              onClearInitialTable={() => { setPosTable(null); setPosCart([]); }}
              onOrderComplete={() => { setPosTable(null); setPosCart([]); refresh(); }}
              onNavigateToMesas={() => setView("mesas")}
              onNavigateToVentas={() => setView("ventas")}
            />
          )}
          {view === "mesas" && (
            <Mesas
              currentUser={currentUser}
              onOpenTableOrder={(table, items) => { setPosTable(table); setPosCart(items || []); setView("pos"); }}
              onRefresh={refresh}
            />
          )}
          {view === "domicilios" && <Domicilios currentUser={currentUser} onNewDeliveryClick={() => setView("pos")} />}
          {view === "ventas" && (
            <Ventas
              currentUser={currentUser}
              onRefresh={refresh}
              onRestoreOrderToPOS={(items, table) => { setPosTable(table || null); setPosCart(items); setView("pos"); }}
              onNavigateToMesas={() => setView("mesas")}
            />
          )}
          {view === "cuadre" && manager && (
            <Cuadre currentUser={currentUser} onShiftClosed={refresh} onNavigateToMesas={() => setView("mesas")} onNavigateToDomicilios={() => setView("domicilios")} />
          )}
          {view === "admin" && manager && <Admin isOwner={currentUser.isOwner} userId={currentUser.id} key={refreshKey} />}
        </Box>
      </Box>
    </Box>
  );
}

function StatusBar({ onLogout, onChangePassword, onBranch }: { onLogout: () => void; onChangePassword: () => void; onBranch: (id: string) => void }) {
  useStoreVersion();
  const [branchMenu, setBranchMenu] = useState<HTMLElement | null>(null);
  const night = useNight();
  const [userMenu, setUserMenu] = useState<HTMLElement | null>(null);
  const profile = getProfile()!;
  const branch = getBranch()!;
  const waiting = pendingCount();
  const online = isConnected();
  const several = profile.branches.length > 1;
  return (
    <Box sx={{ display: "flex", alignItems: "center", gap: 1, px: { xs: 1, md: 2 }, minHeight: 52, bgcolor: "var(--panel)", color: "var(--ink)" }}>
      <Button
        onClick={(e) => several && setBranchMenu(e.currentTarget)} startIcon={<StorefrontIcon />} disabled={!several}
        sx={{ textTransform: "none", fontWeight: 700, fontSize: "1rem", color: "var(--ink)", minWidth: 0, "&.Mui-disabled": { color: "var(--ink)" }, whiteSpace: "nowrap", overflow: "hidden" }}
      >
        {branch.name}{several && " ▾"}
      </Button>
      <Menu anchorEl={branchMenu} open={!!branchMenu} onClose={() => setBranchMenu(null)}>
        {profile.branches.map((b) => (
          <MenuItem key={b.id} selected={b.id === branch.id} onClick={() => { setBranchMenu(null); onBranch(b.id); }}>{b.name}</MenuItem>
        ))}
      </Menu>
      <Chip
        size="small" role="status"
        label={online ? (waiting ? `Enviando ${waiting}` : "Al día") : waiting ? `Sin conexión · ${waiting} por enviar` : "Sin conexión"}
        sx={{ fontWeight: 700, borderRadius: "6px", bgcolor: online ? "var(--ok-soft)" : "var(--warn-soft)", color: online ? "var(--ok)" : "var(--warn)" }}
      />
      <Box sx={{ flex: 1 }} />
      <Button onClick={(e) => setUserMenu(e.currentTarget)} sx={{ textTransform: "none", color: "var(--ink)", whiteSpace: "nowrap" }}>{profile.user.name} ▾</Button>
      <Menu anchorEl={userMenu} open={!!userMenu} onClose={() => setUserMenu(null)}>
        <MenuItem onClick={() => { setUserMenu(null); setNight(!night); }}>{night ? "Usar colores de día" : "Usar colores de noche"}</MenuItem>
        <MenuItem onClick={() => { setUserMenu(null); onChangePassword(); }}>Cambiar mi contraseña</MenuItem>
        <MenuItem onClick={() => { setUserMenu(null); onLogout(); }}><LogoutIcon fontSize="small" sx={{ mr: 1 }} />Salir</MenuItem>
      </Menu>
    </Box>
  );
}

function Notices() {
  useStoreVersion();
  return (
    <>
      {getNotices().map((n) => (
        <Alert key={n.id} severity="warning" onClose={() => dismissNotice(n.id)} sx={{ borderRadius: 0 }}>{n.text}</Alert>
      ))}
    </>
  );
}
