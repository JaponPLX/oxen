// src/components/Payment.tsx
// Módulo de cobro moderno con métodos de pago, cambio en efectivo y Facturación Electrónica DIAN
import React, { useState } from "react";
import {
  Box,
  Typography,
  Button,
  TextField,
  Dialog,
  DialogTitle,
  DialogContent,
  Divider,
  Chip,
  IconButton,
  Switch,
  FormControlLabel,
  MenuItem,
  CircularProgress,
} from "@mui/material";
import MoneyIcon from "@mui/icons-material/Money";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import QrCode2Icon from "@mui/icons-material/QrCode2";
import PhoneAndroidIcon from "@mui/icons-material/PhoneAndroid";
import AccountBalanceIcon from "@mui/icons-material/AccountBalance";
import PrintIcon from "@mui/icons-material/Print";
import CloseIcon from "@mui/icons-material/Close";
import VerifiedIcon from "@mui/icons-material/Verified";
import ElectricBoltIcon from "@mui/icons-material/ElectricBolt";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import {
  OrderItem,
  Order,
  generateOrderId,
  generateDianInvoiceNumber,
  generateCUFE,
  saveOrder,
  getCurrentUser,
  PaymentMethod,
  CustomerDianData,
  DianInvoiceData,
} from "../data/store";
import { formatPrice } from "../data/menu";
import { APP_CONFIG } from "../config/env";
import ReceiptModal, { ReceiptData } from "./ReceiptModal";

interface PaymentProps {
  cart: OrderItem[];
  total: number;
  tableNumber?: number;
  tableName?: string;
  onClose: () => void;
  onComplete: () => void;
}

const QUICK_AMOUNTS = [20000, 50000, 100000];

