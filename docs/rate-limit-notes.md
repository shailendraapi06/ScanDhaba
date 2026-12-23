# ScanDhaba — Rate Limiting Notes (M10a)

Reference for public API rate limiting implemented in `supabase/migrations/009_rate_limits.sql`, `src/lib/rateLimitConfig.ts`, and `src/lib/rateLimit.ts`.

## 1. Configured Limits

All numbers live in a single file: `src/lib/rateLimitConfig.ts`.

| Endpoint | Bucket Key | Limit | Window | Store |
| --- | --- | --- | --- | --- |
| `POST /api/public/orders` | token hash | `10` | `600 s` (10 min) | DB (`check_rate_limit`) |
| `POST /api/public/orders` | IP hash | `30` | `600 s` (10 min) | DB (`check_rate_limit`) |
| `POST /api/public/payments/upi-claim` | token hash | `10` | `600 s` (10 min) | DB (`check_rate_limit`) |
| `POST /api/public/payments/upi-claim` | IP hash | `30` | `600 s` (10 min) | DB (`check_rate_limit`) |
| `GET /api/public/menu` | token hash | `60` | `60 s` (1 min) | In-memory (per instance) |
| `GET /api/public/menu` | IP hash | `300` | `60 s` (1 min) | In-memory (per instance) |
| `GET /api/public/session` | token hash | `60` | `60 s` (1 min) | In-memory (per instance) |
| `GET /api/public/session` | IP hash | `600` | `60 s` (1 min) | In-memory (per instance) |

## 2. Reasoning & Privacy

- **Shared restaurant Wi-Fi:** IP limits are intentionally generous (`30` writes / 10 min, `300–600` reads / min) so dozens of tables dining behind one router IP do not block each other.
- **Polling headroom:** Screen 3 polls `GET /api/public/session` every `5s` (`12` hits/min per open phone). A token limit of `60/min` comfortably supports 4–5 guests at the same table watching the live bill together.
- **Hashed keys only:** `hashKeyPart()` hashes `RATE_LIMIT_SALT + ":" + value` with SHA-256 and truncates to 32 hex chars. Raw QR tokens and raw IP addresses are **never** stored or logged.
- **IP extraction:** `getClientIp()` checks `x-vercel-forwarded-for`, then `x-real-ip`, then the first entry of `x-forwarded-for`, falling back to `"unknown"`.
- **Malformed tokens:** Input validation (Zod) runs first. When the token is malformed, only the IP bucket is checked so attackers cannot spray random tokens into the DB bucket table.

## 3. Fail-Open Decision

Write-endpoint checks (`limitDb`) **fail open**: if Supabase is temporarily unreachable or `RATE_LIMIT_SALT` is misconfigured, the server logs a short warning (no secrets/tokens) and **allows** the request. Losing restaurant orders during a busy dinner rush is worse than momentarily relaxing spam limits.

Read-endpoint checks (`limitMemory`) use a capped (`5,000` keys) fixed-window `Map` in server memory. On serverless platforms (Vercel), each warm instance maintains its own map, so read limiting is best-effort per instance.

## 4. Client Handling of HTTP `429`

Response format:
```json
{ "error": "RATE_LIMITED", "retry_after_seconds": 42 }
```
Headers: `Retry-After: <seconds>`, `Cache-Control: no-store`.

- **Place Order (`ReviewScreen`):** Shows *"You are placing orders too quickly. Please wait a minute and try again."* Keeps the customer's cart intact.
- **I have paid (`PaymentSection`):** Shows *"Please wait a moment and try again."*
- **Menu & Status polling (`useMenu` / `useSession`):** Keeps displaying the last loaded data without a scary error message; status polling backs off to `max(retry_after_seconds, 15)` seconds.

## 5. How to Change Limits

1. Edit the numbers in `src/lib/rateLimitConfig.ts` (no SQL migration needed).
2. Redeploy to Vercel.
3. For edge-level protection against DDoS or credential/bot floods, also add rate-limit rules in the **Vercel Firewall** (see `docs/deployment.md`).
