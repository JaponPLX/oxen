// src/components/Cuadre.tsx
// Cierre de Caja, Flujo de Fondos y arqueo con estética oscura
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
  addExpense,
  getActiveTableOrders,
  getDeliveryOrders,
  UserProfile,
  TableOrder,
  DeliveryOrder,
  PaymentMethod,
} from "../data/store";
import { formatPrice, moneyText, parseMoney } from "../data/menu";
import { useStoreVersion } from "../data/useStore";
import { METHODS } from "./Payment";
import { Bar, Board, boardMain, boardSide, Cut, Line, Page, Panel, Ticket } from "./ui";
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
  useStoreVersion();
  const [, setRefreshKey] = useState(0);
  const [closing, setClosing] = useState(false);
  const [closeError, setCloseError] = useState("");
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

    setActualCash("");
    setCloseError("");
    setShowCloseDialog(true);
  };

  const handleAddExpense = () => {
    const amount = parseMoney(expenseAmount) ?? 0;
    if (amount <= 0 || !expenseDesc.trim()) return;

    addExpense(expenseDesc.trim(), amount, "efectivo");
    setShowExpenseDialog(false);
    setExpenseDesc("");
    setExpenseAmount("");
    setRefreshKey((k) => k + 1);
    setAlertMsg(`Gasto de ${formatPrice(amount)} registrado.`);
  };

  const handleConfirmClose = async () => {
    const counted = parseMoney(actualCash);
    if (counted === null) {
      setCloseError("Escribe cuánto efectivo contaste. Si no hay nada, escribe 0.");
      return;
    }
    setClosing(true);
    setCloseError("");
    let done;
    try {
      done = await closeCashShift(counted, closingNotes.trim() || undefined);
    } catch (e) {
      setCloseError((e as Error).message);
      return;
    } finally {
      setClosing(false);
    }
    setShowCloseDialog(false);

    // Preparar datos para imprimir tirilla de cierre
    const reportData: ShiftReportData = {
      reportId: done.id,
      closedAt: done.closedAt,
      closedBy: done.closedBy,
      initialCash: 0,
      totalSales: done.totalSales,
      orderCount: done.ordersCount,
      totalCash: done.totalCash,
      countCash: summary.countCash,
      totalBancolombia: done.totalBancolombia,
      countBancolombia: summary.countBancolombia,
      totalNequi: done.totalNequi,
      countNequi: summary.countNequi,
      totalDaviplata: done.totalDaviplata,
      countDaviplata: summary.countDaviplata,
      totalCard: done.totalCard,
      countCard: summary.countCard,
      totalTransfer: done.totalTransfer,
      countTransfer: summary.countTransfer,
      expensesCash: done.expensesCash,
      totalRefunded: done.totalRefunded,
      expectedCash: done.totalCash - done.expensesCash,
      actualCashCounted: done.actualCashCounted,
      cashDifference: done.cashDifference,
      notes: done.notes,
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

  const exportTableToCSV = (filename: string, rows: (string | number)[][]) => {
    const csvContent =
      "data:text/csv;charset=utf-8," +
      rows.map((e) => e.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(";")).join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `${filename}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const paid = [
    ["efectivo", summary.totalCash, summary.countCash], ["tarjeta", summary.totalCard, summary.countCard], ["bancolombia", summary.totalBancolombia, summary.countBancolombia],
    ["nequi", summary.totalNequi, summary.countNequi], ["daviplata", summary.totalDaviplata, summary.countDaviplata], ["transferencia", summary.totalTransfer, summary.countTransfer],
  ].filter(([, , n]) => (n as number) > 0) as [PaymentMethod, number, number][];
  const origin = [
    ["Mesas", summary.salesMesas, summary.countMesas], ["Domicilios", summary.salesDomicilios, summary.countDomicilios], ["Mostrador", summary.salesMostrador, summary.countMostrador],
  ].filter(([, , n]) => (n as number) > 0) as [string, number, number][];
  const sales = (n: number) => `${n} ${n === 1 ? "venta" : "ventas"}`;
  const exportShift = () =>
    exportTableToCSV(`Caja_${summary.date}`, [
      ["Concepto", "Ventas", "Total"],
      ...paid.map(([m, total, n]) => [METHODS[m].label, n, Number(moneyText(total))]),
      ...origin.map(([name, total, n]) => [name, n, Number(moneyText(total))]),
      ["Total vendido", summary.orderCount, Number(moneyText(summary.totalSales))],
      ["Gastos en efectivo", "", Number(moneyText(-summary.expensesCash))],
      ["Debe haber en el cajón", "", Number(moneyText(netCashBalance))],
    ]);

  return (
    <Page
      title="Caja"
      note={new Date().toLocaleDateString("es-CO", { weekday: "long", day: "numeric", month: "long" })}
      actions={<Button variant="outlined" onClick={exportShift} disabled={!summary.orderCount}>Descargar para Excel</Button>}
    >
      {alertMsg && <Alert severity="success" onClose={() => setAlertMsg(null)} sx={{ mb: 2 }}>{alertMsg}</Alert>}
      <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: "380px minmax(0, 1fr)" }, alignItems: "start", maxWidth: 1180 }}>
        <Box sx={{ borderRadius: "16px", overflow: "hidden" }}>
          <Board
            drawer
            actions={
              <>
                <Button size="large" sx={boardMain} onClick={handleOpenCloseShift}>Cerrar caja</Button>
                <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1 }}>
                  <Button sx={boardSide} onClick={() => setShowExpenseDialog(true)}>Registrar gasto</Button>
                  <Button sx={boardSide} onClick={handleOpenPrintCurrentShift}>Ver reporte</Button>
                </Box>
              </>
            }
          >
            <Ticket title="El cajón" note="Efectivo desde el último cierre">
              <Cut />
              <Line label="Ventas en efectivo" value={summary.totalCash} />
              <Line label="Gastos" value={-summary.expensesCash} color={summary.expensesCash ? "var(--bad)" : undefined} />
              <Cut />
              <Line label="Debe haber" value={netCashBalance} strong />
            </Ticket>
          </Board>
        </Box>
        <Box sx={{ display: "grid", gap: 2 }}>
          <Panel>
            <Typography sx={{ color: "var(--muted)" }}>Vendido en el turno</Typography>
            <Typography className="cifra" sx={{ fontWeight: 700, fontSize: { xs: "2.4rem", md: "3rem" }, lineHeight: 1.05 }}>{formatPrice(summary.totalSales)}</Typography>
            <Typography sx={{ color: "var(--muted)" }}>
              {sales(summary.orderCount)}{summary.totalRefunded > 0 && `. Se devolvieron ${formatPrice(summary.totalRefunded)}, que no están sumados`}
            </Typography>
          </Panel>
          {summary.orderCount > 0 && (
            <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "repeat(2, minmax(0, 1fr))" }, alignItems: "start" }}>
              <Panel title="Cómo pagaron">{paid.map(([m, total, n]) => <Bar key={m} label={METHODS[m].label} detail={sales(n)} total={total} max={summary.totalSales} />)}</Panel>
              <Panel title="De dónde vinieron">{origin.map(([name, total, n]) => <Bar key={name} label={name} detail={sales(n)} total={total} max={summary.totalSales} />)}</Panel>
            </Box>
          )}
          {summary.expenses.length > 0 && (
            <Panel title="Gastos">{summary.expenses.map((e) => <Line key={e.id} label={e.description} value={-e.amount} />)}</Panel>
          )}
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
              bgcolor: "var(--panel)",
              color: "var(--ink)",
              borderRadius: "18px",
              border: "1px solid var(--line-strong)",
            },
          }}
        >
          <DialogTitle
            sx={{
              bgcolor: "var(--sunk)",
              color: "var(--ink)",
              fontWeight: 800,
              borderBottom: "1px solid var(--line-strong)",
            }}
          >
            Registrar gasto
          </DialogTitle>
          <DialogContent sx={{ pt: 2.5, bgcolor: "var(--panel)" }}>
            <Typography variant="body2" sx={{ color: "var(--muted)", mb: 2 }}>
              Registra compras urgentes de insumos, pagos a proveedores o entregas en efectivo.
            </Typography>
            <TextField
              label="En qué se gastó"
              placeholder="Ej: Compra de hielo, bolsas, panadería..."
              fullWidth
              size="small"
              value={expenseDesc}
              onChange={(e) => setExpenseDesc(e.target.value)}
              sx={{
                mb: 2,
                bgcolor: "var(--sunk)",
                borderRadius: "12px",
                input: { color: "var(--ink)" },
                label: { color: "var(--muted)" },
              }}
            />
            <TextField
              label="Valor en efectivo"
              inputProps={{ inputMode: "decimal" }}
              fullWidth
              size="small"
              value={expenseAmount}
              onChange={(e) => setExpenseAmount(e.target.value)}
              sx={{
                bgcolor: "var(--sunk)",
                borderRadius: "12px",
                input: { color: "var(--ink)" },
                label: { color: "var(--muted)" },
              }}
            />
          </DialogContent>
          <DialogActions
            sx={{
              p: 2,
              bgcolor: "var(--panel)",
              borderTop: "1px solid var(--line-strong)",
            }}
          >
            <Button
              onClick={() => setShowExpenseDialog(false)}
              sx={{ color: "var(--muted)", textTransform: "none", fontWeight: 700 }}
            >
              Cancelar
            </Button>
            <Button
              variant="contained"
              onClick={handleAddExpense}
              sx={{
                bgcolor: "var(--bad)",
                color: "var(--panel)",
                fontWeight: 800,
                borderRadius: "12px",
                textTransform: "none",
                "&:hover": { bgcolor: "var(--bad)" },
              }}
            >
              Registrar gasto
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
              bgcolor: "var(--panel)",
              color: "var(--ink)",
              borderRadius: "18px",
              border: "1.5px solid var(--bad)",
              
            },
          }}
        >
          <DialogTitle
            sx={{
              bgcolor: "var(--sunk)",
              color: "var(--bad)",
              fontWeight: 800,
              display: "flex",
              alignItems: "center",
              gap: 1.2,
              borderBottom: "1px solid var(--bad-soft)",
            }}
          >
            <WarningAmberIcon sx={{ color: "var(--bad)", fontSize: 26 }} />
            No se puede realizar el Cierre Final de Caja
          </DialogTitle>
          <DialogContent sx={{ pt: 2.5, bgcolor: "var(--panel)" }}>
            <Alert
              severity="error"
              sx={{
                mb: 2.5,
                bgcolor: "var(--bad-soft)",
                color: "var(--bad)",
                border: "1px solid var(--bad)",
                fontWeight: 700,
                borderRadius: "12px",
              }}
            >
              Hay productos y pedidos pendientes por cobrar en el sistema. Debe cobrar o cancelar todas las cuentas antes de poder cerrar el turno y la caja.
            </Alert>

            {/* Mesas pendientes */}
            {blockerData.tables.length > 0 && (
              <Box sx={{ mb: 2.5 }}>
                <Typography variant="subtitle2" fontWeight={800} color="var(--ink)" sx={{ mb: 1, display: "flex", alignItems: "center", gap: 0.8 }}>
                  <TableRestaurantIcon sx={{ color: "var(--accent)", fontSize: 18 }} />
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
                          bgcolor: "var(--sunk)",
                          borderRadius: "10px",
                          border: "1px solid var(--line)",
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                        }}
                      >
                        <Box>
                          <Typography variant="body2" fontWeight={800} color="var(--ink)">
                            {t.tableName} • {t.items.reduce((s, i) => s + i.quantity, 0)} productos
                          </Typography>
                          <Typography variant="caption" sx={{ color: "var(--muted)" }}>
                            {t.items.map((i) => `${i.quantity}x ${i.name}`).join(", ")}
                          </Typography>
                        </Box>
                        <Typography variant="body2" fontWeight={800} color="var(--accent)">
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
                <Typography variant="subtitle2" fontWeight={800} color="var(--ink)" sx={{ mb: 1, display: "flex", alignItems: "center", gap: 0.8 }}>
                  <DeliveryDiningIcon sx={{ color: "var(--info)", fontSize: 18 }} />
                  Domicilios en Preparación o en Ruta ({blockerData.deliveries.length}):
                </Typography>
                <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
                  {blockerData.deliveries.map((d) => (
                    <Box
                      key={d.id}
                      sx={{
                        p: 1.2,
                        px: 1.8,
                        bgcolor: "var(--sunk)",
                        borderRadius: "10px",
                        border: "1px solid var(--line)",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                      }}
                    >
                      <Box>
                        <Typography variant="body2" fontWeight={800} color="var(--ink)">
                          #{d.deliveryNumber || d.id} • {d.customerName || "Cliente"}
                        </Typography>
                        <Typography variant="caption" sx={{ color: "var(--muted)" }}>
                          {d.customerAddress || "Sin dirección"} ({d.status === "preparacion" ? "En cocina" : "En ruta"})
                        </Typography>
                      </Box>
                      <Typography variant="body2" fontWeight={800} color="var(--info)">
                        {formatPrice(d.total)}
                      </Typography>
                    </Box>
                  ))}
                </Box>
              </Box>
            )}

            {/* Resumen Total Pendiente */}
            <Divider sx={{ my: 1.5, borderColor: "var(--line-strong)" }} />
            <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <Typography variant="body1" fontWeight={800} color="var(--muted)">
                Total Pendiente por Cobrar:
              </Typography>
              <Typography variant="h6" fontWeight={800} color="var(--bad)">
                {formatPrice(
                  blockerData.tables.reduce((sum, t) => sum + t.items.reduce((s, i) => s + i.price * i.quantity, 0), 0) +
                  blockerData.deliveries.reduce((sum, d) => sum + d.total, 0)
                )}
              </Typography>
            </Box>
          </DialogContent>
          <DialogActions sx={{ p: 2, bgcolor: "var(--sunk)", gap: 1, flexWrap: "wrap", justifyContent: "space-between" }}>
            <Button
              onClick={() => setBlockerData(null)}
              sx={{ color: "var(--muted)", textTransform: "none", fontWeight: 700 }}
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
                    bgcolor: "var(--accent)",
                    color: "var(--on-accent)",
                    fontWeight: 800,
                    borderRadius: "10px",
                    textTransform: "none",
                    "&:hover": { bgcolor: "var(--accent)" },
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
                    bgcolor: "var(--info)",
                    color: "var(--on-accent)",
                    fontWeight: 800,
                    borderRadius: "10px",
                    textTransform: "none",
                    "&:hover": { bgcolor: "var(--info)" },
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
              bgcolor: "var(--panel)",
              color: "var(--ink)",
              borderRadius: "18px",
              border: "1px solid var(--line-strong)",
            },
          }}
        >
          <DialogTitle
            sx={{
              bgcolor: "var(--sunk)",
              color: "var(--ink)",
              fontWeight: 800,
              borderBottom: "1px solid var(--line-strong)",
              display: "flex",
              alignItems: "center",
              gap: 1.2,
            }}
          >
            <LockIcon sx={{ color: "var(--accent)" }} /> Cerrar caja
          </DialogTitle>
          <DialogContent sx={{ pt: 2.5, bgcolor: "var(--panel)" }}>
            <Typography variant="body2" sx={{ color: "var(--muted)", mb: 2 }}>
              Responsable: <strong style={{ color: "var(--ink)" }}>{currentUser.name}</strong> • Venta Total Hoy:{" "}
              <strong style={{ color: "var(--ok)" }}>{formatPrice(summary.totalSales)}</strong>
            </Typography>

            <Box
              sx={{
                p: 2,
                bgcolor: "var(--sunk)",
                borderRadius: "14px",
                border: "1px solid var(--line)",
                mb: 2.5,
              }}
            >
              <Box sx={{ display: "flex", justifyContent: "space-between", py: 0.4 }}>
                <Typography variant="body2" sx={{ color: "var(--muted)" }}>Ventas en efectivo</Typography>
                <Typography variant="body2" fontWeight={700} color="var(--ok)">+{formatPrice(summary.totalCash)}</Typography>
              </Box>
              {summary.expensesCash > 0 && (
                <Box sx={{ display: "flex", justifyContent: "space-between", py: 0.4 }}>
                  <Typography variant="body2" sx={{ color: "var(--muted)" }}>Gastos</Typography>
                  <Typography variant="body2" fontWeight={700} color="var(--bad)">-{formatPrice(summary.expensesCash)}</Typography>
                </Box>
              )}
              <Divider sx={{ my: 1, borderColor: "var(--line-strong)" }} />
              <Box sx={{ display: "flex", justifyContent: "space-between", py: 0.4 }}>
                <Typography variant="body2" fontWeight={800} color="var(--ink)">Debe haber en el cajón</Typography>
                <Typography variant="body1" fontWeight={800} sx={{ color: "var(--accent)" }}>
                  {formatPrice(netCashBalance)}
                </Typography>
              </Box>
            </Box>

            <TextField
              label="Efectivo contado en el cajón"
              inputProps={{ inputMode: "decimal" }}
              error={!!closeError}
              helperText={closeError}
              fullWidth
              size="small"
              value={actualCash}
              onChange={(e) => setActualCash(e.target.value)}
              sx={{
                mb: 2,
                bgcolor: "var(--sunk)",
                borderRadius: "12px",
                input: { color: "var(--ink)" },
                label: { color: "var(--muted)" },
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
                bgcolor: "var(--sunk)",
                borderRadius: "12px",
                input: { color: "var(--ink)" },
                label: { color: "var(--muted)" },
              }}
            />
          </DialogContent>
          <DialogActions
            sx={{
              p: 2,
              bgcolor: "var(--panel)",
              borderTop: "1px solid var(--line-strong)",
            }}
          >
            <Button
              onClick={() => setShowCloseDialog(false)}
              sx={{ color: "var(--muted)", textTransform: "none", fontWeight: 700 }}
            >
              Cancelar
            </Button>
            <Button
              variant="contained"
              onClick={handleConfirmClose}
              disabled={closing}
              sx={{
                bgcolor: "var(--accent)",
                color: "var(--on-accent)",
                fontWeight: 800,
                borderRadius: "12px",
                textTransform: "none",
                "&:hover": { bgcolor: "var(--accent)" },
              }}
            >
              Cerrar caja y ver reporte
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
    </Page>
  );
}
