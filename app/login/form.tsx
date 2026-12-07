'use client';
import { useActionState, useState } from 'react';
import { login } from '@/app/actions/common';
const DEMO = [['Estimator', 'estimator'], ['Project Manager', 'pm'], ['Finance Controller', 'finance'], ['Director', 'director'], ['Procurement Officer', 'procurement'], ['Site Engineer', 'site'], ['Sales Manager', 'sales'], ['Accountant', 'accounts'], ['HR Officer', 'hr'], ['Admin', 'admin']];
export default function LoginForm({ demo }: { demo: boolean }) {
  const [st, act, pending] = useActionState(login, null as any); const [email, setEmail] = useState(demo ? 'estimator@demo.mindnetik.com' : '');
  return <form action={act}><span className="logo">M</span><h2 style={{ margin: '10px 0 0', fontSize: 24 }}>Welcome back</h2><p className="mu" style={{ margin: 0 }}>Sign in to your company workspace.</p>
    <label className="f">Email<input name="email" type="email" required value={email} onChange={e => setEmail(e.target.value)} autoComplete="username" /></label>
    <label className="f">Password<input name="password" type="password" required defaultValue={demo ? 'demo1234' : ''} autoComplete="current-password" /></label>
    {st?.error && <div className="note er">{st.error}</div>}
    <button className="p" disabled={pending} style={{ justifyContent: 'center', padding: 11 }}>{pending ? 'Signing in…' : 'Sign in'}</button>
    {demo && <div className="card" style={{ margin: 0 }}><div className="k" style={{ marginBottom: 6 }}>Demo accounts (password demo1234). Pick a role:</div><div className="row">{DEMO.map(([l, e]) => <button type="button" key={e} className="sm" onClick={() => setEmail(`${e}@demo.mindnetik.com`)}>{l}</button>)}</div></div>}
  </form>;
}
