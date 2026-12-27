<p align="center"><img src=".claude-plugin/icon.png" alt="Cabina" width="128"></p>

<h1 align="center">Cabina</h1>

<p align="center"><strong>A clean side pane for Claude Code: everything your session is doing, at a glance.</strong></p>

<p align="center">
  <a href="https://github.com/SrPirson/cabina/releases"><img src="https://img.shields.io/badge/version-1.6.0-d97757?style=for-the-badge" alt="Version 1.6.0"></a>
  <img src="https://img.shields.io/badge/Claude%20Code-2.1.333%2B-d97757?style=for-the-badge" alt="Claude Code 2.1.333 or later">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-3fb950?style=for-the-badge" alt="MIT License"></a>
</p>

<p align="center">
  🇪🇸 <a href="README-es.md">Español</a>
</p>

<p align="center">
  <a href="#install"><strong>Install</strong></a> ·
  <a href="#commands">Commands</a> ·
  <a href="#settings">Settings</a> ·
  <a href="#themes">Themes</a> ·
  <a href="#languages">Languages</a>
</p>

---

## 📸 Screenshots

<p align="center">
  <img src="docs/images/panel-en.png" alt="The Cabina pane: usage, cost, activity, files and project" width="380">
</p>

<table align="center">
  <tr>
    <td align="center"><img src="docs/images/settings-language.png" alt="Language setting" width="200"><br><sub>Language</sub></td>
    <td align="center"><img src="docs/images/settings-theme.png" alt="Theme setting" width="200"><br><sub>Theme</sub></td>
    <td align="center"><img src="docs/images/settings-background.png" alt="Background setting" width="200"><br><sub>Background</sub></td>
    <td align="center"><img src="docs/images/settings-sections.png" alt="Sections setting" width="200"><br><sub>Sections</sub></td>
  </tr>
</table>

## What it does

Cabina docks a pane beside the conversation that keeps the numbers you usually go looking for: how full the context window is, how close you are to your 5‑hour and 7‑day limits and when they reset, what the session has cost and how fast it is spending, what Claude is doing right now and which files it touched. It updates by itself and stays out of your way. Anything you don't need can be hidden.

## Features

- **Usage**: context window, 5‑hour and 7‑day rate limits with reset countdowns, colored green → amber → red as they fill. A `◆` on each limit marks where an even pace would be, and `▲ High pace · runs out in 1h25m` warns when the current pace empties it before the reset (`▲ Critical`, in red, when less than a tenth of the window is left). A critical limit, or one past 90 %, also sends one notification per window, and the compact view and the status line show a `▲` next to it. The context bar marks where autocompact kicks in (`410k ⟲38k`: tokens used and left before it). A **compact** button shows up past 70 % context and asks for a second press.
- **Cost**: session total, spend per hour, today and the last 7 days across sessions (against a daily budget if you set one), what the last turn cost, took and its speed in tok/s, tokens with cache hit rate, and tokens per model when several are used. With several accounts, "Account" splits what the current one spent from "All".
- **Activity**: session length, prompts sent, most used tools with their failures (`Bash 12 ✗2`) and running subagents.
- **Agents**: each subagent with its tokens and time, `●` while running, `✓` when done and a red `✗` if it failed or was stopped. Timers tick on their own without redrawing the pane. Past 6, a `↕` in the heading and the mouse wheel scrolls the list. Other AIs run from Bash (`agy`, `gemini`, `codex`), by Claude or by you with `!`, show up here too, with `◆` and their time.
- **Trend**: sparklines of context and cost per turn.
- **Files**: files edited this session, newest first, with the lines Claude wrote (`+120 −34`). Files outside the project are dimmed.
- **Log**: the latest edits, failures, denials, agents, compactions and hook blocks.
- **Project**: folder, git branch, uncommitted changes (`+120 −34 · 5 uncommitted`) and the signed-in account with its plan (`@ ana@company.com · Team · Company`). Switching accounts shows a notice.
- **Live status**: model, effort, permission mode (`plan`, `acceptEdits`…) and the tool running now, with a timer.
- **Status line**: with the pane closed, `ctx 42% · 5h 60% · $3.20` stays under the prompt.
- **Sound alerts**: a chime once Claude has finished everything, background agents included, and optionally a different one when it stops to ask you for a permission or an answer. Twelve sounds, adjustable volume and an option to play only while the terminal is in the background. Works on Windows, macOS, Linux and WSL.
- **Compact above the prompt**: outside fullscreen the pane becomes an 8-row summary.
- **`/clear`** starts the pane over with the new session.
- **11 themes**, each with a dark **and** a light palette, every color checked for WCAG contrast.
- **Background**: keep the terminal's, or paint the pane dark or light with matching text.
- **Any language**: 6 built in, any other translated once and cached.
- **Show only what you want**: every section can be turned on or off.
- **Adapts to height**: when the pane is short, optional sections step aside instead of being cut.

## Install

Requires Claude Code **2.1.333** or later. Inside Claude Code:

```
/plugin marketplace add SrPirson/cabina
/plugin install cabina@cabina
/reload-plugins
/cabina
```

From a terminal:

```bash
claude plugin marketplace add SrPirson/cabina
claude plugin install cabina@cabina
```

For a single session from a clone:

```bash
git clone https://github.com/SrPirson/cabina
claude --plugin-dir ./cabina
```

