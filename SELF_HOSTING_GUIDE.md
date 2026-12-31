# Sakhi Self-Hosting & Production Operations Guide

## 1. Live Production URL (Auto-Deploys on `git push origin main`)
- **Primary App**: https://sakhiapp-xfbg.vercel.app
- **Health Check**: https://sakhiapp-xfbg.vercel.app/api/health
- **Keep-Alive Cron (Daily 04:00 UTC)**: https://sakhiapp-xfbg.vercel.app/api/keep-alive
- **AI Companion API**: `POST https://sakhiapp-xfbg.vercel.app/api/chat`
- **Real Hotel Discovery API**: `POST https://sakhiapp-xfbg.vercel.app/api/hotels`

> Note: A duplicate older Vercel project (`sakhiapp.vercel.app`) returns `DEPLOYMENT_NOT_FOUND`. You can safely remove that duplicate project in your Vercel dashboard.

## 2. Recommended Vercel Environment Variables
Add these in Vercel -> Project (`sakhiapp-xfbg`) -> **Settings -> Environment Variables** so your Gemini API key stays strictly server-side:
- `GEMINI_API_KEY` — Your Google Gemini API key (used by `/api/chat` and `/api/hotels`)
- `VITE_SUPABASE_URL` — Your Supabase project URL
- `VITE_SUPABASE_ANON_KEY` — Your Supabase publishable/anon key
- `CRON_SECRET` *(optional)* — Protects `/api/keep-alive`

## 3. One-Step Database Schema Sync & Seed (Supabase SQL Editor)
Your Supabase tables exist, but currently have 0 rows. Paste and run this single idempotent script in **Supabase Dashboard -> SQL Editor**:
- [`supabase/migrations/20261231000001_full_schema_and_seed.sql`](./supabase/migrations/20261231000001_full_schema_and_seed.sql)

It safely adds missing columns, creates the 3 workspace tables (`packing_checklists`, `journal_entries`, `journal_photos`), adds the missing `match_knowledge_documents` pgvector RPC, fixes RLS policies, and seeds all 14 destinations, areas, accommodations, places of interest, and 23 knowledge documents.

## 4. Full Self-Hosted Deployment (Docker Compose)
To run everything on your own VPS or home server with PostgreSQL 16 + pgvector:
```bash
cp .env.example .env
# Edit .env to set GEMINI_API_KEY and POSTGRES_PASSWORD
docker compose up -d --build
```
The app and API will be live at `http://localhost:3000`.

## 5. Run Without Docker (Node.js 22+)
```bash
npm run build
npm start
```
