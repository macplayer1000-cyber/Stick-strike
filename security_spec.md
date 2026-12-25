# Security Specification: Stick Strike Ranked & Seasons

## 1. Data Invariants
1. **Owner-Only Season Creation**: Only an authenticated user with verified email `macplayer1000@gmail.com` (`request.auth.token.email_verified == true && request.auth.token.email == 'macplayer1000@gmail.com'`) can create or update documents in `/seasons/{seasonId}`.
2. **Strict Schema & No Ghost Fields**: Every write across `/seasons`, `/rankedProfiles`, and `/matches` validates exact allowed keys (`hasAll` + `hasOnly`), field types, string lengths, and integer bounds.
3. **Referential Integrity**: `/rankedProfiles/{profileId}` and `/matches/{matchId}` cannot be created for a non-existent `seasonId` (`exists(/databases/$(database)/documents/seasons/$(incoming().seasonId))`).
4. **Anti-Rating-Spoofing**: Players can only create or update their own `/rankedProfiles/{seasonId}_{uid}` document, bounded to `<= 1` match delta and `±60` MMR delta per update.
5. **PII Isolation**: Public `/rankedProfiles` documents store only competitive handles and stats (`displayName`, `mmr`, `tier`, `wins`, `losses`) — never user emails or private credentials.
6. **Temporal Integrity**: `createdAt` and `updatedAt` must equal `request.time`.

## 2. Dirty Dozen Adversarial Payloads (Expected: PERMISSION_DENIED)
1. **Non-Admin Season Creation**: Signed-in standard user attempts `create` on `/seasons/season_1` with valid schema -> Rejected (`isAdmin()` fails).
2. **Unverified Admin Email Spoof**: User with `email == 'macplayer1000@gmail.com'` and `email_verified == false` attempts `create` on `/seasons/season_1` -> Rejected (`email_verified == true` required).
3. **Ghost Field Shadow Write on Season**: Admin sends extra `isSuperSecret: true` field on `/seasons/season_1` -> Rejected (`hasOnly` rejects).
4. **Season ID Poisoning**: Admin uses a 200-char or invalid symbol `seasonId` (`../bad`) -> Rejected (`isValidId` fails).
5. **Client-Spoofed Timestamp on Season**: Admin sets `createdAt` to a backdated timestamp instead of `request.time` -> Rejected.
6. **Orphan Ranked Profile**: Player tries to create `/rankedProfiles/fakeSeason_uid` for a nonexistent `seasonId` -> Rejected (`exists` check fails).
7. **Other Player Profile Hijack**: Player A attempts to create or update Player B's `/rankedProfiles/s1_playerB` -> Rejected (`uid == request.auth.uid` fails).
8. **MMR Boost Injection**: Player updates own `/rankedProfiles/s1_playerA` jumping MMR from `1000` to `5000` in one write -> Rejected (`<= existing.mmr + 60` fails).
9. **Season Mutation via Profile Update**: Player tries to switch `seasonId` inside an update on `/rankedProfiles` -> Rejected (`affectedKeys().hasOnly(...)` + equality invariant fails).
10. **Blanket Unauthenticated List Query**: Unauthenticated client attempts `list` on `/seasons` or `/rankedProfiles` -> Rejected (`isSignedIn()` fails).
11. **Match History Cross-User Read**: Player A tries to read Player B's `/matches/{matchId}` -> Rejected (`resource.data.ownerUid == request.auth.uid` fails).
12. **Fake Negative Losses / Poisoned String**: Player sends `losses: -5` or 500-char `displayName` in `/rankedProfiles` -> Rejected (`losses >= 0` & `size() <= 32` fail).
