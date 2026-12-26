# Security Specification — Zì Nè Firestore Rules

## 1. Data Invariants
1. Every document across `/users/{userId}`, `/users/{userId}/private/{privateId}`, and `/users/{userId}/scores/{scoreId}` belongs strictly to `userId` (`ownerId == request.auth.uid == userId`), signed in via Google with `email_verified == true`.
2. PII (`email`, `googleLinked`) is isolated in `/users/{userId}/private/{privateId}` and excluded from `/users/{userId}`.
3. User account documents (`/users/{userId}`, `/users/{userId}/private/{privateId}`) are never deleted (`allow delete: if false;`), ensuring persistent account preservation.
4. `ownerId` and `createdAt` are immutable; `createdAt == request.time` on create and `updatedAt == request.time` on update.
5. `GameScoreEntry` records under `/users/{userId}/scores/{scoreId}` are immutable once written (`allow update: if false;`).
6. Every path variable (`userId`, `privateId`, `scoreId`, `configId`, `gameId`, `reviewId`) passes `isValidId()` (`1..128` chars, `^[a-zA-Z0-9_\-]+$`).
7. Exclusive `@dsphu` ownership (`isDsphuOwner()`) requires `request.auth.token.email_verified == true && request.auth.token.email == 'truongdinhphu2708@gmail.com'`. Web Admin privileges (`isAdmin()`) require verified admin email (`truongdinhphu2708@gmail.com` or `dsphustudio27@gmail.com`). Spoofing `displayName` or `author` to `@dsphu` without `isDsphuOwner()` is rejected.
8. `/siteConfig/{configId}` and `/catalogGames/{gameId}` are publicly readable, and writable/deletable exclusively by `isAdmin()`, with `isSafeUrl()` (`https://`, `http://`, or `/`) preventing `javascript:` / `data:` URL injection.
9. `/catalogReviews/{reviewId}` is publicly readable; verified signed-in users can create/update/delete their own reviews (`ownerId == request.auth.uid`), while `isAdmin()` can edit or delete any review for moderation.
10. `/leaderboard/{userId}` stores strictly non-PII ranking fields, editable by the verified owner or `isAdmin()`, and deletable only by `isAdmin()`.
11. Changing `displayName` on `/users/{userId}` enforces a 7-day cooldown (`604800000` ms) via server-validated `nameChangedAt == request.time`.
12. `/leaderboard/{userId}` RBAC fields (`role`, `accountStatus`) can only be set or modified by `isAdmin()`, blocking regular users from self-promoting or unlocking themselves.
13. `/adminLogs/{logId}` is strictly Admin-only for `get`, `list`, `create`, and `delete`, and immutable (`allow update: if false;`), enforcing `createdAt == request.time`.
14. User `onboarding` preferences under `/users/{userId}` are strictly owner-writable (`isValidOnboardingPreferences()`), bounded to max 8 strings per selection list and constrained `userGroup` / `preferredTheme` enums.
15. Extended CMS media fields (`heroBannerUrl`, `trailerPosterSrc`, `bannerFit`, `bannerPosition`, `bannerOverlayOpacity`, `bannerAccentColor`, `adBanner*`, `donate*`) enforce `isOptionalSafeMediaUrl()` / `isOptionalSafeUrl()`, bounded numeric ranges (`0..90`), and strict `#RRGGBB` hex validation.
16. `/gameStats/{gameId}` tracks real per-game `views`, `likes`, and `plays` publicly readable for live ranking, while non-admin creates/updates are strictly constrained to single-step increments/decrements (`views` +0..+1, `plays` +0..+1, `likes` -1..+1 clamped `>= 0`) with server `updatedAt == request.time`.
17. `/mediaLibrary/{mediaId}` stores Admin-uploaded compressed images (`isAdmin()` only for create/delete, immutable updates `allow update: if false;`), strictly enforcing `data:image/(jpeg|jpg|png|webp);base64,...` `<= 280000` chars (`sizeBytes <= 260000`), referenced safely via `media://{mediaId}` on visual media fields only (not navigation `officialUrl` or `adBannerTargetUrl`).

## 2. Adversarial Payloads Blocked (`PERMISSION_DENIED`)
1. Unauthenticated read/write to `/users/u1`
2. Cross-user read to `/users/u1/scores/score-1`
3. Cross-user PII read to `/users/u1/private/account`
4. Unverified email write (`email_verified: false`) even when matching admin email
5. Spoofed `ownerId` mismatch
6. Shadow field injection (`isAdmin: true`)
7. Client-forged `createdAt` timestamp
8. Mutation of immutable `ownerId` or `createdAt`
9. Non-admin attempt to write `/siteConfig/portal` or `/catalogGames/vac-ro-hung-sao`
10. Unsafe URL scheme (`javascript:alert(1)`) injected into `coverSrc`, `officialUrl`, `heroBannerUrl`, `adBannerImageUrl`, `adBannerTargetUrl`, or `trailerPosterSrc`
11. Non-admin attempt to claim `@dsphu` handle or delete another user's review/leaderboard entry
12. Invalid/poisoned document ID (`bad$id`) or unauthorized user account deletion
13. Non-admin attempt to self-assign `role: 'admin'` or `accountStatus: 'active'` on `/leaderboard/{userId}`
14. Non-admin attempt to read or write `/adminLogs/{logId}`
15. Forged `onboarding` map with unknown keys or oversized selection arrays on `/users/{userId}`
16. Non-admin attempt to inflate `/gameStats/{gameId}` counters by `+100` in one write or decrement `likes` below `0`
17. Non-admin attempt to upload or delete assets in `/mediaLibrary/{mediaId}`, or Admin attempt to inject non-image MIME (`data:text/html;...`) or oversized payload (`> 280000` chars)
18. Injecting `media://` internal asset reference into clickable navigation URL `adBannerTargetUrl` or `officialUrl`
