// @vitest-environment jsdom
/**
 * Interaction tests for the panel's add-workspace entry point.
 *
 * These cover the path the reported bug took: the Host chooser refuses under a
 * browse-only composition, so the dialog must open already listing Host
 * directories while keeping cancellation and registration failures distinct.
 */
import React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { WorkspaceRecord } from '../src/logic.js'
import { WorkspaceBrowser } from '../src/ui/WorkspaceBrowser.js'
import type {
  BrowserServices,
  DirectoryListingInfo,
  SessionCatalogSnapshot,
  Source,
  WorkspaceCatalogSnapshot,
} from '../src/ui/runtime.js'

afterEach(cleanup)

const source = <T,>(snapshot: T): Source<T> => ({
  getSnapshot: () => snapshot,
  subscribe: () => () => {},
})

const listing: DirectoryListingInfo = {
  path: '/home/me',
  home: '/home/me',
  crumbs: [],
  entries: [{ name: 'projects', path: '/home/me/projects' }],
  truncated: false,
}

interface PanelOverrides {
  openWorkspaceMenu?: BrowserServices['openWorkspaceMenu']
  createDirectory?: BrowserServices['uiWorkspace']['createDirectory']
  readonly catalog?: Pick<BrowserServices, 'workspaces' | 'sessions' | 'sessionStatus'>
  readonly pickDirectory?: () => Promise<string | null>
  readonly listDirectory?: (path: string | undefined, signal: AbortSignal) => Promise<DirectoryListingInfo>
  readonly create?: (path: string) => Promise<WorkspaceRecord>
}

function renderPanel(overrides: PanelOverrides = {}) {
  const pickDirectory = overrides.pickDirectory ?? vi.fn(async () => null)
  const listDirectory = overrides.listDirectory ?? vi.fn(async () => listing)
  const create = overrides.create ?? vi.fn(async (path: string) => ({
    workspaceId: 'w1',
    title: 'demo',
    path,
    sessionIds: [],
  }))
  const services: BrowserServices = {
    sessionStatus: source(new Map()),
    workspaces: source<WorkspaceCatalogSnapshot>({ items: [], phase: 'ready', state: 'idle' }),
    sessions: source<SessionCatalogSnapshot>({ ids: [], byId: {}, phase: 'ready' }),
    openWorkspaceMenu: overrides.openWorkspaceMenu,
    uiWorkspace: {
      createDirectory: overrides.createDirectory,
      pickDirectory,
      openSession: () => {},
      startSession: () => {},
      archiveSession: async () => {},
      unarchiveSession: async () => {},
      pinSession: async () => {},
      unpinSession: async () => {},
      forkSession: async () => 'child',
      listDirectory,
    },
    workspaceController: {
      insertBefore: async () => {},
      create,
      rename: async () => {},
      delete: async () => {},
    },
    renameSession: async () => {},
    ...overrides.catalog,
  }
  render(<WorkspaceBrowser {...services} />)
  return { pickDirectory, listDirectory, create }
}

const addWorkspaceButton = (): HTMLElement =>
  screen.getByRole('button', { name: /添加工作区/ })

