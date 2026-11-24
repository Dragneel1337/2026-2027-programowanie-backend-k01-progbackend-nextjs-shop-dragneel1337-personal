import { describe, expect, it } from 'vitest';
import { createPrismaProductRepository } from '../../app/lib/prisma-product-repository';
import { createPrisma, resolveTestDatabase, withDatabaseName } from './helpers';

describe('niedostepna baza', () => {
  const database = resolveTestDatabase();
  const unreachable = new URL(database.url);
  unreachable.port = '1';

  it('odrzuca Promise zamiast zwracac pusty wynik', async () => {
    const prisma = createPrisma(unreachable.toString());
    try {
      const repository = createPrismaProductRepository(prisma);
      await expect(repository.getProducts({ sort: 'name' })).rejects.toThrow();
    } finally {
      await prisma.$disconnect();
    }
  });

  it('odrzuca Promise zamiast zwracac null dla poprawnego ID', async () => {
    const prisma = createPrisma(unreachable.toString());
    try {
      const repository = createPrismaProductRepository(prisma);
      await expect(repository.getProductById(1)).rejects.toThrow();
    } finally {
      await prisma.$disconnect();
    }
  });

  it('odrzuca Promise takze dla nieistniejacej bazy na dzialajacym serwerze', async () => {
    const prisma = createPrisma(withDatabaseName(database.url, 'nie_istnieje_test'));
    try {
      const repository = createPrismaProductRepository(prisma);
      await expect(repository.getProductById(1)).rejects.toThrow();
    } finally {
      await prisma.$disconnect();
    }
  });
});
