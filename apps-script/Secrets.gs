/**
 * Secrets live in Script Properties, never in the sheet and never in code.
 *
 * Set them once from the Apps Script editor:
 *   Project Settings -> Script Properties -> Add script property
 * or run setSecret('ANTHROPIC_API_KEY', 'sk-ant-...') from the editor and
 * then clear the value out of the editor so it isn't saved in the file.
 *
 * Anyone with edit access to this script can read these. That's acceptable
 * for a personal project; don't share edit access.
 */

function getSecret_(key, required) {
  const value = PropertiesService.getScriptProperties().getProperty(key);
  if (!value && required) {
    throw new Error(
      'Missing script property "' + key + '". Set it in Project Settings -> Script Properties.'
    );
  }
  return value || '';
}

function setSecret(key, value) {
  PropertiesService.getScriptProperties().setProperty(key, value);
  return 'Stored ' + key;
}

/** Lists which secrets are set, without revealing any values. */
function auditSecrets() {
  const props = PropertiesService.getScriptProperties().getProperties();
  const report = Object.keys(PROPS).map(function (name) {
    const key = PROPS[name];
    const set = !!props[key];
    return (set ? '[set]    ' : '[unset]  ') + key;
  });
  Logger.log(report.join('\n'));
  return report;
}
