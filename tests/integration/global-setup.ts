import { recreateDatabase, resolveTestDatabase, runMigrateDeploy } from './helpers';

export default async function setup(): Promise<void> {
  const database = resolveTestDatabase();
  await recreateDatabase(database.adminUrl, database.name);
  runMigrateDeploy(database.url);
}
