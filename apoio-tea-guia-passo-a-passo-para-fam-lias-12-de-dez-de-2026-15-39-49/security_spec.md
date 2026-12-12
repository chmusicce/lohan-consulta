# Security Specification (Phase 0)

## Data Invariants
1. User PII (`email`, `uid`) in `/users/{userId}` is readable/writable only by `request.auth.uid == userId` with verified email. Listing `/users` is denied.
2. Each child account (`/childAccounts/{childId}`) is strictly isolated: only users listed in `/childAccounts/{childId}/members/{request.auth.uid}` can read or modify it.
3. Each child account has a hard maximum of **5 devices** (`maxDevices == 5`, `0 <= deviceCount <= 5`), enforced atomically via `get()`/`getAfter()` in `devices/{deviceId}` and `childAccounts/{childId}`.
4. Listing `/childAccounts` and `/invites` globally is denied; users list only `/users/{uid}/memberships` and look up invites by exact secret code via `get`.
5. No user can escalate privileges (`role: 'owner'`), inject ghost fields, spoof `ownerId`/`authorUid`, or forge client timestamps (`createdAt`/`updatedAt` must equal `request.time`).

## Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Cross-Family Read**: User B attempts `get` on `/childAccounts/lohan_1` where User B is not in `members`.
2. **Global Child List Scrape**: User B attempts `list` on `/childAccounts`.
3. **6th Device Bypass**: Member attempts `create` on `/childAccounts/lohan_1/devices/dev_6` when `deviceCount == 5`.
4. **Unpaired Device Count Desync**: Member creates `devices/dev_3` without atomically incrementing `childAccounts/lohan_1.deviceCount`.
5. **Fake MaxDevices Increase**: Owner attempts `update` setting `maxDevices: 10` on `/childAccounts/lohan_1`.
6. **Self-Promotion to Owner**: Family member attempts `create` on `members/{uid}` with `role: 'owner'` when not `ownerId`.
7. **Unauthorized Invite Join**: User attempts `create` on `members/{uid}` with a fake or inactive `inviteCode`.
8. **Invite Enumeration**: User attempts `list` on `/invites` to discover active family codes.
9. **Ghost Field Injection**: Member includes `{ isAdmin: true }` during `create` or `update` on `/childAccounts/{id}`.
10. **PII Leak Attempt**: User B attempts `get` on `/users/userA`.
11. **Timestamp Forgery**: User creates entry with backdated `createdAt` not matching `request.time`.
12. **ID Poisoning**: Attacker passes invalid 500-char or special-char document ID `{childId}` or `{deviceId}`.
13. **Non-Owner Optimism Message Tampering**: Any user other than verified `fgeraldooliveira@gmail.com` attempts `create` or `update` on `/appConfig/public`.
14. **Unverified Owner Email Spoof**: Token claiming owner email with `email_verified: false` attempts write on `/appConfig/public`.
15. **AppConfig List Enumeration**: Any user attempts `list` on `/appConfig` or `get` on `/appConfig/other`.
