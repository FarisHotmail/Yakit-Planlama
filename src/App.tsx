import { useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_FLEET } from './data/defaultFleet';
import {
  createVehicleInFirestore,
  deleteVehicleInFirestore,
  subscribeToVehicles,
  syncVehiclesBatchToFirestore,
  updateVehicleInFirestore,
} from './services/fleetFirestore';
import type { ActiveTab, FilterMode, KmEntries, Vehicle } from './types/fleet';
import { summarizeShipments } from './utils/fuelCalculator';
import { TopHeader } from './components/TopHeader';
import { MobileBottomNav } from './components/MobileBottomNav';
import { FuelTable } from './components/FuelTable';
import { OutputPanels } from './components/OutputPanels';
import { FleetManager } from './components/FleetManager';

const FLEET_CACHE_KEY = 'yakit_planlama_fleet_v1';
const KM_STORAGE_KEY = 'yakit_planlama_km_v1';

function loadCachedFleet(): Vehicle[] {
  try {
    const raw = localStorage.getItem(FLEET_CACHE_KEY);
    if (!raw) return DEFAULT_FLEET;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
  } catch {
    // Ignore cache read errors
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

export default function App() {
  const [fleet, setFleet] = useState<Vehicle[]>(loadCachedFleet);
  const [kmEntries, setKmEntries] = useState<KmEntries>(loadStoredKm);
  const [activeTab, setActiveTab] = useState<ActiveTab>('calculator');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [isSyncing, setIsSyncing] = useState(true);

  const cachedFleetRef = useRef<Vehicle[]>(fleet);
  cachedFleetRef.current = fleet;
  const seededRef = useRef(false);

  useEffect(() => {
    try {
      localStorage.setItem(FLEET_CACHE_KEY, JSON.stringify(fleet));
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
    setIsSyncing(true);
    const unsubscribe = subscribeToVehicles((remoteVehicles) => {
      if (remoteVehicles.length === 0 && !seededRef.current) {
        seededRef.current = true;
        const seedSource =
          cachedFleetRef.current.length > 0
            ? cachedFleetRef.current
            : DEFAULT_FLEET;
        void syncVehiclesBatchToFirestore(seedSource, 'replace', []).finally(
          () => {
            setIsSyncing(false);
          }
        );
        return;
      }

      seededRef.current = true;
      setFleet(remoteVehicles);
      setIsSyncing(false);
    });

    return () => unsubscribe();
  }, []);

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

  const handleAddVehicle = async (vehicle: Vehicle) => {
    setIsSyncing(true);
    try {
      await createVehicleInFirestore(vehicle, fleet.length);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleUpdateVehicle = async (
    id: string,
    updates: { rate: number; note?: string }
  ) => {
    setIsSyncing(true);
    try {
      await updateVehicleInFirestore(id, updates);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleDeleteVehicle = async (id: string) => {
    setIsSyncing(true);
    try {
      await deleteVehicleInFirestore(id);
    } finally {
      setIsSyncing(false);
    }

    setKmEntries((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const handleImportVehicles = async (
    imported: Vehicle[],
    mode: 'merge' | 'replace'
  ) => {
    setIsSyncing(true);
    try {
      await syncVehiclesBatchToFirestore(imported, mode, fleet);
    } finally {
      setIsSyncing(false);
    }
    if (mode === 'replace') {
      setKmEntries({});
    }
  };

  const handleRestoreDefaults = async () => {
    setIsSyncing(true);
    try {
      await syncVehiclesBatchToFirestore(DEFAULT_FLEET, 'replace', fleet);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleSelectTab = (tab: ActiveTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="min-h-screen bg-[#F6F7F8] text-zinc-900">
      <TopHeader
        activeTab={activeTab === 'outputs' ? 'calculator' : activeTab}
        onSelectTab={handleSelectTab}
        shipmentCount={summary.shipmentCount}
        onResetKm={handleResetKm}
      />

      <main className="mx-auto max-w-[1400px] px-2.5 pt-2.5 pb-14 sm:px-4 lg:pt-3 lg:pb-6">
        {/* Compact workspace bar */}
        <div className="mb-2.5 flex flex-wrap items-center gap-1.5 border-b border-zinc-200/80 pb-2 text-xs text-zinc-500 tabular-nums">
          <span>{fleet.length} araç</span>
          <span aria-hidden="true">·</span>
          <span className="font-medium text-zinc-800">
            {summary.shipmentCount} adet sevkiyat var
          </span>
          {summary.shipmentCount > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span>{summary.totalRoundedLt} LT</span>
            </>
          )}
        </div>

        {activeTab === 'fleet' ? (
          <FleetManager
            fleet={fleet}
            isSyncing={isSyncing}
            onAddVehicle={handleAddVehicle}
            onUpdateVehicle={handleUpdateVehicle}
            onDeleteVehicle={handleDeleteVehicle}
            onImportVehicles={handleImportVehicles}
            onRestoreDefaults={handleRestoreDefaults}
          />
        ) : (
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-12 lg:items-start">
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
              className={`lg:col-span-4 lg:sticky lg:top-15 ${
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
