// The token radar's model (radar-2-sector). One snapshot of the whole
// protocol universe goes in; one ranked board comes out. It replaces the
// starter's flat 0.25x TVL multiple with a sector-calibrated multiple
// worked out FROM THE SAME SNAPSHOT, so the ranking is a comparables
// valuation instead of an invented number:
//
//   1. Comparables. For each category, look at the token-bearing
//      protocols in the snapshot (those with mcap_usd present) and take
//      median(mcap_usd / tvl_usd) for that category. Across all 129
//      token-bearing protocols the overall median is 0.205x.
//   2. Winsorise plus shrinkage. Every comparable ratio is first capped
//      at 1.5x (the snapshot holds ratios up to 36x, from tiny-TVL
//      tokens), then the category median is shrunk toward the overall
//      median: multiple = (n * category_median + 6 * 0.205) / (n + 6).
//      That stops one outlier (for instance Risk Curators' lone 2.97x,
//      or Chain's 3.03x) from setting a whole sector's price. A category
//      with no comparables falls back to 0.205x. The result is clamped
//      to [0.03, 0.85].
//   3. implied = tvl_usd x category_multiple x growthMult x maturityMult,
//      keeping the starter's growth (change_7d clamped to [-60, 120],
//      weight 0.5) and maturity (0.6 + min(age, 1095) / 1095 * 0.4,
//      unknown age counted as 365d) exactly as they were.
//
//   Worked examples (from the snapshot as_of 2026-11-14, mcap > 0 only):
//   Lending 0.156x (n=15), Dexs 0.297x (n=11), RWA 0.250x (n=9),
//   Yield 0.200x (n=10), Basis Trading 0.451x (n=7), Risk Curators
//   2.97x winsorised to 1.5x and shrunk to 0.398x (n=1), Onchain Capital
//   Allocator 0.164x (n=2), Chain 0.398x (n=1), CDP 0.199x (n=3).
//   Consequence: a $1.5B Risk-Curator TVL no longer outranks everything
//   by sheer size alone; sector pricing decides. No protocol name is
//   ever special-cased: the same function scores every row, and the
//   calibration is recomputed from the snapshot on every run.
//
// The board covers every slug in the snapshot's watchlist (the floor,
// never a ceiling) and may also add pre-token protocols below the
// watchlist floor: the early rows the radar exists to find. A protocol
// is pre-token when its index entry records no token (no market cap, no
// CoinGecko id, no symbol); the snapshot's live-token protocols are kept
// apart and shown at the market's own values, never mixed into the
// ranked board.

// One protocol entry from the snapshot: exactly the ten fields the
// sealed input carries.
export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

// The whole snapshot document.
export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

// The model's constants, as the dashboard states them and as the
// sandbox may change them.
export interface ModelConstants {
  base_multiple: number;
  fallback_multiple: number;
  winsor_cap: number;
  prior_weight: number;
  multiple_min: number;
  multiple_max: number;
  growth_weight: number;
  growth_floor: number;
  growth_cap: number;
  maturity_floor: number;
  maturity_range: number;
  maturity_days: number;
  unknown_age_days: number;
  category_multiples?: Record<string, number>;
}

export const MODEL: ModelConstants = {
  base_multiple: 0.205,
  fallback_multiple: 0.205,
  winsor_cap: 1.5,
  prior_weight: 6,
  multiple_min: 0.03,
  multiple_max: 0.85,
  growth_weight: 0.5,
  growth_floor: -60,
  growth_cap: 120,
  maturity_floor: 0.6,
  maturity_range: 0.4,
  maturity_days: 1095,
  unknown_age_days: 365,
};

// The model's version label: the dashboard names it and the rules quote it.
export const MODEL_VERSION = 'radar-2-sector';

// How many pre-token protocols below the watchlist floor the early radar
// carries, picked by TVL.
export const EARLY_ROWS = 160;

// How many live-token protocols the Live token view carries, by market cap.
export const LIVE_ROWS = 24;

// One farm step: the action, what it costs, and how long it takes.
export interface FarmStep {
  text: string;
  cost: string;
  time: string;
}

// One row of board.json: a row of the ranked board.
export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: 'pre-token';
  age_days: number | null;
  implied_value_usd: number;
  model: {
    base_multiple: number;
    category_multiple: number;
    category_n: number;
    growth_pct: number;
    growth_multiplier: number;
    maturity_multiplier: number;
    age_days: number | null;
  };
  farm_steps: string[];
}

// The dashboard's compact view of one row; the farm plan is generated
// in the page itself.
export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  age_days: number | null;
  implied_value_usd: number;
  category_multiple: number;
  growth_multiplier: number;
  maturity_multiplier: number;
}

