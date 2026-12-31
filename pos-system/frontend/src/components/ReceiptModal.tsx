// src/components/ReceiptModal.tsx
// Recibo de 80 mm: imprimir, guardar en PDF o compartir. No es una factura electrónica.
import React from "react";
import {
  Dialog,
  DialogContent,
  DialogActions,
  Box,
  Typography,
  Button,
  Divider,
  Chip,
} from "@mui/material";
import PrintIcon from "@mui/icons-material/Print";
import WhatsAppIcon from "@mui/icons-material/WhatsApp";
import CloseIcon from "@mui/icons-material/Close";
import PictureAsPdfIcon from "@mui/icons-material/PictureAsPdf";
import jsPDF from "jspdf";
import { OrderItem } from "../data/store";
import { formatPrice, includedTax } from "../data/menu";
import { getBranch, getBusiness } from "../data/session";

export interface ReceiptData {
  orderId: string;
  timestamp: string;
  tableName?: string;
  soldBy: string;
  items: OrderItem[];
  subtotal: number;
  tip?: number;
  discount?: number;
  deliveryFee?: number;
  total: number;
  paymentMethod: string;
  amountPaid?: number;
  change?: number;
  type?: "factura" | "pre-cuenta" | "domicilio";
  // Datos del Cliente para Domicilio / Venta General
  customerInfo?: {
    name: string;
    phone: string;
    address?: string;
    neighborhood?: string;
    notes?: string;
  };
}

interface ReceiptModalProps {
  open: boolean;
  onClose: () => void;
  data: ReceiptData;
}

