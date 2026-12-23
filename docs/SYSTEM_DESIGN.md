# System Design — PitchXI Fantasy Cricket

This document details the production system architecture for **contest participation**, **Razorpay payment processing**, **fantasy groups**, **ImageKit player media**, and **country flag metadata**.

---

## 1. High-Level Architecture & Trust Boundaries

```mermaid
flowchart TB
  APP[Flutter Mobile App] -->|HTTPS + JWT| API[Express REST API]
  ADMIN[React Admin Web] -->|HTTPS + JWT ADMIN| API
  APP -->|Native Checkout| RZP[Razorpay Checkout SDK]
  ADMIN -->|Signed Upload Auth| IK[ImageKit CDN /dream11/players/Image]
  RZP -->|Webhook HMAC-SHA256| API
  API --> DB[(PostgreSQL via Prisma)]
  API -->|Orders API Basic Auth| RZP
  API -->|Upload Auth Sign| IK
```

**Core security rule:** Private secrets (`IMAGEKIT_PRIVATE_KEY`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, JWT signing keys) live **only** on the Express backend environment—never in Flutter Dart code or React client bundles.

---

## 2. Contest / Entry Placement Lifecycle ("Contest kaise lagta hai")

1. **Match & Squad Discovery**
   - Client fetches upcoming matches (`GET /api/v1/matches?status=UPCOMING`) and match squads (`GET /api/v1/matches/:matchId/players`) including `imageUrl` and country codes.
2. **Draft & Client Guardrails**
   - User picks 11 players (`WK 1–4`, `BAT 3–6`, `AR 1–4`, `BOWL 3–6`, max `7` from one team, total credits `<= 100.0`), plus distinct Captain (`2.0×`) and Vice-Captain (`1.5×`).
3. **Authoritative Server Validation & Persistence**
   - `POST /api/v1/matches/:matchId/teams` runs inside a PostgreSQL transaction:
     - Verifies `match.status === 'UPCOMING'`.
     - Re-loads player rows from DB and validates credits in integer tenths (`<= 1000`), role bounds, team cap, and `C != VC`.
4. **Atomic Contest Join (`POST /api/v1/contests/:contestId/join`)**
   - Acquires row lock on `Contest` (`SELECT id FROM "Contest" WHERE id = $1 FOR UPDATE`) so concurrent requests cannot exceed `maxParticipants`.
   - Verifies contest is `OPEN`, match is `UPCOMING`, team belongs to the user & same match, and entry isn't a duplicate.
   - If contest belongs to a private `FantasyGroup` (`contest.groupId != null`), verifies the user is a `FantasyGroupMember`.
   - Atomically debits `user.virtualPoints` (wallet balance), records an immutable `WalletLedger` entry (`DEBIT_CONTEST_ENTRY`), and inserts `ContestParticipant`.
5. **Scoring & Deterministic Leaderboard**
   - Admin updates player stats or feed adapter records `PlayerPerformance` with a unique `sourceEventId`.
   - `POST /api/v1/admin/matches/:id/recalculate` upserts idempotent `PointLedger` rows and updates `ContestParticipant.points` & `rank` ordered by: `points DESC → joinedAt ASC → id ASC`.

---

## 3. Razorpay Payment Flow ("Payment flow kaise kaam karta hai")

> Never trust client-reported payment success or top-up amounts. All wallet credits require cryptographic verification on the server.