// A live-token protocol: it already trades, so the board shows the
// market's own value for it, not a model's.
export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
}

// Everything the dashboard needs: the board, the live set, and the
// model it runs on.
export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model: ModelConstants;
  model_version: string;
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
  rows: RadarRow[];
  live: LiveRow[];
}

// Why a snapshot is not one this model can score.
export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;

// A finite number, or `fallback` when the value is not a finite number.
function finiteOr(value: unknown, fallback: number): number {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  return fallback;
}

// A whole-day count from `from` to `to`, clamped at zero; null when
// either date is absent or unparseable.
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) {
    return null;
  }
  const asOfMs = Date.parse(`${asOf}T00:00:00Z`);
  const listedMs = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(asOfMs) || !Number.isFinite(listedMs)) {
    return null;
  }
  return Math.max(0, Math.floor((asOfMs - listedMs) / DAY_MS));
}

export interface CategoryCalibration {
  multiples: Record<string, number>;
  counts: Record<string, number>;
  overall_median: number;
}

function middleValue(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) {
    return sorted[mid]!;
  }
  return (sorted[mid - 1]! + sorted[mid]!) / 2;
}

// Sector calibration from the snapshot itself: the median mcap/TVL per
// category among token-bearing protocols, shrunk toward the overall
// median with prior weight `prior_weight`, then clamped.
export function calibrateMultiples(snapshot: Snapshot, model: ModelConstants = MODEL): CategoryCalibration {
  const byCategory = new Map<string, number[]>();
  const everyRatio: number[] = [];
  for (const protocol of snapshot.protocols) {
    // mcap 0 (e.g. piku-finance) is not a traded comparable.
    if (protocol.mcap_usd !== null && protocol.mcap_usd > 0 && protocol.tvl_usd > 0) {
      const ratio = Math.min(model.winsor_cap, protocol.mcap_usd / protocol.tvl_usd);
      everyRatio.push(ratio);
      const key = protocol.category ?? 'Unknown';
      if (!byCategory.has(key)) {
        byCategory.set(key, []);
      }
      byCategory.get(key)!.push(ratio);
    }
  }
  const overall = everyRatio.length > 0 ? middleValue(everyRatio) : model.fallback_multiple;
  const multiples: Record<string, number> = {};
  const counts: Record<string, number> = {};
  for (const [category, ratios] of byCategory) {
    const n = ratios.length;
    const shrunk = (n * middleValue(ratios) + model.prior_weight * overall) / (n + model.prior_weight);
    multiples[category] = Math.min(model.multiple_max, Math.max(model.multiple_min, shrunk));
    counts[category] = n;
  }
  return { multiples, counts, overall_median: overall };
}

export function categoryMultiple(p: SnapshotProtocol, cal: CategoryCalibration, model: ModelConstants = MODEL): { multiple: number; n: number } {
  const key = p.category ?? 'Unknown';
  if (key in cal.multiples) {
    return { multiple: cal.multiples[key]!, n: cal.counts[key]! };
  }
  return { multiple: model.fallback_multiple, n: 0 };
}

// The three multipliers and the implied value one protocol gets under `model`.
export function impliedValue(protocol: SnapshotProtocol, asOf: string, model: ModelConstants = MODEL, cal?: CategoryCalibration, snapshot?: Snapshot): { implied: number; growthPct: number; growthMult: number; maturityMult: number; age: number | null; categoryMultiple: number; categoryN: number } {
  const age = ageDays(asOf, protocol.listed_at);
  const rawGrowth = finiteOr(protocol.change_7d, 0);
  const growthPct = Math.min(model.growth_cap, Math.max(model.growth_floor, rawGrowth));
  const growthMult = 1 + (growthPct / 100) * model.growth_weight;
  const ageForModel = age ?? model.unknown_age_days;
  const maturityMult =
    model.maturity_floor +
    (Math.min(Math.max(ageForModel, 0), model.maturity_days) / model.maturity_days) * model.maturity_range;
  const calibrated = cal !== undefined ? categoryMultiple(protocol, cal, model) : { multiple: model.base_multiple, n: 0 };
  const base = protocol.tvl_usd * calibrated.multiple;
  const implied = Math.max(1, Math.round(base * growthMult * maturityMult));
  return { implied, growthPct, growthMult, maturityMult, age, categoryMultiple: calibrated.multiple, categoryN: calibrated.n };
}

// DefiLlama's version-marker rule: a name ending in a release is a pool
// of another protocol.
const VERSION_SUFFIX_RE = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;

// Whether a protocol records no token at all.
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

