import 'dotenv/config';
import { betterAuth } from 'better-auth';
import { createAuthOptions } from './app/lib/auth-options';

export const auth = betterAuth(createAuthOptions());
