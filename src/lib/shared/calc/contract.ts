import type { ContractClass, ContractRate, ContractStatus, ContractType } from '../types';

// BR-12: contract types carry fixed classes and durations.
export const CONTRACT_TYPES: Record<ContractType, { name: string; class: ContractClass; rule: string }> = {
  LTL: { name: 'Long-Term Lease', class: 'A', rule: '≥ 1 year' },
  // Client Portal Document 1 §3.3: "Spot List" is renamed "Spot Lease".
  SPL: { name: 'Spot Lease', class: 'Z', rule: 'Open-ended' },
  QLP: { name: 'Quick Lease Program', class: 'Q', rule: '10 days to 6 months' },
};

/**
 * Client Portal Document 1 §3 — amounts and rules per contract type. Each contract resolves its own type's terms; nothing is shared
 * universally between LTL, QLP and Spot Lease. Values are exactly as supplied in the document (QLP deferred check ₱5,000 included).
 * `nonReturnBasis` states how the non-return penalty recurs: the document gives "per chassis per day" for Spot Lease only.
 */
export interface ContractTypeTerms {
  cashBond: number; ewallet: number; nonReturn: number; nonReturnBasis: string;
  dishonoredCheck?: number; deferredCheck: number; handlingFee: number; adminCost: number;
  /** Not given for Spot Lease in the document — the contract's own signed payment method applies. Dishonored check likewise. */
  paymentMethods?: string[];
}
// Delbros client decisions (26-Nov-2026) Q05 / C05: the e-wallet pays rescue, repair and debit memos only — it is not a way to pay the chassis
// (lease) invoices, so it is no longer listed in a contract's payment methods. Q03: QLP cash bond ₱10,000 and e-wallet ₱5,000; LTL = QLP plus
// ₱10,000 bond and ₱5,000 e-wallet (₱20,000 / ₱10,000). Spot Lease amounts are not yet confirmed (Q03).
export const CONTRACT_TERMS: Record<ContractType, ContractTypeTerms> = {
  LTL: { cashBond: 20_000, ewallet: 10_000, nonReturn: 5.75, nonReturnBasis: 'per unit', dishonoredCheck: 500, deferredCheck: 500, handlingFee: 200, adminCost: 80,
    paymentMethods: ['Check', 'Fund / bank transfer'] },
  QLP: { cashBond: 10_000, ewallet: 5_000, nonReturn: 5.75, nonReturnBasis: 'per unit', dishonoredCheck: 500, deferredCheck: 5_000, handlingFee: 200, adminCost: 80,
    paymentMethods: ['Cash', 'Check', 'Bank transfer'] },
  SPL: { cashBond: 20_000, ewallet: 10_000, nonReturn: 5.75, nonReturnBasis: 'per chassis per day', deferredCheck: 300, handlingFee: 200, adminCost: 80 },
};
/** Spot Lease: 10 days' rental paid in advance, before the unit is released (Delbros contract-creation flow; client decision Q13: in the initial costs). */
export const SPOT_ADVANCE_DAYS = 10;
/**
 * The client-facing initial costs of a contract (Document 1 §1.5): cash bond, e-wallet starting amount, handling fee and administrative cost.
 * Spot Lease adds the 10-day advance payment per unit released, by equipment type (it depends on the units taken, so it is not in the total).
 * LTL states the upgrade rule from a QLP contract (client decision Q03): the client pays only the additional bond and e-wallet amounts.
 */
