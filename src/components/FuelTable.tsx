import { useMemo, useRef, useState } from 'react';
import { Check, Copy, Search, X } from 'lucide-react';
import type { FilterMode, KmEntries, Vehicle } from '../types/fleet';
import {
  calculateVehicleFuel,
  formatDecimalTr,
  parseKmInput,
} from '../utils/fuelCalculator';
import { copyToClipboard } from '../utils/clipboard';

interface FuelTableProps {
  fleet: Vehicle[];
  kmEntries: KmEntries;
  onChangeKm: (vehicleId: string, value: string) => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  filterMode: FilterMode;
  onFilterChange: (mode: FilterMode) => void;
}

export function FuelTable({
  fleet,
  kmEntries,
  onChangeKm,
  searchQuery,
  onSearchChange,
  filterMode,
  onFilterChange,
}: FuelTableProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const desktopInputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const mobileInputRefs = useRef<Array<HTMLInputElement | null>>([]);

  const filteredVehicles = useMemo(() => {
    const query = searchQuery.trim().toUpperCase();
    return fleet.filter((vehicle) => {
      if (query) {
        const matchesPlate = vehicle.plate.toUpperCase().includes(query);
        const matchesNote = vehicle.note?.toUpperCase().includes(query) ?? false;
        if (!matchesPlate && !matchesNote) return false;
      }

      if (filterMode === 'active') {
        return parseKmInput(kmEntries[vehicle.id]) !== null;
      }
      if (filterMode === 'noted') {
        return Boolean(vehicle.note && vehicle.note.trim().length > 0);
      }
      return true;
    });
  }, [fleet, kmEntries, searchQuery, filterMode]);

  const activeCount = useMemo(
    () =>
      fleet.filter((vehicle) => parseKmInput(kmEntries[vehicle.id]) !== null)
        .length,
    [fleet, kmEntries]
  );

  const notedCount = useMemo(
    () =>
      fleet.filter((vehicle) => Boolean(vehicle.note && vehicle.note.trim()))
        .length,
    [fleet]
  );

  const handleCopy = async (key: string, text: string) => {
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((current) => (current === key ? null : current));
      }, 1500);
    }
  };

  const handleKeyNavigation = (
    e: React.KeyboardEvent<HTMLInputElement>,
    index: number,
    refs: React.MutableRefObject<Array<HTMLInputElement | null>>
  ) => {
    if (e.key === 'Enter' || e.key === 'ArrowDown') {
      e.preventDefault();
      const next = refs.current[index + 1];
      if (next) {
        next.focus();
        next.select();
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const prev = refs.current[index - 1];
      if (prev) {
        prev.focus();
        prev.select();
      }
    }
  };

  return (
    <section aria-label="Araç yakıt hesaplama tablosu" className="space-y-2">
      {/* Search and filter toolbar */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Plaka veya not ara..."
            aria-label="Plaka veya not ara"
            className="h-9 w-full rounded-[2px] border border-[#2E3440] bg-[#20242B] pl-8 pr-8 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-zinc-400 focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Aramayı temizle"
              className="absolute right-1 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-[2px] text-zinc-400 hover:text-zinc-100"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <div
          role="tablist"
          aria-label="Araç listesi filtresi"
          className="flex items-center gap-1 rounded-[2px] border border-[#2E3440] bg-[#16191E] p-0.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={filterMode === 'all'}
            onClick={() => onFilterChange('all')}
            className={`min-h-[30px] flex-1 sm:flex-initial rounded-[2px] px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              filterMode === 'all'
                ? 'bg-[#2A303B] text-zinc-100'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Tümü ({fleet.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={filterMode === 'active'}
            onClick={() => onFilterChange('active')}
            className={`min-h-[30px] flex-1 sm:flex-initial rounded-[2px] px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              filterMode === 'active'
                ? 'bg-[#2A303B] text-zinc-100'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Sevkiyat ({activeCount})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={filterMode === 'noted'}
            onClick={() => onFilterChange('noted')}
            className={`min-h-[30px] flex-1 sm:flex-initial rounded-[2px] px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              filterMode === 'noted'
                ? 'bg-[#2A303B] text-zinc-100'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Notlu ({notedCount})
          </button>
        </div>
      </div>

      {/* Empty filter state */}
      {filteredVehicles.length === 0 ? (
        <div className="rounded-[2px] border border-[#2E3440] bg-[#20242B] px-4 py-8 text-center">
          <p className="text-sm font-medium text-zinc-200">
            Gösterilecek araç bulunamadı.
          </p>
          <p className="mt-1 text-xs text-zinc-400">
            Arama terimini temizleyin veya farklı bir filtre seçin.
          </p>
          {(searchQuery || filterMode !== 'all') && (
            <button
              type="button"
              onClick={() => {
                onSearchChange('');
                onFilterChange('all');
              }}
              className="mt-3 inline-flex min-h-[36px] items-center rounded-[2px] border border-[#343B46] bg-[#252A32] px-3.5 py-1.5 text-xs font-medium text-zinc-200 hover:bg-[#2F3540] cursor-pointer"
            >
              Tüm Araçları Göster
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Desktop Spreadsheet Table */}
          <div className="hidden md:block overflow-hidden rounded-[2px] border border-[#2E3440] bg-[#20242B]">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#2E3440] bg-[#1B1E24] text-[11px] font-semibold tracking-wider text-zinc-400">
                    <th scope="col" className="px-2.5 py-2">
                      PLAKA
                    </th>
                    <th scope="col" className="px-2 py-2 text-right">
                      %
                    </th>
                    <th scope="col" className="w-24 px-2 py-2">
                      KM
                    </th>
                    <th scope="col" className="px-2 py-2 text-right">
                      LT
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#282D37]">
                  {filteredVehicles.map((vehicle, idx) => {
                    const rawKm = kmEntries[vehicle.id] ?? '';
                    const calc = calculateVehicleFuel(vehicle, rawKm);
                    const isActive = calc !== null;
                    const hasNote = Boolean(
                      vehicle.note && vehicle.note.trim().length > 0
                    );

                    return (
                      <tr
                        key={vehicle.id}
                        className={`transition-colors ${
                          hasNote
                            ? isActive
                              ? 'bg-[#FF9321] text-zinc-950'
                              : 'bg-[#FF9321] text-zinc-950 hover:bg-[#F28818]'
                            : isActive
                              ? 'bg-[#262C35]'
                              : 'hover:bg-[#242932]'
                        }`}
                      >
                        <td className="px-2.5 py-1.5 align-middle">
                          <div
                            className={`font-mono-tabular text-[13px] font-semibold whitespace-nowrap ${
                              hasNote ? 'text-zinc-950' : 'text-zinc-100'
                            }`}
                          >
                            {vehicle.plate}
                          </div>
                          {vehicle.note && (
                            <p
                              className={`text-[11px] leading-snug ${
                                hasNote
                                  ? 'font-medium text-zinc-900'
                                  : 'text-zinc-400'
                              }`}
                            >
                              Not: {vehicle.note}
                            </p>
                          )}
                        </td>

                        <td
                          className={`px-2 py-1.5 text-right align-middle font-mono-tabular text-xs whitespace-nowrap ${
                            hasNote
                              ? 'font-medium text-zinc-950'
                              : 'text-zinc-300'
                          }`}
                        >
                          {formatDecimalTr(vehicle.rate, 2)}
                        </td>

                        <td className="px-2 py-1 align-middle">
                          <div className="relative flex items-center">
                            <input
                              ref={(el) => {
                                desktopInputRefs.current[idx] = el;
                              }}
                              type="text"
                              inputMode="decimal"
                              value={rawKm}
                              onChange={(e) =>
                                onChangeKm(vehicle.id, e.target.value)
                              }
                              onKeyDown={(e) =>
                                handleKeyNavigation(e, idx, desktopInputRefs)
                              }
                              aria-label={`${vehicle.plate} KM girişi`}
                              placeholder="0"
                              className={`h-8 w-20 rounded-[2px] border px-2 pr-6 text-right font-mono-tabular text-sm transition-colors focus:outline-none ${
                                isActive
                                  ? 'border-zinc-400 bg-[#16191E] font-semibold text-zinc-100 focus:border-zinc-200'
                                  : hasNote
                                    ? 'border-zinc-900/50 bg-[#16191E] text-zinc-200 placeholder:text-zinc-500 focus:border-zinc-950'
                                    : 'border-[#2E3440] bg-[#16191E] text-zinc-200 placeholder:text-zinc-600 focus:border-zinc-400'
                              }`}
                            />
                            {rawKm && (
                              <button
                                type="button"
                                onClick={() => onChangeKm(vehicle.id, '')}
                                aria-label={`${vehicle.plate} KM temizle`}
                                className="absolute right-1 flex h-5 w-5 items-center justify-center rounded-[2px] text-zinc-400 hover:text-zinc-100 cursor-pointer"
                              >
                                <X className="h-3 w-3" aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        </td>

                        <td className="px-2 py-1.5 text-right align-middle font-mono-tabular text-xs whitespace-nowrap">
                          {calc ? (
                            <span
                              className={`font-semibold ${
                                hasNote ? 'text-zinc-950' : 'text-zinc-100'
                              }`}
                            >
                              {calc.exactLtFormatted}
                            </span>
                          ) : (
                            <span
                              className={
                                hasNote ? 'text-zinc-900/75' : 'text-zinc-500'
                              }
                            >
                              0,00
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Touch-First Card List */}
          <div className="space-y-1.5 md:hidden">
            {filteredVehicles.map((vehicle, idx) => {
              const rawKm = kmEntries[vehicle.id] ?? '';
              const calc = calculateVehicleFuel(vehicle, rawKm);
              const isActive = calc !== null;
              const hasNote = Boolean(
                vehicle.note && vehicle.note.trim().length > 0
              );

              return (
                <div
                  key={vehicle.id}
                  className={`rounded-[2px] border p-2.5 transition-colors ${
                    hasNote
                      ? isActive
                        ? 'border-zinc-950/60 bg-[#FF9321] text-zinc-950'
                        : 'border-[#CC7010] bg-[#FF9321] text-zinc-950'
                      : isActive
                        ? 'border-zinc-500 bg-[#262C35]'
                        : 'border-[#2E3440] bg-[#20242B]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`font-mono-tabular text-sm font-bold ${
                            hasNote ? 'text-zinc-950' : 'text-zinc-100'
                          }`}
                        >
                          {vehicle.plate}
                        </span>
                        <span
                          className={`text-xs ${
                            hasNote ? 'text-zinc-900/70' : 'text-zinc-500'
                          }`}
                          aria-hidden="true"
                        >
                          ·
                        </span>
                        <span
                          className={`font-mono-tabular text-xs ${
                            hasNote
                              ? 'font-medium text-zinc-900'
                              : 'text-zinc-400'
                          }`}
                        >
                          % {formatDecimalTr(vehicle.rate, 2)}
                        </span>
                      </div>
                      {vehicle.note && (
                        <p
                          className={`text-xs ${
                            hasNote
                              ? 'font-medium text-zinc-900'
                              : 'text-zinc-400'
                          }`}
                        >
                          Not: {vehicle.note}
                        </p>
                      )}
                    </div>

                    <div className="text-right shrink-0">
                      <div
                        className={`text-[10px] ${
                          hasNote ? 'font-medium text-zinc-900' : 'text-zinc-500'
                        }`}
                      >
                        LT
                      </div>
                      <div
                        className={`font-mono-tabular text-xs ${
                          hasNote
                            ? isActive
                              ? 'font-bold text-zinc-950'
                              : 'font-medium text-zinc-900/80'
                            : isActive
                              ? 'font-bold text-zinc-100'
                              : 'text-zinc-500'
                        }`}
                      >
                        {calc
                          ? `${calc.roundedLt} LT (${calc.exactLtFormatted})`
                          : '0,00'}
                      </div>
                    </div>
                  </div>

                  <div className="mt-2 flex items-center gap-2">
                    <label
                      htmlFor={`mobile-km-${vehicle.id}`}
                      className="sr-only"
                    >
                      {vehicle.plate} KM girişi
                    </label>
                    <div className="relative flex-1">
                      <input
                        id={`mobile-km-${vehicle.id}`}
                        ref={(el) => {
                          mobileInputRefs.current[idx] = el;
                        }}
                        type="text"
                        inputMode="decimal"
                        value={rawKm}
                        onChange={(e) => onChangeKm(vehicle.id, e.target.value)}
                        onKeyDown={(e) =>
                          handleKeyNavigation(e, idx, mobileInputRefs)
                        }
                        placeholder="KM girin (ör. 100)"
                        className={`h-9 w-full rounded-[2px] border bg-[#16191E] px-2.5 pr-8 font-mono-tabular text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none ${
                          hasNote
                            ? 'border-zinc-900/50 focus:border-zinc-950'
                            : 'border-[#2E3440] focus:border-zinc-400'
                        }`}
                      />
                      {rawKm && (
                        <button
                          type="button"
                          onClick={() => onChangeKm(vehicle.id, '')}
                          aria-label={`${vehicle.plate} KM temizle`}
                          className="absolute right-1 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-[2px] text-zinc-400 hover:text-zinc-100"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>

                  {calc && (
                    <div
                      className={`mt-2 space-y-1.5 border-t pt-2 ${
                        hasNote ? 'border-zinc-950/20' : 'border-[#2E3440]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`font-mono-tabular text-xs font-medium ${
                            hasNote ? 'text-zinc-950' : 'text-zinc-200'
                          }`}
                        >
                          {calc.line1}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            handleCopy(`m-l1-${vehicle.id}`, calc.line1)
                          }
                          aria-label={`${vehicle.plate} kısa satırı kopyala`}
                          className="inline-flex min-h-[32px] items-center gap-1 rounded-[2px] border border-[#343B46] bg-[#1B1E24] px-2 text-xs font-medium text-zinc-200 hover:bg-[#2E343E]"
                        >
                          {copiedKey === `m-l1-${vehicle.id}` ? (
                            <>
                              <Check
                                className="h-3 w-3 text-emerald-400"
                                aria-hidden="true"
                              />
                              <span>Kopyalandı</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" aria-hidden="true" />
                              <span>Kopyala</span>
                            </>
                          )}
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-xs ${
                            hasNote
                              ? 'font-medium text-zinc-950'
                              : 'text-zinc-300'
                          }`}
                        >
                          {calc.line2}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            handleCopy(`m-l2-${vehicle.id}`, calc.line2)
                          }
                          aria-label={`${vehicle.plate} şoför mesajını kopyala`}
                          className="inline-flex min-h-[32px] shrink-0 items-center gap-1 rounded-[2px] border border-[#343B46] bg-[#1B1E24] px-2 text-xs font-medium text-zinc-200 hover:bg-[#2E343E]"
                        >
                          {copiedKey === `m-l2-${vehicle.id}` ? (
                            <>
                              <Check
                                className="h-3 w-3 text-emerald-400"
                                aria-hidden="true"
                              />
                              <span>Kopyalandı</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" aria-hidden="true" />
                              <span>Şoför</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
