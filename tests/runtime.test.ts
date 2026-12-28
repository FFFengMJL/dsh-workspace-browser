/**
 * Adapter-level tests for the host facts the panel reads.
 *
 * The rule mirrored here is the Host's own: the session held by the main
 * conversation view is the one whose `mainView` retention is positive. These
 * cases pin that reading — and the "we were not told" case — so a later
 * refactor cannot quietly redefine "current" and either resurrect abandoned
 * blank sessions or hide the one the user is typing in.
 */
import { describe, expect, it, vi } from 'vitest'
import { PANEL_ID } from '../src/panel.js'
import {
  chooserFallbackMessage,
  createBrowserServices,
  directoryFailureMessage,
  normalizeDirectoryListing,
  readSessionSelection,
  workspaceFailureMessage,
  type HostSessionRow,
  type PluginRuntime,
} from '../src/ui/runtime.js'

const row = (id: string, overrides: Partial<HostSessionRow> = {}): HostSessionRow => ({
  id,
  displayTitle: id,
  updatedAt: 0,
  running: false,
  ...overrides,
})

describe('host session adapter', () => {
  it('finds the session the main view holds', () => {
    const byId = {
      a: row('a', { retainedBy: {} }),
      b: row('b', { retainedBy: { mainView: 1 } }),
      c: row('c', { retainedBy: { mainView: 2 } }),
    }
    // The Host takes the first positive match in list order, and so do we.
    expect(readSessionSelection(['a', 'b', 'c'], byId)).toEqual({ currentSessionId: 'b', known: true })
    expect(readSessionSelection(['c', 'b'], byId)).toEqual({ currentSessionId: 'c', known: true })
  })

  it('reports no open session when nothing is held, but still reports knowledge', () => {
    const byId = {
      a: row('a', { retainedBy: {} }),
      // A zero count is "was held", not "is held".
      b: row('b', { retainedBy: { mainView: 0 } }),
      c: row('c', { retainedBy: { other: 3 } }),
    }
    // `known` stays true: the catalog does report holders, it just has none
    // for the main view, so the blank rule may hide provisional rows.
    expect(readSessionSelection(['a', 'b', 'c'], byId)).toEqual({ known: true })
  })

  it('stays silent when the catalog reports no holder information at all', () => {
    const byId = { a: row('a'), b: row('b') }
    // Rows from a producer without retention metadata must not be read as
    // "nothing is open", or the blank rule would hide the active draft.
    expect(readSessionSelection(['a', 'b'], byId)).toEqual({ known: false })
    expect(readSessionSelection([], byId)).toEqual({ known: false })
  })

  it('distrusts a partial snapshot instead of hiding the active draft', () => {
    // One row carries holders, another does not: the second could be the open
    // draft, so "nobody holds anything" is not a safe conclusion.
    const partial = {
      a: row('a', { retainedBy: {} }),
      b: row('b'),
    }
    expect(readSessionSelection(['a', 'b'], partial)).toEqual({ known: false })
    // Rows that are not in `ids` do not make the snapshot incomplete.
    expect(readSessionSelection(['a'], { ...partial })).toEqual({ known: true })
    // A row missing from `byId` is equally unreadable.
    expect(readSessionSelection(['a', 'ghost'], { a: row('a', { retainedBy: {} }) })).toEqual({ known: false })
  })

  it('distrusts the whole snapshot when any row is unreadable', () => {
    // One row carries holders, another does not. Even though the holder was
    // already found, a snapshot we could only read halfway is not evidence.
    const partial = {
      open: row('open', { retainedBy: { mainView: 1 } }),
      opaque: row('opaque'),
    }
    expect(readSessionSelection(['open', 'opaque'], partial)).toEqual({ known: false })
    // Rows that are not in `ids` do not make the snapshot incomplete.
    expect(readSessionSelection(['open'], partial)).toEqual({ currentSessionId: 'open', known: true })
    // A row missing from `byId` is equally unreadable.
    expect(readSessionSelection(['a', 'ghost'], { a: row('a', { retainedBy: {} }) })).toEqual({ known: false })
  })

  it('treats an id without a row as unreadable rather than skipping it', () => {
    const byId = { a: row('a', { retainedBy: { mainView: 1 } }) }
    expect(readSessionSelection(['gone', 'a'], byId)).toEqual({ known: false })
    expect(readSessionSelection(['a'], byId)).toEqual({ currentSessionId: 'a', known: true })
    expect(readSessionSelection(['gone'], byId)).toEqual({ known: false })
  })

  it('follows the selection as it moves', () => {
    const before = { a: row('a', { retainedBy: { mainView: 1 } }), b: row('b', { retainedBy: {} }) }
    const after = { a: row('a', { retainedBy: {} }), b: row('b', { retainedBy: { mainView: 1 } }) }
    expect(readSessionSelection(['a', 'b'], before).currentSessionId).toBe('a')
    expect(readSessionSelection(['a', 'b'], after).currentSessionId).toBe('b')
  })
})

