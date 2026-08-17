# Social Agent — Google Apps Script

Drafts social posts about your products with the Claude API, holds them in a
review queue, and publishes only what you approve.

**Phase 1–3 (this code):** product list, draft generation, review panel.
Nothing publishes yet — `status: approved` is as far as a draft gets.
Telegram, Threads and Instagram publishing come next.

## Files

| File | Purpose |
|---|---|
| `appsscript.json` | Manifest: OAuth scopes and web-app access settings |
| `Config.gs` | Sheet schema, platform limits, angle rotation, config defaults |
| `Secrets.gs` | Script Properties wrappers — API keys never touch the sheet |
| `Sheets.gs` | Data access over the spreadsheet |
| `Setup.gs` | Creates the tabs, seeds defaults, adds the spreadsheet menu |
| `Draft.gs` | Picks product × angle × platform, calls Claude, writes to Queue |
| `Code.gs` | Web-app entry point and the RPC surface the panel calls |
| `Index.html` | Review panel — edit, approve, reject |

## Setup

**1. Create the project**

New Google Sheet → Extensions → Apps Script. Delete the stub `Code.gs`, then
create one file per entry in the table above and paste the contents in.
`Index.html` is an HTML file (`+` → HTML), the rest are script files.

To see `appsscript.json`, turn on Project Settings → *Show "appsscript.json"
manifest file in editor*.

Or, with [`clasp`](https://github.com/google/clasp) from this directory:

```bash
clasp login
clasp create --type sheets --title "Social Agent"
clasp push
```

**2. Add your Anthropic key**

Project Settings → Script Properties → Add:

| Property | Value |
|---|---|
| `ANTHROPIC_API_KEY` | `sk-ant-…` |

Anyone with edit access to the script can read this. Fine for personal use —
don't share edit access.

**3. Initialise the sheet**

Reload the spreadsheet. A **Social Agent** menu appears → *Initialise sheet*.
That creates `Products`, `Queue`, `Log`, `Config` and seeds sensible defaults.
Re-running it is safe; it never overwrites existing data.

**4. Fill in `Products`**

Replace the sample row. The three fields that matter most:

- `what_it_does` — one plain sentence, no marketing language
- `audience` — be specific; "freelance designers who invoice 5+ clients a
  month" produces far better drafts than "small businesses"
- `proof_points` — concrete facts the agent is allowed to cite, separated by
  semicolons. It is instructed never to invent a number or testimonial, so
  anything not listed here won't appear

`active` must be `TRUE` for a product to be drafted about.

**5. Tune `Config`**

`voice_guide` is the highest-leverage field in the sheet — it's what stops the
output sounding like generic AI marketing copy. `never_say` is a hard blocklist.
`platforms` starts as `telegram,threads`; add `instagram` once product images
are hosted.

**6. Generate and review**

*Social Agent → Generate drafts*, then *Open review panel*. For the standalone
web page: Deploy → New deployment → Web app, **Execute as: Me**, **Who has
access: Only myself**. Any looser setting turns the URL into a public posting
endpoint.

## How drafting works

Each draft is a **product × angle** pair. `Config.gs` defines eight angles
(problem, scenario, feature, comparison, behind-the-scenes, question, proof,
misconception) and the planner prefers pairs it has used least recently — with
a short product list, that's what keeps it from posting the same thing every
week.

The Claude call uses structured outputs, so drafts come back as validated JSON
rather than prose that has to be parsed. Per-platform character limits are in
the prompt *and* checked in the UI; you can't approve an over-limit draft.

## Known constraints

| Constraint | Why | What we do about it |
|---|---|---|
| 6-minute execution limit | Apps Script caps every invocation | `drafts_per_run` is clamped to 8 |
| Instagram needs an image | No text-only posts on IG, and Meta fetches the URL directly | Approve is blocked until the product has an `image_url` |
| Google Drive links don't work as `image_url` | Drive share links redirect instead of serving image bytes | Host on GitHub raw, Cloudflare R2, or your own site |
| Meta tokens expire (~60 days) | Threads/Instagram long-lived tokens | A refresh trigger lands with the publishing code |
| WhatsApp isn't in scope | No API for Status or Channels; the Business API needs opt-in contacts and pre-approved templates | Separate phase, once there's an opt-in list |

## Cost

Roughly a cent or two per generation run at `effort: medium` — a few thousand
tokens in, a few hundred out. Drop `effort` to `low` in the Config tab if you
want it cheaper; raise it to `high` if the drafts feel flat.

## Next

- `Telegram.gs` — publish approved drafts to a channel (bot token, no review process)
- `Threads.gs` — two-step create-container → publish
- `Instagram.gs` — same, image required
- Time-driven trigger to refresh Meta tokens
