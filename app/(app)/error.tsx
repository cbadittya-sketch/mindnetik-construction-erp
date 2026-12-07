'use client';
export default function Err({ error, reset }: { error: Error; reset: () => void }) {
  return <div className="card" style={{ maxWidth: 560 }}><h3>That didn't work</h3><p>{error.message || 'Something went wrong.'}</p><div className="row"><button onClick={() => reset()}>Try again</button><button onClick={() => history.back()}>Go back</button></div></div>;
}
