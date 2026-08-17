/**
 * One-time sheet initialisation, plus the spreadsheet menu.
 * Safe to re-run: existing tabs keep their data, only missing pieces are added.
 */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Social Agent')
    .addItem('Initialise sheet', 'setupSheet')
    .addSeparator()
    .addItem('Generate drafts', 'menuGenerateDrafts')
    .addItem('Open review panel', 'openSidebar')
    .addSeparator()
    .addItem('Check secrets', 'menuAuditSecrets')
    .addToUi();
}

function setupSheet() {
  const spreadsheet = ss_();

  ensureTab_(spreadsheet, TAB.PRODUCTS, PRODUCT_COLS);
  ensureTab_(spreadsheet, TAB.QUEUE, QUEUE_COLS);
  ensureTab_(spreadsheet, TAB.LOG, LOG_COLS);
  ensureTab_(spreadsheet, TAB.CONFIG, ['key', 'value', 'notes']);

  seedConfig_(spreadsheet.getSheetByName(TAB.CONFIG));
  seedSampleProducts_(spreadsheet.getSheetByName(TAB.PRODUCTS));
  applyQueueFormatting_(spreadsheet.getSheetByName(TAB.QUEUE));

  const sheet1 = spreadsheet.getSheetByName('Sheet1');
  if (sheet1 && sheet1.getLastRow() === 0 && spreadsheet.getSheets().length > 1) {
    spreadsheet.deleteSheet(sheet1);
  }

  SpreadsheetApp.getActive().toast('Sheet initialised.', 'Social Agent', 5);
}

function ensureTab_(spreadsheet, name, headers) {
  let sheet = spreadsheet.getSheetByName(name);
  if (!sheet) sheet = spreadsheet.insertSheet(name);

  const existing = sheet.getLastColumn()
    ? sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(String)
    : [];

  const missing = headers.filter(function (h) { return existing.indexOf(h) === -1; });
  if (existing.length === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  } else if (missing.length) {
    sheet.getRange(1, existing.length + 1, 1, missing.length).setValues([missing]);
  }

  sheet.getRange(1, 1, 1, Math.max(sheet.getLastColumn(), headers.length))
    .setFontWeight('bold')
    .setBackground('#f1f3f4');
  sheet.setFrozenRows(1);
  return sheet;
}

function seedConfig_(sheet) {
  const existing = readRows_(TAB.CONFIG).map(function (r) { return String(r.key); });
  CONFIG_DEFAULTS.forEach(function (row) {
    if (existing.indexOf(row[0]) === -1) sheet.appendRow(row);
  });
  sheet.setColumnWidth(2, 420);
  sheet.setColumnWidth(3, 420);
  sheet.getRange(2, 2, Math.max(sheet.getLastRow() - 1, 1), 2).setWrap(true);
}

function seedSampleProducts_(sheet) {
  if (sheet.getLastRow() > 1) return; // never overwrite real data

  sheet.appendRow([
    'sample-1',
    'Example Product',
    'Replace this row with a real product. Say what it does in one plain sentence.',
    'Who it is for — be specific. "Freelance designers who invoice more than five clients a month" beats "small businesses".',
    'Concrete facts the agent may cite: numbers, integrations, guarantees. Separate with semicolons.',
    '',
    'https://example.com',
    'TRUE',
  ]);
  sheet.getRange(2, 3, 1, 3).setWrap(true);
  sheet.setColumnWidth(3, 320);
  sheet.setColumnWidth(4, 320);
  sheet.setColumnWidth(5, 320);
}

function applyQueueFormatting_(sheet) {
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(String);
  const textCol = headers.indexOf('draft_text') + 1;
  if (textCol > 0) {
    sheet.setColumnWidth(textCol, 480);
    sheet.getRange(1, textCol, sheet.getMaxRows()).setWrap(true);
  }
}

// --- Menu handlers ----------------------------------------------------------

function menuGenerateDrafts() {
  const ui = SpreadsheetApp.getUi();
  try {
    const result = generateDrafts();
    ui.alert('Generated ' + result.created + ' draft(s). Open the review panel to approve.');
  } catch (err) {
    ui.alert('Generation failed:\n\n' + err.message);
  }
}

function menuAuditSecrets() {
  SpreadsheetApp.getUi().alert(auditSecrets().join('\n'));
}

function openSidebar() {
  const html = HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Social Agent');
  SpreadsheetApp.getUi().showSidebar(html);
}
