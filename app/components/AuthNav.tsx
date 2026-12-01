import { connection } from 'next/server';
import { getCurrentSession } from '../lib/session';
import SignInButton from './SignInButton';
import SignOutButton from './SignOutButton';

export default async function AuthNav() {
  await connection();

  let userName: string | null;
  try {
    const session = await getCurrentSession();
    userName = session?.user.name ?? null;
  } catch (error) {
    console.error('Reading the session failed', error);
    return (
      <div id="auth-nav">
        <span className="auth-status">Logowanie chwilowo niedostępne</span>
      </div>
    );
  }

  if (userName === null) {
    return (
      <div id="auth-nav">
        <SignInButton />
      </div>
    );
  }

  return (
    <div id="auth-nav">
      <span className="auth-status">
        Zalogowano: <strong>{userName}</strong>
      </span>
      <SignOutButton />
    </div>
  );
}
