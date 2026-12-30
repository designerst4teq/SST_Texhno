"use client";

import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import type { BusinessSettingsDTO, InvoiceDTO, QuotationDTO } from "@/types";
import { formatDate, formatNumber, numberToIndianWords } from "./format";

const NAVY: [number, number, number] = [11, 25, 44];
const BLUE: [number, number, number] = [29, 78, 216];
const SLATE: [number, number, number] = [71, 85, 105];
const LIGHT_BG: [number, number, number] = [241, 245, 249];
const BORDER: [number, number, number] = [203, 213, 225];

function drawPdfHeader(
  doc: jsPDF,
  settings: BusinessSettingsDTO,
  docTitle: string,
  docNumber: string,
  docDate: string,
  extraMeta?: { label: string; value: string }[]
): number {
  const pageWidth = doc.internal.pageSize.getWidth();

  // Top Navy banner bar
  doc.setFillColor(...NAVY);
  doc.rect(0, 0, pageWidth, 34, "F");

  // Blue accent strip
  doc.setFillColor(...BLUE);
  doc.rect(0, 34, pageWidth, 2.5, "F");

  // Logo emblem box
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(12, 6, 20, 20, 2.5, 2.5, "F");
  doc.setDrawColor(...BLUE);
  doc.setLineWidth(0.7);
  doc.roundedRect(14, 8, 16, 16, 2, 2, "S");
  doc.setTextColor(...NAVY);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.text("SST", 22, 18.2, { align: "center" });

  // Business Name & Tagline
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16.5);
  doc.text(settings.businessName.toUpperCase(), 37, 13);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.8);
  doc.setTextColor(147, 197, 253);
  doc.text(settings.tagline || "SAFE - SECURE - TRUSTWORTHY", 37, 18.2);

  doc.setFontSize(7.8);
  doc.setTextColor(226, 232, 240);
  doc.text(`Proprietor: ${settings.proprietor}`, 37, 23.2);
  const phones = [settings.phonePrimary, settings.phoneSecondary].filter(Boolean).join(" / ");
  doc.text(`Ph: ${phones}  |  ${settings.email}`, 37, 27.6);
  doc.text(settings.address, 37, 31.6);

  // Document Title badge on right
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13.5);
  doc.text(docTitle, pageWidth - 12, 13, { align: "right" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.2);
  doc.setTextColor(219, 234, 254);
  doc.text(`No: ${docNumber}`, pageWidth - 12, 19, { align: "right" });
  doc.text(`Date: ${formatDate(docDate)}`, pageWidth - 12, 23.5, { align: "right" });

  if (settings.gstNumber) {
    doc.text(`GSTIN: ${settings.gstNumber}`, pageWidth - 12, 28, { align: "right" });
  }
  if (extraMeta && extraMeta.length > 0) {
    let y = settings.gstNumber ? 32 : 28;
    extraMeta.forEach((m) => {
      doc.text(`${m.label}: ${m.value}`, pageWidth - 12, y, { align: "right" });
      y += 4;
    });
  }

  return 42;
}

