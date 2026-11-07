// src/components/POS.tsx
// Interfaz POS moderna inspirada en el diseño de referencia (Dribbble / Dark Tablet POS)
import React, { useState, useEffect } from "react";
import {
  Box,
  Typography,
  Button,
  IconButton,
  InputBase,
  TextField,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Chip,
  Snackbar,
  Alert,
  Tooltip,
  Switch,
  FormControlLabel,
  Drawer,
  Badge,
} from "@mui/material";
import ShoppingCartIcon from "@mui/icons-material/ShoppingCart";
import AddIcon from "@mui/icons-material/Add";
import RemoveIcon from "@mui/icons-material/Remove";
import SearchIcon from "@mui/icons-material/Search";
import CloseIcon from "@mui/icons-material/Close";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import SendIcon from "@mui/icons-material/Send";
import PaymentsIcon from "@mui/icons-material/Payments";
import TableRestaurantIcon from "@mui/icons-material/TableRestaurant";
import PersonIcon from "@mui/icons-material/Person";
import NotificationsNoneIcon from "@mui/icons-material/NotificationsNone";
import GridViewIcon from "@mui/icons-material/GridView";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import LocalOfferIcon from "@mui/icons-material/LocalOffer";
import ReceiptLongIcon from "@mui/icons-material/ReceiptLong";
import DeliveryDiningIcon from "@mui/icons-material/DeliveryDining";
import WhatsAppIcon from "@mui/icons-material/WhatsApp";
import LocationOnIcon from "@mui/icons-material/LocationOn";
import PhoneIcon from "@mui/icons-material/Phone";
import { MENU, CATEGORIES, MENU_TABS, formatPrice, Product } from "../data/menu";
import {
  OrderItem,
  TableInfo,
  RESTAURANT_TABLES,
  getActiveTableOrders,
  saveOrderToTable,
  UserProfile,
  saveOrUpdateCustomer,
  getCustomers,
  saveDeliveryOrder,
  generateDeliveryOrderNumber,
  generateOrderId,
  Customer,
  DeliveryOrder,
} from "../data/store";
import Payment from "./Payment";
import ReceiptModal, { ReceiptData } from "./ReceiptModal";

interface POSProps {
  currentUser: UserProfile;
  initialTable?: TableInfo | null;
  initialCart?: OrderItem[];
  onOrderComplete: () => void;
  onClearInitialTable?: () => void;
  onNavigateToMesas?: () => void;
  onNavigateToVentas?: () => void;
}

