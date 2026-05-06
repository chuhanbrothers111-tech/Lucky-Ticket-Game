# Lucky Draw App

A reward-based game where users watch ads to earn points, convert points to tickets, and use tickets for a lucky draw. Includes a wallet/withdrawal system and admin panel.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run API server
- `pnpm --filter @workspace/api-spec run codegen` — regenerate hooks from OpenAPI spec (run after any openapi.yaml change)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- Required env vars: `SESSION_SECRET`, `ADMIN_PASSWORD` (default: `admin123`), `PORT`

## Stack

- **Monorepo**: pnpm workspaces
- **Node.js**: 24 · **TypeScript**: 5.9
- **Frontend**: React + Vite (artifacts/lucky-draw)
- **API**: Express 5 (artifacts/api-server)
- **Database**: SQLite via better-sqlite3 (`database.db` at workspace root)
- **API codegen**: Orval from `lib/api-spec/openapi.yaml`
- **Build**: esbuild (bundles api-server to dist/)

## Where things live

- `artifacts/api-server/src/lib/sqlite.ts` — all DB schema, migrations, and business logic functions
- `artifacts/api-server/src/routes/users.ts` — user-facing routes
- `artifacts/api-server/src/routes/admin.ts` — admin routes (require `x-admin-password` header)
- `lib/api-spec/openapi.yaml` — source of truth for API contract
- `lib/api-client-react/src/generated/api.ts` — generated hooks (do not edit)
- `artifacts/lucky-draw/src/pages/home.tsx` — main user game page
- `artifacts/lucky-draw/src/pages/admin.tsx` — admin panel

## Architecture decisions

- SQLite with better-sqlite3 (not PostgreSQL): chosen for simplicity; all schema changes use try/catch `ALTER TABLE` migrations so the server is safe to restart on existing data
- Contract-first API: OpenAPI spec → Orval codegen → typed React Query hooks; always update openapi.yaml and re-run codegen before touching frontend
- Admin auth via `x-admin-password` header only (no sessions on server side); stored in sessionStorage on client
- Coins deducted from wallet on withdrawal submission; refunded if admin rejects (avoids double-spending without a pending-lock system)
- Daily ad limit enforced server-side with `ads_watched_today` + `last_ad_reset_date` columns; resets automatically on first request of a new UTC day

## Product

- **Login**: username-based, auto-creates account; referral code gives both users +50 points
- **Ads**: watch up to 20 ads/day (+20 points each); every 100 points = 1 ticket
- **Lucky Draw**: spend 1 ticket for a 1-in-3 chance to win; winning adds 10 coins to wallet
- **Wallet & Withdrawal**: coins earned from wins; withdraw via JazzCash or EasyPaisa (min 10 coins); deducted on submit, refunded if rejected
- **Admin Panel**: Users tab, Draw History tab, Withdrawals tab (approve/reject); reset any user's stats

## User preferences

- Keep code beginner-friendly and well-commented
- Never break existing features when adding new ones
- Mobile-friendly dark neon pink/gold design throughout

## Gotchas

- Always run codegen after editing `openapi.yaml`
- better-sqlite3 is externalized in esbuild config — don't bundle it
- `database.db` is at workspace root, not inside any artifact
- Auth: localStorage key `lucky_draw_username`; admin: sessionStorage key `lucky_draw_admin`
