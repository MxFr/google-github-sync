# GitHub ↔ Google Workspace Sync (<OWNER>/<REPO>)

This notebook is connected to the `<OWNER>/<REPO>` repository (`<BRANCH>` branch) via a Google Apps Script attached to the Specs Sheet running every ~15 minutes (or on demand via the **GitHub Sync** menu).

## 1. Architecture Bundle (Read Source)
- **Google Doc:** `<DOC_NAME>` (`<DOC_ID>`)
- **What is included:** `README.md` and `docs/` (excluding `docs/archive/`).
- **Format:** Each file appears under a `# File: \`<path>\`` header with a UTC `_Last synced:_` timestamp at the top.
- **Refresh behavior:** Overwritten in place whenever the `<BRANCH>` branch tree changes. Treat this Doc as read-only; do not rely on manual edits made inside it persisting.

## 2. Specs Queue (Write Target for New Issues)
- **Google Sheet:** `<SHEET_NAME>` (`<SHEET_ID>`)
- **Tab:** `<SHEET_TAB>` *(default: `Specs`)*
- **Columns (`A:E`):** `Title | Body | Labels | Status | Issue URL`
- **Status lifecycle:**
  - `Draft` — Proposed spec awaiting human review (default).
  - `Ready` — Approved for automatic GitHub Issue creation on the next sync run (only processed when `Issue URL` is blank and `Title` is non-empty).
  - `Created` — Set automatically by the sync script after the issue is created, alongside the link in `Issue URL`.
  - `Error` — Issue creation failed; the error detail is stored in a cell note on the `Status` cell.

## Guidelines When Drafting Specs
- Reference exact file paths from the Architecture Bundle (`# File: ...`) when relevant.
- Always append new rows to the `<SHEET_TAB>` tab with `Status` set to `Draft` unless explicitly instructed to use `Ready`.
- Leave `Issue URL` blank for new rows, and format `Labels` as a comma-separated list (e.g., `enhancement, documentation`).
- Never modify or overwrite rows whose `Status` is `Created`.
