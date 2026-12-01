import 'server-only';
import { headers } from 'next/headers';
import { getAuth } from './auth';

export async function getCurrentSession() {
  return getAuth().api.getSession({
    headers: await headers(),
  });
}

export async function getCurrentUserId(): Promise<string | null> {
  const session = await getCurrentSession();
  return session?.user.id ?? null;
}