it('summarizes 28 active sessions across 24 workspaces and folds only idle, unpinned projects', () => {
  const items = Array.from({ length: 24 }, (_, i) => ({
    workspaceId: `w${i}`, title: `项目${i}`, path: `/work/${i}`, sessionIds: [] as string[],
  }))
  const ids = Array.from({ length: 40 }, (_, i) => `s${i}`)
  const byId = Object.fromEntries(ids.map((id, i) => {
    items[i < 8 ? 0 : i < 28 ? i - 7 : i - 16].sessionIds.push(id)
    return [id, { id, displayTitle: `任务${i}`, updatedAt: i, running: i === 1 }]
  }))
  const statuses = new Map()
  statuses.set('s0', { running: true, pendingInteraction: { kind: 'question' } })
  statuses.set('s2', { completionUnread: true })
  statuses.set('s39', { running: true })
  renderPanel({ catalog: {
    workspaces: source<WorkspaceCatalogSnapshot>({ items, archivedSessionIds: ids.slice(28), phase: 'ready' }),
    sessions: source<SessionCatalogSnapshot>({ ids, byId, phase: 'ready' }),
    sessionStatus: source(statuses),
  } })
  expect(screen.getByText('8 个会话')).toBeTruthy()
  for (const label of ['1 待处理', '1 运行中', '1 刚完成']) expect(screen.getByText(label)).toBeTruthy()
  expect(screen.getByRole('button', { name: '未归档 28' }).getAttribute('aria-pressed')).toBe('true')
  fireEvent.click(screen.getByRole('button', { name: '已归档 12' }))
  expect(screen.getByText('项目0').closest('article')!.textContent).toContain('0 个会话')
  fireEvent.click(screen.getByRole('button', { name: '全部 40' }))
  expect(screen.getByText('项目16').closest('article')!.textContent).toContain('2 个会话')
  fireEvent.click(screen.getByRole('button', { name: '未归档 28' }))
  expect(screen.getByLabelText('网格视图').getAttribute('aria-pressed')).toBe('true')
  expect(screen.getByLabelText('项目0 的更多操作')).toBeTruthy()
  fireEvent.click(screen.getByLabelText('列表视图'))
  expect(screen.queryByLabelText('项目0 的更多操作')).toBeNull()
  const card = screen.getByText('项目0').closest('article')!
  expect(card.querySelectorAll('button')).toHaveLength(8)
  expect(card.querySelector('button[aria-label="上移"]')?.hasAttribute('disabled')).toBe(true)
  expect(screen.getByLabelText('列表视图').getAttribute('aria-pressed')).toBe('true')
  fireEvent.click(screen.getByText('筛选与设置'))
  fireEvent.click(screen.getByLabelText('收起暂无可见未归档会话的工作区'))
  expect(screen.getByRole('main').dataset.compact).toBe('true')
  const idle = screen.getByText('暂无可见未归档会话（3）').closest('details')!
  expect(idle.open).toBe(false)
  fireEvent.click(idle.querySelector('summary')!)
  fireEvent.click(screen.getByTitle('项目21'))
  expect(screen.queryByLabelText('工作区布局')).toBeNull()
  expect(screen.getByRole('button', { name: '已归档 1' })).toBeTruthy()
  fireEvent.click(screen.getByText('← 所有工作区'))
  expect(screen.getByText('项目21').closest('details')?.open).toBe(true)
  fireEvent.click(screen.getByText('项目21').closest('article')!.querySelector('button[title="置顶"]')!)
  expect(screen.getByText('暂无可见未归档会话（2）')).toBeTruthy()
  expect(screen.getByText('项目21').closest('details')).toBeNull()
  localStorage.clear()
})

describe('panel add workspace flow', () => {
  it('opens the add dialog already browsing after the chooser refuses', async () => {
    const { pickDirectory, listDirectory } = renderPanel({
      pickDirectory: vi.fn(async () => { throw new Error('directory picker failed: unavailable') }),
    })
    fireEvent.click(addWorkspaceButton())

    await waitFor(() => expect(pickDirectory).toHaveBeenCalledTimes(1))
    expect(await screen.findByRole('dialog', { name: '添加工作区' })).toBeTruthy()
    // The refusal opened the fallback; the dialog itself starts the one Host
    // listing, so the user does not have to click "browse" after the error.
    expect(await screen.findByRole('button', { name: /projects/ })).toBeTruthy()
    expect(listDirectory).toHaveBeenCalledWith(undefined, expect.any(AbortSignal))
    // A long directory list must not scroll the refusal or footer out of view.
    const dialog = screen.getByRole('dialog', { name: '添加工作区' })
    expect(screen.getByText(/系统目录选择器不可用/).parentElement).toBe(dialog)
    expect(screen.getByRole('button', { name: '取消' }).closest('footer')?.parentElement).toBe(dialog)
    expect(screen.getByRole('button', { name: /projects/ }).closest('.wb-add-body')).toBeTruthy()
    expect(screen.getByText(/directory picker failed: unavailable/)).toBeTruthy()
  })

  it('does nothing when the chooser reports cancellation', async () => {
    const { pickDirectory, create } = renderPanel({ pickDirectory: vi.fn(async () => null) })
    fireEvent.click(addWorkspaceButton())

    await waitFor(() => expect(pickDirectory).toHaveBeenCalledTimes(1))
    expect(screen.queryByRole('dialog', { name: '添加工作区' })).toBeNull()
    expect(create).not.toHaveBeenCalled()
  })

  it('starts a single chooser request for repeated clicks', async () => {
    let resolvePick!: (value: string | null) => void
    const pickDirectory = vi.fn(() => new Promise<string | null>((resolve) => { resolvePick = resolve }))
    renderPanel({ pickDirectory })

    const button = addWorkspaceButton()
    fireEvent.click(button)
    fireEvent.click(button)
    await waitFor(() => expect(pickDirectory).toHaveBeenCalledTimes(1))
    await act(async () => { resolvePick(null) })
    expect(screen.queryByRole('dialog', { name: '添加工作区' })).toBeNull()
  })

  it('reports a registration failure without falling back to browsing', async () => {
    const create = vi.fn(async () => {
      throw new Error('该路径在运行 DSH 的主机上不是一个可用的目录，请检查路径是否存在、是否可读。')
    })
    const { listDirectory } = renderPanel({ pickDirectory: async () => '/srv/missing', create })

    fireEvent.click(addWorkspaceButton())
    expect(await screen.findByText('该路径在运行 DSH 的主机上不是一个可用的目录，请检查路径是否存在、是否可读。')).toBeTruthy()
    expect(screen.getByRole('dialog', { name: '添加工作区' })).toBeTruthy()
    expect(screen.queryByText(/系统目录选择器不可用/)).toBeNull()
    expect(listDirectory).not.toHaveBeenCalled()
  })

  it('refreshes the Host listing when a retry is refused again', async () => {
    const pickDirectory = vi.fn(async () => { throw new Error('directory picker failed: unavailable') })
    const { listDirectory } = renderPanel({ pickDirectory })

    fireEvent.click(addWorkspaceButton())
    await waitFor(() => expect(listDirectory).toHaveBeenCalledTimes(1))

    fireEvent.click(await screen.findByRole('button', { name: '重新选择系统目录' }))
    await waitFor(() => expect(pickDirectory).toHaveBeenCalledTimes(2))
    await waitFor(() => expect(listDirectory).toHaveBeenCalledTimes(2))
  })
})

