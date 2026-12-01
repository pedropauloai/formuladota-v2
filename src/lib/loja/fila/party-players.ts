// Quem aparece numa partida da party: o PPA, quem ele registrou na fila e quem o site reconheceu na party.

export function partyPlayerIds(ownerId: string | null, registered: readonly string[], recognized: readonly string[]): string[] {
  return [...new Set([...(ownerId ? [ownerId] : []), ...registered, ...recognized])];
}
