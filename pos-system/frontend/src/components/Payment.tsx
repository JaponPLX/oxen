// Cobro: medio de pago, efectivo recibido y cambio.
import React, { useState } from "react";
import { Alert, Box, Button, Chip, Dialog, DialogContent, DialogTitle, IconButton, TextField, Typography } from "@mui/material";
import AccountBalanceIcon from "@mui/icons-material/AccountBalance";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CloseIcon from "@mui/icons-material/Close";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import MoneyIcon from "@mui/icons-material/Money";
import PhoneAndroidIcon from "@mui/icons-material/PhoneAndroid";
import PrintIcon from "@mui/icons-material/Print";
import QrCode2Icon from "@mui/icons-material/QrCode2";
import { formatPrice, moneyText, parseMoney } from "../data/menu";
import { getBusiness } from "../data/session";
import { generateOrderId, getActiveTableOrders, getCurrentUser, Order, OrderItem, PaymentMethod, saveOrder } from "../data/store";
import ReceiptModal from "./ReceiptModal";

export const METHODS: Record<PaymentMethod, { label: string; icon: React.ElementType }> = {
  efectivo: { label: "Efectivo", icon: MoneyIcon },
  tarjeta: { label: "Tarjeta", icon: CreditCardIcon },
  datafono: { label: "Datáfono", icon: CreditCardIcon },
  bancolombia: { label: "Bancolombia QR", icon: QrCode2Icon },
  nequi: { label: "Nequi", icon: PhoneAndroidIcon },
  daviplata: { label: "Daviplata", icon: PhoneAndroidIcon },
  transferencia: { label: "Transferencia", icon: AccountBalanceIcon },
};
/** Billetes comunes de cada moneda. */
const NOTES: Record<string, number[]> = { COP: [20000, 50000, 100000], GBP: [1000, 2000, 5000], EUR: [1000, 2000, 5000] };

interface PaymentProps {
  cart: OrderItem[];
  total: number;
  discount?: number;
  tip?: number;
  tableNumber?: number;
  tableName?: string;
  /** Se está cobrando una mesa abierta: si otro equipo ya la cobró, no se cobra de nuevo. */
  fromTable?: boolean;
  onClose: () => void;
  onComplete: () => void;
}

