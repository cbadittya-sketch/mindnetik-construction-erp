import { pgTable, text, doublePrecision as num, integer, boolean, timestamp, jsonb, customType } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

const id = () => text('id').primaryKey().$defaultFn(() => crypto.randomUUID());
const ts = (n: string) => timestamp(n, { withTimezone: true });
const bytea = customType<{ data: Buffer }>({ dataType: () => 'bytea' });

export const users = pgTable('users', {
  id: id(), name: text('name').notNull(), email: text('email').notNull().unique(), passwordHash: text('password_hash').notNull(),
  role: text('role').notNull(), active: boolean('active').notNull().default(true), createdAt: ts('created_at').defaultNow().notNull(),
});

export const projects = pgTable('projects', {
  id: id(), code: text('code').notNull().unique(), name: text('name').notNull(), location: text('location').notNull(),
  floors: integer('floors').notNull(), gfa: num('gfa').notNull(), budget: num('budget').notNull(),
  startDate: ts('start_date').notNull(), endDate: ts('end_date').notNull(), createdAt: ts('created_at').defaultNow().notNull(),
});

export const boqs = pgTable('boqs', {
  id: id(), projectId: text('project_id').notNull().unique().references(() => projects.id, { onDelete: 'cascade' }),
  status: text('status').notNull().default('DRAFT'), revision: text('revision').notNull().default('Draft 1'),
  ohPct: num('oh_pct').notNull().default(8), ctPct: num('ct_pct').notNull().default(3), pfPct: num('pf_pct').notNull().default(10), vatPct: num('vat_pct').notNull().default(7.5),
});

export const bills = pgTable('bills', {
  id: id(), boqId: text('boq_id').notNull().references(() => boqs.id, { onDelete: 'cascade' }), no: integer('no').notNull(), name: text('name').notNull(),
  phase: text('phase').notNull(), released: boolean('released').notNull().default(false), budget: num('budget').notNull().default(0),
});

export const divisions = pgTable('divisions', {
  id: id(), billId: text('bill_id').notNull().references(() => bills.id, { onDelete: 'cascade' }), no: integer('no').notNull(), name: text('name').notNull(),
});

export const items = pgTable('items', {
  id: id(), divisionId: text('division_id').notNull().references(() => divisions.id, { onDelete: 'cascade' }),
  code: text('code').notNull(), sort: integer('sort').notNull(), subDivision: text('sub_division').notNull(), description: text('description').notNull(), unit: text('unit').notNull(),
  type: text('type').notNull().default('MEASURED'), qty: num('qty').notNull().default(0),
  material: num('material').notNull().default(0), wastagePct: num('wastage_pct').notNull().default(0), leadsPct: num('leads_pct').notNull().default(0),
  labour: num('labour').notNull().default(0), equipment: num('equipment').notNull().default(0), subcontract: num('subcontract').notNull().default(0),
  fixedRate: num('fixed_rate').notNull().default(0), refRate: num('ref_rate').notNull().default(0), specRef: text('spec_ref'), libraryCode: text('library_code'),
  executedQty: num('executed_qty').notNull().default(0),
});

export const takeoffs = pgTable('takeoffs', {
  id: id(), itemId: text('item_id').notNull().references(() => items.id, { onDelete: 'cascade' }), sort: integer('sort').notNull(), description: text('description').notNull(),
  nos: num('nos'), length: num('length'), width: num('width'), height: num('height'),
});

export const rateLibrary = pgTable('rate_library', {
  id: id(), code: text('code').notNull().unique(), source: text('source').notNull(), trade: text('trade').notNull(), description: text('description').notNull(), unit: text('unit').notNull(),
  material: num('material').notNull().default(0), wastagePct: num('wastage_pct').notNull().default(0), leadsPct: num('leads_pct').notNull().default(0),
  labour: num('labour').notNull().default(0), equipment: num('equipment').notNull().default(0), subcontract: num('subcontract').notNull().default(0), rate: num('rate').notNull(),
});

export const submissions = pgTable('submissions', {
  id: id(), no: text('no').notNull().unique(), boqId: text('boq_id').notNull().references(() => boqs.id, { onDelete: 'cascade' }), revision: text('revision').notNull(),
  value: num('value').notNull(), submittedBy: text('submitted_by').notNull(), submittedAt: ts('submitted_at').defaultNow().notNull(), status: text('status').notNull(),
});

