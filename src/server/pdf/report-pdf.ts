import 'server-only';
import { PDFDocument, StandardFonts, rgb, degrees, type PDFFont, type PDFPage } from 'pdf-lib';
import type { ReportDetail } from '@/server/reports/queries';
import { REPORT_TYPES } from '@/domain/report-drafting';
import { CITATION, keyOrder } from '@/domain/evidence';
import { formatDisplayDate } from '@/domain/dates';

const A4 = { w: 595.28, h: 841.89 };
const M = { x: 56, top: 64, bottom: 64 };
const INK = rgb(0.07, 0.09, 0.15);
const MUTED = rgb(0.42, 0.44, 0.5);
const CLAY = rgb(0.77, 0.34, 0.18);
const LINE = rgb(0.86, 0.85, 0.82);

/** The standard PDF fonts use WinAnsi encoding. Map common Unicode punctuation and drop anything else unencodable. */
const MAP: Record<string, string> = { '≥': '>=', '≤': '<=', '→': '->', '←': '<-', '−': '-', '‹': '<', '›': '>', ' ': ' ', ' ': ' ', ' ': ' ' };
const WINANSI_EXTRA = new Set(['‘', '’', '“', '”', '–', '—', '•', '…', '€', '™', '‚', '„', '†', '‡', '‰', 'Š', 'š', 'Œ', 'œ', 'Ž', 'ž', 'Ÿ', 'ƒ', 'ˆ', '˜']);
export function pdfSafe(text: string): string {
  return [...text].map((c) => MAP[c] ?? (c.charCodeAt(0) < 256 || WINANSI_EXTRA.has(c) ? c : '?')).join('').replace(/\t/g, '  ');
}

function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
  const out: string[] = [];
  for (const para of pdfSafe(text).split('\n')) {
    let line = '';
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(next, size) > width && line) {
        out.push(line);
        line = word;
      } else line = next;
    }
    out.push(line);
  }
  return out;
}

