// @vitest-environment jsdom
import React from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { SessionRow, type SessionRowProps } from '../src/ui/cards.js'

afterEach(cleanup)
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
  for (const label of ['置顶', '归档', '复制会话 ID', '分叉会话', '重命名']) fireEvent.click(button(label))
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
