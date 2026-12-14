// Copyright 2026 Anthropic PBC
// Modifications copyright 2026 willangeloo
// SPDX-License-Identifier: Apache-2.0
//
// One context reading per main-loop turn, oldest first.
export type Reading = { tokens: number; window: number; percent: number }

// One plan-limit window, as the last response reported it.
export type Limit = { kind: string; percentUsed: number }

// The session's estimated cost and plan limits, as the status line has them.
export type Spend = { usd: number; hasUnknownPrice: boolean; limits: Limit[] }

// The USD to EUR rate in use, and where it came from.
export type Fx = { rate: number; source: 'ecb' | 'fallback'; date: string }

declare module 'claude-code' {
  interface PluginState {
    'token-weather': {
      readings: Reading[]
      spend: Spend | null
      fx: Fx | null
    }
  }
}
