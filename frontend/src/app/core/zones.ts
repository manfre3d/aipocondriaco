export interface Zone {
  name: string;
  from: number;
  to: number;
  color: string;
  labelColor: string;
}

export const ZONES: readonly Zone[] = [
  { name: 'Spacciato', from: 0, to: 25, color: 'var(--vermiglio)', labelColor: 'var(--avorio)' },
  { name: 'Cagionevole', from: 25, to: 50, color: 'var(--senape)', labelColor: 'var(--prussia)' },
  { name: 'Pallido', from: 50, to: 75, color: 'var(--avorio)', labelColor: 'var(--prussia)' },
  { name: 'Florido', from: 75, to: 100, color: 'var(--azzurro)', labelColor: 'var(--prussia)' },
];

export function zoneFor(score: number): Zone {
  return ZONES.find((zone) => score < zone.to) ?? ZONES[ZONES.length - 1];
}
