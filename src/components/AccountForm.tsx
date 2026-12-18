import { useEffect, useRef, useState } from 'react';
import { cloud } from '../cloud';

const field = 'mt-1 w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-transparent p-2 text-base';
const action = 'rounded-full px-4 py-2 bg-light-primary text-light-on-primary disabled:opacity-60';
const form = 'flex flex-col gap-gutter-sm text-sm';
const titles = { login: 'Sign in', register: 'Create account', recover: 'Send recovery link' };
type Mode = keyof typeof titles;

function Username({initial = ''}: {initial?: string}) {
  return <label>Username
    <input className={field} name="username" required autoComplete="username" autoCapitalize="none"
      spellCheck={false} pattern="[a-zA-Z0-9_]{3,24}" maxLength={24} defaultValue={initial}
      placeholder="3–24 letters, digits or _" title="Use 3–24 English letters, numbers or underscores." />
  </label>;
}

function Password({login = false}: {login?: boolean}) {
  return <label>{login ? 'Password' : 'New password'}
    <input type="password" className={field} name="password" required minLength={login ? 1 : 8}
      maxLength={256} autoComplete={login ? 'current-password' : 'new-password'}
      placeholder={login ? '' : 'At least 8 characters'} />
  </label>;
}

export function AccountForm() {
  const [mode, setMode] = useState<Mode>('login');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const login = mode === 'login';
  const [invalid, setInvalid] = useState('');
  const feedback = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    feedback.current?.scrollIntoView({ block: 'nearest' });
  }, [message, invalid]);
  const hint = (name: string, text: string) => invalid === name &&
    <p role="alert" className="font-medium text-red-700 dark:text-red-300">{text}</p>;
  return (
    <form key={mode} className={form} noValidate onInput={() => {
      setInvalid('');
      setMessage('');
    }} onSubmit={async event => {
      event.preventDefault();
      if (!cloud || busy) return;
      const bad = event.currentTarget.querySelector<HTMLInputElement>('input:invalid');
      if (bad) {
        setMessage('');
        setInvalid(bad.name);
        bad.focus();
        bad.scrollIntoView({ block: 'center' });
        return;
      }
      setInvalid('');
      const inputs = new FormData(event.currentTarget);
      const username = String(inputs.get('username')).trim().toLowerCase();
      const password = String(inputs.get('password'));
      const email = String(inputs.get('email')).trim();
      const redirectTo = location.origin + location.pathname;
      setBusy(true);
      setMessage('');
      try {
        if (login) {
          const { data, error } = await cloud.functions.invoke('journal-login', { body: { username, password } });
          if (error) {
            const status = error.context?.status;
            setMessage(status === 400 ? 'Check your username and password.' :
              status === 429 ? 'Too many attempts. Please try again later.' : 'Could not connect. Please try again.');
            return;
          }
          const result = await cloud.auth.setSession(data);
          if (result.error) setMessage('Please sign in again.');
        } else if (mode === 'register') {
          const { data, error } = await cloud.auth.signUp({
            email, password, options: { emailRedirectTo: redirectTo, data: { requested_username: username } },
          });
          // Supabase can return a successful response with no identities for a duplicate signup.
          if (error?.code === 'user_already_exists' || error?.code === 'email_exists' ||
              (!error && !data.session && data.user?.identities?.length === 0)) {
            setMode('login');
            setMessage('This email is already registered. Sign in with your username and password.\nNever set a username or password? Select “Forgot password?” below.');
          } else if (!error) {
            setMessage('Check your email to verify your account and confirm your username.');
          } else if (error.status === 429) {
            setMessage('Too many requests. Check your inbox and try again later.');
          } else if (!error.status || error.name === 'AuthRetryableFetchError') {
            setMessage('Could not confirm registration. Check your inbox and connection before trying again.');
          } else {
            setMessage(error.message || 'Could not create account. Please try again.');
          }
        } else {
          const { error } = await cloud.auth.resetPasswordForEmail(email, { redirectTo });
          setMessage(error?.message ?? 'If this email is registered, open the recovery link to set your password.');
        }
      } catch {
        setMessage('Check your connection and try again.');
      } finally { setBusy(false); }
    }}>
      {mode !== 'recover' && <Username />}
      {hint('username', 'Use 3–24 English letters, numbers or underscores. No spaces.')}
      {!login && <label>Email for verification and recovery
        <input className={field} name="email" type="email" required autoComplete="email" />
      </label>}
      {hint('email', 'Enter a valid email address, such as name@example.com.')}
      {mode !== 'recover' && <Password login={login} />}
      {hint('password', login ? 'Enter your password.' : 'Use at least 8 characters for your password.')}
      <button type="submit" className={action} disabled={busy}>{busy ? 'Please wait…' : titles[mode]}</button>
      {message && <p ref={feedback} role="status" className="whitespace-pre-line rounded-md border border-current p-3">{message}</p>}
      <div className="flex flex-wrap justify-between gap-2">
        {(login ? ['register', 'recover'] as const : mode === 'register' ? ['login', 'recover'] as const : ['login'] as const).map(next =>
          <button key={next} type="button" disabled={busy} className="underline underline-offset-4"
            onClick={() => { setMode(next); setMessage(''); setInvalid(''); }}>
            {next === 'recover' ? 'Forgot password?' : titles[next]}
          </button>)}
      </div>
    </form>
  );
}

export function AccountSettings({uid}: {uid: string}) {
  const [name, setName] = useState<string | null>(null);
  const [suggestion, setSuggestion] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  useEffect(() => {
    let active = true;
    void (async () => {
      const client = cloud!;
      const { data, error } = await client.from('journal_usernames').select('username').eq('owner', uid).maybeSingle();
      if (!active) return;
      if (error) { setMessage('Unable to load account settings. Please reconnect.'); return; }
      const requested = (await client.auth.getSession()).data.session?.user.user_metadata?.requested_username;
      if (!active) return;
      if (typeof requested === 'string') setSuggestion(requested);
      setName(data?.username ?? '');
    })();
    return () => { active = false; };
  }, [uid]);

  if (name === null) return <p role="status">{message || 'Loading account…'}</p>;
  return <form className={form} onSubmit={async event => {
    event.preventDefault();
    if (!cloud || busy) return;
    const node = event.currentTarget;
    const fields = new FormData(node);
    const username = name || String(fields.get('username')).trim().toLowerCase();
    const password = String(fields.get('password'));
    setBusy(true);
    setMessage('');
    try {
      if (!name) {
        const {error} = await cloud.from('journal_usernames').insert({username});
        if (error) {
          setMessage(error.code === '23505' ? 'Username unavailable. Choose another.' : 'Could not save username.');
          return;
        }
        setName(username);
      }
      if (!name && suggestion && !fields.has('password')) {
        setMessage('Username saved. Use the password you chose at registration.');
        return;
      }
      const {error} = await cloud.auth.updateUser({password});
      setMessage(error ? 'Username saved. ' + error.message : 'Password saved. Sign in with your username next time.');
      node.reset();
    } catch {
      setMessage('Check your connection and try again.');
    } finally { setBusy(false); }
  }}>
    {name ? <p>Username <strong>{name}</strong></p> : <Username initial={suggestion} />}
    {!name && suggestion ? <p>Confirm your username to finish registration.</p> : <Password />}
    <button className={action} disabled={busy}>{busy ? 'Saving…' : name ? 'Update password' :
      suggestion ? 'Confirm username' : 'Set username and password'}</button>
    {message && <p role="status">{message}</p>}
  </form>;
}