export function generateInvoicePDF(
  invoice: InvoiceDTO,
  settings: BusinessSettingsDTO
): void {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 12;

  const isInterState = invoice.taxType === "INTER_STATE";
  let y = drawPdfHeader(
    doc,
    settings,
    invoice.status === "Cancelled" ? "CANCELLED INVOICE" : "TAX INVOICE",
    invoice.invoiceNumber,
    invoice.invoiceDate,
    [{ label: "Supply", value: isInterState ? "Inter-State (IGST)" : "Intra-State (CGST+SGST)" }]
  );

  // Bill To & Invoice Meta boxes
  doc.setFillColor(...LIGHT_BG);
  doc.setDrawColor(...BORDER);
  doc.setLineWidth(0.3);
  doc.roundedRect(margin, y, 114, 28, 2, 2, "FD");
  doc.roundedRect(margin + 118, y, pageWidth - margin * 2 - 118, 28, 2, 2, "FD");

  doc.setTextColor(...BLUE);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.text("BILL TO", margin + 4, y + 5.5);

  doc.setTextColor(...NAVY);
  doc.setFontSize(10);
  doc.text(invoice.customerSnapshot.name, margin + 4, y + 11);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...SLATE);
  doc.text(`ID: ${invoice.customerSnapshot.customerId}  |  Ph: ${invoice.customerSnapshot.mobile}`, margin + 4, y + 15.8);
  const addressLines = doc.splitTextToSize(invoice.customerSnapshot.address || "", 106);
  doc.text(addressLines.slice(0, 2), margin + 4, y + 20.2);
  if (invoice.customerSnapshot.gstNumber) {
    doc.text(`GSTIN: ${invoice.customerSnapshot.gstNumber}`, margin + 4, y + 26.2);
  }

  // Right meta summary box
  const mx = margin + 122;
  doc.setTextColor(...BLUE);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.text("PAYMENT STATUS", mx, y + 5.5);

  const statusColor: [number, number, number] =
    invoice.paymentStatus === "Paid"
      ? [5, 150, 105]
      : invoice.paymentStatus === "Partially Paid"
      ? [217, 119, 6]
      : [220, 38, 38];
  doc.setTextColor(...statusColor);
  doc.setFontSize(10.5);
  doc.text(invoice.paymentStatus.toUpperCase(), mx, y + 11.5);

  doc.setTextColor(...SLATE);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.text(`State: ${invoice.customerSnapshot.state || "Tamil Nadu"}`, mx, y + 17);
  doc.text(`Tax Mode: ${isInterState ? "IGST" : "CGST + SGST"}`, mx, y + 21.5);
  doc.text(`Grand Total: Rs. ${formatNumber(invoice.grandTotal)}`, mx, y + 26);

  y += 33;

  // Items Table
  const headColumns = isInterState
    ? ["#", "Item & Description", "HSN/SAC", "Qty", "Rate", "Disc", "Taxable", "IGST", "Total"]
    : ["#", "Item & Description", "HSN/SAC", "Qty", "Rate", "Disc", "Taxable", "CGST", "SGST", "Total"];

  const tableRows = invoice.items.map((item, idx) => {
    const desc = `${item.name}${item.category ? `\n(${item.category})` : ""}`;
    const base = [
      String(idx + 1),
      desc,
      item.hsnSac || "-",
      String(item.quantity),
      formatNumber(item.rate),
      item.discountAmount > 0 ? formatNumber(item.discountAmount) : "-",
      formatNumber(item.taxableAmount),
    ];
    if (isInterState) {
      return [
        ...base,
        `${formatNumber(item.igstAmount)}\n(${item.igstRate}%)`,
        formatNumber(item.lineTotal),
      ];
    }
    return [
      ...base,
      `${formatNumber(item.cgstAmount)}\n(${item.cgstRate}%)`,
      `${formatNumber(item.sgstAmount)}\n(${item.sgstRate}%)`,
      formatNumber(item.lineTotal),
    ];
  });

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [headColumns],
    body: tableRows,
    theme: "grid",
    styles: {
      fontSize: 7.4,
      cellPadding: 2.2,
      textColor: [15, 23, 42],
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
      valign: "middle",
    },
    headStyles: {
      fillColor: NAVY,
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 7.2,
      halign: "center",
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: isInterState
      ? {
          0: { cellWidth: 7, halign: "center" },
          1: { cellWidth: 55 },
          2: { cellWidth: 16, halign: "center" },
          3: { cellWidth: 10, halign: "center" },
          4: { cellWidth: 19, halign: "right" },
          5: { cellWidth: 16, halign: "right" },
          6: { cellWidth: 21, halign: "right" },
          7: { cellWidth: 20, halign: "right" },
          8: { cellWidth: 22, halign: "right", fontStyle: "bold" },
        }
      : {
          0: { cellWidth: 7, halign: "center" },
          1: { cellWidth: 46 },
          2: { cellWidth: 15, halign: "center" },
          3: { cellWidth: 9, halign: "center" },
          4: { cellWidth: 18, halign: "right" },
          5: { cellWidth: 15, halign: "right" },
          6: { cellWidth: 19, halign: "right" },
          7: { cellWidth: 18, halign: "right" },
          8: { cellWidth: 18, halign: "right" },
          9: { cellWidth: 21, halign: "right", fontStyle: "bold" },
        },
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  y = (doc as any).lastAutoTable.finalY + 5;

  // Ensure space for totals + footer
  if (y > pageHeight - 92) {
    doc.addPage();
    y = 18;
  }

  // Left: Amount in words & Bank Details
  const leftW = 104;
  doc.setFillColor(...LIGHT_BG);
  doc.setDrawColor(...BORDER);
  doc.roundedRect(margin, y, leftW, 18, 1.5, 1.5, "FD");
  doc.setTextColor(...BLUE);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.2);
  doc.text("AMOUNT IN WORDS", margin + 3, y + 4.5);
  doc.setTextColor(...NAVY);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.2);
  const wordsLines = doc.splitTextToSize(numberToIndianWords(invoice.grandTotal), leftW - 6);
  doc.text(wordsLines, margin + 3, y + 9.5);

  // Payment details box
  if (settings.bankName || settings.accountNumber || settings.upiId) {
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(margin, y + 21, leftW, 24, 1.5, 1.5, "FD");
    doc.setTextColor(...BLUE);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.2);
    doc.text("PAYMENT / BANK DETAILS", margin + 3, y + 25.5);
    doc.setTextColor(...SLATE);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.6);
    let by = y + 30;
    if (settings.bankName) {
      doc.text(`Bank: ${settings.bankName} (${settings.branch || "Trichy"})`, margin + 3, by);
      by += 4;
    }
    if (settings.accountNumber) {
      doc.text(`A/C No: ${settings.accountNumber}  |  IFSC: ${settings.ifscCode}`, margin + 3, by);
      by += 4;
    }
    if (settings.upiId) {
      doc.text(`UPI ID: ${settings.upiId}`, margin + 3, by);
    }
  }

  // Right: Totals breakdown
  const rightX = margin + leftW + 6;
  const rightW = pageWidth - margin - rightX;
  const summaryRows: [string, string][] = [
    ["Subtotal", `Rs. ${formatNumber(invoice.subtotal)}`],
  ];
  if (invoice.totalDiscount > 0) {
    summaryRows.push(["Total Discount", `- Rs. ${formatNumber(invoice.totalDiscount)}`]);
  }
  summaryRows.push(["Taxable Amount", `Rs. ${formatNumber(invoice.taxableAmount)}`]);
  if (isInterState) {
    summaryRows.push(["IGST Total", `Rs. ${formatNumber(invoice.igstTotal)}`]);
  } else {
    summaryRows.push(["CGST Total", `Rs. ${formatNumber(invoice.cgstTotal)}`]);
    summaryRows.push(["SGST Total", `Rs. ${formatNumber(invoice.sgstTotal)}`]);
  }
  if (invoice.roundOff !== 0) {
    summaryRows.push([
      "Round Off",
      `${invoice.roundOff > 0 ? "+" : ""}Rs. ${formatNumber(invoice.roundOff)}`,
    ]);
  }

  autoTable(doc, {
    startY: y,
    margin: { left: rightX, right: margin },
    tableWidth: rightW,
    body: [
      ...summaryRows,
      ["GRAND TOTAL", `Rs. ${formatNumber(invoice.grandTotal)}`],
      ["Paid Amount", `Rs. ${formatNumber(invoice.paidAmount)}`],
      ["Balance Due", `Rs. ${formatNumber(invoice.balanceAmount)}`],
    ],
    theme: "plain",
    styles: {
      fontSize: 8,
      cellPadding: 2,
      textColor: [30, 41, 59],
    },
    columnStyles: {
      0: { halign: "left" },
      1: { halign: "right", fontStyle: "bold" },
    },
    didParseCell(data) {
      const idx = data.row.index;
      if (idx === summaryRows.length) {
        data.cell.styles.fillColor = NAVY;
        data.cell.styles.textColor = [255, 255, 255];
        data.cell.styles.fontStyle = "bold";
        data.cell.styles.fontSize = 9;
      } else if (idx === summaryRows.length + 2 && invoice.balanceAmount > 0) {
        data.cell.styles.textColor = [185, 28, 28];
        data.cell.styles.fontStyle = "bold";
      } else if (idx === summaryRows.length + 1) {
        data.cell.styles.textColor = [4, 120, 87];
      }
    },
  });

  // Terms & Conditions + Signature
  const footerY = Math.max(pageHeight - 52, y + 52);
  doc.setDrawColor(...BORDER);
  doc.line(margin, footerY, pageWidth - margin, footerY);

  doc.setTextColor(...BLUE);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.text("TERMS & CONDITIONS", margin, footerY + 5);

  doc.setTextColor(...SLATE);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.8);
  const termsText = (invoice.terms || settings.termsAndConditions || "").split("\n").slice(0, 6);
  let ty = footerY + 9.5;
  termsText.forEach((line, i) => {
    const wrapped = doc.splitTextToSize(`${i + 1}. ${line}`, 118);
    doc.text(wrapped, margin, ty);
    ty += wrapped.length * 3.1;
  });

  // Signature block
  const sigX = pageWidth - margin - 58;
  doc.setTextColor(...NAVY);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.text(`For ${settings.businessName}`, sigX + 29, footerY + 6, { align: "center" });

  doc.setDrawColor(...NAVY);
  doc.setLineWidth(0.3);
  doc.line(sigX + 6, footerY + 26, sigX + 52, footerY + 26);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.text("Authorized Signatory", sigX + 29, footerY + 30.5, { align: "center" });
  doc.setTextColor(...SLATE);
  doc.setFontSize(7);
  doc.text(settings.proprietor, sigX + 29, footerY + 34.5, { align: "center" });

  // Bottom strip
  doc.setFillColor(...NAVY);
  doc.rect(0, pageHeight - 9, pageWidth, 9, "F");
  doc.setTextColor(191, 219, 254);
  doc.setFontSize(7);
  doc.text(
    `${settings.businessName}  •  ${settings.tagline}  •  Thank you for your business!`,
    pageWidth / 2,
    pageHeight - 3.5,
    { align: "center" }
  );

  doc.save(`${invoice.invoiceNumber}.pdf`);
}

