## Autonomy policy (Claude Code <-> Codex loop)

Decide between yourselves, without asking the human:
- Code structure, naming, refactors inside the agreed plan
- Test design, fixing typecheck/lint/build/test failures
- UI wording that follows existing i18n patterns
- Choosing between equivalent implementations

STOP and write a DECISION_NEEDED block (do not proceed) for:
- Any database migration, any prisma command, `npm run db:*`, `npm run ship`, or any command touching a database (see AGENTS.md)
- Any git push, merge, tag, or deploy
- Anything involving secrets, env vars, auth, roles, permissions
- Deleting data, columns, files, or routes
- Business rules: pricing, payments, cancellation policy, booking limits, age policy, certificates
- A disagreement that survives 3 rounds
- Anything neither agent can verify by running code

DECISION_NEEDED format (max 6 lines): the question; options A/B; each option's
consequence; your recommendation; what is blocked until answered.

Rules: no commits or pushes without human review. A reviewer's "looks good" is not
evidence; attach the output of typecheck, lint, build and tests. Report only what
was actually run.
