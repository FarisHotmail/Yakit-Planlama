export interface Vehicle {
  id: string;
  plate: string;
  rate: number; // Consumption ratio per KM (e.g. 0.22)
  note?: string;
}

export type KmEntries = Record<string, string>;

export interface CalculatedShipment {
  vehicle: Vehicle;
  km: number;
  kmDisplay: string;
  exactLt: number;
  roundedLt: number;
  exactLtFormatted: string;
  line1: string; // TANIMLANACAK YAKITLAR-1: "35BKY107 - 100KM - 22LT"
  line2: string; // TANIMLANACAK YAKITLAR-2: "35BKY107 - 100KM - 22LT Yakıt tanımlanmasını rica ederim"
}

export interface ShipmentSummary {
  shipmentCount: number;
  totalKm: number;
  totalRoundedLt: number;
  totalExactLt: number;
  items: CalculatedShipment[];
  approvalGroupText: string; // Yakıt Onay Grubu
  driverGroupText: string; // Enlog Şoför Grubu
}

export type ActiveTab = 'calculator' | 'outputs' | 'fleet';
export type FilterMode = 'all' | 'active' | 'noted';
export type ThemeMode = 'light' | 'dark' | 'gray';

