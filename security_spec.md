# Secarik Firestore Security Specification

## 1. Data Invariants
- A `Letter` document ID must equal its uppercase `code` field (`^[A-Z0-9][A-Z0-9_\-]{3,23}$`).
- Private `letters` cannot be bulk-listed by visitors; only exact single-document `get` by code is permitted, while `list`, `create`, full `update`, and `delete` require a verified admin (`email_verified == true`).
- Visitors opening a letter may only increment `openedCount` by exactly `+1` alongside `updatedAt == request.time`.
- A `Memory` document with `hasPhoto == true` must reference a `MemoryPhoto` document that exists after the atomic batch write (`existsAfter`).
- `MemoryPhoto` payloads are immutable, strictly typed (`jpeg`/`webp`/`png` data URLs), size-capped below `350,000` characters, and cannot be bulk-listed.

## 2. Adversarial Payloads Blocked
1. Unauthenticated `list` on `/letters` -> DENIED (`isAdmin()` required).
2. Unauthenticated `create` on `/letters/FAKE01` -> DENIED.
3. Unverified-email token claiming admin email -> DENIED (`email_verified == true` required).
4. Shadow field injection on `/letters` create (`isAdmin: true`) -> DENIED (`hasOnly` check).
5. Visitor modifying `body` during `openedCount` update -> DENIED (`affectedKeys().hasOnly(['openedCount', 'updatedAt'])`).
6. Visitor jumping `openedCount` from 0 to 999 -> DENIED (`== existing().openedCount + 1`).
7. Memory with 10KB `message` -> DENIED (`size() <= 400`).
8. Memory with `hasPhoto: true` and missing `memoryPhotos/{photoId}` -> DENIED (`existsAfter`).
9. Memory with shadow key `verified: true` -> DENIED (`hasOnly`).
10. `MemoryPhoto` with `data:text/html;base64,...` -> DENIED (MIME allowlist check).
11. `MemoryPhoto` exceeding `350000` chars -> DENIED (size cap).
12. Non-admin `delete` on `/memories/{id}` or `/memoryPhotos/{id}` -> DENIED.
