---
title: File library redesign, organize pass
project: wayerpc
date: 2026-11-29
draft: false
---

The file library was redesigned around folder covers sampled from actual contents and compact file previews. New phone uploads auto-sort into `received/images/`, `received/documents/` and `received/presentations/` by extension (case-insensitive), and the Organize action sorts loose files and corrects misfiling inside those three categories without flattening personal folders. Identical content is reused by size + streaming SHA-256; previews stay local, read-only and thumbnail-only. The Relay Fold icon now runs throughout the app. Merged as PR #6.