```mermaid
sequenceDiagram
  participant App as Flutter App
  participant API as Express Backend
  participant RZP as Razorpay API
  participant DB as PostgreSQL

  App->>API: POST /api/v1/payments/razorpay/order { amountInr }
  API->>RZP: POST /v1/orders (Basic Auth key_id:key_secret)
  RZP-->>API: { id: order_xxx, amount: paise }
  API->>DB: Insert PaymentTransaction (status = CREATED)
  API-->>App: { orderId, amountPaise, currency, keyId }

  App->>RZP: Open Razorpay Checkout SDK
  RZP-->>App: { razorpay_order_id, razorpay_payment_id, razorpay_signature }

  App->>API: POST /api/v1/payments/razorpay/verify
  API->>API: Verify HMAC-SHA256(order_id|payment_id, key_secret)
  API->>DB: TX: Lock PaymentTransaction -> Mark PAID -> Credit User -> Append WalletLedger
  API-->>App: { status: PAID, newBalance }

  RZP-->>API: POST /api/v1/payments/razorpay/webhook (payment.captured)
  API->>API: Verify x-razorpay-signature (raw body) -> Idempotent credit if not already PAID
```

### Idempotency & Reconciliation Guarantees
- `PaymentTransaction.razorpayOrderId` and `razorpayPaymentId` are unique.
- Both `/verify`, `/reconcile/:orderId`, and `/webhook` check `status !== 'PAID'` inside a transaction with row lock (`FOR UPDATE`) before crediting the user so a payment can **never** double-credit even if the user taps retry or a webhook arrives simultaneously.
- **Test Mode without Webhooks**: When Razorpay Test Mode blocks webhook creation pending KYC docs, `POST /api/v1/payments/razorpay/verify` settles immediately after Checkout, and `POST /api/v1/payments/razorpay/reconcile/:orderId` queries `GET /v1/orders/:id/payments` server-to-server to recover any pending `CREATED` order.
- Every balance mutation writes a `WalletLedger` row (`deltaAmount`, `balanceAfter`, `type`, `referenceId`).

---

## 4. Fantasy Groups & Private Contests ("Groups kaise bante hain")

Users can form private groups with friends/colleagues to run invite-only contests:

1. **Group Creation (`POST /api/v1/groups`)**:
   - Creator provides group `name`, optional `description`, and `maxMembers` (`2–200`).
   - Backend generates a unique uppercase invite code (e.g., `PX7K9M2A`), creates `FantasyGroup`, and adds creator as `OWNER` in `FantasyGroupMember` transactionally.
2. **Joining via Invite Code (`POST /api/v1/groups/join`)**:
   - Member enters the invite code.
   - Backend verifies group exists, checks `memberCount < maxMembers` inside a transaction (`FOR UPDATE`), prevents duplicate join, and creates `FantasyGroupMember(role: MEMBER)`.
3. **Group-Scoped Private Contests (`POST /api/v1/groups/:groupId/contests`)**:
   - Any group member can spin up a private contest tied to `(groupId, matchId)` with configurable entry points and capacity.
   - Only members of that `FantasyGroup` can view and join that group's private contests (`contest.groupId`).
   - Group view displays members, private contests for upcoming/live matches, and group-scoped rankings.

---

## 5. Player Media Pipeline (ImageKit: `/dream11/players/Image`)

1. **Zero Secret Exposure**: `IMAGEKIT_PRIVATE_KEY` stays strictly in `backend/.env`.
2. **Signed Upload Flow**:
   - Admin clicks **Upload Photo** on a player in the Admin Dashboard.
   - Admin requests `GET /api/v1/admin/media/imagekit-auth` (protected by `ADMIN` JWT role check).
   - Backend computes `{ token: uuid, expire, signature: HMAC-SHA1(token + expire, IMAGEKIT_PRIVATE_KEY), publicKey, urlEndpoint, folder: '/dream11/players/Image' }`.
   - Admin Dashboard uploads the image file directly to `https://upload.imagekit.io/api/v1/files/upload` using `file`, `fileName`, `folder: '/dream11/players/Image'`, `publicKey`, `token`, `expire`, and `signature`.
   - On success, Admin calls `PATCH /api/v1/admin/players/:id` with `{ imageUrl }` returned by ImageKit CDN.
3. **App Rendering**: Both Admin and Flutter render `player.imageUrl` cleanly with optimized dimensions and initials fallback when no image has been uploaded yet.
