import {
  collection,
  deleteDoc,
  doc,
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

function vehiclesCollectionPath(userId: string): string {
  return `users/${userId}/vehicles`;
}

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

export function subscribeToUserVehicles(
  userId: string,
  onData: (vehicles: Vehicle[]) => void
): Unsubscribe {
  const path = vehiclesCollectionPath(userId);
  const q = query(collection(db, path), where('ownerId', '==', userId));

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
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function createVehicleInFirestore(
  userId: string,
  vehicle: Vehicle,
  order: number
): Promise<void> {
  const plate = normalizePlateForDb(vehicle.plate);
  if (!isValidPlateForDb(plate)) {
    throw new Error('Plaka formatı geçersiz.');
  }
  const path = vehiclesCollectionPath(userId);
  const docRef = doc(db, path, plate);

  try {
    await setDoc(docRef, {
      id: plate,
      plate,
      rate: sanitizeRate(vehicle.rate),
      note: sanitizeNote(vehicle.note),
      order: Math.max(0, Math.min(10000, Math.round(order))),
      ownerId: userId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${path}/${plate}`);
  }
}

export async function updateVehicleInFirestore(
  userId: string,
  vehicleId: string,
  updates: { rate: number; note?: string; order?: number }
): Promise<void> {
  const path = vehiclesCollectionPath(userId);
  const docRef = doc(db, path, vehicleId);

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
    handleFirestoreError(error, OperationType.UPDATE, `${path}/${vehicleId}`);
  }
}

export async function deleteVehicleInFirestore(
  userId: string,
  vehicleId: string
): Promise<void> {
  const path = vehiclesCollectionPath(userId);
  const docRef = doc(db, path, vehicleId);

  try {
    await deleteDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${path}/${vehicleId}`);
  }
}

export async function syncVehiclesBatchToFirestore(
  userId: string,
  incomingVehicles: Vehicle[],
  mode: 'merge' | 'replace',
  existingVehicles: Vehicle[]
): Promise<void> {
  const path = vehiclesCollectionPath(userId);
  const existingMap = new Map(existingVehicles.map((v, idx) => [v.plate, { v, idx }]));
  const incomingPlates = new Set<string>();

  type BatchOp = () => void;
  const ops: BatchOp[] = [];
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

      const docRef = doc(db, path, plate);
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
          ownerId: userId,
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
          batch.delete(doc(db, path, existing.plate));
          opCount++;
          await commitIfNeeded();
        }
      }
    }

    if (opCount > 0) {
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
