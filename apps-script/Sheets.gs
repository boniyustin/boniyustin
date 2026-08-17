/**
 * Thin data-access layer over the spreadsheet.
 * Every read returns plain objects keyed by the header row, so column order
 * in the sheet can change without breaking anything downstream.
 */

function ss_() {
  return SpreadsheetApp.getActive();
}

function sheet_(name) {
  const sheet = ss_().getSheetByName(name);
  if (!sheet) {
    throw new Error('Missing tab "' + name + '". Run Setup -> Initialise sheet from the menu.');
  }
  return sheet;
}

/** Reads a whole tab as an array of objects. Blank rows are skipped. */
function readRows_(name) {
  const sheet = sheet_(name);
  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return [];

  const headers = values[0].map(String);
  const rows = [];
  for (let i = 1; i < values.length; i++) {
    const raw = values[i];
    if (raw.every(function (cell) { return cell === '' || cell === null; })) continue;

    const row = { _rowNumber: i + 1 };
    for (let c = 0; c < headers.length; c++) {
      row[headers[c]] = raw[c];
    }
    rows.push(row);
  }
  return rows;
}

function appendRow_(name, obj) {
  const sheet = sheet_(name);
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(String);
  const row = headers.map(function (h) {
    const v = obj[h];
    return v === undefined || v === null ? '' : v;
  });
  sheet.appendRow(row);
}

/** Updates named fields on one row, located by the `id` column. */
function updateRowById_(name, id, patch) {
  const sheet = sheet_(name);
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(String);
  const idCol = headers.indexOf('id');
  if (idCol === -1) throw new Error('Tab "' + name + '" has no id column.');

  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][idCol]) !== String(id)) continue;

    Object.keys(patch).forEach(function (field) {
      const col = headers.indexOf(field);
      if (col === -1) return;
      sheet.getRange(i + 1, col + 1).setValue(patch[field]);
    });
    return true;
  }
  throw new Error('No row with id "' + id + '" in tab "' + name + '".');
}

// --- Domain reads -----------------------------------------------------------

function getConfig_() {
  const rows = readRows_(TAB.CONFIG);
  const config = {};
  rows.forEach(function (row) {
    if (row.key) config[String(row.key).trim()] = String(row.value === undefined ? '' : row.value);
  });
  return config;
}

function configList_(config, key) {
  return String(config[key] || '')
    .split(',')
    .map(function (s) { return s.trim(); })
    .filter(Boolean);
}

function getActiveProducts_() {
  return readRows_(TAB.PRODUCTS).filter(function (p) {
    if (!p.id) return false;
    const active = String(p.active).toLowerCase();
    return active !== 'false' && active !== 'no' && active !== '0';
  });
}

function getQueueRows_() {
  return readRows_(TAB.QUEUE);
}

function logEvent_(entry) {
  appendRow_(TAB.LOG, {
    timestamp: new Date(),
    queue_id: entry.queue_id || '',
    platform: entry.platform || '',
    post_id: entry.post_id || '',
    post_url: entry.post_url || '',
    status: entry.status || '',
    message: entry.message || '',
  });
}

function newId_(prefix) {
  return prefix + '-' + Utilities.getUuid().slice(0, 8);
}
