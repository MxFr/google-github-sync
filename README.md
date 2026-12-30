# Google GitHub Sync

A single-file **Google Apps Script** ([`Code.gs`](Code.gs)) that connects a GitHub repository to Google Workspace in two lightweight, one-way workflows—no servers, webhooks, or external dependencies required:

| Flow | Menu Action | What It Does |
| :--- | :--- | :--- |
| **GitHub → Google Doc** | `Sync Docs Now` | Bundles selected Markdown (`.md`) files from a repository branch into a single Google Doc. Skips the rebuild automatically if the Git tree SHA (`LAST_DOCS_SHA`) hasn't changed—ideal for feeding up-to-date repo context into NotebookLM, Gemini in Workspace, or Drive-connected agents. |
| **Google Sheet → GitHub Issues** | `Sync Issues Now` | Scans the `Specs` tab for rows where `Status` is `Ready` (case-insensitive), `Title` is non-empty, and `Issue URL` is blank. Creates each GitHub Issue, writes `Created` and the issue URL back to columns D–E, or sets `Error` with the failure details in column D's cell note. |

You can also run both flows together via `Sync All` or put `syncAll` on a time-driven trigger.

---

## Set Up With Your AI Agent (Recommended)

You don't need to read the whole guide yourself. Hand this repository link to ChatGPT, Claude, Gemini, Antigravity, or Cursor with the prompt below:

```text
Please read https://github.com/MxFr/google-github-sync (especially AGENTS.md and Code.gs) and walk me through setting it up step by step. Ask me for my repo details first, then generate a ready-to-paste Code.gs (and Gemini Notebook instructions if I want them).
```

AI agents reading this repository should follow the interactive walkthrough playbook in [`AGENTS.md`](AGENTS.md) and base all generated code on [`Code.gs`](Code.gs).

---

## Step-by-Step Manual Setup

### 1. Create the destination Google Doc (if using Docs sync)

