// src/components/Mesas.tsx
// Control de mesas con diseño moderno ultra-sleek, pre-cuenta y cobro directo
import React, { useEffect, useState } from "react";
import {
  Box,
  Drawer,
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
  useMediaQuery,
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
  getTables,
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
import { formatPrice, moneyText, parseMoney } from "../data/menu";
import { getBusiness } from "../data/session";
import { getVersion } from "../data/sync";
import { useClock, useStoreVersion } from "../data/useStore";
import Payment, { METHODS } from "./Payment";
import { COLS, zonesOf } from "../data/plano";
import OrganizarMesas, { isOrganizing, startOrganizing } from "./OrganizarMesas";
import { Board, boardMain, boardSide, Cut, Line, Page, TableTop, tableText, Ticket, ZoneTab } from "./ui";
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
  useStoreVersion();
  useClock();
  const wide = useMediaQuery("(min-width:900px)");
  const RESTAURANT_TABLES = getTables();
  const { paymentMethods, deliveryFees } = getBusiness();
  const activeTableOrders = getActiveTableOrders();
  const [detailTable, setDetailTable] = useState<{
    info: TableInfo;
    order: TableOrder;
  } | null>(null);

  // Si otro equipo cambia o cobra la mesa que está abierta en pantalla, se muestra lo actual.
  const version = getVersion();
  useEffect(() => {
    setDetailTable((d) => {
      const order = d && getActiveTableOrders()[d.info.id];
      return order ? { info: d.info, order } : null;
    });
  }, [version]);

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
  const [deliveryCustNeighborhood, setDeliveryCustNeighborhood] = useState("");
  const [deliveryCustNotes, setDeliveryCustNotes] = useState("");
  const [deliveryFee, setDeliveryFee] = useState(moneyText(deliveryFees[0] ?? 0));
  const [deliveryPayMethod, setDeliveryPayMethod] = useState<PaymentMethod>(paymentMethods[0] as PaymentMethod);
  const [customerSearchQuery, setCustomerSearchQuery] = useState("");

  const [mergeModal, setMergeModal] = useState<{
    open: boolean;
    sourceTableId: number;
    targetTableId: number;
  } | null>(null);

  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [organizing, setOrganizing] = useState(() => currentUser.isOwner && isOrganizing());
  const [onlyZone, setOnlyZone] = useState("");

  const customersList = getCustomers();

  const handleSelectCustomerForDelivery = (cust: Customer) => {
    setDeliveryCustName(cust.name);
    setDeliveryCustPhone(cust.phone);
    setDeliveryCustAddress(cust.address);
    setDeliveryCustNeighborhood(cust.neighborhood || "");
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
      deliveryFee: parseMoney(deliveryFee) ?? 0,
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
      setDeliveryCustNeighborhood("");
      setDeliveryCustNotes("");
      setDeliveryFee(moneyText(deliveryFees[0] ?? 0));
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
    onRefresh();
  };

  const occupiedCount = Object.keys(activeTableOrders).length;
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
    if (mins < 1) return "un momento";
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
      alert("Permiso denegado: solo un administrador puede anular una mesa.");
      return;
    }
    if (window.confirm("¿Seguro que deseas cancelar y liberar esta mesa?")) {
      clearTableOrder(tableId);
      setDetailTable(null);
      reloadTables();
    }
  };


  const openTables = RESTAURANT_TABLES.filter((t) => activeTableOrders[t.id]);
  const otherFree = (id: number) => RESTAURANT_TABLES.find((t) => !activeTableOrders[t.id] && t.id !== id);

  const renderTicket = (drawer = false) => {
    if (!detailTable) {
      return (
        <Board>
          <Ticket title="Todas las mesas" note={occupiedCount ? "Toca una mesa para ver su cuenta" : "Toca una mesa para tomar un pedido"}>
            <Cut />
            <Line label="Mesas ocupadas" value={`${occupiedCount} de ${RESTAURANT_TABLES.length}`} />
            <Line label="Por cobrar" value={totalSalonBalance} strong />
          </Ticket>
        </Board>
      );
    }
    const { info, order } = detailTable;
    const total = calculateTableTotal(order);
    const others = openTables.filter((t) => t.id !== info.id);
    const free = otherFree(info.id);
    return (
      <Board
        drawer={drawer}
        actions={
          <>
            <Button size="large" sx={boardMain} onClick={() => { setDetailTable(null); setPayingTable({ info, order }); }}>Cobrar {formatPrice(total)}</Button>
            <Button sx={{ ...boardSide, minHeight: 46 }} onClick={() => { setDetailTable(null); onOpenTableOrder(info); }}>Agregar productos</Button>
            <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1 }}>
              <Button sx={boardSide} onClick={() => handleOpenPreReceipt(info, order)}>Pre-cuenta</Button>
              <Button sx={boardSide} disabled={RESTAURANT_TABLES.length < 2}
                onClick={() => setMoveModal({ open: true, fromTableId: info.id, toTableId: (free ?? RESTAURANT_TABLES.find((t) => t.id !== info.id)!).id })}>Cambiar de mesa</Button>
              <Button sx={boardSide} disabled={!others.length} onClick={() => setMergeModal({ open: true, sourceTableId: info.id, targetTableId: others[0].id })}>Unir con otra</Button>
              <Button sx={boardSide} onClick={() => setDeliveryModal({ open: true, tableId: info.id })}>Pasar a domicilio</Button>
            </Box>
            {currentUser.role === "admin" && (
              <Button sx={{ color: "#ffb3c1" }} onClick={() => handleCancelTableOrder(info.id)}>Anular la mesa</Button>
            )}
          </>
        }
      >
        <Ticket title={info.name} note={`${order.openedBy || "Caja"}, hace ${formatElapsed(order.openedAt)}`}>
          <Cut />
          {order.items.map((i) => (
            <Box key={i.productId} sx={{ display: "flex", gap: 1.2, py: 0.6 }}>
              <Typography className="cifra" sx={{ fontWeight: 700, minWidth: 22 }}>{i.quantity}</Typography>
              <Typography sx={{ flex: 1 }}>{i.name}</Typography>
              <Typography className="cifra" sx={{ fontWeight: 600 }}>{formatPrice(i.price * i.quantity)}</Typography>
            </Box>
          ))}
          {order.notes && <Typography variant="body2" sx={{ mt: 1, p: 1, bgcolor: "var(--warn-soft)", color: "var(--warn)", borderRadius: "6px" }}>{order.notes}</Typography>}
          <Cut />
          <Line label="Total" value={total} strong />
        </Ticket>
      </Board>
    );
  };

  const zones = zonesOf(RESTAURANT_TABLES as { zone: string }[]);
  const shownZone = zones.includes(onlyZone) ? onlyZone : "";

  /** En pantallas grandes cada mesa sale en su lugar del plano; en el celular, en orden y más grandes. */
  const renderZone = (tables: TableInfo[]) => {
    const placed = wide && tables.every((t) => t.col !== undefined);
    const left = Math.min(...tables.map((t) => t.col ?? 0)), top = Math.min(...tables.map((t) => t.row ?? 0));
    const cols = Math.min(COLS, Math.max(4, ...tables.map((t) => (t.col ?? 0) - left + 1)));
    return (
      <Box sx={{
        display: "grid", gap: { xs: 1.5, md: 2 }, maxWidth: placed ? cols * 200 : 1100,
        gridTemplateColumns: placed ? `repeat(${cols}, minmax(100px, 1fr))` : { xs: `repeat(${RESTAURANT_TABLES.length > 10 ? 3 : 2}, minmax(0, 1fr))`, sm: "repeat(auto-fill, minmax(140px, 1fr))" },
      }}>
        {tables.map((table) => {
          const order = activeTableOrders[table.id];
          const long = order && Date.now() - new Date(order.openedAt).getTime() > 3600_000;
          return (
            <Box
              key={table.id} component="button"
              aria-label={order ? `${table.name}, ocupada, ${formatPrice(calculateTableTotal(order))}` : `${table.name}, libre`}
              onClick={() => (order ? setDetailTable({ info: table, order }) : onOpenTableOrder(table))}
              sx={{
                position: "relative", containerType: "inline-size", aspectRatio: "1", border: 0, p: 0, bgcolor: "transparent", font: "inherit", cursor: "pointer", borderRadius: "20px", color: order ? "var(--on-brand)" : "var(--muted)",
                ...(placed && { gridColumn: table.col! - left + 1, gridRow: table.row! - top + 1 }),
              }}
            >
              <TableTop busy={!!order} selected={detailTable?.info.id === table.id} />
              <Box sx={{ position: "absolute", inset: "13%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "2cqw" }}>
                <Typography component="span" className="cifra" sx={tableText(table.name, !!order)}>{tableText.label(table.name)}</Typography>
                {order ? (
                  <>
                    <Typography component="span" className="cifra" sx={{ fontWeight: 700, fontSize: "clamp(0.8rem, 12.5cqw, 1.15rem)", lineHeight: 1.15 }}>{formatPrice(calculateTableTotal(order))}</Typography>
                    <Typography component="span" sx={{ fontSize: "clamp(0.75rem, 10cqw, 0.9rem)", lineHeight: 1.25, fontWeight: 600, px: 0.8, borderRadius: "6px", ...(long && { bgcolor: "#b81f45", color: "#fff" }) }}>{formatElapsed(order.openedAt)}</Typography>
                  </>
                ) : <Typography component="span" sx={{ fontSize: "clamp(0.78rem, 11cqw, 0.95rem)", fontWeight: 600 }}>Libre</Typography>}
              </Box>
            </Box>
          );
        })}
      </Box>
    );
  };

  if (organizing) return <OrganizarMesas onDone={(message) => { setOrganizing(false); if (message) setToastMsg(message); onRefresh(); }} />;

  return (
    <Box sx={{ display: "flex", height: "100%" }}>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Page title="Mesas" actions={currentUser.isOwner && <Button variant="outlined" onClick={() => { startOrganizing(); setDetailTable(null); setOrganizing(true); }}>Organizar mesas</Button>} note={occupiedCount ? `${occupiedCount} de ${RESTAURANT_TABLES.length} ocupadas, ${formatPrice(totalSalonBalance)} por cobrar` : `${RESTAURANT_TABLES.length} mesas libres`}>
          {zones.length > 1 && (
            <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mb: 2 }}>
              {["", ...zones].map((z) => <ZoneTab key={z} on={shownZone === z} onClick={() => setOnlyZone(z)}>{z || "Todas"}</ZoneTab>)}
            </Box>
          )}
          {zones.filter((z) => !shownZone || z === shownZone).map((z) => (
            <Box key={z} component="section" aria-label={z} sx={{ mb: 4 }}>
              {zones.length > 1 && <Typography component="h2" variant="h6" sx={{ mb: 1 }}>{z}</Typography>}
              {renderZone(RESTAURANT_TABLES.filter((t) => t.zone === z))}
            </Box>
          ))}
        </Page>
      </Box>
      {wide
        ? <Box sx={{ width: 360, flexShrink: 0 }}>{renderTicket()}</Box>
        : (
          <Drawer anchor="bottom" open={!!detailTable} onClose={() => setDetailTable(null)} PaperProps={{ sx: { maxHeight: "92dvh", bgcolor: "var(--board)", borderRadius: "18px 18px 0 0" } }}>
            {detailTable && renderTicket(true)}
          </Drawer>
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
              bgcolor: "var(--panel)",
              color: "var(--ink)",
              borderRadius: "18px",
              border: "1px solid var(--line-strong)",
            },
          }}
        >
          <DialogTitle sx={{ bgcolor: "var(--sunk)", fontWeight: 800, color: "var(--ink)", display: "flex", alignItems: "center", gap: 1 }}>
            <SwapHorizIcon sx={{ color: "var(--accent)" }} />
            Cambiar de mesa
          </DialogTitle>
          <DialogContent sx={{ pt: 2.5, bgcolor: "var(--panel)" }}>
            <Typography variant="body2" sx={{ color: "var(--muted)", mb: 2 }}>
              Traslade la comanda activa a otra mesa del salón. Si la mesa destino tiene comanda, los productos se unirán.
            </Typography>

            {/* Mesa Origen */}
            <FormControl fullWidth size="small" sx={{ mb: 2 }}>
              <InputLabel sx={{ color: "var(--muted)" }}>De</InputLabel>
              <Select
                value={moveModal.fromTableId}
                label="De"
                onChange={(e) => setMoveModal({ ...moveModal, fromTableId: Number(e.target.value) })}
                sx={{
                  bgcolor: "var(--sunk)",
                  color: "var(--ink)",
                  borderRadius: "10px",
                  "& .MuiSvgIcon-root": { color: "var(--muted)" },
                }}
              >
                {RESTAURANT_TABLES.filter((t) => !!activeTableOrders[t.id]).map((t) => (
                  <MenuItem key={t.id} value={t.id}>
                    {t.name} • {activeTableOrders[t.id].items.length} productos ({formatPrice(calculateTableTotal(activeTableOrders[t.id]))})
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            {/* A */}
            <FormControl fullWidth size="small" sx={{ mb: 1 }}>
              <InputLabel sx={{ color: "var(--muted)" }}>A</InputLabel>
              <Select
                value={moveModal.toTableId}
                label="A"
                onChange={(e) => setMoveModal({ ...moveModal, toTableId: Number(e.target.value) })}
                sx={{
                  bgcolor: "var(--sunk)",
                  color: "var(--ink)",
                  borderRadius: "10px",
                  "& .MuiSvgIcon-root": { color: "var(--muted)" },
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
          <DialogActions sx={{ p: 2, bgcolor: "var(--sunk)" }}>
            <Button onClick={() => setMoveModal(null)} sx={{ color: "var(--muted)", textTransform: "none" }}>
              Cancelar
            </Button>
            <Button
              variant="contained"
              onClick={handleConfirmMoveTable}
              startIcon={<SwapHorizIcon />}
              sx={{
                bgcolor: "var(--accent)",
                color: "var(--on-accent)",
                fontWeight: 800,
                borderRadius: "10px",
                textTransform: "none",
                "&:hover": { bgcolor: "var(--accent)" },
              }}
            >
              Cambiar de mesa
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
              bgcolor: "var(--panel)",
              color: "var(--ink)",
              borderRadius: "18px",
              border: "1px solid var(--line-strong)",
            },
          }}
        >
          <DialogTitle sx={{ bgcolor: "var(--sunk)", fontWeight: 800, color: "var(--ink)", display: "flex", alignItems: "center", gap: 1 }}>
            <DeliveryDiningIcon sx={{ color: "var(--info)" }} />
            Convertir Mesa en Pedido a Domicilio
          </DialogTitle>
          <DialogContent sx={{ pt: 2.5, bgcolor: "var(--panel)" }}>
            {/* Resumen de la mesa actual */}
            {activeTableOrders[deliveryModal.tableId] && (
              <Box sx={{ p: 1.5, bgcolor: "var(--sunk)", borderRadius: "12px", mb: 2.5, border: "1px solid var(--line)" }}>
                <Box sx={{ display: "flex", justifyContent: "space-between", mb: 0.5 }}>
                  <Typography variant="subtitle2" fontWeight={800} color="var(--accent)">
                    {RESTAURANT_TABLES.find((t) => t.id === deliveryModal.tableId)?.name || "Mesa"}
                  </Typography>
                  <Typography variant="subtitle2" fontWeight={800} color="var(--ink)">
                    Subtotal: {formatPrice(calculateTableTotal(activeTableOrders[deliveryModal.tableId]))}
                  </Typography>
                </Box>
                <Typography variant="caption" sx={{ color: "var(--muted)" }}>
                  {activeTableOrders[deliveryModal.tableId].items.map((i) => `${i.quantity}x ${i.name}`).join(" • ")}
                </Typography>
              </Box>
            )}

            {/* Búsqueda rápida de clientes registrados */}
            <Box sx={{ mb: 2 }}>
              <Typography variant="caption" sx={{ color: "var(--muted)", fontWeight: 700, display: "block", mb: 0.8 }}>
                Cliente frecuente (opcional)
              </Typography>
              <Box sx={{ display: "flex", gap: 1, overflowX: "auto", pb: 0.8 }}>
                {customersList.slice(0, 5).map((cust) => (
                  <Chip
                    key={cust.id}
                    label={cust.neighborhood ? `${cust.name} (${cust.neighborhood})` : cust.name}
                    onClick={() => handleSelectCustomerForDelivery(cust)}
                    size="small"
                    sx={{
                      bgcolor: "var(--sunk)",
                      color: "var(--info)",
                      border: "1px solid var(--info)",
                      cursor: "pointer",
                      fontSize: "0.82rem",
                      fontWeight: 700,
                      "&:hover": { bgcolor: "var(--info-soft)" },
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
                  startAdornment: <PersonIcon sx={{ color: "var(--muted)", fontSize: 18, mr: 1 }} />,
                }}
                sx={{
                  bgcolor: "var(--sunk)",
                  borderRadius: "10px",
                  input: { color: "var(--ink)" },
                  label: { color: "var(--muted)" },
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
                    startAdornment: <PhoneIcon sx={{ color: "var(--muted)", fontSize: 18, mr: 1 }} />,
                  }}
                  sx={{
                    bgcolor: "var(--sunk)",
                    borderRadius: "10px",
                    input: { color: "var(--ink)" },
                    label: { color: "var(--muted)" },
                  }}
                />

                <TextField
                  fullWidth
                  size="small"
                  label="Barrio"
                  value={deliveryCustNeighborhood}
                  onChange={(e) => setDeliveryCustNeighborhood(e.target.value)}
                  placeholder=""
                  sx={{
                    bgcolor: "var(--sunk)",
                    borderRadius: "10px",
                    input: { color: "var(--ink)" },
                    label: { color: "var(--muted)" },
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
                  startAdornment: <LocationOnIcon sx={{ color: "var(--bad)", fontSize: 18, mr: 1 }} />,
                }}
                sx={{
                  bgcolor: "var(--sunk)",
                  borderRadius: "10px",
                  input: { color: "var(--ink)" },
                  label: { color: "var(--muted)" },
                }}
              />

              <TextField
                fullWidth
                size="small"
                label="Notas / Indicaciones del Domicilio"
                value={deliveryCustNotes}
                onChange={(e) => setDeliveryCustNotes(e.target.value)}
                placeholder="Ej.: sin cebolla, llevar cambio"
                sx={{
                  bgcolor: "var(--sunk)",
                  borderRadius: "10px",
                  input: { color: "var(--ink)" },
                  label: { color: "var(--muted)" },
                }}
              />

              <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1.5, mt: 0.5 }}>
                <TextField
                  fullWidth
                  size="small"
                  label="Costo del domicilio"
                  inputProps={{ inputMode: "decimal" }}
                  value={deliveryFee}
                  onChange={(e) => setDeliveryFee(e.target.value)}
                  sx={{
                    bgcolor: "var(--sunk)",
                    borderRadius: "10px",
                    input: { color: "var(--ink)" },
                    label: { color: "var(--muted)" },
                  }}
                />

                <FormControl fullWidth size="small">
                  <InputLabel sx={{ color: "var(--muted)" }}>Forma de Pago</InputLabel>
                  <Select
                    value={deliveryPayMethod}
                    label="Forma de Pago"
                    onChange={(e) => setDeliveryPayMethod(e.target.value as PaymentMethod)}
                    sx={{
                      bgcolor: "var(--sunk)",
                      color: "var(--ink)",
                      borderRadius: "10px",
                      "& .MuiSvgIcon-root": { color: "var(--muted)" },
                    }}
                  >
                    {(paymentMethods as PaymentMethod[]).map((p) => <MenuItem key={p} value={p}>{METHODS[p].label}</MenuItem>)}
                  </Select>
                </FormControl>
              </Box>

              {/* Total final del domicilio */}
              {activeTableOrders[deliveryModal.tableId] && (
                <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", pt: 1, borderTop: "1px dashed var(--line-strong)" }}>
                  <Typography variant="body2" color="var(--muted)">
                    Total a Cobrar al Cliente:
                  </Typography>
                  <Typography variant="h6" fontWeight={800} color="var(--ok)">
                    {formatPrice(calculateTableTotal(activeTableOrders[deliveryModal.tableId]) + (parseMoney(deliveryFee) ?? 0))}
                  </Typography>
                </Box>
              )}
            </Box>
          </DialogContent>
          <DialogActions sx={{ p: 2, bgcolor: "var(--sunk)" }}>
            <Button onClick={() => setDeliveryModal(null)} sx={{ color: "var(--muted)", textTransform: "none" }}>
              Cancelar
            </Button>
            <Button
              variant="contained"
              onClick={handleConfirmConvertToDelivery}
              startIcon={<DeliveryDiningIcon />}
              sx={{
                bgcolor: "var(--info)",
                color: "var(--on-accent)",
                fontWeight: 800,
                borderRadius: "10px",
                textTransform: "none",
                px: 2,
                "&:hover": { bgcolor: "var(--info)" },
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
              bgcolor: "var(--panel)",
              color: "var(--ink)",
              borderRadius: "18px",
              border: "1px solid var(--line-strong)",
            },
          }}
        >
          <DialogTitle sx={{ bgcolor: "var(--sunk)", fontWeight: 800, color: "var(--ink)", display: "flex", alignItems: "center", gap: 1 }}>
            <CallMergeIcon sx={{ color: "var(--accent)" }} />
            Unir Comandas de Mesas
          </DialogTitle>
          <DialogContent sx={{ pt: 2.5, bgcolor: "var(--panel)" }}>
            <Typography variant="body2" sx={{ color: "var(--muted)", mb: 2 }}>
              Combine los consumos de dos mesas en una sola cuenta. La mesa a unir quedará liberada.
            </Typography>

            <FormControl fullWidth size="small" sx={{ mb: 2 }}>
              <InputLabel sx={{ color: "var(--muted)" }}>Mesa a Unir (Se Liberará)</InputLabel>
              <Select
                value={mergeModal.sourceTableId}
                label="Mesa a Unir (Se Liberará)"
                onChange={(e) => setMergeModal({ ...mergeModal, sourceTableId: Number(e.target.value) })}
                sx={{
                  bgcolor: "var(--sunk)",
                  color: "var(--ink)",
                  borderRadius: "10px",
                  "& .MuiSvgIcon-root": { color: "var(--muted)" },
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
              <InputLabel sx={{ color: "var(--muted)" }}>Mesa Principal Destino</InputLabel>
              <Select
                value={mergeModal.targetTableId}
                label="Mesa Principal Destino"
                onChange={(e) => setMergeModal({ ...mergeModal, targetTableId: Number(e.target.value) })}
                sx={{
                  bgcolor: "var(--sunk)",
                  color: "var(--ink)",
                  borderRadius: "10px",
                  "& .MuiSvgIcon-root": { color: "var(--muted)" },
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
          <DialogActions sx={{ p: 2, bgcolor: "var(--sunk)" }}>
            <Button onClick={() => setMergeModal(null)} sx={{ color: "var(--muted)", textTransform: "none" }}>
              Cancelar
            </Button>
            <Button
              variant="contained"
              onClick={handleConfirmMergeTables}
              startIcon={<CallMergeIcon />}
              sx={{
                bgcolor: "var(--accent)",
                color: "var(--on-accent)",
                fontWeight: 800,
                borderRadius: "10px",
                textTransform: "none",
                "&:hover": { bgcolor: "var(--accent)" },
              }}
            >
              Confirmar Unión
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
            bgcolor: "var(--sunk)",
            color: "var(--ink)",
            border: "1px solid var(--ok)",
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
          fromTable
          onClose={() => setPayingTable(null)}
          onComplete={() => {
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
