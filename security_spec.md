# Firestore Security Specification

## 1. Data Invariants
1. Every `/users/{userId}/vehicles/{vehicleId}` document belongs strictly to `userId`, and `ownerId` must equal both `userId` and `request.auth.uid`.
2. Users must be authenticated with a verified email (`request.auth != null && request.auth.token.email_verified == true`).
3. Document IDs (`userId`, `vehicleId`) must match `^[a-zA-Z0-9_\\-]+$` and stay within `128` chars (and `vehicleId` must equal `plate` and `id`).
4. `rate` must be a positive number strictly `> 0 && <= 10`.
5. `note` is a string with `size() <= 200`.
6. `createdAt` is immutable and must equal `request.time` on create; `updatedAt` must equal `request.time` on both create and update.
7. No shadow/ghost fields are allowed (`keys().hasOnly(...)` on create, `affectedKeys().hasOnly(...)` on update).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated read/write**: `auth: null` reading or writing `/users/u1/vehicles/35BKY107` -> `PERMISSION_DENIED`.
2. **Unverified email**: `auth: { uid: 'u1', token: { email_verified: false } }` creating a vehicle -> `PERMISSION_DENIED`.
3. **Cross-user read (get)**: `u2` reading `/users/u1/vehicles/35BKY107` -> `PERMISSION_DENIED`.
4. **Cross-user list**: `u2` querying `/users/u1/vehicles` -> `PERMISSION_DENIED`.
5. **Identity spoofing on create**: `u1` creating `/users/u1/vehicles/35BKY107` with `ownerId: 'u2'` -> `PERMISSION_DENIED`.
6. **Shadow/ghost field on create**: `u1` creating vehicle with extra `isAdmin: true` field -> `PERMISSION_DENIED`.
7. **Invalid rate (`<= 0` or string)**: `u1` creating vehicle with `rate: -0.22` or `rate: "0.22"` -> `PERMISSION_DENIED`.
8. **Resource exhaustion string on note**: `u1` creating vehicle with 500-char `note` -> `PERMISSION_DENIED`.
9. **ID poisoning**: `u1` creating vehicle with `vehicleId` exceeding max length or invalid characters -> `PERMISSION_DENIED`.
10. **Client-forged timestamp**: `u1` creating vehicle with `createdAt: Timestamp(2020-01-01)` instead of `request.time` -> `PERMISSION_DENIED`.
11. **Immortal field mutation on update**: `u1` updating `createdAt` or `ownerId` or `plate` -> `PERMISSION_DENIED`.
12. **Value poisoning on update**: `u1` updating `rate` to `999` or `"invalid"` -> `PERMISSION_DENIED`.
