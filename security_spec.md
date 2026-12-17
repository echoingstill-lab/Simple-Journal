# Aurora Firestore Security Specification

## 1. Data Invariants
1. **Strict Ownership**: Every document under `/users/{userId}` and `/users/{userId}/entries/{dateKey}` belongs strictly to `userId` (`request.auth.uid == userId`), and `ownerId` inside the payload must match `request.auth.uid` on create and remain immutable on update.
2. **Email Verification**: All authenticated reads/writes require `request.auth.token.email_verified == true`.
3. **Path-Data Consistency**: For `/users/{userId}/entries/{dateKey}`, `dateKey` must match `^\d{4}-\d{2}-\d{2}$` and `incoming().dateKey == dateKey`.
4. **No Shadow Fields**: Both `create` and `update` reject unexpected keys via `keys().hasAll(...)` / `keys().hasOnly(...)` and `affectedKeys().hasOnly(...)`.
5. **Bounded Sizes**: All strings and arrays have explicit `.size()` bounds (`notes <= 10000`, `happyMoment <= 5000`, `gratitude.size() == 5`, `strokes.notes.size() <= 400`, `strokes.highlight.size() <= 400`, `medLabel <= 80`, `meal.text <= 500`).
6. **Temporal Integrity**: `createdAt == request.time` on create (and immutable on update); `updatedAt == request.time` on both create and update.

## 2. Dirty Dozen Adversarial Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read/write to `/users/{uid}/entries/2026-12-17`.
2. Authenticated user A reading/writing user B's `/users/{uidB}/entries/2026-12-17`.
3. Unverified email (`email_verified: false`) writing to own `/users/{uid}`.
4. Identity spoofing: user A setting `ownerId: uidB` on create or modifying `ownerId` on update.
5. Shadow field injection: adding `isAdmin: true` or `role: 'admin'` to `/users/{uid}` or entry doc.
6. Path variable poisoning: creating `/users/{uid}/entries/not-a-date` or a 1KB doc ID.
7. DateKey mismatch: writing `dateKey: "2026-01-01"` under `/users/{uid}/entries/2026-12-17`.
8. Client timestamp spoofing: setting `createdAt` or `updatedAt` to a past timestamp instead of `request.time`.
9. Immortal field tampering: modifying `createdAt` during an update.
10. Resource exhaustion: sending `notes` > 10,000 chars or `strokes.notes` > 400 items.
11. Invalid meal source enum: setting `meals.am.source: "Other"` instead of `null | 'Home' | 'Takeout' | 'Out'`.
12. Gratitude array length or type tampering: sending 6 items or numeric items in `gratitude`.
