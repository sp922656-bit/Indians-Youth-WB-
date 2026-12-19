# Security Specification — আমার পাড়া, আমার কথা

## 1. Data Invariants
1. Every document in `/reports/{reportId}` contains **zero PII** (no phone numbers, no private email addresses, no real identity when `isAnonymous == true`).
2. Reporter contact details (`realName`, `contactInfo`) are strictly isolated inside `/reports/{reportId}/private/contact`, readable only by `authorUid == request.auth.uid` or a verified admin (`email == 'sp922656@gmail.com' && email_verified == true`).
3. Newly submitted citizen reports MUST start with `status == 'pending'`, `supportCount == 0`, `isSample == false`, and `authorUid == request.auth.uid` (unless admin).
4. Public `list` queries on `/reports` MUST only return `status == 'verified'` or `status == 'resolved'` documents (or documents owned by the signed-in caller or any document for verified admin).
5. Citizen upvotes ("আমারও এই সমস্যা") MUST be written atomically via `writeBatch`: creating `/reports/{reportId}/votes/{uid}` and incrementing `/reports/{reportId}.supportCount` by exactly `+1` (enforced via `getAfter()` / `existsAfter()`).
6. Terminal report states (`resolved`, `rejected`) cannot be mutated by regular users; only verified admin may correct or update status.
7. `/promises/{promiseId}` documents are publicly readable and writable only by verified admin.
8. All timestamps (`createdAt`, `updatedAt`) MUST equal `request.time`.

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Self-Verification Attack**: Regular user creates a report with `status: "verified"`.
2. **Inflated Support Attack**: Regular user creates a report with `supportCount: 999`.
3. **Identity Spoofing**: User A creates a report with `authorUid: "userB"`.
4. **Shadow Field Injection**: User creates a report with an extra field `isAdminApproved: true`.
5. **Client Timestamp Forgery**: User submits `createdAt: "2020-01-01T00:00:00Z"` instead of `serverTimestamp()`.
6. **PII Leak Attempt**: User B attempts `get` on `/reports/rep1/private/contact` owned by User A.
7. **Unverified Email Admin Spoof**: Attacker signs in with `email: "sp922656@gmail.com"` and `email_verified: false` to update a promise.
8. **Duplicate/Unbacked Support Increment**: User updates `supportCount` on a report from `5` to `10` or without creating their `/votes/{uid}` doc in the same batch.
9. **Malformed ID Poisoning**: User writes to `/reports/bad!id$with@chars` or >128 char ID.
10. **Javascript URI Media Injection**: User sets `mediaUrl: "javascript:alert(1)"`.
11. **Terminal State Overwrite**: Regular user attempts to update a `resolved` or `rejected` report.
12. **Blanket Unverified List Scraping**: Unauthenticated client lists `/reports` without restricting `status` in `['verified', 'resolved']`.
