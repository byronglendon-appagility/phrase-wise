import { useEffect, useState, type ReactNode } from 'react';
import type { User } from 'firebase/auth';
import { initAuth, signOutUser } from './lib/firebase';
import SignIn from './screens/SignIn';

export default function App(): ReactNode {
  // undefined means "still checking", null means "signed out".
  const [user, setUser] = useState<User | null | undefined>(undefined);

  useEffect(() => initAuth(setUser), []);

  if (user === undefined) {
    return <p className="p-6 text-muted">Loading...</p>;
  }
  if (user === null) {
    return <SignIn />;
  }
  // The tab bar and screens arrive in the learning UI phase.
  return (
    <main className="mx-auto max-w-md space-y-4 p-6">
      <h1 className="text-2xl font-semibold">PhraseWise</h1>
      <p className="text-muted">Signed in. The phrase screens arrive in the next phase.</p>
      <button type="button" onClick={() => void signOutUser()} className="text-primary underline">
        Sign out
      </button>
    </main>
  );
}
