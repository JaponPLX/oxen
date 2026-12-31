// src/components/Ventas.tsx
// Historial de ventas con impresión de recibo y devolución a mesa o mostrador
import React, { useState } from "react";
import {
  Box,
  Typography,
  Chip,
  Button,
  TextField,
  InputAdornment,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Divider,
  Alert,
  Radio,
  RadioGroup,
  Select,
  MenuItem,
  IconButton,
  Tooltip,
} from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import ReceiptLongIcon from "@mui/icons-material/ReceiptLong";
import AssignmentReturnIcon from "@mui/icons-material/AssignmentReturn";
import VisibilityIcon from "@mui/icons-material/Visibility";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import TableRestaurantIcon from "@mui/icons-material/TableRestaurant";
import StorefrontIcon from "@mui/icons-material/Storefront";
import BlockIcon from "@mui/icons-material/Block";
import PrintIcon from "@mui/icons-material/Print";
import {
  getTodayOrders,
  RefundResult,
  refundOrder,
  Order,
  UserProfile,
  getTables,
  ReturnDestination,
  OrderItem,
  TableInfo,
  PaymentMethod,
} from "../data/store";
import { formatPrice } from "../data/menu";
import { useStoreVersion } from "../data/useStore";
import { METHODS } from "./Payment";
import { Empty, Page, Tag } from "./ui";
import ReceiptModal, { ReceiptData } from "./ReceiptModal";

interface VentasProps {
  currentUser: UserProfile;
  onRefresh: () => void;
  onRestoreOrderToPOS?: (items: OrderItem[], table?: TableInfo | null) => void;
  onNavigateToMesas?: () => void;
}

