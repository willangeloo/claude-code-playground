# Token Weather 0.2

A local extension of Token Weather from [claude-code-playground](https://github.com/anthropics/claude-code-playground). The original draws a live forecast of the context window in the band above the prompt. This version adds the session's estimated cost and your plan's usage limits to the same line.

```text
 ☂  Showers  67% context  134.4k / 200k  last turns ▁|▂|▅|█  ▲ +98.3k  ≈ €4.12 API est.  (5h - 23% | wk - 41%)
```

## Install

On any computer with Claude Code 2.1.287 or later:

```bash
claude plugin marketplace add willangeloo/claude-code-playground
claude plugin install token-weather@claude-code-playground-mods --scope user
```

To pick up later changes: `claude plugin marketplace update claude-code-playground-mods`.

## What the line shows

| Segment | Meaning |
|---|---|
| `☂  Showers  67% context` | How full the context window is (☀ under 25%, ☁, ☂, ☇, ↯ from 90%). |
| `134.4k / 200k` | Tokens used of the window. |
| `last turns ▁\|▂\|█` | One bar per turn, last 12 turns, `\|` between turns. Bars are relative to the fullest turn shown. |
| `▲ +98.3k` | What the last turn added. |
| `≈ €4.12 API est.` | The session's cost so far, as `/cost` and the status line total it. |
| `(5h - 23% \| wk - 41%)` | On a subscription, in bold: how much of the 5-hour and weekly limits is used. Yellow from 75%, red from 90%. |

On a narrow terminal the segments drop in this order: the trend, the chart, the token count, then the limits. The forecast and the cost always stay.

## About the cost

The figure comes from Claude Code's own cost ledger, `$.session.usage().cost.usd`: every API response of the session priced locally at Anthropic's list prices. It is an estimate, not a bill. On a subscription, usage inside the plan is not charged in dollars, so the figure is what the session would have cost at pay-as-you-go API prices. A `?` after the amount means a model with no known price was counted at another model's rates.

The cost covers the session as Claude Code counts it: a resumed session keeps counting from its first launch, and `/clear` starts over.

## Euros

Once every 12 hours the mod fetches the European Central Bank's USD to EUR rate from `api.frankfurter.dev` and keeps it between sessions. The request carries only the currency pair. If the fetch fails, the last rate fetched is used, then the fallback rate.

## Options

Set in Claude Code's config menu, or in settings under `pluginConfigs`:

| Option | Default | |
|---|---|---|
| `currency` | `EUR` | `EUR`, `USD` or `both`. With `USD`, nothing is fetched. |
| `liveRate` | `true` | Fetch the daily ECB rate. Off: the fallback rate only, no network. |
| `fallbackRate` | `0.92` | Euros per dollar when the live rate is off or unavailable. |
| `showLimits` | `true` | Show the plan's usage limits. |

## Notes

- Drawn on the terminal surface only.
- Another mod drawing above the prompt adds its own row.
- The terminal draws every row in its own font; a mod cannot choose one. Set the font in your terminal app.
- Tests: `claude plugin test <this folder>`.

## Dependencies

| Name | Version | License (SPDX) | Source |
| --- | --- | --- | --- |
| None | | | |

## Third-party notices

- Exchange rates come from the [Frankfurter API](https://frankfurter.dev), which publishes the European Central Bank's reference rates. It is a third-party service, used only when `liveRate` is on and the currency is not `USD`.

## License

Apache-2.0. Based on Token Weather, Copyright 2026 Anthropic PBC. Shared as-is; no support or maintenance is implied.
