import test from 'node:test';
import assert from 'node:assert/strict';

const PLATE_REGEX = /^[A-Z0-9_-]{2,20}$/;
const ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

interface RuleTestContext {
  auth: { uid: string; emailVerified: boolean } | null;
  pathUserId: string;
  vehicleId: string;
  payload: Record<string, unknown>;
}

function simulateVehicleCreate(ctx: RuleTestContext): 'ALLOW' | 'PERMISSION_DENIED' {
  if (!ctx.auth || !ctx.auth.emailVerified) return 'PERMISSION_DENIED';
  if (ctx.auth.uid !== ctx.pathUserId) return 'PERMISSION_DENIED';
  if (!ID_REGEX.test(ctx.pathUserId) || !ID_REGEX.test(ctx.vehicleId)) {
    return 'PERMISSION_DENIED';
  }

  const required = [
    'id',
    'plate',
    'rate',
    'note',
    'order',
    'ownerId',
    'createdAt',
    'updatedAt',
  ];
  const keys = Object.keys(ctx.payload);
  if (!required.every((k) => keys.includes(k))) return 'PERMISSION_DENIED';
  if (!keys.every((k) => required.includes(k))) return 'PERMISSION_DENIED';

  const { id, plate, rate, note, order, ownerId, createdAt, updatedAt } = ctx.payload;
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
  if (ownerId !== ctx.pathUserId || ownerId !== ctx.auth.uid) {
    return 'PERMISSION_DENIED';
  }
  if (createdAt !== 'SERVER_TIME' || updatedAt !== 'SERVER_TIME') {
    return 'PERMISSION_DENIED';
  }

  return 'ALLOW';
}

test('Dirty Dozen adversarial payloads return PERMISSION_DENIED', () => {
  const validBase = {
    auth: { uid: 'user1', emailVerified: true },
    pathUserId: 'user1',
    vehicleId: '35BKY107',
    payload: {
      id: '35BKY107',
      plate: '35BKY107',
      rate: 0.22,
      note: '',
      order: 0,
      ownerId: 'user1',
      createdAt: 'SERVER_TIME',
      updatedAt: 'SERVER_TIME',
    },
  };

  assert.equal(simulateVehicleCreate(validBase), 'ALLOW');
  // 1. Unauthenticated
  assert.equal(simulateVehicleCreate({ ...validBase, auth: null }), 'PERMISSION_DENIED');
  // 2. Unverified email
  assert.equal(
    simulateVehicleCreate({ ...validBase, auth: { uid: 'user1', emailVerified: false } }),
    'PERMISSION_DENIED'
  );
  // 3. Cross-user write
  assert.equal(
    simulateVehicleCreate({ ...validBase, auth: { uid: 'user2', emailVerified: true } }),
    'PERMISSION_DENIED'
  );
  // 4. Identity spoofing
  assert.equal(
    simulateVehicleCreate({
      ...validBase,
      payload: { ...validBase.payload, ownerId: 'user2' },
    }),
    'PERMISSION_DENIED'
  );
  // 5. Shadow/ghost field
  assert.equal(
    simulateVehicleCreate({
      ...validBase,
      payload: { ...validBase.payload, isAdmin: true },
    }),
    'PERMISSION_DENIED'
  );
  // 6. Invalid rate
  assert.equal(
    simulateVehicleCreate({
      ...validBase,
      payload: { ...validBase.payload, rate: -0.2 },
    }),
    'PERMISSION_DENIED'
  );
  // 7. Oversized note
  assert.equal(
    simulateVehicleCreate({
      ...validBase,
      payload: { ...validBase.payload, note: 'x'.repeat(201) },
    }),
    'PERMISSION_DENIED'
  );
  // 8. Forged timestamp
  assert.equal(
    simulateVehicleCreate({
      ...validBase,
      payload: { ...validBase.payload, createdAt: '2020-01-01' },
    }),
    'PERMISSION_DENIED'
  );
});
