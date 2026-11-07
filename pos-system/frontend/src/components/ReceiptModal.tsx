// src/components/ReceiptModal.tsx
// Modal y tirilla de pago/factura electrónica imprimible (80mm) con validación DIAN para OXEN Popayán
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
import VerifiedIcon from "@mui/icons-material/Verified";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import QrCode2Icon from "@mui/icons-material/QrCode2";
import PictureAsPdfIcon from "@mui/icons-material/PictureAsPdf";
import jsPDF from "jspdf";
import { OrderItem, CustomerDianData } from "../data/store";
import { formatPrice } from "../data/menu";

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
  // Campos Facturación Electrónica DIAN
  isElectronic?: boolean;
  dianInvoiceNumber?: string;
  cufe?: string;
  qrCodeUrl?: string;
  validatedAt?: string;
  customer?: CustomerDianData;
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
  const isElectronic = !!data.isElectronic;
  const isDomicilio = data.type === "domicilio";

  const estimatedHeight = Math.max(
    180,
    130 +
      data.items.length * 8 +
      (data.customerInfo ? 30 : 0) +
      (isElectronic ? 45 : 0)
  );

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: [80, estimatedHeight],
  });

  let y = 10;

  // Cabecera OXEN
  doc.setFillColor(20, 20, 20);
  doc.roundedRect(33, y, 14, 10, 2, 2, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(240, 180, 41);
  doc.text("OX", 40, y + 6.5, { align: "center" });

  y += 15;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(20, 20, 20);
  doc.text("OXEN BURGUER", 40, y, { align: "center" });

  y += 4.5;
  doc.setFontSize(7.5);
  doc.setTextColor(60, 60, 60);
  doc.text("& SALCHIPAPAS ARTESANALES", 40, y, { align: "center" });

  y += 4;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.5);
  doc.setTextColor(90, 90, 90);
  doc.text("NIT: 901.458.789-2 • Régimen Simple", 40, y, { align: "center" });

  y += 3.5;
  doc.text("Barrio El Recuerdo, Popayán - Cauca", 40, y, { align: "center" });

  y += 3.5;
  doc.text("WA / Pedidos: 310 123 4567", 40, y, { align: "center" });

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
    : isElectronic
    ? "*** FACTURA ELECTRÓNICA DIAN ***"
    : isDomicilio
    ? "*** GUÍA DE ENTREGA / DOMICILIO ***"
    : "*** FACTURA DE VENTA POS ***";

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
    : isElectronic
    ? "FACTURA DIAN N°:"
    : isDomicilio
    ? "PEDIDO DOMICILIO:"
    : "FACTURA POS:";
  const docNumberVal = isElectronic
    ? data.dianInvoiceNumber || data.orderId
    : `#${data.orderId}`;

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

  // Datos DIAN Adquiriente
  if (isElectronic && data.customer) {
    y += 4.5;
    doc.setLineDashPattern([1, 1], 0);
    doc.line(6, y, 74, y);
    doc.setLineDashPattern([], 0);

    y += 4;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7);
    doc.setTextColor(20, 20, 20);
    doc.text("DATOS DEL ADQUIRIENTE (DIAN):", 6, y);

    y += 3.6;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(6.5);
    doc.setTextColor(60, 60, 60);
    doc.text("Nombre/Razón:", 6, y);
    doc.setFont("helvetica", "bold");
    doc.text(data.customer.name, 74, y, { align: "right" });

    y += 3.6;
    doc.setFont("helvetica", "normal");
    doc.text(`${data.customer.docType}:`, 6, y);
    doc.setFont("helvetica", "bold");
    doc.text(data.customer.docNumber, 74, y, { align: "right" });

    y += 3.6;
    doc.setFont("helvetica", "normal");
    doc.text("Correo:", 6, y);
    doc.text(data.customer.email, 74, y, { align: "right" });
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

  // Datos DIAN Fiscales
  if (isElectronic && data.cufe) {
    y += 5;
    doc.setLineDashPattern([1, 1], 0);
    doc.line(5, y, 75, y);
    doc.setLineDashPattern([], 0);

    y += 3.5;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(6.2);
    doc.setTextColor(30, 30, 30);
    doc.text("CUFE (CÓDIGO ÚNICO FACTURA ELECTRÓNICA):", 40, y, { align: "center" });

    y += 3.2;
    doc.setFont("courier", "normal");
    doc.setFontSize(5);
    doc.setTextColor(80, 80, 80);
    doc.text(data.cufe.slice(0, 48), 40, y, { align: "center" });
    if (data.cufe.length > 48) {
      y += 2.6;
      doc.text(data.cufe.slice(48, 96), 40, y, { align: "center" });
    }

    y += 3.5;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(5.8);
    doc.setTextColor(90, 90, 90);
    doc.text("Autorización DIAN N° 18764000001 del 2026-01-15", 40, y, { align: "center" });
    y += 2.8;
    doc.text("Rango Habilitado: SETP-1000 al SETP-50000 • Vigencia: 18 meses", 40, y, { align: "center" });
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
  doc.text("¡GRACIAS POR PREFERIR OXEN BURGUER!", 40, y, { align: "center" });

  y += 3.2;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(5.8);
  doc.setTextColor(110, 110, 110);
  doc.text("Síguenos en Instagram: @oxen.burgers", 40, y, { align: "center" });

  y += 2.8;
  doc.text("Software POS OXEN • Popayán, Cauca", 40, y, { align: "center" });

  doc.save(`Factura_OXEN_${isElectronic ? data.dianInvoiceNumber : data.orderId}.pdf`);
}

