// Copyright 2026 Anthropic PBC
// Modifications copyright 2026 willangeloo
// SPDX-License-Identifier: Apache-2.0
//
// Token Weather 0.2: a live forecast of the context window, above the prompt,
// with the session's estimated API cost and the plan's usage limits.
//
// Based on Token Weather 0.1 from claude-code-playground (Apache-2.0,
// Copyright 2026 Anthropic PBC). Changes: the cost and limits segments, the
// daily ECB rate, separators between the chart's bars, and a layout that drops
// the least useful segments first on a narrow terminal.
//
// session.start: take a first reading, and settle the USD to EUR rate.
// turn.complete: after each main-loop turn, read the context fill and cost.
// session.measure: keep the cost and limits current between turns.
// ui.render (AbovePrompt): draw the band as one line.

import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, RenderChildren } from 'claude-code'

import type { Fx, Limit, Reading, Spend } from '../types'

const HISTORY = 12
const BARS = '▁▂▃▄▅▆▇█'
const GAP = 2
const FX_URL = 'https://api.frankfurter.dev/v1/latest?base=USD&symbols=EUR'
const FX_MAX_AGE_MS = 12 * 60 * 60 * 1000
const FX_TIMEOUT_MS = 5000
const DEFAULT_RATE = 0.92

// Forecast bands, by percent of the window used. Single-width text symbols,
// not emoji, so they line up in every terminal font.
const FORECAST = [
  { upTo: 25, icon: '☀', word: 'Clear', color: 'yellow' },
  { upTo: 50, icon: '☁', word: 'Cloudy', color: 'cyan' },
  { upTo: 75, icon: '☂', word: 'Showers', color: 'blue' },
  { upTo: 90, icon: '☇', word: 'Storm', color: 'magenta' },
  { upTo: Infinity, icon: '↯', word: 'Compact soon', color: 'red' },
] as const

const LIMIT_NAMES: Record<string, string> = { five_hour: '5h', seven_day: 'wk', spend_limit: 'spend' }

const readingsAtom = atom({ plugin: 'token-weather', key: 'readings' } as const, [] as Reading[])
const spendAtom = atom({ plugin: 'token-weather', key: 'spend' } as const, null as Spend | null)
const fxAtom = atom({ plugin: 'token-weather', key: 'fx' } as const, null as Fx | null)

type Currency = 'EUR' | 'USD' | 'both'
type Settings = { currency: Currency; liveRate: boolean; fallbackRate: number; showLimits: boolean }

type UsageCost = { usd: number; hasUnknownPrice?: true } | undefined
type UsageLimit = { kind: string; percentUsed: number }

