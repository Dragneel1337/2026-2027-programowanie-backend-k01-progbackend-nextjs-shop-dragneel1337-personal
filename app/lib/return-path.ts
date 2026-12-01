export const DEFAULT_RETURN_PATH = '/basket';

const ALLOWED_RETURN_PATH = /^\/(?:basket|about|order-history|product-list(?:\/[1-9][0-9]{0,9})?)?$/;

export function safeReturnPath(raw: unknown, fallback: string = DEFAULT_RETURN_PATH): string {
  if (typeof raw !== 'string') {
    return fallback;
  }
  return ALLOWED_RETURN_PATH.test(raw) ? raw : fallback;
}
