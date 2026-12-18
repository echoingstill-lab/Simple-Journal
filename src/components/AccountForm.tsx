import { useState } from 'react';
import { cloud } from '../cloud';

export function AccountForm() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  return (
    <form className="flex flex-col gap-gutter-sm" onSubmit={async event => {
      event.preventDefault();
      if (!cloud || busy) return;
      setBusy(true);
      try {
        const { error } = await cloud.auth.signInWithOtp({
          email: email.trim(), options: { emailRedirectTo: location.origin + location.pathname },
        });
        setMessage(error?.message ?? 'Open the link in your email on this device to sign in.');
      } catch {
        setMessage('Could not send a link. Check your connection.');
      } finally {
        setBusy(false);
      }
    }}>
      <label>Use the same email on all your devices.
        <input type="email" autoComplete="email" required value={email}
          onChange={e => setEmail(e.target.value)} placeholder="you@example.com"
          className="w-full mt-2 rounded-md border bg-transparent p-2" />
      </label>
      <button disabled={busy} className="rounded-full py-2 bg-light-primary text-light-on-primary">
        {busy ? 'Sending…' : 'Email me a sign-in link'}
      </button>
      <p role="status">{message}</p>
    </form>
  );
}
