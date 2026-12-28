// src/App.tsx
// Shell principal del sistema POS Oxen con barra de navegación lateral moderna (Dribbble Style)
import React, { useEffect, useState } from "react";
import {
  Alert,
  Box,
  Typography,
  CssBaseline,
  IconButton,
  Tooltip,
  Badge,
  Button,
  Chip,
} from "@mui/material";
import { ThemeProvider, createTheme } from "@mui/material/styles";
import PointOfSaleIcon from "@mui/icons-material/PointOfSale";
import TableRestaurantIcon from "@mui/icons-material/TableRestaurant";
import ReceiptIcon from "@mui/icons-material/Receipt";
import AccountBalanceWalletIcon from "@mui/icons-material/AccountBalanceWallet";
import DeliveryDiningIcon from "@mui/icons-material/DeliveryDining";
import PersonIcon from "@mui/icons-material/Person";
import RefreshIcon from "@mui/icons-material/Refresh";
import MenuIcon from "@mui/icons-material/Menu";
import LogoutIcon from "@mui/icons-material/Logout";
import POS from "./components/POS";
import Mesas from "./components/Mesas";
import Ventas from "./components/Ventas";
import Cuadre from "./components/Cuadre";
import Domicilios from "./components/Domicilios";
import Login from "./components/Login";
import { needsNewSession, signOut } from "./data/auth";
import { SESSION_EVENT } from "./data/salesSync";
import {
  TableInfo,
  OrderItem,
  getOccupiedTablesCount,
  getCurrentUser,
  setCurrentUser,
  getAuthSession,
  getDeliveryOrders,
  UserProfile,
} from "./data/store";

const theme = createTheme({
  palette: {
    mode: "dark",
    primary: { main: "#f0b429" },
    secondary: { main: "#d32f2f" },
    background: { default: "#0d0d11", paper: "#16161c" },
  },
  typography: {
    fontFamily:
      "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
  },
  shape: { borderRadius: 14 },
});

type View = "pos" | "mesas" | "domicilios" | "ventas" | "cuadre";

