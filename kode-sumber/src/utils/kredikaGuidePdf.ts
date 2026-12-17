import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  FOOTER_GUIDE_ORDER,
  FOOTER_GUIDES,
  type FooterGuideDocument,
  type FooterGuideSection,
  type FooterGuideTopicId,
} from '../data/footerGuides';
import { drawJustifiedParagraph, registerPlusJakartaSansFont } from './pdfFonts';

export {
  FOOTER_GUIDE_ORDER,
  FOOTER_GUIDES,
  type FooterGuideDocument,
  type FooterGuideSection,
  type FooterGuideTopicId,
};

export function drawKredikaPdfLogo(
  doc: jsPDF,
  x: number,
  y: number,
  sizeMm = 5.4
): void {
  doc.setFillColor(239, 246, 255);
  doc.setDrawColor(147, 197, 253);
  doc.setLineWidth(0.25);
  doc.roundedRect(x, y, sizeMm, sizeMm, 1.1, 1.1, 'FD');

  const s = sizeMm / 24;
  doc.setDrawColor(0, 160, 111);
  doc.setLineWidth(0.55);
  doc.line(x + 4.5 * s, y + 17 * s, x + 9.5 * s, y + 12 * s);
  doc.line(x + 9.5 * s, y + 12 * s, x + 13.5 * s, y + 15.5 * s);
  doc.line(x + 13.5 * s, y + 15.5 * s, x + 19.5 * s, y + 7.5 * s);

  doc.setDrawColor(30, 64, 175);
  doc.setLineWidth(0.55);
  doc.line(x + 15 * s, y + 7.5 * s, x + 19.5 * s, y + 7.5 * s);
  doc.line(x + 19.5 * s, y + 7.5 * s, x + 19.5 * s, y + 12 * s);
}

export async function downloadKredikaGuidePdf(topicId: FooterGuideTopicId): Promise<void> {
  const guide = FOOTER_GUIDES[topicId];
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const fontFamily = await registerPlusJakartaSansFont(doc);
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 16;
  const contentWidth = pageWidth - margin * 2;
  const now = new Date();
  const dateStr = `${now.getDate()}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`;

  // Clean formal letterhead header
  doc.setTextColor(15, 39, 74);
  doc.setFont(fontFamily, 'bold');
  doc.setFontSize(13.5);
  doc.text('KREDIKA INDONESIA', margin, 16);

  doc.setFont(fontFamily, 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text('Panduan Pembukuan & Kelayakan Pembiayaan UMKM · Edisi 2026', margin, 21);
  doc.text(`Kode: ${guide.docCode}`, pageWidth - margin, 16, { align: 'right' });
  doc.text(`Tanggal: ${dateStr}`, pageWidth - margin, 21, { align: 'right' });

  doc.setDrawColor(15, 39, 74);
  doc.setLineWidth(0.7);
  doc.line(margin, 24.5, pageWidth - margin, 24.5);
  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.2);
  doc.line(margin, 25.6, pageWidth - margin, 25.6);

  let cursorY = 34;

  // Title & subtitle
  doc.setTextColor(15, 39, 74);
  doc.setFont(fontFamily, 'bold');
  doc.setFontSize(12.5);
  const titleLines = doc.splitTextToSize(guide.title, contentWidth) as string[];
  doc.text(titleLines, margin, cursorY);
  cursorY += titleLines.length * 5.6 + 1.5;

  doc.setFont(fontFamily, 'normal');
  doc.setFontSize(9.2);
  doc.setTextColor(71, 85, 105);
  cursorY = drawJustifiedParagraph(doc, guide.subtitle, margin, cursorY, contentWidth, 4.5) + 4;

  // Summary block (clean white with crisp border)
  const summaryLines = doc.splitTextToSize(guide.summary, contentWidth - 8) as string[];
  const boxHeight = summaryLines.length * 4.5 + 7;
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.3);
  doc.rect(margin, cursorY, contentWidth, boxHeight, 'FD');
  doc.setTextColor(30, 41, 59);
  doc.setFont(fontFamily, 'normal');
  doc.setFontSize(9);
  drawJustifiedParagraph(doc, guide.summary, margin + 4, cursorY + 5.5, contentWidth - 8, 4.5);
  cursorY += boxHeight + 7;

  // Sections
  for (const section of guide.sections) {
    if (cursorY > pageHeight - 45) {
      doc.addPage();
      cursorY = 18;
    }
    doc.setFont(fontFamily, 'bold');
    doc.setFontSize(9.8);
    doc.setTextColor(15, 39, 74);
    doc.text(section.heading, margin, cursorY);
    cursorY += 4.8;

    doc.setFont(fontFamily, 'normal');
    doc.setFontSize(9);
    doc.setTextColor(51, 65, 85);
    cursorY = drawJustifiedParagraph(doc, section.body, margin, cursorY, contentWidth, 4.4) + 4.5;
  }

  // Table
  if (cursorY > pageHeight - 60) {
    doc.addPage();
    cursorY = 18;
  }

  doc.setFont(fontFamily, 'bold');
  doc.setFontSize(9.8);
  doc.setTextColor(15, 39, 74);
  doc.text(guide.tableTitle, margin, cursorY);

  autoTable(doc, {
    startY: cursorY + 3,
    margin: { left: margin, right: margin },
    theme: 'grid',
    styles: {
      font: fontFamily,
      fontSize: 8.3,
      cellPadding: 2.5,
      fillColor: [255, 255, 255],
      textColor: [15, 23, 42],
      lineColor: [203, 213, 225],
      lineWidth: 0.25,
    },
    headStyles: {
      font: fontFamily,
      fillColor: [30, 64, 175],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      lineColor: [30, 58, 138],
      lineWidth: 0.25,
    },
    bodyStyles: {
      fillColor: [255, 255, 255],
    },
    head: [guide.tableHead],
    body: guide.tableRows,
  });

  const meta = doc as jsPDF & { lastAutoTable?: { finalY: number } };
  cursorY = (meta.lastAutoTable?.finalY ?? cursorY + 40) + 8;

  if (cursorY > pageHeight - 32) {
    doc.addPage();
    cursorY = 20;
  }

  doc.setFont(fontFamily, 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    'Layanan bantuan resmi & konsultasi pencatatan UMKM: layanankredika@gmail.com',
    margin,
    cursorY
  );

  // Footnote & Kredika logo on every page
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i += 1) {
    doc.setPage(i);
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.2);
    doc.line(margin, pageHeight - 14, pageWidth - margin, pageHeight - 14);

    drawKredikaPdfLogo(doc, margin, pageHeight - 11.4, 5.2);

    doc.setFont(fontFamily, 'italic');
    doc.setFontSize(7.5);
    doc.setTextColor(30, 64, 175);
    doc.text(
      'Transaksi ini dibantu oleh perhitungan Kredika.',
      margin + 7,
      pageHeight - 8
    );

    doc.setFont(fontFamily, 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text(`Halaman ${i} dari ${pageCount}`, pageWidth - margin, pageHeight - 8, {
      align: 'right',
    });
  }

  doc.save(guide.fileName);
}