export const approvalSteps = pgTable('approval_steps', {
  id: id(), submissionId: text('submission_id').notNull().references(() => submissions.id, { onDelete: 'cascade' }), seq: integer('seq').notNull(), role: text('role').notNull(),
  approver: text('approver'), status: text('status').notNull(), pendingSince: ts('pending_since'), actedAt: ts('acted_at'), comment: text('comment'),
});

export const boqVersions = pgTable('boq_versions', {
  id: id(), boqId: text('boq_id').notNull().references(() => boqs.id, { onDelete: 'cascade' }), revision: text('revision').notNull(), approvedAt: ts('approved_at').defaultNow().notNull(),
  approvedBy: text('approved_by').notNull(), total: num('total').notNull(), reason: text('reason').notNull(), snapshot: jsonb('snapshot').notNull(),
});

export const changeOrders = pgTable('change_orders', {
  id: id(), no: text('no').notNull().unique(), boqId: text('boq_id').notNull().references(() => boqs.id, { onDelete: 'cascade' }), itemId: text('item_id').notNull(),
  itemCode: text('item_code').notNull(), itemDesc: text('item_desc').notNull(), oldQty: num('old_qty').notNull(), newQty: num('new_qty').notNull(), oldRate: num('old_rate').notNull(), newRate: num('new_rate').notNull(),
  reason: text('reason').notNull(), status: text('status').notNull(), raisedBy: text('raised_by').notNull(), decidedBy: text('decided_by'), createdAt: ts('created_at').defaultNow().notNull(), decidedAt: ts('decided_at'),
});

export const audit = pgTable('audit_log', {
  id: id(), at: ts('at').defaultNow().notNull(), userName: text('user_name').notNull(), role: text('role').notNull(), projectId: text('project_id'), action: text('action').notNull(),
});

export const vendors = pgTable('vendors', { id: id(), name: text('name').notNull().unique(), category: text('category').notNull(), phone: text('phone').notNull() });

export const requisitions = pgTable('requisitions', {
  id: id(), no: text('no').notNull().unique(), projectId: text('project_id').notNull().references(() => projects.id, { onDelete: 'cascade' }),
  itemId: text('item_id').notNull().references(() => items.id, { onDelete: 'cascade' }), qty: num('qty').notNull(), purpose: text('purpose').notNull(),
  status: text('status').notNull(), note: text('note'), raisedBy: text('raised_by').notNull(), createdAt: ts('created_at').defaultNow().notNull(),
});

export const purchaseOrders = pgTable('purchase_orders', {
  id: id(), no: text('no').notNull().unique(), projectId: text('project_id').notNull().references(() => projects.id, { onDelete: 'cascade' }),
  vendorId: text('vendor_id').notNull().references(() => vendors.id), requisitionId: text('requisition_id').unique(),
  material: text('material').notNull(), unit: text('unit').notNull(), qty: num('qty').notNull(), rate: num('rate').notNull(), status: text('status').notNull(), createdAt: ts('created_at').defaultNow().notNull(),
});

export const goodsReceipts = pgTable('goods_receipts', {
  id: id(), no: text('no').notNull().unique(), poId: text('po_id').notNull().references(() => purchaseOrders.id, { onDelete: 'cascade' }), qty: num('qty').notNull(),
  receivedBy: text('received_by').notNull(), receivedAt: ts('received_at').defaultNow().notNull(),
});

export const stockIssues = pgTable('stock_issues', {
  id: id(), projectId: text('project_id').notNull(), material: text('material').notNull(), qty: num('qty').notNull(), issuedAt: ts('issued_at').defaultNow().notNull(), issuedBy: text('issued_by').notNull(),
});

export const vendorBills = pgTable('vendor_bills', {
  id: id(), no: text('no').notNull().unique(), poId: text('po_id').notNull().references(() => purchaseOrders.id, { onDelete: 'cascade' }), vendorId: text('vendor_id').notNull().references(() => vendors.id),
  amount: num('amount').notNull(), deduction: num('deduction').notNull(), status: text('status').notNull(), billDate: ts('bill_date').defaultNow().notNull(),
});