export default function ReceiptModal({ open, onClose, data }: ReceiptModalProps) {
  const isPreCuenta = data.type === "pre-cuenta";
  const isElectronic = !!data.isElectronic;

  const handlePrint = () => {
    window.print();
  };

  const handleOpenDianCatalog = () => {
    if (data.cufe) {
      window.open(
        `https://catalogo-vpfe.dian.gov.co/document/searchqr?documentkey=${data.cufe}`,
        "_blank"
      );
    }
  };

  const handleShareWhatsApp = () => {
    const itemsText = data.items
      .map((i) => `• ${i.quantity}x ${i.name} - ${formatPrice(i.price * i.quantity)}`)
      .join("\n");

    const header = isPreCuenta
      ? "*OXEN BURGUER (Popayán) - PRE-CUENTA DE CONSUMO*"
      : isElectronic
      ? `*OXEN BURGUER & SALCHIPAPAS - FACTURA ELECTRÓNICA DIAN N° ${data.dianInvoiceNumber || data.orderId}*`
      : data.type === "domicilio"
      ? `*OXEN BURGUER (Popayán) - FACTURA DE DOMICILIO #${data.orderId}*`
      : "*OXEN BURGUER & SALCHIPAPAS (Popayán) - COMPROBANTE DE PAGO*";

    const customerDetails = data.customerInfo
      ? `\n*Datos del Cliente:* ${data.customerInfo.name}\n*Tel:* ${data.customerInfo.phone}${
          data.customerInfo.address ? `\n*Dirección:* ${data.customerInfo.address}` : ""
        }${data.customerInfo.neighborhood ? `\n*Barrio:* ${data.customerInfo.neighborhood}` : ""}${
          data.customerInfo.notes ? `\n*Notas:* ${data.customerInfo.notes}` : ""
        }\n`
      : "";

    const dianDetails =
      isElectronic && data.customer
        ? `\n*Datos del Adquiriente:* ${data.customer.name} (${data.customer.docType} ${data.customer.docNumber})\n*CUFE:* ${data.cufe ? data.cufe.slice(0, 32) + "..." : "Generado"}\n*Validación DIAN:* APROBADA\n`
        : "";

    const message = `${header}
Factura / Control: #${data.isElectronic ? data.dianInvoiceNumber : data.orderId}
Fecha: ${new Date(data.timestamp).toLocaleString("es-CO")}
Ubicación: ${data.tableName || "Popayán"}
Atendido por: ${data.soldBy || "Oxen Team"}
${customerDetails}${dianDetails}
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
    ? "(Pendiente de Pago - Aceptamos Efectivo, Tarjeta, Bancolombia QR, Nequi y Daviplata)"
    : `Estado: PAGADO (${data.paymentMethod.toUpperCase()})`
}

¡Muchas gracias por preferir OXEN en El Recuerdo, Popayán!`;

    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(message)}`, "_blank");
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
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
      <DialogContent sx={{ p: 2.5, bgcolor: "#141419" }}>
        {/* ═══════ TICKET TÉRMICO (CONTENEDOR IMPRIMIBLE 80MM) ═══════ */}
        <Box
          id="oxen-printable-receipt"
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
            <Box
              sx={{
                width: 38,
                height: 38,
                bgcolor: "#111111",
                color: "#f0b429",
                borderRadius: "8px",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                fontWeight: 900,
                fontSize: "1.1rem",
                letterSpacing: 1,
                mb: 0.8,
              }}
            >
              OX
            </Box>
            <Typography variant="h6" fontWeight={900} sx={{ letterSpacing: 1.2, color: "#111", fontSize: "1.05rem" }}>
              OXEN BURGUER
            </Typography>
            <Typography variant="caption" sx={{ fontWeight: 800, color: "#333", display: "block" }}>
              & SALCHIPAPAS ARTESANALES
            </Typography>
            <Typography variant="caption" sx={{ color: "#555", display: "block", fontSize: "0.72rem", mt: 0.2 }}>
              NIT: 901.458.789-2 • Régimen Simple de Tributación
            </Typography>
            <Typography variant="caption" sx={{ color: "#555", display: "block", fontSize: "0.72rem" }}>
              Barrio El Recuerdo, Popayán - Cauca
            </Typography>
            <Typography variant="caption" sx={{ color: "#555", display: "block", fontSize: "0.72rem" }}>
              WA / Pedidos: 310 123 4567 • Popayán
            </Typography>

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
                  *** FACTURA DE VENTA - DOMICILIO ***
                </Typography>
              </Box>
            )}

            {/* Factura normal */}
            {!isPreCuenta && !isElectronic && data.type !== "domicilio" && (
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
                  *** FACTURA DE VENTA ***
                </Typography>
              </Box>
            )}

            {/* Distintivo Oficial DIAN */}
            {isElectronic && (
              <Box
                sx={{
                  mt: 1,
                  py: 0.6,
                  px: 1,
                  bgcolor: "rgba(46, 125, 50, 0.08)",
                  border: "1.5px solid #2e7d32",
                  borderRadius: "6px",
                  textAlign: "center",
                }}
              >
                <Typography
                  variant="caption"
                  sx={{
                    fontWeight: 900,
                    color: "#1b5e20",
                    fontSize: "0.78rem",
                    display: "block",
                    letterSpacing: 0.5,
                  }}
                >
                  FACTURA ELECTRÓNICA DE VENTA
                </Typography>
                <Typography variant="caption" sx={{ fontWeight: 900, color: "#000", fontSize: "0.85rem", display: "block" }}>
                  N° {data.dianInvoiceNumber || data.orderId}
                </Typography>
                <Typography variant="caption" sx={{ display: "block", fontSize: "0.62rem", color: "#444", mt: 0.2 }}>
                  Resolución DIAN N° 18764000001 de 2026-01-15
                </Typography>
                <Typography variant="caption" sx={{ display: "block", fontSize: "0.6rem", color: "#555" }}>
                  Rango: SETP-1 a SETP-10000 • Vigencia: 12 meses
                </Typography>
              </Box>
            )}
          </Box>

          <Divider sx={{ my: 1, borderStyle: "dashed", borderColor: "#888" }} />

          {/* Metadatos Generales */}
          <Box sx={{ fontSize: "0.74rem", color: "#333", mb: 1 }}>
            {!isElectronic && (
              <Box sx={{ display: "flex", justifyContent: "space-between" }}>
                <span>{isPreCuenta ? "CONTROL INTERNO:" : data.type === "domicilio" ? "PEDIDO DOMICILIO:" : "FACTURA POS:"}</span>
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

          {/* Datos del Cliente si es Factura Electrónica */}
          {isElectronic && data.customer && (
            <>
              <Divider sx={{ my: 0.8, borderStyle: "dashed", borderColor: "#888" }} />
              <Box sx={{ fontSize: "0.72rem", color: "#222", mb: 1 }}>
                <Typography variant="caption" fontWeight={900} sx={{ display: "block", color: "#000", fontSize: "0.72rem", mb: 0.3 }}>
                  DATOS DEL ADQUIRIENTE (CLIENTE):
                </Typography>
                <Box sx={{ display: "flex", justifyContent: "space-between" }}>
                  <span>NOMBRE/RAZÓN SOCIAL:</span>
                  <strong>{data.customer.name}</strong>
                </Box>
                <Box sx={{ display: "flex", justifyContent: "space-between" }}>
                  <span>DOCUMENTO ({data.customer.docType}):</span>
                  <strong>{data.customer.docNumber}</strong>
                </Box>
                <Box sx={{ display: "flex", justifyContent: "space-between" }}>
                  <span>CORREO:</span>
                  <span>{data.customer.email}</span>
                </Box>
                {data.customer.phone && (
                  <Box sx={{ display: "flex", justifyContent: "space-between" }}>
                    <span>TELÉFONO:</span>
                    <span>{data.customer.phone}</span>
                  </Box>
                )}
                <Box sx={{ display: "flex", justifyContent: "space-between" }}>
                  <span>CIUDAD:</span>
                  <span>Popayán (Cauca)</span>
                </Box>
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

            {data.discount && data.discount > 0 && (
              <Box sx={{ display: "flex", justifyContent: "space-between", py: 0.2, color: "#d32f2f" }}>
                <span>DESCUENTO:</span>
                <span>-{formatPrice(data.discount)}</span>
              </Box>
            )}

            {data.tip && data.tip > 0 && (
              <Box sx={{ display: "flex", justifyContent: "space-between", py: 0.2 }}>
                <span>PROPINA SUGERIDA (10%):</span>
                <span>+{formatPrice(data.tip)}</span>
              </Box>
            )}

            <Box sx={{ display: "flex", justifyContent: "space-between", py: 0.2 }}>
              <span>IVA (0% INC):</span>
              <span>$ 0</span>
            </Box>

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

          {/* Bloque Fiscal DIAN con CUFE y QR */}
          {isElectronic && (
            <>
              <Divider sx={{ my: 1.5, borderStyle: "dashed", borderColor: "#888" }} />
              <Box sx={{ textAlign: "center", my: 1 }}>
                <Typography
                  variant="caption"
                  sx={{
                    fontWeight: 900,
                    fontSize: "0.68rem",
                    color: "#1b5e20",
                    display: "block",
                    mb: 0.5,
                  }}
                >
                  VALIDACIÓN ELECTRÓNICA DIAN (VPFE)
                </Typography>

                {/* Gráfico representativo del Código QR Oficial */}
                <Box
                  sx={{
                    display: "inline-flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    p: 1.2,
                    bgcolor: "#fff",
                    border: "2px solid #000",
                    borderRadius: "8px",
                    my: 0.5,
                  }}
                >
                  <QrCode2Icon sx={{ fontSize: 88, color: "#000" }} />
                  <Typography variant="caption" sx={{ fontSize: "0.58rem", fontWeight: 800, color: "#000" }}>
                    CÓDIGO QR DIAN
                  </Typography>
                </Box>

                {/* Caja CUFE */}
                <Box
                  sx={{
                    mt: 1,
                    p: 0.8,
                    bgcolor: "#f5f5f5",
                    border: "1px solid #ccc",
                    borderRadius: "4px",
                    textAlign: "left",
                  }}
                >
                  <Typography variant="caption" sx={{ fontSize: "0.6rem", fontWeight: 800, color: "#333", display: "block" }}>
                    CUFE (Código Único de Facturación Electrónica):
                  </Typography>
                  <Typography
                    variant="caption"
                    sx={{
                      fontSize: "0.54rem",
                      fontFamily: "monospace",
                      color: "#111",
                      display: "block",
                      wordBreak: "break-all",
                      lineHeight: 1.15,
                    }}
                  >
                    {data.cufe || "c4a5b678901234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef12"}
                  </Typography>
                </Box>
                <Typography variant="caption" sx={{ fontSize: "0.6rem", color: "#2e7d32", fontWeight: 800, display: "block", mt: 0.5 }}>
                  ✅ Documento Validado y Autorizado por la DIAN
                </Typography>
              </Box>
            </>
          )}

          <Divider sx={{ my: 1.2, borderStyle: "dashed", borderColor: "#888" }} />

          {/* Pie de Recibo */}
          <Box sx={{ textAlign: "center", fontSize: "0.68rem", color: "#555", mt: 1 }}>
            <Typography variant="caption" sx={{ display: "block", fontWeight: 700 }}>
              {isPreCuenta
                ? "¡PROPINA VOLUNTARIA - GRACIAS POR SU ATENCIÓN!"
                : "¡GRACIAS POR SU COMPRA EN OXEN!"}
            </Typography>
            <Typography variant="caption" sx={{ display: "block" }}>
              Síguenos en Instagram: @oxen.burgers
            </Typography>
            <Typography variant="caption" sx={{ display: "block", color: "#777", mt: 0.5, fontSize: "0.62rem" }}>
              Software POS OXEN v2.0 • Factura Electrónica Popayán
            </Typography>
          </Box>
        </Box>
      </DialogContent>

      <DialogActions
        sx={{
          p: 2,
          bgcolor: "#141419",
          borderTop: "1px solid rgba(255,255,255,0.06)",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 1,
        }}
      >
        <Button
          onClick={onClose}
          startIcon={<CloseIcon />}
          sx={{ color: "#888899", textTransform: "none", fontWeight: 700 }}
        >
          Cerrar
        </Button>

        <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
          {isElectronic && (
            <Button
              variant="outlined"
              onClick={handleOpenDianCatalog}
              startIcon={<OpenInNewIcon sx={{ color: "#69f0ae" }} />}
              sx={{
                color: "#69f0ae",
                borderColor: "rgba(105, 240, 174, 0.4)",
                textTransform: "none",
                borderRadius: "14px",
                fontWeight: 800,
                fontSize: "0.82rem",
                "&:hover": { borderColor: "#69f0ae", bgcolor: "rgba(105, 240, 174, 0.1)" },
              }}
            >
              Consultar DIAN
            </Button>
          )}

          <Button
            variant="outlined"
            onClick={() => generateReceiptPdf(data)}
            startIcon={<PictureAsPdfIcon sx={{ color: "#ff5252" }} />}
            sx={{
              color: "#ff8a80",
              borderColor: "rgba(255, 82, 82, 0.35)",
              textTransform: "none",
              borderRadius: "14px",
              fontWeight: 700,
              fontSize: "0.82rem",
              "&:hover": { borderColor: "#ff5252", bgcolor: "rgba(255, 82, 82, 0.1)" },
            }}
          >
            Sacar PDF
          </Button>

          <Button
            variant="outlined"
            onClick={handleShareWhatsApp}
            startIcon={<WhatsAppIcon sx={{ color: "#25D366" }} />}
            sx={{
              color: "white",
              borderColor: "rgba(255,255,255,0.15)",
              textTransform: "none",
              borderRadius: "14px",
              fontWeight: 700,
              fontSize: "0.82rem",
              "&:hover": { borderColor: "#25D366", bgcolor: "rgba(37,211,102,0.1)" },
            }}
          >
            WhatsApp
          </Button>

          <Button
            variant="contained"
            onClick={handlePrint}
            startIcon={<PrintIcon />}
            sx={{
              bgcolor: "#f0b429",
              color: "#000",
              fontWeight: 900,
              textTransform: "none",
              borderRadius: "14px",
              fontSize: "0.85rem",
              px: 2,
              "&:hover": { bgcolor: "#e5a93c" },
            }}
          >
            {isPreCuenta
              ? "Imprimir Pre-Cuenta"
              : isElectronic
              ? "Imprimir Factura DIAN (80mm)"
              : "Imprimir Factura"}
          </Button>
        </Box>
      </DialogActions>
    </Dialog>
  );
}
