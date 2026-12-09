# Token Radar — pre-token protocols ranked by implied value

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/201371KKP/makefun-token-radar-01/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/201371KKP/makefun-token-radar-01/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

A token launch radar, entered in the [make.fun "Build the best token launch radar" bounty](https://make.fun/bounty/token-radar-01). It reads a sealed snapshot of every protocol DefiLlama tracks, works out which ones still record no token and are not a wrapped or staked product of one that trades, and ranks them by what their launch would be worth — then hands in a web dashboard with the board, a detail view for each protocol and the steps to farm it.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input kit/input/snapshot.json
python3 -m http.server --directory out 8000
# then open http://localhost:8000/dashboard/ in a desktop browser
```

The program runs on Node 22, standard library only, with no network. It reads the snapshot, writes `board.json` and `data.js`, copies `dashboard/` and `screenshots/`, and writes `dossier.json` with the vendored make.fun library.

## The model

No name is ever special-cased: the same arithmetic scores every row, and every input is a figure the snapshot itself carries.

```
implied = TVL × multiple × growth × maturity
```

- **multiple** — the median FDV/TVL of live-token protocols in the same category (at least 3 of them), else the whole market's median. The market's own answer: live tokens in the same line of business trade at a measurable multiple of the TVL they hold.
- **growth** — 1 + clamp(7-day TVL change, −60%, +120%) ÷ 100 × 0.5.
- **maturity** — 0.6 + min(age in days, 1095) ÷ 1095 × 0.4. A protocol with no listing date is scored at 365 days.

The board covers all 40 protocols on the snapshot's watchlist, plus every other rankable pre-token protocol below the $50,000,000 floor (138 early finds) — 178 rows in all. A protocol is rankable when it records no token and is not a wrapped, staked or bridged product of a token that already trades, not a versioned pool and not an exchange's own product: the watchlist's rule, applied without the floor. Live-token protocols are kept apart in the dashboard's Live tab, where they set the multiples.

## The dashboard

A static page, no framework and no network: `dashboard/index.html`, `dashboard/app.css` and `dashboard/app.js` read `data.js` beside the page.

- **Board** — sortable by rank, protocol, TVL, 7-day change, age and implied value; filter by search text, category, chain and scope (watchlist only, early finds only, or both).
- **Detail view** — click any row: the model's working (TVL × multiple = base, × growth, × maturity = implied), the live peers behind its multiple, and a six-step farm plan with what each step costs and how long it takes.
- **Live tokens** — the protocols whose token already trades, with their FDV/TVL: the comparables the multiples come from.
- **How the value is worked out** — the formula, the constants and the full category-multiples table, plus what the board does not claim.

Implied values are this entry's own claim, never make.fun's. Nothing here predicts whether or when a token is issued, and a protocol is shown as pre-token when its DefiLlama record carries no token — the record is not proof.

## The entry

- `main.ts` — the hand-in program (Node 22, standard library only)
- `lib/model.ts` — the comparables model, the board and the farm plans
- `vendor/makefun-board.ts` — make.fun's dossier library, byte for byte from the kit
- `dashboard/` — the static page (index.html, app.css, app.js)
- `screenshots/` — the board, a protocol's detail view and a filtered view
- `board.json` — written by `main.ts` from the snapshot; `dossier.json` is what `buildDossier` writes from the output