export const vendorPayments = pgTable('vendor_payments', {
  id: id(), no: text('no').notNull().unique(), billId: text('bill_id').notNull().references(() => vendorBills.id, { onDelete: 'cascade' }), amount: num('amount').notNull(), mode: text('mode').notNull(), paidAt: ts('paid_at').defaultNow().notNull(),
});

export const rfqs = pgTable('rfqs', {
  id: id(), no: text('no').notNull().unique(), projectId: text('project_id').notNull().references(() => projects.id, { onDelete: 'cascade' }), title: text('title').notNull(), status: text('status').notNull(), createdAt: ts('created_at').defaultNow().notNull(),
});
export const rfqLines = pgTable('rfq_lines', { id: id(), rfqId: text('rfq_id').notNull().references(() => rfqs.id, { onDelete: 'cascade' }), itemId: text('item_id').notNull().references(() => items.id, { onDelete: 'cascade' }), qty: num('qty').notNull() });
export const bids = pgTable('bids', { id: id(), rfqId: text('rfq_id').notNull().references(() => rfqs.id, { onDelete: 'cascade' }), lineId: text('line_id').notNull().references(() => rfqLines.id, { onDelete: 'cascade' }), vendorId: text('vendor_id').notNull().references(() => vendors.id), rate: num('rate').notNull() });
export const workOrders = pgTable('work_orders', { id: id(), no: text('no').notNull().unique(), rfqId: text('rfq_id').notNull().unique().references(() => rfqs.id, { onDelete: 'cascade' }), vendorId: text('vendor_id').notNull().references(() => vendors.id), value: num('value').notNull(), createdAt: ts('created_at').defaultNow().notNull() });

export const measurements = pgTable('measurements', {
  id: id(), no: text('no').notNull().unique(), projectId: text('project_id').notNull().references(() => projects.id, { onDelete: 'cascade' }),
  itemId: text('item_id').notNull().references(() => items.id, { onDelete: 'cascade' }), location: text('location').notNull(),
  nos: num('nos'), length: num('length'), width: num('width'), height: num('height'), qty: num('qty').notNull(),
  workDate: ts('work_date').notNull(), recordedAt: ts('recorded_at').defaultNow().notNull(), recordedBy: text('recorded_by').notNull(),
  status: text('status').notNull(), verifiedBy: text('verified_by'), photo: bytea('photo'), photoType: text('photo_type'),
});

export const raBills = pgTable('ra_bills', {
  id: id(), no: text('no').notNull(), projectId: text('project_id').notNull().references(() => projects.id, { onDelete: 'cascade' }), date: ts('date').defaultNow().notNull(),
  gross: num('gross').notNull(), retention: num('retention').notNull(), advance: num('advance').notNull(), ait: num('ait').notNull(), net: num('net').notNull(), certifiedBy: text('certified_by').notNull(), paidAt: ts('paid_at'),
});

export const accounts = pgTable('accounts', { code: text('code').primaryKey(), name: text('name').notNull(), group: text('group').notNull() });
export const vouchers = pgTable('vouchers', {
  id: id(), no: text('no').notNull().unique(), type: text('type').notNull(), date: ts('date').notNull(), narration: text('narration').notNull(), amount: num('amount').notNull(),
  projectId: text('project_id'), createdBy: text('created_by').notNull(),
});
export const voucherLines = pgTable('voucher_lines', {
  id: id(), voucherId: text('voucher_id').notNull().references(() => vouchers.id, { onDelete: 'cascade' }), accountCode: text('account_code').notNull().references(() => accounts.code),
  debit: num('debit').notNull().default(0), credit: num('credit').notNull().default(0),
});