export const register: Register = (on, options) => {
  const settings: Settings = {
    currency: options.currency === 'USD' || options.currency === 'both' ? options.currency : 'EUR',
    liveRate: options.liveRate !== false,
    fallbackRate: typeof options.fallbackRate === 'number' && options.fallbackRate > 0 ? options.fallbackRate : DEFAULT_RATE,
    showLimits: options.showLimits !== false,
  }

  on('session.start', async ($, e, next) => {
    const result = await next(e)
    await takeReading($)
    if (settings.currency !== 'USD') {
      await settleRate($, settings)
    }
    return result
  })

  on('turn.complete', async ($, e, next) => {
    const result = await next(e)
    if (!e.agentId) {
      await takeReading($)
    }
    return result
  })

  on('session.measure', async ($, e, next) => {
    const result = await next(e)
    try {
      await update($, spendAtom, () => toSpend(e.cost, e.rateLimits))
    } catch {
      // Keep the last figures.
    }
    return result
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) {
      return next(e)
    }
    const readings = await read($, readingsAtom)
    if (readings.length === 0) {
      return next(e)
    }
    const spend = await read($, spendAtom)
    const fx = await read($, fxAtom)
    const { Box, Text } = $.ui.resolve(e)

    const now = readings[readings.length - 1]
    if (!now) {
      return next(e)
    }
    const f = forecastFor(now.percent)
    const segments: Segment[] = []

    // 0: the forecast, always shown.
    const weather = `${f.icon}  ${f.word}  ${now.percent}% context`
    segments.push({
      key: 'weather',
      drop: 0,
      width: weather.length,
      node: (
        <Box key="weather" flexDirection="row">
          <Text color={f.color} bold>{`${f.icon}  ${f.word}`}</Text>
          <Text>{`  ${now.percent}% context`}</Text>
        </Box>
      ),
    })

    // 3: tokens used of the window.
    const tokens = `${short(now.tokens)} / ${short(now.window)}`
    segments.push({ key: 'tokens', drop: 3, width: tokens.length, node: <Text key="tokens" dimColor>{tokens}</Text> })

    // 4: the chart of the last turns, a bar per turn, "|" between turns.
    const bars = chart(readings)
    const label = 'last turns '
    segments.push({
      key: 'chart',
      drop: 4,
      width: label.length + bars.length * 2 - 1,
      node: (
        <Box key="chart" flexDirection="row">
          <Text dimColor>{label}</Text>
          {bars.flatMap((bar, i) => [
            ...(i > 0 ? [<Text key={`s${i}`} dimColor>|</Text>] : []),
            <Text key={`b${i}`} color={f.color}>{bar}</Text>,
          ])}
        </Box>
      ),
    })

    // 5: what the last turn added.
    const trend = trendText(readings)
    if (trend) {
      segments.push({ key: 'trend', drop: 5, width: trend.length, node: <Text key="trend" dimColor>{trend}</Text> })
    }

    // 1: the session's estimated cost at API list prices.
    if (spend) {
      const amount = `≈ ${money(spend.usd, fx, settings)}${spend.hasUnknownPrice ? '?' : ''}`
      const note = ' API est.'
      segments.push({
        key: 'cost',
        drop: 1,
        width: amount.length + note.length,
        node: (
          <Box key="cost" flexDirection="row">
            <Text color="green" bold>{amount}</Text>
            <Text dimColor>{note}</Text>
          </Box>
        ),
      })
    }

    // 2: the plan's usage limits, on a subscription, in bold: (5h - 23% | wk - 41%).
    if (settings.showLimits && spend && spend.limits.length > 0) {
      const items = spend.limits.map(l => ({ name: LIMIT_NAMES[l.kind] ?? l.kind, pct: Math.round(l.percentUsed) }))
      const text = `(${items.map(i => `${i.name} - ${i.pct}%`).join(' | ')})`
      segments.push({
        key: 'limits',
        drop: 2,
        width: text.length,
        node: (
          <Box key="limits" flexDirection="row">
            <Text bold>(</Text>
            {items.flatMap((item, i) => [
              ...(i > 0 ? [<Text key={`d${i}`} bold> | </Text>] : []),
              <Text key={`l${i}`} bold color={limitColor(item.pct)}>{`${item.name} - ${item.pct}%`}</Text>,
            ])}
            <Text bold>)</Text>
          </Box>
        ),
      })
    }

    const shown = fit(segments, (e.props.bodyColumns ?? 80) - 2)
    return (
      <Box flexDirection="row" paddingX={1}>
        {shown.flatMap((s, i) => [...(i > 0 ? [<Text key={`g${i}`}>{' '.repeat(GAP)}</Text>] : []), s.node])}
      </Box>
    )
  })
}

type Segment = { key: string; drop: number; width: number; node: RenderChildren }

// Drops the segments with the highest `drop` first until the line fits.
function fit(segments: Segment[], columns: number): Segment[] {
  let shown = segments
  const total = (list: Segment[]) => list.reduce((sum, s) => sum + s.width, 0) + GAP * Math.max(0, list.length - 1)
  while (shown.length > 1 && total(shown) > columns) {
    const worst = Math.max(...shown.map(s => s.drop))
    if (worst === 0) break
    shown = shown.filter(s => s.drop !== worst)
  }
  return shown
}

