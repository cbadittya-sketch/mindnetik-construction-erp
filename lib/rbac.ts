export const ROLES = ['ESTIMATOR','PROJECT_MANAGER','FINANCE_CONTROLLER','DIRECTOR','PROCUREMENT_OFFICER','SITE_ENGINEER','SALES_MANAGER','ACCOUNTANT','HR_OFFICER','ADMIN'] as const;
export type Role = typeof ROLES[number];
export const ROLE_LABEL: Record<string,string> = { ESTIMATOR:'Estimator', PROJECT_MANAGER:'Project Manager', FINANCE_CONTROLLER:'Finance Controller', DIRECTOR:'Director', PROCUREMENT_OFFICER:'Procurement Officer', SITE_ENGINEER:'Site Engineer', SALES_MANAGER:'Sales Manager', ACCOUNTANT:'Accountant', HR_OFFICER:'HR Officer', ADMIN:'Admin' };
export const PERMS: Record<string,{label:string,roles:string[]}> = {
  'boq.edit':{label:'Create and edit BOQ (draft only)',roles:['ESTIMATOR']},
  'boq.submit':{label:'Submit BOQ for approval',roles:['ESTIMATOR']},
  'boq.approve':{label:'Approve BOQ at own step of the approval matrix',roles:['PROJECT_MANAGER','FINANCE_CONTROLLER','DIRECTOR']},
  'rates.manage':{label:'Maintain rate library and import schedules',roles:['ESTIMATOR']},
  'phase.release':{label:'Release a bill or phase for spending',roles:['PROJECT_MANAGER']},
  'co.raise':{label:'Raise change orders',roles:['ESTIMATOR','PROJECT_MANAGER']},
  'co.approve':{label:'Approve change orders',roles:['PROJECT_MANAGER']},
  'req.raise':{label:'Raise material requisitions',roles:['SITE_ENGINEER','PROJECT_MANAGER','PROCUREMENT_OFFICER']},
  'req.approve':{label:'Approve requisitions',roles:['PROJECT_MANAGER','PROCUREMENT_OFFICER']},
  'po.manage':{label:'Create purchase orders, RFQs and work orders',roles:['PROCUREMENT_OFFICER']},
  'grn.create':{label:'Receive goods at site',roles:['SITE_ENGINEER','PROCUREMENT_OFFICER']},
  'bill.manage':{label:'Enter vendor bills',roles:['PROCUREMENT_OFFICER','ACCOUNTANT']},
  'pay.manage':{label:'Pay vendors',roles:['FINANCE_CONTROLLER','ACCOUNTANT']},
  'mb.create':{label:'Record site measurements',roles:['SITE_ENGINEER']},
  'mb.verify':{label:'Verify site measurements',roles:['PROJECT_MANAGER']},
  'ra.certify':{label:'Certify RA bills',roles:['FINANCE_CONTROLLER']},
  'sales.manage':{label:'Leads, customers, sales and collections',roles:['SALES_MANAGER','ACCOUNTANT']},
  'acc.manage':{label:'Vouchers and accounts',roles:['ACCOUNTANT','FINANCE_CONTROLLER']},
  'hr.manage':{label:'Employees, leave and payroll',roles:['HR_OFFICER']},
  'admin':{label:'Users, roles and settings',roles:[]},
};
export const can = (role: string, perm: string) => role === 'ADMIN' || !!PERMS[perm]?.roles.includes(role);