export default function App() {
  const [sessionUser, setSessionUser] = useState<UserProfile | null>(getAuthSession());
  const [currentUser, setUserState] = useState<UserProfile>(sessionUser || getCurrentUser());
  const [view, setView] = useState<View>("pos");
  const [refreshKey, setRefreshKey] = useState(0);

  const [posTable, setPosTable] = useState<TableInfo | null>(null);
  const [posCart, setPosCart] = useState<OrderItem[]>([]);

  const [sessionExpired, setSessionExpired] = useState(needsNewSession());
  useEffect(() => {
    const update = () => setSessionExpired(needsNewSession());
    window.addEventListener(SESSION_EVENT, update);
    return () => window.removeEventListener(SESSION_EVENT, update);
  }, []);

  // Si no hay sesión iniciada, mostrar Login
  if (!sessionUser) {
    return (
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <Login
          onLoginSuccess={(user) => {
            setSessionUser(user);
            setUserState(user);
            setCurrentUser(user);
          }}
        />
      </ThemeProvider>
    );
  }

  const occupiedCount = getOccupiedTablesCount();
  const activeDeliveriesCount = getDeliveryOrders().filter(
    (d) => d.status === "preparacion" || d.status === "en_camino"
  ).length;

  const handleOpenTableOrder = (table: TableInfo, existingItems?: OrderItem[]) => {
    setPosTable(table);
    setPosCart(existingItems || []);
    setView("pos");
  };

  const handleLogout = () => {
    signOut();
    setSessionUser(null);
  };

  const isMesero = currentUser.role === "mesero";

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      {sessionExpired && (
        <Alert
          severity="warning"
          variant="filled"
          action={
            <Button color="inherit" size="small" onClick={handleLogout}>
              Entrar de nuevo
            </Button>
          }
          sx={{ position: "fixed", top: 8, left: "50%", transform: "translateX(-50%)", zIndex: 2000, width: "min(560px, 95vw)" }}
        >
          La sesión venció. Las ventas quedan guardadas en este equipo hasta que vuelva a entrar.
        </Alert>
      )}
      <Box
        sx={{
          display: "flex",
          height: "100vh",
          width: "100vw",
          bgcolor: "#0d0d11",
          overflow: "hidden",
        }}
      >
        {/* ═════════════════════════════════════════════════════════════ */}
        {/* 1. BARRA LATERAL IZQUIERDA (Icon Rail - Desktop y Tablet)     */}
        {/* ═════════════════════════════════════════════════════════════ */}
        <Box
          sx={{
            width: 72,
            bgcolor: "#0f0f13",
            borderRight: "1px solid rgba(255, 255, 255, 0.06)",
            display: { xs: "none", md: "flex" },
            flexDirection: "column",
            alignItems: "center",
            py: 2,
            gap: 2,
            flexShrink: 0,
            zIndex: 10,
          }}
        >
          {/* Logo / Botón Menú superior */}
          <Box
            onClick={() => setView("pos")}
            sx={{
              width: 42,
              height: 42,
              borderRadius: "12px",
              bgcolor: "rgba(240, 180, 41, 0.15)",
              border: "1px solid rgba(240, 180, 41, 0.3)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              fontWeight: 900,
              fontSize: "0.95rem",
              color: "#f0b429",
              transition: "all 0.15s ease",
              "&:hover": {
                bgcolor: "rgba(240, 180, 41, 0.25)",
                transform: "scale(1.05)",
              },
            }}
          >
            OX
          </Box>

          <Box sx={{ width: "60%", borderBottom: "1px solid rgba(255,255,255,0.06)", my: 0.5 }} />

          {/* Icono 1: POS / Vender */}
          <Tooltip title="Terminal de Venta (POS)" placement="right">
            <Box
              onClick={() => setView("pos")}
              sx={{
                width: 44,
                height: 44,
                borderRadius: "14px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
                position: "relative",
                bgcolor: view === "pos" ? "rgba(240, 180, 41, 0.15)" : "transparent",
                color: view === "pos" ? "#f0b429" : "#6c6c7d",
                transition: "all 0.15s ease",
                "&:hover": {
                  color: "#ffffff",
                  bgcolor: "rgba(255, 255, 255, 0.05)",
                },
              }}
            >
              <PointOfSaleIcon sx={{ fontSize: 22 }} />
              {view === "pos" && (
                <Box
                  sx={{
                    position: "absolute",
                    left: -14,
                    width: 3,
                    height: 24,
                    bgcolor: "#f0b429",
                    borderRadius: "0 4px 4px 0",
                    boxShadow: "0 0 8px rgba(240, 180, 41, 0.8)",
                  }}
                />
              )}
            </Box>
          </Tooltip>

          {/* Icono 2: Mesas */}
          <Tooltip title="Salón de Mesas" placement="right">
            <Box
              onClick={() => {
                setView("mesas");
                setRefreshKey((k) => k + 1);
              }}
              sx={{
                width: 44,
                height: 44,
                borderRadius: "14px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
                position: "relative",
                bgcolor: view === "mesas" ? "rgba(240, 180, 41, 0.15)" : "transparent",
                color: view === "mesas" ? "#f0b429" : "#6c6c7d",
                transition: "all 0.15s ease",
                "&:hover": {
                  color: "#ffffff",
                  bgcolor: "rgba(255, 255, 255, 0.05)",
                },
              }}
            >
              <Badge
                badgeContent={occupiedCount}
                color="error"
                sx={{
                  "& .MuiBadge-badge": {
                    fontSize: "0.65rem",
                    height: 16,
                    minWidth: 16,
                    fontWeight: 800,
                  },
                }}
              >
                <TableRestaurantIcon sx={{ fontSize: 22 }} />
              </Badge>
              {view === "mesas" && (
                <Box
                  sx={{
                    position: "absolute",
                    left: -14,
                    width: 3,
                    height: 24,
                    bgcolor: "#f0b429",
                    borderRadius: "0 4px 4px 0",
                    boxShadow: "0 0 8px rgba(240, 180, 41, 0.8)",
                  }}
                />
              )}
            </Box>
          </Tooltip>

          {/* Icono 3: Domicilios */}
          <Tooltip title="Gestión de Domicilios" placement="right">
            <Box
              onClick={() => {
                setView("domicilios");
                setRefreshKey((k) => k + 1);
              }}
              sx={{
                width: 44,
                height: 44,
                borderRadius: "14px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
                position: "relative",
                bgcolor: view === "domicilios" ? "rgba(240, 180, 41, 0.15)" : "transparent",
                color: view === "domicilios" ? "#f0b429" : "#6c6c7d",
                transition: "all 0.15s ease",
                "&:hover": {
                  color: "#ffffff",
                  bgcolor: "rgba(255, 255, 255, 0.05)",
                },
              }}
            >
              <Badge
                badgeContent={activeDeliveriesCount}
                color="primary"
                sx={{
                  "& .MuiBadge-badge": {
                    bgcolor: "#f0b429",
                    color: "#000",
                    fontSize: "0.65rem",
                    height: 16,
                    minWidth: 16,
                    fontWeight: 900,
                  },
                }}
              >
                <DeliveryDiningIcon sx={{ fontSize: 24 }} />
              </Badge>
              {view === "domicilios" && (
                <Box
                  sx={{
                    position: "absolute",
                    left: -14,
                    width: 3,
                    height: 24,
                    bgcolor: "#f0b429",
                    borderRadius: "0 4px 4px 0",
                    boxShadow: "0 0 8px rgba(240, 180, 41, 0.8)",
                  }}
                />
              )}
            </Box>
          </Tooltip>

          {/* Icono 4: Facturas / Ventas */}
          <Tooltip title="Facturas y Devoluciones" placement="right">
            <Box
              onClick={() => {
                setView("ventas");
                setRefreshKey((k) => k + 1);
              }}
              sx={{
                width: 44,
                height: 44,
                borderRadius: "14px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
                position: "relative",
                bgcolor: view === "ventas" ? "rgba(240, 180, 41, 0.15)" : "transparent",
                color: view === "ventas" ? "#f0b429" : "#6c6c7d",
                transition: "all 0.15s ease",
                "&:hover": {
                  color: "#ffffff",
                  bgcolor: "rgba(255, 255, 255, 0.05)",
                },
              }}
            >
              <ReceiptIcon sx={{ fontSize: 22 }} />
              {view === "ventas" && (
                <Box
                  sx={{
                    position: "absolute",
                    left: -14,
                    width: 3,
                    height: 24,
                    bgcolor: "#f0b429",
                    borderRadius: "0 4px 4px 0",
                    boxShadow: "0 0 8px rgba(240, 180, 41, 0.8)",
                  }}
                />
              )}
            </Box>
          </Tooltip>

          {/* Icono 5: Movimiento de Caja / Cuadre */}
          {!isMesero && (
            <Tooltip title="Cierre de Caja y Cuadre" placement="right">
              <Box
                onClick={() => {
                  setView("cuadre");
                  setRefreshKey((k) => k + 1);
                }}
                sx={{
                  width: 44,
                  height: 44,
                  borderRadius: "14px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                  position: "relative",
                  bgcolor: view === "cuadre" ? "rgba(240, 180, 41, 0.15)" : "transparent",
                  color: view === "cuadre" ? "#f0b429" : "#6c6c7d",
                  transition: "all 0.15s ease",
                  "&:hover": {
                    color: "#ffffff",
                    bgcolor: "rgba(255, 255, 255, 0.05)",
                  },
                }}
              >
                <AccountBalanceWalletIcon sx={{ fontSize: 22 }} />
                {view === "cuadre" && (
                  <Box
                    sx={{
                      position: "absolute",
                      left: -14,
                      width: 3,
                      height: 24,
                      bgcolor: "#f0b429",
                      borderRadius: "0 4px 4px 0",
                      boxShadow: "0 0 8px rgba(240, 180, 41, 0.8)",
                    }}
                  />
                )}
              </Box>
            </Tooltip>
          )}

          {/* Icono Inferior: Cerrar Sesión */}
          <Tooltip title="Cerrar Sesión" placement="right">
            <Box
              onClick={handleLogout}
              sx={{
                width: 40,
                height: 40,
                borderRadius: "12px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
                color: "#ff5252",
                bgcolor: "rgba(255, 82, 82, 0.08)",
                border: "1px solid rgba(255, 82, 82, 0.2)",
                mt: "auto",
                transition: "all 0.15s ease",
                "&:hover": {
                  bgcolor: "rgba(255, 82, 82, 0.2)",
                  transform: "scale(1.05)",
                },
              }}
            >
              <LogoutIcon sx={{ fontSize: 19 }} />
            </Box>
          </Tooltip>
        </Box>

        {/* ═════════════════════════════════════════════════════════════ */}
        {/* 2. ESPACIO DE TRABAJO PRINCIPAL SEGÚN LA VISTA ACTIVA         */}
        {/* ═════════════════════════════════════════════════════════════ */}
        <Box
          sx={{
            flex: 1,
            overflow: "hidden",
            bgcolor: "#0d0d11",
            pb: { xs: "60px", md: 0 },
            height: "100%",
            width: { xs: "100%", md: "calc(100% - 72px)" },
          }}
        >
          {view === "pos" && (
            <POS
              currentUser={currentUser}
              initialTable={posTable}
              initialCart={posCart}
              onClearInitialTable={() => {
                setPosTable(null);
                setPosCart([]);
              }}
              onOrderComplete={() => {
                setPosTable(null);
                setPosCart([]);
                setRefreshKey((k) => k + 1);
              }}
              onNavigateToMesas={() => setView("mesas")}
              onNavigateToVentas={() => setView("ventas")}
            />
          )}

          {view === "mesas" && (
            <Mesas
              key={refreshKey}
              currentUser={currentUser}
              onOpenTableOrder={handleOpenTableOrder}
              onRefresh={() => setRefreshKey((k) => k + 1)}
            />
          )}

          {view === "domicilios" && (
            <Domicilios
              key={refreshKey}
              currentUser={currentUser}
              onNewDeliveryClick={() => setView("pos")}
            />
          )}

          {view === "ventas" && (
            <Ventas
              key={refreshKey}
              currentUser={currentUser}
              onRefresh={() => setRefreshKey((k) => k + 1)}
              onRestoreOrderToPOS={(items, table) => {
                setPosTable(table || null);
                setPosCart(items);
                setView("pos");
              }}
              onNavigateToMesas={() => setView("mesas")}
            />
          )}

          {view === "cuadre" && (
            <Cuadre
              key={refreshKey}
              currentUser={currentUser}
              onShiftClosed={() => setRefreshKey((k) => k + 1)}
              onNavigateToMesas={() => setView("mesas")}
              onNavigateToDomicilios={() => setView("domicilios")}
            />
          )}
        </Box>

        {/* ═════════════════════════════════════════════════════════════ */}
        {/* 3. BARRA DE NAVEGACIÓN INFERIOR (MÓVIL / PANTALLAS PEQUEÑAS)  */}
        {/* ═════════════════════════════════════════════════════════════ */}
        <Box
          sx={{
            display: { xs: "flex", md: "none" },
            position: "fixed",
            bottom: 0,
            left: 0,
            right: 0,
            height: 60,
            bgcolor: "#111116",
            borderTop: "1px solid rgba(255, 255, 255, 0.08)",
            zIndex: 1200,
            alignItems: "center",
            justifyContent: "space-around",
            px: 1,
            boxShadow: "0 -4px 20px rgba(0,0,0,0.5)",
          }}
        >
          {/* POS */}
          <Box
            onClick={() => setView("pos")}
            sx={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              cursor: "pointer",
              color: view === "pos" ? "#f0b429" : "#777788",
              gap: 0.3,
            }}
          >
            <PointOfSaleIcon sx={{ fontSize: 21 }} />
            <Typography variant="caption" sx={{ fontSize: "0.68rem", fontWeight: 700 }}>
              POS
            </Typography>
          </Box>

          {/* Mesas */}
          <Box
            onClick={() => {
              setView("mesas");
              setRefreshKey((k) => k + 1);
            }}
            sx={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              cursor: "pointer",
              color: view === "mesas" ? "#f0b429" : "#777788",
              gap: 0.3,
              position: "relative",
            }}
          >
            <Badge badgeContent={occupiedCount} color="error" max={9}>
              <TableRestaurantIcon sx={{ fontSize: 21 }} />
            </Badge>
            <Typography variant="caption" sx={{ fontSize: "0.68rem", fontWeight: 700 }}>
              Mesas
            </Typography>
          </Box>

          {/* Domicilios */}
          <Box
            onClick={() => {
              setView("domicilios");
              setRefreshKey((k) => k + 1);
            }}
            sx={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              cursor: "pointer",
              color: view === "domicilios" ? "#f0b429" : "#777788",
              gap: 0.3,
              position: "relative",
            }}
          >
            <Badge badgeContent={activeDeliveriesCount} color="warning" max={9}>
              <DeliveryDiningIcon sx={{ fontSize: 21 }} />
            </Badge>
            <Typography variant="caption" sx={{ fontSize: "0.68rem", fontWeight: 700 }}>
              Envíos
            </Typography>
          </Box>

          {/* Facturas */}
          <Box
            onClick={() => {
              setView("ventas");
              setRefreshKey((k) => k + 1);
            }}
            sx={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              cursor: "pointer",
              color: view === "ventas" ? "#f0b429" : "#777788",
              gap: 0.3,
            }}
          >
            <ReceiptIcon sx={{ fontSize: 21 }} />
            <Typography variant="caption" sx={{ fontSize: "0.68rem", fontWeight: 700 }}>
              Facturas
            </Typography>
          </Box>

          {/* Cuadre (si no es mesero) */}
          {!isMesero && (
            <Box
              onClick={() => {
                setView("cuadre");
                setRefreshKey((k) => k + 1);
              }}
              sx={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                cursor: "pointer",
                color: view === "cuadre" ? "#f0b429" : "#777788",
                gap: 0.3,
              }}
            >
              <AccountBalanceWalletIcon sx={{ fontSize: 21 }} />
              <Typography variant="caption" sx={{ fontSize: "0.68rem", fontWeight: 700 }}>
                Cuadre
              </Typography>
            </Box>
          )}

          {/* Salir */}
          <Box
            onClick={handleLogout}
            sx={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              cursor: "pointer",
              color: "#ff5252",
              gap: 0.3,
            }}
          >
            <LogoutIcon sx={{ fontSize: 20 }} />
            <Typography variant="caption" sx={{ fontSize: "0.68rem", fontWeight: 700 }}>
              Salir
            </Typography>
          </Box>
        </Box>
      </Box>
    </ThemeProvider>
  );
}
