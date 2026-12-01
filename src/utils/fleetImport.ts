import * as XLSX from 'xlsx';
import type { Vehicle } from '../types/fleet';

export const PLATE_REGEX = /^[A-Z0-9_-]{2,20}$/;

export interface ImportParseResult {
  vehicles: Vehicle[];
  skippedRows: Array<{ rowNumber: number; raw: string; reason: string }>;
}

/**
 * Normalizes a license plate string to match Firestore security rule pattern ^[A-Z0-9_-]{2,20}$.
 */
export function normalizePlateForDb(raw: string): string {
  return raw
    .trim()
    .replace(/[İı]/g, 'I')
    .replace(/[Şş]/g, 'S')
    .replace(/[Ğğ]/g, 'G')
    .replace(/[Üü]/g, 'U')
    .replace(/[Öö]/g, 'O')
    .replace(/[Çç]/g, 'C')
    .toUpperCase()
    .replace(/\s+/g, '');
}

export function isValidPlateForDb(plate: string): boolean {
  return PLATE_REGEX.test(plate);
}

/**
 * Parses flexible rate values such as "0,22", "0.22", "22%", "%22", or 0.22.
 */
export function parseRateFlexible(raw: unknown): number | null {
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw <= 0 || raw > 10) return null;
    return Math.round(raw * 10000) / 10000;
  }

  if (typeof raw !== 'string') return null;
  let cleaned = raw.trim();
  if (!cleaned) return null;

  let isPercent = false;
  if (cleaned.startsWith('%') || cleaned.endsWith('%')) {
    isPercent = true;
    cleaned = cleaned.replace(/%/g, '').trim();
  }

  cleaned = cleaned.replace(',', '.');
  const parsed = Number(cleaned);
  if (!Number.isFinite(parsed) || parsed <= 0) return null;

  const value = isPercent && parsed > 1 ? parsed / 100 : parsed;
  if (value <= 0 || value > 10) return null;
  return Math.round(value * 10000) / 10000;
}

function isHeaderCell(value: string): boolean {
  const upper = value.trim().toLocaleUpperCase('tr-TR');
  return (
    upper === 'PLAKA' ||
    upper === 'ARAÇ' ||
    upper === 'ARAC' ||
    upper === '%' ||
    upper === 'ORAN' ||
    upper === 'TÜKETİM' ||
    upper === 'TUKETIM'
  );
}

function detectHeaderColumns(row: unknown[]): {
  isHeader: boolean;
  plateCol: number;
  rateCol: number;
  noteCol: number | null;
} {
  const cells = row.map((cell) =>
    String(cell ?? '')
      .trim()
      .toLocaleUpperCase('tr-TR')
  );

  const plateCol = cells.findIndex(
    (c) => c === 'PLAKA' || c === 'ARAÇ' || c === 'ARAC' || c === 'PLATE'
  );
  const rateCol = cells.findIndex(
    (c) =>
      c === '%' ||
      c === 'ORAN' ||
      c === 'YÜZDE' ||
      c === 'YUZDE' ||
      c === 'RATE' ||
      c === 'TÜKETİM' ||
      c === 'TUKETIM'
  );
  const noteColIdx = cells.findIndex(
    (c) => c === 'NOT' || c === 'NOTLAR' || c === 'AÇIKLAMA' || c === 'ACIKLAMA' || c === 'NOTE'
  );

  if (plateCol !== -1 && rateCol !== -1) {
    return {
      isHeader: true,
      plateCol,
      rateCol,
      noteCol: noteColIdx !== -1 ? noteColIdx : null,
    };
  }

  if (cells[0] && isHeaderCell(cells[0])) {
    return {
      isHeader: true,
      plateCol: 0,
      rateCol: 1,
      noteCol: null,
    };
  }

  return {
    isHeader: false,
    plateCol: 0,
    rateCol: 1,
    noteCol: null,
  };
}

/**
 * Converts a 2D table of cells into validated Vehicle records and skipped rows.
 */
