<p align="center">
  <img src="docs/images/hero.png" alt="Cabina, a side pane for Claude Code showing context window, 5-hour and 7-day limits, cost, agents and trend" width="100%">
</p>

<h1 align="center">Cabina: a live usage dashboard for Claude Code</h1>

<p align="center">
  A Claude Code mod that keeps your <strong>context window, 5-hour and 7-day limits, cost, subagents, files and git</strong><br>
  in a pane beside the chat, and warns you before a limit runs out.
</p>

<p align="center">
  <a href="https://github.com/SrPirson/cabina/releases"><img src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2FSrPirson%2Fcabina%2Fmain%2F.claude-plugin%2Fplugin.json&query=%24.version&label=version&color=d97757&style=flat-square" alt="Latest version"></a>
  <img src="https://img.shields.io/badge/Claude%20Code-2.1.333%2B-d97757?style=flat-square" alt="Claude Code 2.1.333 or later">
  <img src="https://img.shields.io/badge/Windows%20%C2%B7%20macOS%20%C2%B7%20Linux%20%C2%B7%20WSL-555?style=flat-square" alt="Windows, macOS, Linux and WSL">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-3fb950?style=flat-square" alt="MIT license"></a>
</p>

<p align="center"><b>English</b> · <a href="README-es.md">Español</a></p>

<p align="center">
  <a href="#install"><strong>Install</strong></a> ·
  <a href="#what-the-pane-shows">What it shows</a> ·
  <a href="#themes">Themes</a> ·
  <a href="#commands">Commands</a> ·
  <a href="#settings">Settings</a> ·
  <a href="#privacy">Privacy</a> ·
  <a href="#faq">FAQ</a> ·
  <a href="CHANGELOG.md">Changelog</a>
</p>

<p align="center">
  <img src="docs/images/demo.gif" alt="Cabina during a Claude Code session: two subagents run, files are edited, a test fails and is fixed, and the 5-hour limit warns of a high pace" width="100%">
</p>

<p align="center"><sub>A made-up session replayed through Cabina's own drawing code.</sub></p>

## Install

Needs Claude Code **2.1.333** or later. In a terminal:

```bash
claude plugin marketplace add SrPirson/cabina && claude plugin install cabina@cabina
```

Start Claude Code and the pane opens by itself (below 144 columns, after your first prompt). If a session was already open, run `/reload-plugins` in it and then `/cabina`.

> The pane docks on the right in fullscreen (`/tui fullscreen`) from 110 columns. Anywhere else it becomes an 8-row summary by the prompt.

<details>
<summary><strong>Install from inside Claude Code, try it from a clone, update or uninstall</strong></summary>

Inside Claude Code, one line at a time:

```
/plugin marketplace add SrPirson/cabina
```

```
/plugin install cabina@cabina
```

For a single session, from a clone:

```bash
git clone https://github.com/SrPirson/cabina
claude --plugin-dir ./cabina
```

Update (or press `↑ v…` in the pane when a new version is out):

```bash
claude plugin marketplace update cabina && claude plugin update cabina@cabina
```

Uninstall:

```bash
claude plugin uninstall cabina@cabina
```

</details>

## What the pane shows

<p align="center">
  <img src="docs/images/pane-guide.png" alt="Annotated Cabina pane: header, usage, cost, activity, agents, trend, files, log and project sections" width="100%">
</p>

Every section can be hidden. When the pane is short, the optional ones step aside instead of being cut.

### Know before you hit a limit

| Mark | Means |
| --- | --- |
| `◆` | Where the bar would be at an even pace. Past it, you are ahead of that pace |
| `▲ High pace · runs out in 1h 25m` | At this pace the limit empties before it resets |
| `▲ Critical` | Less than a tenth of the window is left at this pace. Sends one notification per window, as does passing 90 % |
| `┃` and `⟲38k` | Where autocompact kicks in, and the tokens left before it |

Bars go green → amber → red as they fill. Past 70 % context a **compact** button appears and asks for a second press. Limits stay in sync between your open sessions.

### Hear when Claude is done

A chime plays once Claude has finished **everything**, background agents included. A different one can play when it stops to ask for a permission or an answer. Twelve sounds, adjustable volume, and an option to play only while the terminal is in the background.

### Take less room, or none

<p align="center">
  <img src="docs/images/compact.png" alt="Cabina's compact layout above the prompt, and its status line under the prompt when the pane is closed" width="100%">
</p>

<details>
<summary><strong>Every section in detail</strong></summary>

- **Header**: model, effort, permission mode (`plan`, `acceptEdits`…) and the tool running now, with a timer.
- **Usage**: context window and the 5-hour and 7-day rate limits, each with a countdown to its reset.
- **Cost**: session total, spend per hour, today and the last 7 days across sessions (against a daily budget if you set one), what the last turn cost, took and its speed in tok/s, tokens with cache hit rate, and tokens per model. With several accounts, "Account" splits what the current one spent from "All".
- **Activity**: session length, prompts sent, most used tools with their failures (`Bash 12 ✗2`) and running subagents.
- **Agents**: each subagent with its tokens and time: `●` running, `✓` done, `✗` failed or stopped. Past 6, the mouse wheel scrolls the list. Other AIs run from Bash (`agy`, `gemini`, `codex`), by Claude or by you with `!`, show up too, with `◆`.
- **Hooks**: the hooks in your `settings.json`, lit as they run, and which one blocked.
- **Trend**: sparklines of context and cost per turn.
- **Files**: files edited this session, newest first, with the lines Claude wrote (`+120 −34`). Files outside the project are dimmed.
- **Log**: the latest edits, failures, denials, agents, compactions and hook blocks.
- **Project**: folder, git branch, uncommitted changes and the signed-in account with its plan. Switching accounts shows a notice.

