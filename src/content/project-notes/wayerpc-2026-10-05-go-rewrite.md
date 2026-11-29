---
title: Rewritten to a pure-Go core
project: wayerpc
date: 2026-10-05
draft: false
---

The server half started life as a Python/C++ pair (kept under `legacy/` for reference). In early October the backend was rewritten as a pure-Go module behind a frameless Wails + Vite UI — no Python, no C++/DLLs — merged through PRs #2 and #3 on 4–5 October 2026. The socket loop gained per-operation deadlines with progress refresh, and the installer was fixed for off-PATH wails/makensis and NSIS `SetShellVarContext`.