export default function Payment({ cart, total, discount = 0, tip = 0, tableNumber, tableName, fromTable, onClose, onComplete }: PaymentProps) {
  const { paymentMethods, currency } = getBusiness();
  const [method, setMethod] = useState<PaymentMethod>(paymentMethods[0] as PaymentMethod);
  const [received, setReceived] = useState("");
  const [done, setDone] = useState<Order | null>(null);
  const [error, setError] = useState("");
  const [showReceipt, setShowReceipt] = useState(false);

  const cash = method === "efectivo";
  const paid = parseMoney(received) ?? 0;
  const change = cash ? Math.max(0, paid - total) : 0;

  const handlePay = () => {
    if (fromTable && tableNumber && !getActiveTableOrders()[tableNumber]) {
      setError("Esta mesa ya se cobró desde otro equipo.");
      return;
    }
    const order: Order = {
      id: generateOrderId(),
      items: cart, total, discount, tip,
      paymentMethod: method,
      amountPaid: cash ? paid : total,
      change,
      timestamp: new Date().toISOString(),
      tableNumber,
      tableName: tableName || (tableNumber ? `Mesa ${tableNumber}` : undefined),
      status: "completed",
      soldBy: getCurrentUser().name,
    };
    saveOrder(order, !!fromTable);
    setDone(order);
  };

  if (done) {
    return (
      <>
        <Dialog open fullWidth maxWidth="xs">
          <DialogContent sx={{ textAlign: "center", py: 4 }}>
            <CheckCircleIcon sx={{ fontSize: 60, color: "var(--ok)" }} />
            <Typography variant="h5" fontWeight={800}>Cobro registrado</Typography>
            <Typography sx={{ color: "var(--muted)", mb: 2 }}>{formatPrice(total)} · {METHODS[method].label}</Typography>
            {change > 0 && (
              <Box sx={{ bgcolor: "var(--ok-soft)", borderRadius: 2, p: 1.5, mb: 2 }}>
                <Typography variant="body2">Cambio a entregar</Typography>
                <Typography variant="h4" fontWeight={800} sx={{ color: "var(--ok)" }}>{formatPrice(change)}</Typography>
              </Box>
            )}
            <Box sx={{ display: "flex", gap: 1.2 }}>
              <Button fullWidth variant="outlined" startIcon={<PrintIcon />} onClick={() => setShowReceipt(true)} sx={{ textTransform: "none", fontWeight: 800 }}>Ver recibo</Button>
              <Button fullWidth variant="contained" onClick={onComplete} sx={{ textTransform: "none", fontWeight: 800 }}>Listo</Button>
            </Box>
          </DialogContent>
        </Dialog>
        {showReceipt && (
          <ReceiptModal open onClose={() => setShowReceipt(false)} data={{
            orderId: done.id, timestamp: done.timestamp, tableName: done.tableName || "Mostrador", soldBy: done.soldBy, items: done.items,
            subtotal: total + discount - tip, discount, tip, total, paymentMethod: done.paymentMethod, amountPaid: done.amountPaid, change: done.change, type: "factura",
          }} />
        )}
      </>
    );
  }

  return (
    <Dialog open onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
        <Typography component="span" variant="h6" fontWeight={800}>Cobrar</Typography>
        {tableName && <Chip size="small" label={tableName} />}
        <Box sx={{ flex: 1 }} />
        <Typography component="span" variant="h5" fontWeight={800} sx={{ color: "var(--accent)" }}>{formatPrice(total)}</Typography>
        <IconButton aria-label="Cerrar" onClick={onClose}><CloseIcon /></IconButton>
      </DialogTitle>
      <DialogContent>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        <Box sx={{ mb: 2, maxHeight: 110, overflowY: "auto" }}>
          {cart.map((i) => (
            <Box key={i.productId} sx={{ display: "flex", justifyContent: "space-between", fontSize: "0.85rem", py: 0.2 }}>
              <span>{i.quantity} × {i.name}</span><strong>{formatPrice(i.price * i.quantity)}</strong>
            </Box>
          ))}
        </Box>
        <Typography variant="body2" fontWeight={700} sx={{ mb: 1 }}>Medio de pago</Typography>
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(2, 1fr)", sm: "repeat(3, 1fr)" }, gap: 1.2, mb: 2.5 }}>
          {(paymentMethods as PaymentMethod[]).map((m) => {
            const { label, icon: Icon } = METHODS[m];
            const on = m === method;
            return (
              <Button key={m} onClick={() => setMethod(m)} aria-pressed={on} startIcon={<Icon />}
                sx={{ py: 1.4, textTransform: "none", fontWeight: 800, color: on ? "var(--accent)" : "var(--ink)", bgcolor: on ? "var(--accent-soft)" : "var(--sunk)", border: `2px solid ${on ? "var(--accent)" : "var(--line)"}` }}>
                {label}
              </Button>
            );
          })}
        </Box>
        {cash && (
          <Box sx={{ bgcolor: "var(--sunk)", p: 2, borderRadius: 3, mb: 2 }}>
            <Box sx={{ display: "flex", gap: 1, mb: 1.5, flexWrap: "wrap" }}>
              <Chip label="Exacto" color="primary" variant="outlined" onClick={() => setReceived(moneyText(total))} />
              {(NOTES[currency] ?? []).filter((n) => n >= total).map((n) => <Chip key={n} label={formatPrice(n)} onClick={() => setReceived(moneyText(n))} />)}
            </Box>
            <TextField fullWidth autoFocus label="Efectivo recibido" value={received} onChange={(e) => setReceived(e.target.value)} inputProps={{ inputMode: "decimal" }} />
            <Box sx={{ display: "flex", justifyContent: "space-between", mt: 1.5 }}>
              <Typography>{paid < total ? "Falta" : "Cambio"}</Typography>
              <Typography fontWeight={800} sx={{ color: paid < total ? "var(--warn)" : "var(--ok)" }}>{formatPrice(Math.abs(paid - total))}</Typography>
            </Box>
          </Box>
        )}
        <Button fullWidth size="large" variant="contained" disabled={cash && paid < total} onClick={handlePay} sx={{ textTransform: "none", fontWeight: 800 }}>
          Confirmar cobro
        </Button>
      </DialogContent>
    </Dialog>
  );
}