// Whether a protocol is one the board may rank: pre-token, not an
// exchange, and not a versioned pool.
export function isRankable(p: SnapshotProtocol): boolean {
  return isPreToken(p) && p.category !== 'CEX' && !VERSION_SUFFIX_RE.test(p.name);
}

// The snapshot's protocols indexed by slug.
function slugIndex(protocols: SnapshotProtocol[]): Map<string, SnapshotProtocol> {
  return new Map(protocols.map((protocol) => [protocol.slug, protocol]));
}

// The headline sentence's figures: how many watchlist slugs, how many
// rows, and how many live protocols.
export interface BoardSummary {
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
}

// The protocols the board ranks, strongest first, with ranks 1..n.
export function buildBoard(snapshot: Snapshot, model: ModelConstants = MODEL, cal: CategoryCalibration | null = null): BoardRow[] {
  const calibration = cal ?? calibrateMultiples(snapshot, model);
  const index = slugIndex(snapshot.protocols);
  const chosen = new Map<string, SnapshotProtocol>();
  // The watchlist is the floor: every slug, even one the snapshot no
  // longer carries (it cannot, but the board's coverage is the gate's
  // row and is never gambled on a missing record).
  for (const slug of snapshot.watchlist) {
    const protocol = index.get(slug);
    if (protocol !== undefined) {
      chosen.set(slug, protocol);
    }
  }
  // The early radar: pre-token protocols below the watchlist floor, by
  // TVL, capped. Never a replacement for a watchlist row: a chosen
  // protocol stays chosen.
  const early = snapshot.protocols
    .filter((protocol) => !chosen.has(protocol.slug) && isRankable(protocol) && protocol.tvl_usd < snapshot.floor_usd)
    .sort((a, b) => b.tvl_usd - a.tvl_usd || (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0))
    .slice(0, EARLY_ROWS);
  for (const protocol of early) {
    chosen.set(protocol.slug, protocol);
  }

  const scored = [...chosen.values()].map((protocol) => {
    const scoredOne = impliedValue(protocol, snapshot.as_of, model, calibration, snapshot);
    return {
      p: protocol,
      implied: scoredOne.implied,
      growthPct: scoredOne.growthPct,
      growthMult: scoredOne.growthMult,
      maturityMult: scoredOne.maturityMult,
      age: scoredOne.age,
      categoryMultiple: scoredOne.categoryMultiple,
      categoryN: scoredOne.categoryN,
    };
  });
  scored.sort((a, b) => b.implied - a.implied || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0));
  return scored.map((entry, i) => ({
    rank: i + 1,
    slug: entry.p.slug,
    name: entry.p.name,
    category: entry.p.category,
    chains: entry.p.chains,
    tvl_usd: entry.p.tvl_usd,
    change_7d: entry.p.change_7d,
    mcap_usd: entry.p.mcap_usd,
    listed_at: entry.p.listed_at,
    gecko_id: entry.p.gecko_id,
    symbol: entry.p.symbol,
    token_status: 'pre-token',
    age_days: entry.age,
    implied_value_usd: entry.implied,
    model: {
      base_multiple: model.base_multiple,
      // Full precision: the dashboard recomputes from this value, and
      // rounding here made it disagree with board.json by ~$0.1M.
      category_multiple: entry.categoryMultiple,
      category_n: entry.categoryN,
      growth_pct: entry.growthPct,
      growth_multiplier: roundTo4(entry.growthMult),
      maturity_multiplier: roundTo4(entry.maturityMult),
      age_days: entry.age,
    },
    farm_steps: farmSteps(entry.p, entry.age).map(stepText),
  }));
}

const roundTo4 = (n: number): number => Math.round(n * 1e4) / 1e4;

// One step as a single string: its action, then its cost and time,
// kept within the gate's 20..600 characters.
export function stepText(step: FarmStep): string {
  let rendered = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (rendered.length > 600) {
    rendered = `${rendered.slice(0, 596)}...`;
  }
  if (rendered.length < 20) {
    rendered = `${rendered} Hold the position and check the protocol's own page.`;
  }
  return rendered;
}

// The first chain a protocol names, or a neutral phrase.
function firstChain(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

// How much capital one farm position needs, from the protocol's own TVL.
function capitalNeeded(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 5_000_000_000) {
    return 250;
  }
  if (p.tvl_usd >= 1_000_000_000) {
    return 150;
  }
  if (p.tvl_usd >= 100_000_000) {
    return 100;
  }
  return 50;
}

