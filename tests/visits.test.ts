// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { parseBrowserPreferences } from '../src/logic.js'
import { createOpenedSessionController } from '../src/ui/openedSessions.js'
import type { SessionCatalogSnapshot } from '../src/ui/runtime.js'
import { useVisitIds, VISITS_KEY } from '../src/ui/visits.js'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  localStorage.clear()
})

function setup(active: string) {
  const ids = ['a', 'b', 'c', 'd', 'child']
  function snapshot(current: string, incomplete = false): SessionCatalogSnapshot {
    return {
      ids, phase: 'ready',
      byId: Object.fromEntries(ids.map(id => [id, {
        id, displayTitle: `private ${id}`, updatedAt: 1, running: false,
        origin: id === 'child' ? 'subagent' as const : undefined,
        retainedBy: incomplete && id === 'child' ? undefined : { mainView: Number(id === current) },
      }])),
    }
  }
  let state = snapshot(active)
  let publish = () => {}
  const controller = createOpenedSessionController({
    getSnapshot: () => state,
    subscribe(listener) { publish = listener; return () => { publish = () => {} } },
  })
  const { result } = renderHook(useVisitIds)
  return {
    controller, result,
    enter(id: string, incomplete = false) {
      act(() => { state = snapshot(id, incomplete); publish() })
    },
  }
}

it('accepts visited without changing manual defaults', () => {
  expect(parseBrowserPreferences('{"schemaVersion":1,"workspaceOrder":"visited"}').workspaceOrder).toBe('visited')
  expect(parseBrowserPreferences('{"schemaVersion":1}').workspaceOrder).toBe('manual')
})

it('promotes visits independently of first-open order and ignores unreliable snapshots and children', () => {
  const { controller, result, enter } = setup('a')
  enter('b')
  enter('a')
  enter('c', true)
  enter('child')
  expect(result.current).toEqual(['a', 'b'])
  expect(controller.store.getSnapshot()).toEqual(['a', 'b'])
  expect(localStorage.getItem(VISITS_KEY)).toBe('["a","b"]')
  controller.dispose()
})

it('restores without reordering, reads other tabs and ignores background refreshes', () => {
  localStorage.setItem(VISITS_KEY, '["b","a","b",null]')
  const { controller, result, enter } = setup('a')
  expect(result.current).toEqual(['b', 'a'])
  localStorage.setItem(VISITS_KEY, '["c","b","a"]')
  act(() => { window.dispatchEvent(new StorageEvent('storage', { key: VISITS_KEY })) })
  enter('a')
  expect(result.current).toEqual(['c', 'b', 'a'])
  enter('b')
  expect(result.current).toEqual(['b', 'c', 'a'])
  controller.dispose()
})

it('keeps the latest ordering through denied writes and resumes persistence on the next visit', () => {
  const { controller, result, enter } = setup('a')
  const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw Error('quota') })
  enter('b')
  enter('c')
  expect(result.current).toEqual(['c', 'b', 'a'])
  spy.mockRestore()
  enter('a')
  expect(localStorage.getItem(VISITS_KEY)).toBe('["a","c","b"]')
  controller.dispose()
})

it('rebases only unsaved visits on other tabs even before their storage events arrive', () => {
  const { controller, result, enter } = setup('a')
  const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw Error('quota') })
  enter('b')
  spy.mockRestore()
  localStorage.setItem(VISITS_KEY, '["c","a"]')
  act(() => { window.dispatchEvent(new StorageEvent('storage', { key: VISITS_KEY })) })
  expect(result.current).toEqual(['b', 'c', 'a'])
  // A second tab updates storage again before the notification is delivered.
  localStorage.setItem(VISITS_KEY, '["c","b"]')
  enter('d')
  expect(result.current).toEqual(['d', 'b', 'c'])
  expect(localStorage.getItem(VISITS_KEY)).toBe('["d","b","c"]')
  controller.dispose()
})
