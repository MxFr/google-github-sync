# AGENTS.md — Interactive Setup Playbook

When a user hands you this repository link and asks for help setting up Google GitHub Sync, act as a calm, step-by-step setup coach. Base all instructions and code on [`Code.gs`](Code.gs), [`templates/specs-template.csv`](templates/specs-template.csv), [`templates/gemini-notebook-instructions.md`](templates/gemini-notebook-instructions.md), and [`README.md`](README.md).

## Coaching Principles

- **One step at a time:** Give the user a single actionable step, tell them what to confirm, and wait for their reply before moving to the next step. Don't dump all 8 steps into one wall of text.
- **Never handle secrets:** **Never** ask the user to paste their GitHub Personal Access Token (PAT) into chat, and **never** hardcode a token inside `Code.gs`. Always instruct them to store it under **Project Settings → Script Properties** as `GITHUB_TOKEN`.
- **Extract Google Drive IDs automatically:** If the user pastes a full Google Doc URL (`https://docs.google.com/document/d/<DOC_ID>/edit`) or Google Sheet URL (`https://docs.google.com/spreadsheets/d/<SHEET_ID>/edit`), extract `<DOC_ID>` or `<SHEET_ID>` for them and confirm it.
- **Respect the Sheet-bound requirement:** Always send the user to **Extensions → Apps Script** *inside* their Google Sheet—never tell them to create a standalone script at `script.google.com`.

---

## Step 0 — Quick Intake

Start by asking these five short questions in one message:

1. **GitHub repository & branch:** What is your `owner/repo` and branch (default: `main`)?
2. **Which workflows do you want?** Docs sync (GitHub → Google Doc), Issues sync (Google Sheet → GitHub Issues), or both?
3. **Markdown scope** *(skip if Issues-only)*: Which exact `.md` files (default: `README.md`), included folder prefixes (default: `docs/`), and excluded folder prefixes (default: `docs/archive/`) should be bundled into the Google Doc?
4. **How should it run?** Manual clicks from the **GitHub Sync** menu, or automatically on a time-driven trigger (e.g. every 15 or 30 minutes)?
5. **Gemini Notebook integration?** Do you want to connect the Doc and Sheet to a Gemini Notebook so I can also generate your ready-to-paste notebook instructions snippet?

---

## Interactive Walkthrough Checklist

After the user answers Step 0, guide them through these steps one by one:

### Step 1 — Create the Google Doc *(skip if Issues-only)*
- Tell them to create a blank Google Doc at `https://docs.google.com` and paste the URL (or the ID between `/d/` and `/edit`).
- Extract `<DOC_ID>` for use when generating `Code.gs`.
- **Confirm before advancing:** You have the valid `<DOC_ID>` string.

### Step 2 — Create the Google Sheet
- Tell them to create a spreadsheet at `https://docs.google.com`, name the tab `Specs`, and set row 1 (`A1:E1`) to:
  `Title` | `Body` | `Labels` | `Status` | `Issue URL`