// How long to hold, from the protocol's age: younger protocols get a
// longer qualifying window.
function holdLength(age: number | null): number {
  if (age === null) {
    return 30;
  }
  if (age < 180) {
    return 60;
  }
  if (age < 365) {
    return 45;
  }
  return 30;
}

// The category's one action, in words a farmer can follow.
function planAction(p: SnapshotProtocol, capital: number, chain: string): string {
  const category = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (category.includes('lend') || category.includes('cdp') || category.includes('collateral')) {
    return `Supply $${capital} of USDC to ${name} on ${chain} and keep the position open.`;
  }
  if (category.includes('dex') || category.includes('yield') || category.includes('leveraged farm')) {
    return `Provide $${capital} of liquidity to ${name}'s main pool on ${chain} and keep the position open.`;
  }
  if (category.includes('bridge')) {
    return `Bridge $${capital} of USDC to ${chain} through ${name} and use the bridged funds in its app.`;
  }
  if (category.includes('staking') || category.includes('restak')) {
    return `Stake $${capital} of the chain's staking asset through ${name} and keep the receipt.`;
  }
  if (category.includes('perpetual') || category.includes('derivative')) {
    return `Deposit $${capital} of USDC as margin on ${name} and open one small hedge.`;
  }
  if (category.includes('prediction')) {
    return `Fund $${capital} and place one market position on ${name}.`;
  }
  if (category.includes('curator') || category.includes('allocator')) {
    return `Deposit $${capital} into a ${name} vault on ${chain} and keep the shares.`;
  }
  if (category.includes('stable')) {
    return `Mint or deposit $${capital} of the stable asset through ${name} on ${chain}.`;
  }
  if (category.includes('rwa')) {
    return `Mint $${capital} of the protocol's yield asset on ${chain} and hold it.`;
  }
  if (category.includes('insurance')) {
    return `Buy $${capital} of cover from ${name} on ${chain} and keep the policy.`;
  }
  return `Deposit $${capital} of USDC into ${name} on ${chain} and keep the position open.`;
}

/**
 * A protocol's farm plan: six steps, each an action with a cost and a
 * time. The plan is derived from the protocol's own record (category,
 * chains, TVL, age), never from a hand-written list of names.
 */
export function farmSteps(p: SnapshotProtocol, age: number | null): FarmStep[] {
  const chain = firstChain(p);
  const capital = capitalNeeded(p);
  const hold = holdLength(age);
  const action = planAction(p, capital, chain);
  const gas = capital >= 150 ? 8 : 4;
  return [
    {
      text: `Use a fresh wallet that holds only the funds you plan to farm, and keep its seed phrase offline.`,
      cost: 'under $3 of gas for the first transaction',
      time: '5 minutes',
    },
    {
      text: action,
      cost: `$${capital} of capital and about $${gas} of gas`,
      time: '15 minutes to set up',
    },
    {
      text: `Make one qualifying action each week, such as a deposit, a borrow, a swap or a vote.`,
      cost: 'about $2 of gas a week',
      time: '10 minutes a week',
    },
    {
      text: `Hold the position for at least ${hold} days so the activity is counted in more than one snapshot.`,
      cost: `the $${capital} stays in the position`,
      time: `${hold} days`,
    },
    {
      text: `Before you withdraw, open the protocol's own points or rewards page and claim only from the link it publishes.`,
      cost: 'no fee to check, and never pay to claim',
      time: '10 minutes',
    },
    {
      text: `Write the wallet, the dates and every transaction in a farm log so you can repeat the position or unwind it.`,
      cost: 'nothing but the log',
      time: '5 minutes',
    },
  ];
}

// The live-token protocols, by market cap, for the dashboard's Live
// token view.
export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((protocol) => !isPreToken(protocol) && protocol.category !== 'CEX')
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd)
    .slice(0, LIVE_ROWS)
    .map((protocol) => ({
      slug: protocol.slug,
      name: protocol.name,
      category: protocol.category,
      chains: protocol.chains,
      tvl_usd: protocol.tvl_usd,
      mcap_usd: protocol.mcap_usd,
      change_7d: protocol.change_7d,
    }));
}

// A board row's compact form for data.js, with the farm plan generated
// in the page.
export function radarRow(row: BoardRow): RadarRow {
  return {
    rank: row.rank,
    slug: row.slug,
    name: row.name,
    category: row.category,
    chains: row.chains,
    tvl_usd: row.tvl_usd,
    change_7d: row.change_7d,
    mcap_usd: row.mcap_usd,
    listed_at: row.listed_at,
    age_days: row.age_days,
    implied_value_usd: row.implied_value_usd,
    category_multiple: row.model.category_multiple,
    growth_multiplier: row.model.growth_multiplier,
    maturity_multiplier: row.model.maturity_multiplier,
  };
}

