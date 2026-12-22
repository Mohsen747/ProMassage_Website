# Rules for AI agents working in this repo (Codex reads this file automatically)

Read AI_POLICY.md in the repo root: it says what you may decide yourselves and what must stop for a human.

## Database and migrations (hard rules)
- Never run `prisma db pull`, `prisma db push`, `prisma migrate dev`, `prisma migrate reset`, or `migrate deploy`. Never run `npm run db:migrate`, `npm run db:seed`, or `npm run ship`.
- The partial unique index on Appointment is invisible to Prisma. `db pull` erases it and `migrate dev` fails with P3006.
- Schema changes are hand-written SQL migration files, applied only by the human with `migrate deploy`.

## Git
- Never commit, push, merge, reset, checkout, restore, stash, or clean. The human reviews and commits.

## Secrets
- Never read, print, or edit .env files.

## Reviewer role (Codex)
- Read-only. Review `git status`, `git diff`, and untracked files. Do not approve while typecheck, lint, or tests fail. Report only what was actually run.