describe('workspace command failures', () => {
  it('names the refusals the Host can still produce', () => {
    expect(workspaceFailureMessage(new Error("workspace rename failed: workspace/name-conflict: Workspace name 'Beta' is already in use")))
      .toBe('该名称已被其他工作区使用，请换一个。')
    expect(workspaceFailureMessage(new Error('workspace rename failed: gateway/bad-request: Workspace rename requires a non-blank title')))
      .toBe('工作区名称不能为空。')
    expect(workspaceFailureMessage(new Error('workspace delete failed: workspace/not-found: Workspace "w1" not found')))
      .toBe('该工作区已不存在，可能已在其他地方被删除。')
    // Added workspaces go through the same create command; a bad path is a
    // refusal the dialog must explain without inventing a cause.
    expect(workspaceFailureMessage(new Error('workspace create failed: workspace/invalid-path: /nope does not exist')))
      .toBe('该路径在运行 DSH 的主机上不是一个可用的目录，请检查路径是否存在、是否可读。')
  })

  it('passes through anything it cannot classify', () => {
    // The client service flattens the structured failure into this string, so an
    // unknown code or a transport error must reach the user verbatim instead of
    // being reported as one of the known refusals.
    expect(workspaceFailureMessage(new Error('transport closed'))).toBe('transport closed')
    expect(workspaceFailureMessage(new Error('workspace rename failed: gateway/timeout: slow'))).toBe('workspace rename failed: gateway/timeout: slow')
    expect(workspaceFailureMessage('plain')).toBe('plain')
  })
})

describe('directory listing adapter', () => {
  it('keeps only well-formed directory rows', () => {
    const listing = normalizeDirectoryListing({
      path: '/srv',
      home: '/home/me',
      crumbs: [{ name: 'srv', path: '/srv' }, { name: 'broken' }, null],
      entries: [{ name: 'app', path: '/srv/app', hidden: true }, { path: '/srv/orphan' }, 'nope'],
      truncated: true,
    })
    expect(listing).toEqual({
      path: '/srv',
      home: '/home/me',
      crumbs: [{ name: 'srv', path: '/srv' }],
      entries: [{ name: 'app', path: '/srv/app', hidden: true }],
      truncated: true,
    })
    // A truncated or malformed answer must not crash the dialog.
    expect(normalizeDirectoryListing(null)).toEqual({ path: '', crumbs: [], entries: [], truncated: false })
    expect(normalizeDirectoryListing({ entries: 'not-a-list' })).toEqual({ path: '', crumbs: [], entries: [], truncated: false })
  })

  it('explains an unavailable backend and passes unknown refusals through', () => {
    const unavailable = Object.assign(new Error('directory picker failed'), {
      rpcError: { code: 'directory-picker/unavailable', message: 'native backend' },
    })
    expect(directoryFailureMessage(unavailable)).toContain('未启用应用内目录浏览')
    const notFound = Object.assign(new Error('directory picker failed'), {
      rpcError: { code: 'directory-picker/not-found', message: 'gone' },
    })
    expect(directoryFailureMessage(notFound)).toBe('该目录不存在或无法访问。')
    expect(directoryFailureMessage(new Error('transport closed'))).toBe('transport closed')
    expect(directoryFailureMessage('plain')).toBe('plain')
  })
})

