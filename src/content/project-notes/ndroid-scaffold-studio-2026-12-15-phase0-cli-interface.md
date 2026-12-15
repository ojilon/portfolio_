---
title: Phase 0 CLI-interface slice merged
project: android-scaffold-studio
date: 2026-12-15
draft: false
---

Merged PR #3 into `main`: terminal presentation package (`src/term`), global flags (`--plain`, `--no-color`, `--width`, `--height`, `--trace`), width-aware run reports for validate/generate/config, line-oriented shell (`asstudio` / `asstudio shell`), and CI plain-mode smoke checks. Device verification recorded for three sample apps across `java_xml`, `java_xml_odin_jni`, and `odin_native_activity` on one physical device (API 29, arm64-v8a). Build/install/logcat are not yet driven through the report renderer — that is the next CLI slice.