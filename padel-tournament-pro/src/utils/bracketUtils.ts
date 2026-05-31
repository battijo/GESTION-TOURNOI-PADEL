export const getNextPowerOfTwo = (n: number) => {
  if (n <= 2) return 2;
  let power = 1;
  while (power < n) power *= 2;
  return power;
};

export const getSeedPattern = (size: number): number[] => {
  if (size === 2) return [0, 1];
  const prev = getSeedPattern(size / 2);
  const result: number[] = [];
  prev.forEach(p => {
    result.push(p);
    result.push(size - 1 - p);
  });
  return result;
};
