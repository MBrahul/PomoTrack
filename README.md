# PomoTrack

Pomodoro study app: Next.js 15 + Supabase (email/password and Google auth).

## Features
- Sign up / log in with email + password (email confirmation) or Google; forgot/reset password
- Timer for focus, short break and long break. It is timestamp-based, so it stays accurate in background tabs and survives a refresh
- Long break every N sessions, optional auto-start for breaks and focus
- Tasks with subjects, estimated vs. done pomodoros, due dates; focus on a task with one click
- Subjects with colors (create, rename, archive)
- Session logging to Supabase; sessions saved while offline are queued and sent when you reconnect
- Sounds (bell/digital/chime), desktop notifications, time left shown in the tab title
- Ambient noise (rain/brown/white), full-screen focus mode, keyboard shortcuts (Space, S, R, F)
- Daily goal progress, current and longest streak
- Stats: today/week totals, 14-day chart, yearly heatmap, time per subject, best focus hours, recent sessions, CSV export
- Dark/light theme, installable PWA

## Setup

1. **Create a Supabase project** at https://supabase.com.
2. **Run the migration**: open SQL Editor, paste `supabase/migrations/0001_init.sql`, and run it.
   (Or with the CLI: `supabase link` then `supabase db push`.)
3. **Env vars**: copy `.env.local.example` to `.env.local` and fill in the values from Project Settings → API.
4. **Auth → URL Configuration**
   - Site URL: `http://localhost:3000` (your production URL later)
   - Redirect URLs: `http://localhost:3000/auth/callback`, `https://YOUR-DOMAIN/auth/callback`
5. **Auth → Providers → Email**: enabled, with "Confirm email" on.
6. **Auth → Providers → Google**:
   - In Google Cloud Console, go to APIs & Services → Credentials → Create OAuth client ID (type: Web application).
   - Authorized redirect URI: `https://<project-ref>.supabase.co/auth/v1/callback`
   - Paste the Client ID and Secret into Supabase and enable the provider.
7. Run it:
   ```bash
   npm install
   npm run dev
   ```

## Structure
```
app/(auth)/        login, signup, forgot-password
app/(app)/         timer, tasks, stats, settings, reset-password (signed-in only)
app/auth/          OAuth/email callback + signout routes
components/        AppShell, TimerEngine (global ticker), AuthShell
stores/            timer.ts (persisted timer state), data.ts (profile/settings/tasks/subjects)
lib/               supabase clients, sound (Web Audio), offline session queue
supabase/migrations  schema, RLS, triggers, stats RPCs
middleware.ts      session refresh + route protection
```

## Deploy
Deploy to Vercel with the same env vars, then add the production URL to Supabase's Site URL and Redirect URLs.
