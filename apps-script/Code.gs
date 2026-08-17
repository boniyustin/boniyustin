/**
 * Web app entry point and the RPC surface the review panel calls
 * through google.script.run.
 *
 * Deploy: Deploy -> New deployment -> Web app
 *   Execute as:  Me
 *   Who has access: Only myself
 * Anything looser turns this URL into a public posting endpoint.
 */

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Social Agent')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/** Everything the panel needs on load, in one round trip. */
function uiBootstrap() {
  const config = getConfig_();
  const products = getActiveProducts_();

  const productNames = {};
  products.forEach(function (p) { productNames[p.id] = p.name; });

  const queue = getQueueRows_()
    .filter(function (row) { return row.status !== STATUS.REJECTED; })
    .map(function (row) {
      const platform = String(row.platform || '').toLowerCase();
      const text = String(row.draft_text || '');
      return {
        id: String(row.id),
        product_id: String(row.product_id || ''),
        product_name: productNames[row.product_id] || String(row.product_id || ''),
        angle: String(row.angle || ''),
        platform: platform,
        text: text,
        hashtags: String(row.hashtags || ''),
        image_url: String(row.image_url || ''),
        status: String(row.status || STATUS.PENDING),
        post_url: String(row.post_url || ''),
        error: String(row.error || ''),
        limit: PLATFORM_LIMITS[platform] || 0,
        needs_image: !!PLATFORM_REQUIRES_IMAGE[platform],
      };
    })
    .reverse(); // newest first

  return {
    queue: queue,
    productCount: products.length,
    platforms: configList_(config, 'platforms'),
    draftsPerRun: Number(config.drafts_per_run || 5),
    model: config.model || 'claude-opus-5',
  };
}

function uiGenerate(count) {
  const result = generateDrafts(count);
  return { created: result.created, bootstrap: uiBootstrap() };
}

function uiSaveDraft(id, text) {
  updateRowById_(TAB.QUEUE, id, { draft_text: text });
  return true;
}

function uiSetStatus(id, status) {
  const allowed = [STATUS.PENDING, STATUS.APPROVED, STATUS.REJECTED];
  if (allowed.indexOf(status) === -1) throw new Error('Refusing to set status "' + status + '" from the UI.');

  updateRowById_(TAB.QUEUE, id, { status: status, error: '' });
  logEvent_({ queue_id: id, status: status, message: 'Status changed from review panel' });
  return uiBootstrap();
}
