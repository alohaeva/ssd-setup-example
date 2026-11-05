---
name: spec-design
description: Writes the design for a spec whose requirements are approved. Use only when the user runs /spec-design.
argument-hint: <spec id>
disable-model-invocation: true
---

# /spec-design

Spec: `specs/$ARGUMENTS-*/`

1. **Check on entry.** `status` in `requirements.md` must be `requirements`, and every open question line must contain `Answer:`. If not, say what is missing and stop without changing anything.
2. **Set the status** to `design`.
3. **Explore the code** the requirements touch.
4. **Fill `design.md`** from `specs/_templates/design.md`:
   - Contract changes: the exact yaml block plus `Breaking: yes` or `Breaking: no`, or `None.` Do not edit `contracts/openapi.yaml` itself.
   - Failure modes: what fails, what the system does, and what covers it.
   - Alternatives considered: at least one rejected alternative, with the reason.
   - Requirement map: every active requirement appears.
   - A new runtime dependency needs its own line here.
5. **Stop.** Give a short summary that names the riskiest decision. Tell the user to review `design.md`. The next command is `/spec-tasks $ARGUMENTS`. Do not start it yourself.
