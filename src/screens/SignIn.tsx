import { useState, type ReactNode } from 'react';
import { signInWithGoogle } from '../lib/firebase';

export default function SignIn(): ReactNode {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function handleSignIn(): Promise<void> {
    setBusy(true);
    setFailed(false);
    try {
      await signInWithGoogle();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-6 p-6">
      <h1 className="text-3xl font-semibold">Da Govorit</h1>
      <p className="text-muted">Learn to say it in Russian and German, with natural audio.</p>
      <button
        type="button"
        onClick={handleSignIn}
        disabled={busy}
        className="rounded-lg bg-primary px-4 py-3 font-medium text-on-primary disabled:opacity-60"
      >
        {busy ? 'Signing in...' : 'Sign in with Google'}
      </button>
      {failed && <p className="text-error">Sign-in did not work. Please try again.</p>}
      {/* A plain page outside the app, opened in a new tab so an installed app is never left on it with no way back. */}
      <a href="/privacy.html" target="_blank" rel="noopener" className="text-sm text-muted underline">
        Privacy policy
      </a>
    </main>
  );
}
