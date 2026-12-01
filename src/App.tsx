import { useEffect, useMemo, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { DEFAULT_FLEET } from './data/defaultFleet';
import type { ActiveTab, FilterMode, KmEntries, Vehicle } from './types/fleet';
import { summarizeShipments } from './utils/fuelCalculator';
import { TopHeader } from './components/TopHeader';
import { MobileBottomNav } from './components/MobileBottomNav';
import { FuelTable } from './components/FuelTable';
import { OutputPanels } from './components/OutputPanels';
import { FleetManager } from './components/FleetManager';

const FLEET_STORAGE_KEY = 'yakit_planlama_fleet_v1';
const KM_STORAGE_KEY = 'yakit_planlama_km_v1';
const THEME_STORAGE_KEY = 'yakit_planlama_theme_v1';

function loadStoredFleet(): Vehicle[] {
  try {
    const raw = localStorage.getItem(FLEET_STORAGE_KEY);
    if (!raw) return DEFAULT_FLEET;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
  } catch {
    // Ignore storage read errors
  }
  return DEFAULT_FLEET;
}

function loadStoredKm(): KmEntries {
  try {
    const raw = localStorage.getItem(KM_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as KmEntries;
    }
  } catch {
    // Ignore storage read errors
  }
  return {};
}

function loadStoredDarkMode(): boolean {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY) === 'dark';
  } catch {
    return false;
  }
}

export default function App() {
  const [fleet, setFleet] = useState<Vehicle[]>(loadStoredFleet);
  const [kmEntries, setKmEntries] = useState<KmEntries>(loadStoredKm);
  const [darkMode, setDarkMode] = useState<boolean>(loadStoredDarkMode);
  const [activeTab, setActiveTab] = useState<ActiveTab>('calculator');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<FilterMode>('all');

  useEffect(() => {
    try {
      localStorage.setItem(FLEET_STORAGE_KEY, JSON.stringify(fleet));
    } catch {
      // Ignore storage quota errors
    }
  }, [fleet]);

  useEffect(() => {
    try {
      localStorage.setItem(KM_STORAGE_KEY, JSON.stringify(kmEntries));
    } catch {
      // Ignore storage quota errors
    }
  }, [kmEntries]);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage errors
    }
  }, [darkMode]);

  const summary = useMemo(
    () => summarizeShipments(fleet, kmEntries),
    [fleet, kmEntries]
  );

  const handleChangeKm = (vehicleId: string, value: string) => {
    setKmEntries((prev) => {
      if (!value) {
        const next = { ...prev };
        delete next[vehicleId];
        return next;
      }
      return { ...prev, [vehicleId]: value };
    });
  };

  const handleResetKm = () => {
    setKmEntries({});
  };

  const handleAddVehicle = (vehicle: Vehicle) => {
    setFleet((prev) => [...prev, vehicle]);
  };

  const handleUpdateVehicle = (id: string, updates: Partial<Vehicle>) => {
    setFleet((prev) =>
      prev.map((vehicle) =>
        vehicle.id === id ? { ...vehicle, ...updates } : vehicle
      )
    );
  };

  const handleDeleteVehicle = (id: string) => {
    setFleet((prev) => prev.filter((vehicle) => vehicle.id !== id));
    setKmEntries((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const handleReplaceFleet = (vehicles: Vehicle[]) => {
    setFleet(vehicles);
    setKmEntries({});
  };

  const handleRestoreDefaults = () => {
    setFleet(DEFAULT_FLEET);
  };

  const handleSelectTab = (tab: ActiveTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="min-h-screen bg-[#F6F7F8] text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <TopHeader
        activeTab={activeTab === 'outputs' ? 'calculator' : activeTab}
        onSelectTab={handleSelectTab}
        shipmentCount={summary.shipmentCount}
        onResetKm={handleResetKm}
      />

      <main className="mx-auto max-w-[1400px] px-4 pt-4 pb-20 sm:px-6 lg:pt-6 lg:pb-12">
        {/* Compact workspace bar */}
        <div className="mb-4 flex items-center justify-between gap-4 border-b border-zinc-200/80 pb-3 dark:border-zinc-800/80">
          <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
            <span>{fleet.length} araç</span>
            <span aria-hidden="true">·</span>
            <span className="font-medium text-zinc-800 dark:text-zinc-200">
              {summary.shipmentCount} adet sevkiyat var
            </span>
            {summary.shipmentCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>{summary.totalRoundedLt} LT</span>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setDarkMode((prev) => !prev)}
            aria-label={darkMode ? 'Gündüz moduna geç' : 'Gece moduna geç'}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[2px] border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {darkMode ? (
              <>
                <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Gündüz</span>
              </>
            ) : (
              <>
                <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Gece</span>
              </>
            )}
          </button>
        </div>

        {activeTab === 'fleet' ? (
          <FleetManager
            fleet={fleet}
            onAddVehicle={handleAddVehicle}
            onUpdateVehicle={handleUpdateVehicle}
            onDeleteVehicle={handleDeleteVehicle}
            onReplaceFleet={handleReplaceFleet}
            onRestoreDefaults={handleRestoreDefaults}
          />
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
            <div
              className={`lg:col-span-8 ${
                activeTab === 'outputs' ? 'hidden lg:block' : 'block'
              }`}
            >
              <FuelTable
                fleet={fleet}
                kmEntries={kmEntries}
                onChangeKm={handleChangeKm}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                filterMode={filterMode}
                onFilterChange={setFilterMode}
              />
            </div>

            <div
              className={`lg:col-span-4 lg:sticky lg:top-20 ${
                activeTab === 'outputs' ? 'block' : 'hidden lg:block'
              }`}
            >
              <OutputPanels summary={summary} />
            </div>
          </div>
        )}
      </main>

      <MobileBottomNav
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        shipmentCount={summary.shipmentCount}
      />
    </div>
  );
}
