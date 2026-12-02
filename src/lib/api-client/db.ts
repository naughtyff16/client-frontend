import type {
  Accreditation,
  AppNotification,
  Asset,
  AuditEvent,
  Branch,
  CashBond,
  Chassis,
  Client,
  CollectionCase,
  Contract,
  Eir,
  EquipmentType,
  Ewa,
  Ewallet,
  GateOverride,
  EwalletTxn,
  GatePass,
  HoldEvent,
  Invoice,
  JobOrder,
  LateEncoding,
  Memo,
  NotificationRule,
  ParkFixRecord,
  Part,
  PaymentRequest,
  PurchaseOrder,
  PurchaseRequest,
  Receipt,
  ReceivingReport,
  Registration,
  RescueRequest,
  SalesActivity,
  SettingDef,
  Warehouse,
  RateCardRow,
  MasterListItem,
  StockBalance,
  StockTxn,
  TopupRequest,
  User,
  Vendor,
  VendorInvoice,
  WorkflowInstance,
  Grants,
  UnitRequest,
  ClientFeedback,
  ReturnRequest,
  PaymentAdvice,
  InvoiceDispute,
  ContractRequest,
} from "../shared";
import { buildSeed } from "./seed";

// In-browser mock "database". Replaced by the real REST API (docs/07) — pages only talk to ./api.ts.
export interface Db {
  version: number;
  branches: Branch[];
  equipmentTypes: EquipmentType[];
  users: (User & {
    password: string;
    failed: number;
    lockedUntil?: string;
    overrides?: Grants;
  })[];
  clients: Client[];
  accreditations: Accreditation[];
  contracts: Contract[];
  cashBonds: CashBond[];
  salesActivities: SalesActivity[];
  chassis: Chassis[];
  assets: Asset[];
  ewas: Ewa[];
  gatePasses: GatePass[];
  eirs: Eir[];
  lateEncodings: LateEncoding[];
  jobOrders: JobOrder[];
  rescues: RescueRequest[];
  parts: Part[];
  stock: StockBalance[];
  stockTxns: StockTxn[];
  vendors: Vendor[];
  prs: PurchaseRequest[];
  pos: PurchaseOrder[];
  rrs: ReceivingReport[];
  vendorInvoices: VendorInvoice[];
  paymentRequests: PaymentRequest[];
  invoices: Invoice[];
  receipts: Receipt[];
  memos: Memo[];
  holdEvents: HoldEvent[];
  collections: CollectionCase[];
  ewallets: Ewallet[];
  ewalletTxns: EwalletTxn[];
  topups: TopupRequest[];
  registrations: Registration[];
  workflows: WorkflowInstance[];
  notificationRules: NotificationRule[];
  notifications: AppNotification[];
  audit: AuditEvent[];
  settings: SettingDef[];
  parkFix: ParkFixRecord[];
  crossBranchCodes: {
    code: string;
    chassisNo: string;
    toBranch: string;
    used: boolean;
    expiresAt: string;
  }[];
  unitRequests?: UnitRequest[];
  feedback?: ClientFeedback[]; // portal review 1.1 (optional so older saved DBs keep loading)
  seq: Record<string, number>;
  gateOverrides?: GateOverride[]; // DBL-CNC-001 (optional so persisted v4 DBs keep loading)
  warehouses?: Warehouse[];
  rateCards?: RateCardRow[];
  masterLists?: MasterListItem[]; // SUP-06 (optional; backfilled by api.admin)
  /** Portal sign-in review: password-reset links (token, expiry, single use). */
  passwordResets?: PasswordReset[];
  /** Portal sign-in review: "Request portal access" submissions (client or vendor) with their supporting documents. */
  accessRequests?: AccessRequest[];
  /** Portal dashboard review: client return requests for on-hire units. */
  returnRequests?: ReturnRequest[];
  /** Portal invoice review: proof of payment sent by the client, and invoice disputes. */
  paymentAdvices?: PaymentAdvice[];
  invoiceDisputes?: InvoiceDispute[];
  /** Portal Contracts review: renewal / amendment / termination requests. */
  contractRequests?: ContractRequest[];
  /** Client Portal Document 3 point 6 (proposal): portal registration invitations sent by the Account Executive handling the account. */
  portalInvites?: PortalInvite[];
}

export interface PortalInvite {
  token: string;
  email: string;
  firstName: string;
  lastName: string;
  companyName: string;
  /** Set when the invitation adds a user to an existing client; empty for a new company. */
  clientCode?: string;
  /** The Account Executive who sent it — the account's default AE. */
  aeUserId: string;
  createdAt: string;
  expiresAt: string;
  usedAt?: string;
  cancelledAt?: string;
  /** The access request (new company) created from it. */
  reference?: string;
  notices: AccessNotice[];
}

