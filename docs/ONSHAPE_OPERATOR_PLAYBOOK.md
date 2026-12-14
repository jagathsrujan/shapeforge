# Batched Onshape Operator Playbook (`supervised_browser_operator`)

> **Why this playbook exists:** In our initial Exercise 01 benchmark (`docs/BENCHMARK_FREECAD_MCP_VS_SHAPEFORGE.md`), a general-purpose Flash browser subagent spent **23 separate LLM turns (`307 s`, `207k` fresh+output tokens)** clicking one Onshape button per turn, hunting for the `{✓}` notices icon, and clicking the ViewCube repeatedly. Because Onshape's Feature Studio & Part Studio UI workflow is **deterministic and identical every time**, batching steps into **4–6 compound Playwright actions** cuts browser turns by **~3–4×** and saves minutes per build.

> **Mandatory ToS & Auth Guardrails:** Only use `supervised_browser_operator` in an explicitly user-supervised, signed-in browser session (Onshape Terms of Use Section 4 restricts unauthorized automated access; default to `assisted_manual` otherwise). Never ask for passwords or bypass login/2FA/CAPTCHAs — if Onshape redirects to sign-in, pause immediately and wait for the user.

---

## 0. Strict Engineer → Operator Handoff Rules (Eliminate Redundant Code Tokens)
1. **Stage files ONCE in the head conversation's `browser_sandbox/references/` — never paste `.fs` code inline into `send_message`:**
   - Copy `model.fs` (and for assemblies, `FS_<partId>.fs`, `FS_assembly_mate.fs`, `FS_assembly_verify.fs`) into `<Head Artifact Directory>/browser_sandbox/references/<filename>.fs` and pass **only the file paths** + target document/tab names to Agent 2. *(Important for nested multi-agent runs: Antigravity's browser `read_file` sandbox resolves against the **root/head** conversation's artifact directory, not an intermediate subagent's directory.)*
   - *(In Exercise 01, pasting `31 KB` of `model.fs` inline into `send_message` wasted `12,371` frontier Neon output tokens and `~73 s`.)*
2. **Reuse the same idle `browser` subagent** across Phase 1 → Phase 2 / revisions via `send_message` so the signed-in Onshape tab stays warm (`0 s` auth wait).
3. **Never touch untouched Feature Studios on ECO edits:** When editing exposed feature parameters (Rev 2+), double-click the feature directly in `Part Studio 1`'s Feature Tree — do **not** open `FS_*` tabs.

---

## 1. Macro 1 — Create or Open Document (1 Turn Instead of 3)
When starting on `https://cad.onshape.com/documents` (already signed in):
```javascript
// Check if target doc exists in visible list; otherwise Create -> Document -> fill -> Create
const docName = 'TARGET_DOC_NAME';
const existing = page.getByText(docName, { exact: true }).first();
if (await existing.isVisible().catch(() => false)) {
  await existing.click();
} else {
  await page.getByRole('button', { name: /Create/i }).first().click();
  await page.getByText(/Document/i).first().click();
  const inp = page.locator('input[type="text"]:visible').first();
  await inp.waitFor({ state: 'visible', timeout: 5000 });
  await inp.fill(docName);
  await page.getByRole('button', { name: /^Create$/i }).last().click();
}
await page.getByText('Part Studio 1', { exact: true }).first().waitFor({ state: 'visible', timeout: 25000 });
return { url: await page.url(), title: await page.title() };
```

---

## 2. Macro 2 — Create Feature Studio + Rename + Inject + Commit + Verify (1 Turn per Tab!)
Combines **6 separate turns** (open `+` menu → Create Feature Studio → right-click → Rename → clear/inject Ace editor → Commit → check `.ace_error`) into **1 atomic script**:

```javascript
async function createAndCommitFS(tabName, fsCode) {
  // 1. Open bottom-left "+" Insert new element menu (NEVER click right-side Variable Table!)
  const existingTab = page.getByText(tabName, { exact: true }).first();
  if (await existingTab.isVisible().catch(() => false)) {
    await existingTab.click();
  } else {
    const plusBtn = page.locator('[data-tooltip*="Insert new element"], [title*="Insert new element"], .os-add-tab-button').first();
    if (await plusBtn.isVisible().catch(() => false)) {
      await plusBtn.click();
    } else {
      const psBox = await page.getByText('Part Studio 1', { exact: true }).first().boundingBox();
      await page.mouse.click(52, psBox.y + psBox.height / 2);
    }
    await page.getByText('Create Feature Studio', { exact: true }).first().click();
    await page.locator('.ace_editor').first().waitFor({ state: 'visible', timeout: 15000 });

    // 2. Rename the newly active "Feature Studio N" tab
    const activeTab = page.locator('.os-tab-bar-tab.active, [class*="tab"][class*="active"]').filter({ hasText: /Feature Studio/ }).first();
    const fallbackTab = page.locator('text=/^Feature Studio \\d+$/').last();
    const tabTarget = (await activeTab.count()) ? activeTab : fallbackTab;
    await tabTarget.click({ button: 'right' });
    await page.getByText('Rename', { exact: true }).first().click();
    const renameInput = page.locator('input:visible').last();
    await renameInput.waitFor({ state: 'visible', timeout: 3000 }).catch(() => {});
    if (await renameInput.isVisible().catch(() => false)) {
      await renameInput.fill(tabName);
      await renameInput.press('Enter');
    } else {
      await page.keyboard.press('Meta+a');
      await page.keyboard.insertText(tabName);
      await page.keyboard.press('Enter');
    }
    await page.waitForTimeout(300);
  }

  // 3. Inject verbatim FeatureScript into Ace editor (instant Ace setValue with keyboard.insertText fallback)
  await page.locator('.ace_editor').first().waitFor({ state: 'visible', timeout: 10000 });
  const injectedViaAce = await page.evaluate((code) => {
    const el = document.querySelector('.ace_editor');
    if (el && window.ace && typeof window.ace.edit === 'function') {
      const ed = window.ace.edit(el);
      ed.setValue(code, -1);
      ed.clearSelection();
      return true;
    }
    return false;
  }, fsCode).catch(() => false);

  if (!injectedViaAce) {
    const edBox = await page.locator('.ace_editor').first().boundingBox();
    await page.mouse.click(edBox.x + 120, edBox.y + 80);
    await page.keyboard.press('Meta+a');
    await page.keyboard.press('Backspace');
    const leftover = await page.locator('.ace_content').first().innerText().catch(() => '');
    if (leftover.trim().length > 0) {
      await page.keyboard.press('Control+a');
      await page.keyboard.press('Backspace');
    }
    await page.keyboard.insertText(fsCode);
  }

  // 4. Commit and wait for compilation to settle (no need to open notices unless errors > 0!)
  const commitBtn = page.getByRole('button', { name: /^Commit$/i }).first();
  await commitBtn.click();
  await page.getByText('Saving…').waitFor({ state: 'hidden', timeout: 25000 }).catch(() => {});
  await page.locator('.os-spinner, .spinner').first().waitFor({ state: 'hidden', timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(400);

  const errors = await page.locator('.ace_error').count();
  const warnings = await page.locator('.ace_warning').count();
  return { tabName, errors, warnings };
}
```
> **Multi-part assembly speed tip:** Read 2–3 staged `.fs` files in parallel via `read_file` first, then run `createAndCommitFS(...)` in sequence inside a **single** `webview_browser` call to create and commit 2–3 Feature Studios in one turn!

---

## 3. Macro 3 — Batch-Insert Custom Features in Part Studio + Scrape Notices (1–2 Turns Total!)
Instead of hunting through dropdown menus, use Onshape's native **`Alt+c` (Search tools)** shortcut + `.ns-dialog-button-ok`:

```javascript
// Switch to Part Studio 1
await page.getByText('Part Studio 1', { exact: true }).first().click();
await page.locator('canvas').first().waitFor({ state: 'visible', timeout: 15000 });

async function insertCustomFeature(searchName, fieldOverrides = []) {
  // Open Search tools (Alt+c)
  await page.keyboard.press('Alt+c');
  const searchInput = page.locator('input[placeholder*="Search tools"], .os-search-tools input, input:visible').first();
  await searchInput.waitFor({ state: 'visible', timeout: 4000 });
  await searchInput.fill(searchName);
  await page.waitForTimeout(500);
  // Click matching dropdown row (avoid picking wrong partial match)
  const item = page.locator('[class*="search-result"], [role="option"], .os-search-item, li').filter({ hasText: searchName }).first();
  if (await item.isVisible().catch(() => false)) {
    await item.click();
  } else {
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
  }
  await page.locator('.ns-dialog-button-ok').waitFor({ state: 'visible', timeout: 10000 });

  // Optional parameter edits (array of [0-based input index, stringValue])
  if (fieldOverrides.length > 0) {
    const inputs = await page.locator('.ns-dialog-frame input:not([type="checkbox"]):visible').all();
    for (const [idx, val] of fieldOverrides) {
      if (inputs[idx]) {
        await inputs[idx].click();
        await inputs[idx].fill(String(val));
        await inputs[idx].press('Tab');
      }
    }
    await page.waitForTimeout(400);
  }

  // Accept feature and wait for regeneration (force:true bypasses transient span.osx-bubble-message info toasts)
  await page.locator('.ns-dialog-button-ok').click({ force: true });
  await page.locator('.ns-dialog-button-ok').waitFor({ state: 'hidden', timeout: 15000 });
  await page.locator('.os-feature-spinner, .fa-spinner').first().waitFor({ state: 'hidden', timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(250);
}
```

### Reading FeatureScript Notices (`{✓}`) Deterministically (Zero Wrong-Icon Clicks)
Never guess `ref=e97` or click left-sidebar icons (Action Items) or the magnifying glass (Find). Locate the top-navbar FeatureScript Notices icon deterministically:
```javascript
const noticesBtn = page.locator(
  '[title*="FeatureScript notices"], [aria-label*="FeatureScript notices"], [data-tooltip*="FeatureScript notices"], button:has([class*="featurescript"]), .os-fs-notices-button'
).first();
await noticesBtn.click();
await page.getByRole('heading', { name: /FeatureScript notices/i }).waitFor({ state: 'visible', timeout: 8000 });
const bodyText = await page.locator('body').innerText();
// Extract every CADREPORT|v1 and ASMREPORT|v1 line cleanly
const reports = bodyText.split('\n').filter(l => l.includes('CADREPORT|v1|') || l.includes('ASMREPORT|v1|'));
return { reports, featureTreePreview: bodyText.slice(0, 1500) };
```

---

## 4. Macro 4 — Direct Parameter ECO Edit in Part Studio (Phase 2 in 1 Turn!)
When parameters are already exposed in the custom feature dialog, **never open Feature Studio**:
```javascript
await page.getByText('FEATURE_TREE_LABEL', { exact: true }).first().dblclick();
await page.locator('.ns-dialog-button-ok').waitFor({ state: 'visible', timeout: 10000 });
const inputs = await page.locator('.ns-dialog-frame input:not([type="checkbox"]):visible').all();
// Fill target inputs by index or label, press Tab after each, then accept:
// ...
await page.locator('.ns-dialog-button-ok').click();
await page.locator('.ns-dialog-button-ok').waitFor({ state: 'hidden', timeout: 15000 });
await page.locator('.os-feature-spinner, .fa-spinner').first().waitFor({ state: 'hidden', timeout: 15000 }).catch(() => {});
```

---

## 5. Macro 5 — Clean View Captures Using Keyboard Shortcuts (Never Click the ViewCube)
Focus the 3D `<canvas>` once, hide origin planes (`p`), clear selection (`Space`), and snap views via Onshape native shortcuts:
- **`Shift+7` then `f`**: Isometric + Zoom to Fit
- **`Shift+1` then `f`**: Front + Zoom to Fit
- **`Shift+5` then `f`**: Top + Zoom to Fit
- **`Shift+3` then `f`**: Right + Zoom to Fit

Always wait `600–800 ms` after `f` before `page.screenshot()` so WebGL shading & edges settle cleanly.

---

## Expected Performance Budget (Target Benchmarks)
| Operation | Unoptimized Turn-by-Turn | Batched Playbook Target |
| --- | --- | --- |
| Create Doc + 1 Feature Studio + Commit | `10` turns (~`150 s`) | **`2` turns (~`25–35 s`)** |
| Insert 1 Custom Feature + Scrape Notices | `6` turns (~`95 s`) | **`1–2` turns (~`20–30 s`)** |
| Phase 2 Parametric ECO Dialog Edit + Notices | `3` turns (~`50 s`) | **`1` turn (~`15–20 s`)** |
| Multi-Part Assembly (5 Parts + 4 Mates + Verifier) | `~55+` turns (impractical) | **`~7–10` turns (~`2.5–4 min`)** |