async function takeReading($: EngineInterface) {
  try {
    const usage = await $.session.usage()
    await update($, spendAtom, () => toSpend(usage.cost, usage.rateLimits))
    const context = usage.context
    if (!context || !context.window) {
      return
    }
    const tokens = context.tokens ?? 0
    const percent = Math.round(context.percent ?? (tokens / context.window) * 100)
    await update($, readingsAtom, (old: Reading[]) => {
      // The session.start reading is 0 before any response; drop it once real readings arrive.
      const kept = old.filter(r => r.tokens > 0)
      return [...kept, { tokens, window: context.window, percent }].slice(-HISTORY)
    })
  } catch {
    // No reading this turn; the band keeps the last one.
  }
}

// Sets the USD to EUR rate: the cached ECB rate while fresh, else a new fetch,
// else the last ECB rate known, else the fallback from the settings.
async function settleRate($: EngineInterface, settings: Settings) {
  const fallback: Fx = { rate: settings.fallbackRate, source: 'fallback', date: '' }
  if (!settings.liveRate) {
    await update($, fxAtom, () => fallback)
    return
  }
  let cached: { rate: number; date: string; fetchedAt: number } | undefined
  try {
    const stored = (await $.store.get('fx')) as typeof cached
    if (stored && typeof stored.rate === 'number' && stored.rate > 0) {
      cached = stored
    }
    const now: number = await $.clock.now()
    if (cached && now - cached.fetchedAt < FX_MAX_AGE_MS) {
      await update($, fxAtom, () => ({ rate: cached!.rate, source: 'ecb' as const, date: cached!.date }))
      return
    }
    const response = await $.http.fetch(FX_URL, { timeoutMs: FX_TIMEOUT_MS })
    if (response.ok) {
      const body = JSON.parse(response.text)
      const rate = body?.rates?.EUR
      if (typeof rate === 'number' && rate > 0) {
        const date = String(body.date ?? '')
        await $.store.set('fx', { rate, date, fetchedAt: now })
        await update($, fxAtom, () => ({ rate, source: 'ecb' as const, date }))
        return
      }
    }
  } catch {
    // Offline or refused: fall through.
  }
  if (cached) {
    await update($, fxAtom, () => ({ rate: cached!.rate, source: 'ecb' as const, date: cached!.date }))
    return
  }
  await update($, fxAtom, () => fallback)
}

function toSpend(cost: UsageCost, limits: readonly UsageLimit[] | undefined): Spend {
  return {
    usd: cost?.usd ?? 0,
    hasUnknownPrice: cost?.hasUnknownPrice === true,
    limits: (limits ?? []).map((l): Limit => ({ kind: l.kind, percentUsed: l.percentUsed })),
  }
}

function money(usd: number, fx: Fx | null, settings: Settings): string {
  const eur = usd * (fx?.rate ?? settings.fallbackRate)
  const fmt = (n: number, sym: string) => `${sym}${n >= 1 ? n.toFixed(2) : n.toFixed(3)}`
  if (settings.currency === 'USD') return fmt(usd, '$')
  if (settings.currency === 'both') return `${fmt(usd, '$')} / ${fmt(eur, '€')}`
  return fmt(eur, '€')
}

function limitColor(pct: number): string | undefined {
  if (pct >= 90) return 'red'
  if (pct >= 75) return 'yellow'
  return undefined
}

function forecastFor(percent: number) {
  return FORECAST.find(band => percent < band.upTo) ?? FORECAST[4]
}

// Bars scale to the busiest reading shown, so growth shows at any fill level.
function chart(readings: Reading[]): string[] {
  const top = Math.max(...readings.map(r => r.tokens), 1)
  return readings.map(r => BARS.charAt(Math.min(BARS.length - 1, Math.floor((r.tokens / top) * (BARS.length - 1)))))
}

function trendText(readings: Reading[]): string {
  const last = readings[readings.length - 1]
  const before = readings[readings.length - 2]
  if (!last || !before) return ''
  const delta = last.tokens - before.tokens
  if (delta > 0) return `▲ +${short(delta)}`
  if (delta < 0) return `▼ ${short(-delta)}`
  return 'steady'
}

function short(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n % 1_000_000 === 0 ? 0 : 1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(n % 1_000 === 0 ? 0 : 1)}k`
  return String(n)
}
