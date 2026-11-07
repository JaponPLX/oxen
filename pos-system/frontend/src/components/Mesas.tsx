// src/components/Mesas.tsx
// Control de mesas con diseño moderno ultra-sleek, pre-cuenta y cobro directo
import React, { useState } from "react";
import {
  Box,
  Typography,
  Chip,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Divider,
  IconButton,
  Tooltip,
  TextField,
  MenuItem,
  Select,
  FormControl,
  InputLabel,
  Snackbar,
  Alert,
  InputAdornment,
} from "@mui/material";
import TableRestaurantIcon from "@mui/icons-material/TableRestaurant";
import AddShoppingCartIcon from "@mui/icons-material/AddShoppingCart";
import PaymentsIcon from "@mui/icons-material/Payments";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import VisibilityIcon from "@mui/icons-material/Visibility";
import ReceiptLongIcon from "@mui/icons-material/ReceiptLong";
import PersonOutlineIcon from "@mui/icons-material/PersonOutline";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import CloseIcon from "@mui/icons-material/Close";
import SwapHorizIcon from "@mui/icons-material/SwapHoriz";
import DeliveryDiningIcon from "@mui/icons-material/DeliveryDining";
import CallMergeIcon from "@mui/icons-material/CallMerge";
import TwoWheelerIcon from "@mui/icons-material/TwoWheeler";
import PhoneIcon from "@mui/icons-material/Phone";
import PersonIcon from "@mui/icons-material/Person";
import LocationOnIcon from "@mui/icons-material/LocationOn";
import SearchIcon from "@mui/icons-material/Search";
import {
  RESTAURANT_TABLES,
  getActiveTableOrders,
  TableInfo,
  TableOrder,
  OrderItem,
  UserProfile,
  clearTableOrder,
  moveTableOrder,
  mergeTableOrders,
  convertTableToDelivery,
  getCustomers,
  Customer,
  PaymentMethod,
} from "../data/store";
import { formatPrice } from "../data/menu";
import Payment from "./Payment";
import ReceiptModal, { ReceiptData } from "./ReceiptModal";

interface MesasProps {
  currentUser: UserProfile;
  onOpenTableOrder: (table: TableInfo, existingItems?: OrderItem[]) => void;
  onRefresh: () => void;
}

