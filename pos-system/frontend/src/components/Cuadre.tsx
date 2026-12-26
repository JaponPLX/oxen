// src/components/Cuadre.tsx
// Cierre de Caja, Flujo de Fondos y Arqueo Fiscal con estética ultra-moderna OXEN
import React, { useState } from "react";
import {
  Box,
  Typography,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Alert,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
  Divider,
  Chip,
  IconButton,
} from "@mui/material";
import LockIcon from "@mui/icons-material/Lock";
import RefreshIcon from "@mui/icons-material/Refresh";
import RemoveCircleOutlineIcon from "@mui/icons-material/RemoveCircleOutline";
import FileDownloadIcon from "@mui/icons-material/FileDownload";
import AccountBalanceWalletIcon from "@mui/icons-material/AccountBalanceWallet";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import PointOfSaleIcon from "@mui/icons-material/PointOfSale";
import PrintIcon from "@mui/icons-material/Print";
import EditIcon from "@mui/icons-material/Edit";
import CheckIcon from "@mui/icons-material/Check";
import CloseIcon from "@mui/icons-material/Close";
import PaymentIcon from "@mui/icons-material/Payment";
import PictureAsPdfIcon from "@mui/icons-material/PictureAsPdf";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import TableRestaurantIcon from "@mui/icons-material/TableRestaurant";
import DeliveryDiningIcon from "@mui/icons-material/DeliveryDining";
import {
  getDailySummary,
  closeCashShift,
  setInitialCash,
  addExpense,
  getActiveTableOrders,
  getDeliveryOrders,
  UserProfile,
  TableOrder,
  DeliveryOrder,
} from "../data/store";
import { formatPrice } from "../data/menu";
import ShiftReportModal, { ShiftReportData, generateShiftPDF } from "./ShiftReportModal";

interface CuadreProps {
  currentUser: UserProfile;
  onShiftClosed: () => void;
  onNavigateToMesas?: () => void;
  onNavigateToDomicilios?: () => void;
}