export const leads = pgTable('leads', {
  id: id(), no: text('no').notNull().unique(), name: text('name').notNull(), phone: text('phone').notNull(), source: text('source').notNull(), interest: text('interest').notNull(),
  agent: text('agent').notNull(), status: text('status').notNull(), createdAt: ts('created_at').defaultNow().notNull(),
});
export const units = pgTable('units', { id: id(), code: text('code').notNull().unique(), project: text('project').notNull(), floor: integer('floor').notNull(), size: num('size').notNull(), price: num('price').notNull(), status: text('status').notNull() });
export const customers = pgTable('customers', { id: id(), code: text('code').notNull().unique(), name: text('name').notNull(), phone: text('phone').notNull() });
export const sales = pgTable('sales', {
  id: id(), no: text('no').notNull().unique(), customerId: text('customer_id').notNull().references(() => customers.id, { onDelete: 'cascade' }), unitId: text('unit_id').notNull().unique().references(() => units.id),
  date: ts('date').notNull(), value: num('value').notNull(), status: text('status').notNull(),
});
export const instalments = pgTable('instalments', {
  id: id(), saleId: text('sale_id').notNull().references(() => sales.id, { onDelete: 'cascade' }), seq: integer('seq').notNull(), label: text('label').notNull(), dueDate: ts('due_date').notNull(), amount: num('amount').notNull(), paidAt: ts('paid_at'),
});
export const cheques = pgTable('cheques', {
  id: id(), no: text('no').notNull(), bank: text('bank').notNull(), customerId: text('customer_id').notNull().references(() => customers.id, { onDelete: 'cascade' }), date: ts('date').notNull(), amount: num('amount').notNull(), status: text('status').notNull(),
});
export const employees = pgTable('employees', { id: id(), code: text('code').notNull().unique(), name: text('name').notNull(), designation: text('designation').notNull(), site: text('site').notNull(), salary: num('salary').notNull() });
export const attendance = pgTable('attendance', { id: id(), employeeId: text('employee_id').notNull().references(() => employees.id, { onDelete: 'cascade' }), date: text('date').notNull(), inAt: text('in_at'), status: text('status').notNull() });
export const leaves = pgTable('leaves', { id: id(), employeeId: text('employee_id').notNull().references(() => employees.id, { onDelete: 'cascade' }), type: text('type').notNull(), fromDate: ts('from_date').notNull(), toDate: ts('to_date').notNull(), status: text('status').notNull() });
export const payrollRuns = pgTable('payroll_runs', { id: id(), month: text('month').notNull().unique(), gross: num('gross').notNull(), deductions: num('deductions').notNull(), net: num('net').notNull(), runAt: ts('run_at').defaultNow().notNull(), runBy: text('run_by').notNull() });

export const projectsRel = relations(projects, ({ one }) => ({ boq: one(boqs, { fields: [projects.id], references: [boqs.projectId] }) }));
export const boqsRel = relations(boqs, ({ one, many }) => ({ project: one(projects, { fields: [boqs.projectId], references: [projects.id] }), bills: many(bills), submissions: many(submissions), versions: many(boqVersions), changes: many(changeOrders), comments: many(boqComments) }));
export const billsRel = relations(bills, ({ one, many }) => ({ boq: one(boqs, { fields: [bills.boqId], references: [boqs.id] }), divisions: many(divisions) }));
export const divisionsRel = relations(divisions, ({ one, many }) => ({ bill: one(bills, { fields: [divisions.billId], references: [bills.id] }), items: many(items) }));
export const itemsRel = relations(items, ({ one, many }) => ({ division: one(divisions, { fields: [items.divisionId], references: [divisions.id] }), takeoffs: many(takeoffs) }));
export const takeoffsRel = relations(takeoffs, ({ one }) => ({ item: one(items, { fields: [takeoffs.itemId], references: [items.id] }) }));
export const submissionsRel = relations(submissions, ({ one, many }) => ({ boq: one(boqs, { fields: [submissions.boqId], references: [boqs.id] }), steps: many(approvalSteps) }));
export const stepsRel = relations(approvalSteps, ({ one }) => ({ submission: one(submissions, { fields: [approvalSteps.submissionId], references: [submissions.id] }) }));
export const versionsRel = relations(boqVersions, ({ one }) => ({ boq: one(boqs, { fields: [boqVersions.boqId], references: [boqs.id] }) }));
export const changesRel = relations(changeOrders, ({ one }) => ({ boq: one(boqs, { fields: [changeOrders.boqId], references: [boqs.id] }) }));
export const boqComments = pgTable('boq_comments', { id: id(), boqId: text('boq_id').notNull().references(() => boqs.id, { onDelete: 'cascade' }), author: text('author').notNull(), text: text('text').notNull(), at: ts('at').defaultNow().notNull() });
export const commentsRel = relations(boqComments, ({ one }) => ({ boq: one(boqs, { fields: [boqComments.boqId], references: [boqs.id] }) }));
