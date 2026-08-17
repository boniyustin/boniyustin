/**
 * Draft generation: picks (product x angle x platform) combinations that
 * haven't been used recently, asks Claude for drafts, writes them to Queue
 * as `pending`. Nothing here publishes anything.
 */

const ANTHROPIC_URL = 'https://api.anthropic.com/v1/messages';
const ANTHROPIC_VERSION = '2023-06-01';

/**
 * Entry point used by both the menu and the web app.
 * @param {number=} count Override for drafts_per_run.
 * @return {{created:number, drafts:Array}}
 */
function generateDrafts(count) {
  const config = getConfig_();
  const products = getActiveProducts_();
  if (!products.length) {
    throw new Error('No active products. Add at least one row to the Products tab with active = TRUE.');
  }

  const platforms = configList_(config, 'platforms');
  if (!platforms.length) {
    throw new Error('No platforms configured. Set the "platforms" row in the Config tab.');
  }

  const requested = Number(count || config.drafts_per_run || 5);
  // The 6-minute execution ceiling is the real constraint here, not the API.
  const wanted = Math.max(1, Math.min(requested, 8));

  const plan = planCombinations_(products, platforms, wanted);
  const drafts = requestDrafts_(config, plan);

  drafts.forEach(function (draft) {
    appendRow_(TAB.QUEUE, {
      id: newId_('q'),
      created_at: new Date(),
      product_id: draft.product_id,
      angle: draft.angle,
      platform: draft.platform,
      draft_text: draft.text,
      hashtags: (draft.hashtags || []).join(' '),
      image_url: draft.image_url || '',
      status: STATUS.PENDING,
      posted_at: '',
      post_url: '',
      error: '',
    });
  });

  logEvent_({ status: 'drafted', message: 'Generated ' + drafts.length + ' draft(s)' });
  return { created: drafts.length, drafts: drafts };
}

/**
 * Chooses which (product, angle, platform) triples to draft.
 * Prefers pairs that have never run, then the least recently used — otherwise
 * a short product list produces the same post over and over.
 */
function planCombinations_(products, platforms, wanted) {
  const history = {};
  getQueueRows_().forEach(function (row) {
    const key = row.product_id + '|' + row.angle;
    const at = row.created_at instanceof Date ? row.created_at.getTime() : 0;
    if (!history[key] || at > history[key]) history[key] = at;
  });

  const candidates = [];
  products.forEach(function (product) {
    ANGLES.forEach(function (angle) {
      candidates.push({
        product: product,
        angle: angle,
        lastUsed: history[product.id + '|' + angle.id] || 0,
      });
    });
  });

  candidates.sort(function (a, b) { return a.lastUsed - b.lastUsed; });

  const plan = [];
  for (let i = 0; i < wanted; i++) {
    const pick = candidates[i % candidates.length];
    const platform = platforms[i % platforms.length];
    plan.push({ product: pick.product, angle: pick.angle, platform: platform });
  }
  return plan;
}