export function generateReceiptPdf(data: ReceiptData) {
  const isPreCuenta = data.type === "pre-cuenta";
  const isDomicilio = data.type === "domicilio";

  const estimatedHeight = Math.max(
    180,
    130 +
      data.items.length * 8 +
      (data.customerInfo ? 30 : 0)
  );

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: [80, estimatedHeight],
  });

  let y = 10;

  // Datos del negocio
  const business = getBusiness();
  const branch = getBranch();
  y += 3;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(20, 20, 20);
  doc.splitTextToSize(business.name, 68).slice(0, 2).forEach((line: string) => { doc.text(line, 40, y, { align: "center" }); y += 4.5; });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.5);
  doc.setTextColor(90, 90, 90);
  [branch?.name, business.taxId, branch?.address, branch?.phone].filter(Boolean).forEach((line) => { doc.text(line!, 40, y, { align: "center" }); y += 3.5; });

  // Banner Tipo de Documento
  y += 6;
  doc.setDrawColor(50, 50, 50);
  doc.setLineDashPattern([1, 1], 0);
  doc.line(5, y, 75, y);

  y += 4.5;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(20, 20, 20);

  const docTitle = isPreCuenta
    ? "*** PRE-CUENTA DE MESA ***"
    : isDomicilio
    ? "*** GUÍA DE ENTREGA / DOMICILIO ***"
    : "*** RECIBO DE VENTA ***";

  doc.text(docTitle, 40, y, { align: "center" });

  if (isPreCuenta) {
    y += 3.5;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(6);
    doc.setTextColor(110, 110, 110);
    doc.text("(No válida como factura tributaria)", 40, y, { align: "center" });
  }

  y += 4;
  doc.line(5, y, 75, y);
  doc.setLineDashPattern([], 0);

  // Metadatos
  y += 5;
  doc.setFontSize(6.8);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(60, 60, 60);

  const docNumberLabel = isPreCuenta
    ? "CONTROL INTERNO:"
    : isDomicilio
    ? "PEDIDO DOMICILIO:"
    : "RECIBO:";
  const docNumberVal = `#${data.orderId}`;

  doc.text(docNumberLabel, 6, y);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(20, 20, 20);
  doc.text(docNumberVal, 74, y, { align: "right" });

  y += 4;
  doc.setFont("helvetica", "normal");
  doc.setTextColor(60, 60, 60);
  doc.text("FECHA:", 6, y);
  doc.text(new Date(data.timestamp).toLocaleDateString("es-CO"), 74, y, { align: "right" });

  y += 3.8;
  doc.text("HORA:", 6, y);
  doc.text(new Date(data.timestamp).toLocaleTimeString("es-CO"), 74, y, { align: "right" });

  y += 3.8;
  doc.text("UBICACIÓN:", 6, y);
  doc.setFont("helvetica", "bold");
  doc.text(data.tableName || "MOSTRADOR", 74, y, { align: "right" });

  y += 3.8;
  doc.setFont("helvetica", "normal");
  doc.text("ATENDIDO POR:", 6, y);
  doc.text(data.soldBy || "Cajero", 74, y, { align: "right" });

  // Datos Cliente / Domicilio
  if (data.customerInfo) {
    y += 4.5;
    doc.setLineDashPattern([1, 1], 0);
    doc.line(6, y, 74, y);
    doc.setLineDashPattern([], 0);

    y += 4;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7);
    doc.setTextColor(20, 20, 20);
    doc.text("DATOS DEL CLIENTE:", 6, y);

    y += 3.6;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(6.6);
    doc.setTextColor(60, 60, 60);
    doc.text("Cliente:", 6, y);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(20, 20, 20);
    doc.text(data.customerInfo.name, 74, y, { align: "right" });

    if (data.customerInfo.phone) {
      y += 3.6;
      doc.setFont("helvetica", "normal");
      doc.setTextColor(60, 60, 60);
      doc.text("Teléfono:", 6, y);
      doc.text(data.customerInfo.phone, 74, y, { align: "right" });
    }

    if (data.customerInfo.address) {
      y += 3.6;
      doc.text("Dirección:", 6, y);
      doc.setFont("helvetica", "bold");
      doc.text(data.customerInfo.address, 74, y, { align: "right" });
    }

    if (data.customerInfo.neighborhood) {
      y += 3.6;
      doc.setFont("helvetica", "normal");
      doc.text("Barrio:", 6, y);
      doc.text(data.customerInfo.neighborhood, 74, y, { align: "right" });
    }

    if (data.customerInfo.notes) {
      y += 3.6;
      doc.text("Nota:", 6, y);
      doc.setFont("helvetica", "italic");
      doc.text(data.customerInfo.notes, 74, y, { align: "right" });
    }
  }

  // Tabla de Items
  y += 5;
  doc.setLineDashPattern([1, 1], 0);
  doc.line(5, y, 75, y);
  doc.setLineDashPattern([], 0);

  y += 4;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.8);
  doc.setTextColor(40, 40, 40);
  doc.text("CANT  DESCRIPCIÓN", 6, y);
  doc.text("TOTAL", 74, y, { align: "right" });

  y += 2.5;
  doc.line(5, y, 75, y);

  y += 3.5;
  doc.setFontSize(6.6);
  data.items.forEach((item) => {
    doc.setFont("helvetica", "bold");
    doc.setTextColor(20, 20, 20);
    doc.text(`${item.quantity}x`, 6, y);

    doc.setFont("helvetica", "normal");
    doc.text(item.name.slice(0, 24), 14, y);

    doc.setFont("helvetica", "bold");
    doc.text(formatPrice(item.price * item.quantity), 74, y, { align: "right" });
    y += 3.8;
  });

  // Totales
  y += 1;
  doc.setLineDashPattern([1, 1], 0);
  doc.line(5, y, 75, y);
  doc.setLineDashPattern([], 0);

  y += 4;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.8);
  doc.setTextColor(80, 80, 80);
  doc.text("SUBTOTAL:", 6, y);
  doc.text(formatPrice(data.subtotal), 74, y, { align: "right" });

  if (data.deliveryFee && data.deliveryFee > 0) {
    y += 3.6;
    doc.text("DOMICILIO:", 6, y);
    doc.text(formatPrice(data.deliveryFee), 74, y, { align: "right" });
  }

  if (data.tip && data.tip > 0) {
    y += 3.6;
    doc.text("PROPINA VOLUNTARIA:", 6, y);
    doc.text(formatPrice(data.tip), 74, y, { align: "right" });
  }

  if (data.discount && data.discount > 0) {
    y += 3.6;
    doc.text("DESCUENTO:", 6, y);
    doc.text(`-${formatPrice(data.discount)}`, 74, y, { align: "right" });
  }

  y += 2;
  doc.line(5, y, 75, y);

  y += 4.5;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(20, 20, 20);
  doc.text("TOTAL A PAGAR:", 6, y);
  doc.text(formatPrice(data.total), 74, y, { align: "right" });

  y += 4;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.8);
  doc.setTextColor(80, 80, 80);
  doc.text("FORMA DE PAGO:", 6, y);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(isPreCuenta ? 180 : 30, isPreCuenta ? 40 : 130, isPreCuenta ? 40 : 40);
  doc.text(
    isPreCuenta ? "PENDIENTE DE PAGO" : data.paymentMethod.toUpperCase(),
    74,
    y,
    { align: "right" }
  );

  const tax = includedTax(data.total, data.tip);
  if (tax > 0) {
    y += 4;
    doc.setFont("helvetica", "normal");
    doc.setTextColor(80, 80, 80);
    doc.text(`${business.taxName} ${business.taxRate}% INCLUIDO:`, 6, y);
    doc.text(formatPrice(tax), 74, y, { align: "right" });
  }

  // Pie de página
  y += 6;
  doc.setLineDashPattern([1, 1], 0);
  doc.line(5, y, 75, y);
  doc.setLineDashPattern([], 0);

  y += 4;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.5);
  doc.setTextColor(30, 30, 30);
  doc.text(business.receiptFooter || "¡Gracias por tu compra!", 40, y, { align: "center", maxWidth: 68 });

  y += 7;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(5.8);
  doc.setTextColor(110, 110, 110);
  doc.text("Mesavia POS", 40, y, { align: "center" });

  doc.save(`Recibo_${data.orderId}.pdf`);
}

