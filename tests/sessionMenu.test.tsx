// @vitest-environment jsdom
import React from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { SessionRow, type SessionRowProps } from '../src/ui/cards.js'

afterEach(() => { cleanup(); vi.useRealTimers() })
const session = { id: 's', displayTitle: '接口', updatedAt: 0, running: true }
function row(overrides: Partial<SessionRowProps> = {}) {
  const props = { session, archived: false, pinned: false, busy: false, onAction: vi.fn(), onOpen: vi.fn(), onRename: vi.fn(), ...overrides }
  render(<SessionRow {...props} />)
  return props
}
const button = (name: string) => screen.getByRole('button', { name }) as HTMLButtonElement

it('exposes every action without a menu or navigation', () => {
  const { onOpen, onAction, onRename } = row()
  expect(screen.queryByRole('button', { name: /更多操作/ })).toBeNull()
  for (const label of ['置顶', '归档', '复制会话 ID', '分叉会话', '重命名']) {
    expect(button(label).querySelector('svg')).toBeTruthy()
    expect(button(label).title).toBe(label)
    fireEvent.click(button(label))
  }
  expect(vi.mocked(onAction).mock.calls).toEqual([['pin'], ['archive'], ['copy'], ['fork']])
  expect(onRename).toHaveBeenCalledOnce()
  expect(onOpen).not.toHaveBeenCalled()
})

it('marks archives in the heading, suppresses stale activity and offers restore', () => {
  const { onAction } = row({ archived: true })
  expect(screen.getByText('已归档').closest('.wb-session-heading')).toBeTruthy()
  expect(screen.queryByText('运行中')).toBeNull()
  expect(button('分叉会话').disabled).toBe(true)
  fireEvent.click(button('取消归档'))
  expect(onAction).toHaveBeenCalledWith('archive')
})

it('keeps draft restrictions and prioritizes live status', () => {
  row({ session: { ...session, blank: true }, badge: { kind: 'approval', label: '等待你的处理', glyph: '!' } })
  expect(screen.getByText('等待你的处理')).toBeTruthy()
  expect(button('重命名').disabled).toBe(true)
  expect(button('分叉会话').disabled).toBe(true)
  expect(button('复制会话 ID').disabled).toBe(false)
})

it('disables all action buttons while busy', () => {
  row({ busy: true })
  for (const label of ['置顶', '归档', '复制会话 ID', '分叉会话', '重命名']) expect(button(label).disabled).toBe(true)
})

it('updates recent activity from one shared timer and retains precise local time', () => {
  const now = new Date(2026, 5, 3, 12, 30)
  vi.useFakeTimers().setSystemTime(now)
  row({ session: { ...session, updatedAt: now.getTime() } })
  row({ session: { ...session, updatedAt: now.getTime() - 22 * 60_000 } })
  expect(screen.getByText('刚刚').title).toBe(`最近活动：${now.toLocaleString()}`)
  expect(vi.getTimerCount()).toBe(1)
  act(() => { vi.advanceTimersByTime(60_000) })
  expect(screen.getByText('1 分钟前')).toBeTruthy()
  expect(screen.getByText('23 分钟前')).toBeTruthy()
  cleanup()
  expect(vi.getTimerCount()).toBe(0)
})

it.each([
  [new Date(2026, 5, 3, 11, 30), '今天 11:30'],
  [new Date(2026, 5, 2, 20, 9), '昨天 20:09'],
  [new Date(2026, 4, 31, 8, 32), '5 月 31 日 08:32'],
  [new Date(2025, 10, 1), '2025-11-01'],
] as const)('presents the local date %s as %s', (date, label) => {
  vi.useFakeTimers().setSystemTime(new Date(2026, 5, 3, 12, 30))
  row({ session: { ...session, updatedAt: date.getTime() } })
  expect(screen.getByText(label).getAttribute('datetime')).toBe(date.toISOString())
})
