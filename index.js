import { call, addr, API, KEY_URL, MemecoinApiError } from './lib/client.js';
import { usd, pct, num, short, ago, yes, table } from './lib/format.js';
export { API, KEY_URL, MemecoinApiError };
export const USAGE = [
  'Usage: pumpfun-graduation-tracker [graduating|graduated] [--limit 20] [--min-progress 0-100] [--json]',
  '  --min-progress <0-100>  Only show graduating coins at or above this bonding-curve progress percentage',
].join('\n');

/** Coins 80%+ through the pump.fun curve. */
export const graduating = ({ limit = 20, ...o } = {}) => call('/v1/memecoin/graduating', { ...o, query: { limit } });
/** Coins that just left the curve and trade in a real pool. */
export const graduated = ({ limit = 20, ...o } = {}) => call('/v1/memecoin/graduated', { ...o, query: { limit } });

const formatText = (value) => (typeof value === 'string' && value.trim() !== '' ? value : '-');
const formatNumber = (value, f) => (Number.isFinite(value) ? f(value) : '-');
const formatProgress = (value) => (Number.isFinite(value) && value >= 0 && value <= 100 ? `${value}%` : '-');
const formatAgo = (value) => (typeof value === 'string' && Number.isFinite(Date.parse(value)) ? ago(value) : '-');

export function view(d) {
  if (Array.isArray(d?.graduated)) {
    return table(d.graduated, [
      ['TICKER', (t) => formatText(t?.symbol)],
      ['MCAP', (t) => formatNumber(t?.market_cap_usd, usd)],
      ['LIQUIDITY', (t) => formatNumber(t?.liquidity_usd, usd)],
      ['DEX', (t) => formatText(t?.dex)],
      ['MIGRATED', (t) => formatAgo(t?.migrated_at)],
      ['MINT', (t) => formatText(t?.mint)],
    ]);
  }
  return table(Array.isArray(d?.graduating) ? d.graduating : [], [
    ['TICKER', (t) => formatText(t?.symbol)],
    ['MCAP', (t) => formatNumber(t?.market_cap_usd, usd)],
    ['CURVE', (t) => formatProgress(t?.progress_pct)],
    ['SOL LEFT', (t) => formatNumber(t?.sol_to_graduate, num)],
    ['AGE', (t) => formatAgo(t?.created_at)],
    ['MINT', (t) => formatText(t?.mint)],
  ]);
}

export async function run(args) {
  let limit = 20;
  if (args.limit !== undefined) {
    const raw = args.limit;
    const parsed = typeof raw === 'number' ? raw : (typeof raw === 'string' && /^\d+$/.test(raw) ? Number(raw) : NaN);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 50) {
      throw new Error(`Invalid --limit value: ${raw}. ${USAGE}`);
    }
    limit = parsed;
  }
  let minProgress;
  if (args['min-progress'] !== undefined) {
    const raw = args['min-progress'];
    const parsed = typeof raw === 'number'
      ? raw
      : (typeof raw === 'string' && /^(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw.trim()) ? Number(raw) : NaN);
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100) {
      throw new Error(`Invalid --min-progress value: ${raw}. ${USAGE}`);
    }
    minProgress = parsed;
  }
  const data = args._[0] === 'graduated' ? await graduated({ limit }) : await graduating({ limit });
  const filtered = minProgress === undefined || !Array.isArray(data?.graduating)
    ? data
    : { ...data, graduating: data.graduating.filter((t) => (t.progress_pct ?? 0) >= minProgress) };
  return { data: filtered, text: view(filtered) };
}