export default function ReceiptModal({ open, onClose, data }: ReceiptModalProps) {
  const business = getBusiness();
  const branch = getBranch();
  const tax = includedTax(data.total, data.tip);
  const isPreCuenta = data.type === "pre-cuenta";

  const handlePrint = () => {
    window.print();
  };

  const handleShareWhatsApp = () => {
    const itemsText = data.items
      .map((i) => `• ${i.quantity}x ${i.name} - ${formatPrice(i.price * i.quantity)}`)
      .join("\n");

    const header = `*${business.name} - ${isPreCuenta ? "PRE-CUENTA" : data.type === "domicilio" ? "DOMICILIO" : "RECIBO DE VENTA"}*`;

    const customerDetails = data.customerInfo
      ? `\n*Datos del Cliente:* ${data.customerInfo.name}\n*Tel:* ${data.customerInfo.phone}${
          data.customerInfo.address ? `\n*Dirección:* ${data.customerInfo.address}` : ""
        }${data.customerInfo.neighborhood ? `\n*Barrio:* ${data.customerInfo.neighborhood}` : ""}${
          data.customerInfo.notes ? `\n*Notas:* ${data.customerInfo.notes}` : ""
        }\n`
      : "";

    const message = `${header}
Número: #${data.orderId}
Fecha: ${new Date(data.timestamp).toLocaleString("es-CO")}
Ubicación: ${data.tableName || branch?.name || ""}
Atendido por: ${data.soldBy}
${customerDetails}
*Detalle de Productos:*
${itemsText}

Subtotal: ${formatPrice(data.subtotal)}${
      data.deliveryFee && data.deliveryFee > 0 ? `\nDomicilio: +${formatPrice(data.deliveryFee)}` : ""
    }${
      data.discount && data.discount > 0 ? `\nDescuento: -${formatPrice(data.discount)}` : ""
    }${data.tip && data.tip > 0 ? `\nPropina (10%): +${formatPrice(data.tip)}` : ""}
*TOTAL A PAGAR: ${formatPrice(data.total)}*
${
  isPreCuenta
    ? "(Pendiente de pago)"
    : `Estado: PAGADO (${data.paymentMethod.toUpperCase()})`
}

${business.receiptFooter || "¡Gracias por tu compra!"}`;

    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(message)}`, "_blank", "noopener");
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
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
      <DialogContent sx={{ p: 2.5, bgcolor: "var(--panel)" }}>
        {/* ═══════ TICKET TÉRMICO (CONTENEDOR IMPRIMIBLE 80MM) ═══════ */}
        <Box
          id="printable-receipt"
          sx={{
            bgcolor: "#ffffff",
            color: "#111111",
            p: 3,
            borderRadius: "12px",
            boxShadow: "0 4px 20px rgba(0,0,0,0.5)",
            fontFamily: "'Courier New', Courier, monospace",
            fontSize: "0.8rem",
            lineHeight: 1.3,
          }}
        >
          {/* Cabecera del restaurante */}
          <Box sx={{ textAlign: "center", mb: 1.5 }}>
            <Typography variant="h6" fontWeight={900} sx={{ color: "#111", fontSize: "1.05rem" }}>{business.name}</Typography>
            {[branch?.name, business.taxId, branch?.address, branch?.phone].filter(Boolean).map((line) => (
              <Typography key={line} variant="caption" sx={{ color: "#555", display: "block", fontSize: "0.72rem" }}>{line}</Typography>
            ))}

            {/* Aviso de Pre-Cuenta */}
            {isPreCuenta && (
              <Box
                sx={{
                  mt: 1,
                  py: 0.4,
                  px: 1,
                  bgcolor: "#f0f0f0",
                  border: "1px dashed #333",
                  display: "inline-block",
                  borderRadius: "4px",
                }}
              >
                <Typography variant="caption" sx={{ fontWeight: 900, color: "#111", fontSize: "0.75rem" }}>
                  *** PRE-CUENTA DE MESA ***
                </Typography>
                <Typography variant="caption" sx={{ display: "block", fontSize: "0.62rem", color: "#666" }}>
                  (No válida como factura tributaria)
                </Typography>
              </Box>
            )}

            {/* Aviso de Domicilio */}
            {data.type === "domicilio" && (
              <Box
                sx={{
                  mt: 1,
                  py: 0.4,
                  px: 1,
                  bgcolor: "#f0f0f0",
                  border: "1px dashed #333",
                  display: "inline-block",
                  borderRadius: "4px",
                }}
              >
                <Typography variant="caption" sx={{ fontWeight: 900, color: "#111", fontSize: "0.75rem" }}>
                  *** DOMICILIO ***
                </Typography>
              </Box>
            )}

            {/* Recibo */}
            {!isPreCuenta && data.type !== "domicilio" && (
              <Box
                sx={{
                  mt: 1,
                  py: 0.4,
                  px: 1,
                  bgcolor: "#f0f0f0",
                  border: "1px dashed #333",
                  display: "inline-block",
                  borderRadius: "4px",
                }}
              >
                <Typography variant="caption" sx={{ fontWeight: 900, color: "#111", fontSize: "0.75rem" }}>
                  *** RECIBO DE VENTA ***
                </Typography>
              </Box>
            )}

          </Box>

          <Divider sx={{ my: 1, borderStyle: "dashed", borderColor: "#888" }} />

          {/* Metadatos Generales */}
          <Box sx={{ fontSize: "0.74rem", color: "#333", mb: 1 }}>
            {(
              <Box sx={{ display: "flex", justifyContent: "space-between" }}>
                <span>{isPreCuenta ? "CONTROL INTERNO:" : data.type === "domicilio" ? "PEDIDO DOMICILIO:" : "RECIBO:"}</span>
                <strong>#{data.orderId}</strong>
              </Box>
            )}
            <Box sx={{ display: "flex", justifyContent: "space-between" }}>
              <span>FECHA:</span>
              <span>{new Date(data.timestamp).toLocaleDateString("es-CO")}</span>
            </Box>
            <Box sx={{ display: "flex", justifyContent: "space-between" }}>
              <span>HORA:</span>
              <span>{new Date(data.timestamp).toLocaleTimeString("es-CO")}</span>
            </Box>
            <Box sx={{ display: "flex", justifyContent: "space-between" }}>
              <span>UBICACIÓN:</span>
              <strong>{data.tableName || "MOSTRADOR"}</strong>
            </Box>
            <Box sx={{ display: "flex", justifyContent: "space-between" }}>
              <span>ATENDIDO POR:</span>
              <span>{data.soldBy || "Cajero"}</span>
            </Box>
          </Box>

          {/* Datos del Cliente si es Domicilio o Venta */}
          {data.customerInfo && (
            <>
              <Divider sx={{ my: 0.8, borderStyle: "dashed", borderColor: "#888" }} />
              <Box sx={{ fontSize: "0.74rem", color: "#222", mb: 0.8 }}>
                <Typography variant="caption" fontWeight={900} sx={{ display: "block", color: "#000", fontSize: "0.74rem", mb: 0.3 }}>
                  DATOS DEL CLIENTE:
                </Typography>
                <Box sx={{ display: "flex", justifyContent: "space-between", py: 0.1 }}>
                  <span>CLIENTE:</span>
                  <strong>{data.customerInfo.name}</strong>
                </Box>
                {data.customerInfo.phone && (
                  <Box sx={{ display: "flex", justifyContent: "space-between", py: 0.1 }}>
                    <span>TELÉFONO:</span>
                    <span>{data.customerInfo.phone}</span>
                  </Box>
                )}
                {data.customerInfo.address && (
                  <Box sx={{ display: "flex", justifyContent: "space-between", py: 0.1 }}>
                    <span>DIRECCIÓN:</span>
                    <strong style={{ textAlign: "right" }}>{data.customerInfo.address}</strong>
                  </Box>
                )}
                {data.customerInfo.neighborhood && (
                  <Box sx={{ display: "flex", justifyContent: "space-between", py: 0.1 }}>
                    <span>BARRIO:</span>
                    <span>{data.customerInfo.neighborhood}</span>
                  </Box>
                )}
                {data.customerInfo.notes && (
                  <Box sx={{ display: "flex", justifyContent: "space-between", py: 0.1, mt: 0.2 }}>
                    <span>NOTAS:</span>
                    <span style={{ fontStyle: "italic", textAlign: "right" }}>{data.customerInfo.notes}</span>
                  </Box>
                )}
              </Box>
            </>
          )}

          <Divider sx={{ my: 1, borderStyle: "dashed", borderColor: "#888" }} />

          {/* Tabla de Items */}
          <Box sx={{ mb: 1.5 }}>
            <Box sx={{ display: "flex", justifyContent: "space-between", fontWeight: 900, fontSize: "0.75rem", mb: 0.5 }}>
              <span style={{ width: "15%" }}>CANT</span>
              <span style={{ width: "55%" }}>DESCRIPCIÓN</span>
              <span style={{ width: "30%", textAlign: "right" }}>TOTAL</span>
            </Box>
            <Divider sx={{ mb: 0.8, borderColor: "#ccc" }} />

            {data.items.map((item, idx) => (
              <Box
                key={idx}
                sx={{
                  display: "flex",
                  justifyContent: "space-between",
                  py: 0.3,
                  fontSize: "0.75rem",
                }}
              >
                <span style={{ width: "15%" }}>{item.quantity}x</span>
                <span style={{ width: "55%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {item.name}
                </span>
                <span style={{ width: "30%", textAlign: "right", fontWeight: 700 }}>
                  {formatPrice(item.price * item.quantity)}
                </span>
              </Box>
            ))}
          </Box>

          <Divider sx={{ my: 1, borderStyle: "dashed", borderColor: "#888" }} />

          {/* Totales */}
          <Box sx={{ fontSize: "0.78rem", color: "#222" }}>
            <Box sx={{ display: "flex", justifyContent: "space-between", py: 0.2 }}>
              <span>SUBTOTAL:</span>
              <span>{formatPrice(data.subtotal)}</span>
            </Box>

            {data.deliveryFee !== undefined && data.deliveryFee > 0 && (
              <Box sx={{ display: "flex", justifyContent: "space-between", py: 0.2 }}>
                <span>DOMICILIO:</span>
                <span>{formatPrice(data.deliveryFee)}</span>
              </Box>
            )}

            {!!data.discount && data.discount > 0 && (
              <Box sx={{ display: "flex", justifyContent: "space-between", py: 0.2, color: "#d32f2f" }}>
                <span>DESCUENTO:</span>
                <span>-{formatPrice(data.discount)}</span>
              </Box>
            )}

            {!!data.tip && data.tip > 0 && (
              <Box sx={{ display: "flex", justifyContent: "space-between", py: 0.2 }}>
                <span>PROPINA SUGERIDA (10%):</span>
                <span>+{formatPrice(data.tip)}</span>
              </Box>
            )}

            {tax > 0 && (
              <Box sx={{ display: "flex", justifyContent: "space-between", py: 0.2 }}>
                <span>{business.taxName} {business.taxRate}% INCLUIDO:</span>
                <span>{formatPrice(tax)}</span>
              </Box>
            )}

            <Divider sx={{ my: 0.8, borderColor: "#222" }} />

            <Box sx={{ display: "flex", justifyContent: "space-between", py: 0.5, fontSize: "1.05rem", fontWeight: 900 }}>
              <span>TOTAL A PAGAR:</span>
              <span>{formatPrice(data.total)}</span>
            </Box>

            {/* Método de pago o aviso */}
            <Box sx={{ display: "flex", justifyContent: "space-between", pt: 0.5, fontSize: "0.75rem", color: "#555" }}>
              <span>FORMA DE PAGO:</span>
              <strong style={{ textTransform: "uppercase", color: isPreCuenta ? "#d32f2f" : "#2e7d32" }}>
                {data.paymentMethod}
              </strong>
            </Box>

            {data.amountPaid !== undefined && data.amountPaid > 0 && data.paymentMethod === "efectivo" && (
              <>
                <Box sx={{ display: "flex", justifyContent: "space-between", fontSize: "0.75rem", color: "#555" }}>
                  <span>EFECTIVO RECIBIDO:</span>
                  <span>{formatPrice(data.amountPaid)}</span>
                </Box>
                <Box sx={{ display: "flex", justifyContent: "space-between", fontSize: "0.75rem", color: "#2e7d32", fontWeight: 800 }}>
                  <span>CAMBIO ENTREGADO:</span>
                  <span>{formatPrice(data.change || 0)}</span>
                </Box>
              </>
            )}
          </Box>

          <Divider sx={{ my: 1.2, borderStyle: "dashed", borderColor: "#888" }} />

          {/* Pie de Recibo */}
          <Box sx={{ textAlign: "center", fontSize: "0.68rem", color: "#555", mt: 1 }}>
            <Typography variant="caption" sx={{ display: "block", fontWeight: 700 }}>
              {business.receiptFooter || "¡Gracias por tu compra!"}
            </Typography>
            <Typography variant="caption" sx={{ display: "block", color: "#777", mt: 0.5, fontSize: "0.62rem" }}>
              Mesavia POS
            </Typography>
          </Box>
        </Box>
      </DialogContent>

      <DialogActions
        sx={{
          p: 2,
          bgcolor: "var(--panel)",
          borderTop: "1px solid var(--line)",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 1,
        }}
      >
        <Button
          onClick={onClose}
          startIcon={<CloseIcon />}
          sx={{ color: "var(--muted)", textTransform: "none", fontWeight: 700 }}
        >
          Cerrar
        </Button>

        <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
          <Button
            variant="outlined"
            onClick={() => generateReceiptPdf(data)}
            startIcon={<PictureAsPdfIcon sx={{ color: "var(--bad)" }} />}
            sx={{
              color: "var(--bad)",
              borderColor: "var(--bad)",
              textTransform: "none",
              borderRadius: "14px",
              fontWeight: 700,
              fontSize: "0.82rem",
              "&:hover": { borderColor: "var(--bad)", bgcolor: "var(--bad-soft)" },
            }}
          >
            Sacar PDF
          </Button>

          <Button
            variant="outlined"
            onClick={handleShareWhatsApp}
            startIcon={<WhatsAppIcon sx={{ color: "var(--ok)" }} />}
            sx={{
              color: "var(--ink)",
              borderColor: "var(--line-strong)",
              textTransform: "none",
              borderRadius: "14px",
              fontWeight: 700,
              fontSize: "0.82rem",
              "&:hover": { borderColor: "var(--ok)", bgcolor: "var(--ok-soft)" },
            }}
          >
            WhatsApp
          </Button>

          <Button
            variant="contained"
            onClick={handlePrint}
            startIcon={<PrintIcon />}
            sx={{
              bgcolor: "var(--accent)",
              color: "var(--on-accent)",
              fontWeight: 800,
              textTransform: "none",
              borderRadius: "14px",
              fontSize: "0.85rem",
              px: 2,
              "&:hover": { bgcolor: "var(--accent)" },
            }}
          >
            {isPreCuenta ? "Imprimir pre-cuenta" : "Imprimir recibo"}
          </Button>
        </Box>
      </DialogActions>
    </Dialog>
  );
}
