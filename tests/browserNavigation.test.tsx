// @vitest-environment jsdom
import React from 'react'
import { afterEach, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { WorkspaceBrowser } from '../src/ui/WorkspaceBrowser.js'
import { VISITS_KEY } from '../src/ui/visits.js'
import { requestQuickSwitch } from '../src/ui/intents.js'
import type { BrowserServices } from '../src/ui/runtime.js'

const source = <T,>(snapshot: T) => ({ getSnapshot: () => snapshot, subscribe: () => () => {} })
function panel() {
  const services = {
    workspaces: source({ items: [
      { workspaceId: 'a', title: '旧项目', path: '/old', sessionIds: ['old', 'hidden'] },
      { workspaceId: 'b', title: '支付平台', path: '/pay', sessionIds: ['new'] },
    ], archivedSessionIds: ['hidden'], phase: 'ready' }),
    sessions: source({ ids: ['old', 'hidden', 'new'], byId: {
      old: { id: 'old', displayTitle: '旧任务', updatedAt: 10, running: false },
      hidden: { id: 'hidden', displayTitle: '归档任务', updatedAt: 30, running: false },
      new: { id: 'new', displayTitle: '退款接口', updatedAt: 20, running: false },
    }, phase: 'ready' }),
    sessionStatus: source(new Map()),
    uiWorkspace: { openSession() {} },
    workspaceController: {},
    renameSession: async () => {},
  } as unknown as BrowserServices
  return render(<div style={{ overflowY: 'auto' }}><WorkspaceBrowser {...services} /></div>)
}

const search = (value: string) => fireEvent.change(screen.getByLabelText('搜索工作区与会话'), { target: { value } })
afterEach(() => { cleanup(); localStorage.clear() })

it('accepts a sidebar switch request before mounting and excludes archived visits', () => {
  localStorage.setItem(VISITS_KEY, JSON.stringify(['hidden', 'new']))
  requestQuickSwitch()
  panel()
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
