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
    <section aria-label="Araç yakıt hesaplama tablosu" className="space-y-3">
      {/* Search and filter toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Plaka veya not ara..."
            aria-label="Plaka veya not ara"
            className="h-11 w-full rounded-[2px] border border-zinc-200 bg-white pl-9 pr-9 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Aramayı temizle"
              className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-[2px] text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <div
          role="tablist"
          aria-label="Araç listesi filtresi"
          className="flex items-center gap-1 rounded-[2px] border border-zinc-200 bg-zinc-100/80 p-1 dark:border-zinc-800 dark:bg-zinc-900"
        >
          <button
            type="button"
            role="tab"
            aria-selected={filterMode === 'all'}
            onClick={() => onFilterChange('all')}
            className={`min-h-[36px] flex-1 sm:flex-initial rounded-[2px] px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              filterMode === 'all'
                ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-100'
                : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
            }`}
          >
            Tümü ({fleet.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={filterMode === 'active'}
            onClick={() => onFilterChange('active')}
            className={`min-h-[36px] flex-1 sm:flex-initial rounded-[2px] px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              filterMode === 'active'
                ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-100'
                : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
            }`}
          >
            Sevkiyat ({activeCount})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={filterMode === 'noted'}
            onClick={() => onFilterChange('noted')}
            className={`min-h-[36px] flex-1 sm:flex-initial rounded-[2px] px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              filterMode === 'noted'
                ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-100'
                : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
            }`}
          >
            Notlu ({notedCount})
          </button>
        </div>
      </div>

      {/* Empty filter state */}
      {filteredVehicles.length === 0 ? (
        <div className="rounded-[2px] border border-zinc-200 bg-white px-6 py-12 text-center dark:border-zinc-800 dark:bg-zinc-900">
          <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
            Gösterilecek araç bulunamadı.
          </p>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            Arama terimini temizleyin veya farklı bir filtre seçin.
          </p>
          {(searchQuery || filterMode !== 'all') && (
            <button
              type="button"
              onClick={() => {
                onSearchChange('');
                onFilterChange('all');
              }}
              className="mt-4 inline-flex min-h-[40px] items-center rounded-[2px] border border-zinc-200 px-4 py-2 text-xs font-medium text-zinc-800 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800 cursor-pointer"
            >
              Tüm Araçları Göster
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Desktop Spreadsheet Table */}
          <div className="hidden md:block overflow-hidden rounded-[2px] border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-zinc-200 bg-zinc-50/90 text-[11px] font-semibold tracking-wider text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/90 dark:text-zinc-400">
                    <th scope="col" className="px-3.5 py-3">
                      PLAKA
                    </th>
                    <th scope="col" className="px-3 py-3 text-right">
                      %
                    </th>
                    <th scope="col" className="w-28 px-3 py-3">
                      KM
                    </th>
                    <th scope="col" className="px-3 py-3 text-right">
                      LT
                    </th>
                    <th scope="col" className="px-3.5 py-3">
                      TANIMLANACAK YAKITLAR-1
                    </th>
                    <th scope="col" className="px-3.5 py-3">
                      TANIMLANACAK YAKITLAR-2
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                  {filteredVehicles.map((vehicle, idx) => {
                    const rawKm = kmEntries[vehicle.id] ?? '';
                    const calc = calculateVehicleFuel(vehicle, rawKm);
                    const isActive = calc !== null;

                    return (
                      <tr
                        key={vehicle.id}
                        className={`transition-colors ${
                          isActive
                            ? 'bg-zinc-50/90 dark:bg-zinc-800/40'
                            : 'hover:bg-zinc-50/60 dark:hover:bg-zinc-800/20'
                        }`}
                      >
                        <td className="px-3.5 py-2.5 align-middle">
                          <div className="font-mono-tabular text-[13px] font-semibold text-zinc-900 dark:text-zinc-100 whitespace-nowrap">
                            {vehicle.plate}
                          </div>
                          {vehicle.note && (
                            <p className="mt-0.5 text-[11px] leading-snug text-zinc-500 dark:text-zinc-400">
                              Not: {vehicle.note}
                            </p>
                          )}
                        </td>

                        <td className="px-3 py-2.5 text-right align-middle font-mono-tabular text-xs text-zinc-600 dark:text-zinc-400 whitespace-nowrap">
                          {formatDecimalTr(vehicle.rate, 2)}
                        </td>

                        <td className="px-3 py-2 align-middle">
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
                              className={`h-9 w-24 rounded-[2px] border px-2.5 pr-7 text-right font-mono-tabular text-sm transition-colors focus:outline-none ${
                                isActive
                                  ? 'border-zinc-400 bg-white font-semibold text-zinc-900 focus:border-zinc-900 dark:border-zinc-600 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-zinc-300'
                                  : 'border-zinc-200 bg-white text-zinc-700 placeholder:text-zinc-300 focus:border-zinc-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200 dark:placeholder:text-zinc-600'
                              }`}
                            />
                            {rawKm && (
                              <button
                                type="button"
                                onClick={() => onChangeKm(vehicle.id, '')}
                                aria-label={`${vehicle.plate} KM temizle`}
                                className="absolute right-1.5 flex h-6 w-6 items-center justify-center rounded-[2px] text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
                              >
                                <X className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        </td>

                        <td className="px-3 py-2.5 text-right align-middle font-mono-tabular text-xs whitespace-nowrap">
                          {calc ? (
                            <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                              {calc.exactLtFormatted}
                            </span>
                          ) : (
                            <span className="text-zinc-300 dark:text-zinc-600">
                              0,00
                            </span>
                          )}
                        </td>

                        <td className="px-3.5 py-2.5 align-middle">
                          {calc ? (
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono-tabular text-xs text-zinc-800 dark:text-zinc-200 whitespace-nowrap">
                                {calc.line1}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  handleCopy(`l1-${vehicle.id}`, calc.line1)
                                }
                                aria-label={`${vehicle.plate} kısa satırı kopyala`}
                                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[2px] border border-zinc-200 text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 cursor-pointer"
                              >
                                {copiedKey === `l1-${vehicle.id}` ? (
                                  <Check
                                    className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400"
                                    aria-hidden="true"
                                  />
                                ) : (
                                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                )}
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs text-zinc-300 dark:text-zinc-700">
                              —
                            </span>
                          )}
                        </td>

                        <td className="px-3.5 py-2.5 align-middle">
                          {calc ? (
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs text-zinc-700 dark:text-zinc-300">
                                {calc.line2}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  handleCopy(`l2-${vehicle.id}`, calc.line2)
                                }
                                aria-label={`${vehicle.plate} şoför mesajını kopyala`}
                                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[2px] border border-zinc-200 text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 cursor-pointer"
                              >
                                {copiedKey === `l2-${vehicle.id}` ? (
                                  <Check
                                    className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400"
                                    aria-hidden="true"
                                  />
                                ) : (
                                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                )}
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs text-zinc-300 dark:text-zinc-700">
                              —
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
          <div className="space-y-2.5 md:hidden">
            {filteredVehicles.map((vehicle, idx) => {
              const rawKm = kmEntries[vehicle.id] ?? '';
              const calc = calculateVehicleFuel(vehicle, rawKm);
              const isActive = calc !== null;

              return (
                <div
                  key={vehicle.id}
                  className={`rounded-[2px] border p-3.5 transition-colors ${
                    isActive
                      ? 'border-zinc-400 bg-white dark:border-zinc-600 dark:bg-zinc-900'
                      : 'border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono-tabular text-base font-bold text-zinc-900 dark:text-zinc-100">
                          {vehicle.plate}
                        </span>
                        <span className="text-xs text-zinc-400" aria-hidden="true">
                          ·
                        </span>
                        <span className="font-mono-tabular text-xs text-zinc-500 dark:text-zinc-400">
                          % {formatDecimalTr(vehicle.rate, 2)}
                        </span>
                      </div>
                      {vehicle.note && (
                        <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                          Not: {vehicle.note}
                        </p>
                      )}
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-[11px] text-zinc-400 dark:text-zinc-500">
                        LT
                      </div>
                      <div
                        className={`font-mono-tabular text-sm ${
                          isActive
                            ? 'font-bold text-zinc-900 dark:text-zinc-100'
                            : 'text-zinc-400 dark:text-zinc-600'
                        }`}
                      >
                        {calc ? `${calc.roundedLt} LT (${calc.exactLtFormatted})` : '0,00'}
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center gap-2">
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
                        className="h-11 w-full rounded-[2px] border border-zinc-200 bg-zinc-50 px-3 pr-10 font-mono-tabular text-base text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-900 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-zinc-300"
                      />
                      {rawKm && (
                        <button
                          type="button"
                          onClick={() => onChangeKm(vehicle.id, '')}
                          aria-label={`${vehicle.plate} KM temizle`}
                          className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-[2px] text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                        >
                          <X className="h-4 w-4" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>

                  {calc && (
                    <div className="mt-3 space-y-2 border-t border-zinc-100 pt-2.5 dark:border-zinc-800">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-tabular text-xs font-medium text-zinc-800 dark:text-zinc-200">
                          {calc.line1}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            handleCopy(`m-l1-${vehicle.id}`, calc.line1)
                          }
                          aria-label={`${vehicle.plate} kısa satırı kopyala`}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[2px] border border-zinc-200 px-2.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                        >
                          {copiedKey === `m-l1-${vehicle.id}` ? (
                            <>
                              <Check
                                className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400"
                                aria-hidden="true"
                              />
                              <span>Kopyalandı</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Kopyala</span>
                            </>
                          )}
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs text-zinc-600 dark:text-zinc-400">
                          {calc.line2}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            handleCopy(`m-l2-${vehicle.id}`, calc.line2)
                          }
                          aria-label={`${vehicle.plate} şoför mesajını kopyala`}
                          className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-[2px] border border-zinc-200 px-2.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                        >
                          {copiedKey === `m-l2-${vehicle.id}` ? (
                            <>
                              <Check
                                className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400"
                                aria-hidden="true"
                              />
                              <span>Kopyalandı</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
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
