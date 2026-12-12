/** Rank only existing shortcuts; manual removals must not be undone by visit history. */
export function retainedShortcuts(
  active: readonly string[], visits: readonly string[], limit: number, protect: (id: string) => boolean,
): readonly string[] {
  if (!limit) return active
  const remaining = new Set(active)
  const recent = visits.filter(id => remaining.delete(id))
  return [...recent, ...remaining].filter((id, index) => index < limit || protect(id))
}
