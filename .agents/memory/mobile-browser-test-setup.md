---
name: Mobile browser test setup
description: Workspace-specific Playwright browser and Expo web-server settings for Voltura Mobile.
---

For Playwright runs against the Expo web app in this Replit workspace, use `/repl/tools/bin/chromium`; the Playwright-downloaded browser can fail to launch because required system libraries are missing. Start Expo with `CI=1` instead of `--non-interactive`, which Expo does not support.

**Why:** The standard Playwright browser failed on missing `libglib-2.0.so.0`, while the Replit-provided Chromium runs successfully; Expo also rejected its non-interactive flag.

**How to apply:** Keep these settings in the mobile app's Playwright config when adding or moving browser tests in this workspace.
