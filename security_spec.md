# Firestore Security Specification

## 1. Data Invariants
1. Every `/vehicles/{vehicleId}` document stores a valid fleet vehicle whose `id` and `plate` strictly equal `vehicleId`.
2. Document IDs (`vehicleId`) must match `^[a-zA-Z0-9_\\-]+$` (and `plate` matches `^[A-Z0-9_\\-]+$`, `2..20` chars).
3. `rate` must be a positive number strictly `> 0 && <= 10`.
4. `note` is a string with `size() <= 200`.
5. `order` is a number in `[0, 10000]`.
6. `createdAt` is immutable and must equal `request.time` on create; `updatedAt` must equal `request.time` on both create and update.
7. No shadow/ghost fields are allowed (`keys().hasOnly(...)` on create, `affectedKeys().hasOnly(...)` on update).

## 2. Adversarial Payloads
1. **Shadow/ghost field on create**: creating vehicle with extra `isAdmin: true` field -> `PERMISSION_DENIED`.
2. **Invalid rate (`<= 0` or `> 10` or string)**: creating vehicle with `rate: -0.22` or `rate: 25` -> `PERMISSION_DENIED`.
3. **Resource exhaustion string on note**: creating vehicle with 500-char `note` -> `PERMISSION_DENIED`.
4. **ID poisoning**: creating vehicle with `vehicleId` exceeding 128 chars or invalid characters -> `PERMISSION_DENIED`.
5. **Plate mismatch**: creating `/vehicles/35BKY107` with `plate: '34ABC123'` -> `PERMISSION_DENIED`.
6. **Client-forged timestamp**: creating vehicle with `createdAt: Timestamp(2020-01-01)` instead of `request.time` -> `PERMISSION_DENIED`.
7. **Immortal field mutation on update**: updating `createdAt` or `id` or `plate` -> `PERMISSION_DENIED`.
8. **Value poisoning on update**: updating `rate` to `999` or `"invalid"` -> `PERMISSION_DENIED`.
