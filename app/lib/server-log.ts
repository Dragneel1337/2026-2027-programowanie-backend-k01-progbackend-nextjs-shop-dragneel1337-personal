const CONNECTION_STRING = /\b(?:postgres|postgresql):\/\/[^\s'"`]+/gi;
const MAX_MESSAGE_LENGTH = 300;

export interface ServerErrorEntry {
  operation: string;
  type: string;
  code?: string;
  message: string;
}

export function redactSecrets(text: string): string {
  return text.replace(CONNECTION_STRING, '[connection-string]');
}

export function describeServerError(operation: string, error: unknown): ServerErrorEntry {
  const type = error instanceof Error ? error.name : typeof error;
  const rawMessage = error instanceof Error ? error.message : String(error);
  const message = redactSecrets(rawMessage).replace(/\s+/g, ' ').trim().slice(0, MAX_MESSAGE_LENGTH);
  const code =
    typeof error === 'object' && error !== null && 'code' in error && typeof error.code === 'string'
      ? error.code
      : undefined;
  return code === undefined ? { operation, type, message } : { operation, type, code, message };
}

export function logServerError(operation: string, error: unknown): void {
  console.error('[server-error]', JSON.stringify(describeServerError(operation, error)));
}
