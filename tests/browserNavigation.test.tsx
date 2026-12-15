// @vitest-environment jsdom
import React from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { WorkspaceBrowser } from '../src/ui/WorkspaceBrowser.js'
import { styles } from '../src/ui/styles.js'
import { VISITS_KEY } from '../src/ui/visits.js'
import { requestWorkspace } from '../src/ui/intents.js'
import type { BrowserServices } from '../src/ui/runtime.js'

const source = <T,>(snapshot: T) => ({ getSnapshot: () => snapshot, subscribe: () => () => {} })
function panel(catalog?: { phase: 'pending' | 'ready'; state: 'loading' | 'error' }, actions = {}) {
  const services = {
    workspaces: source(catalog ?? { items: [
      { workspaceId: 'a', title: '旧项目', path: '/old', sessionIds: ['old', 'hidden'] },
      { workspaceId: 'b', title: '支付平台', path: '/pay', sessionIds: ['new'] },
    ], archivedSessionIds: ['hidden'], phase: 'ready' }),
    sessions: source({ ids: ['old', 'hidden', 'new'], byId: {
      old: { id: 'old', displayTitle: '旧任务', updatedAt: 10, running: false },
      hidden: { id: 'hidden', displayTitle: '归档任务', updatedAt: 30, running: false },
      new: { id: 'new', displayTitle: '退款接口', updatedAt: 20, running: false },
    }, phase: 'ready' }),
    sessionStatus: source(new Map([['new', { pendingInteraction: { kind: 'question' } }], ['hidden', { pendingInteraction: { kind: 'question' } }]])),
    uiWorkspace: { openSession() {}, ...actions },
    workspaceController: {},
    renameSession: async () => {},
  } as unknown as BrowserServices
  return render(<div style={{ overflowY: 'auto' }}><WorkspaceBrowser {...services} /></div>)
}

const search = (value: string) => fireEvent.change(screen.getByLabelText('搜索工作区与会话'), { target: { value } })
afterEach(() => { cleanup(); localStorage.clear() })

it('renders every notice as a compact bottom toast instead of a sticky block', () => {
  const rule = styles.match(/\.wb-notice\s*\{([^}]*)\}/)?.[1] ?? ''
  expect(rule).toContain('position: fixed')
  expect(rule).toContain('top: auto')
  expect(rule).toContain('bottom: 20px')
  expect(rule).toContain('width: max-content')
  expect(rule).toContain('max-width: calc(100% - 24px)')
  expect(rule).not.toContain('position: sticky')
})

it('filters active pending rows across projects and excludes archived reminders', () => {
  const first = panel()
  const pending = screen.getByRole('button', { name: '待处理 1' })
  fireEvent.click(pending)
  expect(screen.getByText('退款接口')).toBeTruthy()
  expect(screen.queryByText('归档任务')).toBeNull()
  first.unmount()
  panel()
  expect(screen.getByText('退款接口')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: '待处理 1' }))
  expect(screen.getByTitle('旧项目')).toBeTruthy()
})

it('restores once on repeated title clicks without navigating after the panel closes', async () => {
  let finish!: () => void
  const unarchiveSession = vi.fn(() => new Promise<void>(resolve => { finish = resolve }))
  const openSession = vi.fn()
  const view = panel(undefined, { unarchiveSession, openSession })
  fireEvent.click(screen.getByRole('button', { name: '已归档 1' }))
  search('归档任务')
  const title = screen.getByText('归档任务')
  fireEvent.click(title)
  fireEvent.click(title)
  expect(unarchiveSession).toHaveBeenCalledTimes(1)
  search('')
  view.unmount()
  await act(async () => finish())
  expect(openSession).not.toHaveBeenCalled()
})

it('archives once and explicitly undoes without opening a session', async () => {
  const archiveSession = vi.fn(async () => {})
  const unarchiveSession = vi.fn(async () => {})
  const openSession = vi.fn()
  panel(undefined, { archiveSession, unarchiveSession, openSession })
  fireEvent.click(screen.getByTitle('旧项目'))
  const action = screen.getByRole('button', { name: '归档' })
  fireEvent.click(action)
  fireEvent.click(action)
  expect(archiveSession).toHaveBeenCalledTimes(1)
  const archivedNotice = (await screen.findByText('会话已归档。')).closest('.wb-notice')
  expect(archivedNotice).toBeTruthy()
  fireEvent.click(await screen.findByText('撤销归档'))
  const undoneNotice = (await screen.findByText('已撤销归档。')).closest('.wb-notice')
  expect(undoneNotice).toBeTruthy()
  expect(unarchiveSession).toHaveBeenCalledWith('old')
  expect(openSession).not.toHaveBeenCalled()
  fireEvent.click(screen.getByText('← 所有工作区'))
})

