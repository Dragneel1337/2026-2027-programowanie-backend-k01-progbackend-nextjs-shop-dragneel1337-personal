import { connection } from 'next/server';
import { logServerError } from '../lib/server-log';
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
    logServerError('auth.getSession', error);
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