`/clear` starts the pane over with the new session.

</details>

## Themes

<p align="center">
  <img src="docs/images/themes.gif" alt="Cabina's 11 themes, each on a dark and a light background" width="100%">
</p>

11 themes, each with a dark **and** a light palette: `classic`, `catppuccin`, `dracula`, `nord`, `tokyo-night`, `gruvbox`, `github`, `solarized`, `colorblind` (Okabe‑Ito, safe for protanopia, deuteranopia and tritanopia), `contrast` and `mono`.

Keep your terminal's background or paint the pane dark or light. Bars and accents reach at least 3:1 contrast, secondary text 4.5:1 and body text 7:1, and a test checks every color.

## Commands

| Command | Does |
| --- | --- |
| `/cabina` | Opens the pane |
| `/cabina close` | Closes the pane |
| `/cabina config` | Opens the settings |
| `/cabina theme <name>` | Switches theme right away, e.g. `/cabina theme dracula` |
| `/cabina language <name>` | Sets the language: a code (`es`, `fr`) or any name (`swahili`, `català`) |
| `/cabina background <auto\|dark\|light>` | Keeps the terminal's background or paints the pane |
| `/cabina help` | Lists the commands |

In the pane, `Tab` moves between controls, `Enter` presses one and `Esc` goes back to the prompt.

## Settings

Press **⚙ Settings** at the bottom of the pane or run `/cabina config`. Changes apply at once.

<details>
<summary><strong>All settings and their defaults</strong></summary>

| Setting | Values | Default |
| --- | --- | --- |
| Layout | `panel` (right-hand pane), `compact` (a summary above the prompt, at any width) | `panel` |
| Language | `auto`, `es`, `en`, `pt`, `fr`, `de`, `it`, `custom` | `auto` |
| Other language | any language name or code, used with `custom` | — |
| Theme | see [Themes](#themes) | `classic` |
| Background | `auto` (terminal), `dark`, `light` | `auto` |
| Sections | Usage, Cost, Activity, Agents, Hooks, Trend, Files, Log, Project: on/off each | all on |
| Signed-in account | shows the account's email under Project, read from `~/.claude.json` | on |
| Live hooks | lights up `settings.json` hooks as they run; turns itself off when an organization plugin skips Cabina's hook events | on |
| Status line | with the pane closed, context, limits and cost under the prompt | on |
| Sound when finished | `off`, `chime`, `bell`, `doorbell`, `ping`, `sonar`, `gong`, `marimba`, `harp`, `drop`, `knock`, `retro`, `fanfare` | `chime` |
| Sound when it needs you | the same | `off` |
| Alert volume | `10`, `20`, `40`, `60`, `80`, `100` (%), on top of the system volume | `40` |
| Sound only in background | silent while the terminal window has the focus | off |
| Daily budget | dollars a day across sessions, e.g. `10`; draws Today as a bar | — |

The same options appear in `/config`, or in `~/.claude/settings.json`:

```json
{
  "pluginConfigs": {
    "cabina@cabina": {
      "options": {
        "theme": "tokyo-night",
        "background": "dark",
        "show_trend": false
      }
    }
  }
}
```

</details>

## Privacy

Cabina reads what Claude Code already knows about the session and sends none of it anywhere. It has no telemetry. This is everything it touches outside the pane:

| What | When |
| --- | --- |
| Downloads its own `plugin.json` from GitHub | At session start, to tell you about new versions |
| Runs `git status` and `git diff --shortstat` | In the session's folder, for the Project section |
| Reads the account's email and plan from `~/.claude.json` | At start and on each prompt; it stays on screen and in Claude Code's local plugin storage |
| Asks Claude Haiku for one translation | Only for a language that isn't built in, once |
| Runs a sound player | For alerts: PowerShell, `afplay`, or the first of `pw-play`, `paplay`, `aplay` and `ffplay` |
| Runs `claude plugin update` | Only when you press the update button |

## FAQ

**How do I see my Claude Code usage limits all the time?**
Install Cabina. The Usage section shows the 5-hour and 7-day limits with the time left until each resets, and with the pane closed they stay in the status line.

**Does it use tokens?**
No. The pane is drawn locally. The one exception is the single Haiku call that translates the labels into a language that isn't built in.

**Why is it next to the prompt and not on the right?**
Claude Code only docks panes on the right in its fullscreen renderer and from 110 columns. Run `/tui fullscreen` and widen the window. On Windows over SSH fullscreen isn't available, so use the `compact` layout.

**Which languages does it speak?**
English, Español, Português, Français, Deutsch and Italiano are built in, and `auto` follows Claude Code's own `language` setting. Any other language works too: `/cabina language swahili`.

**I don't hear the alerts.**
They play on the machine Claude Code runs on, so over SSH you get the terminal's notification instead. They stay silent under `claude -p`.

**It says "partial data: a plugin skips Cabina hooks".**
A plugin managed by your organization is handling those events before Cabina. The permission mode, Hooks and part of the Log may be missing; the rest works.

## More

Found a bug or want a feature? [Open an issue](https://github.com/SrPirson/cabina/issues). If Cabina is useful to you, a ⭐ helps other people find it.

By the same author: [webeyes](https://github.com/SrPirson/webeyes), which lets Claude Code watch videos.

[MIT](LICENSE) © [SrPirson](https://github.com/SrPirson)