export interface PasswordReset {
  token: string;
  userId: string;
  createdAt: string;
  expiresAt: string;
  usedAt?: string;
}
export interface AccessRequest {
  reference: string;
  accountType: "client" | "vendor";
  subjectId: string;
  companyName: string;
  tin: string;
  branchCode: string;
  address: string;
  contactName: string;
  email: string;
  phone: string;
  documents: string[];
  /** Client decision Q17: supplier details needed for check preparation (vendor requests only). */
  supplier?: { payeeName: string; vatStatus: "VAT-registered" | "Non-VAT"; supplierType: string };
  submittedAt: string;
  status: "Submitted" | "Approved" | "Rejected";
  reviewer: string;
  /** Timeline 2 review: AE one-click approval link (single use, expires), decision, and every notice sent with its delivery state. */
  approvalToken?: string;
  approvalExpiresAt?: string;
  reviewerUserId?: string;
  /** Client Portal Document 2 D-06: one single-use approval link per Account Executive (every AE, regardless of branch); the first decision completes the request. */
  approvalTokens?: { token: string; userId: string }[];
  decidedAt?: string;
  decidedBy?: string;
  decisionReason?: string;
  billingName?: string;
  notices?: AccessNotice[];
}
export interface AccessNotice {
  at: string;
  audience: "Account Executive" | "Procurement" | "Applicant";
  channel: "Email" | "In-app";
  to: string;
  subject: string;
  link?: string;
  status: "Sent" | "Queued" | "Failed";
}

const KEY = "delbros.mockdb.v4";
export const DB_VERSION = 30; // 2026-12-02: Designer Fix List — EWA + 11-digit numbers on the seeded EWAs (M01), Delbros bond amounts (M03), credit memo numbers on e-wallet corrections (M04), top-up sample dates (N04). Was 29 (2026-12-01): second round of Delbros answers — Q14 EWA / rescue recipients (rules N08 / N13 and the seeded email logs), C07 / C08 / C09 settings decided. Was 28 (2026-11-27): Delbros answers to the Client Decisions — settings Q08 / Q09 / Q10 decided. Was 27 (2026-11-26, recheck of the six priority points): the EWA00000000781 email log lists every GAT-002 recipient. Was 26: Designer Fix List — P22 notices, Manila-day seed dates, RES-005 rescue notices. Was 25 (2026-11-25): checklist recheck against the BRD — DWLCI invoice numbers, contract billing cycles follow the client. Was 24: Client Portal Document 3 — receipt date entered by staff, staff-entered termination fee, AE registration invitations. Was 23: Client Portal Document 2 — EWA+11-digit codes, second AE, ₱10,000 low-balance notice. Was 22: Client Portal Document 1 — Monday–Sunday weeks, billable days from the day after Gate Out, per-type contract terms, chassis OR/CR copies, low-balance email log; reloads the mock DB once. Was 21 (2026-11-16): Timeline 3 review — every ABC hire day invoiced (earlier weekly invoices, paid), INV-MNL-00001119 on the acknowledgment basis, TU fixtures coherent, Tire Pro partial delivery; reloads the mock DB once
// v20 (2026-11-12): Timeline 2 review — invoices from actual hire lines, gate passes in date order, EWA00000000765 / RSC-000040 audit, pending extension, rescue notices, bond outcomes; reloads the mock DB once
// v19 (2026-11-11): portal Contracts review — entitlement for every type, rate history, ABC expired / terminated contracts, branches covered = enabled branches
// v18 (same day): 2026-11-11: portal Invoices / E-wallet / top-up review — missing weekly lease invoice, CM-000010 applied, INV-MNL-00001118 tied to its Gate In, e-wallet reversal pair, a rejected top-up, Metro Container portal user with a refundable bond; reloads the mock DB once
// v17 (same day): 2026-11-11: portal EWA list / Rescue review — extension history, a partly released EWA, RSC-000042 dispatched, RSC-000020 / RSC-000040 data fixes; reloads the mock DB once
// v16 (same day): 2026-11-11: portal New EWA review — EWA email log, pickup time and remarks on EWA00000000781; reloads the mock DB once
// v15 (same day): 2026-11-11: portal dashboard review — FRS gate-pass numbers, a cross-branch return, client notifications; reloads the mock DB once
// v14 (same day): portal sign-in review — demo accounts for locked / inactive / not-accredited / Allow Online off / vendor states

function load(): Db {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Db;
      if (parsed.version === DB_VERSION) return parsed;
    }
  } catch {
    /* storage unavailable — fall back to fresh seed */
  }
  return freshSeed();
}

// Stamp the current DB_VERSION so a saved DB is reused on the next load (seed.ts must not carry its own number).
const freshSeed = (): Db => ({ ...buildSeed(), version: DB_VERSION });

export const db: Db = load();

export function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(db));
  } catch {
    /* ignore quota/private mode */
  }
}

export function resetDb() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
  Object.assign(db, freshSeed());
}

export function nextNo(docType: string, prefix: string, pad = 6) {
  db.seq[docType] = (db.seq[docType] ?? 0) + 1;
  return `${prefix}${String(db.seq[docType]).padStart(pad, "0")}`;
}

export const uid = () =>
  Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
