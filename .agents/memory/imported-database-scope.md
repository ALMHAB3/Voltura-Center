---
name: Imported database scope
description: User confirmation and preservation boundary for the imported app's existing database.
---

The user confirmed that the connected external database is the same database used by the working Vercel app.

The user explicitly chose: “Preserve database and adapt app” when asked to expand the migration to support that database.

**Why:** The imported backend expects a different structure from the connected database. The imported deployment instructions describe a destructive reset; that is not authorization to run it against existing data.

**How to apply:** Preserve the existing database and records. Do not assume a different database was supplied solely because its structure differs from the source. Obtain explicit direction before expanding the port into a substantial database-integration rewrite or applying destructive schema changes.
