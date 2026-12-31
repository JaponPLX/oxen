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
import { getMenu, getCategories, formatPrice, Product } from "../data/menu";
import { getBusiness } from "../data/session";
import { newUid } from "../data/sync";
import { useStoreVersion } from "../data/useStore";
import {
  OrderItem,
  TableInfo,
  getTables,
  PaymentMethod,
  getActiveTableOrders,
  saveOrderToTable,
  UserProfile,
  saveOrUpdateCustomer,
  getCustomers,
  saveDeliveryOrder,
  generateDeliveryOrderNumber,
  Customer,
  DeliveryOrder,
} from "../data/store";
import { Board, boardMain, boardSide, Cut, Empty, Line, TableTop, tableText, Ticket, tint, TINT_INK } from "./ui";
import { zonesOf } from "../data/plano";
import Payment, { METHODS } from "./Payment";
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
  useStoreVersion();
  const MENU = getMenu().filter((p) => p.available);
  const CATEGORIES = getCategories();
  const { paymentMethods, deliveryFees, taxName, taxRate } = getBusiness();
  const [chosenCategory, setActiveCategory] = useState("");
  // Sin categoría elegida se ve todo el menú, agrupado.
  const activeCategory = CATEGORIES.some((c) => c.id === chosenCategory) ? chosenCategory : "";
  const [searchQuery, setSearchQuery] = useState("");
  const [cart, setCart] = useState<OrderItem[]>(initialCart || []);
  const [selectedTable, setSelectedTable] = useState<TableInfo | null>(
    initialTable || null
  );
  const activeTablesMap = getActiveTableOrders();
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
  const [custNeighborhood, setCustNeighborhood] = useState("");
  const [custNotes, setCustNotes] = useState("");
  const [deliveryFee, setDeliveryFee] = useState<number>(deliveryFees[0] ?? 0);
  const [deliveryPaymentMethod, setDeliveryPaymentMethod] = useState<PaymentMethod>(paymentMethods[0] as PaymentMethod);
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

    // 1. Guardar cliente en el directorio
    const savedCust = saveOrUpdateCustomer({
      name: custName.trim(),
      phone: custPhone.trim(),
      address: custAddress.trim(),
      neighborhood: custNeighborhood.trim(),
      notes: custNotes.trim() || undefined,
    });

    // 2. Crear y guardar orden de domicilio
    const deliveryNum = generateDeliveryOrderNumber();
    const fee = Number(deliveryFee) || 0;
    const deliveryTotal = subtotal + fee;

    const deliveryOrder: DeliveryOrder = {
      id: newUid(),
      saleUid: newUid(),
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
    setCustNeighborhood("");
    setCustNotes("");
    setDeliveryFee(deliveryFees[0] ?? 0);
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

  // Manejo de categorías (Pills)
  const handleSelectCategory = (catId: string) => {
    setActiveCategory(catId);
    setSearchQuery("");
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
    : MENU.filter((p) => !activeCategory || p.category === activeCategory);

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


  const units = cart.reduce((n, i) => n + i.quantity, 0);
  const tables = getTables();
  const zones = zonesOf(tables as { zone: string }[]);
  const openTable = selectedTable && activeTablesMap[selectedTable.id];
  const groups = CATEGORIES.map((c, index) => ({ ...c, color: tint(index), products: filteredProducts.filter((p) => p.category === c.id) })).filter((g) => g.products.length);
  const closeDrawer = () => setMobileCartDrawerOpen(false);

  const renderOrder = (drawer = false) => (
    <Board
      drawer={drawer}
      actions={
        <>
          <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1 }}>
            <Button sx={{ ...boardSide, minHeight: 46 }} disabled={!units} onClick={() => { closeDrawer(); handleSendToTableClick(); }}>
              {selectedTable ? `Enviar a ${selectedTable.name}` : "Enviar a mesa"}
            </Button>
            <Button sx={{ ...boardSide, minHeight: 46 }} disabled={!units} onClick={() => { closeDrawer(); setShowDeliveryModal(true); }}>Domicilio</Button>
          </Box>
          <Button size="large" sx={boardMain} disabled={!units} onClick={() => { closeDrawer(); setShowPayment(true); }}>
            {units ? `Cobrar ${formatPrice(finalTotal)}` : "Cobrar"}
          </Button>
        </>
      }
    >
      <Ticket title={selectedTable ? selectedTable.name : "Mostrador"} note={currentUser.name}>
        {openTable && (
          <Typography variant="body2" sx={{ mt: 1, p: 1, bgcolor: "var(--info-soft)", color: "var(--info)", borderRadius: "6px" }}>
            La mesa ya tiene {openTable.items.reduce((n, i) => n + i.quantity, 0)} productos. Lo que agregues se suma.
          </Typography>
        )}
        <Cut />
        {!units && <Typography sx={{ color: "var(--muted)", py: 2 }}>Toca un producto para empezar el pedido.</Typography>}
        {cart.map((item) => (
          <Box key={item.productId} sx={{ display: "flex", alignItems: "center", gap: 1, py: 0.7 }}>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography sx={{ fontWeight: 600, lineHeight: 1.25 }}>{item.name}</Typography>
              <Typography className="cifra" sx={{ color: "var(--muted)" }}>{formatPrice(item.price * item.quantity)}</Typography>
            </Box>
            <Box sx={{ display: "flex", alignItems: "center", bgcolor: "var(--sunk)", borderRadius: "10px" }}>
              <IconButton aria-label={`Quitar un ${item.name}`} onClick={() => updateQuantity(item.productId, -1)} sx={{ color: "var(--ink)", width: 40, height: 40 }}>
                {item.quantity === 1 ? <DeleteOutlineIcon fontSize="small" /> : <RemoveIcon fontSize="small" />}
              </IconButton>
              <Typography className="cifra" sx={{ fontWeight: 700, minWidth: 20, textAlign: "center" }}>{item.quantity}</Typography>
              <IconButton aria-label={`Agregar un ${item.name}`} onClick={() => updateQuantity(item.productId, 1)} sx={{ color: "var(--ink)", width: 40, height: 40 }}><AddIcon fontSize="small" /></IconButton>
            </Box>
          </Box>
        ))}
        {units > 0 && (
          <>
            <Cut />
            {(discountAmount > 0 || tipAmount > 0) && <Line label="Subtotal" value={subtotal} />}
            {discountAmount > 0 && <Line label={`Descuento ${discountPercent}%`} value={-discountAmount} color="var(--bad)" />}
            {tipAmount > 0 && <Line label="Propina 10%" value={tipAmount} />}
            <Line label="Total" value={finalTotal} strong />
            {taxRate > 0 && <Typography variant="body2" sx={{ color: "var(--muted)" }}>{taxName} {taxRate}% incluido</Typography>}
            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.5, mt: 1, ml: -1 }}>
              <Button size="small" sx={{ color: "var(--accent)" }} onClick={() => setShowDiscountModal(true)}>{discountPercent ? "Cambiar descuento" : "Descuento"}</Button>
              <Button size="small" sx={{ color: "var(--accent)" }} aria-pressed={includeTip} onClick={() => setIncludeTip(!includeTip)}>{includeTip ? "Quitar propina" : "Propina"}</Button>
              <Button size="small" sx={{ color: "var(--accent)" }} onClick={handlePreviewReceipt}>Pre-cuenta</Button>
              <Button size="small" sx={{ color: "var(--bad)" }} onClick={() => { closeDrawer(); clearCart(); }}>Vaciar</Button>
            </Box>
          </>
        )}
      </Ticket>
    </Board>
  );

  // El color de cada categoría es el mismo de sus productos: sirve de guía.
  const tab = (id: string, name: string, color: string) => {
    const on = activeCategory === id && !isSearching;
    return (
      <Box
        key={id} component="button" aria-pressed={on} onClick={() => handleSelectCategory(id)}
        sx={{ flex: "none", cursor: "pointer", font: "inherit", fontWeight: 700, minHeight: 44, px: 2, borderRadius: "10px", border: "3px solid", ...(id ? { bgcolor: color, color: TINT_INK, borderColor: on ? "#4b1248" : color } : { bgcolor: "var(--panel)", color: "var(--ink)", borderColor: on ? "var(--accent)" : "var(--panel)" }) }}
      >
        {name}
      </Box>
    );
  };

  return (
    <Box sx={{ display: "flex", height: "100%", bgcolor: "var(--bg)", color: "var(--ink)" }}>
      <Box sx={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
        <Box sx={{ p: { xs: 2, md: 3 }, pb: { xs: 1.5, md: 1.5 }, display: "grid", gap: 1.5 }}>
          <Box sx={{ display: "flex", alignItems: "center", bgcolor: "var(--panel)", borderRadius: "10px", px: 1.5, minHeight: 48, border: "2px solid", borderColor: isSearching ? "var(--accent)" : "transparent" }}>
            <SearchIcon sx={{ color: "var(--muted)", mr: 1 }} />
            <InputBase placeholder="Buscar producto" inputProps={{ "aria-label": "Buscar producto" }} value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} fullWidth sx={{ fontSize: "1rem" }} />
            {isSearching && <IconButton aria-label="Borrar búsqueda" onClick={() => setSearchQuery("")}><CloseIcon fontSize="small" /></IconButton>}
          </Box>
          {CATEGORIES.length > 1 && (
            <Box sx={{ display: "flex", gap: 1, overflowX: "auto", mx: { xs: -2, md: 0 }, px: { xs: 2, md: 0 }, scrollbarWidth: "none" }}>
              {tab("", "Todo", "")}
              {CATEGORIES.map((c, i) => tab(c.id, c.name, tint(i)))}
            </Box>
          )}
        </Box>

        <Box sx={{ flex: 1, overflowY: "auto", px: { xs: 2, md: 3 }, pb: { xs: 12, md: 3 } }}>
          {!MENU.length && <Empty title="Aún no hay productos">{currentUser.role === "admin" ? "Agrégalos en Ajustes, en la pestaña Menú." : "Pídele al administrador que cargue el menú."}</Empty>}
          {!!MENU.length && !groups.length && <Empty title={`Nada coincide con "${searchQuery}"`}>Revisa cómo está escrito o borra la búsqueda.</Empty>}
          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", sm: "repeat(auto-fill, minmax(176px, 1fr))" }, gap: 1.2 }}>
            {groups.flatMap((g) => g.products.map((product) => {
                  const inCart = cart.find((i) => i.productId === product.id);
                  return (
                    <Box
                      key={product.id} component="button" onClick={() => addToCart(product)}
                      aria-label={`${product.name}, ${formatPrice(product.price)}${inCart ? `, ${inCart.quantity} en el pedido` : ""}`}
                      sx={{
                        position: "relative", border: 0, cursor: "pointer", font: "inherit", textAlign: "left", color: TINT_INK, bgcolor: g.color, borderRadius: "12px", overflow: "hidden",
                        minHeight: 116, p: 0, display: "flex", flexDirection: "column", boxShadow: inCart ? "inset 0 0 0 3px #4b1248" : "none", transition: "filter .12s", "&:active": { filter: "brightness(.92)" },
                      }}
                    >
                      {product.image && <Box component="img" src={product.image} alt="" loading="lazy" sx={{ width: "100%", height: 96, objectFit: "cover", display: "block" }} />}
                      <Box sx={{ p: 1.5, flex: 1, width: "100%", display: "flex", flexDirection: "column" }}>
                        <Typography component="span" sx={{ fontWeight: 700, fontSize: "1.05rem", lineHeight: 1.2 }}>{product.name}</Typography>
                        {product.description && <Typography component="span" sx={{ fontSize: "0.85rem", lineHeight: 1.3, mt: 0.4, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{product.description}</Typography>}
                        <Typography component="span" className="cifra" sx={{ fontWeight: 700, fontSize: "1.2rem", mt: "auto", pt: 1 }}>{formatPrice(product.price)}</Typography>
                      </Box>
                      {inCart && (
                        <Box className="cifra" sx={{ position: "absolute", bottom: 10, right: 10, minWidth: 34, height: 34, px: 0.8, borderRadius: "10px", bgcolor: "#4b1248", color: "#fff", fontWeight: 700, display: "grid", placeItems: "center" }}>{inCart.quantity}</Box>
                      )}
                    </Box>
                  );
            }))}
          </Box>
        </Box>
      </Box>

      <Box sx={{ width: { md: 340, lg: 380 }, flexShrink: 0, display: { xs: "none", md: "block" } }}>{renderOrder()}</Box>

      {units > 0 && (
        <Box
          component="button" onClick={() => setMobileCartDrawerOpen(true)}
          sx={{ display: { xs: "flex", md: "none" }, position: "fixed", left: 12, right: 12, bottom: 76, zIndex: 1100, border: 0, cursor: "pointer", font: "inherit", minHeight: 60, px: 2, borderRadius: "14px", alignItems: "center", gap: 1.5, bgcolor: "#4b1248", color: "#fff" }}
        >
          <Box className="cifra" sx={{ minWidth: 34, height: 34, borderRadius: "10px", bgcolor: "#ffc629", color: "#2a0f2e", fontWeight: 700, display: "grid", placeItems: "center" }}>{units}</Box>
          <Typography component="span" sx={{ fontWeight: 700, fontSize: "1.05rem" }}>Ver pedido</Typography>
          <Typography component="span" className="cifra" sx={{ fontWeight: 700, fontSize: "1.3rem", ml: "auto" }}>{formatPrice(finalTotal)}</Typography>
        </Box>
      )}
      <Drawer anchor="bottom" open={mobileCartDrawerOpen} onClose={closeDrawer} PaperProps={{ sx: { maxHeight: "92dvh", bgcolor: "var(--board)", borderRadius: "18px 18px 0 0" } }}>
        {renderOrder(true)}
      </Drawer>

      {/* ═══════ MODAL SELECCIONAR MESA (SALÓN PRINCIPAL) ═══════ */}
      <Dialog
        open={showTableModal}
        onClose={() => setShowTableModal(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={{
          sx: {
            bgcolor: "var(--panel)",
            color: "var(--ink)",
            border: "1px solid var(--line-strong)",
            borderRadius: "18px",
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
          Elegir mesa
        </DialogTitle>
        <DialogContent sx={{ pt: 2.5, bgcolor: "var(--panel)" }}>
          {zones.map((zone) => (
            <Box key={zone} component="section" aria-label={zone} sx={{ mb: 2 }}>
              {zones.length > 1 && <Typography component="h3" variant="h6" sx={{ mt: 1 }}>{zone}</Typography>}
              <Box sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(3, minmax(0, 1fr))", sm: "repeat(4, minmax(0, 1fr))" }, gap: 2, pt: 1 }}>
                {tables.filter((t) => t.zone === zone).map((table) => {
                  const busy = !!activeTablesMap[table.id];
                  return (
                    <Box
                      key={table.id} component="button" aria-label={`${table.name}, ${busy ? "ocupada" : "libre"}`}
                      onClick={() => {
                        if (cart.length > 0) dispatchOrderToTable(table);
                        else { setSelectedTable(table); setShowTableModal(false); }
                      }}
                      sx={{ position: "relative", containerType: "inline-size", aspectRatio: "1", border: 0, p: 0, bgcolor: "transparent", font: "inherit", cursor: "pointer", borderRadius: "16px", color: busy ? "var(--on-brand)" : "var(--ink)" }}
                    >
                      <TableTop busy={busy} />
                      <Box sx={{ position: "absolute", inset: "13%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
                        <Typography component="span" className="cifra" sx={tableText(table.name)}>{tableText.label(table.name)}</Typography>
                        <Typography component="span" sx={{ fontSize: "0.8rem", fontWeight: 600 }}>{busy ? "Se suma" : "Libre"}</Typography>
                      </Box>
                    </Box>
                  );
                })}
              </Box>
            </Box>
          ))}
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
            gap: 1,
          }}
        >
          <LocalOfferIcon sx={{ color: "var(--accent)" }} /> Descuento
        </DialogTitle>
        <DialogContent sx={{ pt: 2.5, bgcolor: "var(--panel)" }}>
          <Typography variant="body2" sx={{ color: "var(--muted)", mb: 2 }}>
            Selecciona un porcentaje de descuento para aplicar al total de la cuenta:
          </Typography>

          <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mb: 2 }}>
            {[0, 5, 10, 15, 20].map((pct) => (
              <Chip
                key={pct}
                label={pct === 0 ? "Sin descuento" : `${pct}%`}
                onClick={() => {
                  setDiscountPercent(pct);
                  setShowDiscountModal(false);
                }}
                sx={{
                  bgcolor:
                    discountPercent === pct
                      ? "var(--accent)"
                      : "var(--line)",
                  color: discountPercent === pct ? "var(--on-accent)" : "var(--ink)",
                  fontWeight: 800,
                  fontSize: "0.82rem",
                  py: 1.8,
                  px: 1,
                  borderRadius: "16px",
                  cursor: "pointer",
                  border: "1px solid var(--line-strong)",
                  "&:hover": { bgcolor: "var(--accent)", color: "var(--on-accent)" },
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
          discount={discountAmount}
          tip={tipAmount}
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
              bgcolor: "var(--panel)",
              color: "var(--ink)",
              borderRadius: "20px",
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
              justifyContent: "space-between",
            }}
          >
            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              <DeliveryDiningIcon sx={{ color: "var(--accent)", fontSize: 24 }} />
              <Box>
                <Typography variant="subtitle1" fontWeight={800} color="var(--ink)">
                  Datos del domicilio
                </Typography>
                <Typography variant="caption" sx={{ color: "var(--muted)", display: "block" }}>
                  El cliente quedará guardado automáticamente en el directorio
                </Typography>
              </Box>
            </Box>
            <IconButton size="small" onClick={() => setShowDeliveryModal(false)} sx={{ color: "var(--muted)" }}>
              <CloseIcon sx={{ fontSize: 18 }} />
            </IconButton>
          </DialogTitle>

          <DialogContent sx={{ pt: 2.5, bgcolor: "var(--panel)" }}>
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
                  startAdornment: <PhoneIcon sx={{ color: "var(--ok)", fontSize: 18, mr: 1 }} />,
                }}
                sx={{
                  bgcolor: "var(--sunk)",
                  borderRadius: "12px",
                  input: { color: "var(--ink)" },
                  label: { color: "var(--muted)" },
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
                    bgcolor: "var(--line)",
                    border: "1px solid var(--accent)",
                    borderRadius: "12px",
                    zIndex: 20,
                    maxHeight: 180,
                    overflowY: "auto",
                    mt: 0.5,
                    p: 0.5,
                    
                  }}
                >
                  <Typography variant="caption" sx={{ color: "var(--accent)", px: 1, py: 0.5, display: "block", fontWeight: 700 }}>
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
                        "&:hover": { bgcolor: "var(--accent-soft)" },
                      }}
                    >
                      <Typography variant="body2" fontWeight={800} color="var(--ink)">
                        {c.name} • {c.phone}
                      </Typography>
                      <Typography variant="caption" sx={{ color: "var(--muted)" }}>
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
                startAdornment: <PersonIcon sx={{ color: "var(--accent)", fontSize: 18, mr: 1 }} />,
              }}
              sx={{
                mb: 2,
                bgcolor: "var(--sunk)",
                borderRadius: "12px",
                input: { color: "var(--ink)" },
                label: { color: "var(--muted)" },
              }}
            />

            {/* Dirección */}
            <TextField
              fullWidth
              size="small"
              label="Dirección de entrega"
              placeholder="Ej: Carrera 9 # 18N-45 Apto 301"
              value={custAddress}
              onChange={(e) => setCustAddress(e.target.value)}
              InputProps={{
                startAdornment: <LocationOnIcon sx={{ color: "var(--bad)", fontSize: 18, mr: 1 }} />,
              }}
              sx={{
                mb: 2,
                bgcolor: "var(--sunk)",
                borderRadius: "12px",
                input: { color: "var(--ink)" },
                label: { color: "var(--muted)" },
              }}
            />

            {/* Barrio */}
            <Box sx={{ mb: 2 }}>
              <Typography variant="caption" sx={{ color: "var(--muted)", display: "block", mb: 0.8, fontWeight: 700 }}>
                Barrio:
              </Typography>
              <Box sx={{ display: "flex", gap: 0.8, flexWrap: "wrap", mb: 1 }}>
                {[...new Set(getCustomers().map((c) => c.neighborhood).filter(Boolean))].slice(0, 6).map((b) => (
                  <Chip
                    key={b}
                    label={b}
                    size="small"
                    onClick={() => setCustNeighborhood(b)}
                    sx={{
                      bgcolor: custNeighborhood === b ? "var(--accent)" : "var(--sunk)",
                      color: custNeighborhood === b ? "var(--on-accent)" : "var(--ink)",
                      fontWeight: 700,
                      fontSize: "0.82rem",
                      cursor: "pointer",
                      border: custNeighborhood === b ? "none" : "1px solid var(--line-strong)",
                    }}
                  />
                ))}
              </Box>
              <TextField
                fullWidth
                size="small"
                placeholder="Escribe el barrio"
                value={custNeighborhood}
                onChange={(e) => setCustNeighborhood(e.target.value)}
                sx={{
                  bgcolor: "var(--sunk)",
                  borderRadius: "12px",
                  input: { color: "var(--ink)", fontSize: "0.85rem" },
                }}
              />
            </Box>

            {/* Costo de Domicilio */}
            <Box sx={{ mb: 2 }}>
              <Typography variant="caption" sx={{ color: "var(--muted)", display: "block", mb: 0.8, fontWeight: 700 }}>
                Valor del domicilio
              </Typography>
              <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
                {deliveryFees.map((fee) => ({ fee, label: fee ? formatPrice(fee) : "Gratis" })).map((f) => (
                  <Chip
                    key={f.fee}
                    label={f.label}
                    size="small"
                    onClick={() => setDeliveryFee(f.fee)}
                    sx={{
                      bgcolor: deliveryFee === f.fee ? "var(--info)" : "var(--sunk)",
                      color: deliveryFee === f.fee ? "var(--on-accent)" : "var(--ink)",
                      fontWeight: 800,
                      fontSize: "0.82rem",
                      cursor: "pointer",
                      border: deliveryFee === f.fee ? "none" : "1px solid var(--line-strong)",
                    }}
                  />
                ))}
              </Box>
            </Box>

            {/* Método de Pago */}
            <Box sx={{ mb: 2 }}>
              <Typography variant="caption" sx={{ color: "var(--muted)", display: "block", mb: 0.8, fontWeight: 700 }}>
                Medio de pago
              </Typography>
              <Box sx={{ display: "flex", gap: 0.8, flexWrap: "wrap" }}>
                {(paymentMethods as PaymentMethod[]).map((id) => ({ id, label: METHODS[id].label })).map((p) => (
                  <Chip
                    key={p.id}
                    label={p.label}
                    size="small"
                    onClick={() => setDeliveryPaymentMethod(p.id)}
                    sx={{
                      bgcolor: deliveryPaymentMethod === p.id ? "var(--accent)" : "var(--sunk)",
                      color: deliveryPaymentMethod === p.id ? "var(--on-accent)" : "var(--ink)",
                      fontWeight: 800,
                      fontSize: "0.82rem",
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
              label="Notas (opcional)"
              placeholder="Ej.: llevar cambio, llamar al llegar"
              value={custNotes}
              onChange={(e) => setCustNotes(e.target.value)}
              sx={{
                mb: 2,
                bgcolor: "var(--sunk)",
                borderRadius: "12px",
                input: { color: "var(--ink)" },
                label: { color: "var(--muted)" },
              }}
            />

            {/* Resumen Total */}
            <Box
              sx={{
                bgcolor: "var(--sunk)",
                p: 1.5,
                borderRadius: "14px",
                border: "1px solid var(--accent)",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <Box>
                <Typography variant="caption" sx={{ color: "var(--muted)", display: "block" }}>
                  Subtotal: {formatPrice(subtotal)} • Domicilio: {formatPrice(deliveryFee)}
                </Typography>
                <Typography variant="body2" fontWeight={800} color="var(--ink)">
                  Total a cobrar
                </Typography>
              </Box>
              <Typography variant="h5" fontWeight={800} sx={{ color: "var(--ok)" }}>
                {formatPrice(subtotal + (Number(deliveryFee) || 0))}
              </Typography>
            </Box>
          </DialogContent>

          <DialogActions sx={{ p: 2.2, bgcolor: "var(--panel)", borderTop: "1px solid var(--line-strong)" }}>
            <Button onClick={() => setShowDeliveryModal(false)} sx={{ color: "var(--muted)", fontWeight: 700, textTransform: "none" }}>
              Cancelar
            </Button>
            <Button
              variant="contained"
              onClick={handleConfirmDelivery}
              startIcon={<DeliveryDiningIcon />}
              sx={{
                bgcolor: "var(--accent)",
                color: "var(--on-accent)",
                fontWeight: 800,
                fontSize: "0.88rem",
                borderRadius: "12px",
                textTransform: "none",
                px: 2.5,
                py: 0.9,
                
                "&:hover": { bgcolor: "var(--accent)" },
              }}
            >
              Guardar domicilio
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
            bgcolor: "var(--panel)",
            color: "var(--ok)",
            border: "1px solid var(--ok)",
            fontWeight: 700,
          }}
        >
          {toastMessage}
        </Alert>
      </Snackbar>
    </Box>
  );
}
