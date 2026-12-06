# IntelliTime

AI-Powered Intelligent Time Management System for students and working professionals. It is one shared productivity engine (tasks, calendar, planner, analytics, AI coach), not just a to-do list.

## Stack
Next.js 16 (App Router) - React 19 - TypeScript - Tailwind CSS 4 - SQLite (built into Node, `node:sqlite`) - Google Gemini API - bcryptjs and jose (login sessions)

## Run locally
```
npm install
copy .env.example .env.local
npm run dev
```
Open http://localhost:3000

Before the first run, open `.env.local` and fill in `AUTH_SECRET` (the file explains how to generate one) and `GEMINI_API_KEY`. Never commit `.env.local`. Without a Gemini key the app still works, and the AI Coach falls back to simple built-in suggestions.

## Checks
```
npm test
npm run lint
npm run build
```

## What works today
- Registration, login and logout (hashed passwords, signed HTTP-only session cookie)
- Tasks with priority, due date and estimated time; complete and undo
- Monthly calendar with task indicators and a Focus Today list
- Planner that fits open tasks into your available hours by priority and deadline
- AI Coach using Gemini (only task titles, priorities, due dates and estimates are sent; notes are never sent)
- Analytics for today, 7 days, 30 days, this month or a custom range of up to 90 days, with a readable trend chart that can also be viewed as a table
- Per-user time zone: detected automatically, with a manual override in Settings
- Versioned database migrations, with a backup made before each pending migration
- Automated tests for analytics, dates, time zones, planner, validation, chart helpers and user-data isolation

## Roadmap
Done:
1. Project setup
2. Registration and login
3. Tasks
4. Calendar
5. Planner and Gemini AI Coach
6. Analytics, task history, time zones, automated tests and security hardening
7. Analytics chart polish

Planned:
8. Intelligent scheduling
9. Focus sessions and time tracking
10. Notifications
11. Student and professional profiles
12. Advanced AI Coach
13. Production readiness (login rate limiting, server-side session revocation, scheduled backups with a restore option, a shared rate limiter for AI requests, monitoring and deployment)

## Not built yet
Estimated-versus-actual time (it needs focus sessions), reminders and notifications, student and professional profiles, and the production-readiness items listed under phase 13.