it('opens the native menu for the matching environment, even with shared names and main paths', () => {
  const openWorkspaceMenu = vi.fn()
  const items = ['a', 'b'].map(id => ({ workspaceId: id, title: '同名', path: '/main', sessionIds: [id],
    directories: ['/main', `/extra/${id}`], unavailable: id === 'b' ? ['/extra/b'] : [] }))
  renderPanel({ openWorkspaceMenu, catalog: {
    workspaces: source<WorkspaceCatalogSnapshot>({ items, phase: 'ready' }),
    sessions: source<SessionCatalogSnapshot>({ ids: ['a', 'b'], byId: { a: { id: 'a' }, b: { id: 'b' } }, phase: 'ready' }),
    sessionStatus: source(new Map()),
  } })
  fireEvent.change(screen.getByPlaceholderText(/搜索工作区、路径/), { target: { value: '/extra/b' } })
  const card = screen.getByText('同名').closest('button')!
  expect(card.textContent).toContain('目录不可用')
  fireEvent.contextMenu(card, { clientX: 24, clientY: 30 })
  expect(openWorkspaceMenu).toHaveBeenCalledWith(items[1], { x: 24, y: 30 })
  fireEvent.click(card)
  expect(screen.getByText('/extra/b')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: /工作区操作/ }))
  expect(openWorkspaceMenu).toHaveBeenLastCalledWith(items[1], expect.anything())
  fireEvent.click(screen.getByRole('button', { name: /所有工作区/ }))
  fireEvent.change(screen.getByPlaceholderText(/搜索工作区、路径/), { target: { value: '' } })
})

it('creates only one child using the listed parent and waits for separate registration', async () => {
  const createDirectory = vi.fn(async () => '/canonical/child')
  const { create } = renderPanel({ createDirectory, pickDirectory: async () => { throw new Error('unavailable') },
    listDirectory: async path => ({ ...listing, path: path ?? listing.path }) })
  fireEvent.click(addWorkspaceButton())
  const input = await screen.findByLabelText('新文件夹名称')
  const button = screen.getByRole('button', { name: '新建文件夹' })
  fireEvent.change(input, { target: { value: '../child' } })
  fireEvent.click(button)
  expect(createDirectory).not.toHaveBeenCalled()
  fireEvent.change(input, { target: { value: 'child' } })
  fireEvent.click(button)
  expect(await screen.findByDisplayValue('/canonical/child')).toBeTruthy()
  expect(createDirectory).toHaveBeenCalledWith(listing.path, 'child')
  expect(create).not.toHaveBeenCalled()
})
