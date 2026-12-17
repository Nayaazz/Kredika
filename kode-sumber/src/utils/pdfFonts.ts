import { jsPDF } from 'jspdf';

interface CachedJakartaFonts {
  regular: string;
  bold: string;
  italic: string;
}

let cachedFontsPromise: Promise<CachedJakartaFonts | null> | null = null;

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

async function fetchFontBase64(url: string): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to fetch font ${url}: ${res.status}`);
  }
  const buffer = await res.arrayBuffer();
  return arrayBufferToBase64(buffer);
}

async function loadJakartaFontFiles(): Promise<CachedJakartaFonts | null> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') {
    return null;
  }
  if (!cachedFontsPromise) {
    cachedFontsPromise = (async () => {
      try {
        const [regular, bold, italic] = await Promise.all([
          fetchFontBase64('/fonts/PlusJakartaSans-Regular.ttf'),
          fetchFontBase64('/fonts/PlusJakartaSans-Bold.ttf'),
          fetchFontBase64('/fonts/PlusJakartaSans-Italic.ttf'),
        ]);
        return { regular, bold, italic };
      } catch {
        cachedFontsPromise = null;
        return null;
      }
    })();
  }
  return cachedFontsPromise;
}

export const PDF_FONT_FAMILY = 'PlusJakartaSans';

export async function registerPlusJakartaSansFont(doc: jsPDF): Promise<string> {
  const fonts = await loadJakartaFontFiles();
  if (!fonts) {
    doc.setFont('helvetica', 'normal');
    return 'helvetica';
  }

  doc.addFileToVFS('PlusJakartaSans-Regular.ttf', fonts.regular);
  doc.addFileToVFS('PlusJakartaSans-Bold.ttf', fonts.bold);
  doc.addFileToVFS('PlusJakartaSans-Italic.ttf', fonts.italic);

  doc.addFont('PlusJakartaSans-Regular.ttf', PDF_FONT_FAMILY, 'normal');
  doc.addFont('PlusJakartaSans-Bold.ttf', PDF_FONT_FAMILY, 'bold');
  doc.addFont('PlusJakartaSans-Italic.ttf', PDF_FONT_FAMILY, 'italic');
  doc.addFont('PlusJakartaSans-Bold.ttf', PDF_FONT_FAMILY, 'bolditalic');

  doc.setFont(PDF_FONT_FAMILY, 'normal');
  return PDF_FONT_FAMILY;
}

export function drawJustifiedParagraph(
  doc: jsPDF,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeightMm: number
): number {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (!normalized) return y;
  const lines = doc.splitTextToSize(normalized, maxWidth) as string[];
  if (lines.length <= 1) {
    doc.text(lines, x, y);
  } else {
    doc.text(normalized, x, y, { maxWidth, align: 'justify' });
  }
  return y + lines.length * lineHeightMm;
}
