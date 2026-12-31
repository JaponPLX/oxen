// src/components/Domicilios.tsx
// Gestión integral de domicilios y directorio de clientes
import React, { useState, useEffect } from "react";
import {
  Box,
  Typography,
  Button,
  TextField,
  Chip,
  Tabs,
  Tab,
  IconButton,
  Tooltip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Divider,
} from "@mui/material";
import DeliveryDiningIcon from "@mui/icons-material/DeliveryDining";
import WhatsAppIcon from "@mui/icons-material/WhatsApp";
import TwoWheelerIcon from "@mui/icons-material/TwoWheeler";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import PrintIcon from "@mui/icons-material/Print";
import SearchIcon from "@mui/icons-material/Search";
import PersonIcon from "@mui/icons-material/Person";
import PhoneIcon from "@mui/icons-material/Phone";
import LocationOnIcon from "@mui/icons-material/LocationOn";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import AddIcon from "@mui/icons-material/Add";
import RefreshIcon from "@mui/icons-material/Refresh";
import ReceiptIcon from "@mui/icons-material/Receipt";
import CloseIcon from "@mui/icons-material/Close";
import { METHODS } from "./Payment";
import { Empty, Page, Tag } from "./ui";
import ReceiptModal, { ReceiptData } from "./ReceiptModal";
import {
  getDeliveryOrders,
  updateDeliveryStatus,
  getCustomers,
  deleteCustomer,
  DeliveryOrder,
  Customer,
  UserProfile,
} from "../data/store";
import { formatPrice } from "../data/menu";
import { getBranch, getBusiness } from "../data/session";
import { getVersion } from "../data/sync";
import { useClock, useStoreVersion } from "../data/useStore";

interface DomiciliosProps {
  currentUser: UserProfile;
  onNewDeliveryClick: () => void;
}

/** Número con indicativo del país, como lo pide WhatsApp. */
export function whatsappNumber(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  const code = { CO: "57", GB: "44", IE: "353", NL: "31" }[getBusiness().country] ?? "";
  if (phone.trim().startsWith("+") || digits.startsWith("00")) return digits.replace(/^00/, "");
  return digits.startsWith(code) && digits.length > 10 ? digits : code + digits.replace(/^0/, "");
}

// Funciones auxiliares
const getOrderNumber = (o: DeliveryOrder) => o.deliveryNumber || o.orderNumber || o.id;
const getCustomerName = (o: DeliveryOrder) => o.customerName || o.customer?.name || "Cliente";
const getCustomerPhone = (o: DeliveryOrder) => o.customerPhone || o.customer?.phone || "";
const getCustomerAddress = (o: DeliveryOrder) => o.customerAddress || o.customer?.address || "";
const getCustomerNeighborhood = (o: DeliveryOrder) => o.neighborhood || o.customer?.neighborhood || "";
const getOrderNotes = (o: DeliveryOrder) => o.deliveryNotes || o.notes || "";

