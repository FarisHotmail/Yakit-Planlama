import type {
  CalculatedShipment,
  KmEntries,
  ShipmentSummary,
  Vehicle,
} from '../types/fleet';

export const FUEL_REQUEST_SUFFIX = 'Yakıt tanımlanmasını rica ederim';

/**
 * Parses a raw KM input string (e.g. "100", "100KM", "100,5", " 250 km ")
 * into a non-negative finite number, or null if empty/invalid.
 */
export function parseKmInput(raw: string | number | undefined): number | null {
  if (raw === undefined || raw === null) return null;
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && raw > 0 ? raw : null;
  }

  const cleaned = raw
    .trim()
    .replace(/km$/i, '')
    .trim()
    .replace(',', '.');

  if (!cleaned) return null;
  const parsed = Number(cleaned);
  if (!Number.isFinite(parsed) || parsed <= 0) return null;
  return parsed;
}

/**
 * Parses a consumption rate input (e.g. "0,22" or "0.22") into a positive number.
 */
export function parseRateInput(raw: string | number): number | null {
  const normalized =
    typeof raw === 'number' ? raw : Number(raw.trim().replace(',', '.'));
  if (!Number.isFinite(normalized) || normalized <= 0 || normalized > 10) {
    return null;
  }
  return Math.round(normalized * 1000) / 1000;
}

/**
 * Formats a number with Turkish decimal separator (comma) and fixed fraction digits.
 */
export function formatDecimalTr(value: number, fractionDigits = 2): string {
  return value.toFixed(fractionDigits).replace('.', ',');
}

/**
 * Formats KM cleanly for message strings (integer if whole, otherwise Turkish/compact).
 */
export function formatKmForMessage(km: number): string {
  if (Number.isInteger(km)) {
    return String(km);
  }
  return String(Math.round(km * 100) / 100).replace('.', ',');
}

/**
 * Calculates fuel metrics and formatted lines for a single vehicle.
 */
export function calculateVehicleFuel(
  vehicle: Vehicle,
  rawKm: string | number | undefined
): CalculatedShipment | null {
  const km = parseKmInput(rawKm);
  if (km === null) return null;

  // Avoid binary floating point drift like 100 * 0.22 = 22.000000000000004
  const exactLt = Math.round(km * vehicle.rate * 10000) / 10000;
  const roundedLt = Math.round(exactLt);
  const kmDisplay = formatKmForMessage(km);
  const line1 = `${vehicle.plate} - ${kmDisplay}KM - ${roundedLt}LT`;
  const line2 = `${line1} ${FUEL_REQUEST_SUFFIX}`;

  return {
    vehicle,
    km,
    kmDisplay,
    exactLt,
    roundedLt,
    exactLtFormatted: formatDecimalTr(exactLt, 2),
    line1,
    line2,
  };
}

/**
 * Builds the "Yakıt Onay Grubu" multi-line block:
 * PLAKA - XXKM - YYLT
 * ...
 * Yakıt tanımlanmasını rica ederim
 */
export function buildApprovalGroupMessage(items: CalculatedShipment[]): string {
  if (items.length === 0) return '';
  const lines = items.map((item) => item.line1);
  lines.push(FUEL_REQUEST_SUFFIX);
  return lines.join('\n');
}

/**
 * Builds the "Enlog Şoför Grubu" output:
 * Each vehicle on its own line with "Yakıt tanımlanmasını rica ederim".
 */
export function buildDriverGroupMessage(items: CalculatedShipment[]): string {
  if (items.length === 0) return '';
  return items.map((item) => item.line2).join('\n');
}

/**
 * Computes full shipment summary across the fleet.
 */
export function summarizeShipments(
  fleet: Vehicle[],
  kmEntries: KmEntries
): ShipmentSummary {
  const items: CalculatedShipment[] = [];
  let totalKm = 0;
  let totalRoundedLt = 0;
  let totalExactLt = 0;

  for (const vehicle of fleet) {
    const calculated = calculateVehicleFuel(vehicle, kmEntries[vehicle.id]);
    if (calculated) {
      items.push(calculated);
      totalKm += calculated.km;
      totalRoundedLt += calculated.roundedLt;
      totalExactLt += calculated.exactLt;
    }
  }

  return {
    shipmentCount: items.length,
    totalKm: Math.round(totalKm * 100) / 100,
    totalRoundedLt,
    totalExactLt: Math.round(totalExactLt * 100) / 100,
    items,
    approvalGroupText: buildApprovalGroupMessage(items),
    driverGroupText: buildDriverGroupMessage(items),
  };
}

/**
 * Normalizes a Turkish license plate string (uppercase, stripped whitespace).
 */
export function normalizePlate(raw: string): string {
  return raw.toUpperCase().replace(/\s+/g, '').trim();
}

/**
 * Validates and parses imported fleet JSON backup.
 */
export function parseFleetImportJson(jsonText: string): Vehicle[] | null {
  try {
    const parsed = JSON.parse(jsonText);
    if (!Array.isArray(parsed)) return null;

    const vehicles: Vehicle[] = [];
    const seen = new Set<string>();

    for (const row of parsed) {
      if (!row || typeof row !== 'object') continue;
      const plate =
        typeof row.plate === 'string' ? normalizePlate(row.plate) : '';
      const rate = parseRateInput(
        typeof row.rate === 'number' || typeof row.rate === 'string'
          ? row.rate
          : ''
      );
      if (!plate || rate === null || seen.has(plate)) continue;
      seen.add(plate);

      vehicles.push({
        id: plate,
        plate,
        rate,
        note:
          typeof row.note === 'string' && row.note.trim()
            ? row.note.trim()
            : undefined,
      });
    }

    return vehicles.length > 0 ? vehicles : null;
  } catch {
    return null;
  }
}