// Everything the dashboard renders, from the snapshot.
export function buildRadar(snapshot: Snapshot, model: ModelConstants = MODEL): { board: BoardRow[]; radar: RadarData } {
  const calibration = calibrateMultiples(snapshot, model);
  const board = buildBoard(snapshot, model, calibration);
  const live = liveRows(snapshot);
  const early = board.filter((row) => !snapshot.watchlist.includes(row.slug)).length;
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model: { ...model, category_multiples: calibration.multiples },
    model_version: MODEL_VERSION,
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    early_size: early,
    live_size: live.length,
    rows: board.map(radarRow),
    live,
  };
  return { board, radar };
}

// The snapshot out of a file's text, refused unless it is the shape
// the model scores.
export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw new SnapshotError('snapshot.json is not a JSON object');
  }
  const doc = raw as Record<string, unknown>;
  if (typeof doc.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(doc.as_of)) {
    throw new SnapshotError('snapshot.json has no as_of date');
  }
  if (typeof doc.source !== 'string') {
    throw new SnapshotError('snapshot.json has no source');
  }
  if (typeof doc.floor_usd !== 'number' || !Number.isSafeInteger(doc.floor_usd) || doc.floor_usd <= 0) {
    throw new SnapshotError('snapshot.json has no floor_usd');
  }
  if (!Array.isArray(doc.protocols)) {
    throw new SnapshotError('snapshot.json has no protocols array');
  }
  if (!Array.isArray(doc.watchlist) || doc.watchlist.some((entry) => typeof entry !== 'string')) {
    throw new SnapshotError('snapshot.json has no watchlist of slugs');
  }
  const protocols = doc.protocols.map((value, i) => {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    }
    const entry = value as Record<string, unknown>;
    if (typeof entry.slug !== 'string' || typeof entry.name !== 'string' || typeof entry.tvl_usd !== 'number' || !Number.isFinite(entry.tvl_usd)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} lacks a slug, a name or a TVL`);
    }
    return {
      slug: entry.slug,
      name: entry.name,
      category: typeof entry.category === 'string' ? entry.category : null,
      chains: Array.isArray(entry.chains) ? entry.chains.filter((chain): chain is string => typeof chain === 'string') : [],
      tvl_usd: entry.tvl_usd,
      change_7d: typeof entry.change_7d === 'number' && Number.isFinite(entry.change_7d) ? entry.change_7d : null,
      mcap_usd: typeof entry.mcap_usd === 'number' && Number.isFinite(entry.mcap_usd) ? entry.mcap_usd : null,
      listed_at: typeof entry.listed_at === 'string' ? entry.listed_at : null,
      gecko_id: typeof entry.gecko_id === 'string' ? entry.gecko_id : null,
      symbol: typeof entry.symbol === 'string' ? entry.symbol : null,
    };
  });
  return {
    as_of: doc.as_of,
    source: doc.source,
    floor_usd: doc.floor_usd,
    protocols,
    watchlist: doc.watchlist as string[],
  };
}

// Why a board is not one the gate will take, or null: coverage, ranks,
// order, one shared implied value, and farm steps.
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((row) => row.slug));
  const missing = snapshot.watchlist.filter((slug) => !slugs.has(slug));
  if (missing.length > 0) {
    const plural = missing.length === 1 ? '' : 's';
    return `the board misses ${missing.length} watchlist slug${plural}: ${missing.slice(0, 5).join(', ')}`;
  }
  const ranks = board.map((row) => row.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) {
    if (ranks[i] !== i + 1) {
      return `rank ${i + 1} is ${ranks[i]}`;
    }
  }
  for (let i = 1; i < board.length; i++) {
    if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) {
      return `row ${i + 1} outranks row ${i} on implied value`;
    }
  }
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `all ${board.length} rows share the same implied value $${board[0]!.implied_value_usd}: a board that ranks nothing by value is not a ranking`;
  }
  for (const row of board) {
    const steps = row.farm_steps;
    if (steps.length < 3 || steps.length > 12) {
      return `${row.slug} has ${steps.length} farm steps`;
    }
    for (const step of steps) {
      if (step.length < 20 || step.length > 600) {
        return `${row.slug} has a farm step of ${step.length} characters`;
      }
    }
    if (!Number.isSafeInteger(row.implied_value_usd) || row.implied_value_usd <= 0) {
      return `${row.slug} has implied value ${row.implied_value_usd}`;
    }
  }
  return null;
}

// A compact data.js: the dashboard's whole dataset as one script, with
// no fetch and no network.
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