1. Go to [Google Docs](https://docs.google.com) and create a blank document (for example, `my-repo Architecture Bundle`).
2. Copy its document ID from the browser URL:
   ```text
   https://docs.google.com/document/d/<DOC_ID>/edit
   ```
   The `<DOC_ID>` is the string between `/d/` and `/edit`.

*(If you only want Sheet → GitHub Issues sync, you can skip this step and leave `CONFIG.DOC_ID` as its placeholder—`syncIssuesToGitHub()` does not require `DOC_ID`.)*

### 2. Create the Google Sheet

1. Go to [Google Sheets](https://docs.google.com) and create a new spreadsheet (for example, `my-repo Specs`).
2. Rename the tab to **`Specs`** (or match whatever you set in `CONFIG.SHEET_TAB`).
3. Add these exact headers in row 1 (`A1:E1`):
   - **A1:** `Title`
   - **B1:** `Body`
   - **C1:** `Labels` (comma-separated, e.g. `enhancement, documentation`)
   - **D1:** `Status`
   - **E1:** `Issue URL`

   *Shortcut:* Download [`templates/specs-template.csv`](templates/specs-template.csv) and import it via **File → Import → Upload → Replace current sheet**, then verify the tab is named `Specs`. It includes one sample row marked `Draft` so nothing is created automatically.

4. *(Optional)* Add a status dropdown on column D: select `D2:D`, open **Data → Data validation → Add rule**, choose **Dropdown**, and add `Draft`, `Ready`, `Created`, and `Error`.

### 3. Create a fine-grained GitHub Personal Access Token (PAT)

1. In GitHub, open **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
2. Give it a name (e.g. `google-github-sync`) and choose an expiration period.
3. Under **Repository access**, select **Only select repositories** and pick your target repository.
4. Under **Permissions → Repository permissions**, grant:
   - **Contents:** `Read-only` *(required for Docs sync; optional for Issues-only sync)*
   - **Issues:** `Read and write` *(required for Issues sync; optional for Docs-only sync)*
   - **Metadata:** `Read-only` *(granted automatically by GitHub)*
5. Click **Generate token** and copy the token somewhere temporary—you will paste it into Apps Script in step 5.

### 4. Attach the Apps Script to your Google Sheet

> **Important:** Open Apps Script **from inside your Google Sheet** via **Extensions → Apps Script**. **Do not** create a standalone script at `script.google.com`, because `onOpen()` (`SpreadsheetApp.getUi()`) and `syncIssuesToGitHub()` (`SpreadsheetApp.getActiveSpreadsheet()`) only work in a Sheet-bound script.

1. In your Google Sheet, click **Extensions → Apps Script**.
2. Delete the placeholder `function myFunction() {}` in `Code.gs`.
3. Paste the entire contents of [`Code.gs`](Code.gs) from this repository.
4. Update the `CONFIG` block at the top of `Code.gs`:
   - `OWNER`: your GitHub username or organization name.
   - `REPO`: your repository name.
   - `BRANCH`: branch to read Markdown from (default: `'main'`).
   - `DOC_ID`: the Google Doc ID from step 1 (leave as-is only if using Issues-only sync).
   - `SHEET_TAB`: your tab name (default: `'Specs'`).
   - `EXACT_FILES`, `INCLUDE_PREFIXES`, `EXCLUDE_PREFIXES`: which `.md` files to bundle.
5. Click **Save** (`Ctrl+S` / `Cmd+S`).

### 5. Store `GITHUB_TOKEN` in Script Properties

Never paste your GitHub token directly into `Code.gs`.

1. In the Apps Script editor, click **Project Settings** (gear icon in the left sidebar).
2. Scroll to **Script Properties** and click **Add script property**.
3. Set:
   - **Property:** `GITHUB_TOKEN`
   - **Value:** the fine-grained PAT from step 3
4. Click **Save script properties**.

### 6. Authorize and run your first test

1. Reload your Google Sheet tab. Wait a few seconds for a **GitHub Sync** menu to appear in the top menu bar.
2. Run a test from the menu (e.g. **GitHub Sync → Sync Docs Now**) or directly in the Apps Script editor by selecting `syncDocsFromGitHub` (or `syncIssuesToGitHub`) and clicking **Run**.
3. The first time you run it, Google displays an authorization dialog because you authored the script yourself:
   - Click **OK** / **Review permissions**.
   - Choose your Google account.
   - On the **"Google hasn't verified this app"** screen, click **Advanced**.
   - Click **Go to `<Your Project Name>` (unsafe)**, then click **Allow**.
4. Verify your test:
   - **Docs sync:** Open the Google Doc and confirm it contains the synced Markdown bundle. Run `Sync Docs Now` a second time and check **Executions** in Apps Script for `Docs unchanged at tree SHA ... Skipping.`
   - **Issues sync:** Add one row with `Status` set to `Ready` (leave `Issue URL` blank), click **GitHub Sync → Sync Issues Now**, and confirm the row updates to `Created` with the new GitHub issue link in column E.

### 7. *(Optional)* Set up automatic background sync

1. In the Apps Script editor, click **Triggers** (clock icon in the left sidebar).
2. Click **+ Add Trigger**.
3. Configure:
   - **Choose which function to run:** `syncAll` *(or add separate triggers for `syncDocsFromGitHub` and `syncIssuesToGitHub`)*
   - **Choose which deployment should run:** `Head`
   - **Select event source:** `Time-driven`
   - **Select type of time based trigger:** e.g. `Minutes timer` → `Every 15 minutes` or `Every 30 minutes`
4. Click **Save**.

### 8. *(Optional)* Connect to a Gemini Notebook

Turn the synced Doc and Sheet into a lightweight repo-aware notebook where Gemini reads your repository context and drafts new issue rows into the `Specs` tab:

1. Open or create your **Gemini Notebook**.
2. Add the synced **Architecture Bundle** Google Doc from step 1 (read source for repository context).
3. Add the **Specs** Google Sheet from step 2 (write target for new issue rows).
4. Copy [`templates/gemini-notebook-instructions.md`](templates/gemini-notebook-instructions.md), fill in your `<OWNER>/<REPO>`, `<BRANCH>`, Doc/Sheet names and IDs, included/excluded paths, and sync cadence, and paste it into the notebook as a text source or instructions note so Gemini understands the `# File: ...` Doc layout, `A:E` Sheet schema, status lifecycle, and spec-drafting rules.

---

## Day-to-Day Usage

### Custom Menu Items

| Menu Item | Underlying Function | Behavior |
| :--- | :--- | :--- |
| **Sync Docs Now** | `syncDocsFromGitHub` | Fetches the Git tree SHA; rebuilds the Google Doc only if the SHA differs from `LAST_DOCS_SHA`. |
| **Force Rebuild Docs** | `forceSyncDocsFromGitHub` | Clears `LAST_DOCS_SHA` and rebuilds the Google Doc even if the repo hasn't changed (useful after changing `CONFIG` filters). |
| **Sync Issues Now** | `syncIssuesToGitHub` | Creates GitHub Issues for rows marked `Ready` with a non-empty `Title` and empty `Issue URL`. |
| **Sync All** | `syncAll` | Runs `syncDocsFromGitHub()` followed by `syncIssuesToGitHub()`. |

### Sheet Status Lifecycle

- **`Draft`** — Work in progress; ignored by the script.
- **`Ready`** — Eligible to sync on the next `Sync Issues Now` / `Sync All` run (case-insensitive, only when `Title` is filled and `Issue URL` is empty).
- **`Created`** — Set automatically after GitHub returns the new issue; column E receives the `html_url`.
- **`Error`** — Set automatically if the GitHub API call fails; hover over the `Error` cell to read the error note. Fix the issue, change `Status` back to `Ready`, and re-run (successful retries clear the note automatically).

### Using the Synced Doc and Sheet with Gemini / NotebookLM

- **Gemini Notebook:** Attach the synced **Architecture Bundle** Google Doc, the **Specs** Google Sheet, and a filled-in copy of [`templates/gemini-notebook-instructions.md`](templates/gemini-notebook-instructions.md) (see Step 8 above). Gemini can then read your latest repository docs under `# File: ...` headers and draft new `Draft` issue rows into `Specs` without overwriting `Created` rows.
- **NotebookLM:** Add the synced Google Doc as a source. After the script updates the Doc, click to resync the Google Doc source inside NotebookLM whenever you want it to pick up the latest commits.

---

## Configuration Reference

### `CONFIG` in `Code.gs`

| Key | Required For | Default | Description |
| :--- | :--- | :--- | :--- |
| `OWNER` | Docs & Issues | `'YOUR_GITHUB_USERNAME_OR_ORG'` | GitHub user or organization owning the repo. |
| `REPO` | Docs & Issues | `'YOUR_REPO_NAME'` | Repository name (without owner prefix). |
| `BRANCH` | Docs | `'main'` | Branch name to read the recursive Git tree and raw `.md` files from. |
| `DOC_ID` | Docs | `'YOUR_GOOGLE_DOC_ID'` | Google Doc ID between `/d/` and `/edit` in the Doc URL. |
| `SHEET_TAB` | Issues | `'Specs'` | Exact tab name inside the bound Google Sheet. |
| `EXACT_FILES` | Docs | `['README.md']` | Exact repo-relative `.md` paths to include (checked after `EXCLUDE_PREFIXES`). |
| `INCLUDE_PREFIXES` | Docs | `['docs/']` | Folder/path prefixes; any `.md` file starting with a prefix is included. |
| `EXCLUDE_PREFIXES` | Docs | `['docs/archive/']` | Highest-priority exclusion prefixes; any matching `.md` file is skipped even if listed in `EXACT_FILES` or `INCLUDE_PREFIXES`. |

### Script Properties

| Property | Managed By | Description |
| :--- | :--- | :--- |
| `GITHUB_TOKEN` | You | Fine-grained GitHub PAT used for Bearer authentication against the GitHub REST API (`2022-11-28`). |
| `LAST_DOCS_SHA` | Script | Last synced Git tree SHA used to skip unnecessary Doc rebuilds. Cleared by `Force Rebuild Docs`. |

---

## Troubleshooting & Limitations

### Common Errors

| Symptom / Error | Likely Cause | Fix |
| :--- | :--- | :--- |
| `Missing Script Property: GITHUB_TOKEN` | Token wasn't added or property name has a typo. | Open **Project Settings → Script Properties** and add `GITHUB_TOKEN` (exact uppercase spelling). |
| `Update CONFIG in Code.gs...` | `OWNER`, `REPO`, `BRANCH`, or `DOC_ID` is empty or still starts with `YOUR_`. | Replace the placeholder values in `CONFIG` and save `Code.gs`. |
| `GitHub API 401` | PAT is invalid, malformed, or expired. | Generate a new fine-grained PAT and update `GITHUB_TOKEN` in Script Properties. |
| `GitHub API 403` | PAT lacks required permissions or org approval. | Ensure **Contents: Read-only** (Docs) and **Issues: Read and write** (Issues) are granted on the selected repo, and check SSO/org token policies. |
| `GitHub API 404` | Wrong `OWNER`, `REPO`, or `BRANCH`, or repo wasn't selected in the PAT. | Double-check `CONFIG` spelling (case-sensitive) and verify the repo is checked under **Only select repositories** in the PAT settings. |
| `Sheet tab "Specs" not found.` | The sheet tab name doesn't match `CONFIG.SHEET_TAB`. | Rename the bottom tab to `Specs` or update `CONFIG.SHEET_TAB` in `Code.gs`. |
| `Document is missing` / permission error | Wrong `DOC_ID` or Google account can't edit the Doc. | Verify the ID between `/d/` and `/edit` in the Doc URL and ensure the account authorizing the script has edit access. |
| **GitHub Sync** menu doesn't appear | Script was created standalone at `script.google.com`, or Sheet hasn't been reloaded. | Create the script via **Extensions → Apps Script** inside the Sheet, save it, then reload the spreadsheet tab. |

### Known Limitations

- **One-way sync only:**
  - `Sync Docs Now` **overwrites the entire body** of the target Google Doc on every rebuild (`setText(bundle)`). Don't add manual notes inside that Doc.
  - Editing a row already marked `Created` does **not** update the GitHub Issue—changes on the Sheet only affect rows whose status is `Ready` with an empty `Issue URL`.
- **Automatic label creation:** GitHub's REST API creates any label listed in Column C (`Labels`) if it does not already exist in the repository.
- **Google Doc size limit:** Google Docs supports roughly **1.02 million characters** per document. If your bundle grows larger, narrow `INCLUDE_PREFIXES` or add paths to `EXCLUDE_PREFIXES`.
- **Execution time limit:** Google Apps Script enforces a **6-minute** execution limit per run. Very large repos with hundreds of Markdown files may hit this limit because files are fetched one at a time.
- **Git tree truncation:** Very large repositories may return a truncated recursive tree response from GitHub. The script logs a warning in Apps Script **Executions** if `treeRes.truncated` is true.

---

## License

MIT — see [`LICENSE`](LICENSE).