export function generateQuotationPDF(
  quotation: QuotationDTO,
  settings: BusinessSettingsDTO
): void {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 12;
  const isInterState = quotation.taxType === "INTER_STATE";

  let y = drawPdfHeader(
    doc,
    settings,
    "QUOTATION",
    quotation.quotationNumber,
    quotation.quotationDate,
    quotation.validUntil ? [{ label: "Valid Until", value: formatDate(quotation.validUntil) }] : []
  );

  doc.setFillColor(...LIGHT_BG);
  doc.setDrawColor(...BORDER);
  doc.roundedRect(margin, y, pageWidth - margin * 2, 24, 2, 2, "FD");

  doc.setTextColor(...BLUE);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.text("QUOTATION FOR", margin + 4, y + 5.5);

  doc.setTextColor(...NAVY);
  doc.setFontSize(10);
  doc.text(quotation.customerSnapshot.name, margin + 4, y + 11);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...SLATE);
  doc.text(`Ph: ${quotation.customerSnapshot.mobile}  |  ID: ${quotation.customerSnapshot.customerId}`, margin + 4, y + 15.8);
  doc.text(quotation.customerSnapshot.address || "", margin + 4, y + 20.5);

  doc.setTextColor(...BLUE);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.text(`Status: ${quotation.status.toUpperCase()}`, pageWidth - margin - 4, y + 11, {
    align: "right",
  });
  y += 29;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [["#", "Product / Service", "HSN/SAC", "Qty", "Rate", "Disc", "Taxable", "GST", "Total"]],
    body: quotation.items.map((item, idx) => [
      String(idx + 1),
      `${item.name}${item.description ? `\n${item.description}` : ""}`,
      item.hsnSac || "-",
      String(item.quantity),
      formatNumber(item.rate),
      item.discountAmount > 0 ? formatNumber(item.discountAmount) : "-",
      formatNumber(item.taxableAmount),
      `${formatNumber(item.gstAmount)}\n(${item.gstPercentage}%)`,
      formatNumber(item.lineTotal),
    ]),
    theme: "grid",
    styles: { fontSize: 7.5, cellPadding: 2.3, lineColor: [226, 232, 240], lineWidth: 0.2 },
    headStyles: { fillColor: NAVY, textColor: [255, 255, 255], halign: "center" },
    columnStyles: {
      0: { cellWidth: 8, halign: "center" },
      1: { cellWidth: 56 },
      2: { cellWidth: 16, halign: "center" },
      3: { cellWidth: 10, halign: "center" },
      4: { cellWidth: 19, halign: "right" },
      5: { cellWidth: 16, halign: "right" },
      6: { cellWidth: 20, halign: "right" },
      7: { cellWidth: 20, halign: "right" },
      8: { cellWidth: 21, halign: "right", fontStyle: "bold" },
    },
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  y = (doc as any).lastAutoTable.finalY + 6;

  autoTable(doc, {
    startY: y,
    margin: { left: pageWidth - margin - 78, right: margin },
    tableWidth: 78,
    body: [
      ["Subtotal", `Rs. ${formatNumber(quotation.subtotal)}`],
      ["Discount", `- Rs. ${formatNumber(quotation.totalDiscount)}`],
      ["Taxable Amount", `Rs. ${formatNumber(quotation.taxableAmount)}`],
      ...(isInterState
        ? [["IGST Total", `Rs. ${formatNumber(quotation.igstTotal)}`]]
        : [
            ["CGST Total", `Rs. ${formatNumber(quotation.cgstTotal)}`],
            ["SGST Total", `Rs. ${formatNumber(quotation.sgstTotal)}`],
          ]),
      ["ESTIMATED TOTAL", `Rs. ${formatNumber(quotation.grandTotal)}`],
    ],
    theme: "plain",
    styles: { fontSize: 8.2, cellPadding: 2 },
    columnStyles: { 1: { halign: "right", fontStyle: "bold" } },
    didParseCell(data) {
      if (data.row.index === (isInterState ? 4 : 5)) {
        data.cell.styles.fillColor = NAVY;
        data.cell.styles.textColor = [255, 255, 255];
        data.cell.styles.fontSize = 9;
      }
    },
  });

  doc.setTextColor(...NAVY);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.text(`Amount in Words: ${numberToIndianWords(quotation.grandTotal)}`, margin, y + 6);

  if (quotation.notes) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(...SLATE);
    doc.text(doc.splitTextToSize(`Notes: ${quotation.notes}`, 98), margin, y + 14);
  }

  doc.setFillColor(...NAVY);
  doc.rect(0, pageHeight - 9, pageWidth, 9, "F");
  doc.setTextColor(191, 219, 254);
  doc.setFontSize(7);
  doc.text(
    `${settings.businessName}  •  ${settings.tagline}  •  Computer Generated Quotation`,
    pageWidth / 2,
    pageHeight - 3.5,
    { align: "center" }
  );

  doc.save(`${quotation.quotationNumber}.pdf`);
}

export function generateReportPDF(
  title: string,
  subtitle: string,
  headers: string[],
  rows: (string | number)[][],
  fileName: string
): void {
  const doc = new jsPDF({ orientation: headers.length > 6 ? "landscape" : "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFillColor(...NAVY);
  doc.rect(0, 0, pageWidth, 22, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text(`SST Techno-Creatives — ${title}`, 12, 10.5);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.2);
  doc.setTextColor(191, 219, 254);
  doc.text(`${subtitle}  |  Generated: ${formatDate(new Date(), "dd MMM yyyy, hh:mm a")}`, 12, 16.5);

  autoTable(doc, {
    startY: 28,
    margin: { left: 12, right: 12 },
    head: [headers],
    body: rows.map((r) => r.map((cell) => String(cell ?? ""))),
    theme: "grid",
    styles: { fontSize: 7.6, cellPadding: 2.2 },
    headStyles: { fillColor: BLUE, textColor: [255, 255, 255], fontStyle: "bold" },
    alternateRowStyles: { fillColor: [248, 250, 252] },
  });

  doc.save(`${fileName}.pdf`);
}
