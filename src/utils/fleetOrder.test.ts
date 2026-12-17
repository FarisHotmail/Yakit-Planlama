import test from 'node:test';
import assert from 'node:assert/strict';
import type { Vehicle } from '../types/fleet';
import {
  getChangedVehicleOrders,
  moveVehicleById,
  moveVehicleByStep,
} from './fleetOrder';

const sampleFleet: Vehicle[] = [
  { id: '01ASB081', plate: '01ASB081', rate: 0.21 },
  { id: '35CJH035', plate: '35CJH035', rate: 0.18 },
  { id: '34FPT548', plate: '34FPT548', rate: 0.18 },
  { id: '35BAB828', plate: '35BAB828', rate: 0.20 },
];

test('moveVehicleById moves an item forward and backward accurately', () => {
  const movedDown = moveVehicleById(sampleFleet, '01ASB081', '34FPT548');
  assert.deepEqual(
    movedDown?.map((v) => v.id),
    ['35CJH035', '34FPT548', '01ASB081', '35BAB828']
  );

  const movedUp = moveVehicleById(sampleFleet, '35BAB828', '35CJH035');
  assert.deepEqual(
    movedUp?.map((v) => v.id),
    ['01ASB081', '35BAB828', '35CJH035', '34FPT548']
  );
});

test('moveVehicleById returns null for same ID or missing IDs', () => {
  assert.equal(moveVehicleById(sampleFleet, '01ASB081', '01ASB081'), null);
  assert.equal(moveVehicleById(sampleFleet, 'UNKNOWN', '01ASB081'), null);
  assert.equal(moveVehicleById(sampleFleet, '01ASB081', 'UNKNOWN'), null);
});

test('moveVehicleByStep respects list bounds', () => {
  assert.equal(moveVehicleByStep(sampleFleet, '01ASB081', -1), null);
  assert.equal(moveVehicleByStep(sampleFleet, '35BAB828', 1), null);

  const swapped = moveVehicleByStep(sampleFleet, '35CJH035', -1);
  assert.deepEqual(
    swapped?.map((v) => v.id),
    ['35CJH035', '01ASB081', '34FPT548', '35BAB828']
  );
});

test('getChangedVehicleOrders returns only indices that actually changed', () => {
  const reordered = moveVehicleById(sampleFleet, '35CJH035', '34FPT548');
  assert.ok(reordered);

  const updates = getChangedVehicleOrders(sampleFleet, reordered);
  assert.deepEqual(updates, [
    { id: '34FPT548', order: 1 },
    { id: '35CJH035', order: 2 },
  ]);
});
