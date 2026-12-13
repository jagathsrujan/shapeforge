# Browser Workflow, Safeguards & Mandatory User Notices

Every agent using `cad-agent-bridge` **must** surface the notices below to the user before running any Onshape browser workflow.

---

## 1. Mandatory User Notices (Read Before Using Onshape)

1. **Onshape Terms of Use — Section 4 (Automation Restriction):**
   - While normal interactive work in the Onshape browser does not deduct from your annual REST API quota, Section 4 of Onshape's [Terms of Use](https://www.onshape.com/en/legal/terms-of-use) restricts accessing the service through unauthorized automated means.
   - Because of this, **`cad-agent-bridge` defaults to `assisted_manual` mode**, where the local CLI and Engineer agent generate `CAD-Project/model.fs`, and **you** paste/commit it in Feature Studio and pass back the telemetry line.
   - Mode B (`supervised_browser_operator`) is provided for **explicitly user-supervised interactive assistance or environments with explicit Onshape authorization**—never unattended scraping or large-scale unsupervised browser bots.
2. **Onshape Free Plan Terms:**
   - Onshape's Free subscription is restricted to **non-commercial use** and stores documents **publicly**. Do not upload proprietary or commercial designs to a Free account.
3. **Authentication, Privacy & Anti-Bot Rules:**
   - Always sign in to your Onshape account **yourself** in the visible browser pane.
   - Never paste passwords into chat prompts or config files.
   - Agents must **never** bypass login checks, 2FA prompts, or CAPTCHAs/human verification gates. If any gate appears, the Operator pauses immediately for the user.
4. **API Counter Expectation:**
   - Executing native FeatureScript inside Feature Studio / Part Studio does **not** invoke the metered Onshape REST API or Onshape Labs MCP. However, an unchanged API counter in an individual test does not constitute legal permission for unauthorized automation at scale.

---

## 2. How the Browser Workflow Works

### Mode A: `assisted_manual` (Default, 100% ToS-Clean)
1. Engineer runs `node src/cli.mjs init` / `patch` / `sweep` / `handoff --mode assisted_manual`.
2. Open your Onshape document → **Feature Studio** tab.
3. Copy `CAD-Project/model.fs` (or copy directly from the offline preview web app via `npm run preview`) and paste into Feature Studio.
4. Click **Commit**.
5. Open **Part Studio** (or monitor Part Studio directly from Feature Studio's monitor dropdown), insert the custom feature once, and check the Feature Tree badge (`PASS` / `FAIL` via `setFeatureComputedParameter()`).
6. Open **FeatureScript Notices** (`{}` icon), copy the `CADREPORT|v1|...` or `PLATE|...|END` line, and run:
   ```bash
   node src/cli.mjs record-result ./CAD-Project --rev 1 --report "<paste-line>"
   ```
7. The CLI writes full `measurements.json` and `validation.json` audit files and prints `PASS` (1 token) or `FAIL <first reason>`.

### Mode B: `supervised_browser_operator` (Two-Agent Interactive Workflow)
1. User signs in to Onshape in their harness's visible browser pane and supervises the session.
2. Engineer writes `CAD-Project/design.json`, `CAD-Project/model.fs`, and emits `CAD-Project/execution.json` via `handoff --mode supervised_browser_operator`.
3. Operator acquires `.operator.lock` (`cad-agent lock ./CAD-Project`) and starts at **low reasoning** (escalating to **medium** only if Onshape's UI moved or a dialog appeared).
4. Operator checks the **9 mandatory safeguards**, commits `model.fs`, waits for regeneration to complete, reads the `setFeatureComputedParameter()` tree badge + FeatureScript Notices, captures requested view screenshots into `CAD-Project/screenshots/`, runs `cad-agent record-result`, and releases the lock (`cad-agent unlock`).
5. Engineer inspects only the compact result (`PASS` / `FAIL`)—and reads `validation.json`, `errors.log`, or screenshots only if a failure occurred or visual review was requested.

---

## 3. The 9 Enforced Operator Safeguards

| # | Safeguard | How `cad-agent-bridge` Enforces It |
| --- | --- | --- |
| 1 | Verify document, workspace & Feature Studio before editing | Recorded in `execution.json.target`; `--target-verified false` rejects result |
| 2 | Associate every execution with a revision ID | `protocol.mjs` rejects stale/mismatched `revision` numbers |
| 3 | Confirm regeneration finished before reading outputs | `--regen-complete false` triggers safeguard violation |
| 4 | Preserve complete compile/regen errors and warnings | Appended verbatim with timestamps & SHA-256 signature to `errors.log` |
| 5 | Operator NEVER edits engineering dimensions | SHA-256 hashes of `design.json` and `model.fs` are verified on `record-result` |
| 6 | Escalate ambiguous states to Engineer | Non-`PASS` status or any safeguard violation sets `escalateToEngineer: true` |
| 7 | Capture screenshots selectively | Only views listed in `execution.json.views` or requested by Engineer |
| 8 | Prevent concurrent browser edits | `.operator.lock` blocks overlapping Operator runs |
| 9 | Stop repeated identical failures | Circuit breaker detects consecutive identical error signatures (`repeatedFailureDetected: true`) |
