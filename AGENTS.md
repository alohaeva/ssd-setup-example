# AGENTS.md

## Commands

- `npm start`: run the service. `npm run dev`: run it with watch.
- `npm test`: app tests. `npm run test:tooling`: tests for scripts and hooks.
- `npm run typecheck`: `tsc`. `npm run lint`: Biome check. `npm run format`: Biome with fixes.
- `npm run spec:check`: traceability check. `npm run contracts:lint`: Spectral on the contract.
- `npm run check`: all of the above checks. It must pass before every commit.

## How we work

- Changes that alter behaviour start as a spec in `specs/NNNN-slug/`.
- The user drives the phases with `/spec-new`, `/spec-design`, `/spec-tasks`, `/spec-implement` and `/spec-verify`. The agent never starts the next phase on its own.
- `status` in the spec's `requirements.md` is the source of truth. A hook blocks `src/` and `test/` edits unless a spec is `implementing`.
- `contracts/openapi.yaml` changes only when the spec's design declares it.
- Test names carry their requirement tag, for example `[0001-R2]`.
- A `done` spec is a record. Supersede it with a new spec; do not edit it.

## Code conventions

- Node runs `.ts` directly: no build step, no framework, no test framework (`node:test`).
- Relative imports keep the `.ts` extension. Use `import type` for types.
- Erasable TypeScript only: no `enum`, no `namespace`, no constructor parameter properties.
- Validate input at the boundary with hand-written functions; no schema library.
- Every error body is `{"error":"<code>","message":"…"}` with `content-type: application/json`.
- Error codes are `snake_case` (`not_found`, `method_not_allowed`, `invalid_request`). No extra fields.
- Malformed or invalid input returns 400, never 422. A 500 returns a generic message and never leaks internals.
- Handlers for external events are idempotent.
- No new runtime dependency without a line in the design.
- Storage: in-memory behind a small module interface; handlers never touch storage directly. Anything persistent, including `node:sqlite`, must be declared in the design.
- Logging: use `src/log.ts`, one JSON object per line on stdout (`level`, `msg`, `time`), filtered by `LOG_LEVEL`. One line per request (method, path, status, duration). Never log bodies or secrets.

## IDE

- The project is developed in WebStorm.
- When the IDE's `getDiagnostics` tool is available, check every file you changed with it before committing, and fix errors it reports.
- Run configurations in `.run/` and anything in `.idea/` are the user's to change, not yours.

## Never

- Read or commit `.env` files or secrets.
- Weaken, skip or delete a test to make a check pass.
- Edit `specs/_templates/` while working on a feature.