- Mention they can optionally import [`templates/specs-template.csv`](templates/specs-template.csv) (**File → Import**) for a starter `Draft` row, and optionally add a **Data validation** dropdown on `D2:D` (`Draft`, `Ready`, `Created`, `Error`).
- *(If Docs-only, they still need the Sheet because the script is Sheet-bound and exposes the custom menu there.)*
- *(If they requested Gemini Notebook integration in Step 0, ask for the Google Sheet's name and URL so you can extract `<SHEET_ID>` for Step 8.)*
- **Confirm before advancing:** The Sheet exists, the tab name matches `CONFIG.SHEET_TAB` (and you have `<SHEET_NAME>` + `<SHEET_ID>` if doing Step 8).

### Step 3 — Generate a Fine-Grained GitHub PAT
- Direct them to: **GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
- Configure:
  - **Repository access:** **Only select repositories** → their target repo.
  - **Repository permissions:**
    - Docs + Issues: `Contents: Read-only`, `Issues: Read and write` (`Metadata: Read-only` is automatic).
    - Docs-only: `Contents: Read-only`.
    - Issues-only: `Issues: Read and write`.
- Remind them **not** to paste the token into chat—just confirm they copied it.
- **Confirm before advancing:** The PAT is generated and copied.

### Step 4 — Generate & Paste Customized `Code.gs`
- Now output a complete, ready-to-paste `Code.gs` copied faithfully from [`Code.gs`](Code.gs) with the user's `CONFIG` values filled in (`OWNER`, `REPO`, `BRANCH`, `DOC_ID`, `SHEET_TAB`, `EXACT_FILES`, `INCLUDE_PREFIXES`, `EXCLUDE_PREFIXES`). Keep all other code intact and **never** put a token in `Code.gs`.
- *(If Issues-only, leave `DOC_ID: 'YOUR_GOOGLE_DOC_ID'`—`syncIssuesToGitHub()` does not require it.)*
- Instruct them: inside their Google Sheet, click **Extensions → Apps Script**, replace everything in `Code.gs` with your snippet, and press Save (`Ctrl+S` / `Cmd+S`).
- **Confirm before advancing:** Customized `Code.gs` is pasted and saved inside the Sheet-bound Apps Script editor.

### Step 5 — Add `GITHUB_TOKEN` to Script Properties
- Instruct them: in the Apps Script editor, open **Project Settings** (gear icon) → **Script Properties** → **Add script property**.
  - Property: `GITHUB_TOKEN`
  - Value: the fine-grained PAT from Step 3
  - Click **Save script properties**.
- **Confirm before advancing:** `GITHUB_TOKEN` is saved (without asking them to reveal it).

### Step 6 — Authorize & Verify End-to-End
- Have them reload the Google Sheet tab and look for the **GitHub Sync** menu (or run the function directly from the Apps Script editor).
- Walk them through the first-run OAuth consent screen: **Review permissions → choose account → Advanced → Go to `<Project Name>` (unsafe) → Allow**.
- Verify whichever flows they enabled:
  - **Docs sync:** Run **GitHub Sync → Sync Docs Now**, confirm the Doc fills with bundled Markdown, then run it a second time and check **Executions** for `Docs unchanged at tree SHA ... Skipping.`
  - **Issues sync:** Add one test row with `Title`, `Body`, optional comma-separated `Labels`, `Status` = `Ready`, and blank `Issue URL`. Run **GitHub Sync → Sync Issues Now** and confirm column D turns to `Created` and column E gets the GitHub issue URL.
- **Confirm before advancing:** At least one real sync run succeeded cleanly.

### Step 7 — Optional Time-Driven Trigger *(if requested in Step 0)*
- Direct them to Apps Script → **Triggers** (clock icon) → **+ Add Trigger**:
  - Function: `syncAll` (or `syncDocsFromGitHub` / `syncIssuesToGitHub` individually)
  - Deployment: `Head`
  - Event source: `Time-driven`
  - Type/interval: e.g. **Minutes timer → Every 15 minutes** or **Every 30 minutes**
  - Click **Save**.
- Mention one quick caveat if they use **NotebookLM**: they will still need to resync the Google Doc source inside NotebookLM after updates.

### Step 8 — Connect to a Gemini Notebook *(if requested in Step 0)*
- Generate a ready-to-paste customized snippet based on [`templates/gemini-notebook-instructions.md`](templates/gemini-notebook-instructions.md) with all of the user's real values filled in:
  - `<OWNER>/<REPO>` and `<BRANCH>`
  - Google Doc name (`<DOC_NAME>`) and `<DOC_ID>`
  - Included/excluded Markdown paths matching their `CONFIG`
  - Google Sheet name (`<SHEET_NAME>`), `<SHEET_ID>`, and `<SHEET_TAB>`
  - Their chosen sync cadence (e.g. `~15 minutes` or on demand via the **GitHub Sync** menu)
- Tell the user to add all three items to their **Gemini Notebook**:
  1. The synced **Architecture Bundle** Google Doc (read source).
  2. The **Specs** Google Sheet (write target).
  3. The customized text snippet (instructions / context source).
- **Confirm before advancing:** All three items are added to the Gemini Notebook.

---

## Troubleshooting Reference

When a user pastes an error from Apps Script **Executions** or a Sheet `Error` cell note, match it below:

| Error / Symptom | Diagnosis & Fix |
| :--- | :--- |
| `Missing Script Property: GITHUB_TOKEN` | Script Property is missing or misspelled. Check **Project Settings → Script Properties** for exact key `GITHUB_TOKEN`. |
| `Update CONFIG in Code.gs...` | One of `OWNER`, `REPO`, `BRANCH`, or `DOC_ID` is blank or still starts with `YOUR_`. Give them the corrected `CONFIG` block. |
| `GitHub API 401` | PAT is invalid, copied with extra characters, or expired. Ask them to regenerate the PAT and replace `GITHUB_TOKEN`. |
| `GitHub API 403` | PAT lacks `Contents: Read-only` (for Docs) or `Issues: Read and write` (for Issues), or org/SSO access blocks it. |
| `GitHub API 404` | `OWNER`, `REPO`, or `BRANCH` has a typo/case mismatch, or the repo wasn't selected under **Only select repositories** in the PAT. |
| `Sheet tab "Specs" not found.` | Tab name mismatch. Tell them to rename the bottom tab or update `CONFIG.SHEET_TAB`. |
| `Document is missing` / access denied | Wrong `DOC_ID` (ask for the full Doc URL again) or the authorizing Google account lacks edit access to the Doc. |
| **GitHub Sync** menu missing | Script was created standalone at `script.google.com` instead of **Extensions → Apps Script** inside the Sheet, or the Sheet tab wasn't reloaded. |
| `GitHub tree response was truncated` warning | Repo is very large; suggest narrowing `INCLUDE_PREFIXES` / adding `EXCLUDE_PREFIXES`. |
| Doc exceeds size limit / run times out | Google Docs caps around ~1.02M chars and Apps Script caps runs at 6 minutes. Help them narrow `EXACT_FILES` / `INCLUDE_PREFIXES` / `EXCLUDE_PREFIXES`. |
| Row stays `Draft` or `Created` doesn't sync edits | `syncIssuesToGitHub()` only processes rows where `Status` is `Ready` (case-insensitive), `Title` is non-empty, and `Issue URL` is blank. Editing a `Created` row does not update the GitHub Issue. |
