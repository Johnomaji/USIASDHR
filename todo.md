# USIASDHR LMS — Reference Notes

## Login Credentials (Seed Accounts)

| Role       | Email                      | Password         |
|------------|----------------------------|------------------|
| Admin      | admin@usiasdhr.org         | Admin1234!       |
| Instructor | instructor@usiasdhr.org    | Instructor1234!  |
| Student    | student@usiasdhr.org       | Student1234!     |

> These are created by `prisma/seed.ts`. Run `npx prisma db seed` to populate them if the DB is empty.

---

## Data Loss — What to Avoid

### Commands that WILL wipe your data

- `npx prisma migrate reset` — drops the entire database, re-runs migrations, re-seeds. All real users, enrollments, progress, payments, and certificates will be gone.
- `npx prisma db push --force-reset` — same effect, drops and recreates the schema.
- `npx prisma migrate dev` (with destructive schema changes) — if you remove/rename a field or model, Prisma will ask to reset. **Do not confirm** if you have real data. Use `migrate deploy` instead.

### Commands that are SAFE

| Command | What it does |
|---|---|
| `npx prisma generate` | Regenerates the client — no DB changes |
| `npx prisma migrate deploy` | Applies pending migrations without resetting |
| `npx prisma db seed` | Only upserts seed users — won't overwrite existing data |
| `npx prisma studio` | Browser UI — safe unless you manually delete rows |
| `npm run build` | Runs `prisma generate` + Next.js build — safe |

### Cascade Deletes (in-app actions that delete children automatically)

Deleting a parent record in the app or Prisma Studio will silently delete all its children:

- Delete a **User** → deletes their password reset tokens
- Delete a **Course** → deletes all its modules
- Delete a **Module** → deletes all its lessons and quizzes
- Delete a **Lesson** → deletes its attachments and student progress
- Delete a **Quiz** → deletes all questions and attempts

---

## Backups

Your database is hosted on **Neon** (neon.tech).

### Option 1: Neon Branches (Recommended — free and instant)

1. Go to [console.neon.tech](https://console.neon.tech)
2. Select your project → **Branches**
3. Click **"Create branch"** — snapshots your entire DB at that moment

To restore: swap your `DATABASE_URL` in `.env` to the branch URL.

> Neon also keeps **7 days of point-in-time restore** on the free plan.
> Always create a branch before any risky operation (schema change, bulk delete, migrate reset).

### Option 2: Manual SQL Dump

Requires PostgreSQL installed locally (`pg_dump` command).

**Backup:**
```powershell
pg_dump "postgresql://neondb_owner:<password>@ep-misty-river-ahs1k4g6.c-3.us-east-1.aws.neon.tech/neondb?sslmode=require" -f backup.sql
```

**Restore:**
```powershell
psql "postgresql://neondb_owner:<password>@ep-misty-river-ahs1k4g6.c-3.us-east-1.aws.neon.tech/neondb?sslmode=require" -f backup.sql
```

> Use this for long-term archives (e.g., weekly backups saved to Google Drive).
