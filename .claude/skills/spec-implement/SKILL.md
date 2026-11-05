---
name: spec-implement
description: Implements the first open task of a spec, test first, and commits it. Use only when the user runs /spec-implement.
argument-hint: <spec id>
disable-model-invocation: true
---

# /spec-implement

Spec: `specs/$ARGUMENTS-*/`

1. **Check on entry.** `status` in `requirements.md` must be `tasks` or `implementing`. If not, say so and stop without changing anything. If no task is open, tell the user the next command is `/spec-verify $ARGUMENTS` and stop.
2. **Set the status** to `implementing`.
3. **Take only the first open task** in `tasks.md`. Read `requirements.md` and `design.md` for it.
4. **Write the failing test**, with the tag in its name, for example `[$ARGUMENTS-R2] rejects a duplicate`. Run it and confirm it fails for the expected reason. A task that only changes the contract has no test of its own; `npm run contracts:lint` proves it.
5. **Make the smallest change**, inside the design. If the design turns out wrong, stop and explain rather than improvise.
6. **Verify.** Run `npm run check`. If the IDE's `getDiagnostics` tool is available, also check every changed file with it and fix what it reports.
7. **Tick the task** with `[x]`, then **commit** the code, tests and `tasks.md`, plus this spec's `requirements.md` and `design.md` if they have uncommitted changes, as `feat($ARGUMENTS): T<n> <summary>`.
8. **Stop.** Do not start the next task. Tell the user to review the commit and suggest `/clear` before the next run of `/spec-implement $ARGUMENTS`, or `/spec-verify $ARGUMENTS` if no task is open.
