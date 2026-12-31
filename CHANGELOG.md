# Changelog

All notable changes to Cabina. Versions follow [Semantic Versioning](https://semver.org/).

## [1.6.1](https://github.com/SrPirson/cabina/releases/tag/v1.6.1) · 2026-12-31

### Fixes

- Show the effort really in use when it is set for this session only: /effort max, the /model picker, --effort or CLAUDE_CODE_EFFORT_LEVEL
- Show a model picked with /model at once instead of waiting for the next refresh

## [1.6.0](https://github.com/SrPirson/cabina/releases/tag/v1.6.0) · 2026-12-27

### Features

- Sound alerts when Claude has finished everything or needs you: twelve sounds and adjustable volume, on Windows, macOS, Linux and WSL; needs Claude Code 2.1.333

## [1.5.8](https://github.com/SrPirson/cabina/releases/tag/v1.5.8) · 2026-12-16

### Fixes

- Log and Hooks times tick live instead of waiting for the next prompt

## [1.5.7](https://github.com/SrPirson/cabina/releases/tag/v1.5.7) · 2026-12-03

### Fixes

- Lateral no longer runs /tui fullscreen

## [1.5.6](https://github.com/SrPirson/cabina/releases/tag/v1.5.6) · 2026-12-03

### Fixes

- Steady reset countdown, and say why the side pane sits below the prompt

## [1.5.5](https://github.com/SrPirson/cabina/releases/tag/v1.5.5) · 2026-12-02

### Features

- Compact layout above the prompt, a Lateral/Abajo switch in the header, readable limit forecast

## [1.5.4](https://github.com/SrPirson/cabina/releases/tag/v1.5.4) · 2026-12-02

### Features

- Choose where Cabina shows, the right pane or a compact line under the prompt

## [1.5.3](https://github.com/SrPirson/cabina/releases/tag/v1.5.3) · 2026-11-26

### Features

- Limit bars show where usage will land at the current pace

## [1.5.2](https://github.com/SrPirson/cabina/releases/tag/v1.5.2) · 2026-11-19

### Features

- Other AIs run from Bash or with ! show up in Agents

## [1.5.1](https://github.com/SrPirson/cabina/releases/tag/v1.5.1) · 2026-11-11

### Fixes

- Rate limits stay in sync across sessions of the same account

## [1.5.0](https://github.com/SrPirson/cabina/releases/tag/v1.5.0) · 2026-11-11

### Features

- Limits roll over on reset, half-cell bars and limit alerts

## [1.4.0](https://github.com/SrPirson/cabina/releases/tag/v1.4.0) · 2026-11-05

### Features

- Context bar shrinks to the real context after compacting

## [1.3.0](https://github.com/SrPirson/cabina/releases/tag/v1.3.0) · 2026-11-03

### Features

- Account plan, per-account cost and options in Settings

## [1.2.1](https://github.com/SrPirson/cabina/releases/tag/v1.2.1) · 2026-11-03

### Features

- Fall back through every source for the signed-in account

## [1.2.0](https://github.com/SrPirson/cabina/releases/tag/v1.2.0) · 2026-11-03

### Features

- Show the signed-in account in the Project section

## [1.1.3](https://github.com/SrPirson/cabina/releases/tag/v1.1.3) · 2026-10-31

### Fixes

- Place the pane on the first prompt when it waited undrawn on a narrow terminal

## [1.1.2](https://github.com/SrPirson/cabina/releases/tag/v1.1.2) · 2026-10-31

### Fixes

- Show the status line only while the pane is really drawn, and recheck it when the terminal widens

## [1.1.1](https://github.com/SrPirson/cabina/releases/tag/v1.1.1) · 2026-10-27

### Fixes

- Start the token counters over when the pane state comes from an older version

## [1.1.0](https://github.com/SrPirson/cabina/releases/tag/v1.1.0) · 2026-10-27

### Features

- Pace, cache, history, log and a lighter pane

## [1.0.10](https://github.com/SrPirson/cabina/releases/tag/v1.0.10) · 2026-10-27

### Features

- Leave a blank line between the Context and Cost bars in the Trend section

## [1.0.9](https://github.com/SrPirson/cabina/releases/tag/v1.0.9) · 2026-10-27

### Features

- Show the session's total tokens, main thread and agents, in the Cost section

## [1.0.8](https://github.com/SrPirson/cabina/releases/tag/v1.0.8) · 2026-10-23

### Features

- Scroll the Agents list with the mouse wheel when there are more than 6, marked with ↕

## [1.0.7](https://github.com/SrPirson/cabina/releases/tag/v1.0.7) · 2026-10-22

### Features

- Turn live hook tracking off when a managed plugin skips Cabina's hook events, and show hook blocks from the conversation

## [1.0.6](https://github.com/SrPirson/cabina/releases/tag/v1.0.6) · 2026-10-22

### Features

- Show settings.json hooks firing in a new Hooks section, agents green while running and red when done

## [1.0.5](https://github.com/SrPirson/cabina/releases/tag/v1.0.5) · 2026-10-21

### Features

- Show each agent's and subagent's usage in a new Agents section

## [1.0.4](https://github.com/SrPirson/cabina/releases/tag/v1.0.4) · 2026-10-21

### Features

- Show the mod version in the pane and update it in one click
- Add /cabina close to close the pane

## [1.0.3](https://github.com/SrPirson/cabina/releases/tag/v1.0.3) · 2026-10-21

### Fixes

- Show the effort set with /effort without waiting for a turn

## [1.0.2](https://github.com/SrPirson/cabina/releases/tag/v1.0.2) · 2026-10-21

### Fixes

- Read the live model on every render, drop PostModelSwitch

## [1.0.1](https://github.com/SrPirson/cabina/releases/tag/v1.0.1) · 2026-10-21

### Fixes

- Update the pane's model right after /model

### Other

- Add mod icon

## [1.0.0](https://github.com/SrPirson/cabina/releases/tag/v1.0.0) · 2026-10-20

### Features

- Initial release: a side pane for Claude Code with model, context, rate limits, cost, activity and project at a glance
