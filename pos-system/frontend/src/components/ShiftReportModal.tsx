// src/components/ShiftReportModal.tsx
// Modal, tirilla de 80 mm y PDF del cierre de caja
import React from "react";
import {
  Dialog,
  DialogContent,
  DialogActions,
  Box,
  Typography,
  Button,
  Divider,
} from "@mui/material";
import PrintIcon from "@mui/icons-material/Print";
import WhatsAppIcon from "@mui/icons-material/WhatsApp";
import PictureAsPdfIcon from "@mui/icons-material/PictureAsPdf";
import CloseIcon from "@mui/icons-material/Close";
import jsPDF from "jspdf";
import { formatPrice } from "../data/menu";
import { getBranch, getBusiness } from "../data/session";

export interface ShiftReportData {
  reportId: string;
  closedAt: string;
  closedBy: string;
  initialCash: number;
  totalSales: number;
  orderCount: number;
  // Medios de pago
  totalCash: number;
  countCash: number;
  totalBancolombia: number;
  countBancolombia: number;
  totalNequi: number;
  countNequi: number;
  totalDaviplata: number;
  countDaviplata: number;
  totalCard: number;
  countCard: number;
  totalTransfer: number;
  countTransfer: number;
  // Gastos y Devoluciones
  expensesCash: number;
  totalRefunded: number;
  // Arqueo
  expectedCash: number;
  actualCashCounted: number;
  cashDifference: number;
  notes?: string;
}

/** Medios de pago que se usaron en el turno. */
const paidRows = (d: ShiftReportData) =>
  ([["Efectivo", d.countCash, d.totalCash], ["Tarjeta", d.countCard, d.totalCard], ["Bancolombia QR", d.countBancolombia, d.totalBancolombia], ["Nequi", d.countNequi, d.totalNequi],
    ["Daviplata", d.countDaviplata, d.totalDaviplata], ["Transferencia", d.countTransfer, d.totalTransfer]] as [string, number, number][]).filter(([, n]) => n > 0);

interface ShiftReportModalProps {
  open: boolean;
  onClose: () => void;
  data: ShiftReportData;
}

