# Production Database Safety Rules

- **LIVE / Production Status**: This project is LIVE in production.
- **Strict Read-Only Database Policy for AI**:
  - The AI is **STRICTLY FORBIDDEN** from directly executing any database write, insert, update, delete, truncate, drop, or alter actions against the database (via terminal commands, scripts, psql, database clients, or automation tools).
  - The AI is **READ-ONLY** when querying the database.
  - Any and all database corrections, data updates, or manual modifications must **ONLY be provided as SQL queries/scripts** directly to the user for manual review and self-execution.
- **Backend Startup & Migration Safety**:
  - Do not place data mutation queries (e.g. `UPDATE`, `DELETE`) in startup routines (`db.go`, `seed.go`, or startup lifecycle hooks) that run automatically upon container or service restarts.