export function initialCostSummary(type: ContractType, rates: { equipmentType: string; dailyRate: number }[] = []) {
  const t = CONTRACT_TERMS[type];
  const lines = [
    { label: 'Cash bond', amount: t.cashBond },
    { label: 'E-wallet starting amount', amount: t.ewallet },
    { label: 'Handling fee', amount: t.handlingFee },
    { label: 'Administrative cost', amount: t.adminCost },
  ];
  const advance = type === 'SPL' && rates.length
    ? { days: SPOT_ADVANCE_DAYS, perUnit: rates.map((r) => ({ equipmentType: r.equipmentType, amount: Math.round(r.dailyRate * SPOT_ADVANCE_DAYS * 100) / 100 })) }
    : undefined;
  const q = CONTRACT_TERMS.QLP;
  const upgradeNote = type === 'LTL'
    ? `Upgrading from a QLP contract: an additional ₱${(t.cashBond - q.cashBond).toLocaleString('en-PH')} cash bond and ₱${(t.ewallet - q.ewallet).toLocaleString('en-PH')} e-wallet are paid.`
    : undefined;
  return { lines, total: lines.reduce((a, l) => a + l.amount, 0), advance, upgradeNote };
}
/**
 * Client Portal Document 2 D-04: the client's termination-fee cases, in the client's own words ("BELOW 6 MOS … IF 6 MOS ABOVE"), so exactly
 * 6 months falls in the 3-month case (client decision Q06). No amount is computed: staff type the fee (Document 3 point 4, decision C07).
 */
/** Delbros Data Master File ("Type of contract"): QLP — no termination fee; Spot Lease — return anytime, no termination fee; LTL — with termination fee. */
export const TERMINATION_FEE_APPLIES: Record<ContractType, boolean> = { LTL: true, SPL: false, QLP: false };
/** BRD UC-09 step 4: the two conditions under which Credit & Collection may request a hold lift. */
export const HOLD_LIFT_BASES = ['Balance settled', 'Payment arrangement confirmed'] as const;
/**
 * Handling fee and administrative cost (₱200 + ₱80): collected once with the initial monetary requirements — cash bond, e-wallet and advance
 * payment — before the contract is activated (Delbros client profiling tracker: "Admin and Handling Fee ₱280"; contract-creation flow: C&C
 * validates the monetary deposit and issues a Non-VAT Acknowledgement Receipt).
 */
export const ONE_TIME_FEES_NOTE = 'one-time, collected with the initial monetary requirements before the contract is activated';
/** Client Portal Document 2 D-04 — kept as guidance only: Document 3 point 4 makes the fee a staff-entered amount (no built-in formula). */
export const TERMINATION_FEE_RULE = [
  'Below 6 months: the remaining post-dated checks (PDC) automatically serve as the termination fee.',
  '6 months and above (including exactly 6 months): 3 months’ chassis rental per unit is the termination fee.',
] as const;
/** Payment methods a contract allows: its type's list (Document 1 §3), else the contract's own signed method. */
export const paymentMethodsFor = (type?: ContractType, signed?: string) =>
  (type && CONTRACT_TERMS[type].paymentMethods) || (signed ? [signed] : ['Check', 'Bank transfer']);

/** DBL-CLT-010 lifecycle, in order. Expired / Renewed / Terminated are terminal states after Active. */
export const CONTRACT_LIFECYCLE: ContractStatus[] = ['Draft', 'Sent to Client', 'Signed', 'For Notarisation', 'Notarized', 'Active'];
export const CONTRACT_TERMINAL: ContractStatus[] = ['Expired', 'Renewed', 'Terminated'];

/** Legacy 'Printed' records map onto 'Sent to Client' in the stepper. */
export function lifecycleIndex(status: ContractStatus): number {
  if (status === 'Printed') return 1;
  if (CONTRACT_TERMINAL.includes(status)) return CONTRACT_LIFECYCLE.length;
  return CONTRACT_LIFECYCLE.indexOf(status);
}

