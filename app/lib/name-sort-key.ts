export function computeNameSortKey(name: string): string {
  return name.normalize('NFC').toLowerCase().normalize('NFC');
}