export default function Mesas({
  currentUser,
  onOpenTableOrder,
  onRefresh,
}: MesasProps) {
  const [statusFilter, setStatusFilter] = useState<"todas" | "libres" | "ocupadas">("todas");
  const [activeTableOrders, setActiveTableOrders] = useState<Record<number, TableOrder>>(
    getActiveTableOrders()
  );
  const [detailTable, setDetailTable] = useState<{
    info: TableInfo;
    order: TableOrder;
  } | null>(null);

  const [payingTable, setPayingTable] = useState<{
    info: TableInfo;
    order: TableOrder;
  } | null>(null);

  const [receiptData, setReceiptData] = useState<ReceiptData | null>(null);

  // ═══════ ESTADOS PARA OPERACIONES DE MESA ═══════
  const [moveModal, setMoveModal] = useState<{
    open: boolean;
    fromTableId: number;
    toTableId: number;
  } | null>(null);

  const [deliveryModal, setDeliveryModal] = useState<{
    open: boolean;
    tableId: number;
  } | null>(null);
  const [deliveryCustName, setDeliveryCustName] = useState("");
  const [deliveryCustPhone, setDeliveryCustPhone] = useState("");
  const [deliveryCustAddress, setDeliveryCustAddress] = useState("");
  const [deliveryCustNeighborhood, setDeliveryCustNeighborhood] = useState("El Recuerdo");
  const [deliveryCustNotes, setDeliveryCustNotes] = useState("");
  const [deliveryFee, setDeliveryFee] = useState<number>(5000);
  const [deliveryPayMethod, setDeliveryPayMethod] = useState<PaymentMethod>("efectivo");
  const [customerSearchQuery, setCustomerSearchQuery] = useState("");

  const [mergeModal, setMergeModal] = useState<{
    open: boolean;
    sourceTableId: number;
    targetTableId: number;
  } | null>(null);

  const [showAddProductPicker, setShowAddProductPicker] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const customersList = getCustomers();

  const handleSelectCustomerForDelivery = (cust: Customer) => {
    setDeliveryCustName(cust.name);
    setDeliveryCustPhone(cust.phone);
    setDeliveryCustAddress(cust.address);
    setDeliveryCustNeighborhood(cust.neighborhood || "El Recuerdo");
    if (cust.notes) setDeliveryCustNotes(cust.notes);
    setCustomerSearchQuery("");
  };

  const handleConfirmMoveTable = () => {
    if (!moveModal) return;
    const { fromTableId, toTableId } = moveModal;
    if (fromTableId === toTableId) {
      alert("Seleccione una mesa destino diferente a la mesa actual.");
      return;
    }
    const targetTable = RESTAURANT_TABLES.find((t) => t.id === toTableId);
    if (!targetTable) return;

    const sourceTable = RESTAURANT_TABLES.find((t) => t.id === fromTableId);
    const success = moveTableOrder(fromTableId, toTableId, targetTable.name);
    if (success) {
      setToastMsg(`Comanda trasladada de ${sourceTable?.name || "Mesa"} a ${targetTable.name} con éxito.`);
      setMoveModal(null);
      setDetailTable(null);
      reloadTables();
    }
  };

  const handleConfirmConvertToDelivery = () => {
    if (!deliveryModal) return;
    if (!deliveryCustName.trim() || !deliveryCustPhone.trim() || !deliveryCustAddress.trim()) {
      alert("Por favor ingrese Nombre, Teléfono y Dirección del cliente para el domicilio.");
      return;
    }

    const order = convertTableToDelivery(deliveryModal.tableId, {
      customerName: deliveryCustName,
      customerPhone: deliveryCustPhone,
      customerAddress: deliveryCustAddress,
      neighborhood: deliveryCustNeighborhood,
      notes: deliveryCustNotes,
      deliveryFee: Number(deliveryFee) || 0,
      paymentMethod: deliveryPayMethod,
      takenBy: currentUser.name,
    });

    if (order) {
      const srcTable = RESTAURANT_TABLES.find((t) => t.id === deliveryModal.tableId);
      setToastMsg(`Comanda de ${srcTable?.name || "Mesa"} convertida a Domicilio #${order.deliveryNumber} con éxito.`);
      setDeliveryModal(null);
      setDetailTable(null);
      // Reset form
      setDeliveryCustName("");
      setDeliveryCustPhone("");
      setDeliveryCustAddress("");
      setDeliveryCustNeighborhood("El Recuerdo");
      setDeliveryCustNotes("");
      setDeliveryFee(5000);
      reloadTables();
    }
  };

  const handleConfirmMergeTables = () => {
    if (!mergeModal) return;
    const { sourceTableId, targetTableId } = mergeModal;
    if (sourceTableId === targetTableId) {
      alert("Seleccione dos mesas distintas para unir.");
      return;
    }
    const src = RESTAURANT_TABLES.find((t) => t.id === sourceTableId);
    const dst = RESTAURANT_TABLES.find((t) => t.id === targetTableId);
    const success = mergeTableOrders(sourceTableId, targetTableId);
    if (success) {
      setToastMsg(`Mesas unidas: Comanda de ${src?.name || "Mesa"} sumada a ${dst?.name || "Mesa"}.`);
      setMergeModal(null);
      reloadTables();
    }
  };

  const reloadTables = () => {
    setActiveTableOrders(getActiveTableOrders());
    onRefresh();
  };

  const occupiedCount = Object.keys(activeTableOrders).length;
  const freeCount = RESTAURANT_TABLES.length - occupiedCount;

  const filteredTables = RESTAURANT_TABLES.filter((t) => {
    const isOcc = !!activeTableOrders[t.id] && activeTableOrders[t.id].items.length > 0;
    if (statusFilter === "libres") return !isOcc;
    if (statusFilter === "ocupadas") return isOcc;
    return true;
  });

  const calculateTableTotal = (order?: TableOrder) => {
    if (!order) return 0;
    return order.items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  };

  const totalSalonBalance = Object.values(activeTableOrders).reduce(
    (sum, order) => sum + calculateTableTotal(order),
    0
  );

  const formatElapsed = (isoDate: string) => {
    const diffMs = Date.now() - new Date(isoDate).getTime();
    const mins = Math.floor(diffMs / 60000);
    if (mins < 1) return "Recién abierta";
    if (mins < 60) return `${mins} min`;
    const hours = Math.floor(mins / 60);
    return `${hours}h ${mins % 60}m`;
  };

  // Generar Pre-Cuenta / Tirilla de la mesa
  const handleOpenPreReceipt = (table: TableInfo, order: TableOrder) => {
    const total = calculateTableTotal(order);
    const data: ReceiptData = {
      orderId: `PRE-${table.id}-${Date.now().toString().slice(-4)}`,
      timestamp: new Date().toISOString(),
      tableName: table.name,
      soldBy: order.openedBy || currentUser.name,
      items: order.items,
      subtotal: total,
      total: total,
      paymentMethod: "Pendiente de Pago",
      type: "pre-cuenta",
    };
    setReceiptData(data);
  };

  const handleCancelTableOrder = (tableId: number) => {
    if (currentUser.role !== "admin") {
      alert("Permiso denegado: Solo el administrador (oxenadmin) puede cancelar y anular comandas.");
      return;
    }
    if (window.confirm("¿Seguro que deseas cancelar y liberar esta mesa?")) {
      clearTableOrder(tableId);
      setDetailTable(null);
      reloadTables();
    }
  };

  const isMesero = currentUser.role === "mesero";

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
      {/* ═══════ HEADER MODERNO DE SALÓN PRINCIPAL ═══════ */}
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 2,
          mb: 3.5,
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
              <TableRestaurantIcon sx={{ fontSize: 22 }} />
            </Box>
            <Typography variant="h4" fontWeight={900} color="white" sx={{ fontSize: "1.7rem" }}>
              Salón Principal
            </Typography>
          </Box>
          <Typography variant="caption" sx={{ color: "#777788", mt: 0.5, display: "block" }}>
            8 Mesas activas • Control de comandas, pre-cuenta y cobro directo en tiempo real
          </Typography>
        </Box>

        {/* Filtros de Estado (Pills) */}
        <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", alignItems: "center" }}>
          {totalSalonBalance > 0 && (
            <Chip
              label={`En Salón: ${formatPrice(totalSalonBalance)}`}
              sx={{
                bgcolor: "rgba(240,180,41,0.15)",
                color: "#f0b429",
                border: "1px solid rgba(240,180,41,0.35)",
                fontWeight: 900,
                borderRadius: "20px",
                px: 1,
              }}
            />
          )}
          <Chip
            label={`Todas (${RESTAURANT_TABLES.length})`}
            onClick={() => setStatusFilter("todas")}
            sx={{
              bgcolor: statusFilter === "todas" ? "rgba(240,180,41,0.15)" : "#16161c",
              color: statusFilter === "todas" ? "#f0b429" : "#888899",
              border: statusFilter === "todas" ? "1px solid #f0b429" : "1px solid rgba(255,255,255,0.06)",
              fontWeight: 800,
              cursor: "pointer",
              borderRadius: "20px",
              px: 1,
              "&:hover": { color: "white", bgcolor: "#202028" },
            }}
          />
          <Chip
            label={`${freeCount} Libres`}
            onClick={() => setStatusFilter("libres")}
            sx={{
              bgcolor: statusFilter === "libres" ? "rgba(105,240,174,0.15)" : "#16161c",
              color: statusFilter === "libres" ? "#69f0ae" : "#888899",
              border: statusFilter === "libres" ? "1px solid #69f0ae" : "1px solid rgba(255,255,255,0.06)",
              fontWeight: 800,
              cursor: "pointer",
              borderRadius: "20px",
              px: 1,
              "&:hover": { color: "#69f0ae", bgcolor: "#202028" },
            }}
          />
          <Chip
            label={`${occupiedCount} Ocupadas`}
            onClick={() => setStatusFilter("ocupadas")}
            sx={{
              bgcolor: statusFilter === "ocupadas" ? "rgba(255,82,82,0.15)" : "#16161c",
              color: statusFilter === "ocupadas" ? "#ff5252" : "#888899",
              border: statusFilter === "ocupadas" ? "1px solid #ff5252" : "1px solid rgba(255,255,255,0.06)",
              fontWeight: 800,
              cursor: "pointer",
              borderRadius: "20px",
              px: 1,
              "&:hover": { color: "#ff5252", bgcolor: "#202028" },
            }}
          />
        </Box>
      </Box>

      {/* ═══════ GRID DE TARJETAS DE MESA ═══════ */}
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "1fr",
            sm: "repeat(2, 1fr)",
            md: "repeat(3, 1fr)",
            xl: "repeat(4, 1fr)",
          },
          gap: 2.5,
          pb: 4,
        }}
      >
        {filteredTables.map((table) => {
          const order = activeTableOrders[table.id];
          const isOccupied = !!order && order.items.length > 0;
          const tableTotal = calculateTableTotal(order);
          const totalItems = order
            ? order.items.reduce((s, i) => s + i.quantity, 0)
            : 0;

          return (
            <Box
              key={table.id}
              sx={{
                bgcolor: isOccupied ? "#181820" : "#141419",
                border: isOccupied
                  ? "1px solid rgba(240, 180, 41, 0.4)"
                  : "1px solid rgba(255,255,255,0.06)",
                borderRadius: "18px",
                p: 2.5,
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                minHeight: 220,
                transition: "all 0.18s ease",
                boxShadow: isOccupied
                  ? "0 4px 20px rgba(0,0,0,0.5)"
                  : "0 2px 10px rgba(0,0,0,0.3)",
                "&:hover": {
                  transform: "translateY(-3px)",
                  borderColor: isOccupied ? "#f0b429" : "rgba(255,255,255,0.15)",
                  boxShadow: "0 8px 25px rgba(0,0,0,0.6)",
                },
              }}
            >
              {/* Parte Superior: Cabecera Mesa */}
              <Box>
                <Box
                  sx={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    mb: 1.5,
                  }}
                >
                  <Box sx={{ display: "flex", alignItems: "center", gap: 1.2 }}>
                    <Box
                      sx={{
                        width: 42,
                        height: 42,
                        borderRadius: "14px",
                        bgcolor: isOccupied ? "rgba(240, 180, 41, 0.15)" : "#1e1e26",
                        color: isOccupied ? "#f0b429" : "#666677",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <TableRestaurantIcon sx={{ fontSize: 24 }} />
                    </Box>
                    <Box>
                      <Typography variant="h6" fontWeight={800} color="white" sx={{ fontSize: "1.05rem" }}>
                        {table.name}
                      </Typography>
                      <Typography variant="caption" sx={{ color: "#777788" }}>
                        Capacidad: {table.capacity} comensales
                      </Typography>
                    </Box>
                  </Box>

                  {/* Estado Badge */}
                  <Chip
                    label={isOccupied ? "Ocupada" : "Libre"}
                    size="small"
                    sx={{
                      fontWeight: 800,
                      fontSize: "0.72rem",
                      borderRadius: "12px",
                      bgcolor: isOccupied ? "rgba(255,82,82,0.15)" : "rgba(105,240,174,0.12)",
                      color: isOccupied ? "#ff5252" : "#69f0ae",
                      border: isOccupied
                        ? "1px solid rgba(255,82,82,0.3)"
                        : "1px solid rgba(105,240,174,0.3)",
                    }}
                  />
                </Box>

                {/* Si la mesa está ocupada: detalles de la orden */}
                {isOccupied ? (
                  <Box
                    sx={{
                      my: 1,
                      p: 1.4,
                      borderRadius: "14px",
                      bgcolor: "#111116",
                      border: "1px solid rgba(255,255,255,0.04)",
                    }}
                  >
                    <Box sx={{ display: "flex", justifyContent: "space-between", mb: 0.8 }}>
                      <Typography variant="caption" sx={{ color: "#888899" }}>
                        {totalItems} producto{totalItems !== 1 ? "s" : ""}
                      </Typography>
                      <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                        <AccessTimeIcon sx={{ fontSize: 13, color: "#f0b429" }} />
                        <Typography variant="caption" sx={{ color: "#f0b429", fontWeight: 700 }}>
                          {formatElapsed(order.openedAt)}
                        </Typography>
                      </Box>
                    </Box>

                    {/* Mini resumen de platos */}
                    <Typography
                      variant="caption"
                      sx={{
                        color: "#aaaabb",
                        display: "block",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                        fontSize: "0.74rem",
                        mb: 0.8,
                      }}
                    >
                      {order.items.map((i) => `${i.quantity}x ${i.name}`).join(" • ")}
                    </Typography>

                    {/* Total acumulado */}
                    <Typography
                      variant="h5"
                      fontWeight={900}
                      sx={{ color: "#ffffff", fontSize: "1.25rem", letterSpacing: 0.3 }}
                    >
                      {formatPrice(tableTotal)}
                    </Typography>
                  </Box>
                ) : (
                  <Box
                    sx={{
                      my: 2,
                      py: 2.5,
                      textAlign: "center",
                      borderRadius: "14px",
                      bgcolor: "rgba(255,255,255,0.02)",
                      border: "1px dashed rgba(255,255,255,0.06)",
                    }}
                  >
                    <Typography variant="body2" sx={{ color: "#666677", fontWeight: 600 }}>
                      Mesa Disponible
                    </Typography>
                    <Typography variant="caption" sx={{ color: "#444455" }}>
                      Toca "Tomar Pedido" para abrirla
                    </Typography>
                  </Box>
                )}
              </Box>

              {/* Botones de Acción */}
              <Box sx={{ mt: 1.5 }}>
                {isOccupied ? (
                  <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
                    {/* Fila 1: Cobrar (Oro) y Factura / Pre-Cuenta */}
                    <Box sx={{ display: "flex", gap: 1 }}>
                      <Button
                        fullWidth
                        size="small"
                        variant="contained"
                        onClick={() => setPayingTable({ info: table, order })}
                        startIcon={<PaymentsIcon sx={{ fontSize: 16 }} />}
                        sx={{
                          bgcolor: "#f0b429",
                          color: "#000",
                          borderRadius: "12px",
                          textTransform: "none",
                          fontSize: "0.82rem",
                          fontWeight: 900,
                          py: 0.9,
                          boxShadow: "0 2px 10px rgba(240, 180, 41, 0.25)",
                          "&:hover": { bgcolor: "#e5a93c" },
                        }}
                      >
                        Cobrar
                      </Button>

                      <Button
                        fullWidth
                        size="small"
                        variant="outlined"
                        onClick={() => handleOpenPreReceipt(table, order)}
                        startIcon={<ReceiptLongIcon sx={{ fontSize: 16 }} />}
                        sx={{
                          color: "#f0b429",
                          borderColor: "rgba(240, 180, 41, 0.4)",
                          borderRadius: "12px",
                          textTransform: "none",
                          fontSize: "0.8rem",
                          fontWeight: 800,
                          py: 0.9,
                          "&:hover": { bgcolor: "rgba(240, 180, 41, 0.1)", borderColor: "#f0b429" },
                        }}
                      >
                        Factura
                      </Button>
                    </Box>

                    {/* Fila 2: + Agregar Producto y Detalle */}
                    <Box sx={{ display: "flex", gap: 1 }}>
                      <Button
                        fullWidth
                        size="small"
                        variant="outlined"
                        onClick={() => onOpenTableOrder(table, order.items)}
                        startIcon={<AddShoppingCartIcon sx={{ fontSize: 15 }} />}
                        sx={{
                          color: "white",
                          borderColor: "rgba(255, 255, 255, 0.15)",
                          borderRadius: "12px",
                          textTransform: "none",
                          fontSize: "0.78rem",
                          fontWeight: 700,
                          py: 0.7,
                          "&:hover": { borderColor: "#f0b429", bgcolor: "rgba(240, 180, 41, 0.08)", color: "#f0b429" },
                        }}
                      >
                        + Agregar Producto
                      </Button>

                      <IconButton
                        size="small"
                        onClick={() => setDetailTable({ info: table, order })}
                        title="Ver detalle comanda"
                        sx={{
                          color: "#888899",
                          bgcolor: "#1a1a22",
                          borderRadius: "12px",
                          border: "1px solid rgba(255, 255, 255, 0.06)",
                          px: 1.2,
                          "&:hover": { color: "white", bgcolor: "#22222e" },
                        }}
                      >
                        <VisibilityIcon sx={{ fontSize: 18 }} />
                      </IconButton>
                    </Box>

                    {/* Fila 3: Cambiar Mesa y A Domicilio */}
                    <Box sx={{ display: "flex", gap: 1 }}>
                      <Button
                        fullWidth
                        size="small"
                        variant="outlined"
                        onClick={() => {
                          const firstFree = RESTAURANT_TABLES.find(
                            (t) => !activeTableOrders[t.id] && t.id !== table.id
                          );
                          setMoveModal({
                            open: true,
                            fromTableId: table.id,
                            toTableId: firstFree ? firstFree.id : (table.id === 1 ? 2 : 1),
                          });
                        }}
                        startIcon={<SwapHorizIcon sx={{ fontSize: 15 }} />}
                        sx={{
                          color: "#aaa",
                          borderColor: "rgba(255, 255, 255, 0.08)",
                          borderRadius: "10px",
                          textTransform: "none",
                          fontSize: "0.72rem",
                          fontWeight: 600,
                          py: 0.5,
                          "&:hover": { borderColor: "#fff", color: "#fff", bgcolor: "rgba(255,255,255,0.04)" },
                        }}
                      >
                        Cambiar Mesa
                      </Button>

                      <Button
                        fullWidth
                        size="small"
                        variant="outlined"
                        onClick={() => setDeliveryModal({ open: true, tableId: table.id })}
                        startIcon={<DeliveryDiningIcon sx={{ fontSize: 15 }} />}
                        sx={{
                          color: "#64b5f6",
                          borderColor: "rgba(100, 181, 246, 0.3)",
                          borderRadius: "10px",
                          textTransform: "none",
                          fontSize: "0.72rem",
                          fontWeight: 600,
                          py: 0.5,
                          "&:hover": { borderColor: "#64b5f6", bgcolor: "rgba(100, 181, 246, 0.08)" },
                        }}
                      >
                        A Domicilio
                      </Button>
                    </Box>
                  </Box>
                ) : (
                  <Button
                    fullWidth
                    variant="contained"
                    onClick={() => onOpenTableOrder(table)}
                    startIcon={<AddShoppingCartIcon sx={{ fontSize: 16 }} />}
                    sx={{
                      bgcolor: "#1c1c24",
                      color: "#ffffff",
                      border: "1px solid rgba(255,255,255,0.08)",
                      textTransform: "none",
                      fontWeight: 800,
                      py: 1,
                      borderRadius: "12px",
                      fontSize: "0.82rem",
                      "&:hover": { bgcolor: "#f0b429", color: "#000" },
                    }}
                  >
                    Tomar Pedido
                  </Button>
                )}
              </Box>
            </Box>
          );
        })}
      </Box>

      {/* ═══════ BARRA INFERIOR DE ACCIONES RÁPIDAS DE MESA ═══════ */}
      <Box
        sx={{
          position: "sticky",
          bottom: { xs: 68, md: 12 },
          left: 0,
          right: 0,
          bgcolor: "#14141c",
          border: "1px solid rgba(255, 255, 255, 0.1)",
          borderRadius: "16px",
          p: 1.8,
          mt: 2,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 1.5,
          boxShadow: "0 8px 32px rgba(0,0,0,0.6)",
          zIndex: 10,
        }}
      >
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.2 }}>
          <Box
            sx={{
              width: 32,
              height: 32,
              borderRadius: "10px",
              bgcolor: "rgba(240, 180, 41, 0.15)",
              color: "#f0b429",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <TableRestaurantIcon sx={{ fontSize: 18 }} />
          </Box>
          <Box>
            <Typography variant="body2" fontWeight={800} color="white">
              Operaciones de Mesa
            </Typography>
            <Typography variant="caption" sx={{ color: "#777788" }}>
              {occupiedCount} comanda{occupiedCount !== 1 ? "s" : ""} activa{occupiedCount !== 1 ? "s" : ""} en salón
            </Typography>
          </Box>
        </Box>

        <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", alignItems: "center" }}>
          {/* 1. AGREGAR PRODUCTO */}
          <Button
            size="small"
            variant="contained"
            onClick={() => setShowAddProductPicker(true)}
            startIcon={<AddShoppingCartIcon sx={{ fontSize: 16 }} />}
            sx={{
              bgcolor: "#f0b429",
              color: "#000",
              fontWeight: 800,
              fontSize: "0.82rem",
              borderRadius: "10px",
              textTransform: "none",
              px: 2,
              py: 0.8,
              "&:hover": { bgcolor: "#e5a93c" },
            }}
          >
            + Agregar Producto
          </Button>

          {/* 2. CAMBIAR MESA */}
          <Button
            size="small"
            variant="outlined"
            onClick={() => {
              const firstOcc = RESTAURANT_TABLES.find((t) => !!activeTableOrders[t.id]);
              const firstFree = RESTAURANT_TABLES.find((t) => !activeTableOrders[t.id]);
              setMoveModal({
                open: true,
                fromTableId: firstOcc ? firstOcc.id : RESTAURANT_TABLES[0].id,
                toTableId: firstFree ? firstFree.id : RESTAURANT_TABLES[1].id,
              });
            }}
            disabled={occupiedCount === 0}
            startIcon={<SwapHorizIcon sx={{ fontSize: 17 }} />}
            sx={{
              color: "white",
              borderColor: "rgba(255,255,255,0.18)",
              fontWeight: 700,
              fontSize: "0.82rem",
              borderRadius: "10px",
              textTransform: "none",
              px: 1.8,
              py: 0.8,
              "&:hover": { borderColor: "#f0b429", bgcolor: "rgba(240, 180, 41, 0.08)", color: "#f0b429" },
            }}
          >
            Cambiar Mesa
          </Button>

          {/* 3. CONVERTIR EN DOMICILIO */}
          <Button
            size="small"
            variant="outlined"
            onClick={() => {
              const firstOcc = RESTAURANT_TABLES.find((t) => !!activeTableOrders[t.id]);
              if (firstOcc) {
                setDeliveryModal({ open: true, tableId: firstOcc.id });
              }
            }}
            disabled={occupiedCount === 0}
            startIcon={<DeliveryDiningIcon sx={{ fontSize: 18 }} />}
            sx={{
              color: "#64b5f6",
              borderColor: "rgba(100, 181, 246, 0.4)",
              fontWeight: 700,
              fontSize: "0.82rem",
              borderRadius: "10px",
              textTransform: "none",
              px: 1.8,
              py: 0.8,
              "&:hover": { borderColor: "#64b5f6", bgcolor: "rgba(100, 181, 246, 0.1)" },
            }}
          >
            Convertir en Domicilio
          </Button>

          {/* 4. UNIR MESAS */}
          <Button
            size="small"
            variant="outlined"
            onClick={() => {
              const occTables = RESTAURANT_TABLES.filter((t) => !!activeTableOrders[t.id]);
              if (occTables.length >= 2) {
                setMergeModal({
                  open: true,
                  sourceTableId: occTables[0].id,
                  targetTableId: occTables[1].id,
                });
              }
            }}
            disabled={occupiedCount < 2}
            startIcon={<CallMergeIcon sx={{ fontSize: 17 }} />}
            sx={{
              color: "#888899",
              borderColor: "rgba(255,255,255,0.1)",
              fontWeight: 700,
              fontSize: "0.82rem",
              borderRadius: "10px",
              textTransform: "none",
              px: 1.6,
              py: 0.8,
              "&:hover": { color: "white", borderColor: "rgba(255,255,255,0.3)" },
            }}
          >
            Unir Mesas
          </Button>
        </Box>
      </Box>

      {/* ═══════ DIALOG DETALLE COMANDA ═══════ */}
      {detailTable && (
        <Dialog
          open
          onClose={() => setDetailTable(null)}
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
            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              <TableRestaurantIcon sx={{ color: "#f0b429" }} />
              <Typography variant="h6" fontWeight={800} color="white">
                {detailTable.info.name}
              </Typography>
            </Box>
            <Chip
              label="Comanda Abierta"
              size="small"
              sx={{ bgcolor: "rgba(240,180,41,0.15)", color: "#f0b429", fontWeight: 800 }}
            />
          </DialogTitle>

          <DialogContent sx={{ pt: 2.5, bgcolor: "#141419" }}>
            <Box sx={{ display: "flex", justifyContent: "space-between", mb: 2 }}>
              <Typography variant="caption" sx={{ color: "#888899" }}>
                Abierta: {new Date(detailTable.order.openedAt).toLocaleTimeString("es-CO")}
              </Typography>
              <Typography variant="caption" sx={{ color: "#888899" }}>
                Por: {detailTable.order.openedBy || "Cajero"}
              </Typography>
            </Box>

            <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
              {detailTable.order.items.map((item) => (
                <Box
                  key={item.productId}
                  sx={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    py: 0.6,
                    borderBottom: "1px solid rgba(255,255,255,0.04)",
                  }}
                >
                  <Typography variant="body2" color="white" fontWeight={600}>
                    <strong style={{ color: "#f0b429", marginRight: 8 }}>
                      {item.quantity}x
                    </strong>
                    {item.name}
                  </Typography>
                  <Typography variant="body2" fontWeight={800} sx={{ color: "white" }}>
                    {formatPrice(item.price * item.quantity)}
                  </Typography>
                </Box>
              ))}
            </Box>

            <Divider sx={{ my: 2, borderColor: "rgba(255,255,255,0.08)" }} />

            <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <Typography variant="h6" fontWeight={800} color="white">
                Total Acumulado:
              </Typography>
              <Typography variant="h5" fontWeight={900} sx={{ color: "#f0b429" }}>
                {formatPrice(calculateTableTotal(detailTable.order))}
              </Typography>
            </Box>
          </DialogContent>

          <DialogActions
            sx={{
              p: 2,
              bgcolor: "#1a1a24",
              borderTop: "1px solid rgba(255,255,255,0.08)",
              display: "flex",
              flexDirection: "column",
              gap: 1.5,
            }}
          >
            {/* Fila 1: Operaciones Rápidas (Agregar Producto, Cambiar Mesa, Domicilio) */}
            <Box sx={{ display: "flex", justifyContent: "space-between", width: "100%", gap: 1, flexWrap: "wrap" }}>
              <Button
                variant="outlined"
                size="small"
                onClick={() => {
                  const info = detailTable.info;
                  const ord = detailTable.order;
                  setDetailTable(null);
                  onOpenTableOrder(info, ord.items);
                }}
                startIcon={<AddShoppingCartIcon sx={{ fontSize: 16 }} />}
                sx={{
                  color: "#f0b429",
                  borderColor: "rgba(240, 180, 41, 0.4)",
                  borderRadius: "10px",
                  textTransform: "none",
                  fontWeight: 700,
                  fontSize: "0.78rem",
                  "&:hover": { bgcolor: "rgba(240, 180, 41, 0.1)", borderColor: "#f0b429" },
                }}
              >
                + Agregar Producto
              </Button>

              <Button
                variant="outlined"
                size="small"
                onClick={() => {
                  const currentId = detailTable.info.id;
                  const firstFree = RESTAURANT_TABLES.find(
                    (t) => !activeTableOrders[t.id] && t.id !== currentId
                  );
                  setMoveModal({
                    open: true,
                    fromTableId: currentId,
                    toTableId: firstFree ? firstFree.id : (currentId === 1 ? 2 : 1),
                  });
                }}
                startIcon={<SwapHorizIcon sx={{ fontSize: 16 }} />}
                sx={{
                  color: "white",
                  borderColor: "rgba(255,255,255,0.18)",
                  borderRadius: "10px",
                  textTransform: "none",
                  fontWeight: 700,
                  fontSize: "0.78rem",
                  "&:hover": { borderColor: "#f0b429", bgcolor: "rgba(240, 180, 41, 0.08)" },
                }}
              >
                Cambiar Mesa
              </Button>

              <Button
                variant="outlined"
                size="small"
                onClick={() => {
                  setDeliveryModal({ open: true, tableId: detailTable.info.id });
                }}
                startIcon={<DeliveryDiningIcon sx={{ fontSize: 16 }} />}
                sx={{
                  color: "#64b5f6",
                  borderColor: "rgba(100, 181, 246, 0.35)",
                  borderRadius: "10px",
                  textTransform: "none",
                  fontWeight: 700,
                  fontSize: "0.78rem",
                  "&:hover": { bgcolor: "rgba(100, 181, 246, 0.1)" },
                }}
              >
                Convertir en Domicilio
              </Button>
            </Box>

            {/* Fila 2: Cancelar, Pre-Cuenta, Cobrar, Cerrar */}
            <Box sx={{ display: "flex", justifyContent: "space-between", width: "100%", gap: 1, alignItems: "center", flexWrap: "wrap" }}>
              <Button
                size="small"
                onClick={() => handleCancelTableOrder(detailTable.info.id)}
                startIcon={<DeleteOutlineIcon />}
                sx={{ color: "#ff5252", textTransform: "none", fontWeight: 700, fontSize: "0.75rem" }}
              >
                Cancelar Comanda
              </Button>

              <Box sx={{ display: "flex", gap: 1 }}>
                <Button
                  variant="outlined"
                  size="small"
                  onClick={() => handleOpenPreReceipt(detailTable.info, detailTable.order)}
                  startIcon={<ReceiptLongIcon />}
                  sx={{
                    color: "#f0b429",
                    borderColor: "rgba(240,180,41,0.3)",
                    borderRadius: "10px",
                    textTransform: "none",
                    fontWeight: 700,
                    fontSize: "0.78rem",
                  }}
                >
                  Pre-Cuenta
                </Button>

                <Button
                  variant="contained"
                  size="small"
                  onClick={() => {
                    const currentInfo = detailTable.info;
                    const currentOrder = detailTable.order;
                    setDetailTable(null);
                    setPayingTable({ info: currentInfo, order: currentOrder });
                  }}
                  startIcon={<PaymentsIcon />}
                  sx={{
                    bgcolor: "#f0b429",
                    color: "#000",
                    borderRadius: "10px",
                    fontWeight: 900,
                    textTransform: "none",
                    fontSize: "0.8rem",
                    "&:hover": { bgcolor: "#e5a93c" },
                  }}
                >
                  Cobrar Mesa
                </Button>

                <Button
                  variant="contained"
                  size="small"
                  onClick={() => setDetailTable(null)}
                  sx={{ bgcolor: "#22222e", color: "white", borderRadius: "10px", textTransform: "none", fontSize: "0.78rem" }}
                >
                  Cerrar
                </Button>
              </Box>
            </Box>
          </DialogActions>
        </Dialog>
      )}

      {/* ═══════ MODAL CAMBIAR / MOVER MESA ═══════ */}
      {moveModal && (
        <Dialog
          open={moveModal.open}
          onClose={() => setMoveModal(null)}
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
          <DialogTitle sx={{ bgcolor: "#1a1a24", fontWeight: 800, color: "white", display: "flex", alignItems: "center", gap: 1 }}>
            <SwapHorizIcon sx={{ color: "#f0b429" }} />
            Cambiar Mesa de Salón
          </DialogTitle>
          <DialogContent sx={{ pt: 2.5, bgcolor: "#141419" }}>
            <Typography variant="body2" sx={{ color: "#888899", mb: 2 }}>
              Traslade la comanda activa a otra mesa del salón. Si la mesa destino tiene comanda, los productos se unirán.
            </Typography>

            {/* Mesa Origen */}
            <FormControl fullWidth size="small" sx={{ mb: 2 }}>
              <InputLabel sx={{ color: "#888899" }}>Mesa Origen (Comanda Activa)</InputLabel>
              <Select
                value={moveModal.fromTableId}
                label="Mesa Origen (Comanda Activa)"
                onChange={(e) => setMoveModal({ ...moveModal, fromTableId: Number(e.target.value) })}
                sx={{
                  bgcolor: "#1a1a24",
                  color: "white",
                  borderRadius: "10px",
                  "& .MuiSvgIcon-root": { color: "#888" },
                }}
              >
                {RESTAURANT_TABLES.filter((t) => !!activeTableOrders[t.id]).map((t) => (
                  <MenuItem key={t.id} value={t.id}>
                    {t.name} • {activeTableOrders[t.id].items.length} productos ({formatPrice(calculateTableTotal(activeTableOrders[t.id]))})
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            {/* Mesa Destino */}
            <FormControl fullWidth size="small" sx={{ mb: 1 }}>
              <InputLabel sx={{ color: "#888899" }}>Mesa Destino</InputLabel>
              <Select
                value={moveModal.toTableId}
                label="Mesa Destino"
                onChange={(e) => setMoveModal({ ...moveModal, toTableId: Number(e.target.value) })}
                sx={{
                  bgcolor: "#1a1a24",
                  color: "white",
                  borderRadius: "10px",
                  "& .MuiSvgIcon-root": { color: "#888" },
                }}
              >
                {RESTAURANT_TABLES.filter((t) => t.id !== moveModal.fromTableId).map((t) => {
                  const isOcc = !!activeTableOrders[t.id];
                  return (
                    <MenuItem key={t.id} value={t.id}>
                      {t.name} {isOcc ? "• (Ocupada - Se unirán)" : "• (Libre)"}
                    </MenuItem>
                  );
                })}
              </Select>
            </FormControl>
          </DialogContent>
          <DialogActions sx={{ p: 2, bgcolor: "#1a1a24" }}>
            <Button onClick={() => setMoveModal(null)} sx={{ color: "#888", textTransform: "none" }}>
              Cancelar
            </Button>
            <Button
              variant="contained"
              onClick={handleConfirmMoveTable}
              startIcon={<SwapHorizIcon />}
              sx={{
                bgcolor: "#f0b429",
                color: "#000",
                fontWeight: 900,
                borderRadius: "10px",
                textTransform: "none",
                "&:hover": { bgcolor: "#e5a93c" },
              }}
            >
              Confirmar Cambio
            </Button>
          </DialogActions>
        </Dialog>
      )}

      {/* ═══════ MODAL CONVERTIR COMANDA EN DOMICILIO ═══════ */}
      {deliveryModal && (
        <Dialog
          open={deliveryModal.open}
          onClose={() => setDeliveryModal(null)}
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
          <DialogTitle sx={{ bgcolor: "#1a1a24", fontWeight: 800, color: "white", display: "flex", alignItems: "center", gap: 1 }}>
            <DeliveryDiningIcon sx={{ color: "#64b5f6" }} />
            Convertir Mesa en Pedido a Domicilio
          </DialogTitle>
          <DialogContent sx={{ pt: 2.5, bgcolor: "#141419" }}>
            {/* Resumen de la mesa actual */}
            {activeTableOrders[deliveryModal.tableId] && (
              <Box sx={{ p: 1.5, bgcolor: "#1a1a24", borderRadius: "12px", mb: 2.5, border: "1px solid rgba(255,255,255,0.06)" }}>
                <Box sx={{ display: "flex", justifyContent: "space-between", mb: 0.5 }}>
                  <Typography variant="subtitle2" fontWeight={800} color="#f0b429">
                    {RESTAURANT_TABLES.find((t) => t.id === deliveryModal.tableId)?.name || "Mesa"}
                  </Typography>
                  <Typography variant="subtitle2" fontWeight={900} color="white">
                    Subtotal: {formatPrice(calculateTableTotal(activeTableOrders[deliveryModal.tableId]))}
                  </Typography>
                </Box>
                <Typography variant="caption" sx={{ color: "#aaa" }}>
                  {activeTableOrders[deliveryModal.tableId].items.map((i) => `${i.quantity}x ${i.name}`).join(" • ")}
                </Typography>
              </Box>
            )}

            {/* Búsqueda rápida de clientes registrados en Popayán */}
            <Box sx={{ mb: 2 }}>
              <Typography variant="caption" sx={{ color: "#888899", fontWeight: 700, display: "block", mb: 0.8 }}>
                SELECCIONAR CLIENTE FRECUENTE EN POPAYÁN (OPCIONAL):
              </Typography>
              <Box sx={{ display: "flex", gap: 1, overflowX: "auto", pb: 0.8 }}>
                {customersList.slice(0, 5).map((cust) => (
                  <Chip
                    key={cust.id}
                    label={`${cust.name} (${cust.neighborhood || "Popayán"})`}
                    onClick={() => handleSelectCustomerForDelivery(cust)}
                    size="small"
                    sx={{
                      bgcolor: "#1a1a24",
                      color: "#64b5f6",
                      border: "1px solid rgba(100, 181, 246, 0.3)",
                      cursor: "pointer",
                      fontSize: "0.72rem",
                      fontWeight: 700,
                      "&:hover": { bgcolor: "rgba(100, 181, 246, 0.15)" },
                    }}
                  />
                ))}
              </Box>
            </Box>

            {/* Formulario de Datos del Cliente */}
            <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
              <TextField
                fullWidth
                size="small"
                label="Nombre del Cliente *"
                value={deliveryCustName}
                onChange={(e) => setDeliveryCustName(e.target.value)}
                placeholder="Ej. Juan Pérez"
                InputProps={{
                  startAdornment: <PersonIcon sx={{ color: "#888", fontSize: 18, mr: 1 }} />,
                }}
                sx={{
                  bgcolor: "#1a1a24",
                  borderRadius: "10px",
                  input: { color: "white" },
                  label: { color: "#888899" },
                }}
              />

              <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1.5 }}>
                <TextField
                  fullWidth
                  size="small"
                  label="Teléfono / WhatsApp *"
                  value={deliveryCustPhone}
                  onChange={(e) => setDeliveryCustPhone(e.target.value)}
                  placeholder="310 123 4567"
                  InputProps={{
                    startAdornment: <PhoneIcon sx={{ color: "#888", fontSize: 18, mr: 1 }} />,
                  }}
                  sx={{
                    bgcolor: "#1a1a24",
                    borderRadius: "10px",
                    input: { color: "white" },
                    label: { color: "#888899" },
                  }}
                />

                <TextField
                  fullWidth
                  size="small"
                  label="Barrio en Popayán"
                  value={deliveryCustNeighborhood}
                  onChange={(e) => setDeliveryCustNeighborhood(e.target.value)}
                  placeholder="El Recuerdo, Sauces, Centro..."
                  sx={{
                    bgcolor: "#1a1a24",
                    borderRadius: "10px",
                    input: { color: "white" },
                    label: { color: "#888899" },
                  }}
                />
              </Box>

              <TextField
                fullWidth
                size="small"
                label="Dirección de Entrega *"
                value={deliveryCustAddress}
                onChange={(e) => setDeliveryCustAddress(e.target.value)}
                placeholder="Cra. 9 # 12-45 Casa blanca"
                InputProps={{
                  startAdornment: <LocationOnIcon sx={{ color: "#ff5252", fontSize: 18, mr: 1 }} />,
                }}
                sx={{
                  bgcolor: "#1a1a24",
                  borderRadius: "10px",
                  input: { color: "white" },
                  label: { color: "#888899" },
                }}
              />

              <TextField
                fullWidth
                size="small"
                label="Notas / Indicaciones del Domicilio"
                value={deliveryCustNotes}
                onChange={(e) => setDeliveryCustNotes(e.target.value)}
                placeholder="Sin cebolla, llevar cambio de 50mil, tocar timbre..."
                sx={{
                  bgcolor: "#1a1a24",
                  borderRadius: "10px",
                  input: { color: "white" },
                  label: { color: "#888899" },
                }}
              />

              <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1.5, mt: 0.5 }}>
                <TextField
                  fullWidth
                  size="small"
                  type="number"
                  label="Costo de Domicilio ($)"
                  value={deliveryFee}
                  onChange={(e) => setDeliveryFee(Number(e.target.value))}
                  sx={{
                    bgcolor: "#1a1a24",
                    borderRadius: "10px",
                    input: { color: "white" },
                    label: { color: "#888899" },
                  }}
                />

                <FormControl fullWidth size="small">
                  <InputLabel sx={{ color: "#888899" }}>Forma de Pago</InputLabel>
                  <Select
                    value={deliveryPayMethod}
                    label="Forma de Pago"
                    onChange={(e) => setDeliveryPayMethod(e.target.value as PaymentMethod)}
                    sx={{
                      bgcolor: "#1a1a24",
                      color: "white",
                      borderRadius: "10px",
                      "& .MuiSvgIcon-root": { color: "#888" },
                    }}
                  >
                    <MenuItem value="efectivo">Efectivo</MenuItem>
                    <MenuItem value="nequi">Nequi</MenuItem>
                    <MenuItem value="bancolombia">Bancolombia</MenuItem>
                    <MenuItem value="daviplata">Daviplata</MenuItem>
                    <MenuItem value="datafono">Datáfono</MenuItem>
                  </Select>
                </FormControl>
              </Box>

              {/* Total final del domicilio */}
              {activeTableOrders[deliveryModal.tableId] && (
                <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", pt: 1, borderTop: "1px dashed rgba(255,255,255,0.08)" }}>
                  <Typography variant="body2" color="#aaa">
                    Total a Cobrar al Cliente:
                  </Typography>
                  <Typography variant="h6" fontWeight={900} color="#69f0ae">
                    {formatPrice(calculateTableTotal(activeTableOrders[deliveryModal.tableId]) + (Number(deliveryFee) || 0))}
                  </Typography>
                </Box>
              )}
            </Box>
          </DialogContent>
          <DialogActions sx={{ p: 2, bgcolor: "#1a1a24" }}>
            <Button onClick={() => setDeliveryModal(null)} sx={{ color: "#888", textTransform: "none" }}>
              Cancelar
            </Button>
            <Button
              variant="contained"
              onClick={handleConfirmConvertToDelivery}
              startIcon={<DeliveryDiningIcon />}
              sx={{
                bgcolor: "#64b5f6",
                color: "#000",
                fontWeight: 900,
                borderRadius: "10px",
                textTransform: "none",
                px: 2,
                "&:hover": { bgcolor: "#42a5f5" },
              }}
            >
              Confirmar y Pasar a Domicilio
            </Button>
          </DialogActions>
        </Dialog>
      )}

      {/* ═══════ MODAL UNIR MESAS ═══════ */}
      {mergeModal && (
        <Dialog
          open={mergeModal.open}
          onClose={() => setMergeModal(null)}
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
          <DialogTitle sx={{ bgcolor: "#1a1a24", fontWeight: 800, color: "white", display: "flex", alignItems: "center", gap: 1 }}>
            <CallMergeIcon sx={{ color: "#f0b429" }} />
            Unir Comandas de Mesas
          </DialogTitle>
          <DialogContent sx={{ pt: 2.5, bgcolor: "#141419" }}>
            <Typography variant="body2" sx={{ color: "#888899", mb: 2 }}>
              Combine los consumos de dos mesas en una sola cuenta. La mesa a unir quedará liberada.
            </Typography>

            <FormControl fullWidth size="small" sx={{ mb: 2 }}>
              <InputLabel sx={{ color: "#888899" }}>Mesa a Unir (Se Liberará)</InputLabel>
              <Select
                value={mergeModal.sourceTableId}
                label="Mesa a Unir (Se Liberará)"
                onChange={(e) => setMergeModal({ ...mergeModal, sourceTableId: Number(e.target.value) })}
                sx={{
                  bgcolor: "#1a1a24",
                  color: "white",
                  borderRadius: "10px",
                  "& .MuiSvgIcon-root": { color: "#888" },
                }}
              >
                {RESTAURANT_TABLES.filter((t) => !!activeTableOrders[t.id]).map((t) => (
                  <MenuItem key={t.id} value={t.id}>
                    {t.name} ({formatPrice(calculateTableTotal(activeTableOrders[t.id]))})
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <FormControl fullWidth size="small">
              <InputLabel sx={{ color: "#888899" }}>Mesa Principal Destino</InputLabel>
              <Select
                value={mergeModal.targetTableId}
                label="Mesa Principal Destino"
                onChange={(e) => setMergeModal({ ...mergeModal, targetTableId: Number(e.target.value) })}
                sx={{
                  bgcolor: "#1a1a24",
                  color: "white",
                  borderRadius: "10px",
                  "& .MuiSvgIcon-root": { color: "#888" },
                }}
              >
                {RESTAURANT_TABLES.filter((t) => !!activeTableOrders[t.id] && t.id !== mergeModal.sourceTableId).map((t) => (
                  <MenuItem key={t.id} value={t.id}>
                    {t.name} ({formatPrice(calculateTableTotal(activeTableOrders[t.id]))})
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </DialogContent>
          <DialogActions sx={{ p: 2, bgcolor: "#1a1a24" }}>
            <Button onClick={() => setMergeModal(null)} sx={{ color: "#888", textTransform: "none" }}>
              Cancelar
            </Button>
            <Button
              variant="contained"
              onClick={handleConfirmMergeTables}
              startIcon={<CallMergeIcon />}
              sx={{
                bgcolor: "#f0b429",
                color: "#000",
                fontWeight: 900,
                borderRadius: "10px",
                textTransform: "none",
                "&:hover": { bgcolor: "#e5a93c" },
              }}
            >
              Confirmar Unión
            </Button>
          </DialogActions>
        </Dialog>
      )}

      {/* ═══════ MODAL SELECCIONAR MESA PARA AGREGAR PRODUCTO ═══════ */}
      {showAddProductPicker && (
        <Dialog
          open={showAddProductPicker}
          onClose={() => setShowAddProductPicker(false)}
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
          <DialogTitle sx={{ bgcolor: "#1a1a24", fontWeight: 800, color: "white", display: "flex", alignItems: "center", gap: 1 }}>
            <AddShoppingCartIcon sx={{ color: "#f0b429" }} />
            Seleccionar Mesa para Agregar Producto
          </DialogTitle>
          <DialogContent sx={{ pt: 2, bgcolor: "#141419" }}>
            <Typography variant="caption" sx={{ color: "#888899", mb: 1.5, display: "block" }}>
              Elija la mesa a la cual desea añadir platos, bebidas o adicionales en el POS:
            </Typography>

            <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1.2 }}>
              {RESTAURANT_TABLES.map((t) => {
                const order = activeTableOrders[t.id];
                const isOcc = !!order && order.items.length > 0;
                return (
                  <Button
                    key={t.id}
                    variant="outlined"
                    onClick={() => {
                      setShowAddProductPicker(false);
                      onOpenTableOrder(t, order?.items);
                    }}
                    sx={{
                      p: 1.5,
                      borderRadius: "12px",
                      textAlign: "left",
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "flex-start",
                      borderColor: isOcc ? "#f0b429" : "rgba(255,255,255,0.1)",
                      bgcolor: isOcc ? "rgba(240, 180, 41, 0.08)" : "transparent",
                      color: "white",
                      textTransform: "none",
                      "&:hover": {
                        bgcolor: isOcc ? "rgba(240, 180, 41, 0.15)" : "rgba(255,255,255,0.05)",
                        borderColor: "#f0b429",
                      },
                    }}
                  >
                    <Typography variant="body2" fontWeight={800} color={isOcc ? "#f0b429" : "white"}>
                      {t.name}
                    </Typography>
                    <Typography variant="caption" sx={{ color: isOcc ? "#69f0ae" : "#888" }}>
                      {isOcc ? `${order.items.length} productos` : "Libre"}
                    </Typography>
                  </Button>
                );
              })}
            </Box>
          </DialogContent>
          <DialogActions sx={{ p: 2, bgcolor: "#1a1a24" }}>
            <Button onClick={() => setShowAddProductPicker(false)} sx={{ color: "#888", textTransform: "none" }}>
              Cerrar
            </Button>
          </DialogActions>
        </Dialog>
      )}

      {/* ═══════ TOAST FEEDBACK DE OPERACIONES ═══════ */}
      <Snackbar
        open={!!toastMsg}
        autoHideDuration={4000}
        onClose={() => setToastMsg(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      >
        <Alert
          onClose={() => setToastMsg(null)}
          severity="success"
          sx={{
            bgcolor: "#1a1a24",
            color: "white",
            border: "1px solid #69f0ae",
            fontWeight: 700,
            borderRadius: "12px",
          }}
        >
          {toastMsg}
        </Alert>
      </Snackbar>

      {/* ═══════ MODAL COBRO DIRECTO DE MESA ═══════ */}
      {payingTable && (
        <Payment
          cart={payingTable.order.items}
          total={calculateTableTotal(payingTable.order)}
          tableNumber={payingTable.info.id}
          tableName={payingTable.info.name}
          onClose={() => setPayingTable(null)}
          onComplete={() => {
            clearTableOrder(payingTable.info.id);
            setPayingTable(null);
            reloadTables();
          }}
        />
      )}

      {/* ═══════ MODAL FACTURA / PRE-CUENTA IMPRIMIBLE ═══════ */}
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