export function validateContractDuration(type: ContractType, effective: string, expiry?: string): string | null {
  if (type === 'SPL') return null;
  if (!effective || !expiry) return 'Expiry date is required for this contract type.';
  const a = new Date(effective), b = new Date(expiry);
  if (b <= a) return 'Expiry date must be after the effective date.';
  if (type === 'LTL') {
    const oneYear = new Date(a); oneYear.setFullYear(oneYear.getFullYear() + 1);
    if (b < oneYear) return 'LTL (Class A) contracts must run at least 1 year.';
  }
  if (type === 'QLP') {
    const days = (b.getTime() - a.getTime()) / 86_400_000;
    const sixMonths = new Date(a); sixMonths.setMonth(sixMonths.getMonth() + 6);
    if (days < 10 || b > sixMonths) return 'QLP duration must be between 10 days and 6 months.';
  }
  return null;
}

/** Signed % change of a daily rate against the class template rate (0 when no template). */
export function rateVariancePct(rate: number, template?: number): number {
  if (!template) return 0;
  return Math.round(((rate - template) / template) * 10000) / 100;
}

/** Rate lines whose variance vs template exceeds the tolerance (absolute %) — these need approval. */
export function ratesAboveTolerance(rates: ContractRate[], template: ContractRate[], tolerancePct: number) {
  return rates.filter((r) => {
    const t = template.find((x) => x.equipmentType === r.equipmentType)?.dailyRate ?? r.templateRate;
    return Math.abs(rateVariancePct(r.dailyRate, t)) > tolerancePct;
  });
}

/** An Active contract whose expiry date is before today is Expired (DBL-CLT-010). SPL (no expiry) never expires. */
export function isContractExpired(c: { status: ContractStatus; expiryDate?: string }, today = new Date()): boolean {
  if (c.status !== 'Active' || !c.expiryDate) return false;
  return new Date(c.expiryDate + 'T23:59:59') < today;
}

/** Days until expiry (negative when past). Undefined for open-ended contracts. */
export function daysToExpiry(expiryDate?: string, today = new Date()): number | undefined {
  if (!expiryDate) return undefined;
  return Math.ceil((new Date(expiryDate + 'T23:59:59').getTime() - today.getTime()) / 86_400_000);
}

// ── Portal Contracts review (2026-11-11) ───────────────────────────────────
/** Minimum billing days per contract type when the contract does not set its own (proposed — Finance to confirm; QLP follows BR-12's 10-day minimum). */
export const MIN_BILLING_DAYS: Record<ContractType, number> = { LTL: 1, SPL: 1, QLP: 10 };
/** Calendar-month add on a YYYY-MM-DD date (end of month clamps: 31-Jan + 1 month = 28/29-Feb). */
export function addMonthsYmd(ymd: string, months: number) {
  const [y, m, d] = ymd.slice(0, 10).split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1 + months, 1));
  const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}-${String(Math.min(d, last)).padStart(2, '0')}`;
}
const dayIdx = (ymd: string) => Date.UTC(+ymd.slice(0, 4), +ymd.slice(5, 7) - 1, +ymd.slice(8, 10)) / 86_400_000;
/**
 * BR-15 pre-termination fee (proposed formula — Finance / Legal to confirm): if the contract ends inside its lock-in, the client pays the
 * daily rates of the units on hire for the lock-in days left, capped at `capDays`. Outside the lock-in there is no fee.
 */
export function preTerminationFee(p: { effectiveDate: string; lockInMonths: number; asOf: string; dailyTotal: number; capDays: number }) {
  const lockInEnd = p.lockInMonths > 0 ? addMonthsYmd(p.effectiveDate, p.lockInMonths) : undefined;
  const remainingDays = lockInEnd ? Math.max(0, dayIdx(lockInEnd) - dayIdx(p.asOf)) : 0;
  const chargeableDays = Math.min(remainingDays, p.capDays);
  return { lockInEnd, inLockIn: remainingDays > 0, remainingDays, chargeableDays, fee: Math.round(p.dailyTotal * chargeableDays * 100) / 100 };
}
/** DBL-CLT-011 renewal notices: 3, 2 and 1 month before the end date. */
export const renewalNoticeDates = (expiry: string) => [3, 2, 1].map((m) => ({ monthsBefore: m, date: addMonthsYmd(expiry, -m) }));
