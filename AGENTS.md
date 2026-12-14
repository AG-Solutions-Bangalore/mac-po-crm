# Agent Rules — mac-po-crm

Rules for every session in this repo. Short on purpose: every line is context paid on every turn.

## 1. Plan first, implement second

- Investigate before you propose: read every file the task touches; never plan from assumptions.
- Before the first edit, tell the user the plan: the exact files that will change, what changes in each, and what deliberately stays untouched (filters, exports, behaviour outside the task).
- No file is edited before the user confirms the plan. Trivial, fully-specified requests still get a one-line plan in the same message, then proceed.
- Done when: every file to be changed is named before any edit happens.

## 2. Own module component per concern

- New UI goes in the owning module: `src/modules/<module>/components/<Component>.tsx`, exported from that module's `index.ts`. (`ProjectListTable` in `projects/components` is the pattern.)
- Each list/report/table gets its own component file. Similar markup is duplicated per module rather than shared, so a change in one report never alters another.
- Page components (`*Page.tsx`) hold routing, state and wiring; rendering belongs in the module's components.
- Sharing lives in `src/lib/` utilities (formatting, column-derivation and download helpers) — screens never share UI across modules.

## 3. Scope: change only the plan's files

- The plan's file list is the edit boundary: everything outside it is read-only evidence.
- Spot an unrelated problem → name it to the user and leave it untouched. Fixing it takes a separate confirmed plan.
- No drive-by refactors, renames or formatting sweeps in files the task didn't name.

## 4. Verify before handing back

- Run the project's typecheck, lint and build (scripts in `package.json`) after editing.
- New errors in changed files get fixed; pre-existing errors in untouched files get reported, never hidden.
