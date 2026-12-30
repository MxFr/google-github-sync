const CONFIG = {
  // GitHub repository to sync
  OWNER: 'YOUR_GITHUB_USERNAME_OR_ORG',
  REPO: 'YOUR_REPO_NAME',
  BRANCH: 'main',

  // Google Doc ID for the synced Markdown bundle
  // From the Doc URL: https://docs.google.com/document/d/<DOC_ID>/edit
  DOC_ID: 'YOUR_GOOGLE_DOC_ID',

  // Sheet tab name containing your issue rows (columns A–E: Title, Body, Labels, Status, Issue URL)
  SHEET_TAB: 'Specs',

  // Markdown files to include in the Google Doc bundle
  EXACT_FILES: ['README.md'],
  INCLUDE_PREFIXES: ['docs/'],
  EXCLUDE_PREFIXES: ['docs/archive/'],
};

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('GitHub Sync')
    .addItem('Sync Docs Now', 'syncDocsFromGitHub')
    .addItem('Force Rebuild Docs', 'forceSyncDocsFromGitHub')
    .addItem('Sync Issues Now', 'syncIssuesToGitHub')
    .addItem('Sync All', 'syncAll')
    .addToUi();
}

function syncAll() {
  syncDocsFromGitHub();
  syncIssuesToGitHub();
}

function forceSyncDocsFromGitHub() {
  PropertiesService.getScriptProperties().deleteProperty('LAST_DOCS_SHA');
  syncDocsFromGitHub();
}

function isPlaceholder_(value) {
  const trimmed = String(value || '').trim();
  return !trimmed || trimmed.startsWith('YOUR_');
}

function assertRepoConfig_() {
  const missing = [];
  if (isPlaceholder_(CONFIG.OWNER)) missing.push('OWNER');
  if (isPlaceholder_(CONFIG.REPO)) missing.push('REPO');
  if (isPlaceholder_(CONFIG.BRANCH)) missing.push('BRANCH');
  if (missing.length > 0) {
    throw new Error(
      `Update CONFIG in Code.gs before syncing. Missing or placeholder field(s): ${missing.join(', ')}`
    );
  }
}

function assertDocConfig_() {
  if (isPlaceholder_(CONFIG.DOC_ID)) {
    throw new Error(
      'Update CONFIG.DOC_ID in Code.gs with the Google Doc ID from its URL (between /d/ and /edit).'
    );
  }
}

function getToken_() {
  const token = PropertiesService.getScriptProperties().getProperty('GITHUB_TOKEN');
  if (!token) {
    throw new Error('Missing Script Property: GITHUB_TOKEN');
  }
  return token.trim();
}

function githubFetch_(url, options = {}) {
  const headers = Object.assign(
    {
      Authorization: `Bearer ${getToken_()}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
    },
    options.headers || {}
  );
  const res = UrlFetchApp.fetch(
    url,
    Object.assign({ muteHttpExceptions: true }, options, { headers })
  );
  const code = res.getResponseCode();
  if (code < 200 || code >= 300) {
    throw new Error(`GitHub API ${code}: ${res.getContentText().slice(0, 300)}`);
  }
  return res;
}

function shouldIncludePath_(path) {
  if (!path.endsWith('.md')) return false;
  if (CONFIG.EXCLUDE_PREFIXES.some((p) => path.startsWith(p))) return false;
  if (CONFIG.EXACT_FILES.includes(path)) return true;
  return CONFIG.INCLUDE_PREFIXES.some((p) => path.startsWith(p));
}

function syncDocsFromGitHub() {
  assertRepoConfig_();
  assertDocConfig_();

  const props = PropertiesService.getScriptProperties();
  const base = `https://api.github.com/repos/${CONFIG.OWNER}/${CONFIG.REPO}`;
  const treeRes = JSON.parse(
    githubFetch_(`${base}/git/trees/${CONFIG.BRANCH}?recursive=1`).getContentText()
  );

  if (treeRes.truncated) {
    console.warn('GitHub tree response was truncated; some files may be omitted.');
  }

  const lastSha = props.getProperty('LAST_DOCS_SHA');
  if (lastSha && lastSha === treeRes.sha) {
    console.log(`Docs unchanged at tree SHA ${treeRes.sha}. Skipping.`);
    return;
  }

  const paths = (treeRes.tree || [])
    .filter((entry) => entry.type === 'blob' && shouldIncludePath_(entry.path))
    .map((entry) => entry.path)
    .sort();

  const timestamp = Utilities.formatDate(new Date(), 'UTC', 'yyyy-MM-dd HH:mm') + ' UTC';
  const sections = [
    `# ${CONFIG.OWNER}/${CONFIG.REPO} Architecture Bundle\n\n_Last synced: ${timestamp}_\n`,
  ];

  for (const path of paths) {
    const encodedPath = path.split('/').map(encodeURIComponent).join('/');
    const content = githubFetch_(`${base}/contents/${encodedPath}?ref=${CONFIG.BRANCH}`, {
      headers: { Accept: 'application/vnd.github.raw+json' },
    })
      .getContentText()
      .trim();
    sections.push(`---\n\n# File: \`${path}\`\n\n${content}\n`);
  }

  const bundle = sections.join('\n');
  const doc = DocumentApp.openById(CONFIG.DOC_ID);
  doc.getBody().setText(bundle);
  doc.saveAndClose();

  props.setProperty('LAST_DOCS_SHA', treeRes.sha);
  console.log(`Updated Google Doc with ${paths.length} files (${bundle.length} chars).`);
}

function syncIssuesToGitHub() {
  assertRepoConfig_();

  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CONFIG.SHEET_TAB);
  if (!sheet) {
    throw new Error(`Sheet tab "${CONFIG.SHEET_TAB}" not found.`);
  }

  const lastRow = sheet.getLastRow();
  if (lastRow < 2) {
    console.log('No rows to process.');
    return;
  }

  const values = sheet.getRange(2, 1, lastRow - 1, 5).getValues();
  const base = `https://api.github.com/repos/${CONFIG.OWNER}/${CONFIG.REPO}`;
  let createdCount = 0;

  values.forEach((row, i) => {
    const rowNum = i + 2;
    const [title, body, rawLabels, status, issueUrl] = row.map((v) => String(v || '').trim());

    if (status.toLowerCase() !== 'ready' || issueUrl || !title) {
      return;
    }

    const labels = rawLabels
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    try {
      const res = githubFetch_(`${base}/issues`, {
        method: 'post',
        contentType: 'application/json',
        payload: JSON.stringify({ title, body, labels }),
      });
      const url = JSON.parse(res.getContentText()).html_url;
      sheet.getRange(rowNum, 4, 1, 2).setValues([['Created', url]]);
      sheet.getRange(rowNum, 4).clearNote();
      SpreadsheetApp.flush();
      createdCount++;
      console.log(`Row ${rowNum}: created ${url}`);
    } catch (err) {
      sheet.getRange(rowNum, 4).setValue('Error').setNote(String(err.message || err));
      SpreadsheetApp.flush();
      console.error(`Row ${rowNum} failed: ${err}`);
    }
  });

  console.log(`Done. Created ${createdCount} issue(s).`);
}
