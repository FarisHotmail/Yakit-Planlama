import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_FLEET } from '../data/defaultFleet';
import {
  buildApprovalGroupMessage,
  buildDriverGroupMessage,
  calculateVehicleFuel,
  normalizePlate,
  parseFleetImportJson,
  parseKmInput,
  parseRateInput,
  summarizeShipments,
} from './fuelCalculator';

test('parseKmInput handles numbers, KM suffixes, and invalid inputs', () => {
  assert.equal(parseKmInput('100'), 100);
  assert.equal(parseKmInput('100KM'), 100);
  assert.equal(parseKmInput(' 250 km '), 250);
  assert.equal(parseKmInput('12,5'), 12.5);
  assert.equal(parseKmInput('0'), null);
  assert.equal(parseKmInput('-15'), null);
  assert.equal(parseKmInput(''), null);
  assert.equal(parseKmInput('abc'), null);
});

test('calculateVehicleFuel matches spreadsheet example for 35BKY107 at 100KM', () => {
  const vehicle = DEFAULT_FLEET.find((v) => v.plate === '35BKY107')!;
  const result = calculateVehicleFuel(vehicle, '100');
  assert.ok(result);
  assert.equal(result.exactLt, 22);
  assert.equal(result.roundedLt, 22);
  assert.equal(result.exactLtFormatted, '22,00');
  assert.equal(result.line1, '35BKY107 - 100KM - 22LT');
  assert.equal(
    result.line2,
    '35BKY107 - 100KM - 22LT Yakıt tanımlanmasını rica ederim'
  );
});

test('summarizeShipments matches multi-vehicle prompt example exactly', () => {
  const summary = summarizeShipments(DEFAULT_FLEET, {
    '35BKY107': '69',
    '35BLD792': '400',
    '34FUH567': '250',
    '35CJG912': '281',
    '35DBH445': '400',
  });

  assert.equal(summary.shipmentCount, 5);
  assert.equal(summary.totalKm, 1400);
  assert.equal(summary.totalRoundedLt, 15 + 88 + 60 + 67 + 96);

  const expectedApproval = [
    '35BKY107 - 69KM - 15LT',
    '35BLD792 - 400KM - 88LT',
    '34FUH567 - 250KM - 60LT',
    '35CJG912 - 281KM - 67LT',
    '35DBH445 - 400KM - 96LT',
    'Yakıt tanımlanmasını rica ederim',
  ].join('\n');

  assert.equal(summary.approvalGroupText, expectedApproval);

  const expectedDriver = [
    '35BKY107 - 69KM - 15LT Yakıt tanımlanmasını rica ederim',
    '35BLD792 - 400KM - 88LT Yakıt tanımlanmasını rica ederim',
    '34FUH567 - 250KM - 60LT Yakıt tanımlanmasını rica ederim',
    '35CJG912 - 281KM - 67LT Yakıt tanımlanmasını rica ederim',
    '35DBH445 - 400KM - 96LT Yakıt tanımlanmasını rica ederim',
  ].join('\n');

  assert.equal(summary.driverGroupText, expectedDriver);
});

test('empty shipments return empty strings for group outputs', () => {
  assert.equal(buildApprovalGroupMessage([]), '');
  assert.equal(buildDriverGroupMessage([]), '');
  const emptySummary = summarizeShipments(DEFAULT_FLEET, {});
  assert.equal(emptySummary.shipmentCount, 0);
  assert.equal(emptySummary.approvalGroupText, '');
  assert.equal(emptySummary.driverGroupText, '');
});

test('plate normalization, rate parsing, and JSON import validation', () => {
  assert.equal(normalizePlate(' 35 bky 107 '), '35BKY107');
  assert.equal(parseRateInput('0,24'), 0.24);
  assert.equal(parseRateInput('0'), null);

  const imported = parseFleetImportJson(
    JSON.stringify([
      { plate: '35 abc 12', rate: '0,25', note: 'Test notu' },
      { plate: '35ABC12', rate: 0.3 }, // duplicate ignored
      { plate: 'invalid', rate: -1 }, // invalid rate ignored
    ])
  );
  assert.ok(imported);
  assert.equal(imported.length, 1);
  assert.equal(imported[0].plate, '35ABC12');
  assert.equal(imported[0].rate, 0.25);
  assert.equal(imported[0].note, 'Test notu');
});