function requestDrafts_(config, plan) {
  const apiKey = getSecret_(PROPS.ANTHROPIC_KEY, true);
  const model = config.model || 'claude-opus-5';
  const effort = config.effort || 'medium';

  const payload = {
    model: model,
    // Thinking is on by default on Claude Opus 5 and shares this budget with
    // the response text, so leave real headroom even for short posts.
    max_tokens: 8000,
    output_config: {
      effort: effort,
      format: { type: 'json_schema', schema: draftSchema_() },
    },
    system: [
      {
        type: 'text',
        text: buildSystemPrompt_(config),
        cache_control: { type: 'ephemeral' },
      },
    ],
    messages: [{ role: 'user', content: buildUserPrompt_(plan) }],
  };

  const response = UrlFetchApp.fetch(ANTHROPIC_URL, {
    method: 'post',
    contentType: 'application/json',
    headers: {
      'x-api-key': apiKey,
      'anthropic-version': ANTHROPIC_VERSION,
    },
    payload: JSON.stringify(payload),
    muteHttpExceptions: true,
  });

  const code = response.getResponseCode();
  const body = response.getContentText();
  if (code !== 200) {
    throw new Error('Anthropic API returned ' + code + ': ' + body.slice(0, 600));
  }

  const parsed = JSON.parse(body);

  // Opus 5 runs safety classifiers; a decline is a 200 with no usable content.
  if (parsed.stop_reason === 'refusal') {
    const category = parsed.stop_details ? parsed.stop_details.category : 'unknown';
    throw new Error('The request was declined (category: ' + category + '). Rephrase the product description and try again.');
  }
  if (parsed.stop_reason === 'max_tokens') {
    throw new Error('Response hit max_tokens before finishing. Lower drafts_per_run or effort in the Config tab.');
  }

  const textBlock = (parsed.content || []).filter(function (b) { return b.type === 'text'; })[0];
  if (!textBlock) throw new Error('No text block in the API response.');

  let result;
  try {
    result = JSON.parse(textBlock.text);
  } catch (err) {
    throw new Error('Could not parse model output as JSON: ' + textBlock.text.slice(0, 300));
  }

  return (result.drafts || []).map(function (draft, i) {
    const source = plan[Math.min(i, plan.length - 1)];
    return {
      product_id: source.product.id,
      angle: draft.angle || source.angle.id,
      platform: draft.platform || source.platform,
      text: String(draft.text || '').trim(),
      hashtags: draft.hashtags || [],
      image_url: source.product.image_url || '',
    };
  }).filter(function (draft) { return draft.text; });
}

function draftSchema_() {
  return {
    type: 'object',
    properties: {
      drafts: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            product_id: { type: 'string', description: 'The product id this draft is about.' },
            platform: { type: 'string', enum: ['telegram', 'threads', 'instagram'] },
            angle: { type: 'string', description: 'The angle id this draft was written from.' },
            text: { type: 'string', description: 'The post body, ready to publish. No surrounding quotes or commentary.' },
            hashtags: {
              type: 'array',
              items: { type: 'string' },
              description: 'Hashtags without the # symbol. Empty array for telegram.',
            },
          },
          required: ['product_id', 'platform', 'angle', 'text', 'hashtags'],
          additionalProperties: false,
        },
      },
    },
    required: ['drafts'],
    additionalProperties: false,
  };
}

function buildSystemPrompt_(config) {
  const neverSay = configList_(config, 'never_say');

  return [
    'You write social media posts on behalf of one person about their own products.',
    'You are drafting, not publishing — a human reviews every post before it goes out.',
    '',
    '## Voice',
    config.voice_guide || '(no voice guide set)',
    '',
    '## Never use these words or phrases',
    neverSay.length ? neverSay.join(', ') : '(none specified)',
    '',
    '## Platform rules',
    '- telegram: up to 4096 characters. Markdown links are fine. Room to be thorough. No hashtags.',
    '- threads: hard limit 500 characters — count them. Conversational, no link-dumping. At most 2 hashtags.',
    '- instagram: caption up to 2200 characters. Written to sit under an image. 3-6 hashtags at the end.',
    '',
    '## Rules',
    '- Write in first person as the person who made the product.',
    '- Only make claims supported by the proof points given. Never invent a statistic, testimonial, or feature.',
    '- One idea per post. Do not try to cover everything the product does.',
    '- No preamble, no "Here is your post", no surrounding quotation marks. The text field is published verbatim.',
    '- Vary sentence openings across drafts. If two drafts start the same way, rewrite one.',
    '- Respect the character limit for the platform. Going over means the draft is unusable.',
  ].join('\n');
}

function buildUserPrompt_(plan) {
  const blocks = plan.map(function (item, i) {
    const p = item.product;
    return [
      'DRAFT ' + (i + 1),
      'platform: ' + item.platform + ' (limit ' + PLATFORM_LIMITS[item.platform] + ' characters)',
      'angle: ' + item.angle.id + ' — ' + item.angle.brief,
      'product_id: ' + p.id,
      'product name: ' + p.name,
      'what it does: ' + p.what_it_does,
      'audience: ' + p.audience,
      'proof points: ' + (p.proof_points || '(none given — do not invent any)'),
      'link: ' + (p.link || '(no link — do not fabricate one)'),
    ].join('\n');
  });

  return [
    'Write ' + plan.length + ' post(s), one per brief below. Return them in the same order.',
    '',
    blocks.join('\n\n'),
  ].join('\n');
}
