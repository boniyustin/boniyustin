/**
 * Shared constants and sheet schema.
 * Everything here is structural. User-tunable values live in the Config tab.
 */

const TAB = {
  PRODUCTS: 'Products',
  QUEUE: 'Queue',
  LOG: 'Log',
  CONFIG: 'Config',
};

const PRODUCT_COLS = [
  'id',
  'name',
  'what_it_does',
  'audience',
  'proof_points',
  'image_url',
  'link',
  'active',
];

const QUEUE_COLS = [
  'id',
  'created_at',
  'product_id',
  'angle',
  'platform',
  'draft_text',
  'hashtags',
  'image_url',
  'status',
  'posted_at',
  'post_url',
  'error',
];

const LOG_COLS = ['timestamp', 'queue_id', 'platform', 'post_id', 'post_url', 'status', 'message'];

const STATUS = {
  PENDING: 'pending',
  APPROVED: 'approved',
  POSTED: 'posted',
  REJECTED: 'rejected',
  FAILED: 'failed',
};

/**
 * Character limits per platform. Enforced client-side as a warning and
 * checked again before publishing — the model is told about them but
 * structured outputs can't express a maxLength constraint.
 */
const PLATFORM_LIMITS = {
  telegram: 4096,
  threads: 500,
  instagram: 2200,
};

/** Instagram has no text-only posts — a draft without an image can't publish. */
const PLATFORM_REQUIRES_IMAGE = {
  telegram: false,
  threads: false,
  instagram: true,
};

/**
 * Rotation set. Each draft is a (product x angle) pair; the generator prefers
 * pairs it has used least recently so a small product list doesn't produce
 * the same post every week.
 */
const ANGLES = [
  { id: 'problem', brief: 'Lead with the specific problem this solves. Name the frustration before naming the product.' },
  { id: 'scenario', brief: 'Walk through one concrete moment where someone reaches for this. A short story, not a pitch.' },
  { id: 'feature', brief: 'Zoom in on exactly one feature and why it was built that way.' },
  { id: 'comparison', brief: 'Contrast with how people solve this today. Be fair to the alternative.' },
  { id: 'behind-the-scenes', brief: 'A build note — a decision, a tradeoff, something you learned making it.' },
  { id: 'question', brief: 'Open with a genuine question to the audience that the product happens to answer.' },
  { id: 'proof', brief: 'Lead with a concrete result, number, or user outcome from the proof points.' },
  { id: 'misconception', brief: 'Correct something people commonly get wrong about this problem space.' },
];

/** Defaults written into the Config tab on setup. Edit them in the sheet, not here. */
const CONFIG_DEFAULTS = [
  ['model', 'claude-opus-5', 'Anthropic model id. Leave as-is unless you have a reason.'],
  ['effort', 'medium', 'low | medium | high | xhigh | max. Higher = better drafts, more tokens.'],
  ['drafts_per_run', '5', 'How many drafts one "Generate" click produces. Keep <= 8 (6-min script limit).'],
  ['platforms', 'telegram,threads', 'Comma-separated. Add instagram once product images are hosted.'],
  ['voice_guide', 'Direct and plain-spoken. Short sentences. No hype words ("revolutionary", "game-changing", "unlock"). No emoji spam — at most one, and only if it earns its place. Never open with "Excited to announce". Write like a person telling a friend what they built.', 'Your style rules. This is the highest-leverage field in the whole sheet.'],
  ['never_say', 'guaranteed, best in the world, #1, limited time only, act now', 'Comma-separated phrases the agent must never use.'],
];

const PROPS = {
  ANTHROPIC_KEY: 'ANTHROPIC_API_KEY',
  TELEGRAM_TOKEN: 'TELEGRAM_BOT_TOKEN',
  TELEGRAM_CHAT: 'TELEGRAM_CHAT_ID',
  THREADS_TOKEN: 'THREADS_ACCESS_TOKEN',
  THREADS_USER: 'THREADS_USER_ID',
  IG_TOKEN: 'IG_ACCESS_TOKEN',
  IG_USER: 'IG_USER_ID',
};