export default function Cuadre({
  currentUser,
  onShiftClosed,
  onNavigateToMesas,
  onNavigateToDomicilios,
}: CuadreProps) {
  const [, setRefreshKey] = useState(0);
  const summary = getDailySummary();
  const netCashBalance = summary.totalCash - summary.expensesCash;

  // Modales
  const [showCloseDialog, setShowCloseDialog] = useState(false);
  const [showExpenseDialog, setShowExpenseDialog] = useState(false);
  const [expenseDesc, setExpenseDesc] = useState("");
  const [expenseAmount, setExpenseAmount] = useState("");
  const [actualCash, setActualCash] = useState<string>("");
  const [closingNotes, setClosingNotes] = useState("");
  const [alertMsg, setAlertMsg] = useState<string | null>(null);

  // Modal de bloqueo si hay cuentas sin cobrar
  const [blockerData, setBlockerData] = useState<{
    open: boolean;
    tables: TableOrder[];
    deliveries: DeliveryOrder[];
  } | null>(null);

  // Modal de Reporte / Tirilla de Cierre
  const [shiftReportData, setShiftReportData] = useState<ShiftReportData | null>(null);

  const canManage = currentUser.role === "admin";

  const handleOpenCloseShift = () => {
    // 1. Verificar si hay productos pendientes en mesas
    const activeTables = getActiveTableOrders();
    const pendingTables = Object.values(activeTables).filter(
      (t) => t.items && t.items.length > 0
    );

    // 2. Verificar si hay domicilios en preparación o en camino
    const activeDeliveries = getDeliveryOrders().filter(
      (d) => d.status === "preparacion" || d.status === "en_camino"
    );

    if (pendingTables.length > 0 || activeDeliveries.length > 0) {
      setBlockerData({
        open: true,
        tables: pendingTables,
        deliveries: activeDeliveries,
      });
      return;
    }

    setActualCash(String(netCashBalance));
    setShowCloseDialog(true);
  };

  const handleAddExpense = () => {
    const amount = Number(expenseAmount) || 0;
    if (amount <= 0 || !expenseDesc.trim()) return;

    addExpense(expenseDesc.trim(), amount, "efectivo");
    setShowExpenseDialog(false);
    setExpenseDesc("");
    setExpenseAmount("");
    setRefreshKey((k) => k + 1);
    setAlertMsg(`Salida de ${formatPrice(amount)} registrada en caja.`);
  };

  const handleConfirmClose = () => {
    // Un cajón vacío es un conteo válido: 0 no debe reemplazarse por lo esperado.
    const counted = actualCash.trim() === "" ? netCashBalance : Number(actualCash);
    const closing = closeCashShift(
      currentUser.name,
      0,
      counted,
      closingNotes.trim() || undefined
    );
    setShowCloseDialog(false);

    // Preparar datos para imprimir tirilla de cierre
    const reportData: ShiftReportData = {
      reportId: closing.id,
      closedAt: closing.closedAt,
      closedBy: closing.closedBy,
      initialCash: 0,
      totalSales: summary.totalSales,
      orderCount: summary.orderCount,
      totalCash: summary.totalCash,
      countCash: summary.countCash,
      totalBancolombia: summary.totalBancolombia,
      countBancolombia: summary.countBancolombia,
      totalNequi: summary.totalNequi,
      countNequi: summary.countNequi,
      totalDaviplata: summary.totalDaviplata,
      countDaviplata: summary.countDaviplata,
      totalCard: summary.totalCard,
      countCard: summary.countCard,
      totalTransfer: summary.totalTransfer,
      countTransfer: summary.countTransfer,
      expensesCash: summary.expensesCash,
      totalRefunded: summary.totalRefunded,
      expectedCash: netCashBalance,
      actualCashCounted: closing.actualCashCounted,
      cashDifference: closing.cashDifference,
      notes: closing.notes,
    };

    setShiftReportData(reportData);
    onShiftClosed();
    setAlertMsg("Cierre de caja completado con éxito. Se generó el comprobante.");
  };

  const handleOpenPrintCurrentShift = () => {
    const reportData: ShiftReportData = {
      reportId: `TURNO-${Date.now().toString().slice(-4)}`,
      closedAt: new Date().toISOString(),
      closedBy: currentUser.name,
      initialCash: 0,
      totalSales: summary.totalSales,
      orderCount: summary.orderCount,
      totalCash: summary.totalCash,
      countCash: summary.countCash,
      totalBancolombia: summary.totalBancolombia,
      countBancolombia: summary.countBancolombia,
      totalNequi: summary.totalNequi,
      countNequi: summary.countNequi,
      totalDaviplata: summary.totalDaviplata,
      countDaviplata: summary.countDaviplata,
      totalCard: summary.totalCard,
      countCard: summary.countCard,
      totalTransfer: summary.totalTransfer,
      countTransfer: summary.countTransfer,
      expensesCash: summary.expensesCash,
      totalRefunded: summary.totalRefunded,
      expectedCash: netCashBalance,
      actualCashCounted: netCashBalance,
      cashDifference: 0,
      notes: "Reporte preliminar generado a petición",
    };
    setShiftReportData(reportData);
  };

  const handleQuickDownloadPDF = () => {
    generateShiftPDF({
      reportId: `TURNO-${Date.now().toString().slice(-4)}`,
      closedAt: new Date().toISOString(),
      closedBy: currentUser.name,
      initialCash: 0,
      totalSales: summary.totalSales,
      orderCount: summary.orderCount,
      totalCash: summary.totalCash,
      countCash: summary.countCash,
      totalBancolombia: summary.totalBancolombia,
      countBancolombia: summary.countBancolombia,
      totalNequi: summary.totalNequi,
      countNequi: summary.countNequi,
      totalDaviplata: summary.totalDaviplata,
      countDaviplata: summary.countDaviplata,
      totalCard: summary.totalCard,
      countCard: summary.countCard,
      totalTransfer: summary.totalTransfer,
      countTransfer: summary.countTransfer,
      expensesCash: summary.expensesCash,
      totalRefunded: summary.totalRefunded,
      expectedCash: netCashBalance,
      actualCashCounted: netCashBalance,
      cashDifference: 0,
      notes: "Arqueo de turno en curso - Popayán",
    });
  };

  const exportTableToCSV = (filename: string, rows: (string | number)[][]) => {
    const csvContent =
      "data:text/csv;charset=utf-8," +
      rows.map((e) => e.map((cell) => `"${cell}"`).join(",")).join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `${filename}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <Box
      sx={{
        p: { xs: 2, md: 3.5 },
        height: "100vh",
        overflowY: "auto",
        bgcolor: "#0d0d11",
        color: "white",
        "&::-webkit-scrollbar": { width: 6 },
        "&::-webkit-scrollbar-thumb": {
          bgcolor: "rgba(255,255,255,0.08)",
          borderRadius: 3,
        },
      }}
    >
      {/* ═══════ HEADER MODERNO CON ACCIONES RÁPIDAS ═══════ */}
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 2,
          mb: 3,
        }}
      >
        <Box>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1.2 }}>
            <Box
              sx={{
                width: 40,
                height: 40,
                borderRadius: "14px",
                bgcolor: "rgba(240, 180, 41, 0.15)",
                color: "#f0b429",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <AccountBalanceWalletIcon sx={{ fontSize: 22 }} />
            </Box>
            <Typography variant="h4" fontWeight={900} color="white" sx={{ fontSize: "1.75rem" }}>
              Cierre de Caja y Cuadre Fiscal
            </Typography>
          </Box>
          <Typography variant="caption" sx={{ color: "#777788", mt: 0.5, display: "block" }}>
            Turno activo • Responsable: <strong style={{ color: "#fff" }}>{currentUser.name}</strong> ({currentUser.role.toUpperCase()}) • {new Date().toLocaleDateString("es-CO", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
          </Typography>
        </Box>

        {/* Acciones principales */}
        <Box sx={{ display: "flex", gap: 1.2, flexWrap: "wrap" }}>
          <Tooltip title="Actualizar datos">
            <IconButton
              size="small"
              onClick={() => setRefreshKey((k) => k + 1)}
              sx={{
                bgcolor: "#16161c",
                color: "#888899",
                border: "1px solid rgba(255,255,255,0.08)",
                p: 1,
                "&:hover": { color: "white", bgcolor: "#22222c" },
              }}
            >
              <RefreshIcon sx={{ fontSize: 20 }} />
            </IconButton>
          </Tooltip>

          <Button
            variant="outlined"
            onClick={handleOpenPrintCurrentShift}
            startIcon={<PrintIcon />}
            sx={{
              color: "#f0b429",
              borderColor: "rgba(240, 180, 41, 0.4)",
              borderRadius: "14px",
              fontWeight: 800,
              fontSize: "0.82rem",
              textTransform: "none",
              px: 2,
              "&:hover": { borderColor: "#f0b429", bgcolor: "rgba(240, 180, 41, 0.1)" },
            }}
          >
            Imprimir Reporte (80mm)
          </Button>

          <Button
            variant="outlined"
            onClick={handleOpenPrintCurrentShift}
            startIcon={<PictureAsPdfIcon sx={{ color: "#ff5252" }} />}
            sx={{
              color: "#ffffff",
              borderColor: "rgba(255, 82, 82, 0.4)",
              borderRadius: "14px",
              fontWeight: 800,
              fontSize: "0.82rem",
              textTransform: "none",
              px: 2,
              "&:hover": { borderColor: "#ff5252", bgcolor: "rgba(255, 82, 82, 0.1)" },
            }}
          >
            Sacar PDF / Factura
          </Button>

          {canManage && (
            <Button
              variant="outlined"
              onClick={() => setShowExpenseDialog(true)}
              startIcon={<RemoveCircleOutlineIcon />}
              sx={{
                color: "#ff5252",
                borderColor: "rgba(255, 82, 82, 0.4)",
                borderRadius: "14px",
                fontWeight: 800,
                fontSize: "0.82rem",
                textTransform: "none",
                px: 2,
                "&:hover": { borderColor: "#ff5252", bgcolor: "rgba(255, 82, 82, 0.1)" },
              }}
            >
              Registrar Gasto
            </Button>
          )}

          {canManage && (
            <Button
              variant="contained"
              onClick={handleOpenCloseShift}
              startIcon={<LockIcon />}
              sx={{
                bgcolor: "#f0b429",
                color: "#000",
                fontWeight: 900,
                fontSize: "0.85rem",
                borderRadius: "14px",
                textTransform: "none",
                px: 2.2,
                boxShadow: "0 4px 15px rgba(240, 180, 41, 0.25)",
                "&:hover": { bgcolor: "#e5a93c" },
              }}
            >
              Cierre Final de Caja
            </Button>
          )}
        </Box>
      </Box>

      {/* Alerta de notificación */}
      {alertMsg && (
        <Alert
          severity="success"
          onClose={() => setAlertMsg(null)}
          sx={{
            mb: 3,
            bgcolor: "rgba(105, 240, 174, 0.1)",
            color: "#69f0ae",
            border: "1px solid rgba(105, 240, 174, 0.3)",
            borderRadius: "14px",
            fontWeight: 700,
          }}
        >
          {alertMsg}
        </Alert>
      )}

      {/* ═══════ KPI SUMMARY CARDS (4 TARJETAS MODERNAS) ═══════ */}
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "1fr",
            sm: "repeat(2, 1fr)",
            lg: "repeat(4, 1fr)",
          },
          gap: 2,
          mb: 3.5,
        }}
      >
        {/* 1. Efectivo Cobrado */}
        <Box
          sx={{
            bgcolor: "#16161c",
            border: "1px solid rgba(255,255,255,0.06)",
            borderRadius: "18px",
            p: 2.2,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", mb: 1 }}>
            <Typography variant="caption" sx={{ color: "#888899", fontWeight: 700, textTransform: "uppercase" }}>
              Efectivo Cobrado
            </Typography>
            <Chip
              size="small"
              label={`${summary.countCash} Cobros`}
              sx={{
                bgcolor: "rgba(240, 180, 41, 0.12)",
                color: "#f0b429",
                fontWeight: 800,
                fontSize: "0.7rem",
                borderRadius: "10px",
              }}
            />
          </Box>
          <Typography variant="h5" fontWeight={900} sx={{ color: "#f0b429", letterSpacing: 0.3 }}>
            {formatPrice(summary.totalCash)}
          </Typography>
          <Typography variant="caption" sx={{ color: "#666677", mt: 1 }}>
            Total recibido en billetes y monedas hoy
          </Typography>
        </Box>

        {/* 2. Ventas del Turno */}
        <Box
          sx={{
            bgcolor: "#16161c",
            border: "1px solid rgba(255,255,255,0.06)",
            borderRadius: "18px",
            p: 2.2,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", mb: 1 }}>
            <Typography variant="caption" sx={{ color: "#888899", fontWeight: 700, textTransform: "uppercase" }}>
              Venta Total Turno
            </Typography>
            <Chip
              size="small"
              label={`${summary.orderCount} Pedidos`}
              sx={{
                bgcolor: "rgba(105, 240, 174, 0.12)",
                color: "#69f0ae",
                fontWeight: 800,
                fontSize: "0.7rem",
                borderRadius: "10px",
              }}
            />
          </Box>
          <Typography variant="h5" fontWeight={900} sx={{ color: "#69f0ae", letterSpacing: 0.3 }}>
            {formatPrice(summary.totalSales)}
          </Typography>
          <Typography variant="caption" sx={{ color: "#666677", mt: 1 }}>
            Total facturado hoy en todos los medios
          </Typography>
        </Box>

        {/* 3. Saldo Neto en Cajón */}
        <Box
          sx={{
            bgcolor: "#181822",
            border: "1px solid rgba(240, 180, 41, 0.35)",
            borderRadius: "18px",
            p: 2.2,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            boxShadow: "0 4px 20px rgba(0,0,0,0.4)",
          }}
        >
          <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", mb: 1 }}>
            <Typography variant="caption" sx={{ color: "#f0b429", fontWeight: 800, textTransform: "uppercase" }}>
              Efectivo Neto en Cajón
            </Typography>
            <PointOfSaleIcon sx={{ color: "#f0b429", fontSize: 20 }} />
          </Box>
          <Typography variant="h5" fontWeight={900} sx={{ color: "#ffffff", letterSpacing: 0.3 }}>
            {formatPrice(netCashBalance)}
          </Typography>
          <Typography variant="caption" sx={{ color: "#888899", mt: 1 }}>
            Efectivo cobrado menos gastos en efectivo
          </Typography>
        </Box>

        {/* 4. Medios Digitales */}
        <Box
          sx={{
            bgcolor: "#16161c",
            border: "1px solid rgba(255,255,255,0.06)",
            borderRadius: "18px",
            p: 2.2,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", mb: 1 }}>
            <Typography variant="caption" sx={{ color: "#888899", fontWeight: 700, textTransform: "uppercase" }}>
              Medios Digitales / Bancos
            </Typography>
            <PaymentIcon sx={{ color: "#64b5f6", fontSize: 20 }} />
          </Box>
          <Typography variant="h5" fontWeight={900} sx={{ color: "#64b5f6", letterSpacing: 0.3 }}>
            {formatPrice(summary.totalOtherMethods)}
          </Typography>
          <Typography variant="caption" sx={{ color: "#666677", mt: 1 }}>
            QR Bancolombia, Nequi, Daviplata, Tarjetas
          </Typography>
        </Box>
      </Box>

      {/* ═══════ SECCIÓN 1: MOVIMIENTO DE CAJA (TABLA PRINCIPAL) ═══════ */}
      <Box sx={{ mb: 4 }}>
        <Box
          sx={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            mb: 1.8,
          }}
        >
          <Typography variant="h6" fontWeight={800} sx={{ color: "white", fontSize: "1.15rem" }}>
            Movimiento de Caja Diario
          </Typography>
          <Button
            size="small"
            variant="outlined"
            onClick={() =>
              exportTableToCSV("Movimiento_Caja_Oxen", [
                ["Concepto", "Efectivo", "Otros Medios", "Total"],
                ["Venta del Día", summary.totalCash, summary.totalOtherMethods, summary.totalSales],
                ["Gastos / Salidas", -summary.expensesCash, 0, -summary.expensesCash],
                ["Domicilios", summary.salesDomicilios, 0, summary.salesDomicilios],
                [
                  "Total Efectivo Neto",
                  netCashBalance,
                  summary.totalOtherMethods,
                  netCashBalance + summary.totalOtherMethods,
                ],
                ["Devoluciones", -summary.totalRefunded, 0, -summary.totalRefunded],
              ])
            }
            startIcon={<FileDownloadIcon sx={{ fontSize: 16 }} />}
            sx={{
              color: "#aaaabb",
              borderColor: "rgba(255,255,255,0.12)",
              borderRadius: "12px",
              textTransform: "none",
              fontSize: "0.78rem",
              fontWeight: 700,
              py: 0.5,
              px: 1.6,
              "&:hover": { borderColor: "#f0b429", color: "#f0b429" },
            }}
          >
            Exportar Excel
          </Button>
        </Box>

        <TableContainer
          sx={{
            bgcolor: "#16161c",
            border: "1px solid rgba(255,255,255,0.06)",
            borderRadius: "18px",
            overflowX: "auto",
          }}
        >
          <Table size="small" sx={{ minWidth: 550 }}>
            <TableHead>
              <TableRow sx={{ bgcolor: "#1a1a24" }}>
                <TableCell sx={{ color: "#888899", fontWeight: 800, py: 1.4, fontSize: "0.78rem", width: "40%", borderColor: "rgba(255,255,255,0.06)" }}>
                  CONCEPTO
                </TableCell>
                <TableCell align="right" sx={{ color: "#888899", fontWeight: 800, py: 1.4, fontSize: "0.78rem", width: "20%", borderColor: "rgba(255,255,255,0.06)" }}>
                  EFECTIVO
                </TableCell>
                <TableCell align="right" sx={{ color: "#888899", fontWeight: 800, py: 1.4, fontSize: "0.78rem", width: "20%", borderColor: "rgba(255,255,255,0.06)" }}>
                  OTROS MEDIOS
                </TableCell>
                <TableCell align="right" sx={{ color: "#888899", fontWeight: 800, py: 1.4, fontSize: "0.78rem", width: "20%", borderColor: "rgba(255,255,255,0.06)" }}>
                  TOTAL
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {/* Venta */}
              <TableRow sx={{ "&:hover": { bgcolor: "rgba(255,255,255,0.02)" } }}>
                <TableCell sx={{ color: "white", fontWeight: 600, py: 1.2, borderColor: "rgba(255,255,255,0.04)" }}>
                  Venta del Día
                </TableCell>
                <TableCell align="right" sx={{ color: "#69f0ae", fontWeight: 800, borderColor: "rgba(255,255,255,0.04)" }}>
                  {formatPrice(summary.totalCash)}
                </TableCell>
                <TableCell align="right" sx={{ color: "#64b5f6", fontWeight: 800, borderColor: "rgba(255,255,255,0.04)" }}>
                  {formatPrice(summary.totalOtherMethods)}
                </TableCell>
                <TableCell align="right" sx={{ color: "white", fontWeight: 900, borderColor: "rgba(255,255,255,0.04)" }}>
                  {formatPrice(summary.totalSales)}
                </TableCell>
              </TableRow>

              {/* Salidas de Caja / Gastos */}
              <TableRow sx={{ "&:hover": { bgcolor: "rgba(255,255,255,0.02)" } }}>
                <TableCell sx={{ color: "#ff5252", fontWeight: 600, py: 1.2, borderColor: "rgba(255,255,255,0.04)" }}>
                  Gastos / Salidas en Efectivo
                </TableCell>
                <TableCell align="right" sx={{ color: "#ff5252", fontWeight: 800, borderColor: "rgba(255,255,255,0.04)" }}>
                  {summary.expensesCash > 0 ? `-${formatPrice(summary.expensesCash)}` : "$ 0"}
                </TableCell>
                <TableCell align="right" sx={{ color: "#555566", borderColor: "rgba(255,255,255,0.04)" }}>
                  $ 0
                </TableCell>
                <TableCell align="right" sx={{ color: "#ff5252", fontWeight: 800, borderColor: "rgba(255,255,255,0.04)" }}>
                  {summary.expensesCash > 0 ? `-${formatPrice(summary.expensesCash)}` : "$ 0"}
                </TableCell>
              </TableRow>

              {/* Domicilios */}
              <TableRow sx={{ "&:hover": { bgcolor: "rgba(255,255,255,0.02)" } }}>
                <TableCell sx={{ color: "#aaaabb", fontWeight: 500, py: 1.2, borderColor: "rgba(255,255,255,0.04)" }}>
                  Domicilios / Para Llevar
                </TableCell>
                <TableCell align="right" sx={{ color: "#aaaabb", borderColor: "rgba(255,255,255,0.04)" }}>
                  {formatPrice(summary.salesDomicilios)}
                </TableCell>
                <TableCell align="right" sx={{ color: "#555566", borderColor: "rgba(255,255,255,0.04)" }}>
                  $ 0
                </TableCell>
                <TableCell align="right" sx={{ color: "#aaaabb", fontWeight: 600, borderColor: "rgba(255,255,255,0.04)" }}>
                  {formatPrice(summary.salesDomicilios)}
                </TableCell>
              </TableRow>

              {/* Devoluciones */}
              {summary.totalRefunded > 0 && (
                <TableRow sx={{ "&:hover": { bgcolor: "rgba(255,255,255,0.02)" } }}>
                  <TableCell sx={{ color: "#ff5252", fontWeight: 600, py: 1.2, borderColor: "rgba(255,255,255,0.04)" }}>
                    Cortesías / Devoluciones
                  </TableCell>
                  <TableCell align="right" sx={{ color: "#ff5252", fontWeight: 800, borderColor: "rgba(255,255,255,0.04)" }}>
                    -{formatPrice(summary.totalRefunded)}
                  </TableCell>
                  <TableCell align="right" sx={{ color: "#555566", borderColor: "rgba(255,255,255,0.04)" }}>
                    $ 0
                  </TableCell>
                  <TableCell align="right" sx={{ color: "#ff5252", fontWeight: 800, borderColor: "rgba(255,255,255,0.04)" }}>
                    -{formatPrice(summary.totalRefunded)}
                  </TableCell>
                </TableRow>
              )}

              {/* ═══════ FILA DESTACADA: TOTAL EFECTIVO NETO A ENTREGAR ═══════ */}
              <TableRow
                sx={{
                  bgcolor: "rgba(240, 180, 41, 0.1)",
                  borderTop: "2px solid #f0b429",
                  borderBottom: "2px solid #f0b429",
                }}
              >
                <TableCell sx={{ color: "white", fontWeight: 900, fontSize: "0.95rem", py: 1.6, borderColor: "#f0b429" }}>
                  TOTAL EFECTIVO NETO A ENTREGAR (EN CAJA)
                </TableCell>
                <TableCell align="right" sx={{ color: "#f0b429", fontWeight: 900, fontSize: "1.1rem", borderColor: "#f0b429" }}>
                  {formatPrice(netCashBalance)}
                </TableCell>
                <TableCell align="right" sx={{ color: "#64b5f6", fontWeight: 800, fontSize: "0.95rem", borderColor: "#f0b429" }}>
                  {formatPrice(summary.totalOtherMethods)}
                </TableCell>
                <TableCell align="right" sx={{ color: "#ffffff", fontWeight: 900, fontSize: "1.1rem", borderColor: "#f0b429" }}>
                  {formatPrice(netCashBalance + summary.totalOtherMethods)}
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </TableContainer>
      </Box>

      {/* ═══════ SECCIÓN 2: MEDIOS DE PAGO Y CLASIFICACIÓN (2 COLUMNAS) ═══════ */}
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", lg: "repeat(2, 1fr)" },
          gap: 3,
          pb: 4,
        }}
      >
        {/* Desglose Medios de Pago */}
        <Box>
          <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 1.8 }}>
            <Typography variant="h6" fontWeight={800} sx={{ color: "white", fontSize: "1.1rem" }}>
              Desglose de Medios de Pago
            </Typography>
            <Button
              size="small"
              variant="outlined"
              onClick={() =>
                exportTableToCSV("Medios_de_Pago_Oxen", [
                  ["Medio", "Transacciones", "Total"],
                  ["Efectivo", summary.countCash, summary.totalCash],
                  ["Bancolombia QR", summary.countBancolombia, summary.totalBancolombia],
                  ["Nequi", summary.countNequi, summary.totalNequi],
                  ["Daviplata", summary.countDaviplata, summary.totalDaviplata],
                  ["Datáfono / Tarjetas", summary.countCard, summary.totalCard],
                  ["TOTAL", summary.orderCount, summary.totalSales],
                ])
              }
              sx={{
                color: "#aaaabb",
                borderColor: "rgba(255,255,255,0.12)",
                borderRadius: "12px",
                textTransform: "none",
                fontSize: "0.75rem",
                fontWeight: 700,
                py: 0.4,
                px: 1.4,
                "&:hover": { borderColor: "#f0b429", color: "#f0b429" },
              }}
            >
              Exportar
            </Button>
          </Box>

          <TableContainer
            sx={{
              bgcolor: "#16161c",
              border: "1px solid rgba(255,255,255,0.06)",
              borderRadius: "18px",
              overflowX: "auto",
            }}
          >
            <Table size="small" sx={{ minWidth: 400 }}>
              <TableHead>
                <TableRow sx={{ bgcolor: "#1a1a24" }}>
                  <TableCell sx={{ color: "#888899", fontWeight: 800, py: 1.2, fontSize: "0.75rem", borderColor: "rgba(255,255,255,0.06)" }}>
                    CANAL DE PAGO
                  </TableCell>
                  <TableCell align="center" sx={{ color: "#888899", fontWeight: 800, py: 1.2, fontSize: "0.75rem", borderColor: "rgba(255,255,255,0.06)" }}>
                    TRANSACCIONES
                  </TableCell>
                  <TableCell align="right" sx={{ color: "#888899", fontWeight: 800, py: 1.2, fontSize: "0.75rem", borderColor: "rgba(255,255,255,0.06)" }}>
                    TOTAL RECAUDADO
                  </TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                <TableRow sx={{ "&:hover": { bgcolor: "rgba(255,255,255,0.02)" } }}>
                  <TableCell sx={{ color: "white", fontWeight: 700, py: 1, borderColor: "rgba(255,255,255,0.04)" }}>
                    Efectivo
                  </TableCell>
                  <TableCell align="center" sx={{ color: "#888899", borderColor: "rgba(255,255,255,0.04)" }}>
                    {summary.countCash}
                  </TableCell>
                  <TableCell align="right" sx={{ color: "#69f0ae", fontWeight: 800, borderColor: "rgba(255,255,255,0.04)" }}>
                    {formatPrice(summary.totalCash)}
                  </TableCell>
                </TableRow>

                <TableRow sx={{ "&:hover": { bgcolor: "rgba(255,255,255,0.02)" } }}>
                  <TableCell sx={{ color: "#ffa726", fontWeight: 700, py: 1, borderColor: "rgba(255,255,255,0.04)" }}>
                    Bancolombia QR / Transferencia
                  </TableCell>
                  <TableCell align="center" sx={{ color: "#888899", borderColor: "rgba(255,255,255,0.04)" }}>
                    {summary.countBancolombia}
                  </TableCell>
                  <TableCell align="right" sx={{ color: "#ffa726", fontWeight: 800, borderColor: "rgba(255,255,255,0.04)" }}>
                    {formatPrice(summary.totalBancolombia)}
                  </TableCell>
                </TableRow>

                <TableRow sx={{ "&:hover": { bgcolor: "rgba(255,255,255,0.02)" } }}>
                  <TableCell sx={{ color: "#ce93d8", fontWeight: 700, py: 1, borderColor: "rgba(255,255,255,0.04)" }}>
                    Nequi
                  </TableCell>
                  <TableCell align="center" sx={{ color: "#888899", borderColor: "rgba(255,255,255,0.04)" }}>
                    {summary.countNequi}
                  </TableCell>
                  <TableCell align="right" sx={{ color: "#ce93d8", fontWeight: 800, borderColor: "rgba(255,255,255,0.04)" }}>
                    {formatPrice(summary.totalNequi)}
                  </TableCell>
                </TableRow>

                <TableRow sx={{ "&:hover": { bgcolor: "rgba(255,255,255,0.02)" } }}>
                  <TableCell sx={{ color: "#ef5350", fontWeight: 700, py: 1, borderColor: "rgba(255,255,255,0.04)" }}>
                    Daviplata
                  </TableCell>
                  <TableCell align="center" sx={{ color: "#888899", borderColor: "rgba(255,255,255,0.04)" }}>
                    {summary.countDaviplata}
                  </TableCell>
                  <TableCell align="right" sx={{ color: "#ef5350", fontWeight: 800, borderColor: "rgba(255,255,255,0.04)" }}>
                    {formatPrice(summary.totalDaviplata)}
                  </TableCell>
                </TableRow>

                <TableRow sx={{ "&:hover": { bgcolor: "rgba(255,255,255,0.02)" } }}>
                  <TableCell sx={{ color: "#64b5f6", fontWeight: 700, py: 1, borderColor: "rgba(255,255,255,0.04)" }}>
                    Datáfono / Tarjetas
                  </TableCell>
                  <TableCell align="center" sx={{ color: "#888899", borderColor: "rgba(255,255,255,0.04)" }}>
                    {summary.countCard}
                  </TableCell>
                  <TableCell align="right" sx={{ color: "#64b5f6", fontWeight: 800, borderColor: "rgba(255,255,255,0.04)" }}>
                    {formatPrice(summary.totalCard)}
                  </TableCell>
                </TableRow>

                <TableRow sx={{ bgcolor: "rgba(240, 180, 41, 0.08)", borderTop: "2px solid #f0b429" }}>
                  <TableCell sx={{ color: "white", fontWeight: 900, py: 1.2, borderColor: "#f0b429" }}>
                    TOTAL GENERAL RECAUDADO
                  </TableCell>
                  <TableCell align="center" sx={{ color: "white", fontWeight: 900, borderColor: "#f0b429" }}>
                    {summary.orderCount}
                  </TableCell>
                  <TableCell align="right" sx={{ color: "#f0b429", fontWeight: 900, fontSize: "0.95rem", borderColor: "#f0b429" }}>
                    {formatPrice(summary.totalSales)}
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </TableContainer>
        </Box>

        {/* Clasificación de Ventas */}
        <Box>
          <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 1.8 }}>
            <Typography variant="h6" fontWeight={800} sx={{ color: "white", fontSize: "1.1rem" }}>
              Clasificación por Origen
            </Typography>
            <Button
              size="small"
              variant="outlined"
              onClick={() =>
                exportTableToCSV("Clasificacion_Ventas_Oxen", [
                  ["Origen", "Transacciones", "Total"],
                  ["Salón Principal (Mesas)", summary.countMesas, summary.salesMesas],
                  ["Domicilios / Llevar", summary.countDomicilios, summary.salesDomicilios],
                  ["Mostrador / Venta Rápida", summary.countMostrador, summary.salesMostrador],
                  ["TOTAL", summary.orderCount, summary.totalSales],
                ])
              }
              sx={{
                color: "#aaaabb",
                borderColor: "rgba(255,255,255,0.12)",
                borderRadius: "12px",
                textTransform: "none",
                fontSize: "0.75rem",
                fontWeight: 700,
                py: 0.4,
                px: 1.4,
                "&:hover": { borderColor: "#f0b429", color: "#f0b429" },
              }}
            >
              Exportar
            </Button>
          </Box>

          <TableContainer
            sx={{
              bgcolor: "#16161c",
              border: "1px solid rgba(255,255,255,0.06)",
              borderRadius: "18px",
              overflowX: "auto",
            }}
          >
            <Table size="small" sx={{ minWidth: 400 }}>
              <TableHead>
                <TableRow sx={{ bgcolor: "#1a1a24" }}>
                  <TableCell sx={{ color: "#888899", fontWeight: 800, py: 1.2, fontSize: "0.75rem", borderColor: "rgba(255,255,255,0.06)" }}>
                    ORIGEN / CANAL
                  </TableCell>
                  <TableCell align="center" sx={{ color: "#888899", fontWeight: 800, py: 1.2, fontSize: "0.75rem", borderColor: "rgba(255,255,255,0.06)" }}>
                    TRANSACCIONES
                  </TableCell>
                  <TableCell align="right" sx={{ color: "#888899", fontWeight: 800, py: 1.2, fontSize: "0.75rem", borderColor: "rgba(255,255,255,0.06)" }}>
                    TOTAL FACTURADO
                  </TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                <TableRow sx={{ "&:hover": { bgcolor: "rgba(255,255,255,0.02)" } }}>
                  <TableCell sx={{ color: "white", fontWeight: 700, py: 1, borderColor: "rgba(255,255,255,0.04)" }}>
                    Salón Principal (Mesas 1-8)
                  </TableCell>
                  <TableCell align="center" sx={{ color: "#888899", borderColor: "rgba(255,255,255,0.04)" }}>
                    {summary.countMesas}
                  </TableCell>
                  <TableCell align="right" sx={{ color: "white", fontWeight: 800, borderColor: "rgba(255,255,255,0.04)" }}>
                    {formatPrice(summary.salesMesas)}
                  </TableCell>
                </TableRow>

                <TableRow sx={{ "&:hover": { bgcolor: "rgba(255,255,255,0.02)" } }}>
                  <TableCell sx={{ color: "white", fontWeight: 700, py: 1, borderColor: "rgba(255,255,255,0.04)" }}>
                    Mostrador / Takeaway
                  </TableCell>
                  <TableCell align="center" sx={{ color: "#888899", borderColor: "rgba(255,255,255,0.04)" }}>
                    {summary.countMostrador}
                  </TableCell>
                  <TableCell align="right" sx={{ color: "white", fontWeight: 800, borderColor: "rgba(255,255,255,0.04)" }}>
                    {formatPrice(summary.salesMostrador)}
                  </TableCell>
                </TableRow>

                <TableRow sx={{ "&:hover": { bgcolor: "rgba(255,255,255,0.02)" } }}>
                  <TableCell sx={{ color: "white", fontWeight: 700, py: 1, borderColor: "rgba(255,255,255,0.04)" }}>
                    Domicilios
                  </TableCell>
                  <TableCell align="center" sx={{ color: "#888899", borderColor: "rgba(255,255,255,0.04)" }}>
                    {summary.countDomicilios}
                  </TableCell>
                  <TableCell align="right" sx={{ color: "white", fontWeight: 800, borderColor: "rgba(255,255,255,0.04)" }}>
                    {formatPrice(summary.salesDomicilios)}
                  </TableCell>
                </TableRow>

                <TableRow sx={{ bgcolor: "rgba(240, 180, 41, 0.08)", borderTop: "2px solid #f0b429" }}>
                  <TableCell sx={{ color: "white", fontWeight: 900, py: 1.2, borderColor: "#f0b429" }}>
                    TOTAL FACTURACIÓN
                  </TableCell>
                  <TableCell align="center" sx={{ color: "white", fontWeight: 900, borderColor: "#f0b429" }}>
                    {summary.orderCount}
                  </TableCell>
                  <TableCell align="right" sx={{ color: "#f0b429", fontWeight: 900, fontSize: "0.95rem", borderColor: "#f0b429" }}>
                    {formatPrice(summary.totalSales)}
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </TableContainer>
        </Box>
      </Box>

      {/* ═══════ DIALOG REGISTRAR SALIDA / GASTO ═══════ */}
      {showExpenseDialog && (
        <Dialog
          open
          onClose={() => setShowExpenseDialog(false)}
          maxWidth="xs"
          fullWidth
          PaperProps={{
            sx: {
              bgcolor: "#141419",
              color: "white",
              borderRadius: "18px",
              border: "1px solid rgba(255,255,255,0.1)",
            },
          }}
        >
          <DialogTitle
            sx={{
              bgcolor: "#1a1a24",
              color: "white",
              fontWeight: 800,
              borderBottom: "1px solid rgba(255,255,255,0.08)",
            }}
          >
            Registrar Salida / Gasto de Caja
          </DialogTitle>
          <DialogContent sx={{ pt: 2.5, bgcolor: "#141419" }}>
            <Typography variant="body2" sx={{ color: "#888899", mb: 2 }}>
              Registra compras urgentes de insumos, pagos a proveedores o entregas en efectivo.
            </Typography>
            <TextField
              label="Concepto / Proveedor"
              placeholder="Ej: Compra de hielo, bolsas, panadería..."
              fullWidth
              size="small"
              value={expenseDesc}
              onChange={(e) => setExpenseDesc(e.target.value)}
              sx={{
                mb: 2,
                bgcolor: "#1a1a24",
                borderRadius: "12px",
                input: { color: "white" },
                label: { color: "#888899" },
              }}
            />
            <TextField
              label="Monto en Efectivo ($ COP)"
              type="number"
              fullWidth
              size="small"
              value={expenseAmount}
              onChange={(e) => setExpenseAmount(e.target.value)}
              sx={{
                bgcolor: "#1a1a24",
                borderRadius: "12px",
                input: { color: "white" },
                label: { color: "#888899" },
              }}
            />
          </DialogContent>
          <DialogActions
            sx={{
              p: 2,
              bgcolor: "#141419",
              borderTop: "1px solid rgba(255,255,255,0.08)",
            }}
          >
            <Button
              onClick={() => setShowExpenseDialog(false)}
              sx={{ color: "#888899", textTransform: "none", fontWeight: 700 }}
            >
              Cancelar
            </Button>
            <Button
              variant="contained"
              onClick={handleAddExpense}
              sx={{
                bgcolor: "#ff5252",
                color: "#fff",
                fontWeight: 800,
                borderRadius: "12px",
                textTransform: "none",
                "&:hover": { bgcolor: "#ff1744" },
              }}
            >
              Confirmar Salida
            </Button>
          </DialogActions>
        </Dialog>
      )}

      {/* ═══════ MODAL BLOQUEO DE CIERRE SI HAY PRODUCTOS SIN COBRAR ═══════ */}
      {blockerData && (
        <Dialog
          open={blockerData.open}
          onClose={() => setBlockerData(null)}
          maxWidth="sm"
          fullWidth
          PaperProps={{
            sx: {
              bgcolor: "#141419",
              color: "white",
              borderRadius: "18px",
              border: "1.5px solid #ff5252",
              boxShadow: "0 10px 40px rgba(255, 82, 82, 0.25)",
            },
          }}
        >
          <DialogTitle
            sx={{
              bgcolor: "#1a1a24",
              color: "#ff5252",
              fontWeight: 900,
              display: "flex",
              alignItems: "center",
              gap: 1.2,
              borderBottom: "1px solid rgba(255,82,82,0.2)",
            }}
          >
            <WarningAmberIcon sx={{ color: "#ff5252", fontSize: 26 }} />
            No se puede realizar el Cierre Final de Caja
          </DialogTitle>
          <DialogContent sx={{ pt: 2.5, bgcolor: "#141419" }}>
            <Alert
              severity="error"
              sx={{
                mb: 2.5,
                bgcolor: "rgba(255, 82, 82, 0.12)",
                color: "#ff5252",
                border: "1px solid rgba(255, 82, 82, 0.3)",
                fontWeight: 700,
                borderRadius: "12px",
              }}
            >
              Hay productos y pedidos pendientes por cobrar en el sistema. Debe cobrar o cancelar todas las cuentas antes de poder cerrar el turno y la caja.
            </Alert>

            {/* Mesas pendientes */}
            {blockerData.tables.length > 0 && (
              <Box sx={{ mb: 2.5 }}>
                <Typography variant="subtitle2" fontWeight={800} color="white" sx={{ mb: 1, display: "flex", alignItems: "center", gap: 0.8 }}>
                  <TableRestaurantIcon sx={{ color: "#f0b429", fontSize: 18 }} />
                  Mesas con Comandas Abiertas ({blockerData.tables.length}):
                </Typography>
                <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
                  {blockerData.tables.map((t) => {
                    const tableTotal = t.items.reduce((sum, i) => sum + i.price * i.quantity, 0);
                    return (
                      <Box
                        key={t.tableId}
                        sx={{
                          p: 1.2,
                          px: 1.8,
                          bgcolor: "#1a1a24",
                          borderRadius: "10px",
                          border: "1px solid rgba(255,255,255,0.06)",
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                        }}
                      >
                        <Box>
                          <Typography variant="body2" fontWeight={800} color="white">
                            {t.tableName} • {t.items.reduce((s, i) => s + i.quantity, 0)} productos
                          </Typography>
                          <Typography variant="caption" sx={{ color: "#aaa" }}>
                            {t.items.map((i) => `${i.quantity}x ${i.name}`).join(", ")}
                          </Typography>
                        </Box>
                        <Typography variant="body2" fontWeight={900} color="#f0b429">
                          {formatPrice(tableTotal)}
                        </Typography>
                      </Box>
                    );
                  })}
                </Box>
              </Box>
            )}

            {/* Domicilios pendientes */}
            {blockerData.deliveries.length > 0 && (
              <Box sx={{ mb: 2 }}>
                <Typography variant="subtitle2" fontWeight={800} color="white" sx={{ mb: 1, display: "flex", alignItems: "center", gap: 0.8 }}>
                  <DeliveryDiningIcon sx={{ color: "#64b5f6", fontSize: 18 }} />
                  Domicilios en Preparación o en Ruta ({blockerData.deliveries.length}):
                </Typography>
                <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
                  {blockerData.deliveries.map((d) => (
                    <Box
                      key={d.id}
                      sx={{
                        p: 1.2,
                        px: 1.8,
                        bgcolor: "#1a1a24",
                        borderRadius: "10px",
                        border: "1px solid rgba(255,255,255,0.06)",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                      }}
                    >
                      <Box>
                        <Typography variant="body2" fontWeight={800} color="white">
                          #{d.deliveryNumber || d.id} • {d.customerName || "Cliente"}
                        </Typography>
                        <Typography variant="caption" sx={{ color: "#aaa" }}>
                          {d.customerAddress || "Popayán"} ({d.status === "preparacion" ? "En cocina" : "En ruta"})
                        </Typography>
                      </Box>
                      <Typography variant="body2" fontWeight={900} color="#64b5f6">
                        {formatPrice(d.total)}
                      </Typography>
                    </Box>
                  ))}
                </Box>
              </Box>
            )}

            {/* Resumen Total Pendiente */}
            <Divider sx={{ my: 1.5, borderColor: "rgba(255,255,255,0.08)" }} />
            <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <Typography variant="body1" fontWeight={800} color="#aaa">
                Total Pendiente por Cobrar:
              </Typography>
              <Typography variant="h6" fontWeight={900} color="#ff5252">
                {formatPrice(
                  blockerData.tables.reduce((sum, t) => sum + t.items.reduce((s, i) => s + i.price * i.quantity, 0), 0) +
                  blockerData.deliveries.reduce((sum, d) => sum + d.total, 0)
                )}
              </Typography>
            </Box>
          </DialogContent>
          <DialogActions sx={{ p: 2, bgcolor: "#1a1a24", gap: 1, flexWrap: "wrap", justifyContent: "space-between" }}>
            <Button
              onClick={() => setBlockerData(null)}
              sx={{ color: "#888899", textTransform: "none", fontWeight: 700 }}
            >
              Cerrar Aviso
            </Button>

            <Box sx={{ display: "flex", gap: 1 }}>
              {blockerData.tables.length > 0 && onNavigateToMesas && (
                <Button
                  variant="contained"
                  onClick={() => {
                    setBlockerData(null);
                    onNavigateToMesas();
                  }}
                  startIcon={<TableRestaurantIcon />}
                  sx={{
                    bgcolor: "#f0b429",
                    color: "#000",
                    fontWeight: 800,
                    borderRadius: "10px",
                    textTransform: "none",
                    "&:hover": { bgcolor: "#e5a93c" },
                  }}
                >
                  Ir a Cobrar Mesas
                </Button>
              )}

              {blockerData.deliveries.length > 0 && onNavigateToDomicilios && (
                <Button
                  variant="contained"
                  onClick={() => {
                    setBlockerData(null);
                    onNavigateToDomicilios();
                  }}
                  startIcon={<DeliveryDiningIcon />}
                  sx={{
                    bgcolor: "#64b5f6",
                    color: "#000",
                    fontWeight: 800,
                    borderRadius: "10px",
                    textTransform: "none",
                    "&:hover": { bgcolor: "#42a5f5" },
                  }}
                >
                  Ir a Domicilios
                </Button>
              )}
            </Box>
          </DialogActions>
        </Dialog>
      )}

      {/* ═══════ DIALOG CIERRE FINAL DE CAJA ═══════ */}
      {showCloseDialog && (
        <Dialog
          open
          onClose={() => setShowCloseDialog(false)}
          maxWidth="sm"
          fullWidth
          PaperProps={{
            sx: {
              bgcolor: "#141419",
              color: "white",
              borderRadius: "18px",
              border: "1px solid rgba(255,255,255,0.1)",
            },
          }}
        >
          <DialogTitle
            sx={{
              bgcolor: "#1a1a24",
              color: "white",
              fontWeight: 800,
              borderBottom: "1px solid rgba(255,255,255,0.08)",
              display: "flex",
              alignItems: "center",
              gap: 1.2,
            }}
          >
            <LockIcon sx={{ color: "#f0b429" }} /> Cierre Final y Arqueo de Turno
          </DialogTitle>
          <DialogContent sx={{ pt: 2.5, bgcolor: "#141419" }}>
            <Typography variant="body2" sx={{ color: "#888899", mb: 2 }}>
              Responsable: <strong style={{ color: "white" }}>{currentUser.name}</strong> • Venta Total Hoy:{" "}
              <strong style={{ color: "#69f0ae" }}>{formatPrice(summary.totalSales)}</strong>
            </Typography>

            <Box
              sx={{
                p: 2,
                bgcolor: "#1a1a24",
                borderRadius: "14px",
                border: "1px solid rgba(255,255,255,0.06)",
                mb: 2.5,
              }}
            >
              <Box sx={{ display: "flex", justifyContent: "space-between", py: 0.4 }}>
                <Typography variant="body2" sx={{ color: "#888899" }}>Ventas Cobradas en Efectivo:</Typography>
                <Typography variant="body2" fontWeight={700} color="#69f0ae">+{formatPrice(summary.totalCash)}</Typography>
              </Box>
              {summary.expensesCash > 0 && (
                <Box sx={{ display: "flex", justifyContent: "space-between", py: 0.4 }}>
                  <Typography variant="body2" sx={{ color: "#888899" }}>Salidas de Efectivo / Gastos:</Typography>
                  <Typography variant="body2" fontWeight={700} color="#ff5252">-{formatPrice(summary.expensesCash)}</Typography>
                </Box>
              )}
              <Divider sx={{ my: 1, borderColor: "rgba(255,255,255,0.08)" }} />
              <Box sx={{ display: "flex", justifyContent: "space-between", py: 0.4 }}>
                <Typography variant="body2" fontWeight={800} color="white">Efectivo Neto Esperado en Cajón:</Typography>
                <Typography variant="body1" fontWeight={900} sx={{ color: "#f0b429" }}>
                  {formatPrice(netCashBalance)}
                </Typography>
              </Box>
            </Box>

            <TextField
              label="Efectivo contado físicamente ($ COP)"
              type="number"
              fullWidth
              size="small"
              value={actualCash}
              onChange={(e) => setActualCash(e.target.value)}
              sx={{
                mb: 2,
                bgcolor: "#1a1a24",
                borderRadius: "12px",
                input: { color: "white" },
                label: { color: "#888899" },
              }}
            />

            <TextField
              label="Observaciones o notas del turno (opcional)"
              multiline
              rows={2}
              fullWidth
              size="small"
              value={closingNotes}
              onChange={(e) => setClosingNotes(e.target.value)}
              sx={{
                bgcolor: "#1a1a24",
                borderRadius: "12px",
                input: { color: "white" },
                label: { color: "#888899" },
              }}
            />
          </DialogContent>
          <DialogActions
            sx={{
              p: 2,
              bgcolor: "#141419",
              borderTop: "1px solid rgba(255,255,255,0.08)",
            }}
          >
            <Button
              onClick={() => setShowCloseDialog(false)}
              sx={{ color: "#888899", textTransform: "none", fontWeight: 700 }}
            >
              Cancelar
            </Button>
            <Button
              variant="contained"
              onClick={handleConfirmClose}
              sx={{
                bgcolor: "#f0b429",
                color: "#000",
                fontWeight: 900,
                borderRadius: "12px",
                textTransform: "none",
                "&:hover": { bgcolor: "#e5a93c" },
              }}
            >
              Confirmar Cierre y Emitir Comprobante
            </Button>
          </DialogActions>
        </Dialog>
      )}

      {/* Modal imprimible de Cierre de Caja */}
      {shiftReportData && (
        <ShiftReportModal
          open={!!shiftReportData}
          onClose={() => setShiftReportData(null)}
          data={shiftReportData}
        />
      )}
    </Box>
  );
}
