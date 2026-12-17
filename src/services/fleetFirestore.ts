import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { Vehicle } from '../types/fleet';
import { isValidPlateForDb, normalizePlateForDb } from '../utils/fleetImport';

const VEHICLES_COLLECTION = 'vehicles';

function sanitizeNote(note: string | undefined): string {
  return (note ?? '').trim().slice(0, 200);
}

function sanitizeRate(rate: number): number {
  const rounded = Math.round(rate * 10000) / 10000;
  if (!Number.isFinite(rounded) || rounded <= 0 || rounded > 10) {
    throw new Error('Geçersiz yakıt tüketim oranı (%).');
  }
  return rounded;
}

export function subscribeToVehicles(
  onData: (vehicles: Vehicle[]) => void,
  onError?: (error: unknown) => void
): Unsubscribe {
  const q = query(collection(db, VEHICLES_COLLECTION), where('rate', '>', 0));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: Array<Vehicle & { order: number }> = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        const plate = normalizePlateForDb(String(data.plate ?? docSnap.id));
        const rate = Number(data.rate);
        if (!isValidPlateForDb(plate) || !Number.isFinite(rate) || rate <= 0) {
          return;
        }
        items.push({
          id: plate,
          plate,
          rate,
          note:
            typeof data.note === 'string' && data.note.trim()
              ? data.note.trim()
              : undefined,
          order: typeof data.order === 'number' ? data.order : 9999,
        });
      });

      items.sort((a, b) => a.order - b.order || a.plate.localeCompare(b.plate));
      onData(items.map(({ order: _order, ...vehicle }) => vehicle));
    },
    (error) => {
      if (onError) {
        onError(error);
      }
      handleFirestoreError(error, OperationType.LIST, VEHICLES_COLLECTION);
    }
  );
}

export async function createVehicleInFirestore(
  vehicle: Vehicle,
  order: number
): Promise<void> {
  const plate = normalizePlateForDb(vehicle.plate);
  if (!isValidPlateForDb(plate)) {
    throw new Error('Plaka formatı geçersiz.');
  }
  const docRef = doc(db, VEHICLES_COLLECTION, plate);

  try {
    await setDoc(docRef, {
      id: plate,
      plate,
      rate: sanitizeRate(vehicle.rate),
      note: sanitizeNote(vehicle.note),
      order: Math.max(0, Math.min(10000, Math.round(order))),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `${VEHICLES_COLLECTION}/${plate}`
    );
  }
}

export async function updateVehicleInFirestore(
  vehicleId: string,
  updates: { rate: number; note?: string; order?: number }
): Promise<void> {
  const docRef = doc(db, VEHICLES_COLLECTION, vehicleId);

  const payload: Record<string, unknown> = {
    rate: sanitizeRate(updates.rate),
    note: sanitizeNote(updates.note),
    updatedAt: serverTimestamp(),
  };

  if (typeof updates.order === 'number') {
    payload.order = Math.max(0, Math.min(10000, Math.round(updates.order)));
  }

  try {
    await updateDoc(docRef, payload);
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `${VEHICLES_COLLECTION}/${vehicleId}`
    );
  }
}

export async function deleteVehicleInFirestore(
  vehicleId: string
): Promise<void> {
  const docRef = doc(db, VEHICLES_COLLECTION, vehicleId);

  try {
    await deleteDoc(docRef);
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `${VEHICLES_COLLECTION}/${vehicleId}`
    );
  }
}

