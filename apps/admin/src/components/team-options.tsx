type TeamLike = { id: string; name: string; department_name?: string | null }

/** <option>s for a team picker, grouped under each team's department. */
export function TeamOptions({ teams }: { teams: TeamLike[] }) {
  const groups = new Map<string, TeamLike[]>()
  for (const t of teams) {
    const key = t.department_name ?? "Not in a department"
    groups.set(key, [...(groups.get(key) ?? []), t])
  }
  return (
    <>
      {[...groups.entries()].map(([dept, list]) => (
        <optgroup key={dept} label={dept}>
          {list.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </optgroup>
      ))}
    </>
  )
}
