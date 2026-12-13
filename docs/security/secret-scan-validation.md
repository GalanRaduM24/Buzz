# Secret scan validation

`scripts/scan-secrets.mjs` runs Gitleaks 8.30.1 across **all reachable Git history** (`--log-opts=--all`), with fully redacted scanner output in a temporary directory removed after the check. Scanner execution failures fail the command.

The sole token exception remains the exact historical Rollbar browser-token blob, path and line described in `secret-scan-exceptions.md`. No general token, directory or rule exclusion is added.

Gitleaks' generic API-key rule also flags SHA-256 values beside filenames such as `src/lib/api.ts` in historical source hash inventories. These are independently verified, not assumed harmless: only a complete JSON path-to-64-hex digest line in one of four explicit historical manifests qualifies, and its value must equal recomputed SHA-256 bytes of an actual reachable Git version of that named file. Any mismatch remains blocking. The command separately reports verified digests, the exact public-token exception and unresolved findings. It never prints token values.

This scanner checks committed history. Before committing release files, run a separate `gitleaks dir` scan over a staged-tree export so new, uncommitted changes are checked too. Do not copy `.env`, databases, local media or developer directories into that export.
