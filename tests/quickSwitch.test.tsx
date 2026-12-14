// @vitest-environment jsdom
import React from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { QuickSwitch } from '../src/ui/QuickSwitch.js'

afterEach(cleanup)

it('starts a session only through the separate project button, never through result selection', () => {
  const props = fixture()
  const onStartSession = vi.fn()
  render(<QuickSwitch {...props} onStartSession={onStartSession} />)
  expect(screen.getAllByRole('button', { name: /新建会话/ })).toHaveLength(2)
  const box = screen.getByRole('combobox')
  fireEvent.change(box, { target: { value: 'zfpt' } })
  const add = screen.getByRole('button', { name: /新建会话.*north/ })
  expect(add.closest('[role=option]')).toBeNull()
  fireEvent.keyDown(box, { key: 'Enter' })
  expect(props.onWorkspace).toHaveBeenCalledWith('north')
  expect(onStartSession).not.toHaveBeenCalled()
  fireEvent.click(add)
  expect(onStartSession.mock.calls).toEqual([['north']])
  expect(props.onWorkspace).toHaveBeenCalledOnce()
  expect(props.onSession).not.toHaveBeenCalled()
  expect(props.onClose).not.toHaveBeenCalled()
  fireEvent.change(box, { target: { value: '退款' } })
  expect(screen.queryByRole('button', { name: /新建会话/ })).toBeNull()
})

it('disables creation until the workspace catalog is available', () => {
  const onStartSession = vi.fn()
  render(<QuickSwitch {...fixture()} status="正在加载" onStartSession={onStartSession} />)
  fireEvent.click(screen.getByRole('button', { name: /新建会话.*south/ }))
  expect(onStartSession).not.toHaveBeenCalled()
})

it('deduplicates visited projects and searches outside history until the query clears', () => {
  const props = fixture()
  props.workspaces[1].sessionIds.push('extra')
  props.sessions.push({ ...props.sessions[1], id: 'extra', displayTitle: '测试任务' })
  render(<QuickSwitch {...props} visits={['extra', 'south', 'missing']} />)
  expect(screen.getByRole('dialog', { name: '最近打开' })).toBeTruthy()
  expect(screen.getByRole('group', { name: '最近会话' }).querySelectorAll('[role=option]')).toHaveLength(2)
  expect(screen.getByRole('group', { name: '最近工作区' }).querySelectorAll('[role=option]')).toHaveLength(1)
  const box = screen.getByRole('combobox')
  fireEvent.change(box, { target: { value: 'north' } })
  expect(screen.getByRole('group', { name: '工作区' })).toBeTruthy()
  expect(screen.getByRole('group', { name: '会话' })).toBeTruthy()
  fireEvent.change(box, { target: { value: '' } })
  expect(screen.queryByTitle('/work/north')).toBeNull()
  expect(screen.getAllByRole('option')).toHaveLength(3)
})

it('offers search rather than backfilling unvisited projects', () => {
  render(<QuickSwitch {...fixture()} visits={[]} />)
  expect(screen.queryAllByRole('option')).toHaveLength(0)
  expect(screen.getByRole('status').textContent).toContain('输入关键词')
})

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
  expect(props.onWorkspace).toHaveBeenCalledWith('north')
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

it('distinguishes identical titles within one workspace even for matching ID suffixes', () => {
  const props = fixture()
  const ids = ['north-12345678', 'south-12345678']
  const workspaces = [{ ...props.workspaces[0], sessionIds: ids }]
  const sessions = ids.map(id => ({ ...props.sessions[0], id }))
  render(<QuickSwitch {...props} workspaces={workspaces} sessions={sessions} visits={ids} />)
  for (const id of ids) {
    const detail = screen.getByText(`#${id}`, { exact: false })
    expect(detail.textContent).toContain(new Date(1).toLocaleString())
    expect(detail.textContent).toContain('/work/north')
    fireEvent.click(detail)
    expect(props.onSession).toHaveBeenLastCalledWith(id)
  }
})

it('reveals the first result on a query change even if the selection is unchanged', () => {
  render(<QuickSwitch {...fixture()} />)
  const row = screen.getByRole('option', { selected: true })
  row.scrollIntoView = vi.fn()
  fireEvent.change(screen.getByRole('combobox'), { target: { value: '退款' } })
  expect(row.scrollIntoView).toHaveBeenCalledWith({ block: 'nearest' })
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
