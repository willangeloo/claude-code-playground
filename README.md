# claude-code-playground

## Token Weather 0.2 (this fork)

This fork adds Token Weather 0.2, an update of the [Token Weather](claude-code/mods/token-weather/) mod. Below is how to install and use it. The rest of this README, after the line, is the original from [anthropics/claude-code-playground](https://github.com/anthropics/claude-code-playground).

Token Weather is a Claude Code mod. It adds one line above the message box that shows how full Claude's context is, the session's estimated cost, and your plan limits:

```text
☂  Showers  67% context  134.4k / 200k  last turns ▁|▂|▅|█  ▲ +98.3k  ≈ €4.12 API est.  (5h - 23% | wk - 41%)
```

| Part | What it means |
|---|---|
| `☂  Showers  67% context` | How full the context window is: ☀ Clear, ☁ Cloudy, ☂ Showers, ☇ Storm, ↯ Compact soon. |
| `134.4k / 200k` | Tokens used out of the window. |
| `last turns ▁\|▂\|█` | One bar per turn, for the last 12 turns. |
| `▲ +98.3k` | How much the last turn added. |
| `≈ €4.12 API est.` | What the session would cost at Anthropic's API list prices. An estimate: on a Claude subscription you are not charged this. |
| `(5h - 23% \| wk - 41%)` | Subscription only: how much of your 5-hour and weekly limits is used. Turns yellow at 75%, red at 90%. |


### Before you start

- Claude Code **2.1.287 or later**. Check with `claude --version`; upgrade with `claude update`.
- Works in the terminal (`claude`) and in local sessions of the Claude desktop app's **Code** tab. It does not load in cloud sessions or WSL sessions.

### Install

#### Option A: from a terminal (recommended)

Open any terminal (PowerShell, Terminal, or the Terminal panel in the Claude desktop app) and run:

```bash
claude plugin marketplace add willangeloo/claude-code-playground
```

```bash
claude plugin install token-weather@claude-code-playground-mods --scope user
```

This installs it for your user account on this computer, so it applies to both terminal sessions and the desktop app's local Code sessions.

If `claude` is not recognized, install the Claude Code command-line tool first (see https://code.claude.com/docs), or use Option B.

#### Option B: inside the Claude desktop app

In a **local** session of the **Code** tab, type this in the message box and send it:

```text
/plugin install token-weather --marketplace willangeloo/claude-code-playground
```

If the app doesn't accept it, use Option A.

### Check that it works

1. Start a **new** session: run `claude` in a terminal, or open a new local session in the desktop app's Code tab.
2. Send any short message.
3. After the reply, look just above the message box. You should see the weather line.

To see whether it's installed: `claude plugin list` should list `token-weather@claude-code-playground-mods` as **enabled**.

### Settings

Inside a Claude Code session, run:

```text
/plugin configure token-weather@claude-code-playground-mods
```

| Setting | Default | What it does |
|---|---|---|
| `currency` | `EUR` | `EUR`, `USD` or `both`. |
| `liveRate` | on | Fetch the daily European Central Bank USD→EUR rate. Off: use the fallback rate, no network. |
| `fallbackRate` | `0.92` | Euros per dollar when the live rate is off or unavailable. |
| `showLimits` | on | Show the subscription limits part. |

### Updates

Updates are not automatic. To get the latest version:

```bash
claude plugin marketplace update claude-code-playground-mods
```

Then start a new session.

### Uninstall

```bash
claude plugin uninstall token-weather@claude-code-playground-mods --scope user
```

```bash
claude plugin marketplace remove claude-code-playground-mods
```

### Privacy

- The mod reads Claude Code's own usage figures on your computer. It sends nothing about you or your sessions anywhere.
- Its only network request is the exchange rate from `api.frankfurter.dev`, at most twice a day, carrying only the currency pair (USD→EUR). Set `currency` to `USD` or turn `liveRate` off to stop it.

### Troubleshooting

| Problem | Try |
|---|---|
| No line above the message box | Start a new session and send a message: the line appears after the first reply. Check `claude plugin list` shows it enabled. |
| Cost shows but no `(5h … \| wk …)` | Normal on an API account. Limits only appear on a Claude subscription. |
| Cost in dollars looks different from `/cost` | `/cost` is in dollars; the line converts to euros by default. |
| `claude` command not found | Install the Claude Code command-line tool, or use Option B. |

Token Weather 0.2 is Apache-2.0, based on Anthropic's Token Weather, and shared as-is with no support or maintenance implied.

---

A playground of Claude Code setups, skills and demos from Anthropic DevRel. Maintained by the Anthropic DevRel team; not accepting external contributions.

> **Please read before using anything here**
>
> - This is not an official Anthropic product. It is a playground: things the Anthropic DevRel team found useful or fun and wanted to share.
> - Entries are provided as-is, with no support and no guarantee they still work. The DevRel team maintains the repository, but examples may break as Claude Code, the Claude API and the models change.
> - We're not accepting outside contributions yet. Issues and pull requests from outside Anthropic may be closed without review. See [CONTRIBUTING.md](CONTRIBUTING.md).
> - Nothing here is best-practice canon. Treat it as "here is what we did", not "here is what you should do".

## What this is

A collection of things the DevRel team is excited to share:

- **How we actually set up Claude Code** — real hooks, `CLAUDE.md` files, `settings.json` examples and end-to-end personal workflows, with commentary on why.
- **Demos of what is possible** — the result plus the story of how it was made, rather than a template to fork.
- **Reusable skills** we use ourselves that are not part of the official plugin marketplace.
- **Launch demos** — demos shown at model launches, with the exact prompt and setup so you can try them yourself.

## Directory map

| Directory | What lives there |
| --- | --- |
| [`claude-code/hooks/`](claude-code/hooks/) | Hook examples, one folder per hook |
| [`claude-code/claude-md/`](claude-code/claude-md/) | Real `CLAUDE.md` files with commentary |
| [`claude-code/settings/`](claude-code/settings/) | `settings.json` examples |
| [`claude-code/workflows/`](claude-code/workflows/) | End-to-end personal setups, one folder per person or workflow |
| [`claude-code/mods/`](claude-code/mods/) | Mods: plugins that change what Claude Code does or draw their own UI, one folder per mod |
| [`skills/`](skills/) | Reusable skills that are not in the official marketplace |
| [`demos/`](demos/) | Art-of-the-possible demos, each with how it was built |
| [`launch-demos/`](launch-demos/) | Demos shown at model launches, with the exact prompt and setup |
| [`_template/`](_template/) | The entry template and pre-flight checklist every entry follows |

## How to use

Each entry is self-contained: open its folder and follow the "Run it" section of its README. Nothing is installed or configured at the repository root.

## Every entry explains how it was built

Each entry has its own `README.md` based on [`_template/README.md`](_template/README.md): what it shows, a demo, how it was built (which publicly available model, the prompts, what did not work), how to run it, and its limitations. Before an entry is added it goes through the [pre-flight checklist](_template/PREFLIGHT.md).

## Looking for something else?

| If you want | Go to |
| --- | --- |
| Agent Skills examples and the skills spec | [anthropics/skills](https://github.com/anthropics/skills) |
| Deployable starter apps to clone | [anthropics/claude-quickstarts](https://github.com/anthropics/claude-quickstarts) |
| Claude Agent SDK demo apps | [anthropics/claude-agent-sdk-demos](https://github.com/anthropics/claude-agent-sdk-demos) |
| API notebooks and tutorials | [anthropics/claude-cookbooks](https://github.com/anthropics/claude-cookbooks) |
| Installable Claude Code plugins | [anthropics/claude-plugins-official](https://github.com/anthropics/claude-plugins-official) |
| Documentation | [docs.claude.com](https://docs.claude.com) and the [Claude Code docs](https://docs.claude.com/en/docs/claude-code) |

## How this repo is published

Entries are staged in a private source repository, which is the source of truth, and exported to the public repository by hand. For each export a maintainer starts from a clean, up-to-date checkout of the private `main`, reviews the full diff of the export against a checkout of the public repository, and commits and pushes the result themselves. No CI job, bot, webhook or scheduled task ever publishes entries to the public repository; the only automation there is Dependabot, which keeps the pinned GitHub Actions current, and the CLA check. CI only checks; it never publishes.

## Security

See [SECURITY.md](SECURITY.md).

## License

Licensed under the Apache License, Version 2.0. See [LICENSE](LICENSE). Individual entries may include third-party components under their own licenses; those are noted in the entry.

Claude and Anthropic are trademarks of Anthropic, PBC. Third-party names belong to their owners.
