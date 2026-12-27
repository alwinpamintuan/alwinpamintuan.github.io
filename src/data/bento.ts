const wideRows = [
  [7, 5],
  [4, 4, 4],
  [5, 7],
  [5, 4, 3],
];

export function packBento(projectCount: number): number[] {
  if (projectCount === 0) return [12];
  if (projectCount === 2) return [4, 4, 4];
  if (projectCount === 4) return [4, 8, 6, 3, 3];

  const spans = [4, 8];
  const cardCount = projectCount + 1; // Introduction and projects only.

  for (let row = 0; spans.length < cardCount; row++) {
    const remaining = cardCount - spans.length;
    if (remaining === 1) {
      spans.push(12);
      break;
    }

    const next = wideRows[row % wideRows.length]!;
    spans.push(...(remaining < next.length ? [6, 6] : next));
  }

  return spans;
}
