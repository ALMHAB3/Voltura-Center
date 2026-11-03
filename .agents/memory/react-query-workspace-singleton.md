---
name: React Query workspace singleton
description: Avoid separate React Query contexts for generated hooks imported from linked workspace libraries.
---

When a Vite storefront uses generated hooks from `@workspace/api-client-react`, those hooks must resolve to the same `@tanstack/react-query` module as the app's `QueryClientProvider`. pnpm can resolve the linked library's dependency with a different React peer version, creating a second React Query context and causing `No QueryClient set` despite the provider visibly wrapping the page.

**Why:** The production build bundled separate peer-resolved copies of React Query; development browser tests did not catch this in the emitted route chunks.

**How to apply:** Declare React Query as a peer dependency for the hook library and include it in the consuming Vite app's `resolve.dedupe`; validate a production build with a browser load, not only dev tests.
