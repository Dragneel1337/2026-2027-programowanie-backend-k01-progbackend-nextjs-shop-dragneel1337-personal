import Form from 'next/form';
import Link from 'next/link';
import {
  SORT_VALUES,
  STOCK_VALUES,
  TYPE_VALUES,
  type CatalogState,
} from '../../lib/catalog-params';
import { TYPE_FILTER_LABELS } from '../../lib/format';

const STOCK_LABELS: Record<(typeof STOCK_VALUES)[number], string> = {
  all: 'Wszystkie',
  available: 'Dostępne',
  unavailable: 'Niedostępne',
};

const SORT_LABELS: Record<(typeof SORT_VALUES)[number], string> = {
  name: 'Nazwa (A-Z)',
  newest: 'Najnowsze',
};

export default function CatalogFilters({ state }: Readonly<{ state: CatalogState }>) {
  return (
    <Form
      key={`${state.type}|${state.stock}|${state.sort}`}
      action="/product-list"
      className="catalog-filters"
      aria-label="Filtry katalogu"
    >
      <div className="filter-field">
        <label htmlFor="filter-type">Kategoria</label>
        <select id="filter-type" name="type" defaultValue={state.type}>
          {TYPE_VALUES.map((value) => (
            <option key={value} value={value}>
              {TYPE_FILTER_LABELS[value]}
            </option>
          ))}
        </select>
      </div>
      <div className="filter-field">
        <label htmlFor="filter-stock">Dostępność</label>
        <select id="filter-stock" name="stock" defaultValue={state.stock}>
          {STOCK_VALUES.map((value) => (
            <option key={value} value={value}>
              {STOCK_LABELS[value]}
            </option>
          ))}
        </select>
      </div>
      <div className="filter-field">
        <label htmlFor="filter-sort">Kolejność</label>
        <select id="filter-sort" name="sort" defaultValue={state.sort}>
          {SORT_VALUES.map((value) => (
            <option key={value} value={value}>
              {SORT_LABELS[value]}
            </option>
          ))}
        </select>
      </div>
      <div className="filter-actions">
        <button type="submit">Zastosuj</button>
        <Link href="/product-list" className="filter-clear">
          Wyczyść filtry
        </Link>
      </div>
    </Form>
  );
}
