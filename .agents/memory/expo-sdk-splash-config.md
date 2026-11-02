---
name: Expo SDK splash config
description: Expo SDK 58 schema validation and native splash-screen configuration.
---

For Expo SDK 58, define splash-screen settings through the `expo-splash-screen` config plugin rather than a top-level `splash` field.

**Why:** Expo Doctor rejected the legacy field as an unknown root property even though older Expo examples still use it.

**How to apply:** When adding or changing splash configuration in this workspace's Expo apps, use the config plugin and rerun Expo Doctor.
