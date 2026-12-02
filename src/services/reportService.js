/**
 * Exportação de relatórios 100% local no navegador (gratuito, sem servidor).
 * Suporta PDF (jsPDF + autoTable), Excel (.xlsx via SheetJS) e CSV (UTF-8 com BOM).
 */
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { formatDateTime } from '../utils/formatters.js';

function sanitizeFileName(name) {
  return String(name || 'relatorio')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export function exportToCSV({ title, columns, rows }) {
  const escape = (val) => {
    const s = String(val ?? '');
    if (s.includes(';') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };

  const header = columns.map((c) => escape(c.label)).join(';');
  const lines = rows.map((row) =>
    columns.map((c) => escape(row[c.key])).join(';')
  );
  // BOM UTF-8 (\uFEFF) garante acentuação correta ao abrir no Excel em português
  const csv = `\uFEFF${[header, ...lines].join('\r\n')}`;

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${sanitizeFileName(title)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportToExcel({ title, columns, rows, summaryRows = [] }) {
  const data = rows.map((row) => {
    const obj = {};
    columns.forEach((c) => {
      obj[c.label] = row[c.key] ?? '';
    });
    return obj;
  });

  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Relatório');

  if (summaryRows.length > 0) {
    const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
    XLSX.utils.book_append_sheet(wb, wsSummary, 'Resumo');
  }

  XLSX.writeFile(wb, `${sanitizeFileName(title)}.xlsx`);
}

export function exportToPDF({
  title,
  subtitle = '',
  schoolName = 'EduControl — Gestão de Patrimônio Escolar',
  columns,
  rows,
  summaryText = '',
}) {
  const landscape = columns.length > 6;
  const doc = new jsPDF({ orientation: landscape ? 'landscape' : 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Cabeçalho azul-marinho
  doc.setFillColor(11, 26, 69);
  doc.rect(0, 0, pageWidth, 24, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.text(schoolName, 14, 10);

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(title, 14, 17);

  doc.setFontSize(8);
  doc.text(`Emitido em ${formatDateTime(new Date())}`, pageWidth - 14, 17, { align: 'right' });

  let startY = 30;
  doc.setTextColor(51, 65, 85);
  if (subtitle) {
    doc.setFontSize(9);
    doc.text(subtitle, 14, startY);
    startY += 6;
  }
  if (summaryText) {
    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.text(summaryText, 14, startY);
    doc.setFont('helvetica', 'normal');
    startY += 6;
  }

  autoTable(doc, {
    startY,
    head: [columns.map((c) => c.label)],
    body: rows.map((row) => columns.map((c) => String(row[c.key] ?? '—'))),
    styles: { fontSize: 8, cellPadding: 2.5, textColor: [30, 41, 59] },
    headStyles: { fillColor: [37, 99, 235], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    margin: { left: 14, right: 14 },
    didDrawPage: (data) => {
      const pageCount = doc.internal.getNumberOfPages();
      doc.setFontSize(8);
      doc.setTextColor(148, 163, 184);
      doc.text(
        `EduControl • Página ${data.pageNumber} de ${pageCount}`,
        pageWidth - 14,
        doc.internal.pageSize.getHeight() - 8,
        { align: 'right' }
      );
    },
  });

  doc.save(`${sanitizeFileName(title)}.pdf`);
}
