// src/components/Ventas.tsx
// Historial de ventas con impresión de tirilla/factura y devolución a mesa o mostrador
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
  refundOrder,
  Order,
  UserProfile,
  RESTAURANT_TABLES,
  ReturnDestination,
  OrderItem,
  TableInfo,
} from "../data/store";
import { formatPrice } from "../data/menu";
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
  const [orders, setOrders] = useState<Order[]>(getTodayOrders());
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
    setOrders(getTodayOrders());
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
    setRefundReason("");
    if (order.tableNumber) {
      setReturnDest("mesa");
      setTargetTableId(order.tableNumber);
    } else {
      setReturnDest("mostrador");
      setTargetTableId(RESTAURANT_TABLES[0]?.id || 1);
    }
  };

  const handleConfirmRefund = () => {
    if (!refundDialogOrder) return;
    const reason =
      refundReason.trim() ||
      "Devolución solicitada por cliente o corrección de pedido";

    const result = refundOrder(
      refundDialogOrder.id,
      reason,
      currentUser.name,
      returnDest,
      targetTableId
    );

    if (result.success) {
      const orderCopy = refundDialogOrder;
      setRefundDialogOrder(null);
      setRefundReason("");
      reload();

      if (returnDest === "mesa") {
        setSuccessMsg(
          `Factura ${orderCopy.id} anulada. El pedido fue DEVUELTO A ${result.restoredTo} y la mesa quedó abierta nuevamente.`
        );
      } else if (returnDest === "mostrador") {
        setSuccessMsg(
          `Factura ${orderCopy.id} anulada. El pedido fue DEVUELTO A MOSTRADOR y cargado en el POS.`
        );
        if (onRestoreOrderToPOS && result.items) {
          onRestoreOrderToPOS(result.items, null);
        }
      } else {
        setSuccessMsg(`Factura ${orderCopy.id} anulada correctamente.`);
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
      subtotal: order.total,
      total: order.total,
      paymentMethod: order.paymentMethod,
      amountPaid: order.amountPaid,
      change: order.change,
      type: "factura",
      isElectronic: order.dian?.isElectronic,
      dianInvoiceNumber: order.dian?.dianInvoiceNumber,
      cufe: order.dian?.cufe,
      qrCodeUrl: order.dian?.qrCodeUrl,
      validatedAt: order.dian?.validatedAt,
      customer: order.dian?.customer,
    };
    setReceiptData(data);
  };

  const getMethodBadge = (m: string) => {
    switch (m) {
      case "efectivo":
        return { label: "Efectivo", color: "#4caf50", bg: "rgba(76,175,80,0.12)" };
      case "tarjeta":
        return { label: "Tarjeta", color: "#2196f3", bg: "rgba(33,150,243,0.12)" };
      case "bancolombia":
        return { label: "Bancolombia QR", color: "#ffa726", bg: "rgba(255,167,38,0.12)" };
      case "nequi":
        return { label: "Nequi", color: "#ba68c8", bg: "rgba(186,104,200,0.12)" };
      case "daviplata":
        return { label: "Daviplata", color: "#ef5350", bg: "rgba(239,83,80,0.12)" };
      case "transferencia":
        return { label: "Transferencia", color: "#26c6da", bg: "rgba(38,198,218,0.12)" };
      default:
        return { label: m, color: "#999", bg: "#222" };
    }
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
      {/* ═══════ ENCABEZADO MODERNO DE FACTURAS ═══════ */}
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
                width: 38,
                height: 38,
                borderRadius: "12px",
                bgcolor: "rgba(240, 180, 41, 0.12)",
                color: "#f0b429",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <ReceiptLongIcon sx={{ fontSize: 22 }} />
            </Box>
            <Typography variant="h4" fontWeight={900} color="white" sx={{ fontSize: "1.7rem" }}>
              Facturas y Ventas
            </Typography>
          </Box>
          <Typography variant="caption" sx={{ color: "#777788", mt: 0.5, display: "block" }}>
            Historial de comandas cobradas • Impresión de tirilla POS térmica y devolución de pedidos
          </Typography>
        </Box>

        {/* Buscador y Filtros */}
        <Box sx={{ display: "flex", gap: 1.5, flexWrap: "wrap", alignItems: "center" }}>
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              bgcolor: "#16161c",
              border: "1px solid rgba(255,255,255,0.08)",
              borderRadius: "24px",
              px: 1.8,
              py: 0.5,
              width: { xs: "100%", sm: 250 },
            }}
          >
            <SearchIcon sx={{ color: "#777788", fontSize: 18, mr: 1 }} />
            <TextField
              variant="standard"
              placeholder="Buscar por ID, mesa, plato..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              InputProps={{
                disableUnderline: true,
                sx: { color: "white", fontSize: "0.82rem" },
              }}
              fullWidth
            />
          </Box>

          <Box sx={{ display: "flex", gap: 0.8 }}>
            <Chip
              label="Todas"
              size="small"
              onClick={() => setFilterStatus("todas")}
              sx={{
                bgcolor: filterStatus === "todas" ? "rgba(240,180,41,0.15)" : "#16161c",
                color: filterStatus === "todas" ? "#f0b429" : "#888899",
                fontWeight: 800,
                cursor: "pointer",
                borderRadius: "20px",
                px: 1,
                border: filterStatus === "todas" ? "1px solid #f0b429" : "1px solid rgba(255,255,255,0.06)",
              }}
            />
            <Chip
              label="Cobradas"
              size="small"
              onClick={() => setFilterStatus("completed")}
              sx={{
                bgcolor: filterStatus === "completed" ? "rgba(105,240,174,0.15)" : "#16161c",
                color: filterStatus === "completed" ? "#69f0ae" : "#888899",
                fontWeight: 800,
                cursor: "pointer",
                borderRadius: "20px",
                px: 1,
                border: filterStatus === "completed" ? "1px solid #69f0ae" : "1px solid rgba(255,255,255,0.06)",
              }}
            />
            <Chip
              label="Anuladas"
              size="small"
              onClick={() => setFilterStatus("refunded")}
              sx={{
                bgcolor: filterStatus === "refunded" ? "rgba(255,82,82,0.15)" : "#16161c",
                color: filterStatus === "refunded" ? "#ff5252" : "#888899",
                fontWeight: 800,
                cursor: "pointer",
                borderRadius: "20px",
                px: 1,
                border: filterStatus === "refunded" ? "1px solid #ff5252" : "1px solid rgba(255,255,255,0.06)",
              }}
            />
          </Box>
        </Box>
      </Box>

      {/* Alerta de Éxito con botón de retorno a Mesas */}
      {successMsg && (
        <Alert
          severity="success"
          onClose={() => setSuccessMsg(null)}
          action={
            onNavigateToMesas && successMsg.includes("DEVUELTO A Mesa") ? (
              <Button
                color="inherit"
                size="small"
                onClick={onNavigateToMesas}
                endIcon={<ArrowForwardIcon sx={{ fontSize: 16 }} />}
                sx={{ fontWeight: 800, textTransform: "none" }}
              >
                Ver Salón de Mesas
              </Button>
            ) : undefined
          }
          sx={{
            mb: 3,
            bgcolor: "rgba(46, 125, 50, 0.2)",
            color: "#81c784",
            border: "1px solid #2e7d32",
            borderRadius: "14px",
          }}
        >
          {successMsg}
        </Alert>
      )}

      {/* ═══════ LISTA DE FACTURAS EN FORMATO TARJETAS / TABLA MODERNA ═══════ */}
      <Box
        sx={{
          bgcolor: "#141419",
          borderRadius: "18px",
          border: "1px solid rgba(255,255,255,0.06)",
          overflowX: "auto",
        }}
      >
        <Box sx={{ minWidth: 860 }}>
        {/* Cabecera de la tabla */}
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: "1.2fr 1fr 1.2fr 2fr 1.2fr 1.2fr 1.2fr 1.6fr",
            bgcolor: "#1a1a24",
            p: 1.8,
            px: 2.5,
            borderBottom: "1px solid rgba(255,255,255,0.06)",
            fontWeight: 800,
            fontSize: "0.78rem",
            color: "#888899",
            textTransform: "uppercase",
            letterSpacing: 0.5,
          }}
        >
          <span>Factura ID</span>
          <span>Hora</span>
          <span>Ubicación</span>
          <span>Platos</span>
          <span>Medio Pago</span>
          <span>Estado</span>
          <span style={{ textAlign: "right" }}>Total</span>
          <span style={{ textAlign: "center" }}>Acciones</span>
        </Box>

        {/* Filas */}
        {filteredOrders.length === 0 ? (
          <Box sx={{ p: 6, textAlign: "center", color: "#666677" }}>
            <Typography variant="body2">No se encontraron facturas registradas</Typography>
          </Box>
        ) : (
          [...filteredOrders].reverse().map((order) => {
            const badge = getMethodBadge(order.paymentMethod);
            const isRefunded = order.status === "refunded";

            return (
              <Box
                key={order.id}
                sx={{
                  display: "grid",
                  gridTemplateColumns: "1.2fr 1fr 1.2fr 2fr 1.2fr 1.2fr 1.2fr 1.6fr",
                  p: 1.8,
                  px: 2.5,
                  alignItems: "center",
                  borderBottom: "1px solid rgba(255,255,255,0.03)",
                  bgcolor: isRefunded ? "rgba(255,82,82,0.04)" : "transparent",
                  transition: "all 0.15s ease",
                  "&:hover": { bgcolor: "rgba(255,255,255,0.02)" },
                }}
              >
                {/* ID */}
                <Typography variant="body2" fontWeight={800} color="white">
                  #{order.id}
                </Typography>

                {/* Hora */}
                <Typography variant="caption" sx={{ color: "#888899", fontSize: "0.8rem" }}>
                  {new Date(order.timestamp).toLocaleTimeString("es-CO", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </Typography>

                {/* Ubicación */}
                <Box>
                  <Chip
                    size="small"
                    label={order.tableName || "Mostrador"}
                    sx={{
                      bgcolor: order.tableName ? "rgba(240,180,41,0.12)" : "rgba(255,255,255,0.05)",
                      color: order.tableName ? "#f0b429" : "#888",
                      fontWeight: 700,
                      fontSize: "0.72rem",
                      borderRadius: "10px",
                    }}
                  />
                </Box>

                {/* Platos */}
                <Typography
                  variant="caption"
                  sx={{
                    color: "#cccccc",
                    fontSize: "0.8rem",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                    pr: 1.5,
                  }}
                >
                  {order.items.map((i) => `${i.quantity}x ${i.name}`).join(", ")}
                </Typography>

                {/* Método */}
                <Box>
                  <Chip
                    size="small"
                    label={badge.label}
                    sx={{
                      bgcolor: badge.bg,
                      color: badge.color,
                      fontWeight: 800,
                      fontSize: "0.72rem",
                      borderRadius: "10px",
                      border: `1px solid ${badge.color}33`,
                    }}
                  />
                </Box>

                {/* Estado */}
                <Box>
                  <Chip
                    size="small"
                    label={isRefunded ? "Devuelta" : "Pagada"}
                    sx={{
                      bgcolor: isRefunded ? "rgba(255,82,82,0.15)" : "rgba(105,240,174,0.12)",
                      color: isRefunded ? "#ff5252" : "#69f0ae",
                      fontWeight: 800,
                      fontSize: "0.72rem",
                      borderRadius: "10px",
                    }}
                  />
                </Box>

                {/* Total */}
                <Typography
                  variant="body2"
                  fontWeight={900}
                  sx={{
                    color: isRefunded ? "#666" : "#ffffff",
                    textAlign: "right",
                    textDecoration: isRefunded ? "line-through" : "none",
                    fontSize: "0.92rem",
                  }}
                >
                  {formatPrice(order.total)}
                </Typography>

                {/* Acciones */}
                <Box sx={{ display: "flex", gap: 0.8, justifyContent: "center" }}>
                  {/* Botón Imprimir Tirilla / Factura */}
                  <Tooltip title="Imprimir Tirilla POS">
                    <IconButton
                      size="small"
                      onClick={() => handleOpenReceipt(order)}
                      sx={{
                        color: "#f0b429",
                        bgcolor: "rgba(240,180,41,0.1)",
                        borderRadius: "10px",
                        p: 0.7,
                        "&:hover": { bgcolor: "rgba(240,180,41,0.2)" },
                      }}
                    >
                      <PrintIcon sx={{ fontSize: 16 }} />
                    </IconButton>
                  </Tooltip>

                  {/* Ver detalle */}
                  <Tooltip title="Ver Detalle">
                    <IconButton
                      size="small"
                      onClick={() => setSelectedOrder(order)}
                      sx={{
                        color: "#888899",
                        bgcolor: "#1e1e28",
                        borderRadius: "10px",
                        p: 0.7,
                        "&:hover": { color: "white", bgcolor: "#2a2a38" },
                      }}
                    >
                      <VisibilityIcon sx={{ fontSize: 16 }} />
                    </IconButton>
                  </Tooltip>

                  {/* Devolver / Anular */}
                  {!isRefunded && (
                    <Tooltip title="Anular y Devolver a Mesa o Mostrador">
                      <IconButton
                        size="small"
                        disabled={!canRefund}
                        onClick={() => handleOpenRefund(order)}
                        sx={{
                          color: "#ff5252",
                          bgcolor: "rgba(255,82,82,0.1)",
                          borderRadius: "10px",
                          p: 0.7,
                          "&:hover": { bgcolor: "rgba(255,82,82,0.2)" },
                        }}
                      >
                        <AssignmentReturnIcon sx={{ fontSize: 16 }} />
                      </IconButton>
                    </Tooltip>
                  )}
                </Box>
              </Box>
            );
          })
        )}
        </Box>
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
              bgcolor: "#141419",
              color: "white",
              borderRadius: "18px",
              border: "1px solid rgba(255,255,255,0.1)",
            },
          }}
        >
          <DialogTitle
            sx={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              bgcolor: "#1a1a24",
              borderBottom: "1px solid rgba(255,255,255,0.08)",
            }}
          >
            <Typography variant="h6" fontWeight={800} color="white">
              Factura #{selectedOrder.id}
            </Typography>
            <Chip
              label={selectedOrder.status === "refunded" ? "Anulada" : "Pagada"}
              size="small"
              sx={{
                bgcolor:
                  selectedOrder.status === "refunded"
                    ? "rgba(255,82,82,0.2)"
                    : "rgba(105,240,174,0.2)",
                color: selectedOrder.status === "refunded" ? "#ff5252" : "#69f0ae",
                fontWeight: 800,
              }}
            />
          </DialogTitle>

          <DialogContent sx={{ pt: 2.5, bgcolor: "#141419" }}>
            <Typography variant="body2" sx={{ color: "#aaa", mb: 0.5 }}>
              Ubicación: <strong>{selectedOrder.tableName || "Mostrador"}</strong>
            </Typography>
            <Typography variant="body2" sx={{ color: "#aaa", mb: 0.5 }}>
              Fecha: {new Date(selectedOrder.timestamp).toLocaleString("es-CO")}
            </Typography>
            <Typography variant="body2" sx={{ color: "#aaa", mb: 2 }}>
              Cajero: {selectedOrder.soldBy || "Cajero"}
            </Typography>

            <Divider sx={{ my: 1.5, borderColor: "rgba(255,255,255,0.08)" }} />

            <Typography variant="caption" sx={{ color: "#888", fontWeight: 700, textTransform: "uppercase" }}>
              Platos Facturados:
            </Typography>
            <Box sx={{ my: 1 }}>
              {selectedOrder.items.map((i) => (
                <Box
                  key={i.productId}
                  sx={{
                    display: "flex",
                    justifyContent: "space-between",
                    py: 0.5,
                    borderBottom: "1px solid rgba(255,255,255,0.04)",
                  }}
                >
                  <Typography variant="body2" color="white">
                    <strong style={{ color: "#f0b429", marginRight: 8 }}>
                      {i.quantity}x
                    </strong>
                    {i.name}
                  </Typography>
                  <Typography variant="body2" sx={{ color: "white", fontWeight: 700 }}>
                    {formatPrice(i.price * i.quantity)}
                  </Typography>
                </Box>
              ))}
            </Box>

            <Divider sx={{ my: 1.5, borderColor: "rgba(255,255,255,0.08)" }} />

            <Box sx={{ display: "flex", justifyContent: "space-between", mb: 1 }}>
              <Typography variant="body2" sx={{ color: "#aaa" }}>Método de pago:</Typography>
              <Typography variant="body2" fontWeight={800} sx={{ textTransform: "capitalize", color: "white" }}>
                {selectedOrder.paymentMethod}
              </Typography>
            </Box>

            {selectedOrder.paymentMethod === "efectivo" && (
              <>
                <Box sx={{ display: "flex", justifyContent: "space-between", mb: 0.5 }}>
                  <Typography variant="body2" sx={{ color: "#aaa" }}>Pagado:</Typography>
                  <Typography variant="body2" color="white">{formatPrice(selectedOrder.amountPaid)}</Typography>
                </Box>
                <Box sx={{ display: "flex", justifyContent: "space-between", mb: 1 }}>
                  <Typography variant="body2" sx={{ color: "#aaa" }}>Cambio:</Typography>
                  <Typography variant="body2" sx={{ color: "#69f0ae", fontWeight: 800 }}>
                    {formatPrice(selectedOrder.change)}
                  </Typography>
                </Box>
              </>
            )}

            <Box sx={{ display: "flex", justifyContent: "space-between", mt: 2, pt: 1, borderTop: "2px solid rgba(255,255,255,0.08)" }}>
              <Typography variant="h6" fontWeight={800} color="white">Total:</Typography>
              <Typography variant="h5" fontWeight={900} sx={{ color: "#f0b429" }}>
                {formatPrice(selectedOrder.total)}
              </Typography>
            </Box>

            {selectedOrder.status === "refunded" && (
              <Box sx={{ mt: 2, p: 1.5, bgcolor: "rgba(255,82,82,0.15)", borderRadius: "12px", border: "1px solid #ff5252" }}>
                <Typography variant="caption" sx={{ color: "#ff5252", fontWeight: 800, display: "block" }}>
                  Motivo de anulación:
                </Typography>
                <Typography variant="body2" color="white">
                  {selectedOrder.refundReason || "Sin especificar"}
                </Typography>
                <Typography variant="caption" sx={{ color: "#888", display: "block", mt: 0.5 }}>
                  Anulada por: {selectedOrder.refundedBy} • {new Date(selectedOrder.refundedAt || "").toLocaleTimeString("es-CO")}
                </Typography>
              </Box>
            )}
          </DialogContent>

          <DialogActions sx={{ p: 2, bgcolor: "#1a1a24", borderTop: "1px solid rgba(255,255,255,0.08)", display: "flex", justifyContent: "space-between" }}>
            <Button
              variant="outlined"
              size="small"
              onClick={() => handleOpenReceipt(selectedOrder)}
              startIcon={<PrintIcon />}
              sx={{ color: "#f0b429", borderColor: "rgba(240,180,41,0.3)", borderRadius: "12px", textTransform: "none" }}
            >
              Imprimir Tirilla
            </Button>
            <Button onClick={() => setSelectedOrder(null)} sx={{ color: "white" }}>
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
              bgcolor: "#141419",
              color: "white",
              borderRadius: "18px",
              border: "1px solid #ff5252",
            },
          }}
        >
          <DialogTitle
            sx={{
              bgcolor: "#1a1a24",
              borderBottom: "1px solid rgba(255,255,255,0.08)",
            }}
          >
            <Typography variant="h6" fontWeight={800} color="#ff5252">
              Anular Factura y Devolver Pedido
            </Typography>
            <Typography variant="caption" sx={{ color: "#aaa" }}>
              Orden #{refundDialogOrder.id} • Total a reembolsar:{" "}
              <strong style={{ color: "#f0b429" }}>
                {formatPrice(refundDialogOrder.total)}
              </strong>
            </Typography>
          </DialogTitle>

          <DialogContent sx={{ pt: 2.5, bgcolor: "#141419" }}>
            <Typography variant="body2" sx={{ color: "#ccc", mb: 2 }}>
              Al anular esta venta, el monto se descuenta del cuadre de caja de hoy.
              ¿A dónde deseas devolver los productos de esta orden?
            </Typography>

            <Typography variant="caption" sx={{ color: "#f0b429", fontWeight: 800, textTransform: "uppercase", display: "block", mb: 1 }}>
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
                  bgcolor: returnDest === "mesa" ? "rgba(240,180,41,0.15)" : "#181820",
                  border: returnDest === "mesa" ? "1px solid #f0b429" : "1px solid rgba(255,255,255,0.06)",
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
                    sx={{ color: returnDest === "mesa" ? "#f0b429" : "#666", p: 0.5 }}
                  />
                  <Box>
                    <Typography variant="body2" fontWeight={700} color="white" sx={{ display: "flex", alignItems: "center", gap: 0.8 }}>
                      <TableRestaurantIcon sx={{ fontSize: 18, color: "#f0b429" }} /> Devolver a Mesa (Salón Principal)
                    </Typography>
                    <Typography variant="caption" sx={{ color: "#aaa" }}>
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
                      bgcolor: "#211d1f",
                      color: "white",
                      fontSize: "0.85rem",
                      height: 34,
                      minWidth: 120,
                      borderRadius: "10px",
                      ".MuiSelect-select": { py: 0.5, px: 1 },
                      border: "1px solid rgba(255,255,255,0.1)",
                    }}
                  >
                    {RESTAURANT_TABLES.map((t) => (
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
                  bgcolor: returnDest === "mostrador" ? "rgba(240,180,41,0.15)" : "#181820",
                  border: returnDest === "mostrador" ? "1px solid #f0b429" : "1px solid rgba(255,255,255,0.06)",
                  display: "flex",
                  alignItems: "center",
                  gap: 1,
                }}
              >
                <Radio
                  checked={returnDest === "mostrador"}
                  size="small"
                  sx={{ color: returnDest === "mostrador" ? "#f0b429" : "#666", p: 0.5 }}
                />
                <Box>
                  <Typography variant="body2" fontWeight={700} color="white" sx={{ display: "flex", alignItems: "center", gap: 0.8 }}>
                    <StorefrontIcon sx={{ fontSize: 18, color: "#f0b429" }} /> Devolver a Mostrador (Terminal POS)
                  </Typography>
                  <Typography variant="caption" sx={{ color: "#aaa" }}>
                    Carga los productos de inmediato en la comanda del POS para corregir o re-cobrar
                  </Typography>
                </Box>
              </Box>

              {/* Opción 3: Solo anular factura */}
              <Box
                onClick={() => setReturnDest("none")}
                sx={{
                  p: 1.5,
                  borderRadius: "14px",
                  cursor: "pointer",
                  bgcolor: returnDest === "none" ? "rgba(255,255,255,0.06)" : "#181820",
                  border: returnDest === "none" ? "1px solid #555" : "1px solid rgba(255,255,255,0.06)",
                  display: "flex",
                  alignItems: "center",
                  gap: 1,
                }}
              >
                <Radio
                  checked={returnDest === "none"}
                  size="small"
                  sx={{ color: returnDest === "none" ? "#aaa" : "#666", p: 0.5 }}
                />
                <Box>
                  <Typography variant="body2" fontWeight={700} color="#ccc" sx={{ display: "flex", alignItems: "center", gap: 0.8 }}>
                    <BlockIcon sx={{ fontSize: 18, color: "#888" }} /> Solo Anular Factura (No reabrir comanda)
                  </Typography>
                  <Typography variant="caption" sx={{ color: "#777" }}>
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
              InputLabelProps={{ sx: { color: "#888" } }}
              InputProps={{
                sx: { color: "white", bgcolor: "#111", borderRadius: "10px", border: "1px solid rgba(255,255,255,0.1)" },
              }}
              multiline
              rows={2}
            />
          </DialogContent>

          <DialogActions sx={{ p: 2, bgcolor: "#1a1a24", borderTop: "1px solid rgba(255,255,255,0.08)" }}>
            <Button onClick={() => setRefundDialogOrder(null)} sx={{ color: "#aaa" }}>
              Cancelar
            </Button>
            <Button
              variant="contained"
              onClick={handleConfirmRefund}
              sx={{ bgcolor: "#ff5252", fontWeight: 800, borderRadius: "12px", "&:hover": { bgcolor: "#d32f2f" } }}
            >
              Confirmar Devolución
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
    </Box>
  );
}
