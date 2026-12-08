export interface DatabaseTarget {
  host: string;
  port: string;
  database: string;
  user: string;
  sslmode: string;
  pooled: boolean;
  masked: string;
}

export function describeTarget(connectionString: string): DatabaseTarget {
  const url = new URL(connectionString);
  if (url.protocol !== 'postgres:' && url.protocol !== 'postgresql:') {
    throw new Error('DATABASE_URL must use the postgres:// or postgresql:// scheme');
  }
  const host = url.hostname;
  const port = url.port === '' ? '5432' : url.port;
  const database = decodeURIComponent(url.pathname.replace(/^\//, ''));
  const user = decodeURIComponent(url.username);
  const sslmode = url.searchParams.get('sslmode') ?? '(brak)';
  const password = url.password === '' ? '' : ':***';
  return {
    host,
    port,
    database,
    user,
    sslmode,
    pooled: host.includes('-pooler'),
    masked: `${url.protocol}//${user}${password}@${host}:${port}/${database}?sslmode=${sslmode}`,
  };
}
