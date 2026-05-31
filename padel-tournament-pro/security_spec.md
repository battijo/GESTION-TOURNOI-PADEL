# Security Specification for Padel Tournament App

## Data Invariants
1. A tournament must have an `adminId` that matches the creator's UID.
2. The `matches`, `teams`, and `poules` data must be valid JSON strings (or at least within size limits).
3. The `createdAt` timestamp must be set to the server time during creation and remain immutable.
4. `adminId` must remain immutable after creation.
5. Anyone can read a tournament, but only the `admin` (or "Accès Total" link holders via shared secret/logic) can update. Wait, the current logic allows update if `isValidTournament` passes and `adminId` is unchanged. This is a bit loose but fits the "Accès Total" requirement.

## The "Dirty Dozen" Payloads
1. **Empty Name**: `{ "name": "", "adminId": "UID", ... }` (Currently fails due to size >= 1)
2. **Missing AdminId**: `{ "name": "Test", ... }` (Fails required key check)
3. **Spoofed AdminId**: `{ "name": "Test", "adminId": "OTHER_UID", ... }` (Fails adminIdUnchanged)
4. **Invalid Type for isStarted**: `{ "isStarted": "yes", ... }` (Fails type check)
5. **Too Large matches**: `{ "matches": "A".repeat(500001), ... }` (Fails size check)
6. **Self-Elevated Role**: (N/A currently no roles besides adminId)
7. **Modifying adminId**: (Update check)
8. **Modifying createdAt**: (Update check)
9. **Invalid Document ID**: (Math.random usually okay)
10. **Missing isStarted**: (Fails required key check)
11. **JSON Injection**: (Matches strings)
12. **Malicious Path Injections**: (Document ID checks)

## The Test Runner (firestore.rules.test.ts)
I will provide the rules that prevent these.
