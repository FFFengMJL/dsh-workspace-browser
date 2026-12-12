import { sessionRowTitle, type SessionRecord, type WorkspaceRecord } from './logic.js'
import { createWorkspaceSearchIndex, normalizeSearchText, searchTerms } from './workspaceSearch.js'

interface QuickEntry {
  kind: 'workspace' | 'session'
  id: string
  key: string
  label: string
  detail: string
  fields: readonly string[]
}

/** The caller controls visibility. Never recover an excluded session from a visit. */
export function buildQuickIndex(workspaces: readonly WorkspaceRecord[], sessions: readonly SessionRecord[]): QuickEntry[] {
  const owners = new Map<string, QuickEntry>()
  const rows: QuickEntry[] = []
  for (const w of createWorkspaceSearchIndex(workspaces)) {
    const id = w.workspace.workspaceId
    const row: QuickEntry = {
      kind: 'workspace', id, key: `w:${id}`, label: w.name, detail: w.workspace.path,
      fields: [w.title, w.pinyin, w.initials, w.path],
    }
    rows.push(row)
    for (const sessionId of w.workspace.sessionIds) {
      if (!owners.has(sessionId)) owners.set(sessionId, row)
    }
  }
  // Use precisely the picker's title transliteration; paths stay literal.
  const titles = createWorkspaceSearchIndex(sessions.map(session => ({
    workspaceId: session.id, title: sessionRowTitle(session), path: '', sessionIds: [],
  })))
  sessions.forEach(({ id, displayTitle }, i) => {
    const owner = owners.get(id)
    const title = titles[i]
    rows.push({
      kind: 'session', id, key: `s:${id}`, label: title.name,
      detail: owner ? `${owner.label} · ${owner.detail}` : '未分组',
      fields: [title.title, title.pinyin, title.initials, normalizeSearchText(displayTitle), normalizeSearchText(id), ...owner?.fields ?? []],
    })
  })
  return rows
}

/** Direct name hits before owner/path matches. Stable ties keep the input order. */
export function quickResults(index: readonly QuickEntry[], visits: readonly string[], query: string): QuickEntry[] {
  const terms = searchTerms(query)
  const recent = new Map(visits.map((id, i) => [id, i]))
  const rank = (row: QuickEntry) => row.kind === 'session' ? recent.get(row.id) ?? Infinity : Infinity
  if (!terms.length) return [...index].sort((a, b) => rank(a) - rank(b))
  const matches = index.filter(row => terms.every(term => row.fields.some(field => field.includes(term)
    || (term.includes('ü') && field.includes(term.replace(/ü/g, 'v'))))))
  const name = normalizeSearchText(query)
  const compact = name.replace(/ü/g, 'v')
  const score = (row: QuickEntry) => {
    const [title, pinyin, initials] = row.fields
    if (title === name || pinyin === compact || initials === compact) return 0
    if (title.startsWith(name) || pinyin.startsWith(compact) || initials.startsWith(compact)) return 1
    return terms.every(term => title.includes(term) || pinyin.includes(term.replace(/ü/g, 'v'))
      || initials.includes(term.replace(/ü/g, 'v'))) ? 2 : 3
  }
  return matches.sort((a, b) => score(a) - score(b) || rank(a) - rank(b))
}
