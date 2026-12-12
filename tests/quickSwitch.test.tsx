// @vitest-environment jsdom
import React from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { QuickSwitch } from '../src/ui/QuickSwitch.js'

afterEach(cleanup)

function fixture() {
  const workspaces = ['north', 'south'].map(workspaceId => ({
    workspaceId, title: '支付平台', path: `/work/${workspaceId}`, sessionIds: [workspaceId],
  }))
  const sessions = workspaces.map(w => ({ id: w.workspaceId, displayTitle: '退款接口', running: false, updatedAt: 1 }))
  return { workspaces, sessions, visits: ['missing', 'south', 'north'], onSession: vi.fn(), onWorkspace: vi.fn(), onClose: vi.fn() }
}

it('resolves recent session ids only from supplied targets; distinguishes same-id workspaces', () => {
  const props = fixture()
  render(<QuickSwitch {...props} />)
  const box = screen.getByRole('combobox')
  expect(document.activeElement).toBe(box)
  expect(screen.getAllByRole('option')).toHaveLength(4)
  fireEvent.keyDown(box, { key: 'Enter' })
  expect(props.onSession).toHaveBeenCalledWith('south')
  fireEvent.keyDown(box, { key: 'ArrowUp' })
  fireEvent.keyDown(box, { key: 'Enter' })
  expect(props.onWorkspace).toHaveBeenCalledWith('south')
  fireEvent.click(screen.getByTitle('/work/north'))
  expect(props.onWorkspace).toHaveBeenLastCalledWith('north')
})

it.each(['zfpt', 'zhifupingtai', '支付平台', '平台'])('prioritizes direct name match over recent owner matches: %s', value => {
  const props = fixture()
  render(<QuickSwitch {...props} />)
  const box = screen.getByRole('combobox')
  fireEvent.change(box, { target: { value } })
  fireEvent.keyDown(box, { key: 'Enter' })
  expect(props.onWorkspace).toHaveBeenCalledWith('north')
  expect(props.onSession).not.toHaveBeenCalled()
})

it.each(['zfpt tuikuan /NORTH', '支付 tkjk north', 'zhifu 退款 /work/north'])('matches owner and session terms: %s', value => {
  const props = fixture()
  render(<QuickSwitch {...props} />)
  const box = screen.getByRole('combobox')
  fireEvent.change(box, { target: { value } })
  expect(screen.getByRole('option').textContent).toContain('/work/north')
  fireEvent.keyDown(box, { key: 'Enter' })
  expect(props.onSession).toHaveBeenCalledWith('north')
})

it('keeps selection by id as rows reorder and never silently substitutes a removed target', () => {
  const props = fixture()
  const { rerender } = render(<QuickSwitch {...props} />)
  const box = screen.getByRole('combobox')
  fireEvent.keyDown(box, { key: 'ArrowDown' })
  rerender(<QuickSwitch {...props} visits={['north']} />)
  expect(screen.getByRole('option', { selected: true }).textContent).toContain('/work/north')
  rerender(<QuickSwitch {...props} sessions={props.sessions.slice(1)} />)
  fireEvent.keyDown(box, { key: 'Enter' })
  expect(props.onSession).not.toHaveBeenCalled()
  expect(props.onWorkspace).not.toHaveBeenCalled()
  fireEvent.change(box, { target: { value: 'no-match' } })
  expect(screen.getByRole('status').textContent).toContain('没有匹配')
})

it('protects composition keys, cancels and returns focus to the launcher', () => {
  const props = fixture()
  const launcher = document.body.appendChild(document.createElement('button'))
  launcher.focus()
  const { unmount } = render(<QuickSwitch {...props} />)
  const box = screen.getByRole('combobox')
  fireEvent.compositionStart(box)
  for (const key of ['ArrowDown', 'Enter', 'Escape']) fireEvent.keyDown(box, { key })
  expect(props.onSession).not.toHaveBeenCalled()
  expect(props.onClose).not.toHaveBeenCalled()
  fireEvent.compositionEnd(box)
  fireEvent.keyDown(box, { key: 'Escape' })
  expect(props.onClose).toHaveBeenCalledOnce()
  unmount()
  expect(document.activeElement).toBe(launcher)
  launcher.remove()
})
