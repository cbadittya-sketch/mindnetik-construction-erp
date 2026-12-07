export const NAV: { g: string; icon: string; items: [string, string][] }[] = [
  { g: '', icon: '', items: [['/', 'Dashboard'], ['/inbox', 'My queue']] },
  { g: 'Construction', icon: 'con', items: [['/projects', 'Projects'], ['/boq', 'BOQ and estimation'], ['/boq/submissions', 'BOQ submissions'], ['/boq/changes', 'Change orders'], ['/rates', 'Rate library'], ['/site', 'Site measurement book'], ['/subcontracts', 'Subcontract RFQs'], ['/billing', 'RA billing'], ['/controls', 'Project controls']] },
  { g: 'Sales and CRM', icon: 'sales', items: [['/sales/leads', 'Leads'], ['/sales/customers', 'Customers'], ['/sales/sales', 'Sales'], ['/sales/collections', 'Collections'], ['/sales/cheques', 'Cheques']] },
  { g: 'Properties', icon: 'props', items: [['/sales/units', 'Units']] },
  { g: 'Procurement', icon: 'proc', items: [['/procurement/requisitions', 'Requisitions'], ['/procurement/orders', 'Purchase orders'], ['/procurement/receipts', 'Goods receipts'], ['/procurement/stock', 'Stock'], ['/procurement/bills', 'Vendor bills'], ['/procurement/payments', 'Vendor payments'], ['/procurement/vendors', 'Vendors']] },
  { g: 'Accounting', icon: 'acc', items: [['/accounts/vouchers', 'Vouchers'], ['/accounts/chart', 'Chart of accounts'], ['/accounts/trial-balance', 'Trial balance']] },
  { g: 'HR and payroll', icon: 'hr', items: [['/hr/employees', 'Employees'], ['/hr/attendance', 'Attendance'], ['/hr/leave', 'Leave'], ['/hr/payroll', 'Payroll']] },
  { g: 'Reports', icon: 'rep', items: [['/reports', 'Report catalog']] },
  { g: 'Admin', icon: 'admin', items: [['/admin/users', 'Users'], ['/admin/roles', 'Roles and permissions'], ['/admin/audit', 'Audit log']] },
];
export const crumbFor = (path: string) => { for (const n of NAV) for (const [h, t] of n.items) if (h !== '/' && (path === h || path.startsWith(h + '/'))) return [n.g, t]; return ['', 'Dashboard']; };
