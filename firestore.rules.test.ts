import test from 'node:test';
import assert from 'node:assert/strict';

const PLATE_REGEX = /^[A-Z0-9_-]{2,20}$/;
const ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

interface RuleTestContext {
  vehicleId: string;
  payload: Record<string, unknown>;
}

function simulateVehicleCreate(ctx: RuleTestContext): 'ALLOW' | 'PERMISSION_DENIED' {
  if (!ID_REGEX.test(ctx.vehicleId)) {
    return 'PERMISSION_DENIED';
  }

  const required = [
    'id',
    'plate',
    'rate',
    'note',
    'order',
    'createdAt',
    'updatedAt',
  ];
  const keys = Object.keys(ctx.payload);
  if (!required.every((k) => keys.includes(k))) return 'PERMISSION_DENIED';
  if (!keys.every((k) => required.includes(k))) return 'PERMISSION_DENIED';

  const { id, plate, rate, note, order, createdAt, updatedAt } = ctx.payload;
  if (typeof id !== 'string' || !PLATE_REGEX.test(id) || id !== ctx.vehicleId) {
    return 'PERMISSION_DENIED';
  }
  if (typeof plate !== 'string' || !PLATE_REGEX.test(plate) || plate !== ctx.vehicleId) {
    return 'PERMISSION_DENIED';
  }
  if (typeof rate !== 'number' || !Number.isFinite(rate) || rate <= 0 || rate > 10) {
    return 'PERMISSION_DENIED';
  }
  if (typeof note !== 'string' || note.length > 200) return 'PERMISSION_DENIED';
  if (typeof order !== 'number' || order < 0 || order > 10000) {
    return 'PERMISSION_DENIED';
  }
  if (createdAt !== 'SERVER_TIME' || updatedAt !== 'SERVER_TIME') {
    return 'PERMISSION_DENIED';
  }

  return 'ALLOW';
}

test('Adversarial vehicle payloads return PERMISSION_DENIED', () => {
  const validBase: RuleTestContext = {
    vehicleId: '35BKY107',
    payload: {
      id: '35BKY107',
      plate: '35BKY107',
      rate: 0.22,
      note: '',
      order: 0,
      createdAt: 'SERVER_TIME',
      updatedAt: 'SERVER_TIME',
    },
  };

  assert.equal(simulateVehicleCreate(validBase), 'ALLOW');
  // 1. Shadow/ghost field
  assert.equal(
    simulateVehicleCreate({
      ...validBase,
      payload: { ...validBase.payload, isAdmin: true },
    }),
    'PERMISSION_DENIED'
  );
  // 2. Plate mismatch
  assert.equal(
    simulateVehicleCreate({
      ...validBase,
      payload: { ...validBase.payload, plate: '34ABC123' },
    }),
    'PERMISSION_DENIED'
  );
  // 3. Invalid negative rate
  assert.equal(
    simulateVehicleCreate({
      ...validBase,
      payload: { ...validBase.payload, rate: -0.2 },
    }),
    'PERMISSION_DENIED'
  );
  // 4. Rate exceeding upper bound
  assert.equal(
    simulateVehicleCreate({
      ...validBase,
      payload: { ...validBase.payload, rate: 15 },
    }),
    'PERMISSION_DENIED'
  );
  // 5. Oversized note
  assert.equal(
    simulateVehicleCreate({
      ...validBase,
      payload: { ...validBase.payload, note: 'x'.repeat(201) },
    }),
    'PERMISSION_DENIED'
  );
  // 6. Forged timestamp
  assert.equal(
    simulateVehicleCreate({
      ...validBase,
      payload: { ...validBase.payload, createdAt: '2020-01-01' },
    }),
    'PERMISSION_DENIED'
  );
  // 7. Invalid vehicle ID characters
  assert.equal(
    simulateVehicleCreate({
      ...validBase,
      vehicleId: 'bad id!',
    }),
    'PERMISSION_DENIED'
  );
});
