import test from 'node:test';
import assert from 'node:assert/strict';
import * as XLSX from 'xlsx';
import {
  normalizePlateForDb,
  parseCopiedTextToVehicles,
  parseExcelArrayBuffer,
  parseRateFlexible,
} from './fleetImport';

test('parseRateFlexible supports Turkish comma, dot, and percentage values', () => {
  assert.equal(parseRateFlexible('0,22'), 0.22);
  assert.equal(parseRateFlexible('0.24'), 0.24);
  assert.equal(parseRateFlexible('22%'), 0.22);
  assert.equal(parseRateFlexible('%26'), 0.26);
  assert.equal(parseRateFlexible(0.18), 0.18);
  assert.equal(parseRateFlexible('0'), null);
  assert.equal(parseRateFlexible('-0,22'), null);
  assert.equal(parseRateFlexible('abc'), null);
});

test('parseCopiedTextToVehicles handles Excel tab-separated paste with headers', () => {
  const pasted = [
    'PLAKA\t%\tKM\tLT',
    '01ASB081\t0,21\t\t0,00',
    '35BKY107\t0,22\t100\t22,00',
    '35AYE303\t0,22',
  ].join('\n');

  const result = parseCopiedTextToVehicles(pasted);
  assert.equal(result.vehicles.length, 3);
  assert.equal(result.skippedRows.length, 0);
  assert.deepEqual(result.vehicles[0], {
    id: '01ASB081',
    plate: '01ASB081',
    rate: 0.21,
    note: undefined,
  });
  assert.deepEqual(result.vehicles[1], {
    id: '35BKY107',
    plate: '35BKY107',
    rate: 0.22,
    note: undefined,
  });
});

test('parseCopiedTextToVehicles handles space/semicolon/dash formats and skips invalid rows', () => {
  const pasted = [
    '35 bky 107;0,22;10 LT borcum var.',
    '35BLD792 0.22',
    '34FUH567 - 0,24',
    'BAD!\t0,22',
    '35DBH445\tinvalid',
  ].join('\n');

  const result = parseCopiedTextToVehicles(pasted);
  assert.equal(result.vehicles.length, 3);
  assert.equal(result.vehicles[0].plate, '35BKY107');
  assert.equal(result.vehicles[1].plate, '35BLD792');
  assert.equal(result.vehicles[2].plate, '34FUH567');
  assert.equal(result.skippedRows.length, 2);
});

test('parseExcelArrayBuffer reads generated .xls workbook correctly', () => {
  const sheet = XLSX.utils.aoa_to_sheet([
    ['PLAKA', '%', 'NOT'],
    ['01ASB081', '0,21', ''],
    ['35AYE303', 0.22, '10 LT borcum var.'],
    ['35BHF355', '26%', "374km 97lt gece 12'den sonra aç."],
  ]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, sheet, 'Filo');
  const bytes = XLSX.write(wb, { type: 'array', bookType: 'xls' }) as ArrayBuffer;

  const result = parseExcelArrayBuffer(bytes);
  assert.equal(result.vehicles.length, 3);
  assert.equal(result.skippedRows.length, 0);
  assert.equal(result.vehicles[1].note, '10 LT borcum var.');
  assert.equal(result.vehicles[2].rate, 0.26);
});

test('normalizePlateForDb strips whitespace and normalizes Turkish chars', () => {
  assert.equal(normalizePlateForDb(' 35 bky 107 '), '35BKY107');
  assert.equal(normalizePlateForDb('34iab01'), '34IAB01');
});
