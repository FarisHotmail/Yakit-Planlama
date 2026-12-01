import { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { LogIn, LogOut, Moon, Sun } from 'lucide-react';
import { auth, googleProvider } from './firebase';
import { DEFAULT_FLEET } from './data/defaultFleet';
import {
  createVehicleInFirestore,
  deleteVehicleInFirestore,
  subscribeToUserVehicles,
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

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const localFleetSnapshotRef = useRef<Vehicle[]>(fleet);
  localFleetSnapshotRef.current = fleet;
  const seededUidRef = useRef<string | null>(null);

  // Persist local fallback fleet when signed out
  useEffect(() => {
    if (user) return;
    try {
      localStorage.setItem(FLEET_STORAGE_KEY, JSON.stringify(fleet));
    } catch {
      // Ignore storage quota errors
    }
  }, [fleet, user]);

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

  // Firebase Auth listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        seededUidRef.current = null;
        setFleet(loadStoredFleet());
      }
    });
    return () => unsubscribe();
  }, []);

  // Firestore real-time subscription when authenticated
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) return;

    setIsSyncing(true);
    const unsubscribe = subscribeToUserVehicles(user.uid, (remoteVehicles) => {
      if (remoteVehicles.length === 0 && seededUidRef.current !== user.uid) {
        seededUidRef.current = user.uid;
        const seedSource =
          localFleetSnapshotRef.current.length > 0
            ? localFleetSnapshotRef.current
            : DEFAULT_FLEET;
        void syncVehiclesBatchToFirestore(
          user.uid,
          seedSource,
          'replace',
          []
        ).finally(() => setIsSyncing(false));
        return;
      }

      seededUidRef.current = user.uid;
      setFleet(remoteVehicles);
      setIsSyncing(false);
    });

    return () => unsubscribe();
  }, [authReady, user]);

  const summary = useMemo(
    () => summarizeShipments(fleet, kmEntries),
    [fleet, kmEntries]
  );

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('popup-closed-by-user')) return;
      if (msg.includes('unauthorized-domain')) {
        setAuthError(
          'Bu alan adı Firebase Authentication yetkili alan adları listesinde değil.'
        );
        return;
      }
      setAuthError('Google ile giriş yapılamadı. Lütfen tekrar deneyin.');
    }
  };

  const handleSignOut = async () => {
    setAuthError(null);
    await signOut(auth);
  };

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
    if (user && user.emailVerified) {
      setIsSyncing(true);
      try {
        await createVehicleInFirestore(user.uid, vehicle, fleet.length);
      } finally {
        setIsSyncing(false);
      }
      return;
    }
    setFleet((prev) => [...prev, vehicle]);
  };

  const handleUpdateVehicle = async (
    id: string,
    updates: { rate: number; note?: string }
  ) => {
    if (user && user.emailVerified) {
      setIsSyncing(true);
      try {
        await updateVehicleInFirestore(user.uid, id, updates);
      } finally {
        setIsSyncing(false);
      }
      return;
    }
    setFleet((prev) =>
      prev.map((vehicle) =>
        vehicle.id === id ? { ...vehicle, ...updates } : vehicle
      )
    );
  };

  const handleDeleteVehicle = async (id: string) => {
    if (user && user.emailVerified) {
      setIsSyncing(true);
      try {
        await deleteVehicleInFirestore(user.uid, id);
      } finally {
        setIsSyncing(false);
      }
    } else {
      setFleet((prev) => prev.filter((vehicle) => vehicle.id !== id));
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
    if (user && user.emailVerified) {
      setIsSyncing(true);
      try {
        await syncVehiclesBatchToFirestore(user.uid, imported, mode, fleet);
      } finally {
        setIsSyncing(false);
      }
      if (mode === 'replace') {
        setKmEntries({});
      }
      return;
    }

    if (mode === 'replace') {
      setFleet(imported);
      setKmEntries({});
    } else {
      setFleet((prev) => {
        const map = new Map(prev.map((v) => [v.plate, v]));
        for (const item of imported) {
          const existing = map.get(item.plate);
          map.set(item.plate, {
            ...existing,
            ...item,
            note: item.note ?? existing?.note,
          });
        }
        return Array.from(map.values());
      });
    }
  };

  const handleRestoreDefaults = async () => {
    if (user && user.emailVerified) {
      setIsSyncing(true);
      try {
        await syncVehiclesBatchToFirestore(user.uid, DEFAULT_FLEET, 'replace', fleet);
      } finally {
        setIsSyncing(false);
      }
      return;
    }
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
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200/80 pb-3 dark:border-zinc-800/80">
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
            <span aria-hidden="true">·</span>
            <span className="text-zinc-600 dark:text-zinc-300">
              {user
                ? isSyncing
                  ? 'Firebase eşitleniyor...'
                  : `Firebase: ${user.email}`
                : 'Yerel mod'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {authReady &&
              (user ? (
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  aria-label="Google oturumunu kapat"
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[2px] border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Çıkış</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleSignIn()}
                  aria-label="Firebase için Google ile giriş yap"
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[2px] border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-900 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Google ile Giriş</span>
                </button>
              ))}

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
        </div>

        {authError && (
          <div
            role="alert"
            className="mb-4 rounded-[2px] border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300"
          >
            {authError}
          </div>
        )}

        {activeTab === 'fleet' ? (
          <FleetManager
            fleet={fleet}
            userEmail={user?.email ?? null}
            isSyncing={isSyncing}
            onSignIn={handleSignIn}
            onAddVehicle={handleAddVehicle}
            onUpdateVehicle={handleUpdateVehicle}
            onDeleteVehicle={handleDeleteVehicle}
            onImportVehicles={handleImportVehicles}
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
