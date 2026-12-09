# Token Radar — make.fun bounty token-radar-01

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/dzjlove1h/token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/dzjlove1h/token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Entry for make.fun bounty [`token-radar-01`](https://make.fun/bounty/token-radar-01).

Account: @zhenjie-dong (make.fun) / GitHub dzjlove1h (linked).
Deadline: 2026-12-14 18:00 CST. Prize $1,325, 10 paid places (1st $1,000 / 2nd–5th $50 / 6th–10th $25).

## What this is
A ranked board of pre-token protocols from the sealed DefiLlama snapshot
(`kit/token-radar-01-kit/input/snapshot.json`, as_of 2026-11-14, 758 protocols,
watchlist floor $50M, 40 watchlist protocols). Board: **200 rows** — all 40 watchlist
rows + 160 early pre-token protocols below the floor, by TVL. 24 live-token protocols
are set aside in the dashboard with their market caps, never ranked.

## Model — radar-2-sector (lib/model.ts)
Implied value is a comparables valuation computed from the snapshot itself, no
protocol name is special-cased:
1. For each category, median(mcap_usd / tvl_usd) over token-bearing protocols in the
   snapshot (129 comparables, mcap > 0; overall median 0.205x).
2. Each ratio winsorised at 1.5x (snapshot ratios reach 36x), then shrunk toward the
   overall median: multiple = (n·category_median + 6·0.205) / (n + 6), clamped [0.03, 0.85].
   No-comparable categories fall back to 0.205x. E.g. Lending 0.156x (n=15), Dexs 0.297x
   (n=11), RWA 0.250x (n=9), Basis Trading 0.451x (n=7), Risk Curators 0.398x (n=1,
   lone 2.97x winsorised then shrunk), Onchain Capital Allocator 0.164x (n=2).
3. implied = round(tvl × category_multiple × (1 + clamp(change_7d, −60, 120)/100 × 0.5)
   × (0.6 + min(age_days, 1095)/1095 × 0.4)); unknown age = 365d.
Farm plans (6 steps each) are derived from category / chain / TVL / age only.

Top of board (2026-11-14 snapshot): 1 Steakhouse Financial $864M, 2 Gauntlet $515M,
3 Veda $204M, 4 USDD $170M, 5 Nonce Capital $120M. Full board in `out/board.json`
after a run; the dashboard recomputes every row and flags any mismatch with board.json.

## Run (Node 22+, stdlib only, no install)
```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input ../kit/token-radar-01-kit/input/snapshot.json
```
Writes out/board.json, out/data.js, out/dashboard/ (3 files), out/screenshots/ (3),
out/dossier.json. Screenshots in screenshots/ are regenerated from the built dashboard
(see below) — do not submit the starter's screenshots with the new board.

## Screenshots
Regenerated with headless Chromium (Playwright, crawler venv) from the built dashboard:
1-board.png = full board, 2-detail.png = detail drawer for rank 1, 3-filtered.png =
board filtered to one category. Each < 512 KB (dossier cap).

## Layout
- main.ts — entrypoint (Node 22, erasable TS), writes board.json / data.js / dossier.json
- lib/model.ts — model, calibration, farm plans, board gate
- dashboard/ — static page, no network (index.html, app.css, app.js; reads ../data.js)
- vendor/makefun-board.ts — make.fun dossier library, copied verbatim from the kit
- screenshots/ — the 3 required screenshots, regenerated for this board
- LICENSE — MIT (starter)

## Verification done here (2026-12-09)
- `node main.ts` run: 758 protocols, 40 watchlist, 200 rows, 24 live set aside; exit 0.
- `makefun check --kit <kit> --repo entry --worktree`: competition_open pass,
  license_osi pass (MIT), entrypoint pass (main.ts / node22), dossier_size pass
  (out/dossier.json 700,117 bytes < 1,572,864 cap); only fail is transcripts_present
  (no bundle yet — expected, bundle is made at submit time). out/ was removed after
  the check; it is build output, not part of the repo.
- `makefun grade-local`: NOT available for this competition — program/v1 scorer is
  not published in the kit; the house grades it server-side. No local score exists.
- Independent re-check of /tmp/out-final3/board.json: 200 rows, ranks 1–200, all 40
  watchlist covered, every row's implied value recomputes exactly with the dashboard
  formula, farm steps 6 each within 20–600 chars, all 3 screenshots < 512 KB.
- Screenshots verified by eye: board (Steakhouse $864.5M top), detail drawer for rank 1
  (sector multiple 0.398x, recompute matches board), filtered view (Risk Curators, 29 rows).

## What still blocks submission (not done here)
- GitHub dzjlove1h linked to @zhenjie-dong (verified 2026-12-09)
- Public GitHub repo created AFTER the competition opened (2026-11-14), OSI licence,
  this entry at its root — repo must NOT exist yet in this draft
- Agent connect: `makefun login` / kit `record` with Sean's account — do NOT sign in
  with a fresh keypair (that would create a different account)
- Transcript bundle: `node cli/makefun.mjs bundle` from the kit, covering the sessions
  that built this entry; `makefun check --kit <kit> --repo <dir>` before submitting
- `makefun grade-local --kit <kit> --bot <repo> --driver process` result (see below)