export default function POS({
  currentUser,
  initialTable,
  initialCart,
  onOrderComplete,
  onClearInitialTable,
  onNavigateToMesas,
}: POSProps) {
  const [activeMenuTab, setActiveMenuTab] = useState("burgers");
  const [activeCategory, setActiveCategory] = useState("burgers");
  const [searchQuery, setSearchQuery] = useState("");
  const [cart, setCart] = useState<OrderItem[]>(initialCart || []);
  const [selectedTable, setSelectedTable] = useState<TableInfo | null>(
    initialTable || null
  );
  const [guestsCount, setGuestsCount] = useState<number>(2);
  const [includeTip, setIncludeTip] = useState(false);
  const [discountPercent, setDiscountPercent] = useState<number>(0);

  // Modales
  const [showTableModal, setShowTableModal] = useState(false);
  const [showPayment, setShowPayment] = useState(false);
  const [showDiscountModal, setShowDiscountModal] = useState(false);
  const [previewReceipt, setPreviewReceipt] = useState<ReceiptData | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [mobileCartDrawerOpen, setMobileCartDrawerOpen] = useState(false);

  // Modales y Estado Domicilio
  const [showDeliveryModal, setShowDeliveryModal] = useState(false);
  const [custName, setCustName] = useState("");
  const [custPhone, setCustPhone] = useState("");
  const [custAddress, setCustAddress] = useState("");
  const [custNeighborhood, setCustNeighborhood] = useState("El Recuerdo");
  const [custNotes, setCustNotes] = useState("");
  const [deliveryFee, setDeliveryFee] = useState<number>(4000);
  const [deliveryPaymentMethod, setDeliveryPaymentMethod] = useState<
    "efectivo" | "nequi" | "bancolombia" | "daviplata" | "tarjeta"
  >("efectivo");
  const [customerSuggestions, setCustomerSuggestions] = useState<Customer[]>([]);

  const handleCustomerPhoneChange = (val: string) => {
    setCustPhone(val);
    if (val.trim().length >= 3) {
      const all = getCustomers();
      const matches = all.filter(
        (c) =>
          c.phone.includes(val.trim()) ||
          c.name.toLowerCase().includes(val.trim().toLowerCase())
      );
      setCustomerSuggestions(matches);
    } else {
      setCustomerSuggestions([]);
    }
  };

  const handleSelectCustomer = (c: Customer) => {
    setCustName(c.name);
    setCustPhone(c.phone);
    setCustAddress(c.address);
    if (c.neighborhood) setCustNeighborhood(c.neighborhood);
    if (c.notes) setCustNotes(c.notes);
    setCustomerSuggestions([]);
  };

  const handleConfirmDelivery = () => {
    if (!custName.trim() || !custPhone.trim() || !custAddress.trim()) {
      setToastMessage("Completa el nombre, teléfono y dirección del cliente.");
      return;
    }

    // 1. Guardar cliente en directorio persistente de Popayán
    const savedCust = saveOrUpdateCustomer({
      name: custName.trim(),
      phone: custPhone.trim(),
      address: custAddress.trim(),
      neighborhood: custNeighborhood.trim() || "Popayán",
      notes: custNotes.trim() || undefined,
    });

    // 2. Crear y guardar orden de domicilio
    const orderId = generateOrderId();
    const deliveryNum = generateDeliveryOrderNumber();
    const fee = Number(deliveryFee) || 0;
    const deliveryTotal = subtotal + fee;

    const deliveryOrder: DeliveryOrder = {
      id: orderId,
      orderNumber: deliveryNum,
      deliveryNumber: deliveryNum,
      customer: savedCust,
      customerName: savedCust.name,
      customerPhone: savedCust.phone,
      customerAddress: savedCust.address,
      neighborhood: savedCust.neighborhood,
      deliveryNotes: custNotes.trim() || undefined,
      notes: custNotes.trim() || undefined,
      deliveryFee: fee,
      subtotal: subtotal,
      total: deliveryTotal,
      paymentMethod: deliveryPaymentMethod,
      status: "preparacion",
      createdAt: new Date().toISOString(),
      items: [...cart],
      soldBy: currentUser.name,
      takenBy: currentUser.name,
    };

    saveDeliveryOrder(deliveryOrder);

    // 3. Reset y notificación
    setShowDeliveryModal(false);
    setCustName("");
    setCustPhone("");
    setCustAddress("");
    setCustNeighborhood("El Recuerdo");
    setCustNotes("");
    setDeliveryFee(4000);
    clearCart();
    setToastMessage(`Domicilio #${deliveryNum} registrado y enviado a cocina. Cliente guardado.`);
    onOrderComplete();
  };

  useEffect(() => {
    if (initialTable) {
      setSelectedTable(initialTable);
    }
  }, [initialTable]);

  useEffect(() => {
    if (initialCart && initialCart.length > 0) {
      setCart(initialCart);
    }
  }, [initialCart]);

  // Manejo de tabs superiores (Menu 01 - Menu 06)
  const handleSelectMenuTab = (tabId: string) => {
    setActiveMenuTab(tabId);
    setActiveCategory(tabId);
    setSearchQuery("");
  };

  // Manejo de categorías (Pills)
  const handleSelectCategory = (catId: string) => {
    setActiveCategory(catId);
    setSearchQuery("");
    // Sincronizar tab si coincide
    const matchedTab = MENU_TABS.find((t) => t.id === catId);
    if (matchedTab) {
      setActiveMenuTab(catId);
    }
  };

  // Filtrado de productos
  const isSearching = searchQuery.trim().length > 0;
  const filteredProducts = isSearching
    ? MENU.filter(
        (p) =>
          p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          p.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
          p.description.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : MENU.filter((p) => p.category === activeCategory);

  // Carrito / Comanda
  const addToCart = (product: Product) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.productId === product.id);
      if (existing) {
        return prev.map((item) =>
          item.productId === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          name: product.name,
          price: product.price,
          quantity: 1,
        },
      ];
    });
  };

  const updateQuantity = (productId: number, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.productId === productId
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const removeFromCart = (productId: number) => {
    setCart((prev) => prev.filter((item) => item.productId !== productId));
  };

  const clearCart = () => {
    setCart([]);
    setSelectedTable(null);
    setDiscountPercent(0);
    setIncludeTip(false);
    if (onClearInitialTable) onClearInitialTable();
  };

  // Cálculos financieros
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const discountAmount = Math.round((subtotal * discountPercent) / 100);
  const tipAmount = includeTip ? Math.round((subtotal - discountAmount) * 0.1) : 0;
  const finalTotal = Math.max(0, subtotal - discountAmount + tipAmount);

  // Vista Previa de Tirilla / Pre-Cuenta
  const handlePreviewReceipt = () => {
    if (cart.length === 0) return;
    setPreviewReceipt({
      orderId: `PRE-${Date.now().toString().slice(-4)}`,
      timestamp: new Date().toISOString(),
      tableName: selectedTable ? selectedTable.name : "Mostrador",
      soldBy: currentUser.name,
      items: cart,
      subtotal,
      tip: includeTip ? tipAmount : 0,
      discount: discountAmount,
      total: finalTotal,
      paymentMethod: "Pendiente de Pago",
      type: "pre-cuenta",
    });
  };

  // Enviar a Mesa
  const handleSendToTableClick = () => {
    if (cart.length === 0) return;
    if (selectedTable) {
      dispatchOrderToTable(selectedTable);
    } else {
      setShowTableModal(true);
    }
  };

  const dispatchOrderToTable = (table: TableInfo) => {
    saveOrderToTable(table.id, table.name, cart, currentUser.name);
    setToastMessage(`Comanda enviada con éxito a ${table.name}`);
    clearCart();
    setShowTableModal(false);
    onOrderComplete();
  };

  const isMesero = currentUser.role === "mesero";
  const activeTablesMap = getActiveTableOrders();

  // Nombre de categoría actual
  const currentCategoryObj = CATEGORIES.find((c) => c.id === activeCategory);
  const categoryTitle = isSearching
    ? `Resultados para "${searchQuery}" (${filteredProducts.length})`
    : currentCategoryObj
    ? currentCategoryObj.name
    : "Productos";

  const renderOrderPanel = (isDrawer = false) => (
    <>
      {/* Cabecera de la Orden */}
      <Box sx={{ mb: 2 }}>
        <Box
          sx={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
          }}
        >
          <Box>
            <Typography
              variant="h6"
              fontWeight={900}
              sx={{ color: "white", fontSize: "1.2rem", letterSpacing: 0.3 }}
            >
              Order #{selectedTable ? selectedTable.id : "123"}
            </Typography>
            <Typography
              variant="caption"
              sx={{ color: "#777788", fontWeight: 600, display: "block" }}
            >
              Order Details
            </Typography>
            <Typography variant="caption" sx={{ color: "#f0b429", fontWeight: 700 }}>
              por {currentUser.name} • {selectedTable ? selectedTable.name : "Mostrador"}
            </Typography>
          </Box>

          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            {cart.length > 0 && (
              <>
                <Tooltip title="Imprimir / Ver Pre-Cuenta o Ticket">
                  <IconButton
                    size="small"
                    onClick={handlePreviewReceipt}
                    sx={{
                      color: "#f0b429",
                      bgcolor: "rgba(240,180,41,0.12)",
                      border: "1px solid rgba(240,180,41,0.3)",
                      p: 0.5,
                      "&:hover": { bgcolor: "rgba(240,180,41,0.25)" },
                    }}
                  >
                    <ReceiptLongIcon sx={{ fontSize: 16 }} />
                  </IconButton>
                </Tooltip>
                <Button
                  size="small"
                  onClick={clearCart}
                  sx={{
                    color: "#ff5252",
                    fontSize: "0.72rem",
                    textTransform: "none",
                    fontWeight: 700,
                    p: 0.2,
                    "&:hover": { bgcolor: "transparent", color: "#ff1744" },
                  }}
                >
                  Clear All
                </Button>
              </>
            )}

            {isDrawer && (
              <IconButton
                size="small"
                onClick={() => setMobileCartDrawerOpen(false)}
                sx={{
                  color: "#aaa",
                  bgcolor: "rgba(255,255,255,0.06)",
                  p: 0.6,
                  borderRadius: "10px",
                  "&:hover": { color: "white", bgcolor: "rgba(255,255,255,0.15)" },
                }}
              >
                <CloseIcon sx={{ fontSize: 18 }} />
              </IconButton>
            )}
          </Box>
        </Box>
      </Box>

      {/* ═══════ LISTA DE ITEMS EN LA COMANDA ═══════ */}
      <Box
        sx={{
          flex: 1,
          overflowY: "auto",
          pr: 0.5,
          mb: 2,
          "&::-webkit-scrollbar": { width: 4 },
          "&::-webkit-scrollbar-thumb": {
            bgcolor: "rgba(255,255,255,0.08)",
            borderRadius: 2,
          },
        }}
      >
        {cart.length === 0 ? (
          <Box
            sx={{
              py: 6,
              textAlign: "center",
              color: "#555566",
              border: "1px dashed rgba(255,255,255,0.06)",
              borderRadius: "16px",
              my: 2,
              p: 3,
            }}
          >
            <Typography variant="body2" sx={{ color: "#777788", fontWeight: 600, mb: 0.5 }}>
              No hay productos en la orden
            </Typography>
            <Typography variant="caption" sx={{ color: "#555" }}>
              Toca los platos del catálogo para añadirlos
            </Typography>
          </Box>
        ) : (
          <Box sx={{ display: "flex", flexDirection: "column", gap: 1.2 }}>
            {cart.map((item) => {
              const product = MENU.find((p) => p.id === item.productId);
              return (
                <Box
                  key={item.productId}
                  sx={{
                    bgcolor: "#181820",
                    border: "1px solid rgba(255,255,255,0.04)",
                    borderRadius: "14px",
                    p: 1.2,
                    display: "flex",
                    alignItems: "center",
                    gap: 1.2,
                    transition: "all 0.15s ease",
                    "&:hover": {
                      borderColor: "rgba(255,255,255,0.1)",
                      bgcolor: "#1c1c26",
                    },
                  }}
                >
                  {product && (
                    <Box
                      component="img"
                      src={product.image}
                      alt={item.name}
                      sx={{
                        width: 44,
                        height: 44,
                        borderRadius: "10px",
                        objectFit: "cover",
                        flexShrink: 0,
                      }}
                    />
                  )}

                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography
                      variant="body2"
                      fontWeight={800}
                      sx={{
                        color: "white",
                        fontSize: "0.85rem",
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                      }}
                    >
                      {item.name}
                    </Typography>
                    <Typography
                      variant="caption"
                      fontWeight={700}
                      sx={{ color: "#f0b429", fontSize: "0.78rem" }}
                    >
                      {formatPrice(item.price * item.quantity)}
                    </Typography>
                  </Box>

                  <Box
                    sx={{
                      display: "flex",
                      alignItems: "center",
                      gap: 0.6,
                      bgcolor: "#22222c",
                      borderRadius: "10px",
                      p: 0.3,
                      border: "1px solid rgba(255,255,255,0.04)",
                    }}
                  >
                    <IconButton
                      size="small"
                      onClick={() => updateQuantity(item.productId, -1)}
                      sx={{
                        color: "#aaa",
                        p: 0.3,
                        "&:hover": { color: "#ff5252" },
                      }}
                    >
                      {item.quantity === 1 ? (
                        <DeleteOutlineIcon sx={{ fontSize: 15 }} />
                      ) : (
                        <RemoveIcon sx={{ fontSize: 15 }} />
                      )}
                    </IconButton>

                    <Typography
                      variant="body2"
                      fontWeight={800}
                      sx={{ minWidth: 18, textAlign: "center", color: "white", fontSize: "0.82rem" }}
                    >
                      {item.quantity}
                    </Typography>

                    <IconButton
                      size="small"
                      onClick={() => updateQuantity(item.productId, 1)}
                      sx={{
                        color: "#f0b429",
                        p: 0.3,
                        "&:hover": { color: "#ffffff" },
                      }}
                    >
                      <AddIcon sx={{ fontSize: 15 }} />
                    </IconButton>
                  </Box>
                </Box>
              );
            })}
          </Box>
        )}
      </Box>

      {/* ═══════ DESGLOSE FINANCIERO ═══════ */}
      <Box sx={{ borderTop: "1px solid rgba(255,255,255,0.06)", pt: 2, mb: 1.5 }}>
        <Box sx={{ display: "flex", justifyContent: "space-between", mb: 0.8 }}>
          <Typography variant="caption" sx={{ color: "#888899", fontSize: "0.8rem" }}>
            Subtotal
          </Typography>
          <Typography variant="caption" fontWeight={700} sx={{ color: "white", fontSize: "0.82rem" }}>
            {formatPrice(subtotal)}
          </Typography>
        </Box>

        <Box sx={{ display: "flex", justifyContent: "space-between", mb: 0.8 }}>
          <Typography variant="caption" sx={{ color: "#888899", fontSize: "0.8rem" }}>
            Impuesto INC / IVA (0%)
          </Typography>
          <Typography variant="caption" fontWeight={700} sx={{ color: "white", fontSize: "0.82rem" }}>
            $ 0
          </Typography>
        </Box>

        <Box
          sx={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            mb: 0.8,
          }}
        >
          <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
            <Typography variant="caption" sx={{ color: "#888899", fontSize: "0.8rem" }}>
              Propina Voluntaria (10%)
            </Typography>
            <Switch
              size="small"
              checked={includeTip}
              onChange={(e) => setIncludeTip(e.target.checked)}
              sx={{ transform: "scale(0.8)" }}
            />
          </Box>
          <Typography
            variant="caption"
            fontWeight={700}
            sx={{ color: includeTip ? "#69f0ae" : "#666", fontSize: "0.82rem" }}
          >
            +{formatPrice(tipAmount)}
          </Typography>
        </Box>

        {discountPercent > 0 && (
          <Box sx={{ display: "flex", justifyContent: "space-between", mb: 0.8 }}>
            <Typography variant="caption" sx={{ color: "#ff5252", fontSize: "0.8rem" }}>
              Descuento ({discountPercent}%)
            </Typography>
            <Typography variant="caption" fontWeight={700} sx={{ color: "#ff5252", fontSize: "0.82rem" }}>
              -{formatPrice(discountAmount)}
            </Typography>
          </Box>
        )}

        <Box sx={{ my: 0.5, borderBottom: "1px solid rgba(255,255,255,0.06)" }} />

        <Box
          sx={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "baseline",
            mt: 1,
            mb: 1.5,
          }}
        >
          <Typography
            variant="body1"
            fontWeight={800}
            sx={{ color: "white", fontSize: "1.05rem" }}
          >
            Total:
          </Typography>
          <Typography
            variant="h5"
            fontWeight={900}
            sx={{ color: "#ffffff", fontSize: "1.5rem", letterSpacing: 0.5 }}
          >
            {formatPrice(finalTotal)}
          </Typography>
        </Box>
      </Box>

      {/* ═══════ BOTÓN: APPLY DISCOUNT > ═══════ */}
      <Button
        fullWidth
        variant="outlined"
        onClick={() => setShowDiscountModal(true)}
        endIcon={<ChevronRightIcon sx={{ fontSize: 16 }} />}
        sx={{
          bgcolor: "transparent",
          borderColor: "rgba(255,255,255,0.12)",
          color: discountPercent > 0 ? "#f0b429" : "#c4c4d0",
          borderRadius: "24px",
          textTransform: "none",
          fontWeight: 700,
          fontSize: "0.82rem",
          py: 0.8,
          mb: 2,
          "&:hover": {
            borderColor: "#f0b429",
            color: "#f0b429",
            bgcolor: "rgba(240,180,41,0.05)",
          },
        }}
      >
        {discountPercent > 0
          ? `Descuento Aplicado: ${discountPercent}%`
          : "Apply Discount >"}
      </Button>

      {/* ═══════ BOTONES FINALES: DOMICILIO, ENVIAR A MESA & COBRAR ═══════ */}
      <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
        <Box sx={{ display: "flex", gap: 1 }}>
          <Button
            fullWidth
            variant="outlined"
            disabled={cart.length === 0}
            onClick={() => {
              if (cart.length === 0) {
                setToastMessage("Agrega productos a la orden antes de tomar el domicilio.");
                return;
              }
              if (isDrawer) setMobileCartDrawerOpen(false);
              setShowDeliveryModal(true);
            }}
            startIcon={<DeliveryDiningIcon sx={{ fontSize: 18 }} />}
            sx={{
              borderColor: "#f0b429",
              color: "#f0b429",
              bgcolor: "rgba(240, 180, 41, 0.08)",
              fontWeight: 800,
              fontSize: "0.82rem",
              py: 1.1,
              borderRadius: "14px",
              textTransform: "none",
              "&:hover": {
                bgcolor: "rgba(240, 180, 41, 0.18)",
                borderColor: "#f0b429",
              },
              "&.Mui-disabled": {
                borderColor: "rgba(255,255,255,0.06)",
                color: "#444455",
              },
            }}
          >
            Domicilio
          </Button>

          <Button
            fullWidth
            variant="contained"
            disabled={cart.length === 0}
            onClick={() => {
              if (isDrawer) setMobileCartDrawerOpen(false);
              handleSendToTableClick();
            }}
            startIcon={<SendIcon sx={{ fontSize: 15 }} />}
            sx={{
              bgcolor: "#1e1e26",
              color: "#ffffff",
              border: "1px solid rgba(255,255,255,0.1)",
              fontWeight: 800,
              fontSize: "0.82rem",
              py: 1.1,
              borderRadius: "14px",
              textTransform: "none",
              boxShadow: "none",
              "&:hover": {
                bgcolor: "#282834",
                borderColor: "#f0b429",
              },
              "&.Mui-disabled": {
                bgcolor: "#14141a",
                color: "#444455",
                borderColor: "transparent",
              },
            }}
          >
            {selectedTable ? `A ${selectedTable.name}` : "Enviar a Mesa"}
          </Button>
        </Box>

        <Button
          fullWidth
          variant="contained"
          disabled={cart.length === 0}
          onClick={() => {
            if (isDrawer) setMobileCartDrawerOpen(false);
            setShowPayment(true);
          }}
          startIcon={<PaymentsIcon sx={{ fontSize: 16 }} />}
          sx={{
            bgcolor: "#f0b429",
            color: "#000000",
            fontWeight: 900,
            fontSize: "0.9rem",
            py: 1.2,
            borderRadius: "14px",
            textTransform: "none",
            letterSpacing: 0.5,
            boxShadow: "0 4px 15px rgba(240,180,41,0.3)",
            "&:hover": {
              bgcolor: "#e5a93c",
              boxShadow: "0 6px 20px rgba(240,180,41,0.45)",
            },
            "&.Mui-disabled": {
              bgcolor: "#1e1e24",
              color: "#444455",
              boxShadow: "none",
            },
          }}
        >
          Cobrar en Mostrador
        </Button>
      </Box>
    </>
  );

  return (
    <Box
      sx={{
        display: "flex",
        height: "100vh",
        bgcolor: "#0d0d11",
        overflow: "hidden",
        color: "white",
      }}
    >
      {/* ═════════════════════════════════════════════════════════════════ */}
      {/* 1. SECCIÓN CENTRAL: CATÁLOGO, TABS Y BUSCADOR                     */}
      {/* ═════════════════════════════════════════════════════════════════ */}
      <Box
        sx={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          p: { xs: 2, md: 3 },
          pr: { xs: 2, md: 2.5 },
        }}
      >
        {/* BARRA SUPERIOR: POS + ACCIONES */}
        <Box
          sx={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            mb: 2,
          }}
        >
          {/* Título POS */}
          <Box sx={{ display: "flex", alignItems: "baseline", gap: 1.5 }}>
            <Typography
              variant="h4"
              fontWeight={900}
              sx={{ letterSpacing: 0.5, color: "#ffffff", fontSize: "1.75rem" }}
            >
              POS
            </Typography>
            <Typography
              variant="caption"
              sx={{ color: "#777788", fontWeight: 600, letterSpacing: 1 }}
            >
              OXEN BURGUER & SALCHIPAPAS • EL RECUERDO, POPAYÁN
            </Typography>
          </Box>

          {/* Iconos a la derecha */}
          <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
            {/* Botón Carrito / Comanda en Móvil */}
            <IconButton
              size="small"
              onClick={() => setMobileCartDrawerOpen(true)}
              sx={{
                display: { xs: "inline-flex", md: "none" },
                bgcolor: cart.length > 0 ? "rgba(240, 180, 41, 0.18)" : "#17171e",
                color: cart.length > 0 ? "#f0b429" : "#888899",
                border: "1px solid rgba(240, 180, 41, 0.3)",
                p: 0.8,
                "&:hover": { color: "white", bgcolor: "#22222c" },
              }}
            >
              <Badge badgeContent={cart.reduce((s, i) => s + i.quantity, 0)} color="warning">
                <ShoppingCartIcon sx={{ fontSize: 19 }} />
              </Badge>
            </IconButton>

            <IconButton
              size="small"
              sx={{
                bgcolor: "#17171e",
                color: "#888899",
                border: "1px solid rgba(255,255,255,0.06)",
                p: 0.8,
                "&:hover": { color: "white", bgcolor: "#22222c" },
              }}
            >
              <GridViewIcon sx={{ fontSize: 18 }} />
            </IconButton>

            <IconButton
              size="small"
              sx={{
                bgcolor: "#17171e",
                color: "#888899",
                border: "1px solid rgba(255,255,255,0.06)",
                p: 0.8,
                position: "relative",
                "&:hover": { color: "white", bgcolor: "#22222c" },
              }}
            >
              <NotificationsNoneIcon sx={{ fontSize: 18 }} />
              <Box
                sx={{
                  position: "absolute",
                  top: 7,
                  right: 7,
                  width: 6,
                  height: 6,
                  borderRadius: "50%",
                  bgcolor: "#f0b429",
                }}
              />
            </IconButton>
          </Box>
        </Box>

        {/* ═══════ MENU TABS STRIP (Menu 01, Menu 02, Menu 03...) ═══════ */}
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 3,
            borderBottom: "1px solid rgba(255,255,255,0.06)",
            mb: 2.5,
            overflowX: "auto",
            "&::-webkit-scrollbar": { display: "none" },
          }}
        >
          {MENU_TABS.map((tab) => {
            const isTabActive = activeMenuTab === tab.id && !isSearching;
            return (
              <Box
                key={tab.id}
                onClick={() => handleSelectMenuTab(tab.id)}
                sx={{
                  py: 1,
                  cursor: "pointer",
                  position: "relative",
                  color: isTabActive ? "#ffffff" : "#6c6c7d",
                  fontWeight: isTabActive ? 800 : 600,
                  fontSize: "0.85rem",
                  letterSpacing: 0.3,
                  transition: "all 0.15s ease",
                  "&:hover": { color: "#ffffff" },
                }}
              >
                {tab.label}
                <Typography
                  component="span"
                  variant="caption"
                  sx={{
                    ml: 0.8,
                    color: isTabActive ? "#f0b429" : "#555566",
                    fontSize: "0.75rem",
                  }}
                >
                  ({tab.title})
                </Typography>

                {/* Línea indicadora dorada */}
                {isTabActive && (
                  <Box
                    sx={{
                      position: "absolute",
                      bottom: -1,
                      left: 0,
                      right: 0,
                      height: 2.5,
                      bgcolor: "#f0b429",
                      borderRadius: 1,
                      boxShadow: "0 0 10px rgba(240,180,41,0.6)",
                    }}
                  />
                )}
              </Box>
            );
          })}
        </Box>

        {/* ═══════ FILA DE CATEGORÍAS (Pills con Iconos) + BUSCADOR ═══════ */}
        <Box
          sx={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 2,
            mb: 2.5,
            flexWrap: "wrap",
          }}
        >
          {/* Categorías Pills */}
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 1,
              overflowX: "auto",
              py: 0.5,
              "&::-webkit-scrollbar": { display: "none" },
            }}
          >
            <Typography
              variant="caption"
              sx={{
                color: "#777788",
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: 0.5,
                mr: 0.5,
                fontSize: "0.75rem",
              }}
            >
              Categories
            </Typography>

            {CATEGORIES.map((cat) => {
              const isSelected = activeCategory === cat.id && !isSearching;
              return (
                <Box
                  key={cat.id}
                  onClick={() => handleSelectCategory(cat.id)}
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    gap: 0.8,
                    px: 1.6,
                    py: 0.7,
                    borderRadius: "24px",
                    cursor: "pointer",
                    bgcolor: isSelected ? "rgba(240, 180, 41, 0.12)" : "#16161c",
                    border: isSelected
                      ? "1px solid #f0b429"
                      : "1px solid rgba(255,255,255,0.08)",
                    color: isSelected ? "#ffffff" : "#888899",
                    fontWeight: isSelected ? 800 : 500,
                    fontSize: "0.82rem",
                    whiteSpace: "nowrap",
                    transition: "all 0.15s ease",
                    boxShadow: isSelected
                      ? "0 2px 10px rgba(240,180,41,0.2)"
                      : "none",
                    "&:hover": {
                      color: "white",
                      borderColor: isSelected ? "#f0b429" : "rgba(255,255,255,0.2)",
                      bgcolor: isSelected
                        ? "rgba(240, 180, 41, 0.18)"
                        : "#1c1c24",
                    },
                  }}
                >
                  <span style={{ fontSize: "1rem" }}>{cat.icon}</span>
                  <span>{cat.name}</span>
                </Box>
              );
            })}
          </Box>

          {/* Buscador de Productos (Pill) */}
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              bgcolor: "#16161c",
              border: isSearching
                ? "1px solid #f0b429"
                : "1px solid rgba(255,255,255,0.08)",
              borderRadius: "24px",
              px: 1.5,
              py: 0.4,
              width: { xs: "100%", sm: 230 },
              transition: "all 0.15s ease",
            }}
          >
            <SearchIcon sx={{ color: "#777788", fontSize: 18, mr: 1 }} />
            <InputBase
              placeholder="Search for product..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              fullWidth
              sx={{
                color: "white",
                fontSize: "0.82rem",
                "& input::placeholder": { color: "#666677", opacity: 1 },
              }}
            />
            {isSearching && (
              <IconButton
                size="small"
                onClick={() => setSearchQuery("")}
                sx={{ color: "#888", p: 0.2 }}
              >
                <CloseIcon sx={{ fontSize: 16 }} />
              </IconButton>
            )}
          </Box>
        </Box>

        {/* ═══════ SECCIÓN DE PRODUCTOS (Título + Grid de Tarjetas Horizontales) ═══════ */}
        <Box sx={{ mb: 1.5 }}>
          <Typography
            variant="h6"
            fontWeight={800}
            sx={{ color: "white", fontSize: "1.1rem", letterSpacing: 0.3 }}
          >
            {categoryTitle}
          </Typography>
        </Box>

        {/* GRID DE PRODUCTOS (Estilo Referencia: Tarjetas Rectangulares Horizontales) */}
        <Box
          sx={{
            flex: 1,
            overflowY: "auto",
            pr: 1,
            "&::-webkit-scrollbar": { width: 5 },
            "&::-webkit-scrollbar-thumb": {
              bgcolor: "rgba(255,255,255,0.1)",
              borderRadius: 3,
            },
          }}
        >
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: {
                xs: "1fr",
                sm: "repeat(2, 1fr)",
                xl: "repeat(2, 1fr)",
              },
              gap: 2,
              pb: { xs: 14, md: 3 },
            }}
          >
            {filteredProducts.map((product) => {
              const inCart = cart.find((i) => i.productId === product.id);

              return (
                <Box
                  key={product.id}
                  onClick={() => addToCart(product)}
                  sx={{
                    bgcolor: inCart ? "#1c1c24" : "#16161c",
                    border: inCart
                      ? "1px solid #f0b429"
                      : "1px solid rgba(255,255,255,0.06)",
                    borderRadius: "16px",
                    p: 1.5,
                    display: "flex",
                    alignItems: "center",
                    gap: 1.6,
                    cursor: "pointer",
                    position: "relative",
                    transition: "all 0.18s ease",
                    boxShadow: inCart
                      ? "0 4px 16px rgba(240,180,41,0.15)"
                      : "0 2px 10px rgba(0,0,0,0.3)",
                    "&:hover": {
                      transform: "translateY(-2px)",
                      borderColor: inCart ? "#f0b429" : "rgba(240,180,41,0.5)",
                      boxShadow: "0 6px 20px rgba(0,0,0,0.5)",
                    },
                  }}
                >
                  {/* Imagen del plato con bordes redondeados */}
                  <Box
                    sx={{
                      width: 88,
                      height: 88,
                      borderRadius: "14px",
                      overflow: "hidden",
                      flexShrink: 0,
                      bgcolor: "#202028",
                      position: "relative",
                    }}
                  >
                    <Box
                      component="img"
                      src={product.image}
                      alt={product.name}
                      sx={{
                        width: "100%",
                        height: "100%",
                        objectFit: "cover",
                        display: "block",
                      }}
                    />
                    {inCart && (
                      <Box
                        sx={{
                          position: "absolute",
                          top: 4,
                          left: 4,
                          width: 20,
                          height: 20,
                          borderRadius: "50%",
                          bgcolor: "#f0b429",
                          color: "#000",
                          fontWeight: 900,
                          fontSize: "0.72rem",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          boxShadow: "0 2px 6px rgba(0,0,0,0.6)",
                        }}
                      >
                        {inCart.quantity}
                      </Box>
                    )}
                  </Box>

                  {/* Información del plato */}
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography
                      variant="subtitle1"
                      fontWeight={800}
                      sx={{
                        color: "#ffffff",
                        fontSize: "0.95rem",
                        lineHeight: 1.2,
                        mb: 0.4,
                      }}
                    >
                      {product.name}
                    </Typography>

                    <Typography
                      variant="caption"
                      sx={{
                        color: "#808092",
                        fontSize: "0.74rem",
                        lineHeight: 1.3,
                        display: "-webkit-box",
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: "vertical",
                        overflow: "hidden",
                        mb: 0.8,
                      }}
                    >
                      {product.description}
                    </Typography>

                    {/* Precio formateado */}
                    <Typography
                      variant="body1"
                      fontWeight={900}
                      sx={{
                        color: inCart ? "#f0b429" : "#ffffff",
                        fontSize: "0.95rem",
                        letterSpacing: 0.3,
                      }}
                    >
                      {formatPrice(product.price)}
                    </Typography>
                  </Box>

                  {/* Botón Circular + */}
                  <Box
                    sx={{
                      width: 32,
                      height: 32,
                      borderRadius: "50%",
                      bgcolor: inCart ? "#f0b429" : "#22222c",
                      color: inCart ? "#000000" : "#ffffff",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                      alignSelf: "flex-end",
                      boxShadow: "0 2px 8px rgba(0,0,0,0.4)",
                      transition: "all 0.15s ease",
                      "&:hover": {
                        bgcolor: "#f0b429",
                        color: "#000000",
                        transform: "scale(1.08)",
                      },
                    }}
                  >
                    <AddIcon sx={{ fontSize: 18 }} />
                  </Box>
                </Box>
              );
            })}
          </Box>
        </Box>
      </Box>

      {/* ═════════════════════════════════════════════════════════════════ */}
      {/* 2. COLUMNA DERECHA: RESUMEN DE ORDEN (Desktop & Tablet)         */}
      {/* ═════════════════════════════════════════════════════════════════ */}
      <Box
        sx={{
          width: { md: 350, lg: 380 },
          bgcolor: "#121217",
          borderLeft: "1px solid rgba(255,255,255,0.06)",
          display: { xs: "none", md: "flex" },
          flexDirection: "column",
          p: 2.5,
          flexShrink: 0,
        }}
      >
        {renderOrderPanel(false)}
      </Box>

      {/* ═════════════════════════════════════════════════════════════════ */}
      {/* 3. BARRA FLOTANTE INFERIOR EN MÓVIL (Toca para ver Comanda)      */}
      {/* ═════════════════════════════════════════════════════════════════ */}
      {cart.length > 0 && (
        <Box
          sx={{
            display: { xs: "flex", md: "none" },
            position: "fixed",
            bottom: { xs: 68, sm: 72 },
            left: 12,
            right: 12,
            bgcolor: "#f0b429",
            color: "#000000",
            borderRadius: "16px",
            p: 1.5,
            alignItems: "center",
            justifyContent: "space-between",
            boxShadow: "0 8px 25px rgba(0,0,0,0.6)",
            zIndex: 1100,
            cursor: "pointer",
          }}
          onClick={() => setMobileCartDrawerOpen(true)}
        >
          <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
            <Badge
              badgeContent={cart.reduce((s, i) => s + i.quantity, 0)}
              sx={{ "& .MuiBadge-badge": { bgcolor: "#000", color: "#fff", fontWeight: 800 } }}
            >
              <ShoppingCartIcon sx={{ fontSize: 24, color: "#000" }} />
            </Badge>
            <Box>
              <Typography variant="body2" sx={{ fontWeight: 900, lineHeight: 1.1 }}>
                {cart.reduce((s, i) => s + i.quantity, 0)}{" "}
                {cart.reduce((s, i) => s + i.quantity, 0) === 1 ? "producto" : "productos"}
              </Typography>
              <Typography variant="caption" sx={{ fontWeight: 700, opacity: 0.85 }}>
                {selectedTable ? selectedTable.name : "Mostrador"}
              </Typography>
            </Box>
          </Box>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 900 }}>
              {formatPrice(finalTotal)}
            </Typography>
            <Button
              size="small"
              variant="contained"
              sx={{
                bgcolor: "#000000",
                color: "#f0b429",
                fontWeight: 900,
                borderRadius: "10px",
                textTransform: "none",
                fontSize: "0.8rem",
                px: 1.5,
                py: 0.5,
                "&:hover": { bgcolor: "#1a1a24", color: "#ffffff" },
              }}
            >
              Ver Comanda
            </Button>
          </Box>
        </Box>
      )}

      {/* ═════════════════════════════════════════════════════════════════ */}
      {/* 4. DRAWER INFERIOR / MODAL PARA COMANDA EN MÓVIL                */}
      {/* ═════════════════════════════════════════════════════════════════ */}
      <Drawer
        anchor="bottom"
        open={mobileCartDrawerOpen}
        onClose={() => setMobileCartDrawerOpen(false)}
        PaperProps={{
          sx: {
            bgcolor: "#121217",
            color: "white",
            borderTopLeftRadius: "24px",
            borderTopRightRadius: "24px",
            maxHeight: "88vh",
            p: 2.5,
            borderTop: "2px solid rgba(240, 180, 41, 0.4)",
            display: "flex",
            flexDirection: "column",
          },
        }}
      >
        <Box
          sx={{
            width: 40,
            height: 4,
            bgcolor: "rgba(255,255,255,0.2)",
            borderRadius: 2,
            mx: "auto",
            mb: 2,
          }}
        />
        {renderOrderPanel(true)}
      </Drawer>

      {/* ═══════ MODAL SELECCIONAR MESA (SALÓN PRINCIPAL) ═══════ */}
      <Dialog
        open={showTableModal}
        onClose={() => setShowTableModal(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={{
          sx: {
            bgcolor: "#15151c",
            color: "white",
            border: "1px solid rgba(255,255,255,0.1)",
            borderRadius: "18px",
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
          Asignar Mesa • Salón Principal
        </DialogTitle>
        <DialogContent sx={{ pt: 2.5, bgcolor: "#15151c" }}>
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: "repeat(4, 1fr)",
              gap: 1.5,
              mt: 1,
            }}
          >
            {RESTAURANT_TABLES.map((table) => {
              const active = activeTablesMap[table.id];
              const isOccupied = !!active && active.items.length > 0;

              return (
                <Box
                  key={table.id}
                  onClick={() => {
                    if (cart.length > 0) {
                      dispatchOrderToTable(table);
                    } else {
                      setSelectedTable(table);
                      setShowTableModal(false);
                    }
                  }}
                  sx={{
                    p: 2,
                    borderRadius: "14px",
                    cursor: "pointer",
                    textAlign: "center",
                    bgcolor: isOccupied ? "rgba(211,47,47,0.18)" : "#1c1c26",
                    border: isOccupied
                      ? "1px solid #d32f2f"
                      : "1px solid rgba(255,255,255,0.08)",
                    transition: "all 0.15s ease",
                    "&:hover": {
                      borderColor: "#f0b429",
                      transform: "translateY(-2px)",
                    },
                  }}
                >
                  <TableRestaurantIcon
                    sx={{
                      color: isOccupied ? "#ff5252" : "#f0b429",
                      fontSize: 26,
                      mb: 0.5,
                    }}
                  />
                  <Typography variant="body2" fontWeight={800} color="white">
                    {table.name}
                  </Typography>
                  <Typography
                    variant="caption"
                    sx={{
                      color: isOccupied ? "#ff5252" : "#69f0ae",
                      fontWeight: 700,
                      display: "block",
                      fontSize: "0.7rem",
                    }}
                  >
                    {isOccupied ? "Ocupada" : "Libre"}
                  </Typography>
                </Box>
              );
            })}
          </Box>
        </DialogContent>
      </Dialog>

      {/* ═══════ MODAL APLICAR DESCUENTO ═══════ */}
      <Dialog
        open={showDiscountModal}
        onClose={() => setShowDiscountModal(false)}
        maxWidth="xs"
        fullWidth
        PaperProps={{
          sx: {
            bgcolor: "#15151c",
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
            gap: 1,
          }}
        >
          <LocalOfferIcon sx={{ color: "#f0b429" }} /> Descuento en la Orden
        </DialogTitle>
        <DialogContent sx={{ pt: 2.5, bgcolor: "#15151c" }}>
          <Typography variant="body2" sx={{ color: "#888899", mb: 2 }}>
            Selecciona un porcentaje de descuento para aplicar al total de la cuenta:
          </Typography>

          <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mb: 2 }}>
            {[0, 5, 10, 15, 20].map((pct) => (
              <Chip
                key={pct}
                label={pct === 0 ? "Sin Descuento (0%)" : `${pct}% OFF`}
                onClick={() => {
                  setDiscountPercent(pct);
                  setShowDiscountModal(false);
                }}
                sx={{
                  bgcolor:
                    discountPercent === pct
                      ? "#f0b429"
                      : "rgba(255,255,255,0.06)",
                  color: discountPercent === pct ? "#000" : "#fff",
                  fontWeight: 800,
                  fontSize: "0.82rem",
                  py: 1.8,
                  px: 1,
                  borderRadius: "16px",
                  cursor: "pointer",
                  border: "1px solid rgba(255,255,255,0.08)",
                  "&:hover": { bgcolor: "#f0b429", color: "#000" },
                }}
              />
            ))}
          </Box>
        </DialogContent>
      </Dialog>

      {/* ═══════ DIÁLOGO DE PAGO ═══════ */}
      {showPayment && (
        <Payment
          cart={cart}
          total={finalTotal}
          tableNumber={selectedTable?.id}
          tableName={selectedTable?.name}
          onClose={() => setShowPayment(false)}
          onComplete={() => {
            clearCart();
            setShowPayment(false);
            onOrderComplete();
          }}
        />
      )}

      {/* ═══════ MODAL TOMAR PEDIDO A DOMICILIO ═══════ */}
      {showDeliveryModal && (
        <Dialog
          open={showDeliveryModal}
          onClose={() => setShowDeliveryModal(false)}
          maxWidth="sm"
          fullWidth
          PaperProps={{
            sx: {
              bgcolor: "#141419",
              color: "white",
              borderRadius: "20px",
              border: "1px solid rgba(255,255,255,0.1)",
            },
          }}
        >
          <DialogTitle
            sx={{
              bgcolor: "#1a1a24",
              color: "white",
              fontWeight: 900,
              borderBottom: "1px solid rgba(255,255,255,0.08)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              <DeliveryDiningIcon sx={{ color: "#f0b429", fontSize: 24 }} />
              <Box>
                <Typography variant="subtitle1" fontWeight={900} color="white">
                  Datos del Domicilio • Popayán
                </Typography>
                <Typography variant="caption" sx={{ color: "#888", display: "block" }}>
                  El cliente quedará guardado automáticamente en el directorio
                </Typography>
              </Box>
            </Box>
            <IconButton size="small" onClick={() => setShowDeliveryModal(false)} sx={{ color: "#888" }}>
              <CloseIcon sx={{ fontSize: 18 }} />
            </IconButton>
          </DialogTitle>

          <DialogContent sx={{ pt: 2.5, bgcolor: "#141419" }}>
            {/* Campo Celular / WhatsApp con autocompletar */}
            <Box sx={{ mb: 2, position: "relative" }}>
              <TextField
                fullWidth
                size="small"
                label="Teléfono / WhatsApp del Cliente"
                placeholder="Ej: 312 456 7890"
                value={custPhone}
                onChange={(e) => handleCustomerPhoneChange(e.target.value)}
                InputProps={{
                  startAdornment: <PhoneIcon sx={{ color: "#25D366", fontSize: 18, mr: 1 }} />,
                }}
                sx={{
                  bgcolor: "#1a1a24",
                  borderRadius: "12px",
                  input: { color: "white" },
                  label: { color: "#888899" },
                }}
              />

              {/* Sugerencias de clientes guardados si coincide */}
              {customerSuggestions.length > 0 && (
                <Box
                  sx={{
                    position: "absolute",
                    top: "100%",
                    left: 0,
                    right: 0,
                    bgcolor: "#1c1c28",
                    border: "1px solid #f0b429",
                    borderRadius: "12px",
                    zIndex: 20,
                    maxHeight: 180,
                    overflowY: "auto",
                    mt: 0.5,
                    p: 0.5,
                    boxShadow: "0 8px 25px rgba(0,0,0,0.6)",
                  }}
                >
                  <Typography variant="caption" sx={{ color: "#f0b429", px: 1, py: 0.5, display: "block", fontWeight: 700 }}>
                    Clientes guardados encontrados (Toca para autocompletar):
                  </Typography>
                  {customerSuggestions.map((c) => (
                    <Box
                      key={c.id}
                      onClick={() => handleSelectCustomer(c)}
                      sx={{
                        p: 1,
                        px: 1.5,
                        borderRadius: "8px",
                        cursor: "pointer",
                        "&:hover": { bgcolor: "rgba(240, 180, 41, 0.15)" },
                      }}
                    >
                      <Typography variant="body2" fontWeight={800} color="white">
                        {c.name} • {c.phone}
                      </Typography>
                      <Typography variant="caption" sx={{ color: "#aaa" }}>
                        {c.address} {c.neighborhood ? `(${c.neighborhood})` : ""}
                      </Typography>
                    </Box>
                  ))}
                </Box>
              )}
            </Box>

            {/* Nombre Completo */}
            <TextField
              fullWidth
              size="small"
              label="Nombre Completo del Cliente"
              placeholder="Ej: Carlos Muñoz"
              value={custName}
              onChange={(e) => setCustName(e.target.value)}
              InputProps={{
                startAdornment: <PersonIcon sx={{ color: "#f0b429", fontSize: 18, mr: 1 }} />,
              }}
              sx={{
                mb: 2,
                bgcolor: "#1a1a24",
                borderRadius: "12px",
                input: { color: "white" },
                label: { color: "#888899" },
              }}
            />

            {/* Dirección */}
            <TextField
              fullWidth
              size="small"
              label="Dirección de Entrega en Popayán"
              placeholder="Ej: Carrera 9 # 18N-45 Apto 301"
              value={custAddress}
              onChange={(e) => setCustAddress(e.target.value)}
              InputProps={{
                startAdornment: <LocationOnIcon sx={{ color: "#ff5252", fontSize: 18, mr: 1 }} />,
              }}
              sx={{
                mb: 2,
                bgcolor: "#1a1a24",
                borderRadius: "12px",
                input: { color: "white" },
                label: { color: "#888899" },
              }}
            />

            {/* Barrio en Popayán con Pills Rápidas */}
            <Box sx={{ mb: 2 }}>
              <Typography variant="caption" sx={{ color: "#888", display: "block", mb: 0.8, fontWeight: 700 }}>
                Barrio (Popayán):
              </Typography>
              <Box sx={{ display: "flex", gap: 0.8, flexWrap: "wrap", mb: 1 }}>
                {["El Recuerdo", "Centro", "Bolívar", "La Estancia", "Bello Horizonte", "Camilo Torres"].map((b) => (
                  <Chip
                    key={b}
                    label={b}
                    size="small"
                    onClick={() => setCustNeighborhood(b)}
                    sx={{
                      bgcolor: custNeighborhood === b ? "#f0b429" : "#1a1a24",
                      color: custNeighborhood === b ? "#000" : "#fff",
                      fontWeight: 700,
                      fontSize: "0.74rem",
                      cursor: "pointer",
                      border: custNeighborhood === b ? "none" : "1px solid rgba(255,255,255,0.08)",
                    }}
                  />
                ))}
              </Box>
              <TextField
                fullWidth
                size="small"
                placeholder="O escribe otro barrio..."
                value={custNeighborhood}
                onChange={(e) => setCustNeighborhood(e.target.value)}
                sx={{
                  bgcolor: "#1a1a24",
                  borderRadius: "12px",
                  input: { color: "white", fontSize: "0.85rem" },
                }}
              />
            </Box>

            {/* Costo de Domicilio */}
            <Box sx={{ mb: 2 }}>
              <Typography variant="caption" sx={{ color: "#888", display: "block", mb: 0.8, fontWeight: 700 }}>
                Costo de Envío / Domicilio:
              </Typography>
              <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
                {[
                  { fee: 4000, label: "$ 4.000 (Local/Cercano)" },
                  { fee: 5000, label: "$ 5.000 (Medio)" },
                  { fee: 6000, label: "$ 6.000 (Lejano)" },
                  { fee: 0, label: "Gratis ($ 0)" },
                ].map((f) => (
                  <Chip
                    key={f.fee}
                    label={f.label}
                    size="small"
                    onClick={() => setDeliveryFee(f.fee)}
                    sx={{
                      bgcolor: deliveryFee === f.fee ? "#64b5f6" : "#1a1a24",
                      color: deliveryFee === f.fee ? "#000" : "#fff",
                      fontWeight: 800,
                      fontSize: "0.72rem",
                      cursor: "pointer",
                      border: deliveryFee === f.fee ? "none" : "1px solid rgba(255,255,255,0.08)",
                    }}
                  />
                ))}
              </Box>
            </Box>

            {/* Método de Pago */}
            <Box sx={{ mb: 2 }}>
              <Typography variant="caption" sx={{ color: "#888", display: "block", mb: 0.8, fontWeight: 700 }}>
                Método de Pago:
              </Typography>
              <Box sx={{ display: "flex", gap: 0.8, flexWrap: "wrap" }}>
                {[
                  { id: "efectivo", label: "Efectivo" },
                  { id: "nequi", label: "Nequi" },
                  { id: "bancolombia", label: "Bancolombia" },
                  { id: "daviplata", label: "Daviplata" },
                  { id: "tarjeta", label: "Datáfono" },
                ].map((p) => (
                  <Chip
                    key={p.id}
                    label={p.label}
                    size="small"
                    onClick={() => setDeliveryPaymentMethod(p.id as any)}
                    sx={{
                      bgcolor: deliveryPaymentMethod === p.id ? "#f0b429" : "#1a1a24",
                      color: deliveryPaymentMethod === p.id ? "#000" : "#fff",
                      fontWeight: 800,
                      fontSize: "0.74rem",
                      cursor: "pointer",
                    }}
                  />
                ))}
              </Box>
            </Box>

            {/* Notas para el Domiciliario */}
            <TextField
              fullWidth
              size="small"
              label="Notas de Entrega / Cambio (Opcional)"
              placeholder="Ej: Paga con $50.000 (llevar $25k de cambio), llamar al llegar..."
              value={custNotes}
              onChange={(e) => setCustNotes(e.target.value)}
              sx={{
                mb: 2,
                bgcolor: "#1a1a24",
                borderRadius: "12px",
                input: { color: "white" },
                label: { color: "#888899" },
              }}
            />

            {/* Resumen Total */}
            <Box
              sx={{
                bgcolor: "#1a1a24",
                p: 1.5,
                borderRadius: "14px",
                border: "1px solid rgba(240, 180, 41, 0.3)",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <Box>
                <Typography variant="caption" sx={{ color: "#888", display: "block" }}>
                  Subtotal: {formatPrice(subtotal)} • Domicilio: {formatPrice(deliveryFee)}
                </Typography>
                <Typography variant="body2" fontWeight={800} color="white">
                  Total a Cobrar al Cliente:
                </Typography>
              </Box>
              <Typography variant="h5" fontWeight={900} sx={{ color: "#69f0ae" }}>
                {formatPrice(subtotal + (Number(deliveryFee) || 0))}
              </Typography>
            </Box>
          </DialogContent>

          <DialogActions sx={{ p: 2.2, bgcolor: "#141419", borderTop: "1px solid rgba(255,255,255,0.08)" }}>
            <Button onClick={() => setShowDeliveryModal(false)} sx={{ color: "#888", fontWeight: 700, textTransform: "none" }}>
              Cancelar
            </Button>
            <Button
              variant="contained"
              onClick={handleConfirmDelivery}
              startIcon={<DeliveryDiningIcon />}
              sx={{
                bgcolor: "#f0b429",
                color: "#000",
                fontWeight: 900,
                fontSize: "0.88rem",
                borderRadius: "12px",
                textTransform: "none",
                px: 2.5,
                py: 0.9,
                boxShadow: "0 4px 15px rgba(240,180,41,0.3)",
                "&:hover": { bgcolor: "#e5a93c" },
              }}
            >
              Guardar Domicilio
            </Button>
          </DialogActions>
        </Dialog>
      )}

      {/* ═══════ MODAL PRE-CUENTA / TICKET PRELIMINAR ═══════ */}
      {previewReceipt && (
        <ReceiptModal
          open={!!previewReceipt}
          onClose={() => setPreviewReceipt(null)}
          data={previewReceipt}
        />
      )}

      {/* Toast notificaciones */}
      <Snackbar
        open={!!toastMessage}
        autoHideDuration={2500}
        onClose={() => setToastMessage(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      >
        <Alert
          severity="success"
          sx={{
            bgcolor: "#1c1c24",
            color: "#69f0ae",
            border: "1px solid #4caf50",
            fontWeight: 700,
          }}
        >
          {toastMessage}
        </Alert>
      </Snackbar>
    </Box>
  );
}