export default function Domicilios({
  currentUser,
  onNewDeliveryClick,
}: DomiciliosProps) {
  useStoreVersion();
  useClock();
  const version = getVersion();
  const [tabIndex, setTabIndex] = useState(0);
  const [deliveries, setDeliveries] = useState<DeliveryOrder[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [receiptModalData, setReceiptModalData] = useState<ReceiptData | null>(null);

  // Modal para despachar con repartidor
  const [dispatchOrder, setDispatchOrder] = useState<DeliveryOrder | null>(null);
  const [deliveryPersonName, setDeliveryPersonName] = useState("Moto 1");

  const handleOpenDeliveryInvoice = (order: DeliveryOrder) => {
    const orderNum = getOrderNumber(order);
    const custName = getCustomerName(order);
    const custPhone = getCustomerPhone(order);
    const custAddress = getCustomerAddress(order);
    const custNeighborhood = getCustomerNeighborhood(order);
    const notes = getOrderNotes(order);

    setReceiptModalData({
      orderId: orderNum,
      timestamp: order.createdAt || new Date().toISOString(),
      tableName: custNeighborhood ? `Domicilio - ${custNeighborhood}` : "Domicilio",
      soldBy: order.soldBy || order.takenBy || currentUser.name,
      items: order.items,
      subtotal: order.subtotal,
      deliveryFee: order.deliveryFee,
      total: order.total,
      paymentMethod: (order.paymentMethod || "efectivo").toUpperCase(),
      type: "domicilio",
      customerInfo: {
        name: custName,
        phone: custPhone,
        address: custAddress,
        neighborhood: custNeighborhood,
        notes: notes,
      },
    });
  };

  const loadData = () => {
    setDeliveries(getDeliveryOrders());
    setCustomers(getCustomers());
  };

  useEffect(() => {
    loadData();
  }, [version]);

  const handleUpdateStatus = (
    orderId: string,
    status: "preparacion" | "en_camino" | "entregado" | "cancelado",
    repartidor?: string
  ) => {
    updateDeliveryStatus(orderId, status, repartidor);
    loadData();
  };

  const handleConfirmDispatch = () => {
    if (!dispatchOrder) return;
    handleUpdateStatus(dispatchOrder.id, "en_camino", deliveryPersonName.trim() || "Repartidor");
    setDispatchOrder(null);
  };

  const handleSendWhatsAppNotification = (order: DeliveryOrder) => {
    const where = [getCustomerAddress(order), getCustomerNeighborhood(order)].filter(Boolean).join(" - ");
    const text = `Hola ${getCustomerName(order)}, tu pedido de ${getBusiness().name} (${getOrderNumber(order)}) va en camino a: ${where}

${order.items.map((i) => `• ${i.quantity} x ${i.name}`).join("\n")}
Domicilio: ${formatPrice(order.deliveryFee)}
Total: ${formatPrice(order.total)}

Gracias por tu compra.`;
    window.open(`https://wa.me/${whatsappNumber(getCustomerPhone(order))}?text=${encodeURIComponent(text)}`, "_blank", "noopener");
  };

  const q = searchQuery.trim().toLowerCase();
  const matches = (...values: string[]) => values.some((v) => v.toLowerCase().includes(q));
  const found = deliveries.filter((d) => matches(getCustomerName(d), getCustomerPhone(d), getCustomerAddress(d), getOrderNumber(d)));
  const people = customers.filter((c) => matches(c.name, c.phone, c.address, c.neighborhood)).sort((a, b) => a.name.localeCompare(b.name));
  const columns = [
    { title: "En cocina", hint: "Nada por preparar", list: found.filter((d) => d.status === "preparacion") },
    { title: "En camino", hint: "Nadie está en la calle", list: found.filter((d) => d.status === "en_camino") },
    { title: "Terminados", hint: "Se borran al cerrar la caja", list: found.filter((d) => d.status === "entregado" || d.status === "cancelado") },
  ];

  const renderCard = (order: DeliveryOrder) => {
    const cooking = order.status === "preparacion";
    const riding = order.status === "en_camino";
    const minutes = Math.floor((Date.now() - new Date(order.createdAt).getTime()) / 60000);
    return (
      <Box key={order.id} sx={{ bgcolor: "var(--panel)", borderRadius: "12px", p: 2, opacity: cooking || riding ? 1 : 0.85 }}>
        <Box sx={{ display: "flex", alignItems: "baseline", gap: 1 }}>
          <Typography component="h3" variant="h6" sx={{ flex: 1 }}>{getCustomerName(order)}</Typography>
          <Typography className="cifra" sx={{ fontWeight: 700, fontSize: "1.25rem" }}>{formatPrice(order.total)}</Typography>
        </Box>
        <Typography>{getCustomerAddress(order)}{getCustomerNeighborhood(order) && `, ${getCustomerNeighborhood(order)}`}</Typography>
        <Typography variant="body2" sx={{ color: "var(--muted)" }}>{getCustomerPhone(order)}</Typography>
        <Box sx={{ my: 1.2, py: 1, borderTop: "2px dashed var(--line-strong)", borderBottom: "2px dashed var(--line-strong)" }}>
          {order.items.map((i) => <Typography key={i.productId}><strong>{i.quantity}</strong> {i.name}</Typography>)}
        </Box>
        {getOrderNotes(order) && <Typography variant="body2" sx={{ mb: 1, p: 1, bgcolor: "var(--warn-soft)", color: "var(--warn)", borderRadius: "6px" }}>{getOrderNotes(order)}</Typography>}
        <Box sx={{ display: "flex", gap: 0.8, flexWrap: "wrap", mb: cooking || riding ? 1.5 : 0 }}>
          <Tag>{getOrderNumber(order)}</Tag>
          <Tag tone={order.paymentMethod === "efectivo" ? "ok" : "info"}>{order.paymentMethod === "pendiente" ? "Paga al recibir" : METHODS[order.paymentMethod].label}</Tag>
          {(cooking || riding) && <Tag tone={minutes >= 45 ? "bad" : "warn"}>{minutes < 1 ? "Recién pedido" : `Hace ${minutes} min`}</Tag>}
          {order.assignedDeliveryPerson && <Tag>{order.assignedDeliveryPerson}</Tag>}
          {order.status === "cancelado" && <Tag tone="bad">Cancelado</Tag>}
        </Box>
        {cooking && <Button fullWidth variant="contained" size="large" onClick={() => setDispatchOrder(order)}>Despachar</Button>}
        {riding && <Button fullWidth variant="contained" size="large" onClick={() => handleUpdateStatus(order.id, "entregado")}>Marcar entregado</Button>}
        <Box sx={{ display: "flex", flexWrap: "wrap", mx: -0.5, mt: 0.5 }}>
          {(cooking || riding) && getCustomerPhone(order) && <Button size="small" onClick={() => handleSendWhatsAppNotification(order)}>WhatsApp</Button>}
          <Button size="small" onClick={() => handleOpenDeliveryInvoice(order)}>Recibo</Button>
          {(cooking || riding) && (
            <Button size="small" color="error" onClick={() => window.confirm(`¿Cancelar el domicilio de ${getCustomerName(order)}?`) && handleUpdateStatus(order.id, "cancelado")}>Cancelar</Button>
          )}
        </Box>
      </Box>
    );
  };

  return (
    <Page
      title="Domicilios"
      actions={
        <>
          <TextField size="small" label="Buscar cliente o dirección" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} sx={{ width: { xs: "100%", sm: 260 }, bgcolor: "var(--panel)", borderRadius: "10px" }} />
          <Button variant="contained" onClick={onNewDeliveryClick}>Tomar domicilio</Button>
        </>
      }
    >
      <Tabs value={tabIndex} onChange={(_, v) => setTabIndex(v)} sx={{ mb: 2 }}>
        <Tab label="Pedidos" /><Tab label={`Clientes (${customers.length})`} />
      </Tabs>
      {tabIndex === 0 ? (
        <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "repeat(3, minmax(0, 1fr))" }, alignItems: "start" }}>
          {columns.map((c) => (
            <Box key={c.title} component="section" sx={{ display: "grid", gap: 1.2 }}>
              <Typography component="h2" variant="h6">{c.title}{c.list.length > 0 && <Box component="span" sx={{ color: "var(--muted)", ml: 1 }}>{c.list.length}</Box>}</Typography>
              {c.list.length ? c.list.map(renderCard) : <Box sx={{ border: "2px dashed var(--line-strong)", borderRadius: "12px", p: 2, color: "var(--muted)" }}>{c.hint}</Box>}
            </Box>
          ))}
        </Box>
      ) : (
        <Box sx={{ display: "grid", gap: 1, maxWidth: 900 }}>
          {!people.length && <Empty title={customers.length ? "Ningún cliente coincide" : "Aún no hay clientes"}>{customers.length ? "Prueba con otro nombre o teléfono." : "Se guardan solos al tomar un domicilio."}</Empty>}
          {people.map((cust) => (
            <Box key={cust.id} sx={{ bgcolor: "var(--panel)", borderRadius: "12px", p: 1.5, pl: 2, display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
              <Box sx={{ flex: 1, minWidth: 200 }}>
                <Typography sx={{ fontWeight: 700 }}>{cust.name}</Typography>
                <Typography variant="body2" sx={{ color: "var(--muted)" }}>{[cust.phone, cust.address, cust.neighborhood].filter(Boolean).join(", ")}</Typography>
              </Box>
              <Typography variant="body2" sx={{ color: "var(--muted)" }}>{cust.ordersCount} {cust.ordersCount === 1 ? "pedido" : "pedidos"}</Typography>
              {cust.phone && (
                <Button size="small" onClick={() => {
                  const text = `Hola ${cust.name}, te saludamos de ${getBusiness().name}. ¿Deseas hacer un pedido?`;
                  window.open(`https://wa.me/${whatsappNumber(cust.phone)}?text=${encodeURIComponent(text)}`, "_blank", "noopener");
                }}>WhatsApp</Button>
              )}
              {currentUser.role === "admin" && <Button size="small" color="error" onClick={() => window.confirm(`¿Borrar los datos de ${cust.name}?`) && deleteCustomer(cust.id)}>Borrar</Button>}
            </Box>
          ))}
        </Box>
      )}

      {/* ═══════ DIALOG DESPACHAR A RUTA ═══════ */}
      {dispatchOrder && (
        <Dialog
          open
          onClose={() => setDispatchOrder(null)}
          maxWidth="xs"
          fullWidth
          PaperProps={{
            sx: {
              bgcolor: "var(--panel)",
              color: "var(--ink)",
              borderRadius: "16px",
              border: "1px solid var(--line-strong)",
            },
          }}
        >
          <DialogTitle sx={{ bgcolor: "var(--sunk)", fontWeight: 800, color: "var(--ink)" }}>
            Despachar {getOrderNumber(dispatchOrder)}
          </DialogTitle>
          <DialogContent sx={{ pt: 2.5, bgcolor: "var(--panel)" }}>
            <Typography variant="body2" sx={{ color: "var(--muted)", mb: 2 }}>
              Destino: <strong>{getCustomerAddress(dispatchOrder)}</strong> ({getCustomerName(dispatchOrder)})
            </Typography>

            <TextField
              fullWidth
              label="Quién lo lleva"
              value={deliveryPersonName}
              onChange={(e) => setDeliveryPersonName(e.target.value)}
              size="small"
              sx={{
                bgcolor: "var(--sunk)",
                borderRadius: "10px",
                input: { color: "var(--ink)" },
                label: { color: "var(--muted)" },
              }}
            />
          </DialogContent>
          <DialogActions sx={{ p: 2, bgcolor: "var(--panel)" }}>
            <Button onClick={() => setDispatchOrder(null)} sx={{ color: "var(--muted)", textTransform: "none" }}>
              Cancelar
            </Button>
            <Button
              variant="contained"
              onClick={handleConfirmDispatch}
              sx={{ bgcolor: "var(--info)", color: "var(--on-accent)", fontWeight: 800, borderRadius: "10px", textTransform: "none" }}
            >
              Despachar
            </Button>
          </DialogActions>
        </Dialog>
      )}

      {/* ═══════ MODAL FACTURA / TIRILLA TÉRMICA DE DOMICILIO ═══════ */}
      {receiptModalData && (
        <ReceiptModal
          open={!!receiptModalData}
          onClose={() => setReceiptModalData(null)}
          data={receiptModalData}
        />
      )}
    </Page>
  );
}
