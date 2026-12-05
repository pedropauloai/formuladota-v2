/** Give the player the approach to the fight, not just the outcome. */
export function fightReplayStart(fight: { start: number }): number {
  return Math.max(0, fight.start - 5);
}

export function nextFightStart(fights: readonly { start: number }[], second: number): number | null {
  let next: number | null = null;
  for (const fight of fights) {
    const start = fightReplayStart(fight);
    if (start > second + 0.01 && (next === null || start < next)) next = start;
  }
  return next;
}
