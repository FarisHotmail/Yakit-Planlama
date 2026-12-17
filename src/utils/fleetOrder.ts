import type { Vehicle } from '../types/fleet';

export interface VehicleOrderUpdate {
  id: string;
  order: number;
}

/**
 * Moves a vehicle from `sourceId` to the position of `targetId` and returns a new array.
 * Returns null if no change occurs (same item or invalid IDs).
 */
export function moveVehicleById(
  vehicles: Vehicle[],
  sourceId: string,
  targetId: string
): Vehicle[] | null {
  if (!sourceId || !targetId || sourceId === targetId) {
    return null;
  }

  const fromIndex = vehicles.findIndex((v) => v.id === sourceId);
  const toIndex = vehicles.findIndex((v) => v.id === targetId);
  if (fromIndex === -1 || toIndex === -1 || fromIndex === toIndex) {
    return null;
  }

  const next = [...vehicles];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

/**
 * Moves a vehicle by one step up (-1) or down (+1).
 */
export function moveVehicleByStep(
  vehicles: Vehicle[],
  vehicleId: string,
  direction: -1 | 1
): Vehicle[] | null {
  const index = vehicles.findIndex((v) => v.id === vehicleId);
  if (index === -1) return null;
  const targetIndex = index + direction;
  if (targetIndex < 0 || targetIndex >= vehicles.length) return null;

  const next = [...vehicles];
  const [moved] = next.splice(index, 1);
  next.splice(targetIndex, 0, moved);
  return next;
}

/**
 * Computes only the vehicles whose 0-based order index changed between two lists.
 */
export function getChangedVehicleOrders(
  previousVehicles: Vehicle[],
  nextVehicles: Vehicle[]
): VehicleOrderUpdate[] {
  const prevIndexById = new Map<string, number>();
  previousVehicles.forEach((v, idx) => {
    prevIndexById.set(v.id, idx);
  });

  const updates: VehicleOrderUpdate[] = [];
  nextVehicles.forEach((v, idx) => {
    if (prevIndexById.get(v.id) !== idx) {
      updates.push({ id: v.id, order: idx });
    }
  });
  return updates;
}
