---
name: spec-tasks
description: Breaks an approved design into ordered, reviewable tasks. Use only when the user runs /spec-tasks.
argument-hint: <spec id>
disable-model-invocation: true
---

# /spec-tasks

Spec: `specs/$ARGUMENTS-*/`

1. **Check on entry.** `status` in `requirements.md` must be `design`. If not, say so and stop without changing anything.
2. **Set the status** to `tasks`.
3. **Fill `tasks.md`** from `specs/_templates/tasks.md`, using lines like `- [ ] **T1** (R1, R2) What to do — done when: …`:
   - Tasks are ordered, one commit each, and small enough to review in minutes.
   - If the design declares a contract change, T1 makes it.
   - Every active requirement appears in some task.
4. **Run** `npm run spec:check -- $ARGUMENTS` and fix what it reports, including warnings.
5. **Stop.** Tell the user to review `tasks.md`. The next command is `/spec-implement $ARGUMENTS`. Do not start it yourself.