it('restores the loaded overview page before applying its scroll position', () => {
  const ids = Array.from({ length: 81 }, (_, i) => `task${i}`)
  const services = {
    workspaces: source({ items: [{ workspaceId: 'w', title: '测试组', path: '/work', sessionIds: ids }], phase: 'ready' }),
    sessions: source({ ids, byId: Object.fromEntries(ids.map(id => [id, { id, displayTitle: id, running: false, updatedAt: 1 }])), phase: 'ready' }),
    sessionStatus: source(new Map()), uiWorkspace: {}, workspaceController: {},
  } as unknown as BrowserServices
  render(<WorkspaceBrowser {...services} />)
  search('测试组')
  fireEvent.click(screen.getByText(/加载更多/))
  expect(screen.getByText('task80')).toBeTruthy()
  fireEvent.click(screen.getByTitle('测试组'))
  expect(screen.queryByText('task80')).toBeNull()
  fireEvent.click(screen.getByText('← 所有工作区'))
  expect(screen.getByText('task80')).toBeTruthy()
  search('')
})

it.each([
  { phase: 'pending', state: 'loading', message: '正在加载' },
  { phase: 'ready', state: 'error', message: '加载失败' },
] as const)('withholds recent sessions when workspace metadata is $state', ({ phase, state, message }) => {
  localStorage.setItem(VISITS_KEY, JSON.stringify(['hidden', 'new']))
  panel({ phase, state })
  fireEvent.click(screen.getByText('最近打开'))
  const list = screen.getByRole('listbox')
  expect(list.childElementCount).toBe(0)
  fireEvent.change(screen.getByLabelText('搜索工作区或会话'), { target: { value: '归档任务' } })
  expect(list.childElementCount).toBe(0)
  expect(screen.getByRole('dialog').textContent).toContain(message)
})

it('opens the chosen workspace after mounting without reopening the switcher', () => {
  requestWorkspace('b')
  panel()
  expect(screen.getByRole('heading', { name: '支付平台' })).toBeTruthy()
  expect(screen.queryByRole('dialog')).toBeNull()
  fireEvent.click(screen.getByText('← 所有工作区'))
})

it('excludes archived visits from the panel switcher', () => {
  localStorage.setItem(VISITS_KEY, JSON.stringify(['hidden', 'new']))
  panel()
  fireEvent.click(screen.getByText('最近打开'))
  const input = screen.getByLabelText('搜索工作区或会话')
  fireEvent.change(input, { target: { value: '归档任务' } })
  expect(screen.queryAllByRole('option').filter(node => node.closest('[role=listbox]'))).toHaveLength(0)
  fireEvent.change(input, { target: { value: 'zfpt' } })
  fireEvent.keyDown(input, { key: 'Enter' })
  expect(screen.getByRole('heading', { name: '支付平台' })).toBeTruthy()
  expect(screen.queryByRole('dialog')).toBeNull()
  fireEvent.click(screen.getByText('← 所有工作区'))
})

it('sorts by actual visits even when another project has newer activity', () => {
  localStorage.setItem(VISITS_KEY, JSON.stringify(['new', 'old']))
  panel()
  fireEvent.change(screen.getByLabelText('排序'), { target: { value: 'visited' } })
  expect(document.querySelector('.wb-workspace-title')?.textContent).toBe('支付平台')
  fireEvent.change(screen.getByLabelText('排序'), { target: { value: 'manual' } })
  expect(document.querySelector('.wb-workspace-title')?.textContent).toBe('旧项目')
})

it('orders by visible activity, ignoring a newer archived session', () => {
  panel()
  search('')
  fireEvent.change(screen.getByLabelText('排序'), { target: { value: 'recent' } })
  expect(Array.from(document.querySelectorAll('.wb-workspace-title'), node => node.textContent)).toEqual(['支付平台', '旧项目'])
})

it('limits workspace search and restores the overview query and shell scroll after a detail remount', () => {
  const first = panel()
  const shell = first.container.firstElementChild as HTMLElement
  Object.defineProperty(shell, 'scrollHeight', { value: 1200 })
  search('支付平台')
  expect(screen.getByText('退款接口')).toBeTruthy()
  fireEvent.click(screen.getByTitle('筛选与插件设置'))
  fireEvent.change(screen.getByLabelText('范围'), { target: { value: 'workspaces' } })
  expect(screen.queryByText('退款接口')).toBeNull()
  expect(screen.queryByTitle('旧项目')).toBeNull()
  shell.scrollTop = 420
  fireEvent.click(screen.getByTitle('支付平台'))
  expect(shell.scrollTop).toBe(0)
  expect(screen.getByDisplayValue('')).toBeTruthy()
  search('退款')
  fireEvent.click(screen.getByText('退款接口'))
  first.unmount()
  const second = panel()
  const parent = second.container.firstElementChild as HTMLElement
  Object.defineProperty(parent, 'scrollHeight', { value: 1200 })
  expect(screen.getByDisplayValue('退款')).toBeTruthy()
  fireEvent.click(screen.getByText('← 所有工作区'))
  expect(parent.scrollTop).toBe(420)
  expect(screen.getByDisplayValue('支付平台')).toBeTruthy()
  expect(screen.queryByText('退款接口')).toBeNull()
  fireEvent.change(screen.getByLabelText('范围'), { target: { value: 'all' } })
  search('')
})
