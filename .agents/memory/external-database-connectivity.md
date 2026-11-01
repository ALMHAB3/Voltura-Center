---
name: External database connectivity
description: Interpreting Supabase direct-connection DNS failures in this environment.
---

An `ENOTFOUND` error from a Supabase direct database connection does not necessarily mean the database or project is missing. A direct endpoint can have AAAA records but no A records, making it unusable in an IPv4-only environment.

**Why:** During the import, the database hostname failed through the application resolver despite having IPv6 DNS records. Repeated secret confirmations did not change the direct endpoint.

**How to apply:** Diagnose A and AAAA resolution separately before reporting that a database is unavailable. Ask for the existing project's IPv4-compatible session-pooler connection via the secure secrets flow. Do not construct connection strings, inspect secret values, or replace the existing database to work around network reachability.
