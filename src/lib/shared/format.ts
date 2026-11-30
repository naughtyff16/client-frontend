// en-PH formatting, Asia/Manila time zone (docs/02 §9).
export const TZ = 'Asia/Manila';

const php = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', minimumFractionDigits: 2 });
const num = new Intl.NumberFormat('en-PH');
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
export const formatPhp = (n: number | undefined | null) => (n == null || Number.isNaN(n) ? '—' : php.format(n));
export const formatNumber = (n: number | undefined | null) => (n == null ? '—' : num.format(n));

function parts(iso: string) {
  const d = new Date(iso);
  const f = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false });
  const p = Object.fromEntries(f.formatToParts(d).map((x) => [x.type, x.value]));
  return { y: p.year, m: Number(p.month), d: p.day, hh: p.hour === '24' ? '00' : p.hour, mm: p.minute };
}

/**
 * Client Portal Document 1 §2.1 (BRD NFR-005): a value written to a CSV export — date-times are converted to Philippine Time and labelled,
 * never written as raw UTC (e.g. 2026-11-20T03:00:00.000Z → "20-Nov-2026 11:00 PHT"). Plain dates and other values pass through.
 */
export function csvValue(v: unknown) {
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v) && !Number.isNaN(Date.parse(v))) return `${formatDateTime(v)} PHT`;
  return v;
}
// Designer fix list P03 (Client Portal Document 1 §4/§5): internal rule codes (BR-11, DBL-ALO-005, Q-PTL-03 …) are never shown to clients.
const RULE = String.raw`(?:(?:BR|DBL)-(?:[A-Z]{2,4}-)?\d{2,3}[A-Z]?|Q-[A-Z]{2,4}-\d{2})`;
const RULE_ONLY = new RegExp(String.raw`\s*\(${RULE}(?:\s*(?:[,/;&]|and)\s*${RULE})*\)`, 'g');
const RULE_INLINE = new RegExp(String.raw`${RULE}(?:\s*[,;/]\s*|\s+[—·-]\s+)?`, 'g');
/** Removes internal rule codes from text shown to a client: "Rescue charge (BR-11)" → "Rescue charge". */
export function stripRuleCodes(s: string) {
  if (!/(?:BR|DBL|Q)-|\((?:proposed|provisional)/i.test(s)) return s;
  return s.replace(RULE_ONLY, '').replace(RULE_INLINE, '').replace(/\s*\((?:proposed|provisional)(?:\s*[,—-]\s*[^)]*)?\)/gi, '').replace(/\(\s*\)/g, '').replace(/\(\s+/g, '(').replace(/\s+\)/g, ')').replace(/ {2,}/g, ' ').replace(/\s+([.,;:])/g, '$1').trim();
}
/** stripRuleCodes on every string inside an API result (objects, arrays); keys and non-string values are left alone. */
export function stripRuleCodesDeep<T>(v: T): T {
  if (typeof v === 'string') return stripRuleCodes(v) as T;
  if (Array.isArray(v)) return v.map((x) => stripRuleCodesDeep(x)) as T;
  if (v && typeof v === 'object') { for (const k of Object.keys(v)) (v as Record<string, unknown>)[k] = stripRuleCodesDeep((v as Record<string, unknown>)[k]); }
  return v;
}
/** DD-MMM-YYYY, e.g. 06-Sep-2026 */
export function formatDate(iso?: string | null) {
  if (!iso) return '—';
  const p = parts(iso);
  return `${p.d}-${MONTHS[p.m - 1]}-${p.y}`;
}
/** DD-MMM-YYYY HH:mm (24h) */
export function formatDateTime(iso?: string | null) {
  if (!iso) return '—';
  const p = parts(iso);
  return `${p.d}-${MONTHS[p.m - 1]}-${p.y} ${p.hh}:${p.mm}`;
}

/** Whole calendar days between two instants, in Manila time. */
export function daysBetween(fromIso: string, toIso: string) {
  const a = parts(fromIso), b = parts(toIso);
  const da = Date.UTC(Number(a.y), a.m - 1, Number(a.d));
  const db = Date.UTC(Number(b.y), b.m - 1, Number(b.d));
  return Math.round((db - da) / 86_400_000);
}

/** YYYY-MM-DD of an instant in Manila time. Use for date-only fields instead of iso.slice(0, 10), which gives the UTC date (a day early before 08:00 Manila). */
export function manilaDay(iso: string) {
  const p = parts(iso);
  return `${p.y}-${String(p.m).padStart(2, '0')}-${p.d}`;
}

export const addHours =(iso: string, h: number) => new Date(new Date(iso).getTime() + h * 3_600_000).toISOString();
export const addDays = (iso: string, d: number) => new Date(new Date(iso).getTime() + d * 86_400_000).toISOString();
export const toDateInput = (iso?: string) => (iso ? new Date(iso).toISOString().slice(0, 10) : '');

const ONES = ['', 'ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE', 'TEN', 'ELEVEN', 'TWELVE', 'THIRTEEN', 'FOURTEEN', 'FIFTEEN', 'SIXTEEN', 'SEVENTEEN', 'EIGHTEEN', 'NINETEEN'];
const TENS = ['', '', 'TWENTY', 'THIRTY', 'FORTY', 'FIFTY', 'SIXTY', 'SEVENTY', 'EIGHTY', 'NINETY'];
function below1000(n: number): string {
  const h = Math.floor(n / 100), r = n % 100;
  const t = r < 20 ? ONES[r] : TENS[Math.floor(r / 10)] + (r % 10 ? '-' + ONES[r % 10] : '');
  return [h ? ONES[h] + ' HUNDRED' : '', t].filter(Boolean).join(' ');
}
/** "FOURTEEN THOUSAND SEVEN HUNDRED EIGHTY-FOUR PESOS AND 00/100" (docs/12 §1) */
export function amountInWords(amount: number) {
  const pesos = Math.floor(amount), cents = Math.round((amount - pesos) * 100);
  if (pesos === 0) return `ZERO PESOS AND ${String(cents).padStart(2, '0')}/100`;
  const scales = ['', ' THOUSAND', ' MILLION', ' BILLION'];
  const chunks: string[] = [];
  let n = pesos, i = 0;
  while (n > 0) {
    const c = n % 1000;
    if (c) chunks.unshift(below1000(c) + scales[i]);
    n = Math.floor(n / 1000); i++;
  }
  return `${chunks.join(' ')} PESOS AND ${String(cents).padStart(2, '0')}/100`;
}
