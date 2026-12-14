import { useState, type ReactNode } from 'react';
import BrandWordmark from '../components/BrandWordmark';
import ErrorNote from '../components/ErrorNote';
import { brand } from '../lib/brand';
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
      <h1>
        <BrandWordmark className="mx-auto w-64 max-w-full" />
      </h1>
      <div className="space-y-2 text-center">
        <p className="text-lg font-medium">{brand.tagline}</p>
        <p className="text-muted">{brand.signInBlurb}</p>
      </div>
      <button
        type="button"
        onClick={handleSignIn}
        disabled={busy}
        className="min-h-12 rounded-lg bg-primary px-4 py-3 font-medium text-on-primary disabled:bg-surface-sunk disabled:text-muted"
      >
        {busy ? 'Signing in...' : 'Sign in with Google'}
      </button>
      {failed && <ErrorNote>Sign-in did not work. Please try again.</ErrorNote>}
      {/* A plain page outside the app, opened in a new tab so an installed app is never left on it with no way back. */}
      <a href="/privacy.html" target="_blank" rel="noopener" className="text-center text-sm text-muted underline">
        Privacy policy
      </a>
    </main>
  );
}
