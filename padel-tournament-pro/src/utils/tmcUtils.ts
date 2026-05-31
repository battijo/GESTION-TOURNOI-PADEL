export type EntryTarget = { type: 'match', matchId: string, slot: 1 | 2 } | { type: 'poule', pouleId: string };

export const getTargetBase = (N: number): number => {
  if (N <= 3) return N;
  if (N === 5 || N === 6) return 3;
  let p = 1;
  while (p * 2 <= N) p *= 2;
  return p;
};
