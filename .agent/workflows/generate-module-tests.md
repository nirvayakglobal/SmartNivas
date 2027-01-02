---
description: Claim the next [PENDING] module in TEST_COVERAGE_MATRIX.md and generate 100% exhaustive Playwright/Maestro/API automation tests safely across parallel chats.
---

# Workflow: Generate Full Automation Suite (Parallel-Safe)

## Step 0: Claim Lock (Execute Immediately Before Anything Else)
1. Open `TEST_COVERAGE_MATRIX.md` at the repo root.
2. Find the **first row** with status `[PENDING]`.
3. **Immediately** change ONLY that row's status from `[PENDING]` to `[IN_PROGRESS]` and save the file.
4. **Rename the current chat title** to `[ID] - [Module Name]` using `ConversationService/UpdateConversation` (from the `conversations` skill) so parallel chats are immediately identifiable in the sidebar:
   ```powershell
   $body = @{ conversationId = $env:ANTIGRAVITY_CONVERSATION_ID; annotations = @{ title = "[ID] - [Module Name]" } } | ConvertTo-Json -Depth 3
   Invoke-RestMethod -Method Post -Uri "http://$($env:ANTIGRAVITY_LS_ADDRESS)/product.v1.ConversationService/UpdateConversation" -Headers @{ "Content-Type" = "application/json"; "Connect-Protocol-Version" = "1"; "x-antigravity-csrf-token" = $env:ANTIGRAVITY_CSRF_TOKEN } -Body $body
   ```
   *(If the sandbox blocks the HTTP call, rerun just that command outside the sandbox; if it still fails, continue without blocking test generation.)*
5. **Update live focus** (`update_focus`) to `Generating tests for [ID] - [Module Name]`.
6. **Output a prominent claim message** in your visible response immediately (at the very beginning of the run) so the user knows which module is claimed and that it is safe to start the next parallel chat:
   > **Claimed `[ID]` — `[Module Name]`**
   > - **Matrix Status:** `[IN_PROGRESS]` in `TEST_COVERAGE_MATRIX.md`
   > - **Chat Title:** `[ID] - [Module Name]`
   > - **Parallel Safety:** Safe to start the next parallel chat now.

## Strict Rules (Non-Negotiable)
1. **Parallel File Safety:** DO NOT modify shared fixtures (`tests/fixtures/`), global config files, or other modules' files while running in parallel. Only edit this module's own source files (for selectors) and this module's own spec/flow files.
2. **Generation Only — No E2E Execution:** DO NOT launch browsers, mobile emulators, or run `npx playwright test` / `maestro test`.
3. **No Shortcuts:** NEVER use `test.skip()`, `test.fixme()`, `waitForTimeout`, or static sleeps. Use web-first assertions (`expect(locator).toBeVisible()`) and Maestro `extendedWaitUntil`.
4. **Descriptive Naming:** Use clear, descriptive names for all files, functions, and variables (no single-letter identifiers).
5. **Preserve Application Logic:** Adding selectors must NEVER alter UI layout, styling, or business logic.

---

## Step 1: Mandatory Exhaustive Inventory
Read all source files for the claimed module (Web component, Mobile screen, Backend API controller, and validation schemas). Output an explicit **Module Inventory** listing:
- Every **input field** + its exact validation rules (required, min/max, regex, allowed formats).
- Every **interactive control** (buttons, tabs, modals, drawers, toggles, search, filters, sorting, pagination, CSV import/export).
- Every **API endpoint** called and its error states (`400`, `401`, `403`, `404`, `500`).
- Every **conditional UI / RBAC state** (empty state, loading/disabled button, role-hidden actions).

## Step 2: Selector Hardening
- Add missing `data-testid` attributes to interactive Web elements in this module.
- Add missing `testID` / `Semantics` labels to interactive Mobile elements in this module.

## Step 3: 1-to-1 Exhaustive Test Generation (No Summarizing)
Every single item in the Step 1 Inventory MUST be tested. Do NOT write just 4–5 summary tests:
- **Parameterized Field Validations:** Create a `validationCases` array covering EVERY input field (empty/required, `min - 1`, `max + 1`, invalid format, special characters, leading/trailing spaces) and loop with `for (const testCase of validationCases) { test(...) }`.
- **Every Control & Action:** Dedicated tests for every button, modal (open/cancel/escape/confirm), search, filter, sort, pagination, double-click submit prevention, and full CRUD persistence (`Create -> Reload -> Update -> Delete`).
- **Negative Paths & RBAC:** Mocked `400`, `401`, `403`, `404`, `500` API responses, offline/network failure handling, unauthenticated redirects, and unauthorized role blocks.
- **Cross-Platform Flows (for `CP-*` rows):** Build the round-trip Playwright-to-Maestro test in `tests/e2e-cross-platform/` using `runMaestroFlow`.

## Step 4: Static Validation & Coverage Gate
1. Run `npx tsc --noEmit` and `npx playwright test --list` on the new/updated Playwright spec files (or validate Maestro YAML syntax and `runFlow` paths for Mobile).
2. Compare your Step 1 Inventory against the generated test file. If ANY input, button, modal, or API state was missed, add it now.

## Step 5: Safe Matrix Update & Report
1. **Re-read `TEST_COVERAGE_MATRIX.md` from disk** (other parallel chats may have edited it).
2. Update **ONLY your claimed row**: change `[IN_PROGRESS]` to `[GENERATED]`, update the **Specs** count, and set **Selectors** to `✅`. Do not touch any other rows.
3. Output a 3-line summary:
   - **Claimed & Completed:** `[ID] - [Module Name]`
   - **Files created/updated:** (list)
   - **Total test cases added:** (count)
