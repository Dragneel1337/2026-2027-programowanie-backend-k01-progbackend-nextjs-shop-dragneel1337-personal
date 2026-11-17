import type { ProductType } from './catalog-params';

const priceFormatter = new Intl.NumberFormat('pl-PL', {
  style: 'currency',
  currency: 'PLN',
});

const dateFormatter = new Intl.DateTimeFormat('pl-PL', {
  dateStyle: 'long',
  timeStyle: 'short',
  timeZone: 'UTC',
});

export function formatPrice(grosze: number): string {
  return priceFormatter.format(grosze / 100);
}

export function formatDate(iso: string): string {
  return `${dateFormatter.format(new Date(iso))} UTC`;
}

export const TYPE_LABELS: Record<ProductType, string> = {
  cpu: 'Procesor (cpu)',
  gpu: 'Karta graficzna (gpu)',
  ram: 'Pamięć RAM (ram)',
  disk: 'Dysk (disk)',
};

export const TYPE_FILTER_LABELS: Record<ProductType | 'all', string> = {
  all: 'Wszystkie kategorie',
  cpu: 'Procesory',
  gpu: 'Karty graficzne',
  ram: 'Pamięć RAM',
  disk: 'Dyski',
};

export function formatStock(amount: number): string {
  return amount > 0 ? `${amount} szt.` : 'Niedostępny';
}
