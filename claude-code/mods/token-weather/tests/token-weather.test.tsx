// Copyright 2026 Anthropic PBC
// Modifications copyright 2026 willangeloo
// SPDX-License-Identifier: Apache-2.0
//
import { expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import type { On } from 'claude-code'

const band = (bodyColumns: number) =>
  ({
    plugin: 'token-weather',
    component: 'AbovePrompt',
    surface: 'terminal',
    props: {
      hasSurvey: false,
      isCollapsed: false,
      isWorking: false,
      maxRows: 10,
      bodyColumns,
      scroll: { offset: 0, bodyRows: 10 },
      view: {},
      rows: [],
    },
  }) as const

type Usage = { tokens: number; usd: number; limits: { kind: string; percentUsed: number }[] }

// Stands in for the engine: the session's usage, the rate service, the store and clock.
function engine(on: On, usage: { now: Usage }, rate: number | null) {
  mock.store(on)
  mock.clock(on, { now: 1_000_000 })
  let fetches = 0
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('turn.complete', () => ({ text: '' }))
  on('session.usage', () => ({
    value: {
      startedAt: 0,
      context: { tokens: usage.now.tokens, window: 200_000, percent: (usage.now.tokens / 200_000) * 100 },
      rateLimits: usage.now.limits,
      cost: { usd: usage.now.usd },
    },
  }))
  on('http.fetch', () => {
    fetches += 1
    return rate === null
      ? { value: { status: 503, ok: false, headers: {}, text: '' } }
      : { value: { status: 200, ok: true, headers: {}, text: JSON.stringify({ date: '2026-12-11', rates: { EUR: rate } }) } }
  })
  return { fetches: () => fetches }
}

const turn = { answer: '', durationMs: 1, isAborted: false, turnId: 't', reason: 'answer' } as const

async function twoTurns($: Engine, usage: { now: Usage }) {
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  usage.now = { tokens: 20_000, usd: 0.5, limits: [{ kind: 'five_hour', percentUsed: 12 }] }
  await $.turn.complete({ ...turn, turnId: 't1' })
  usage.now = { tokens: 60_000, usd: 2, limits: [{ kind: 'five_hour', percentUsed: 23.4 }, { kind: 'seven_day', percentUsed: 81 }] }
  await $.turn.complete({ ...turn, turnId: 't2' })
}

test('a wide band shows the forecast, the chart with separators, the cost in euros and the limits', async ($, on) => {
  const usage = { now: { tokens: 0, usd: 0, limits: [] } as Usage }
  engine(on, usage, 0.9)
  await twoTurns($, usage)

  const ui = await $.ui.mount(band(140))
  expect((await ui.find({ type: 'Text', text: /Cloudy/ }))?.text).toContain('Cloudy')
  expect((await ui.find({ type: 'Text', text: /30% context/ }))?.text).toContain('30% context')
  expect((await ui.find({ type: 'Text', text: /^\|$/ }))?.text).toBe('|')
  expect((await ui.find({ type: 'Text', text: /≈/ }))?.text).toBe('≈ €1.80')
  expect((await ui.find({ type: 'Text', text: /^5h/ }))?.text).toBe('5h - 23%')
  expect((await ui.find({ type: 'Text', text: /^wk/ }))?.text).toBe('wk - 81%')
  expect((await ui.find({ type: 'Text', text: /^\($/ }))?.text).toBe('(')
  expect((await ui.find({ type: 'Text', text: /^ \| $/ }))?.text).toBe(' | ')
  expect((await ui.find({ type: 'Text', text: /^\)$/ }))?.text).toBe(')')
  expect((await ui.find({ type: 'Text', text: /▲/ }))?.text).toBe('▲ +40k')
  await ui.unmount()
})

test('a narrow band keeps the forecast and the cost, and drops the chart first', async ($, on) => {
  const usage = { now: { tokens: 0, usd: 0, limits: [] } as Usage }
  engine(on, usage, 0.9)
  await twoTurns($, usage)

  const ui = await $.ui.mount(band(50))
  expect((await ui.find({ type: 'Text', text: /≈/ }))?.text).toBe('≈ €1.80')
  expect(await ui.find({ type: 'Text', text: /last turns/ })).toBeFalsy()
  expect(await ui.find({ type: 'Text', text: /▲/ })).toBeFalsy()
  await ui.unmount()
})

test('with the rate service down, euros use the fallback rate', async ($, on) => {
  const usage = { now: { tokens: 0, usd: 0, limits: [] } as Usage }
  engine(on, usage, null)
  await twoTurns($, usage)

  const ui = await $.ui.mount(band(140))
  expect((await ui.find({ type: 'Text', text: /≈/ }))?.text).toBe('≈ €1.84')
  await ui.unmount()
})

test('in dollars, nothing is fetched', { options: { currency: 'USD' } }, async ($, on) => {
  const usage = { now: { tokens: 0, usd: 0, limits: [] } as Usage }
  const host = engine(on, usage, 0.9)
  await twoTurns($, usage)

  const ui = await $.ui.mount(band(140))
  expect((await ui.find({ type: 'Text', text: /≈/ }))?.text).toBe('≈ $2.00')
  expect(host.fetches()).toBe(0)
  await ui.unmount()
})

test('with limits off and no subscription, no limits segment is drawn', { options: { showLimits: false } }, async ($, on) => {
  const usage = { now: { tokens: 0, usd: 0, limits: [] } as Usage }
  engine(on, usage, 0.9)
  await twoTurns($, usage)

  const ui = await $.ui.mount(band(140))
  expect(await ui.find({ type: 'Text', text: /^5h/ })).toBeFalsy()
  await ui.unmount()
})