export function generateShiftPDF(data: ShiftReportData) {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  // Encabezado
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.setTextColor(20, 20, 25);
  doc.text(getBusiness().name, 105, 20, { align: "center" });

  doc.setFontSize(11);
  doc.setTextColor(200, 140, 20); // Gold
  doc.text("CIERRE DE CAJA", 105, 26, {
    align: "center",
  });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(90, 90, 100);
  doc.text([getBranch()?.name, getBranch()?.address, getBusiness().taxId].filter(Boolean).join(" • "), 105, 32, {
    align: "center",
  });
  doc.text("Mesavia POS", 105, 37, {
    align: "center",
  });

  // Línea divisoria
  doc.setDrawColor(210, 210, 220);
  doc.line(15, 41, 195, 41);

  // Tarjeta de Metadatos
  doc.setFillColor(245, 246, 250);
  doc.roundedRect(15, 45, 180, 22, 3, 3, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(40, 40, 50);
  doc.text("Reporte N°:", 22, 52);
  doc.text("Fecha y Hora:", 22, 59);
  doc.text("Responsable:", 112, 52);
  doc.text("Sucursal:", 112, 59);

  doc.setFont("helvetica", "normal");
  doc.text(`#${data.reportId}`, 48, 52);
  doc.text(new Date(data.closedAt).toLocaleString("es-CO"), 48, 59);
  doc.text(`${data.closedBy}`, 142, 52);
  doc.text(getBranch()?.name ?? "", 142, 59);

  // SECCIÓN 1: RESUMEN DE FONDOS
  let y = 77;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(20, 20, 30);
  doc.text("1. RESUMEN GENERAL DE FONDOS", 15, y);

  y += 6;
  const summaryRows = [
    [
      `Efectivo Cobrado en Ventas (${data.countCash} transacciones)`,
      formatPrice(data.totalCash),
    ],
    [
      `Ventas Totales del Turno (${data.orderCount} Pedidos)`,
      formatPrice(data.totalSales),
    ],
    [
      "Gastos y Salidas en Efectivo",
      data.expensesCash > 0 ? `-${formatPrice(data.expensesCash)}` : formatPrice(0),
    ],
    [
      "Devoluciones y Anulaciones",
      data.totalRefunded > 0 ? `-${formatPrice(data.totalRefunded)}` : formatPrice(0),
    ],
  ];

  doc.setFontSize(9);
  summaryRows.forEach(([label, val]) => {
    doc.setFont("helvetica", "normal");
    doc.setTextColor(70, 70, 80);
    doc.text(label, 20, y);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(20, 20, 30);
    doc.text(val, 190, y, { align: "right" });
    y += 6;
  });

  // SECCIÓN 2: DESGLOSE POR MEDIO DE PAGO
  y += 4;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(20, 20, 30);
  doc.text("2. DESGLOSE POR MEDIO DE PAGO", 15, y);

  y += 6;
  const paymentRows = paidRows(data).map(([name, n, total]) => [`${name} (${n})`, formatPrice(total)]);

  paymentRows.forEach(([label, val]) => {
    doc.setFont("helvetica", "normal");
    doc.setTextColor(70, 70, 80);
    doc.text(label, 20, y);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(20, 20, 30);
    doc.text(val, 190, y, { align: "right" });
    y += 5.5;
  });

  // SECCIÓN 3: CONCILIACIÓN Y ARQUEO FÍSICO
  y += 5;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(20, 20, 30);
  doc.text("3. CONCILIACIÓN Y ARQUEO FÍSICO DE CAJA", 15, y);

  y += 4;
  doc.setFillColor(242, 244, 248);
  doc.roundedRect(15, y, 180, 26, 3, 3, "F");

  y += 7;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(50, 50, 60);
  doc.text("Efectivo Teórico Esperado:", 22, y);
  doc.text(formatPrice(data.expectedCash), 90, y, { align: "right" });

  doc.text("Efectivo Físico Contado:", 112, y);
  doc.text(formatPrice(data.actualCashCounted), 185, y, { align: "right" });

  y += 8;
  doc.setFontSize(10);
  doc.text("Diferencia / Estado del Cuadre:", 22, y);
  const diffLabel =
    data.cashDifference === 0
      ? "$ 0 (EXACTO / CUADRADO PERFECTO)"
      : data.cashDifference > 0
      ? `+${formatPrice(data.cashDifference)} (SOBRANTE EN CAJA)`
      : `-${formatPrice(Math.abs(data.cashDifference))} (FALTANTE EN CAJA)`;

  if (data.cashDifference >= 0) {
    doc.setTextColor(46, 125, 50);
  } else {
    doc.setTextColor(211, 47, 47);
  }
  doc.text(diffLabel, 185, y, { align: "right" });

  if (data.notes) {
    y += 10;
    doc.setFontSize(8.5);
    doc.setTextColor(80, 80, 90);
    doc.text(`Observaciones: ${data.notes}`, 15, y);
  }

  // Firmas de Responsabilidad
  y = 232;
  doc.setDrawColor(180, 180, 190);
  doc.line(25, y, 90, y);
  doc.line(120, y, 185, y);

  y += 5;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(40, 40, 50);
  doc.text("Firma Cajero(a) Responsable", 57, y, { align: "center" });
  doc.text("Firma Administrador / Auditor", 152, y, { align: "center" });

  y += 4.5;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(110, 110, 120);
  doc.text(`${data.closedBy}`, 57, y, { align: "center" });
  doc.text(getBusiness().name, 152, y, { align: "center" });

  // Pie de página
  doc.setFontSize(7.5);
  doc.setTextColor(140, 140, 150);
  doc.text(
    "Control interno de caja. No es un documento fiscal. Mesavia POS",
    105,
    285,
    { align: "center" }
  );

  doc.save(`Cierre_Caja_${data.reportId}.pdf`);
}

export default function ShiftReportModal({
  open,
  onClose,
  data,
}: ShiftReportModalProps) {
  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPDF = () => {
    generateShiftPDF(data);
  };

  const handleShareWhatsApp = () => {
    const diffText =
      data.cashDifference === 0
        ? "Exacto ($ 0)"
        : data.cashDifference > 0
        ? `+${formatPrice(data.cashDifference)} (Sobrante)`
        : `-${formatPrice(Math.abs(data.cashDifference))} (Faltante)`;

    const message = `*${getBusiness().name} - ${getBranch()?.name}*
*CIERRE DE CAJA*
ID Reporte: #${data.reportId}
Fecha: ${new Date(data.closedAt).toLocaleString("es-CO")}
Responsable: ${data.closedBy}

*RESUMEN FINANCIERO:*
• Efectivo Cobrado en Ventas: ${formatPrice(data.totalCash)}
• Ventas Totales (${data.orderCount} pedidos): ${formatPrice(data.totalSales)}
• Gastos Efectivo: -${formatPrice(data.expensesCash)}
• Devoluciones: -${formatPrice(data.totalRefunded)}

*DESGLOSE DE MEDIOS DE PAGO:*
${paidRows(data).map(([name, n, total]) => `• ${name} (${n}): ${formatPrice(total)}`).join("\n")}

*ARQUEO FÍSICO DE CAJA:*
• Efectivo Esperado en Cajón: ${formatPrice(data.expectedCash)}
• Efectivo Físico Contado: ${formatPrice(data.actualCashCounted)}
• Diferencia: ${diffText}
${data.notes ? `\nObservaciones: ${data.notes}` : ""}

Mesavia POS`;

    window.open(
      `https://api.whatsapp.com/send?text=${encodeURIComponent(message)}`,
      "_blank"
    );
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
        {/* Contenedor imprimible estilo tirilla térmica */}
        <Box
          id="printable-shift-report"
          sx={{
            bgcolor: "#ffffff",
            color: "#111111",
            p: 3,
            borderRadius: "12px",
            boxShadow: "0 4px 20px rgba(0,0,0,0.5)",
            fontFamily: "'Courier New', Courier, monospace",
            fontSize: "0.8rem",
            lineHeight: 1.35,
          }}
        >
          {/* Encabezado */}
          <Box sx={{ textAlign: "center", mb: 1.5 }}>
            <Typography variant="h6" fontWeight={900} sx={{ color: "#111", fontSize: "1.05rem" }}>{getBusiness().name}</Typography>
            <Typography variant="caption" sx={{ fontWeight: 800, color: "#333", display: "block" }}>CIERRE DE CAJA</Typography>
          </Box>

          <Divider sx={{ my: 1, borderStyle: "dashed", borderColor: "#888" }} />

          {/* Metadatos */}
          <Box sx={{ fontSize: "0.74rem", color: "#333", mb: 1 }}>
            <Box sx={{ display: "flex", justifyContent: "space-between" }}>
              <span>REPORTE N°:</span>
              <strong>#{data.reportId}</strong>
            </Box>
            <Box sx={{ display: "flex", justifyContent: "space-between" }}>
              <span>FECHA / HORA:</span>
              <span>{new Date(data.closedAt).toLocaleString("es-CO")}</span>
            </Box>
            <Box sx={{ display: "flex", justifyContent: "space-between" }}>
              <span>RESPONSABLE:</span>
              <strong>{data.closedBy}</strong>
            </Box>
            <Box sx={{ display: "flex", justifyContent: "space-between" }}>
              <span>SUCURSAL:</span>
              <span>{getBranch()?.name}</span>
            </Box>
          </Box>

          <Divider sx={{ my: 1, borderStyle: "dashed", borderColor: "#888" }} />

          {/* Resumen General */}
          <Box sx={{ fontSize: "0.76rem", color: "#222", mb: 1.2 }}>
            <Box sx={{ display: "flex", justifyContent: "space-between", py: 0.2 }}>
              <span>EFECTIVO COBRADO EN VENTAS:</span>
              <strong>{formatPrice(data.totalCash)}</strong>
            </Box>
            <Box sx={{ display: "flex", justifyContent: "space-between", py: 0.2 }}>
              <span>VENTA TOTAL ({data.orderCount} Pedidos):</span>
              <strong style={{ color: "#000" }}>{formatPrice(data.totalSales)}</strong>
            </Box>
            <Box sx={{ display: "flex", justifyContent: "space-between", py: 0.2 }}>
              <span>GASTOS / SALIDAS EFECTIVO:</span>
              <strong style={{ color: "#d32f2f" }}>-{formatPrice(data.expensesCash)}</strong>
            </Box>
            {data.totalRefunded > 0 && (
              <Box sx={{ display: "flex", justifyContent: "space-between", py: 0.2 }}>
                <span>DEVOLUCIONES REALIZADAS:</span>
                <strong style={{ color: "#d32f2f" }}>-{formatPrice(data.totalRefunded)}</strong>
              </Box>
            )}
          </Box>

          <Divider sx={{ my: 1, borderStyle: "dashed", borderColor: "#888" }} />

          {/* Desglose por Medio de Pago */}
          <Box sx={{ mb: 1.5 }}>
            <Typography
              variant="caption"
              fontWeight={900}
              sx={{ color: "#111", display: "block", mb: 0.5, fontSize: "0.74rem" }}
            >
              DESGLOSE POR MEDIO DE PAGO:
            </Typography>

            {paidRows(data).map(([name, n, total]) => (
              <Box key={name} sx={{ display: "flex", justifyContent: "space-between", py: 0.2, fontSize: "0.75rem" }}>
                <span>{name} ({n}):</span>
                <strong>{formatPrice(total)}</strong>
              </Box>
            ))}
            {data.totalTransfer > 0 && (
              <Box sx={{ display: "flex", justifyContent: "space-between", py: 0.2, fontSize: "0.75rem" }}>
                <span>• Otras Transf ({data.countTransfer} trs):</span>
                <strong>{formatPrice(data.totalTransfer)}</strong>
              </Box>
            )}
          </Box>

          <Divider sx={{ my: 1, borderStyle: "dashed", borderColor: "#888" }} />

          {/* Arqueo de Caja Físico */}
          <Box sx={{ fontSize: "0.8rem", color: "#111", mb: 1.5 }}>
            <Box sx={{ display: "flex", justifyContent: "space-between", py: 0.2 }}>
              <span>EFECTIVO ESPERADO:</span>
              <strong>{formatPrice(data.expectedCash)}</strong>
            </Box>
            <Box sx={{ display: "flex", justifyContent: "space-between", py: 0.2 }}>
              <span>EFECTIVO CONTADO:</span>
              <strong>{formatPrice(data.actualCashCounted)}</strong>
            </Box>

            <Divider sx={{ my: 0.6, borderColor: "#333" }} />

            <Box
              sx={{
                display: "flex",
                justifyContent: "space-between",
                py: 0.4,
                fontSize: "0.95rem",
                fontWeight: 900,
              }}
            >
              <span>DIFERENCIA / CUADRE:</span>
              <span
                style={{
                  color:
                    data.cashDifference === 0
                      ? "#2e7d32"
                      : data.cashDifference > 0
                      ? "#2e7d32"
                      : "#d32f2f",
                }}
              >
                {data.cashDifference === 0
                  ? "$ 0 (EXACTO)"
                  : data.cashDifference > 0
                  ? `+${formatPrice(data.cashDifference)} (SOBRANTE)`
                  : `-${formatPrice(Math.abs(data.cashDifference))} (FALTANTE)`}
              </span>
            </Box>
          </Box>

          {data.notes && (
            <Box
              sx={{
                fontSize: "0.72rem",
                color: "#444",
                mb: 1.5,
                p: 1,
                bgcolor: "#f5f5f5",
                borderRadius: "4px",
              }}
            >
              <strong>Notas: </strong> {data.notes}
            </Box>
          )}

          {/* Firmas de Responsabilidad */}
          <Box sx={{ mt: 3, pt: 2, borderTop: "1px solid #aaa", textAlign: "center" }}>
            <Box sx={{ display: "flex", justifyContent: "space-between", mt: 1 }}>
              <Box
                sx={{
                  width: "45%",
                  borderTop: "1px solid #333",
                  pt: 0.4,
                  fontSize: "0.68rem",
                }}
              >
                <span>Firma Cajero(a)</span>
              </Box>
              <Box
                sx={{
                  width: "45%",
                  borderTop: "1px solid #333",
                  pt: 0.4,
                  fontSize: "0.68rem",
                }}
              >
                <span>Firma Administrador</span>
              </Box>
            </Box>
            <Typography
              variant="caption"
              sx={{
                color: "#777",
                display: "block",
                fontSize: "0.62rem",
                mt: 1.5,
              }}
            >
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
            onClick={handleShareWhatsApp}
            startIcon={<WhatsAppIcon sx={{ color: "var(--ok)" }} />}
            sx={{
              color: "var(--ink)",
              borderColor: "var(--line-strong)",
              textTransform: "none",
              borderRadius: "14px",
              fontWeight: 700,
              fontSize: "0.82rem",
              "&:hover": {
                borderColor: "var(--ok)",
                bgcolor: "var(--ok-soft)",
              },
            }}
          >
            WhatsApp
          </Button>

          <Button
            variant="outlined"
            onClick={handleDownloadPDF}
            startIcon={<PictureAsPdfIcon sx={{ color: "var(--bad)" }} />}
            sx={{
              color: "var(--ink)",
              borderColor: "var(--bad)",
              textTransform: "none",
              borderRadius: "14px",
              fontWeight: 800,
              fontSize: "0.82rem",
              "&:hover": {
                borderColor: "var(--bad)",
                bgcolor: "var(--bad-soft)",
              },
            }}
          >
            Descargar PDF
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
            Imprimir (80mm)
          </Button>
        </Box>
      </DialogActions>
    </Dialog>
  );
}