export function parseRowsToVehicles(rows: unknown[][]): ImportParseResult {
  const skippedRows: Array<{ rowNumber: number; raw: string; reason: string }> =
    [];
  const vehicleMap = new Map<string, Vehicle>();

  if (rows.length === 0) {
    return { vehicles: [], skippedRows: [] };
  }

  let plateCol = 0;
  let rateCol = 1;
  let noteCol: number | null = null;
  let startIndex = 0;

  // Find first non-empty row to check if it is a header
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const hasContent =
      Array.isArray(row) &&
      row.some((cell) => String(cell ?? '').trim().length > 0);
    if (!hasContent) continue;

    const headerInfo = detectHeaderColumns(row);
    if (headerInfo.isHeader) {
      plateCol = headerInfo.plateCol;
      rateCol = headerInfo.rateCol;
      noteCol = headerInfo.noteCol;
      startIndex = i + 1;
    } else {
      startIndex = i;
    }
    break;
  }

  for (let i = startIndex; i < rows.length; i++) {
    const row = rows[i];
    if (!Array.isArray(row)) continue;

    const rawRowStr = row
      .map((c) => String(c ?? '').trim())
      .filter(Boolean)
      .join(' | ');
    if (!rawRowStr) continue;

    const rawPlate = String(row[plateCol] ?? '').trim();
    const rawRate = row[rateCol];

    // Skip repeated header lines
    if (isHeaderCell(rawPlate)) continue;

    const plate = normalizePlateForDb(rawPlate);
    if (!isValidPlateForDb(plate)) {
      skippedRows.push({
        rowNumber: i + 1,
        raw: rawRowStr,
        reason: 'Geçersiz plaka formatı',
      });
      continue;
    }

    const rate = parseRateFlexible(rawRate);
    if (rate === null) {
      skippedRows.push({
        rowNumber: i + 1,
        raw: rawRowStr,
        reason: 'Geçersiz % oranı',
      });
      continue;
    }

    const rawNote =
      noteCol !== null ? String(row[noteCol] ?? '').trim().slice(0, 200) : '';

    vehicleMap.set(plate, {
      id: plate,
      plate,
      rate,
      note: rawNote || undefined,
    });
  }

  return {
    vehicles: Array.from(vehicleMap.values()),
    skippedRows,
  };
}

/**
 * Splits a pasted line from Excel/Sheets/text into columns.
 * Supports tab, semicolon, pipe, dash separator ("35BKY107 - 0,22"), or whitespace.
 */
function splitPastedLine(line: string): string[] {
  const trimmed = line.trim();
  if (!trimmed) return [];

  if (trimmed.includes('\t')) {
    return trimmed.split('\t').map((c) => c.trim());
  }
  if (trimmed.includes(';')) {
    return trimmed.split(';').map((c) => c.trim());
  }
  if (trimmed.includes('|')) {
    return trimmed.split('|').map((c) => c.trim());
  }
  if (/\s+-\s+/.test(trimmed)) {
    return trimmed.split(/\s+-\s+/).map((c) => c.trim());
  }
  // Comma separator only when followed by dot-decimal or non-digit context (e.g. "35BKY107,0.22")
  if (trimmed.includes(',') && /^[^,]+,\s*[0-9]+(\.[0-9]+)?%?/.test(trimmed)) {
    const firstComma = trimmed.indexOf(',');
    const afterComma = trimmed.slice(firstComma + 1).trim();
    if (!/^[0-9]{2}$/.test(afterComma)) {
      return trimmed.split(',').map((c) => c.trim());
    }
  }

  return trimmed.split(/\s+/).map((c) => c.trim());
}

/**
 * Parses copy-pasted text (from Excel, Google Sheets, or plain text) into vehicles.
 */
export function parseCopiedTextToVehicles(text: string): ImportParseResult {
  const lines = text.split(/\r?\n/);
  const rows = lines
    .map((line) => splitPastedLine(line))
    .filter((cells) => cells.length > 0);
  return parseRowsToVehicles(rows);
}

/**
 * Parses an Excel (.xls, .xlsx, .csv, .ods) ArrayBuffer into vehicles.
 */
export function parseExcelArrayBuffer(buffer: ArrayBuffer): ImportParseResult {
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    return { vehicles: [], skippedRows: [] };
  }
  const sheet = workbook.Sheets[firstSheetName];
  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    raw: false,
    defval: '',
  });
  return parseRowsToVehicles(rows);
}
