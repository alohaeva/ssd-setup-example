---
name: spec-new
description: Starts a new spec by writing its requirements from a feature description. Use only when the user runs /spec-new.
argument-hint: <feature description>
disable-model-invocation: true
---

# /spec-new

Feature description: $ARGUMENTS

1. **Check on entry.** If the description is empty, ask for one and stop. List `specs/`: the new spec must not duplicate an existing folder, and every existing status stays untouched.
2. **Pick the name.** The id is the highest four-digit id in `specs/` plus one, starting at `0001`. Choose a short kebab-case slug. Create `specs/<id>-<slug>/`.
3. **Fill `requirements.md`** from `specs/_templates/requirements.md`, with the real `id` and `title` and `status: requirements`.
   - Requirements are EARS lines (`- **R1** WHEN …, THE SYSTEM SHALL ….`), each provable by one automated test.
   - Cover invalid input, duplicates, concurrency and failures, not just the happy path.
   - State what is out of scope.
   - List open questions instead of inventing answers.
   - Read code only to make requirements concrete.
4. **Create nothing else.** No design, no tasks, no code.
5. **Stop.** Tell the user to review the requirements and write `Answer:` on each open question line. The next command is `/spec-design <id>`. Do not start it yourself.
