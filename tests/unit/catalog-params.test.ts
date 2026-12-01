import { describe, expect, it } from 'vitest';
import { DEFAULT_CATALOG_STATE, parseCatalogSearchParams } from '@/app/lib/catalog-params';

describe('interpretacja parametrów katalogu', () => {
  it('akceptuje poprawną kombinację', () => {
    const { state, warnings } = parseCatalogSearchParams({
      type: 'gpu',
      stock: 'available',
      sort: 'newest',
    });
    expect(state).toEqual({ type: 'gpu', stock: 'available', sort: 'newest' });
    expect(warnings).toEqual([]);
  });

  it('dla braku wartości stosuje domyślne bez komunikatu', () => {
    const { state, warnings } = parseCatalogSearchParams({});
    expect(state).toEqual(DEFAULT_CATALOG_STATE);
    expect(warnings).toEqual([]);
  });

  it('dla nieznanej wartości stosuje domyślną i zgłasza komunikat', () => {
    const { state, warnings } = parseCatalogSearchParams({ type: 'monitor', sort: 'newest' });
    expect(state).toEqual({ type: 'all', stock: 'all', sort: 'newest' });
    expect(warnings).toHaveLength(1);
  });

  it('dla pustego tekstu stosuje domyślną i zgłasza komunikat', () => {
    const { state, warnings } = parseCatalogSearchParams({ stock: '' });
    expect(state.stock).toBe('all');
    expect(warnings).toHaveLength(1);
  });

  it('dla powtórzonego klucza stosuje domyślną, zgłasza komunikat i zachowuje pozostałe kryteria', () => {
    const { state, warnings } = parseCatalogSearchParams({ type: ['gpu', 'cpu'], sort: 'newest' });
    expect(state).toEqual({ type: 'all', stock: 'all', sort: 'newest' });
    expect(warnings).toHaveLength(1);
  });
});
