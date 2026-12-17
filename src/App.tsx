import { useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_FLEET } from './data/defaultFleet';
import {
  createVehicleInFirestore,
  deleteVehicleInFirestore,
  reorderVehiclesInFirestore,
  replaceAllVehiclesInFirestore,
  subscribeToVehicles,
  syncVehiclesBatchToFirestore,
  updateVehicleInFirestore,
} from './services/fleetFirestore';
import type {
  ActiveTab,
  FilterMode,
  KmEntries,
  ThemeMode,
  Vehicle,
} from './types/fleet';
import { getChangedVehicleOrders } from './utils/fleetOrder';
import { summarizeShipments } from './utils/fuelCalculator';
import {
  applyThemeToDocument,
  loadStoredTheme,
  saveStoredTheme,
} from './utils/theme';
import { TopHeader } from './components/TopHeader';
import { MobileBottomNav } from './components/MobileBottomNav';
import { FuelTable } from './components/FuelTable';
import { OutputPanels } from './components/OutputPanels';
import { FleetManager } from './components/FleetManager';
import { TableUpdateModal } from './components/TableUpdateModal';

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
  const [showTableUpdateModal, setShowTableUpdateModal] = useState(false);
  const [theme, setTheme] = useState<ThemeMode>(loadStoredTheme);

  const cachedFleetRef = useRef<Vehicle[]>(fleet);
  cachedFleetRef.current = fleet;
  const seededRef = useRef(false);
  const isReplacingTableRef = useRef(false);

  useEffect(() => {
    try {
      localStorage.setItem(FLEET_CACHE_KEY, JSON.stringify(fleet));
    } catch {
      // Ignore storage quota errors
    }
  }, [fleet]);

  useEffect(() => {
    applyThemeToDocument(theme);
    saveStoredTheme(theme);
  }, [theme]);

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
      if (
        remoteVehicles.length === 0 &&
        !seededRef.current &&
        !isReplacingTableRef.current
      ) {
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

  const handleReplaceTableFromPaste = async (imported: Vehicle[]) => {
    seededRef.current = true;
    isReplacingTableRef.current = true;
    setIsSyncing(true);
    try {
      await replaceAllVehiclesInFirestore(imported);
      setKmEntries({});
    } finally {
      isReplacingTableRef.current = false;
      setIsSyncing(false);
    }
  };

  const handleReorderFleet = async (nextFleet: Vehicle[]) => {
    const previousFleet = fleet;
    const orderUpdates = getChangedVehicleOrders(previousFleet, nextFleet);
    if (orderUpdates.length === 0) return;

    setFleet(nextFleet);
    setIsSyncing(true);
    try {
      await reorderVehiclesInFirestore(orderUpdates);
    } catch (err) {
      setFleet(previousFleet);
      throw err;
    } finally {
      setIsSyncing(false);
    }
  };

  const handleSelectTab = (tab: ActiveTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <TopHeader
        activeTab={activeTab === 'outputs' ? 'calculator' : activeTab}
        onSelectTab={handleSelectTab}
        shipmentCount={summary.shipmentCount}
        theme={theme}
        onChangeTheme={setTheme}
        onOpenTableUpdate={() => setShowTableUpdateModal(true)}
        onResetKm={handleResetKm}
      />

      <main className="mx-auto max-w-[1400px] px-2.5 pt-2.5 pb-14 sm:px-4 lg:pt-3 lg:pb-6">
        {/* Compact workspace bar */}
        <div className="mb-2.5 flex flex-wrap items-center gap-1.5 border-b border-[var(--border-main)] pb-2 text-xs text-[var(--text-muted)] tabular-nums">
          <span>{fleet.length} araç</span>
          <span aria-hidden="true">·</span>
          <span className="font-medium text-[var(--text-secondary)]">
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
            onReorderFleet={handleReorderFleet}
            onRestoreDefaults={handleRestoreDefaults}
          />
        ) : (
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-12 lg:items-start">
            <div
              className={`lg:col-span-6 ${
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
              className={`lg:col-span-6 lg:sticky lg:top-15 ${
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

      <TableUpdateModal
        isOpen={showTableUpdateModal}
        existingCount={fleet.length}
        isSyncing={isSyncing}
        onClose={() => setShowTableUpdateModal(false)}
        onConfirmReplace={handleReplaceTableFromPaste}
      />
    </div>
  );
}
