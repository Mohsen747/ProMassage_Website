# Shared layer

The sanctioned bridge between peer domain modules (CONTRIBUTING.md §15). Peer
modules never import each other; cross-cutting concerns live here.

Leaf service modules (`modules/marketing`, `modules/crm`) are the §15 exception —
they own one capability, import no other module, and may be imported directly.
Anything that does **not** fit that shape belongs here instead.

| Folder | Purpose |
|--------|---------|
| `auth/` | Single auth system for `/account` (student) and `/admin` (admin). Role-based guards. |
| `db/` | `prismaClient.ts` — the singleton Prisma client. Only repositories import it. |
| `validators/` | Zod primitives reused across modules (id, email, pagination, phone). |
| `actions/` | `actionResult.ts` — `ActionResult<T>` + `runAction` used by every module's server actions. |
| `abuse/` | Spam/abuse guard for public forms: `runPublicAction` (honeypot, time-to-submit, per-IP and per-email limits), `useFormGuard` + `HoneypotField` for the client. See `docs/abuse-protection.md`. |
| `errors/` | `appError.ts` — `AppError`, the base class module errors extend so `runAction` can recognize them without importing any module. |

Existing shared infrastructure that predates this layer and remains shared:
`src/i18n`, `src/components/{layout,ui,brand}`, `src/config`, `src/lib`.