export async function syncVehiclesBatchToFirestore(
  incomingVehicles: Vehicle[],
  mode: 'merge' | 'replace',
  existingVehicles: Vehicle[]
): Promise<void> {
  const existingMap = new Map(
    existingVehicles.map((v, idx) => [v.plate, { v, idx }])
  );
  const incomingPlates = new Set<string>();

  let batch = writeBatch(db);
  let opCount = 0;

  const commitIfNeeded = async () => {
    if (opCount >= 400) {
      await batch.commit();
      batch = writeBatch(db);
      opCount = 0;
    }
  };

  try {
    let nextOrder = existingVehicles.length;

    for (let i = 0; i < incomingVehicles.length; i++) {
      const item = incomingVehicles[i];
      const plate = normalizePlateForDb(item.plate);
      if (!isValidPlateForDb(plate)) continue;
      incomingPlates.add(plate);

      const docRef = doc(db, VEHICLES_COLLECTION, plate);
      const existingEntry = existingMap.get(plate);
      const safeRate = sanitizeRate(item.rate);

      if (existingEntry) {
        const updatePayload: Record<string, unknown> = {
          rate: safeRate,
          order: mode === 'replace' ? i : existingEntry.idx,
          updatedAt: serverTimestamp(),
        };
        if (item.note !== undefined) {
          updatePayload.note = sanitizeNote(item.note);
        }
        batch.update(docRef, updatePayload);
      } else {
        const orderIndex = mode === 'replace' ? i : nextOrder++;
        batch.set(docRef, {
          id: plate,
          plate,
          rate: safeRate,
          note: sanitizeNote(item.note),
          order: Math.max(0, Math.min(10000, orderIndex)),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      opCount++;
      await commitIfNeeded();
    }

    if (mode === 'replace') {
      for (const existing of existingVehicles) {
        if (!incomingPlates.has(existing.plate)) {
          batch.delete(doc(db, VEHICLES_COLLECTION, existing.plate));
          opCount++;
          await commitIfNeeded();
        }
      }
    }

    if (opCount > 0) {
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, VEHICLES_COLLECTION);
  }
}

export async function reorderVehiclesInFirestore(
  orderUpdates: Array<{ id: string; order: number }>
): Promise<void> {
  if (orderUpdates.length === 0) return;

  let batch = writeBatch(db);
  let opCount = 0;

  try {
    for (const item of orderUpdates) {
      const docRef = doc(db, VEHICLES_COLLECTION, item.id);
      batch.update(docRef, {
        order: Math.max(0, Math.min(10000, Math.round(item.order))),
        updatedAt: serverTimestamp(),
      });
      opCount++;
      if (opCount >= 400) {
        await batch.commit();
        batch = writeBatch(db);
        opCount = 0;
      }
    }

    if (opCount > 0) {
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, VEHICLES_COLLECTION);
  }
}

/**
 * Deletes every existing vehicle document in Firestore first,
 * then writes all newly pasted vehicles in sequential order.
 */
export async function replaceAllVehiclesInFirestore(
  incomingVehicles: Vehicle[]
): Promise<void> {
  const preparedVehicles: Array<{
    plate: string;
    rate: number;
    note: string;
    order: number;
  }> = [];

  for (let i = 0; i < incomingVehicles.length; i++) {
    const item = incomingVehicles[i];
    const plate = normalizePlateForDb(item.plate);
    if (!isValidPlateForDb(plate)) continue;
    preparedVehicles.push({
      plate,
      rate: sanitizeRate(item.rate),
      note: sanitizeNote(item.note),
      order: Math.max(0, Math.min(10000, preparedVehicles.length)),
    });
  }

  if (preparedVehicles.length === 0) {
    throw new Error('Kaydedilecek geçerli araç bulunamadı.');
  }

  // Step 1: Fetch and delete ALL existing vehicle records first
  try {
    const snapshot = await getDocs(
      query(collection(db, VEHICLES_COLLECTION), where('rate', '>', 0))
    );

    let deleteBatch = writeBatch(db);
    let deleteCount = 0;

    for (const docSnap of snapshot.docs) {
      deleteBatch.delete(docSnap.ref);
      deleteCount++;
      if (deleteCount >= 400) {
        await deleteBatch.commit();
        deleteBatch = writeBatch(db);
        deleteCount = 0;
      }
    }

    if (deleteCount > 0) {
      await deleteBatch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, VEHICLES_COLLECTION);
  }

  // Step 2: Save all new vehicles after deletion has completed
  try {
    let createBatch = writeBatch(db);
    let createCount = 0;

    for (const entry of preparedVehicles) {
      const docRef = doc(db, VEHICLES_COLLECTION, entry.plate);
      createBatch.set(docRef, {
        id: entry.plate,
        plate: entry.plate,
        rate: entry.rate,
        note: entry.note,
        order: entry.order,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      createCount++;
      if (createCount >= 400) {
        await createBatch.commit();
        createBatch = writeBatch(db);
        createCount = 0;
      }
    }

    if (createCount > 0) {
      await createBatch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, VEHICLES_COLLECTION);
  }
}

