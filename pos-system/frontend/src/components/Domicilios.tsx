// src/components/Domicilios.tsx
// Gestión integral de Pedidos a Domicilio y Directorio de Clientes OXEN Popayán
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
import ReceiptModal, { ReceiptData } from "./ReceiptModal";
import {
  getDeliveryOrders,
  updateDeliveryStatus,
  getCustomers,
  DeliveryOrder,
  Customer,
  UserProfile,
} from "../data/store";
import { formatPrice } from "../data/menu";

interface DomiciliosProps {
  currentUser: UserProfile;
  onNewDeliveryClick: () => void;
}

// Funciones auxiliares para compatibilidad y limpieza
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
      tableName: `Domicilio - ${custNeighborhood || "Popayán"}`,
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
    const interval = setInterval(loadData, 5000);
    return () => clearInterval(interval);
  }, []);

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
    const rawPhone = getCustomerPhone(order);
    const cleanPhone = rawPhone.replace(/\D/g, "");
    const phoneWithCountry = cleanPhone.startsWith("57") ? cleanPhone : `57${cleanPhone}`;
    const itemsText = order.items
      .map((i) => `• ${i.quantity}x ${i.name}`)
      .join("%0A");

    const text = `Hola ${encodeURIComponent(getCustomerName(order))}, tu pedido de OXEN Burguer (#${getOrderNumber(order)}) va en camino hacia:%0A${encodeURIComponent(getCustomerAddress(order) + (getCustomerNeighborhood(order) ? " - " + getCustomerNeighborhood(order) : ""))}%0A%0ADetalle:%0A${itemsText}%0ADomicilio: ${encodeURIComponent(formatPrice(order.deliveryFee))}%0ATotal a pagar: ${encodeURIComponent(formatPrice(order.total))}%0AMétodo de pago: ${encodeURIComponent(order.paymentMethod.toUpperCase())}%0A%0AGracias por su compra - OXEN Popayán El Recuerdo.`;

    window.open(`https://wa.me/${phoneWithCountry}?text=${text}`, "_blank");
  };

  // Filtrado de Domicilios
  const filteredDeliveries = deliveries.filter((d) => {
    const name = getCustomerName(d);
    const phone = getCustomerPhone(d);
    const address = getCustomerAddress(d);
    const num = getOrderNumber(d);

    const matchesSearch =
      name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      phone.includes(searchQuery) ||
      address.toLowerCase().includes(searchQuery.toLowerCase()) ||
      num.toLowerCase().includes(searchQuery.toLowerCase());

    if (!matchesSearch) return false;

    if (tabIndex === 0) return d.status !== "entregado" && d.status !== "cancelado"; // Activos
    if (tabIndex === 1) return d.status === "preparacion";
    if (tabIndex === 2) return d.status === "en_camino";
    if (tabIndex === 3) return d.status === "entregado";
    return true;
  });

  // Filtrado de Clientes
  const filteredCustomers = customers.filter(
    (c) =>
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.phone.includes(searchQuery) ||
      c.address.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (c.neighborhood && c.neighborhood.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const activeCount = deliveries.filter(
    (d) => d.status === "preparacion" || d.status === "en_camino"
  ).length;
  const prepCount = deliveries.filter((d) => d.status === "preparacion").length;
  const roadCount = deliveries.filter((d) => d.status === "en_camino").length;
  const deliveredCount = deliveries.filter((d) => d.status === "entregado").length;

  return (
    <Box
      sx={{
        p: { xs: 2, md: 3 },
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
      {/* ═══════ HEADER ═══════ */}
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
                borderRadius: "12px",
                bgcolor: "rgba(240, 180, 41, 0.15)",
                color: "#f0b429",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <DeliveryDiningIcon sx={{ fontSize: 24 }} />
            </Box>
            <Typography variant="h4" fontWeight={900} color="white" sx={{ fontSize: "1.6rem" }}>
              Domicilios
            </Typography>
          </Box>
          <Typography variant="caption" sx={{ color: "#777788", mt: 0.4, display: "block" }}>
            Sede Popayán • Barrio El Recuerdo • Envíos activos en tiempo real
          </Typography>
        </Box>

        <Box sx={{ display: "flex", gap: 1.2, alignItems: "center" }}>
          <Tooltip title="Actualizar datos">
            <IconButton
              size="small"
              onClick={loadData}
              sx={{
                bgcolor: "#16161c",
                color: "#888899",
                border: "1px solid rgba(255,255,255,0.08)",
                p: 1,
                "&:hover": { color: "white", bgcolor: "#22222c" },
              }}
            >
              <RefreshIcon sx={{ fontSize: 18 }} />
            </IconButton>
          </Tooltip>

          <Button
            variant="contained"
            onClick={onNewDeliveryClick}
            startIcon={<AddIcon />}
            sx={{
              bgcolor: "#f0b429",
              color: "#000",
              fontWeight: 800,
              fontSize: "0.85rem",
              borderRadius: "12px",
              textTransform: "none",
              px: 2.2,
              py: 0.9,
              boxShadow: "0 4px 15px rgba(240, 180, 41, 0.25)",
              "&:hover": { bgcolor: "#e5a93c" },
            }}
          >
            Nuevo Domicilio
          </Button>
        </Box>
      </Box>

      {/* ═══════ KPI COUNTERS ═══════ */}
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "repeat(2, 1fr)",
            md: "repeat(4, 1fr)",
          },
          gap: 2,
          mb: 3,
        }}
      >
        <Box
          sx={{
            bgcolor: "#16161c",
            border: "1px solid rgba(255,255,255,0.06)",
            borderRadius: "14px",
            p: 1.8,
          }}
        >
          <Typography variant="caption" sx={{ color: "#888899", fontWeight: 700 }}>
            EN PREPARACIÓN
          </Typography>
          <Typography variant="h5" fontWeight={900} sx={{ color: "#f0b429", mt: 0.4 }}>
            {prepCount}
          </Typography>
          <Typography variant="caption" sx={{ color: "#666" }}>
            En cocina
          </Typography>
        </Box>

        <Box
          sx={{
            bgcolor: "#16161c",
            border: "1px solid rgba(255,255,255,0.06)",
            borderRadius: "14px",
            p: 1.8,
          }}
        >
          <Typography variant="caption" sx={{ color: "#888899", fontWeight: 700 }}>
            EN RUTA / DESPACHADOS
          </Typography>
          <Typography variant="h5" fontWeight={900} sx={{ color: "#64b5f6", mt: 0.4 }}>
            {roadCount}
          </Typography>
          <Typography variant="caption" sx={{ color: "#666" }}>
            Repartidor en camino
          </Typography>
        </Box>

        <Box
          sx={{
            bgcolor: "#16161c",
            border: "1px solid rgba(255,255,255,0.06)",
            borderRadius: "14px",
            p: 1.8,
          }}
        >
          <Typography variant="caption" sx={{ color: "#888899", fontWeight: 700 }}>
            ENTREGADOS HOY
          </Typography>
          <Typography variant="h5" fontWeight={900} sx={{ color: "#69f0ae", mt: 0.4 }}>
            {deliveredCount}
          </Typography>
          <Typography variant="caption" sx={{ color: "#666" }}>
            Cobrados y finalizados
          </Typography>
        </Box>

        <Box
          sx={{
            bgcolor: "#16161c",
            border: "1px solid rgba(255,255,255,0.06)",
            borderRadius: "14px",
            p: 1.8,
          }}
        >
          <Typography variant="caption" sx={{ color: "#888899", fontWeight: 700 }}>
            CLIENTES REGISTRADOS
          </Typography>
          <Typography variant="h5" fontWeight={900} sx={{ color: "#ffffff", mt: 0.4 }}>
            {customers.length}
          </Typography>
          <Typography variant="caption" sx={{ color: "#666" }}>
            Directorio Popayán
          </Typography>
        </Box>
      </Box>

      {/* ═══════ TABS Y BÚSQUEDA ═══════ */}
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 2,
          mb: 2.5,
          borderBottom: "1px solid rgba(255,255,255,0.08)",
          pb: 1,
        }}
      >
        <Tabs
          value={tabIndex}
          onChange={(_, val) => setTabIndex(val)}
          sx={{
            minHeight: "auto",
            "& .MuiTab-root": {
              color: "#888899",
              textTransform: "none",
              fontWeight: 800,
              fontSize: "0.82rem",
              py: 0.8,
              px: 1.8,
              borderRadius: "10px",
              minHeight: "auto",
              "&.Mui-selected": {
                color: "#000",
                bgcolor: "#f0b429",
              },
            },
            "& .MuiTabs-indicator": { display: "none" },
          }}
        >
          <Tab label={`Activos (${activeCount})`} />
          <Tab label={`En Cocina (${prepCount})`} />
          <Tab label={`En Ruta (${roadCount})`} />
          <Tab label={`Entregados (${deliveredCount})`} />
          <Tab label={`Directorio Clientes (${customers.length})`} />
        </Tabs>

        <TextField
          size="small"
          placeholder="Buscar cliente, teléfono o dirección..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          InputProps={{
            startAdornment: <SearchIcon sx={{ color: "#777", fontSize: 18, mr: 1 }} />,
          }}
          sx={{
            width: { xs: "100%", sm: 260 },
            bgcolor: "#16161c",
            borderRadius: "10px",
            input: { color: "white", fontSize: "0.82rem", py: 0.7 },
            "& fieldset": { borderColor: "rgba(255,255,255,0.08)" },
          }}
        />
      </Box>

      {/* ═══════ CONTENIDO DE PESTAÑAS ═══════ */}
      {tabIndex !== 4 ? (
        // LISTA DE TARJETAS DE DOMICILIOS
        filteredDeliveries.length === 0 ? (
          <Box
            sx={{
              py: 7,
              textAlign: "center",
              bgcolor: "#14141a",
              borderRadius: "16px",
              border: "1px dashed rgba(255,255,255,0.08)",
            }}
          >
            <Typography variant="body1" fontWeight={700} color="#777">
              No hay pedidos en esta sección
            </Typography>
            <Typography variant="caption" color="#555" sx={{ display: "block", mt: 0.5 }}>
              Tome un nuevo domicilio desde el botón superior o desde el POS.
            </Typography>
          </Box>
        ) : (
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: {
                xs: "1fr",
                md: "repeat(2, 1fr)",
                xl: "repeat(3, 1fr)",
              },
              gap: 2,
            }}
          >
            {filteredDeliveries.map((order) => {
              const isPrep = order.status === "preparacion";
              const isRoad = order.status === "en_camino";
              const isDone = order.status === "entregado";
              const orderNum = getOrderNumber(order);
              const custName = getCustomerName(order);
              const custPhone = getCustomerPhone(order);
              const custAddress = getCustomerAddress(order);
              const custBarrio = getCustomerNeighborhood(order);
              const notes = getOrderNotes(order);

              return (
                <Box
                  key={order.id}
                  sx={{
                    bgcolor: "#16161c",
                    border: isPrep
                      ? "1px solid rgba(240, 180, 41, 0.4)"
                      : isRoad
                      ? "1px solid rgba(100, 181, 246, 0.4)"
                      : "1px solid rgba(255,255,255,0.06)",
                    borderRadius: "16px",
                    p: 2.2,
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                    boxShadow: "0 4px 15px rgba(0,0,0,0.3)",
                  }}
                >
                  {/* Encabezado */}
                  <Box>
                    <Box
                      sx={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "flex-start",
                        mb: 1.4,
                      }}
                    >
                      <Box>
                        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                          <Typography variant="h6" fontWeight={900} color="white">
                            {orderNum}
                          </Typography>
                          <Chip
                            size="small"
                            label={
                              isPrep
                                ? "En Preparación"
                                : isRoad
                                ? `En Ruta (${order.assignedDeliveryPerson || "Moto"})`
                                : "Entregado"
                            }
                            sx={{
                              bgcolor: isPrep
                                ? "rgba(240, 180, 41, 0.15)"
                                : isRoad
                                ? "rgba(100, 181, 246, 0.15)"
                                : "rgba(105, 240, 174, 0.15)",
                              color: isPrep ? "#f0b429" : isRoad ? "#64b5f6" : "#69f0ae",
                              fontWeight: 800,
                              fontSize: "0.7rem",
                              borderRadius: "6px",
                            }}
                          />
                        </Box>
                        <Typography variant="caption" sx={{ color: "#777", display: "flex", alignItems: "center", gap: 0.5, mt: 0.3 }}>
                          <AccessTimeIcon sx={{ fontSize: 13 }} />
                          {new Date(order.createdAt).toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit" })}
                        </Typography>
                      </Box>

                      <Typography variant="h6" fontWeight={900} sx={{ color: "#69f0ae" }}>
                        {formatPrice(order.total)}
                      </Typography>
                    </Box>

                    {/* Datos del Cliente */}
                    <Box
                      sx={{
                        bgcolor: "#1a1a24",
                        p: 1.2,
                        borderRadius: "12px",
                        mb: 1.4,
                        border: "1px solid rgba(255,255,255,0.04)",
                      }}
                    >
                      <Box sx={{ display: "flex", alignItems: "center", gap: 0.8, mb: 0.3 }}>
                        <PersonIcon sx={{ fontSize: 15, color: "#f0b429" }} />
                        <Typography variant="body2" fontWeight={800} color="white">
                          {custName}
                        </Typography>
                      </Box>

                      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", mb: 0.3 }}>
                        <Box sx={{ display: "flex", alignItems: "center", gap: 0.8 }}>
                          <PhoneIcon sx={{ fontSize: 14, color: "#888" }} />
                          <Typography variant="caption" sx={{ color: "#aaa" }}>
                            {custPhone}
                          </Typography>
                        </Box>

                        <Button
                          size="small"
                          onClick={() => handleSendWhatsAppNotification(order)}
                          startIcon={<WhatsAppIcon sx={{ fontSize: 13 }} />}
                          sx={{
                            color: "#25D366",
                            bgcolor: "rgba(37, 211, 102, 0.1)",
                            textTransform: "none",
                            fontSize: "0.7rem",
                            fontWeight: 700,
                            py: 0.2,
                            px: 0.8,
                            borderRadius: "6px",
                            "&:hover": { bgcolor: "rgba(37, 211, 102, 0.2)" },
                          }}
                        >
                          WhatsApp
                        </Button>
                      </Box>

                      <Box sx={{ display: "flex", alignItems: "flex-start", gap: 0.8 }}>
                        <LocationOnIcon sx={{ fontSize: 15, color: "#ff5252", mt: 0.2 }} />
                        <Typography variant="caption" sx={{ color: "#ddd", fontWeight: 600 }}>
                          {custAddress}
                          {custBarrio ? ` (${custBarrio})` : ""}
                        </Typography>
                      </Box>

                      {notes && (
                        <Typography
                          variant="caption"
                          sx={{
                            display: "block",
                            color: "#f0b429",
                            mt: 0.6,
                            p: 0.5,
                            bgcolor: "rgba(240, 180, 41, 0.08)",
                            borderRadius: "6px",
                            fontSize: "0.72rem",
                          }}
                        >
                          Nota: {notes}
                        </Typography>
                      )}
                    </Box>

                    {/* Lista de Platos */}
                    <Box sx={{ mb: 1.4, maxHeight: 100, overflowY: "auto" }}>
                      {order.items.map((item, idx) => (
                        <Box
                          key={idx}
                          sx={{
                            display: "flex",
                            justifyContent: "space-between",
                            fontSize: "0.78rem",
                            py: 0.2,
                            color: "#ccc",
                          }}
                        >
                          <span>
                            <strong style={{ color: "#f0b429" }}>{item.quantity}x</strong> {item.name}
                          </span>
                          <span style={{ color: "#888" }}>
                            {formatPrice(item.price * item.quantity)}
                          </span>
                        </Box>
                      ))}
                      <Box
                        sx={{
                          display: "flex",
                          justifyContent: "space-between",
                          fontSize: "0.74rem",
                          py: 0.2,
                          color: "#888",
                          borderTop: "1px dashed rgba(255,255,255,0.06)",
                          mt: 0.4,
                          pt: 0.4,
                        }}
                      >
                        <span>Domicilio:</span>
                        <span>{formatPrice(order.deliveryFee)}</span>
                      </Box>
                    </Box>
                  </Box>

                  {/* Acciones */}
                  <Box sx={{ pt: 1.2, borderTop: "1px solid rgba(255,255,255,0.06)" }}>
                    <Box sx={{ display: "flex", gap: 1 }}>
                      <Button
                        size="small"
                        variant="outlined"
                        onClick={() => handleOpenDeliveryInvoice(order)}
                        startIcon={<ReceiptIcon sx={{ fontSize: 16 }} />}
                        sx={{
                          color: "#bbb",
                          borderColor: "rgba(255,255,255,0.12)",
                          textTransform: "none",
                          fontWeight: 700,
                          fontSize: "0.78rem",
                          borderRadius: "10px",
                          px: 1.5,
                          "&:hover": { borderColor: "#f0b429", color: "#f0b429" },
                        }}
                      >
                        Factura
                      </Button>

                      {isPrep && (
                        <Button
                          fullWidth
                          size="small"
                          variant="contained"
                          onClick={() => {
                            setDispatchOrder(order);
                            setDeliveryPersonName("Moto 1");
                          }}
                          startIcon={<TwoWheelerIcon sx={{ fontSize: 16 }} />}
                          sx={{
                            bgcolor: "#64b5f6",
                            color: "#000",
                            fontWeight: 800,
                            borderRadius: "10px",
                            textTransform: "none",
                            fontSize: "0.8rem",
                            "&:hover": { bgcolor: "#42a5f5" },
                          }}
                        >
                          Despachar
                        </Button>
                      )}

                      {isRoad && (
                        <Button
                          fullWidth
                          size="small"
                          variant="contained"
                          onClick={() => handleUpdateStatus(order.id, "entregado")}
                          startIcon={<CheckCircleIcon sx={{ fontSize: 16 }} />}
                          sx={{
                            bgcolor: "#69f0ae",
                            color: "#000",
                            fontWeight: 800,
                            borderRadius: "10px",
                            textTransform: "none",
                            fontSize: "0.8rem",
                            "&:hover": { bgcolor: "#00e676" },
                          }}
                        >
                          Marcar Entregado
                        </Button>
                      )}

                      {isDone && (
                        <Button
                          fullWidth
                          size="small"
                          variant="outlined"
                          disabled
                          sx={{
                            borderColor: "rgba(105, 240, 174, 0.3)",
                            color: "#69f0ae !important",
                            fontWeight: 800,
                            borderRadius: "10px",
                            textTransform: "none",
                            fontSize: "0.78rem",
                          }}
                        >
                          Entregado
                        </Button>
                      )}
                    </Box>
                  </Box>
                </Box>
              );
            })}
          </Box>
        )
      ) : (
        // DIRECTORIO DE CLIENTES POPAYÁN
        <Box>
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: {
                xs: "1fr",
                md: "repeat(2, 1fr)",
                lg: "repeat(3, 1fr)",
              },
              gap: 2,
            }}
          >
            {filteredCustomers.map((cust) => (
              <Box
                key={cust.id}
                sx={{
                  bgcolor: "#16161c",
                  border: "1px solid rgba(255,255,255,0.06)",
                  borderRadius: "14px",
                  p: 2,
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                }}
              >
                <Box>
                  <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", mb: 1 }}>
                    <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                      <Box
                        sx={{
                          width: 32,
                          height: 32,
                          borderRadius: "8px",
                          bgcolor: "rgba(240, 180, 41, 0.15)",
                          color: "#f0b429",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontWeight: 800,
                        }}
                      >
                        {cust.name.slice(0, 2).toUpperCase()}
                      </Box>
                      <Box>
                        <Typography variant="body2" fontWeight={800} color="white">
                          {cust.name}
                        </Typography>
                        <Typography variant="caption" sx={{ color: "#777" }}>
                          {cust.phone}
                        </Typography>
                      </Box>
                    </Box>

                    <Chip
                      size="small"
                      label={`${cust.ordersCount || cust.totalOrders || 1} pedidos`}
                      sx={{
                        bgcolor: "rgba(255,255,255,0.06)",
                        color: "#f0b429",
                        fontWeight: 800,
                        fontSize: "0.7rem",
                        borderRadius: "6px",
                      }}
                    />
                  </Box>

                  <Box sx={{ my: 1, p: 1, bgcolor: "#1a1a24", borderRadius: "8px" }}>
                    <Typography variant="caption" sx={{ color: "#aaa", display: "block" }}>
                      <strong>Dirección:</strong> {cust.address}
                    </Typography>
                    {cust.neighborhood && (
                      <Typography variant="caption" sx={{ color: "#aaa", display: "block", mt: 0.3 }}>
                        <strong>Barrio:</strong> {cust.neighborhood}
                      </Typography>
                    )}
                    {cust.notes && (
                      <Typography variant="caption" sx={{ color: "#f0b429", display: "block", mt: 0.3 }}>
                        <strong>Nota:</strong> {cust.notes}
                      </Typography>
                    )}
                  </Box>
                </Box>

                <Box sx={{ display: "flex", gap: 1, mt: 1 }}>
                  <Button
                    fullWidth
                    size="small"
                    variant="outlined"
                    onClick={() => {
                      const cleanPhone = cust.phone.replace(/\D/g, "");
                      const phoneWithCountry = cleanPhone.startsWith("57") ? cleanPhone : `57${cleanPhone}`;
                      window.open(`https://wa.me/${phoneWithCountry}?text=Hola%20${encodeURIComponent(cust.name)},%20te%20saludamos%20de%20OXEN%20Burguer%20%26%20Salchipapas.%20¿Deseas%20hacer%20un%20pedido?`, "_blank");
                    }}
                    startIcon={<WhatsAppIcon sx={{ fontSize: 15 }} />}
                    sx={{
                      borderColor: "rgba(37, 211, 102, 0.4)",
                      color: "#25D366",
                      textTransform: "none",
                      fontWeight: 700,
                      borderRadius: "8px",
                      fontSize: "0.74rem",
                      "&:hover": { borderColor: "#25D366", bgcolor: "rgba(37, 211, 102, 0.1)" },
                    }}
                  >
                    WhatsApp
                  </Button>
                  <Button
                    fullWidth
                    size="small"
                    variant="contained"
                    onClick={onNewDeliveryClick}
                    sx={{
                      bgcolor: "#f0b429",
                      color: "#000",
                      textTransform: "none",
                      fontWeight: 800,
                      borderRadius: "8px",
                      fontSize: "0.74rem",
                      "&:hover": { bgcolor: "#e5a93c" },
                    }}
                  >
                    Nuevo Pedido
                  </Button>
                </Box>
              </Box>
            ))}
          </Box>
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
              bgcolor: "#141419",
              color: "white",
              borderRadius: "16px",
              border: "1px solid rgba(255,255,255,0.1)",
            },
          }}
        >
          <DialogTitle sx={{ bgcolor: "#1a1a24", fontWeight: 800, color: "white" }}>
            Despachar Pedido #{getOrderNumber(dispatchOrder)}
          </DialogTitle>
          <DialogContent sx={{ pt: 2.5, bgcolor: "#141419" }}>
            <Typography variant="body2" sx={{ color: "#aaa", mb: 2 }}>
              Destino: <strong>{getCustomerAddress(dispatchOrder)}</strong> ({getCustomerName(dispatchOrder)})
            </Typography>

            <TextField
              fullWidth
              label="Nombre o Moto del Repartidor"
              value={deliveryPersonName}
              onChange={(e) => setDeliveryPersonName(e.target.value)}
              size="small"
              sx={{
                bgcolor: "#1a1a24",
                borderRadius: "10px",
                input: { color: "white" },
                label: { color: "#888899" },
              }}
            />
          </DialogContent>
          <DialogActions sx={{ p: 2, bgcolor: "#141419" }}>
            <Button onClick={() => setDispatchOrder(null)} sx={{ color: "#888", textTransform: "none" }}>
              Cancelar
            </Button>
            <Button
              variant="contained"
              onClick={handleConfirmDispatch}
              sx={{ bgcolor: "#64b5f6", color: "#000", fontWeight: 800, borderRadius: "10px", textTransform: "none" }}
            >
              Confirmar Despacho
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
    </Box>
  );
}
