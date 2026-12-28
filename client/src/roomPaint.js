// Both clients derive the same paint from the room's join order, even when
// two windows on one origin submit the same saved garage color.
export function roomPaint(players, playerId) {
  const index = players.findIndex(player => player.id === playerId);
  const color = players[index]?.color ?? '#d5fc51';
  if (index !== 1 || color.toLowerCase() !== players[0].color.toLowerCase()) return color;
  return color.toLowerCase() === '#e56d50' ? '#75bfe1' : '#e56d50';
}
