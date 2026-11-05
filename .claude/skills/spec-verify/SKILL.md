---
name: spec-verify
description: Delegates an independent check of an implemented spec to the spec-verifier subagent. Use only when the user runs /spec-verify.
argument-hint: <spec id>
disable-model-invocation: true
---

# /spec-verify

Spec: `specs/$ARGUMENTS-*/`

1. **Check on entry.** `status` in `requirements.md` must be `implementing`. If not, say so and stop without changing anything.
2. **Delegate** to the `spec-verifier` subagent, passing only the id `$ARGUMENTS`. Add no context of your own.
3. **Show its report unchanged.**
4. **On `VERDICT: PASS`:** set the status to `done`, run `npm run spec:check -- $ARGUMENTS`, and commit as `spec($ARGUMENTS): verified`.
5. **On `VERDICT: FAIL`:** change nothing. Propose new tasks that would fix the findings, as text for the user to approve.
6. **Stop.** After PASS, tell the user to review the report and open a merge request. After FAIL, tell the user to review the proposed tasks; once they are added to `tasks.md`, the next command is `/spec-implement $ARGUMENTS`.
