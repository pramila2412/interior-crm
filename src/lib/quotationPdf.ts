import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { Quotation } from '../api/db';

interface CustomerContact {
  name?: string;
  phone?: string;
  address?: string;
}

interface StudioInfo {
  name?: string;
  address?: string;
  phone?: string;
  email?: string;
}

const formatCurrency = (amount: number) =>
  `Rs. ${Number(amount || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;

export function downloadQuotationPdf(
  quotation: Quotation,
  customer?: CustomerContact,
  studio?: StudioInfo
) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const brandColor: [number, number, number] = [161, 132, 92]; // #A1845C
  const darkColor: [number, number, number] = [17, 17, 17]; // #111111
  const mutedColor: [number, number, number] = [107, 114, 128];

  const studioName = studio?.name || 'AuraDesign';
  const studioAddress = studio?.address || 'MG Road, Ernakulam, Kerala 682016';
  const studioPhone = studio?.phone || '+91 98765 43210';
  const studioEmail = studio?.email || 'hello@auradesign.in';

  // Top accent bar
  doc.setFillColor(...brandColor);
  doc.rect(0, 0, pageWidth, 6, 'F');

  // Brand header (left)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(...brandColor);
  doc.text(studioName, 44, 58);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...mutedColor);
  doc.text('Bespoke Interior Design & Turnkey Execution', 44, 74);
  doc.text(`${studioAddress} | ${studioPhone}`, 44, 88);
  doc.text(studioEmail, 44, 102);

  // Quotation header (right)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(...darkColor);
  doc.text('QUOTATION', pageWidth - 44, 58, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(...mutedColor);
  const formattedDate = quotation.date
    ? new Date(quotation.date).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : new Date().toLocaleDateString('en-IN');
  doc.text(`Date: ${formattedDate}`, pageWidth - 44, 76, { align: 'right' });
  doc.text(`Ref: #${quotation.id.slice(-8).toUpperCase()}`, pageWidth - 44, 90, { align: 'right' });
  doc.text(`Status: ${quotation.status}`, pageWidth - 44, 104, { align: 'right' });

  // Divider line
  doc.setDrawColor(230, 228, 224);
  doc.setLineWidth(1);
  doc.line(44, 122, pageWidth - 44, 122);

  // Bill To section
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...mutedColor);
  doc.text('BILL TO', 44, 146);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(...darkColor);
  doc.text(customer?.name || quotation.customerName, 44, 164);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(75, 85, 99);
  let billY = 180;
  doc.text(`Project: ${quotation.projectName}`, 44, billY);
  if (customer?.phone) {
    billY += 14;
    doc.text(`Phone: ${customer.phone}`, 44, billY);
  }
  if (customer?.address) {
    billY += 14;
    doc.text(`Address: ${customer.address}`, 44, billY, { maxWidth: 280 });
  }

  // Line items table
  const rows = (quotation.items || []).map((item) => [
    item.description ? `${item.item}\n${item.description}` : item.item,
    String(item.qty),
    formatCurrency(item.rate),
    formatCurrency(item.qty * item.rate),
  ]);

  autoTable(doc, {
    startY: Math.max(billY + 28, 226),
    margin: { left: 44, right: 44 },
    head: [['DESCRIPTION', 'QTY', 'RATE', 'AMOUNT']],
    body: rows,
    theme: 'plain',
    headStyles: {
      fillColor: [247, 247, 245],
      textColor: [107, 114, 128],
      fontStyle: 'bold',
      fontSize: 8.5,
      cellPadding: { top: 10, right: 8, bottom: 10, left: 8 },
    },
    bodyStyles: {
      textColor: [31, 41, 55],
      fontSize: 9.5,
      cellPadding: { top: 10, right: 8, bottom: 10, left: 8 },
    },
    columnStyles: {
      0: { cellWidth: 'auto' },
      1: { halign: 'center', cellWidth: 50 },
      2: { halign: 'right', cellWidth: 95 },
      3: { halign: 'right', cellWidth: 105, fontStyle: 'bold' },
    },
    didDrawCell: (data) => {
      if (data.section === 'body') {
        doc.setDrawColor(240, 239, 236);
        doc.setLineWidth(0.5);
        doc.line(
          data.cell.x,
          data.cell.y + data.cell.height,
          data.cell.x + data.cell.width,
          data.cell.y + data.cell.height
        );
      }
    },
  });

  // Totals section
  const finalY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 320) + 26;
  const labelX = pageWidth - 220;
  const valueX = pageWidth - 44;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(...mutedColor);
  doc.text('Subtotal', labelX, finalY);
  doc.setTextColor(...darkColor);
  doc.text(formatCurrency(quotation.subtotal), valueX, finalY, { align: 'right' });

  doc.setTextColor(...mutedColor);
  doc.text('GST (18%)', labelX, finalY + 20);
  doc.setTextColor(...darkColor);
  doc.text(formatCurrency(quotation.tax), valueX, finalY + 20, { align: 'right' });

  doc.setDrawColor(220, 217, 212);
  doc.setLineWidth(1);
  doc.line(labelX, finalY + 34, valueX, finalY + 34);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(...darkColor);
  doc.text('Total Estimate', labelX, finalY + 56);
  doc.setTextColor(...brandColor);
  doc.text(formatCurrency(quotation.total), valueX, finalY + 56, { align: 'right' });

  // Footer
  const pageHeight = doc.internal.pageSize.getHeight();
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...mutedColor);
  doc.text(
    `Thank you for choosing ${studioName}. This is an electronically generated quotation.`,
    pageWidth / 2,
    pageHeight - 32,
    { align: 'center' }
  );

  const safeProject = quotation.projectName.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '');
  doc.save(`Quotation-${safeProject || quotation.id.slice(-8)}.pdf`);
}