**Update**

```bash
claude plugin marketplace update cabina && claude plugin update cabina@cabina
```

**Uninstall**

```bash
claude plugin uninstall cabina@cabina
```

## Commands

| Command | Does |
| --- | --- |
| `/cabina` | Opens the pane |
| `/cabina close` | Closes the pane (`/cabina` opens it again) |
| `/cabina config` | Opens the settings view |
| `/cabina theme <name>` | Switches theme right away, e.g. `/cabina theme dracula` |
| `/cabina language <name>` | Sets the language: a code (`es`, `fr`) or any name (`swahili`, `català`) |
| `/cabina background <auto\|dark\|light>` | Keeps the terminal background or paints the pane |
| `/cabina help` | Lists the commands |

Subcommands also work in other languages: `tema`, `idioma`, `fondo`, `ajustes`…

### Keyboard

| Key | Does |
| --- | --- |
| `Tab` | Moves between the pane's controls (⚙ Settings, compact) |
| `Enter` | Presses the focused control |
| `↑` `↓` | In settings, moves through a list |
| `Enter` | In settings, saves the highlighted choice, or shows/hides a section |
| `Esc` | Gives the keyboard back to the prompt |

## Settings

Open **⚙ Settings** at the bottom of the pane, or run `/cabina config`. Every change applies at once. Everything in this table is there: Signed-in account, Status line, Live hooks and Sound only in background under **Options**, and the budget typed into **Daily budget**.

| Setting | Values | Default |
| --- | --- | --- |
| Layout | `panel` (right-hand pane), `compact` (a short summary above the prompt, at any width; `/cabina` still opens the pane) | `panel` |
| Language | `auto`, `es`, `en`, `pt`, `fr`, `de`, `it`, `custom` | `auto` |
| Other language | any language name or code, used with `custom` | — |
| Theme | see [Themes](#themes) | `classic` |
| Background | `auto` (terminal), `dark`, `light` | `auto` |
| Sections | Usage, Cost, Activity, Agents, Hooks, Trend, Files, Log, Project: on/off each | all on |
| Signed-in account | shows the email of the signed-in account under Project, read from `~/.claude.json`; for when a security plugin hides it from Cabina | on |
| Live hooks | lights up `settings.json` hooks as they run; turns itself off when an organization plugin skips Cabina's hook events, leaving only blocks and added context | on |
| Status line | with the pane closed, context, limits and cost under the prompt | on |
| Sound when finished | `off`, `chime`, `bell`, `doorbell`, `ping`, `sonar`, `gong`, `marimba`, `harp`, `drop`, `knock`, `retro`, `fanfare`; you hear it as you pick it | `chime` |
| Sound when it needs you | the same; plays when Claude waits for a permission or an answer | `off` |
| Alert volume | `10`, `20`, `40`, `60`, `80`, `100` (%), on top of the system volume; you hear it as you pick it | `40` |
| Sound only in background | silent while the terminal window has the focus; always plays where the terminal does not report focus | off |
| Daily budget | dollars a day across sessions, e.g. `10`; draws Today as a bar | — |

The same options appear in `/config`, or in `~/.claude/settings.json`:

```json
{
  "pluginConfigs": {
    "cabina@cabina": {
      "options": {
        "language": "en",
        "theme": "tokyo-night",
        "background": "dark",
        "show_trend": false
      }
    }
  }
}
```

## Themes

| Theme | |
| --- | --- |
| `classic` | Claude Code's own colors; follows your terminal theme |
| `catppuccin` | Mocha on dark, Latte on light |
| `dracula` | Dracula, with an Alucard-style light variant |
| `nord` | Polar Night on dark, Snow Storm on light |
| `tokyo-night` | Night on dark, Day on light |
| `gruvbox` | Gruvbox dark and light |
| `github` | GitHub dark and light |
| `solarized` | Solarized dark and light |
| `colorblind` | Okabe‑Ito palette, safe for protanopia, deuteranopia and tritanopia |
| `contrast` | High contrast |
| `mono` | Monochrome |

Every theme has one palette for dark backgrounds and one for light. With the `auto` background, Cabina picks the one that matches your Claude Code theme. Bars and accents reach at least **3:1** contrast against their background, secondary text **4.5:1** and body text **7:1**, and a test checks all of them.

## Languages

English, Español, Português, Français, Deutsch and Italiano are built in. For any other language, set **Other language** (or `/cabina language swahili`): Cabina asks Claude Haiku once to translate its labels, checks the answer and keeps it for later sessions. If the translation fails, it falls back to English.

`auto` follows Claude Code's own `language` setting.

## Notes

- Alerts play on the machine Claude Code runs on: PowerShell on Windows and WSL, `afplay` on macOS, and on Linux the first one present of `pw-play`, `paplay`, `aplay` or `ffplay`. With none of them, over SSH for example, the terminal notification (`preferredNotifChannel`) is sent instead. They stay silent under `claude -p`.
- Cabina reads what Claude Code already knows about the session. It makes no network requests of its own; the only model call is the one-off translation for a language that isn't built in.
- Git data comes from running `git status` and `git diff --shortstat` locally in the session's folder.
- Settings are saved in `~/.claude/settings.json` under `pluginConfigs["cabina@cabina"]`.

---

**Author:** [SrPirson](https://github.com/SrPirson) · MIT License
