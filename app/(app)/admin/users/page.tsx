import { db, users } from '@/db';
import { requireUser } from '@/lib/auth';
import { can, ROLES, ROLE_LABEL } from '@/lib/rbac';
import { dt } from '@/lib/fmt';
import { Head, Note } from '@/components/ui';
import { Submit } from '@/components/client';
import { addUser, updateUser } from '@/app/actions/biz';
export default async function Users() { const u = await requireUser(); const rows = await db.select().from(users).orderBy(users.name); const admin = can(u.role, 'admin');
  return <><Head crumb="Admin › Users" title="Users" sub="People with access and their role." />
    {!admin && <Note tone="wa">Only an Admin can change users.</Note>}
    {admin && <details className="more card"><summary>+ Add user</summary><form action={addUser} className="inl" style={{ marginTop: 10 }}><label className="f">Name<input name="name" required /></label><label className="f">Email<input name="email" type="email" required /></label><label className="f">Role<select name="role">{ROLES.map(r => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select></label><label className="f">Password<input name="password" type="password" required minLength={8} /></label><Submit>Add</Submit></form></details>}
    <div className="tw"><table><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Created</th><th>{admin ? 'Change' : 'Status'}</th></tr></thead><tbody>{rows.map(x => <tr key={x.id}><td><b>{x.name}</b></td><td>{x.email}</td><td>{ROLE_LABEL[x.role]}</td><td>{dt(x.createdAt)}</td>
      <td>{admin ? <form action={updateUser.bind(null, x.id)} className="row"><select name="role" defaultValue={x.role} style={{ width: 170 }}>{ROLES.map(r => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select><label className="row sm"><input type="checkbox" name="active" defaultChecked={x.active} /> Active</label><input name="password" type="password" placeholder="New password" style={{ width: 130 }} /><Submit className="sm">Save</Submit></form> : x.active ? 'Active' : 'Inactive'}</td></tr>)}</tbody></table></div></>; }
