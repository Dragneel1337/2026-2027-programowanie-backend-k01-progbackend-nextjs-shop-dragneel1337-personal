export const PRODUCT_TYPES = ['cpu', 'gpu', 'ram', 'disk'] as const;
export type ProductType = (typeof PRODUCT_TYPES)[number];

export const TYPE_VALUES = ['all', ...PRODUCT_TYPES] as const;
export const STOCK_VALUES = ['all', 'available', 'unavailable'] as const;
export const SORT_VALUES = ['name', 'newest'] as const;

export type TypeFilter = (typeof TYPE_VALUES)[number];
export type StockFilter = (typeof STOCK_VALUES)[number];
export type SortOrder = (typeof SORT_VALUES)[number];

export type RawSearchParams = Record<string, string | string[] | undefined>;

export interface CatalogState {
  type: TypeFilter;
  stock: StockFilter;
  sort: SortOrder;
}

export interface CatalogQuery {
  state: CatalogState;
  warnings: string[];
}

export const DEFAULT_CATALOG_STATE: CatalogState = {
  type: 'all',
  stock: 'all',
  sort: 'name',
};

const LABELS: Record<keyof CatalogState, string> = {
  type: 'kategorii',
  stock: 'dostępności',
  sort: 'kolejności',
};

function readParam<T extends string>(
  raw: RawSearchParams,
  key: keyof CatalogState,
  allowed: readonly T[],
  fallback: T,
  warnings: string[],
): T {
  const value = raw[key];
  if (value === undefined) {
    return fallback;
  }
  if (typeof value === 'string' && (allowed as readonly string[]).includes(value)) {
    return value as T;
  }
  warnings.push(
    `Pominięto błędne ustawienie ${LABELS[key]} (parametr „${key}”) - użyto wartości domyślnej „${fallback}”.`,
  );
  return fallback;
}

export function parseCatalogSearchParams(raw: RawSearchParams): CatalogQuery {
  const warnings: string[] = [];
  const state: CatalogState = {
    type: readParam(raw, 'type', TYPE_VALUES, DEFAULT_CATALOG_STATE.type, warnings),
    stock: readParam(raw, 'stock', STOCK_VALUES, DEFAULT_CATALOG_STATE.stock, warnings),
    sort: readParam(raw, 'sort', SORT_VALUES, DEFAULT_CATALOG_STATE.sort, warnings),
  };
  return { state, warnings };
}

export function toRepositoryCriteria(state: CatalogState): {
  type?: ProductType;
  stock?: 'available' | 'unavailable';
  sort: SortOrder;
} {
  return {
    ...(state.type !== 'all' ? { type: state.type } : {}),
    ...(state.stock !== 'all' ? { stock: state.stock } : {}),
    sort: state.sort,
  };
}