export default function Ventas({
  currentUser,
  onRefresh,
  onRestoreOrderToPOS,
  onNavigateToMesas,
}: VentasProps) {
  useStoreVersion();
  const orders = getTodayOrders();
  const [refundError, setRefundError] = useState("");
  const [refunding, setRefunding] = useState(false);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState<
    "todas" | "completed" | "refunded"
  >("todas");
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [refundDialogOrder, setRefundDialogOrder] = useState<Order | null>(null);
  const [refundReason, setRefundReason] = useState("");
  const [returnDest, setReturnDest] = useState<ReturnDestination>("mesa");
  const [targetTableId, setTargetTableId] = useState<number>(1);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [receiptData, setReceiptData] = useState<ReceiptData | null>(null);

  const reload = () => {
    onRefresh();
  };

  const filteredOrders = orders.filter((o) => {
    const matchesStatus =
      filterStatus === "todas" ? true : o.status === filterStatus;
    const matchesSearch =
      o.id.toLowerCase().includes(search.toLowerCase()) ||
      (o.tableName && o.tableName.toLowerCase().includes(search.toLowerCase())) ||
      o.items.some((i) => i.name.toLowerCase().includes(search.toLowerCase())) ||
      o.paymentMethod.toLowerCase().includes(search.toLowerCase());

    return matchesStatus && matchesSearch;
  });

  const canRefund = currentUser.role === "admin";

  const handleOpenRefund = (order: Order) => {
    setRefundDialogOrder(order);
    setRefundError("");
    setRefundReason("");
    if (getTables().some((t) => t.id === order.tableNumber)) {
      setReturnDest("mesa");
      setTargetTableId(order.tableNumber!);
    } else {
      setReturnDest("mostrador");
      setTargetTableId(getTables()[0]?.id || 1);
    }
  };

  const handleConfirmRefund = async () => {
    if (!refundDialogOrder || refunding) return;
    const reason =
      refundReason.trim() ||
      "Devolución solicitada por cliente o corrección de pedido";

    setRefunding(true);
    setRefundError("");
    const result = await refundOrder(
      refundDialogOrder.id,
      reason,
      currentUser.name,
      returnDest,
      targetTableId
    ).catch((e: Error) => { setRefundError(e.message); return { success: false } as RefundResult; });
    setRefunding(false);

    if (result.success) {
      const orderCopy = refundDialogOrder;
      setRefundDialogOrder(null);
      setRefundReason("");
      reload();

      if (returnDest === "mesa") {
        setSuccessMsg(
          `Venta ${orderCopy.id} anulada. El pedido fue DEVUELTO A ${result.restoredTo} y la mesa quedó abierta nuevamente.`
        );
      } else if (returnDest === "mostrador") {
        setSuccessMsg(
          `Venta ${orderCopy.id} anulada. El pedido fue DEVUELTO A MOSTRADOR y cargado en el POS.`
        );
        if (onRestoreOrderToPOS && result.items) {
          onRestoreOrderToPOS(result.items, null);
        }
      } else {
        setSuccessMsg(`Venta ${orderCopy.id} anulada correctamente.`);
      }
    }
  };

  const handleOpenReceipt = (order: Order) => {
    const data: ReceiptData = {
      orderId: order.id,
      timestamp: order.timestamp,
      tableName: order.tableName || (order.tableNumber ? `Mesa ${order.tableNumber}` : "Mostrador"),
      soldBy: order.soldBy,
      items: order.items,
      subtotal: order.total + (order.discount ?? 0) - (order.tip ?? 0) - (order.deliveryFee ?? 0),
      discount: order.discount,
      tip: order.tip,
      deliveryFee: order.deliveryFee,
      total: order.total,
      paymentMethod: order.paymentMethod,
      amountPaid: order.amountPaid,
      change: order.change,
      type: "factura",
    };
    setReceiptData(data);
  };

  const label = (m: string) => METHODS[m as PaymentMethod]?.label ?? m;
  const shown = [...filteredOrders].reverse();
  const sold = orders.filter((o) => o.status === "completed");

  return (
    <Page
      title="Ventas"
      note={sold.length ? `${sold.length} desde el último cierre, ${formatPrice(sold.reduce((n, o) => n + o.total, 0))}` : "Desde el último cierre de caja"}
      actions={
        <TextField size="small" label="Buscar recibo, mesa o producto" value={search} onChange={(e) => setSearch(e.target.value)} sx={{ width: { xs: "100%", sm: 290 }, bgcolor: "var(--panel)", borderRadius: "10px" }} />
      }
    >
      {successMsg && <Alert severity="success" onClose={() => setSuccessMsg(null)} sx={{ mb: 2 }}>{successMsg}</Alert>}
      <Box sx={{ display: "flex", gap: 1, mb: 2 }}>
        {([["todas", "Todas"], ["completed", "Cobradas"], ["refunded", "Devueltas"]] as const).map(([id, name]) => (
          <Button key={id} aria-pressed={filterStatus === id} onClick={() => setFilterStatus(id)}
            sx={filterStatus === id ? { bgcolor: "var(--brand)", color: "var(--on-brand)", "&:hover": { bgcolor: "var(--brand)" } } : { bgcolor: "var(--panel)", color: "var(--ink)" }}>{name}</Button>
        ))}
      </Box>
      {!shown.length && <Empty title={orders.length ? "Ninguna venta coincide" : "Todavía no hay ventas"}>{orders.length ? "Prueba con otra búsqueda." : "Aparecerán aquí al cobrar un pedido."}</Empty>}
      <Box sx={{ display: "grid", gap: 1, maxWidth: 1100 }}>
        {shown.map((order) => {
          const back = order.status === "refunded";
          return (
            <Box key={order.uid} sx={{ bgcolor: "var(--panel)", borderRadius: "12px", p: 1.5, pl: 2, display: "grid", alignItems: "center", columnGap: 2, rowGap: 0.5, gridTemplateColumns: { xs: "1fr auto", md: "150px minmax(0, 1fr) 150px 130px auto" } }}>
              <Box>
                <Typography sx={{ fontWeight: 700 }}>{order.tableName || "Mostrador"}</Typography>
                <Typography variant="body2" sx={{ color: "var(--muted)" }}>{new Date(order.timestamp).toLocaleTimeString("es-CO", { hour: "numeric", minute: "2-digit" })}</Typography>
              </Box>
              <Typography sx={{ order: { xs: 3, md: 0 }, gridColumn: { xs: "1 / -1", md: "auto" }, color: "var(--muted)", overflowWrap: "anywhere" }}>{order.items.map((i) => `${i.quantity} ${i.name}`).join(", ")}</Typography>
              <Box sx={{ order: { xs: 4, md: 0 } }}>{back ? <Tag tone="bad">Devuelta</Tag> : <Tag tone={order.paymentMethod === "efectivo" ? "ok" : "info"}>{label(order.paymentMethod)}</Tag>}</Box>
              <Typography className="cifra" sx={{ fontWeight: 700, fontSize: "1.25rem", textAlign: "right", ...(back && { textDecoration: "line-through", color: "var(--muted)" }) }}>{formatPrice(order.total)}</Typography>
              <Box sx={{ order: { xs: 5, md: 0 }, display: "flex", justifyContent: "flex-end" }}>
                <Tooltip title="Ver detalle"><IconButton aria-label="Ver detalle" onClick={() => setSelectedOrder(order)} sx={{ color: "var(--ink)" }}><VisibilityIcon /></IconButton></Tooltip>
                <Tooltip title="Recibo"><IconButton aria-label="Recibo" onClick={() => handleOpenReceipt(order)} sx={{ color: "var(--ink)" }}><PrintIcon /></IconButton></Tooltip>
                {canRefund && !back && <Tooltip title="Devolver"><IconButton aria-label="Devolver" onClick={() => handleOpenRefund(order)} sx={{ color: "var(--bad)" }}><AssignmentReturnIcon /></IconButton></Tooltip>}
              </Box>
            </Box>
          );
        })}
      </Box>

      {/* ═══════ DIALOG DETALLE FACTURA ═══════ */}
      {selectedOrder && (
        <Dialog
          open
          onClose={() => setSelectedOrder(null)}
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
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              bgcolor: "var(--sunk)",
              borderBottom: "1px solid var(--line-strong)",
            }}
          >
            <Typography variant="h6" fontWeight={800} color="var(--ink)">
              Recibo #{selectedOrder.id}
            </Typography>
            <Chip
              label={selectedOrder.status === "refunded" ? "Anulada" : "Pagada"}
              size="small"
              sx={{
                bgcolor:
                  selectedOrder.status === "refunded"
                    ? "var(--bad-soft)"
                    : "var(--ok-soft)",
                color: selectedOrder.status === "refunded" ? "var(--bad)" : "var(--ok)",
                fontWeight: 800,
              }}
            />
          </DialogTitle>

          <DialogContent sx={{ pt: 2.5, bgcolor: "var(--panel)" }}>
            <Typography variant="body2" sx={{ color: "var(--muted)", mb: 0.5 }}>
              Ubicación: <strong>{selectedOrder.tableName || "Mostrador"}</strong>
            </Typography>
            <Typography variant="body2" sx={{ color: "var(--muted)", mb: 0.5 }}>
              Fecha: {new Date(selectedOrder.timestamp).toLocaleString("es-CO")}
            </Typography>
            <Typography variant="body2" sx={{ color: "var(--muted)", mb: 2 }}>
              Cajero: {selectedOrder.soldBy || "Cajero"}
            </Typography>

            <Divider sx={{ my: 1.5, borderColor: "var(--line-strong)" }} />

            <Typography variant="caption" sx={{ color: "var(--muted)", fontWeight: 700,  }}>
              Productos:
            </Typography>
            <Box sx={{ my: 1 }}>
              {selectedOrder.items.map((i) => (
                <Box
                  key={i.productId}
                  sx={{
                    display: "flex",
                    justifyContent: "space-between",
                    py: 0.5,
                    borderBottom: "1px solid var(--line)",
                  }}
                >
                  <Typography variant="body2" color="var(--ink)">
                    <strong style={{ color: "var(--accent)", marginRight: 8 }}>
                      {i.quantity}x
                    </strong>
                    {i.name}
                  </Typography>
                  <Typography variant="body2" sx={{ color: "var(--ink)", fontWeight: 700 }}>
                    {formatPrice(i.price * i.quantity)}
                  </Typography>
                </Box>
              ))}
            </Box>

            <Divider sx={{ my: 1.5, borderColor: "var(--line-strong)" }} />

            <Box sx={{ display: "flex", justifyContent: "space-between", mb: 1 }}>
              <Typography variant="body2" sx={{ color: "var(--muted)" }}>Método de pago:</Typography>
              <Typography variant="body2" fontWeight={800} sx={{ textTransform: "capitalize", color: "var(--ink)" }}>
                {selectedOrder.paymentMethod}
              </Typography>
            </Box>

            {selectedOrder.paymentMethod === "efectivo" && (
              <>
                <Box sx={{ display: "flex", justifyContent: "space-between", mb: 0.5 }}>
                  <Typography variant="body2" sx={{ color: "var(--muted)" }}>Pagado:</Typography>
                  <Typography variant="body2" color="var(--ink)">{formatPrice(selectedOrder.amountPaid)}</Typography>
                </Box>
                <Box sx={{ display: "flex", justifyContent: "space-between", mb: 1 }}>
                  <Typography variant="body2" sx={{ color: "var(--muted)" }}>Cambio:</Typography>
                  <Typography variant="body2" sx={{ color: "var(--ok)", fontWeight: 800 }}>
                    {formatPrice(selectedOrder.change)}
                  </Typography>
                </Box>
              </>
            )}

            <Box sx={{ display: "flex", justifyContent: "space-between", mt: 2, pt: 1, borderTop: "2px solid var(--line-strong)" }}>
              <Typography variant="h6" fontWeight={800} color="var(--ink)">Total:</Typography>
              <Typography variant="h5" fontWeight={800} sx={{ color: "var(--accent)" }}>
                {formatPrice(selectedOrder.total)}
              </Typography>
            </Box>

            {selectedOrder.status === "refunded" && (
              <Box sx={{ mt: 2, p: 1.5, bgcolor: "var(--bad-soft)", borderRadius: "12px", border: "1px solid var(--bad)" }}>
                <Typography variant="caption" sx={{ color: "var(--bad)", fontWeight: 800, display: "block" }}>
                  Motivo de anulación:
                </Typography>
                <Typography variant="body2" color="var(--ink)">
                  {selectedOrder.refundReason || "Sin especificar"}
                </Typography>
                <Typography variant="caption" sx={{ color: "var(--muted)", display: "block", mt: 0.5 }}>
                  Anulada por: {selectedOrder.refundedBy} • {new Date(selectedOrder.refundedAt || "").toLocaleTimeString("es-CO")}
                </Typography>
              </Box>
            )}
          </DialogContent>

          <DialogActions sx={{ p: 2, bgcolor: "var(--sunk)", borderTop: "1px solid var(--line-strong)", display: "flex", justifyContent: "space-between" }}>
            <Button
              variant="outlined"
              size="small"
              onClick={() => handleOpenReceipt(selectedOrder)}
              startIcon={<PrintIcon />}
              sx={{ color: "var(--accent)", borderColor: "var(--accent)", borderRadius: "12px", textTransform: "none" }}
            >
              Imprimir Tirilla
            </Button>
            <Button onClick={() => setSelectedOrder(null)} sx={{ color: "var(--ink)" }}>
              Cerrar
            </Button>
          </DialogActions>
        </Dialog>
      )}

      {/* ═══════ DIALOG CONFIRMACIÓN DEVOLUCIÓN CON RETORNO A MESA O MOSTRADOR ═══════ */}
      {refundDialogOrder && (
        <Dialog
          open
          onClose={() => setRefundDialogOrder(null)}
          maxWidth="sm"
          fullWidth
          PaperProps={{
            sx: {
              bgcolor: "var(--panel)",
              color: "var(--ink)",
              borderRadius: "18px",
              border: "1px solid var(--bad)",
            },
          }}
        >
          <DialogTitle
            sx={{
              bgcolor: "var(--sunk)",
              borderBottom: "1px solid var(--line-strong)",
            }}
          >
            <Typography variant="h6" fontWeight={800} color="var(--bad)">
              Devolver venta
            </Typography>
            <Typography variant="caption" sx={{ color: "var(--muted)" }}>
              Orden #{refundDialogOrder.id} • Total a reembolsar:{" "}
              <strong style={{ color: "var(--accent)" }}>
                {formatPrice(refundDialogOrder.total)}
              </strong>
            </Typography>
          </DialogTitle>

          <DialogContent sx={{ pt: 2.5, bgcolor: "var(--panel)" }}>
            <Typography variant="body2" sx={{ color: "var(--muted)", mb: 2 }}>
              Al anular esta venta, el monto se descuenta del cuadre de caja de hoy.
              ¿A dónde deseas devolver los productos de esta orden?
            </Typography>

            <Typography variant="caption" sx={{ color: "var(--accent)", fontWeight: 800,  display: "block", mb: 1 }}>
              Destino del pedido devuelto:
            </Typography>

            <RadioGroup
              value={returnDest}
              onChange={(e) => setReturnDest(e.target.value as ReturnDestination)}
              sx={{ mb: 2 }}
            >
              {/* Opción 1: Devolver a Mesa */}
              <Box
                onClick={() => setReturnDest("mesa")}
                sx={{
                  p: 1.5,
                  mb: 1,
                  borderRadius: "14px",
                  cursor: "pointer",
                  bgcolor: returnDest === "mesa" ? "var(--accent-soft)" : "var(--panel)",
                  border: returnDest === "mesa" ? "1px solid var(--accent)" : "1px solid var(--line)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: 1,
                }}
              >
                <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                  <Radio
                    checked={returnDest === "mesa"}
                    size="small"
                    sx={{ color: returnDest === "mesa" ? "var(--accent)" : "var(--muted)", p: 0.5 }}
                  />
                  <Box>
                    <Typography variant="body2" fontWeight={700} color="var(--ink)" sx={{ display: "flex", alignItems: "center", gap: 0.8 }}>
                      <TableRestaurantIcon sx={{ fontSize: 18, color: "var(--accent)" }} /> Devolver a una mesa
                    </Typography>
                    <Typography variant="caption" sx={{ color: "var(--muted)" }}>
                      Reabre la comanda con estos productos en la mesa seleccionada
                    </Typography>
                  </Box>
                </Box>

                {returnDest === "mesa" && (
                  <Select
                    size="small"
                    value={targetTableId}
                    onChange={(e) => setTargetTableId(Number(e.target.value))}
                    sx={{
                      bgcolor: "var(--bad-soft)",
                      color: "var(--ink)",
                      fontSize: "0.85rem",
                      height: 34,
                      minWidth: 120,
                      borderRadius: "10px",
                      ".MuiSelect-select": { py: 0.5, px: 1 },
                      border: "1px solid var(--line-strong)",
                    }}
                  >
                    {getTables().map((t) => (
                      <MenuItem key={t.id} value={t.id} sx={{ fontSize: "0.85rem" }}>
                        {t.name}
                      </MenuItem>
                    ))}
                  </Select>
                )}
              </Box>

              {/* Opción 2: Devolver a Mostrador */}
              <Box
                onClick={() => setReturnDest("mostrador")}
                sx={{
                  p: 1.5,
                  mb: 1,
                  borderRadius: "14px",
                  cursor: "pointer",
                  bgcolor: returnDest === "mostrador" ? "var(--accent-soft)" : "var(--panel)",
                  border: returnDest === "mostrador" ? "1px solid var(--accent)" : "1px solid var(--line)",
                  display: "flex",
                  alignItems: "center",
                  gap: 1,
                }}
              >
                <Radio
                  checked={returnDest === "mostrador"}
                  size="small"
                  sx={{ color: returnDest === "mostrador" ? "var(--accent)" : "var(--muted)", p: 0.5 }}
                />
                <Box>
                  <Typography variant="body2" fontWeight={700} color="var(--ink)" sx={{ display: "flex", alignItems: "center", gap: 0.8 }}>
                    <StorefrontIcon sx={{ fontSize: 18, color: "var(--accent)" }} /> Devolver a mostrador
                  </Typography>
                  <Typography variant="caption" sx={{ color: "var(--muted)" }}>
                    Carga los productos de inmediato en la comanda del POS para corregir o re-cobrar
                  </Typography>
                </Box>
              </Box>

              {/* Opción 3: Solo anular la venta */}
              <Box
                onClick={() => setReturnDest("none")}
                sx={{
                  p: 1.5,
                  borderRadius: "14px",
                  cursor: "pointer",
                  bgcolor: returnDest === "none" ? "var(--line)" : "var(--panel)",
                  border: returnDest === "none" ? "1px solid var(--muted)" : "1px solid var(--line)",
                  display: "flex",
                  alignItems: "center",
                  gap: 1,
                }}
              >
                <Radio
                  checked={returnDest === "none"}
                  size="small"
                  sx={{ color: returnDest === "none" ? "var(--muted)" : "var(--muted)", p: 0.5 }}
                />
                <Box>
                  <Typography variant="body2" fontWeight={700} color="var(--muted)" sx={{ display: "flex", alignItems: "center", gap: 0.8 }}>
                    <BlockIcon sx={{ fontSize: 18, color: "var(--muted)" }} /> Solo anular la venta (no reabrir la mesa)
                  </Typography>
                  <Typography variant="caption" sx={{ color: "var(--muted)" }}>
                    El cliente canceló la compra y se marchó
                  </Typography>
                </Box>
              </Box>
            </RadioGroup>

            {/* Motivo */}
            <TextField
              fullWidth
              size="small"
              label="Motivo de la devolución o corrección"
              placeholder="Ej: Plato equivocado, cambio a otra mesa, error de digitación..."
              value={refundReason}
              onChange={(e) => setRefundReason(e.target.value)}
              InputLabelProps={{ sx: { color: "var(--muted)" } }}
              InputProps={{
                sx: { color: "var(--ink)", bgcolor: "var(--sunk)", borderRadius: "10px", border: "1px solid var(--line-strong)" },
              }}
              multiline
              rows={2}
            />
          {refundError && <Alert severity="error" sx={{ mt: 2 }}>{refundError}</Alert>}
          </DialogContent>

          <DialogActions sx={{ p: 2, bgcolor: "var(--sunk)", borderTop: "1px solid var(--line-strong)" }}>
            <Button onClick={() => setRefundDialogOrder(null)} sx={{ color: "var(--muted)" }}>
              Cancelar
            </Button>
            <Button
              variant="contained"
              onClick={handleConfirmRefund}
              disabled={refunding}
              sx={{ bgcolor: "var(--bad)", fontWeight: 800, borderRadius: "12px", "&:hover": { bgcolor: "var(--bad)" } }}
            >
              {refunding ? "Un momento…" : "Confirmar devolución"}
            </Button>
          </DialogActions>
        </Dialog>
      )}

      {/* ═══════ MODAL TIRILLA DE PAGO / FACTURA IMPRIMIBLE ═══════ */}
      {receiptData && (
        <ReceiptModal
          open={!!receiptData}
          onClose={() => setReceiptData(null)}
          data={receiptData}
        />
      )}
    </Page>
  );
}
