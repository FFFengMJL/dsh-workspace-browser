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
  return { ...props, more: screen.getByRole('button', { name: /更多操作/ }) }
}

it('keeps actions separate from navigation and restores focus before a dialog opens', () => {
  const { more, onOpen, onAction } = row({ onRename: () => expect(document.activeElement).toBe(more) })
  expect(screen.getAllByRole('button')).toHaveLength(3)
  fireEvent.click(screen.getByRole('button', { name: '置顶' }))
  fireEvent.click(more)
  fireEvent.click(screen.getByText('重命名'))
  for (const text of ['分叉会话', '复制会话 ID', '归档']) {
    fireEvent.click(more)
    fireEvent.click(screen.getByText(text))
    expect(screen.queryByRole('menu')).toBeNull()
  }
  expect(vi.mocked(onAction).mock.calls).toEqual([['pin'], ['fork'], ['copy'], ['archive']])
  expect(onOpen).not.toHaveBeenCalled()
})

it('wraps focus past disabled actions and closes on Escape or outside press', () => {
  const { more } = row({ archived: true, session: { ...session, blank: true } })
  fireEvent.keyDown(more, { key: 'ArrowUp' })
  expect(document.activeElement).toBe(screen.getByText('恢复归档'))
  fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' })
  expect(document.activeElement).toBe(screen.getByText('复制会话 ID'))
  fireEvent.keyDown(document.activeElement!, { key: 'Escape' })
  expect(document.activeElement).toBe(more)
  fireEvent.click(more)
  fireEvent.pointerDown(document.body)
  expect(screen.queryByRole('menu')).toBeNull()
})

it('flips above a bottom-edge trigger and prefers status over catalog running', () => {
  const { more } = row({ badge: { kind: 'approval', label: '等待你的处理', glyph: '!' } })
  expect(screen.queryByText('运行中')).toBeNull()
  expect(screen.getByText('等待你的处理')).toBeTruthy()
  vi.spyOn(more, 'getBoundingClientRect').mockReturnValue(new DOMRect(300, window.innerHeight - 40, 30, 30))
  fireEvent.click(more)
  expect(screen.getByRole('menu').dataset.side).toBe('above')
})