describe('browser service adapter', () => {
  const source = <T,>(snapshot: T): { getSnapshot(): T; subscribe(): () => void } => ({
    getSnapshot: () => snapshot,
    subscribe: () => () => {},
  })

  const runtime = (overrides: {
    create?: PluginRuntime['workspaces']['create']
    pickDirectory?: PluginRuntime['uiWorkspace']['pickDirectory']
    listDirectory?: PluginRuntime['uiWorkspace']['listDirectory']
    archiveSession?: PluginRuntime['uiWorkspace']['archiveSession']
    layout?: PluginRuntime['layout']
    sessions?: PluginRuntime['sessions']['list']
    workspaces?: PluginRuntime['workspaces']['list']
  } = {}): PluginRuntime => ({
    slots: { inject: () => {}, register: () => () => {} },
    workspaces: {
      list: overrides.workspaces ?? source({ items: [] }),
      insertBefore: async () => {},
      create: overrides.create ?? (async (input) => ({
        workspaceId: 'w1',
        title: 'demo',
        path: input.path,
        sessionIds: [],
      })),
      rename: async () => {},
      delete: async () => {},
    },
    sessions: { list: overrides.sessions ?? source({ ids: [], byId: {} }) },
    uiSession: { sessionStatus: source(new Map()) },
    uiWorkspace: {
      pickDirectory: overrides.pickDirectory ?? (async () => '/srv/picked'),
      openSession: () => {},
      startSession: () => {},
      archiveSession: overrides.archiveSession ?? (async () => {}),
      unarchiveSession: async () => {},
      pinSession: async () => {},
      unpinSession: async () => {},
      forkSession: async () => 'child',
      listDirectory: overrides.listDirectory ?? (async () => ({
        path: '/home/me',
        home: '/home/me',
        crumbs: [],
        entries: [],
        truncated: false,
      })),
    },
    remote: { session: { rename: async () => ({ ok: true }) } },
    layout: overrides.layout ?? { panelInfo: source({ activePanelId: null }), selectPanel: () => {} },
  })

  it('joins by environment ID and invalidates stable snapshots when only resources or availability change', () => {
    const items = ['a', 'b'].map(id => ({ workspaceId: id, defaultEnvironmentId: `env-${id}`, title: '同名', path: '/main', sessionIds: [] }))
    const host = runtime({ workspaces: source({ items }) })
    const row = (path: string) => ({ environmentId: 'env-b', resources: [{ kind: 'dir', path: '/main' }, { kind: 'dir', path }] })
    let rows = [row('/extra')]
    let missing = new Set<string>()
    const unsub = vi.fn()
    const subscribe = vi.fn(() => unsub)
    host.workspaces.environments = { getSnapshot: () => rows, subscribe }
    host.workspaces.unavailableDirectories = { getSnapshot: () => missing, subscribe }
    const { workspaces } = createBrowserServices(host)
    const listener = vi.fn()
    const dispose = workspaces.subscribe(listener)
    expect(subscribe).toHaveBeenCalledWith(listener)
    const first = workspaces.getSnapshot()
    expect(workspaces.getSnapshot()).toBe(first)
    expect(first.items?.map(w => w.directories)).toEqual([['/main'], ['/main', '/extra']])
    rows = [row('/new')]
    expect(workspaces.getSnapshot().items?.[1].directories).toEqual(['/main', '/new'])
    missing = new Set(['/new'])
    expect(workspaces.getSnapshot().items?.map(w => w.unavailable)).toEqual([[], ['/new']])
    dispose()
    expect(unsub).toHaveBeenCalledTimes(2)
  })

  const mutableWorkspaces = (initial: ReturnType<PluginRuntime['workspaces']['list']['getSnapshot']>) => {
    let snapshot = initial
    const listeners = new Set<() => void>()
    const workspaces: PluginRuntime['workspaces']['list'] = {
      getSnapshot: () => snapshot,
      subscribe: (listener) => {
        listeners.add(listener)
        return () => { listeners.delete(listener) }
      },
    }
    return {
      source: workspaces,
      set: (next: typeof initial) => {
        snapshot = next
        for (const listener of [...listeners]) listener()
      },
    }
  }

  const mutableSessions = (initial: ReturnType<PluginRuntime['sessions']['list']['getSnapshot']>) => {
    let snapshot = initial
    const listeners = new Set<() => void>()
    const sessions: PluginRuntime['sessions']['list'] = {
      getSnapshot: () => snapshot,
      subscribe: (listener) => {
        listeners.add(listener)
        return () => { listeners.delete(listener) }
      },
    }
    return {
      source: sessions,
      set: (next: typeof initial) => {
        snapshot = next
        for (const listener of [...listeners]) listener()
      },
    }
  }

  const panelLayout = (initial: string | null) => {
    let activePanelId = initial
    const selections: Array<string | null> = []
    const listeners = new Set<() => void>()
    const setActivePanel = (panelId: string | null) => {
      activePanelId = panelId
      for (const listener of [...listeners]) listener()
    }
    const layout: PluginRuntime['layout'] = {
      panelInfo: {
        getSnapshot: () => ({ activePanelId }),
        subscribe: (listener) => {
          listeners.add(listener)
          return () => { listeners.delete(listener) }
        },
      },
      selectPanel: (panelId) => {
        selections.push(panelId)
        setActivePanel(panelId)
      },
    }
    return {
      layout,
      selections,
      activePanel: () => activePanelId,
      setActivePanel,
    }
  }

  it('keeps the browser open when archiving clears its active main selection', async () => {
    const panel = panelLayout(PANEL_ID)
    const workspaces = mutableWorkspaces({ items: [], archivedSessionIds: [] })
    const sessions = mutableSessions({
      phase: 'ready',
      ids: ['current'],
      byId: { current: row('current', { retainedBy: { mainView: 1 } }) },
    })
    const archiveSession = vi.fn(async (_id: string, options?: { readonly stopActivity?: boolean }) => {
      expect(options).toEqual({ stopActivity: true })
      // The archived-set update and Host retention release precede panel clear.
      workspaces.set({ items: [], archivedSessionIds: ['current'] })
      sessions.set({ phase: 'ready', ids: ['current'], byId: { current: row('current', { retainedBy: {} }) } })
      panel.setActivePanel(null)
    })
    const services = createBrowserServices(runtime({
      archiveSession,
      layout: panel.layout,
      sessions: sessions.source,
      workspaces: workspaces.source,
    }))

    await services.uiWorkspace.archiveSession('current', { stopActivity: true })

    expect(archiveSession).toHaveBeenCalledOnce()
    expect(panel.selections).toEqual([PANEL_ID])
    expect(panel.activePanel()).toBe(PANEL_ID)
  })

  it('does not reclaim another panel or reopen a browser that was not active', async () => {
    const otherPanel = panelLayout(PANEL_ID)
    const servicesWithOtherPanel = createBrowserServices(runtime({
      layout: otherPanel.layout,
      sessions: source({ phase: 'ready', ids: ['session'], byId: { session: row('session', { retainedBy: { mainView: 1 } }) } }),
      archiveSession: async () => { otherPanel.setActivePanel('other-panel') },
    }))
    await servicesWithOtherPanel.uiWorkspace.archiveSession('session')
    expect(otherPanel.selections).toEqual([])
    expect(otherPanel.activePanel()).toBe('other-panel')

    const inactive = panelLayout(null)
    const servicesWhileInactive = createBrowserServices(runtime({
      layout: inactive.layout,
      sessions: source({ phase: 'ready', ids: ['session'], byId: { session: row('session', { retainedBy: { mainView: 1 } }) } }),
      archiveSession: async () => { inactive.setActivePanel(null) },
    }))
    await servicesWhileInactive.uiWorkspace.archiveSession('session')
    expect(inactive.selections).toEqual([])
  })

  it('does not infer a selected session from a pending partial catalog', async () => {
    const panel = panelLayout(PANEL_ID)
    const sessions = mutableSessions({
      phase: 'pending',
      ids: ['session'],
      byId: { session: row('session', { retainedBy: { mainView: 1 } }) },
    })
    const services = createBrowserServices(runtime({
      layout: panel.layout,
      sessions: sessions.source,
      archiveSession: async () => { panel.setActivePanel(null) },
    }))

    await services.uiWorkspace.archiveSession('session')

    expect(panel.selections).toEqual([])
    expect(panel.activePanel()).toBeNull()
  })

  it('restores the browser after a failed archive without hiding the Host error', async () => {
    const panel = panelLayout(PANEL_ID)
    const sessions = mutableSessions({
      phase: 'ready',
      ids: ['session'],
      byId: { session: row('session', { retainedBy: { mainView: 1 } }) },
    })
    const refusal = new Error('archive refused')
    const workspaces = mutableWorkspaces({ items: [], archivedSessionIds: [] })
    const services = createBrowserServices(runtime({
      layout: panel.layout,
      sessions: sessions.source,
      workspaces: workspaces.source,
      archiveSession: async () => {
        workspaces.set({ items: [], archivedSessionIds: ['session'] })
        sessions.set({ phase: 'ready', ids: ['session'], byId: { session: row('session', { retainedBy: {} }) } })
        panel.setActivePanel(null)
        throw refusal
      },
    }))

    await expect(services.uiWorkspace.archiveSession('session')).rejects.toBe(refusal)
    expect(panel.selections).toEqual([PANEL_ID])
  })

  it('does not reclaim the browser after the user switches panels during the archive request', async () => {
    const panel = panelLayout(PANEL_ID)
    const workspaces = mutableWorkspaces({ items: [], archivedSessionIds: [] })
    const sessions = mutableSessions({
      phase: 'ready',
      ids: ['session'],
      byId: { session: row('session', { retainedBy: { mainView: 1 } }) },
    })
    let finishArchive!: () => void
    const pendingArchive = new Promise<void>((resolve) => { finishArchive = resolve })
    const services = createBrowserServices(runtime({
      layout: panel.layout,
      sessions: sessions.source,
      workspaces: workspaces.source,
      archiveSession: async () => {
        workspaces.set({ items: [], archivedSessionIds: ['session'] })
        sessions.set({ phase: 'ready', ids: ['session'], byId: { session: row('session', { retainedBy: {} }) } })
        panel.setActivePanel(null)
        await pendingArchive
      },
    }))

    const pending = services.uiWorkspace.archiveSession('session')
    panel.setActivePanel('other-panel')
    finishArchive()
    await pending

    expect(panel.selections).toEqual([PANEL_ID])
    expect(panel.activePanel()).toBe('other-panel')
  })

  it('does not restore the browser after an unrelated clearMain during archive', async () => {
    const panel = panelLayout(PANEL_ID)
    const sessions = mutableSessions({
      phase: 'ready',
      ids: ['session'],
      byId: { session: row('session', { retainedBy: { mainView: 1 } }) },
    })
    let finishArchive!: () => void
    const pendingArchive = new Promise<void>((resolve) => { finishArchive = resolve })
    const services = createBrowserServices(runtime({
      layout: panel.layout,
      sessions: sessions.source,
      archiveSession: async () => pendingArchive,
    }))

    const pending = services.uiWorkspace.archiveSession('session')
    // Host clearMain releases the session before selecting the native view.
    sessions.set({ phase: 'ready', ids: ['session'], byId: { session: row('session', { retainedBy: {} }) } })
    panel.setActivePanel(null)
    finishArchive()
    await pending

    expect(panel.selections).toEqual([])
    expect(panel.activePanel()).toBeNull()
  })

  it('does not override an explicit session navigation during archive', async () => {
    const panel = panelLayout(PANEL_ID)
    const sessions = mutableSessions({
      phase: 'ready',
      ids: ['session', 'next'],
      byId: {
        session: row('session', { retainedBy: { mainView: 1 } }),
        next: row('next', { retainedBy: {} }),
      },
    })
    let finishArchive!: () => void
    const pendingArchive = new Promise<void>((resolve) => { finishArchive = resolve })
    const services = createBrowserServices(runtime({
      layout: panel.layout,
      sessions: sessions.source,
      archiveSession: async () => pendingArchive,
    }))

    const pending = services.uiWorkspace.archiveSession('session')
    sessions.set({
      phase: 'ready',
      ids: ['session', 'next'],
      byId: {
        session: row('session', { retainedBy: {} }),
        next: row('next', { retainedBy: { mainView: 1 } }),
      },
    })
    panel.setActivePanel(null)
    finishArchive()
    await pending

    expect(panel.selections).toEqual([])
    expect(panel.activePanel()).toBeNull()
  })

  it('does not add panel navigation to other status or explicit navigation actions', async () => {
    const panel = panelLayout(PANEL_ID)
    const services = createBrowserServices(runtime({ layout: panel.layout }))

    await services.uiWorkspace.unarchiveSession('session')
    await services.uiWorkspace.pinSession('session')
    await services.uiWorkspace.unpinSession('session')
    await services.uiWorkspace.forkSession('session')
    services.uiWorkspace.openSession('session')
    services.uiWorkspace.startSession('workspace')

    expect(panel.selections).toEqual([])
  })

  it('delegates native directory picking and preserves cancellation', async () => {
    const picked = vi.fn(async () => '/srv/picked')
    const services = createBrowserServices(runtime({ pickDirectory: picked }))
    await expect(services.uiWorkspace.pickDirectory()).resolves.toBe('/srv/picked')
    expect(picked).toHaveBeenCalledOnce()

    const cancelled = createBrowserServices(runtime({ pickDirectory: async () => null }))
    await expect(cancelled.uiWorkspace.pickDirectory()).resolves.toBeNull()
  })

  it('prefers the desktop bridge over the Host chooser and keeps its receiver', async () => {
    const hostPick = vi.fn(async () => '/srv/host')
    const target = globalThis as { __DSH_DIRECTORY_PICKER__?: unknown }
    const bridge = {
      selected: '/srv/desktop',
      pick(): Promise<string | null> { return Promise.resolve(this.selected) },
    }
    target.__DSH_DIRECTORY_PICKER__ = bridge
    try {
      const services = createBrowserServices(runtime({ pickDirectory: hostPick }))
      await expect(services.uiWorkspace.pickDirectory()).resolves.toBe('/srv/desktop')
      expect(hostPick).not.toHaveBeenCalled()
    } finally {
      delete target.__DSH_DIRECTORY_PICKER__
    }
  })

  it('reads the bridge at call time so a late-installed or replaced bridge wins', async () => {
    const hostPick = vi.fn(async () => '/srv/host')
    const services = createBrowserServices(runtime({ pickDirectory: hostPick }))
    const target = globalThis as { __DSH_DIRECTORY_PICKER__?: unknown }
    try {
      // The adapter was built before any bridge existed.
      await expect(services.uiWorkspace.pickDirectory()).resolves.toBe('/srv/host')

      const first = {
        selected: '/srv/first',
        pick(): Promise<string | null> { return Promise.resolve(this.selected) },
      }
      target.__DSH_DIRECTORY_PICKER__ = first
      await expect(services.uiWorkspace.pickDirectory()).resolves.toBe('/srv/first')

      // A replaced bridge must be observed too, with its own receiver.
      const second = {
        selected: '/srv/second',
        pick(): Promise<string | null> { return Promise.resolve(this.selected) },
      }
      target.__DSH_DIRECTORY_PICKER__ = second
      await expect(services.uiWorkspace.pickDirectory()).resolves.toBe('/srv/second')
      expect(hostPick).toHaveBeenCalledOnce()
    } finally {
      delete target.__DSH_DIRECTORY_PICKER__
    }
  })

  it('falls back to the Host when the optional global is null or has no pick', async () => {
    const hostPick = vi.fn(async () => '/srv/host')
    const services = createBrowserServices(runtime({ pickDirectory: hostPick }))
    const target = globalThis as { __DSH_DIRECTORY_PICKER__?: unknown }
    try {
      for (const bridge of [null, {}, { pick: 'not-a-function' }]) {
        target.__DSH_DIRECTORY_PICKER__ = bridge
        await expect(services.uiWorkspace.pickDirectory()).resolves.toBe('/srv/host')
      }
      expect(hostPick).toHaveBeenCalledTimes(3)
    } finally {
      delete target.__DSH_DIRECTORY_PICKER__
    }
  })

  it('preserves bridge cancellation and rejects an unreadable bridge answer', async () => {
    const target = globalThis as { __DSH_DIRECTORY_PICKER__?: unknown }
    try {
      target.__DSH_DIRECTORY_PICKER__ = { pick: async () => null }
      const cancelled = createBrowserServices(runtime())
      await expect(cancelled.uiWorkspace.pickDirectory()).resolves.toBeNull()

      // Only a string selects and only null cancels; a broken bridge must not
      // look like a cancellation that silently closes the flow.
      target.__DSH_DIRECTORY_PICKER__ = { pick: async () => undefined }
      const broken = createBrowserServices(runtime())
      await expect(broken.uiWorkspace.pickDirectory()).rejects.toThrow('桌面目录选择器返回了无效的目录路径。')
    } finally {
      delete target.__DSH_DIRECTORY_PICKER__
    }
  })

  it('propagates a bridge rejection instead of falling back to the Host chooser', async () => {
    const hostPick = vi.fn(async () => '/srv/host')
    const target = globalThis as { __DSH_DIRECTORY_PICKER__?: unknown }
    target.__DSH_DIRECTORY_PICKER__ = { pick: async () => { throw new Error('桥接已断开') } }
    try {
      const services = createBrowserServices(runtime({ pickDirectory: hostPick }))
      await expect(services.uiWorkspace.pickDirectory()).rejects.toThrow('桥接已断开')
      expect(hostPick).not.toHaveBeenCalled()
    } finally {
      delete target.__DSH_DIRECTORY_PICKER__
    }
  })

  it('keeps the raw chooser refusal in the fallback copy', () => {
    expect(chooserFallbackMessage('directory picker failed: unavailable'))
      .toContain('directory picker failed: unavailable')
  })

  it('maps a created workspace to the row the panel renders', async () => {
    const services = createBrowserServices(runtime())
    await expect(services.workspaceController.create('/srv/app')).resolves.toEqual({
      workspaceId: 'w1',
      title: 'demo',
      path: '/srv/app',
      sessionIds: [],
    })
  })

  it('turns a create refusal into a user-facing message', async () => {
    const services = createBrowserServices(runtime({
      create: async () => { throw new Error('workspace create failed: workspace/invalid-path: /nope') },
    }))
    await expect(services.workspaceController.create('/nope'))
      .rejects.toThrow('该路径在运行 DSH 的主机上不是一个可用的目录，请检查路径是否存在、是否可读。')
  })

  it('normalizes a listing and preserves the abort signal', async () => {
    const signals: Array<AbortSignal | undefined> = []
    const services = createBrowserServices(runtime({
      listDirectory: async (path, signal) => {
        signals.push(signal)
        return { path: path ?? '/home/me', home: '/home/me', crumbs: [], entries: [{ name: 'app', path: '/home/me/app' }], truncated: false }
      },
    }))
    const controller = new AbortController()
    await expect(services.uiWorkspace.listDirectory('/srv', controller.signal)).resolves.toEqual({
      path: '/srv',
      home: '/home/me',
      crumbs: [],
      entries: [{ name: 'app', path: '/home/me/app' }],
      truncated: false,
    })
    expect(signals[0]).toBe(controller.signal)
  })

  it('wraps a directory refusal with the friendly message', async () => {
    const services = createBrowserServices(runtime({
      listDirectory: async () => {
        throw Object.assign(new Error('directory picker failed'), {
          rpcError: { code: 'directory-picker/unavailable', message: 'native backend' },
        })
      },
    }))
    await expect(services.uiWorkspace.listDirectory(undefined, new AbortController().signal))
      .rejects.toThrow('当前 DSH 运行环境未启用应用内目录浏览，请直接输入主机上的绝对目录路径。')
  })
})
