---
title: Terminal layout helpers and console policy
project: android-scaffold-studio
date: 2026-12-15
draft: false
---

First implementation slice for `src/term`: pure width helpers (`visible_width`, pad, truncate, fitted, rule) with unit tests, then a pure `console_init` that resolves size and plain/color without inspecting the environment in tests. Color is applied only after truncation so ANSI never affects column math. Follow-on work layered theme, report model, args parsing, and the shell on top of that foundation.