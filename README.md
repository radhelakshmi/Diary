# The Diary Archive — Premium Edition

A responsive, private diary library built with React, Vite and Supabase.

## Included
- Royal navy, champagne-gold and ivory visual system
- Public landing page and private login
- Author and Reader role-aware dashboards
- Diary covers, volume metadata and chapter navigation
- Rich-text writing surface (bold, italic, underline, headings, lists, alignment)
- Draft / published workflow
- Image uploads to Supabase Storage
- Reader bookmarks and reading progress
- Chapter and diary print layouts
- Supabase SQL schema, RLS policies and storage policies
- Demo mode when Supabase environment variables are not configured

## Requirements
- Node.js 18.18+ (Node 20 LTS recommended)
- A Supabase project for real authentication and cloud persistence

## Run locally
```bash
npm install
cp .env.example .env
# Fill VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
npm run dev
```
Open the local URL shown by Vite.

If `.env` is not configured, the app opens in local demo mode. Demo data is stored in the current browser only and is not a secure multi-user system.

## Supabase setup
1. Create a Supabase project.
2. Open SQL Editor and run `supabase/schema.sql`.
3. In Authentication settings, enable Email + Password.
4. Create your Author user in Authentication > Users.
5. Copy that user's UUID.
6. In SQL Editor run:
   ```sql
   update public.profiles set role = 'author' where id = 'YOUR-AUTH-USER-UUID';
   ```
   Only trusted project administrators should assign the author role. Do not expose service-role credentials.
7. Create Reader users through Supabase Auth. For a shared reader login, create one reader account and share its credentials only with intended readers. Individual accounts are preferable for private bookmarks and reading progress.
8. Add your project URL and publishable/anon key to `.env`.
9. In Supabase Storage, the SQL creates a private `diary-media` bucket. The app requests signed URLs for private images.
10. Deploy the Vite app to a static host (e.g. Vercel or Netlify) and add the same environment variables in the host dashboard. Set the SPA fallback/rewrites to `index.html`.

## Important security notes
- Browser code uses only the Supabase publishable/anon key. Never use `service_role` in frontend code.
- RLS is enabled for application tables. Readers can read only published diaries/chapters/stories. Authors can manage content.
- Supabase Auth handles password hashing and sessions.
- A common Reader account means all readers share one identity; bookmarks and reading progress are shared. Use individual Reader accounts if separate histories are required.
- This project is a starter implementation, not a substitute for a security review before publishing sensitive personal writing.

## Content model
- `diaries`: one row per volume
- `chapters`: ordered chapters in a diary
- `stories`: HTML rich-text content for each chapter
- `profiles`: maps authenticated users to `author` or `reader`
- `bookmarks`: per-user saved chapters
- `reading_progress`: per-user last-read position
- `story_versions`: snapshots when an author saves a story

## Build
```bash
npm run build
```

## GitHub
Create a repository, unzip/copy the project contents into it, then commit and push. Do not commit `.env`.
