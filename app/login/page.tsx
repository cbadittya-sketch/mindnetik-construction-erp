import LoginForm from './form';
export default function Login() {
  const demo = process.env.DEMO_MODE === 'true';
  return <div className="login"><div className="art"><svg viewBox="0 0 400 500" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs><linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1b2563" /><stop offset="1" stopColor="#4a63e8" /></linearGradient><pattern id="wn" width="22" height="26" patternUnits="userSpaceOnUse"><rect x="5" y="6" width="12" height="14" rx="1" fill="#fff" opacity=".2" /></pattern></defs><rect width="400" height="500" fill="url(#sk)" /><rect x="20" y="260" width="100" height="240" fill="#26327a" /><rect x="20" y="260" width="100" height="240" fill="url(#wn)" /><rect x="140" y="120" width="120" height="380" fill="#18205a" /><rect x="140" y="120" width="120" height="380" fill="url(#wn)" /><rect x="280" y="210" width="100" height="290" fill="#26327a" /><rect x="280" y="210" width="100" height="290" fill="url(#wn)" /><path d="M310 210V50M230 62h160M310 50l-80 12M350 62v46" stroke="#ffd24a" strokeWidth="4" fill="none" /><rect x="342" y="108" width="16" height="12" fill="#ffd24a" /></svg>
    <div className="cap"><b>Mindnetik Construction ERP</b><span className="mu">BOQ to billing for builders and developers.</span></div></div>
    <LoginForm demo={demo} /></div>;
}