export default function Payment({
  cart,
  total,
  tableNumber,
  tableName,
  onClose,
  onComplete,
}: PaymentProps) {
  const [method, setMethod] = useState<PaymentMethod>("efectivo");
  const [amountPaid, setAmountPaid] = useState<string>("");
  const [completedOrder, setCompletedOrder] = useState<Order | null>(null);
  const [showReceipt, setShowReceipt] = useState(false);

  // Estados de Facturación Electrónica DIAN
  const [isElectronic, setIsElectronic] = useState(false);
  const [docType, setDocType] = useState<"CC" | "NIT" | "CE" | "PP" | "CF">("CC");
  const [docNumber, setDocNumber] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");
  const [isTransmittingDian, setIsTransmittingDian] = useState(false);
  const [dianStepText, setDianStepText] = useState("");

  const paid = Number(amountPaid) || 0;
  const change = method === "efectivo" ? Math.max(0, paid - total) : 0;
  const canPay = method !== "efectivo" || paid >= total;

  // Llenar con datos rápidos de Consumidor Final
  const handleSetConsumidorFinal = () => {
    setDocType("CF");
    setDocNumber("222222222222");
    setCustomerName("Consumidor Final");
    setCustomerEmail("facturacion@oxen.com.co");
    setCustomerPhone("3101234567");
    setCustomerAddress("Popayán, Cauca");
  };

  const handlePay = async () => {
    const user = getCurrentUser();
    const orderId = generateOrderId();
    const nowIso = new Date().toISOString();

    let dianData: DianInvoiceData | undefined = undefined;

    if (isElectronic) {
      // DEMO: simula el flujo de facturación electrónica. No genera XML, no firma y no se conecta con la DIAN.
      setIsTransmittingDian(true);
      setDianStepText("Simulación: preparando factura de demostración...");
      await new Promise((r) => setTimeout(r, 600));

      setDianStepText("Simulación: paso de firma (sin certificado real)...");
      await new Promise((r) => setTimeout(r, 600));

      setDianStepText("Simulación: paso de envío (sin conexión con la DIAN)...");
      await new Promise((r) => setTimeout(r, 700));

      const finalDocType = docType;
      const finalDocNum = docNumber.trim() || "222222222222";
      const finalName = customerName.trim() || "Consumidor Final";
      const finalEmail = customerEmail.trim() || "cliente@oxen.com.co";

      const customer: CustomerDianData = {
        docType: finalDocType,
        docNumber: finalDocNum,
        name: finalName,
        email: finalEmail,
        phone: customerPhone.trim() || "3101234567",
        address: customerAddress.trim() || "Barrio El Recuerdo, Popayán",
        city: "Popayán (Cauca)",
      };

      const dianInvoiceNum = generateDianInvoiceNumber();
      const cufe = generateCUFE(dianInvoiceNum, nowIso, total, finalDocNum);
      const qrCodeUrl = `${APP_CONFIG.dianCatalogUrl}${cufe}`;

      setDianStepText("Simulación terminada. Documento sin validez fiscal");
      await new Promise((r) => setTimeout(r, 500));

      dianData = {
        isElectronic: true,
        dianInvoiceNumber: dianInvoiceNum,
        cufe,
        qrCodeUrl,
        validatedAt: nowIso,
        dianStatus: "PENDIENTE",
        customer,
        trackId: `TRK-${Date.now().toString().slice(-8)}`,
      };

      setIsTransmittingDian(false);
    }

    const order: Order = {
      id: orderId,
      items: cart,
      total,
      paymentMethod: method,
      amountPaid: method === "efectivo" ? paid : total,
      change,
      timestamp: nowIso,
      tableNumber,
      tableName: tableName || (tableNumber ? `Mesa ${tableNumber}` : undefined),
      status: "completed",
      soldBy: user.name,
      dian: dianData,
    };

    saveOrder(order);
    setCompletedOrder(order);
  };

  const handleQuickAmount = (amount: number) => {
    setAmountPaid(String(amount));
  };

  const handleExactAmount = () => {
    setAmountPaid(String(total));
  };

  const receiptData: ReceiptData | null = completedOrder
    ? {
        orderId: completedOrder.id,
        timestamp: completedOrder.timestamp,
        tableName: completedOrder.tableName || "Mostrador",
        soldBy: completedOrder.soldBy,
        items: completedOrder.items,
        subtotal: completedOrder.total,
        total: completedOrder.total,
        paymentMethod: completedOrder.paymentMethod,
        amountPaid: completedOrder.amountPaid,
        change: completedOrder.change,
        type: "factura",
        isElectronic: completedOrder.dian?.isElectronic,
        dianInvoiceNumber: completedOrder.dian?.dianInvoiceNumber,
        cufe: completedOrder.dian?.cufe,
        qrCodeUrl: completedOrder.dian?.qrCodeUrl,
        validatedAt: completedOrder.dian?.validatedAt,
        customer: completedOrder.dian?.customer,
      }
    : null;

  return (
    <>
      <Dialog
        open
        onClose={onClose}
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
        {isTransmittingDian ? (
          /* ═══════ PANTALLA DE TRANSMISIÓN EN VIVO CON LA DIAN ═══════ */
          <Box
            sx={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              p: 6,
              textAlign: "center",
            }}
          >
            <CircularProgress sx={{ color: "#f0b429", mb: 3 }} size={56} thickness={4} />
            <Typography variant="h5" fontWeight={900} sx={{ color: "white", mb: 1 }}>
              Simulación de factura electrónica
            </Typography>
            <Typography variant="body2" sx={{ color: "#69f0ae", fontWeight: 700, mb: 1.5 }}>
              {dianStepText}
            </Typography>
            <Typography variant="caption" sx={{ color: "#888899" }}>
              DEMO • No se transmite nada a la DIAN
            </Typography>
          </Box>
        ) : completedOrder ? (
          /* ═══════ PANTALLA DE PAGO EXITOSO CON SELLO DIAN ═══════ */
          <Box
            sx={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              p: 4.5,
              textAlign: "center",
            }}
          >
            <CheckCircleIcon sx={{ fontSize: 68, color: "#69f0ae", mb: 1.5 }} />
            <Typography variant="h4" fontWeight={900} sx={{ color: "white", mb: 0.5 }}>
              ¡Cobro Exitoso!
            </Typography>
            <Typography variant="body2" sx={{ color: "#888899", mb: 2 }}>
              Orden #{completedOrder.id} registrada en el sistema
            </Typography>

            {/* Sello de Factura Electrónica si aplica */}
            {completedOrder.dian && (
              <Box
                sx={{
                  bgcolor: "rgba(46, 125, 50, 0.15)",
                  border: "1px solid #2e7d32",
                  borderRadius: "14px",
                  p: 2,
                  width: "100%",
                  maxWidth: 420,
                  mb: 2.5,
                  textAlign: "left",
                }}
              >
                <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 0.5 }}>
                  <VerifiedIcon sx={{ color: "#69f0ae", fontSize: 20 }} />
                  <Typography variant="body2" fontWeight={900} sx={{ color: "#69f0ae" }}>
                    DEMO {completedOrder.dian.dianInvoiceNumber} • Sin validez fiscal
                  </Typography>
                </Box>
                <Typography variant="caption" sx={{ color: "#ccc", display: "block" }}>
                  Adquiriente: <strong>{completedOrder.dian.customer.name}</strong> ({completedOrder.dian.customer.docType} {completedOrder.dian.customer.docNumber})
                </Typography>
                <Typography variant="caption" sx={{ color: "#888", display: "block", fontSize: "0.68rem", mt: 0.5, wordBreak: "break-all" }}>
                  Código de demostración: {completedOrder.dian.cufe.slice(0, 48)}...
                </Typography>
              </Box>
            )}

            <Box
              sx={{
                bgcolor: "#1a1a24",
                p: 2,
                borderRadius: "14px",
                width: "100%",
                maxWidth: 420,
                border: "1px solid rgba(255,255,255,0.06)",
                mb: 3,
              }}
            >
              <Box sx={{ display: "flex", justifyContent: "space-between", mb: 0.5 }}>
                <Typography variant="body2" sx={{ color: "#888899" }}>Total Pagado:</Typography>
                <Typography variant="body2" fontWeight={800} color="white">{formatPrice(total)}</Typography>
              </Box>
              <Box sx={{ display: "flex", justifyContent: "space-between", mb: 0.5 }}>
                <Typography variant="body2" sx={{ color: "#888899" }}>Método de Pago:</Typography>
                <Typography variant="body2" fontWeight={800} sx={{ color: "#f0b429", textTransform: "uppercase" }}>
                  {method}
                </Typography>
              </Box>
              {method === "efectivo" && change > 0 && (
                <Box sx={{ display: "flex", justifyContent: "space-between", pt: 0.5, borderTop: "1px solid rgba(255,255,255,0.06)" }}>
                  <Typography variant="body2" fontWeight={700} sx={{ color: "#69f0ae" }}>Cambio a entregar:</Typography>
                  <Typography variant="body1" fontWeight={900} sx={{ color: "#69f0ae" }}>
                    {formatPrice(change)}
                  </Typography>
                </Box>
              )}
            </Box>

            {/* Botones de Acción Posterior */}
            <Box sx={{ display: "flex", gap: 1.5, width: "100%", maxWidth: 420 }}>
              <Button
                fullWidth
                variant="outlined"
                onClick={() => setShowReceipt(true)}
                startIcon={<PrintIcon />}
                sx={{
                  color: "#f0b429",
                  borderColor: "rgba(240,180,41,0.4)",
                  borderRadius: "14px",
                  fontWeight: 800,
                  py: 1.2,
                  textTransform: "none",
                  "&:hover": { borderColor: "#f0b429", bgcolor: "rgba(240,180,41,0.1)" },
                }}
              >
                {completedOrder.dian ? "Imprimir demo de factura" : "Ver / Imprimir Factura"}
              </Button>

              <Button
                fullWidth
                variant="contained"
                onClick={onComplete}
                sx={{
                  bgcolor: "#f0b429",
                  color: "#000",
                  borderRadius: "14px",
                  fontWeight: 900,
                  py: 1.2,
                  textTransform: "none",
                  "&:hover": { bgcolor: "#e5a93c" },
                }}
              >
                Listo / Finalizar
              </Button>
            </Box>
          </Box>
        ) : (
          /* ═══════ FORMULARIO DE COBRO + FACTURA ELECTRÓNICA DIAN ═══════ */
          <>
            <DialogTitle
              sx={{
                bgcolor: "#1a1a24",
                borderBottom: "1px solid rgba(255,255,255,0.08)",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
                <Typography variant="h6" fontWeight={800} color="white">
                  Cobrar Orden
                </Typography>
                {tableName && (
                  <Chip
                    size="small"
                    label={tableName}
                    sx={{
                      bgcolor: "rgba(240, 180, 41, 0.15)",
                      color: "#f0b429",
                      fontWeight: 800,
                    }}
                  />
                )}
              </Box>

              <Typography variant="h5" fontWeight={900} sx={{ color: "#f0b429" }}>
                {formatPrice(total)}
              </Typography>
            </DialogTitle>

            <DialogContent sx={{ p: 3, bgcolor: "#141419", maxHeight: "72vh", overflowY: "auto" }}>
              {/* Resumen rápido de platos */}
              <Box sx={{ mb: 2, maxHeight: 90, overflowY: "auto" }}>
                {cart.map((item) => (
                  <Box
                    key={item.productId}
                    sx={{
                      display: "flex",
                      justifyContent: "space-between",
                      py: 0.3,
                      fontSize: "0.82rem",
                    }}
                  >
                    <Typography variant="caption" sx={{ color: "#aaaabb" }}>
                      {item.quantity}x {item.name}
                    </Typography>
                    <Typography variant="caption" fontWeight={700} sx={{ color: "white" }}>
                      {formatPrice(item.price * item.quantity)}
                    </Typography>
                  </Box>
                ))}
              </Box>

              {/* ═══════ SWITCH / TOGGLE: FACTURACIÓN ELECTRÓNICA DIAN ═══════ */}
              <Box
                sx={{
                  bgcolor: isElectronic ? "rgba(240, 180, 41, 0.1)" : "#1a1a24",
                  border: isElectronic ? "1.5px solid #f0b429" : "1px solid rgba(255,255,255,0.08)",
                  borderRadius: "16px",
                  p: 1.8,
                  mb: 2.5,
                  transition: "all 0.18s ease",
                }}
              >
                <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <Box sx={{ display: "flex", alignItems: "center", gap: 1.2 }}>
                    <Box
                      sx={{
                        width: 36,
                        height: 36,
                        borderRadius: "10px",
                        bgcolor: isElectronic ? "#f0b429" : "rgba(255,255,255,0.06)",
                        color: isElectronic ? "#000" : "#888",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <ElectricBoltIcon sx={{ fontSize: 22 }} />
                    </Box>
                    <Box>
                      <Typography variant="body2" fontWeight={800} sx={{ color: isElectronic ? "#f0b429" : "white" }}>
                        Factura electrónica (DEMO)
                      </Typography>
                      <Typography variant="caption" sx={{ color: "#888899", display: "block" }}>
                        Simulación. No se envía a la DIAN ni tiene validez fiscal
                      </Typography>
                    </Box>
                  </Box>

                  <Switch
                    checked={isElectronic}
                    onChange={(e) => setIsElectronic(e.target.checked)}
                    color="primary"
                  />
                </Box>

                {/* Campos del Adquiriente (Cliente) */}
                {isElectronic && (
                  <Box sx={{ mt: 2, pt: 2, borderTop: "1px solid rgba(255,255,255,0.08)" }}>
                    <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 1.5 }}>
                      <Typography variant="caption" fontWeight={800} sx={{ color: "#aaaabb", textTransform: "uppercase" }}>
                        Datos del Adquiriente (Cliente):
                      </Typography>
                      <Chip
                        size="small"
                        label="Llenar Consumidor Final"
                        onClick={handleSetConsumidorFinal}
                        sx={{
                          bgcolor: "rgba(240,180,41,0.15)",
                          color: "#f0b429",
                          fontSize: "0.68rem",
                          fontWeight: 800,
                          cursor: "pointer",
                          borderRadius: "12px",
                        }}
                      />
                    </Box>

                    {/* Fila 1: Tipo y Número de Documento */}
                    <Box sx={{ display: "flex", flexDirection: { xs: "column", sm: "row" }, gap: 1.2, mb: 1.5 }}>
                      <TextField
                        select
                        size="small"
                        label="Tipo Doc"
                        value={docType}
                        onChange={(e) => setDocType(e.target.value as any)}
                        sx={{
                          width: { xs: "100%", sm: 130 },
                          bgcolor: "#111116",
                          borderRadius: "10px",
                          select: { color: "white" },
                          label: { color: "#888" },
                        }}
                      >
                        <MenuItem value="CC">Cédula (CC)</MenuItem>
                        <MenuItem value="NIT">NIT</MenuItem>
                        <MenuItem value="CE">Cédula Ext (CE)</MenuItem>
                        <MenuItem value="PP">Pasaporte</MenuItem>
                        <MenuItem value="CF">Cons. Final</MenuItem>
                      </TextField>

                      <TextField
                        fullWidth
                        size="small"
                        label="Número de Identificación"
                        placeholder="Ej: 1061789456 o 222222222222"
                        value={docNumber}
                        onChange={(e) => setDocNumber(e.target.value)}
                        sx={{
                          bgcolor: "#111116",
                          borderRadius: "10px",
                          input: { color: "white" },
                          label: { color: "#888" },
                        }}
                      />
                    </Box>

                    {/* Fila 2: Nombre o Razón Social */}
                    <TextField
                      fullWidth
                      size="small"
                      label="Nombre o Razón Social"
                      placeholder="Ej: Juan Camilo Rodríguez"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      sx={{
                        mb: 1.5,
                        bgcolor: "#111116",
                        borderRadius: "10px",
                        input: { color: "white" },
                        label: { color: "#888" },
                      }}
                    />

                    {/* Fila 3: Email y Celular */}
                    <Box sx={{ display: "flex", flexDirection: { xs: "column", sm: "row" }, gap: 1.2, mb: 1.5 }}>
                      <TextField
                        fullWidth
                        size="small"
                        type="email"
                        label="Correo Electrónico (para XML/PDF)"
                        placeholder="cliente@gmail.com"
                        value={customerEmail}
                        onChange={(e) => setCustomerEmail(e.target.value)}
                        sx={{
                          bgcolor: "#111116",
                          borderRadius: "10px",
                          input: { color: "white" },
                          label: { color: "#888" },
                        }}
                      />

                      <TextField
                        size="small"
                        label="Celular"
                        placeholder="312 456 7890"
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        sx={{
                          width: { xs: "100%", sm: 150 },
                          bgcolor: "#111116",
                          borderRadius: "10px",
                          input: { color: "white" },
                          label: { color: "#888" },
                        }}
                      />
                    </Box>

                    {/* Fila 4: Dirección en Popayán */}
                    <TextField
                      fullWidth
                      size="small"
                      label="Dirección (Popayán, Cauca)"
                      placeholder="Ej: Barrio El Recuerdo, Cl. 5 # 12-30"
                      value={customerAddress}
                      onChange={(e) => setCustomerAddress(e.target.value)}
                      sx={{
                        bgcolor: "#111116",
                        borderRadius: "10px",
                        input: { color: "white" },
                        label: { color: "#888" },
                      }}
                    />
                  </Box>
                )}
              </Box>

              {/* Selector de Medios de Pago */}
              <Typography variant="caption" fontWeight={800} sx={{ color: "#888899", textTransform: "uppercase", display: "block", mb: 1.2 }}>
                Selecciona el medio de pago:
              </Typography>

              <Box sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(2, 1fr)", sm: "repeat(3, 1fr)" }, gap: 1.2, mb: 2.5 }}>
                {/* Efectivo */}
                <Box
                  onClick={() => setMethod("efectivo")}
                  sx={{
                    p: 1.2,
                    borderRadius: "14px",
                    cursor: "pointer",
                    textAlign: "center",
                    bgcolor: method === "efectivo" ? "rgba(105,240,174,0.15)" : "#1a1a24",
                    border: method === "efectivo" ? "1px solid #69f0ae" : "1px solid rgba(255,255,255,0.06)",
                    color: method === "efectivo" ? "#69f0ae" : "#aaaabb",
                    transition: "all 0.15s ease",
                  }}
                >
                  <MoneyIcon sx={{ fontSize: 22, mb: 0.2 }} />
                  <Typography variant="caption" fontWeight={800} sx={{ display: "block" }}>
                    Efectivo
                  </Typography>
                </Box>

                {/* Tarjeta */}
                <Box
                  onClick={() => setMethod("tarjeta")}
                  sx={{
                    p: 1.2,
                    borderRadius: "14px",
                    cursor: "pointer",
                    textAlign: "center",
                    bgcolor: method === "tarjeta" ? "rgba(33,150,243,0.15)" : "#1a1a24",
                    border: method === "tarjeta" ? "1px solid #2196f3" : "1px solid rgba(255,255,255,0.06)",
                    color: method === "tarjeta" ? "#2196f3" : "#aaaabb",
                    transition: "all 0.15s ease",
                  }}
                >
                  <CreditCardIcon sx={{ fontSize: 22, mb: 0.2 }} />
                  <Typography variant="caption" fontWeight={800} sx={{ display: "block" }}>
                    Datáfono
                  </Typography>
                </Box>

                {/* Bancolombia */}
                <Box
                  onClick={() => setMethod("bancolombia")}
                  sx={{
                    p: 1.2,
                    borderRadius: "14px",
                    cursor: "pointer",
                    textAlign: "center",
                    bgcolor: method === "bancolombia" ? "rgba(255,167,38,0.15)" : "#1a1a24",
                    border: method === "bancolombia" ? "1px solid #ffa726" : "1px solid rgba(255,255,255,0.06)",
                    color: method === "bancolombia" ? "#ffa726" : "#aaaabb",
                    transition: "all 0.15s ease",
                  }}
                >
                  <QrCode2Icon sx={{ fontSize: 22, mb: 0.2 }} />
                  <Typography variant="caption" fontWeight={800} sx={{ display: "block" }}>
                    Bancolombia QR
                  </Typography>
                </Box>

                {/* Nequi */}
                <Box
                  onClick={() => setMethod("nequi")}
                  sx={{
                    p: 1.2,
                    borderRadius: "14px",
                    cursor: "pointer",
                    textAlign: "center",
                    bgcolor: method === "nequi" ? "rgba(186,104,200,0.15)" : "#1a1a24",
                    border: method === "nequi" ? "1px solid #ba68c8" : "1px solid rgba(255,255,255,0.06)",
                    color: method === "nequi" ? "#ba68c8" : "#aaaabb",
                    transition: "all 0.15s ease",
                  }}
                >
                  <PhoneAndroidIcon sx={{ fontSize: 22, mb: 0.2 }} />
                  <Typography variant="caption" fontWeight={800} sx={{ display: "block" }}>
                    Nequi
                  </Typography>
                </Box>

                {/* Daviplata */}
                <Box
                  onClick={() => setMethod("daviplata")}
                  sx={{
                    p: 1.2,
                    borderRadius: "14px",
                    cursor: "pointer",
                    textAlign: "center",
                    bgcolor: method === "daviplata" ? "rgba(239,83,80,0.15)" : "#1a1a24",
                    border: method === "daviplata" ? "1px solid #ef5350" : "1px solid rgba(255,255,255,0.06)",
                    color: method === "daviplata" ? "#ef5350" : "#aaaabb",
                    transition: "all 0.15s ease",
                  }}
                >
                  <PhoneAndroidIcon sx={{ fontSize: 22, mb: 0.2 }} />
                  <Typography variant="caption" fontWeight={800} sx={{ display: "block" }}>
                    Daviplata
                  </Typography>
                </Box>

                {/* Transferencia */}
                <Box
                  onClick={() => setMethod("transferencia")}
                  sx={{
                    p: 1.2,
                    borderRadius: "14px",
                    cursor: "pointer",
                    textAlign: "center",
                    bgcolor: method === "transferencia" ? "rgba(38,198,218,0.15)" : "#1a1a24",
                    border: method === "transferencia" ? "1px solid #26c6da" : "1px solid rgba(255,255,255,0.06)",
                    color: method === "transferencia" ? "#26c6da" : "#aaaabb",
                    transition: "all 0.15s ease",
                  }}
                >
                  <AccountBalanceIcon sx={{ fontSize: 22, mb: 0.2 }} />
                  <Typography variant="caption" fontWeight={800} sx={{ display: "block" }}>
                    Otros Bancos
                  </Typography>
                </Box>
              </Box>

              {/* Si es efectivo: Monto recibido y cambio */}
              {method === "efectivo" && (
                <Box
                  sx={{
                    bgcolor: "#1a1a24",
                    p: 2,
                    borderRadius: "14px",
                    border: "1px solid rgba(255,255,255,0.06)",
                  }}
                >
                  <Typography variant="caption" sx={{ color: "#aaaabb", display: "block", mb: 1 }}>
                    Billetes rápidos:
                  </Typography>

                  <Box sx={{ display: "flex", gap: 1, mb: 1.5, flexWrap: "wrap" }}>
                    <Chip
                      label="Monto Exacto"
                      onClick={handleExactAmount}
                      sx={{
                        bgcolor: "rgba(240,180,41,0.15)",
                        color: "#f0b429",
                        fontWeight: 800,
                        cursor: "pointer",
                      }}
                    />
                    {QUICK_AMOUNTS.map((amt) => (
                      <Chip
                        key={amt}
                        label={`$${amt.toLocaleString("es-CO")}`}
                        onClick={() => handleQuickAmount(amt)}
                        sx={{
                          bgcolor: "#242432",
                          color: "white",
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      />
                    ))}
                  </Box>

                  <TextField
                    label="Efectivo recibido del cliente"
                    type="number"
                    fullWidth
                    size="small"
                    value={amountPaid}
                    onChange={(e) => setAmountPaid(e.target.value)}
                    sx={{
                      mb: 1.5,
                      bgcolor: "#111116",
                      borderRadius: "10px",
                      input: { color: "white", fontSize: "1.1rem", fontWeight: 800 },
                      label: { color: "#888" },
                    }}
                  />

                  {paid > 0 && (
                    <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", pt: 1, borderTop: "1px solid rgba(255,255,255,0.06)" }}>
                      <Typography variant="body2" sx={{ color: "#aaa" }}>
                        Devuelta / Cambio:
                      </Typography>
                      <Typography
                        variant="h6"
                        fontWeight={900}
                        sx={{ color: change >= 0 && paid >= total ? "#69f0ae" : "#ff5252" }}
                      >
                        {paid < total ? `Faltan ${formatPrice(total - paid)}` : formatPrice(change)}
                      </Typography>
                    </Box>
                  )}
                </Box>
              )}
            </DialogContent>

            <Box
              sx={{
                p: 2,
                bgcolor: "#1a1a24",
                borderTop: "1px solid rgba(255,255,255,0.08)",
                display: "flex",
                justifyContent: "space-between",
                gap: 1.5,
              }}
            >
              <Button onClick={onClose} sx={{ color: "#888899", textTransform: "none" }}>
                Cancelar
              </Button>

              <Button
                variant="contained"
                disabled={!canPay}
                onClick={handlePay}
                startIcon={isElectronic ? <ElectricBoltIcon /> : undefined}
                sx={{
                  bgcolor: isElectronic ? "#69f0ae" : "#f0b429",
                  color: "#000",
                  fontWeight: 900,
                  fontSize: "0.9rem",
                  px: 3,
                  py: 1.2,
                  borderRadius: "14px",
                  textTransform: "none",
                  "&:hover": { bgcolor: isElectronic ? "#00e676" : "#e5a93c" },
                  "&.Mui-disabled": { bgcolor: "#22222e", color: "#555" },
                }}
              >
                {isElectronic
                  ? `Generar demo de factura (${formatPrice(total)})`
                  : `Confirmar Cobro (${formatPrice(total)})`}
              </Button>
            </Box>
          </>
        )}
      </Dialog>

      {/* Modal Tirilla / Factura que se abre al dar click en 'Ver / Imprimir Factura' */}
      {showReceipt && receiptData && (
        <ReceiptModal
          open={showReceipt}
          onClose={() => setShowReceipt(false)}
          data={receiptData}
        />
      )}
    </>
  );
}