export async function renderReportPdf(r: ReportDetail): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(pdfSafe(r.title));
  doc.setAuthor(pdfSafe(r.authorName));
  doc.setCreator('Praxis');
  doc.setProducer('Praxis evidence-locked reporting');
  const serif = await doc.embedFont(StandardFonts.TimesRoman);
  const serifBold = await doc.embedFont(StandardFonts.TimesRomanBold);
  const sans = await doc.embedFont(StandardFonts.Helvetica);
  const sansBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const width = A4.w - M.x * 2;
  const signed = r.status === 'signed';

  let page: PDFPage = doc.addPage([A4.w, A4.h]);
  let y = A4.h - M.top;
  const newPage = () => {
    page = doc.addPage([A4.w, A4.h]);
    y = A4.h - M.top;
  };
  const ensure = (h: number) => {
    if (y - h < M.bottom) newPage();
  };
  const text = (s: string, opts: { font: PDFFont; size: number; color?: ReturnType<typeof rgb>; x?: number; lead?: number; width?: number }) => {
    const lines = wrap(s, opts.font, opts.size, opts.width ?? width);
    const lead = opts.lead ?? opts.size * 1.45;
    for (const line of lines) {
      ensure(lead);
      page.drawText(line, { x: opts.x ?? M.x, y: y - opts.size, size: opts.size, font: opts.font, color: opts.color ?? INK });
      y -= lead;
    }
  };

  // Header
  page.drawText(pdfSafe(r.orgName), { x: M.x, y, size: 10, font: sansBold, color: INK });
  page.drawText('Praxis', { x: A4.w - M.x - sans.widthOfTextAtSize('Praxis', 9), y, size: 9, font: sans, color: MUTED });
  y -= 18;
  page.drawLine({ start: { x: M.x, y }, end: { x: A4.w - M.x, y }, thickness: 0.6, color: LINE });
  y -= 28;
  text(REPORT_TYPES[r.reportType].label, { font: serifBold, size: 22, lead: 28 });
  y -= 6;
  const meta: [string, string][] = [
    ['Participant', r.participantName],
    ['NDIS number', r.ndisNumber ?? 'Not recorded'],
    ['Period', `${formatDisplayDate(r.periodStart)} to ${formatDisplayDate(r.periodEnd)}`],
    ['Prepared by', r.authorName],
    ['Status', signed ? `Signed ${r.signedAt ? new Intl.DateTimeFormat('en-AU', { dateStyle: 'long', timeZone: 'Australia/Sydney' }).format(r.signedAt) : ''}` : 'DRAFT: not signed'],
  ];
  for (const [k, v] of meta) {
    page.drawText(pdfSafe(k), { x: M.x, y: y - 9.5, size: 9.5, font: sans, color: MUTED });
    page.drawText(pdfSafe(v), { x: M.x + 92, y: y - 9.5, size: 9.5, font: sansBold, color: signed || k !== 'Status' ? INK : CLAY });
    y -= 15;
  }
  y -= 14;

  for (const s of r.sections) {
    ensure(40);
    page.drawRectangle({ x: M.x, y: y - 12, width: 2.5, height: 12, color: CLAY });
    text(s.heading, { font: sansBold, size: 11.5, x: M.x + 9, width: width - 9, lead: 18 });
    y -= 2;
    text(s.body || '-', { font: serif, size: 11, lead: 16 });
    y -= 12;
  }

  // Evidence appendix: every key cited in the report.
  const cited = [...new Set(r.sections.flatMap((s) => [...s.body.matchAll(CITATION)].map((m) => m[1]!)))].sort(keyOrder);
  const items = r.evidencePack.filter((e) => cited.includes(e.key));
  if (items.length) {
    ensure(60);
    y -= 6;
    page.drawLine({ start: { x: M.x, y }, end: { x: A4.w - M.x, y }, thickness: 0.6, color: LINE });
    y -= 20;
    text('Evidence cited', { font: sansBold, size: 11.5, lead: 18 });
    text('Each key refers to a record in the participant file at the time of drafting.', { font: sans, size: 8.5, color: MUTED, lead: 14 });
    y -= 4;
    for (const e of items) {
      const label = `${e.key}  `;
      ensure(14);
      page.drawText(label, { x: M.x, y: y - 9, size: 9, font: sansBold, color: INK });
      text(`${e.title}${e.date ? ` (${e.date})` : ''}`, { font: sans, size: 9, x: M.x + 34, width: width - 34, lead: 13 });
    }
  }

  // Signature block
  ensure(110);
  y -= 18;
  page.drawLine({ start: { x: M.x, y }, end: { x: A4.w - M.x, y }, thickness: 0.6, color: LINE });
  y -= 20;
  if (signed) {
    text(`Electronically signed by ${r.signedByName ?? r.authorName}${r.signedByAhpra ? ` (AHPRA ${r.signedByAhpra})` : ''}`, { font: sansBold, size: 10, lead: 15 });
    text(r.attestation ?? '', { font: serif, size: 10, color: MUTED, lead: 14 });
  } else {
    text('This draft has not been signed. It must not be submitted or shared as a clinical report.', { font: sansBold, size: 10, color: CLAY, lead: 15 });
  }
  const v = r.verification?.verify;
  if (v) {
    y -= 4;
    text(`Verification: ${v.citationCount} citations, ${v.unknownCitations.length} unknown, ${v.unsupportedNumbers.length} unsupported figures, ${Math.round(v.coverage * 100)}% of factual sentences cited.`, { font: sans, size: 8.5, color: MUTED, lead: 13 });
  }

  // Footer, page numbers and draft watermark on every page
  const pages = doc.getPages();
  pages.forEach((p, i) => {
    const footer = `${pdfSafe(r.participantName)} · ${REPORT_TYPES[r.reportType].label} · Page ${i + 1} of ${pages.length}`;
    p.drawText(footer, { x: M.x, y: 32, size: 8, font: sans, color: MUTED });
    p.drawText('Evidence-verified with Praxis', { x: A4.w - M.x - sans.widthOfTextAtSize('Evidence-verified with Praxis', 8), y: 32, size: 8, font: sans, color: MUTED });
    if (!signed) {
      p.drawText('DRAFT - NOT SIGNED', { x: 130, y: 300, size: 54, font: sansBold, color: rgb(0.77, 0.34, 0.18), opacity: 0.08, rotate: degrees(35) });
    }
  });
  return doc.save();
}
