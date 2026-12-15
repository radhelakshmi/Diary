# Setup checklist

## 1. Local project
- [ ] Install Node.js 20 LTS
- [ ] Extract ZIP
- [ ] Run `npm install`
- [ ] Copy `.env.example` to `.env`

## 2. Supabase
- [ ] Create project
- [ ] Run `supabase/schema.sql`
- [ ] Enable Email/Password authentication
- [ ] Create Author user
- [ ] Promote that user's profile to `author` using the SQL in README
- [ ] Create one or more Reader users
- [ ] Add URL and publishable key to `.env`

## 3. Verify permissions
- [ ] Reader cannot see drafts
- [ ] Reader cannot create/edit/delete diaries or chapters
- [ ] Author can create and publish content
- [ ] Storage bucket is private
- [ ] Reader bookmarks and progress are scoped to their user ID

## 4. Deploy
- [ ] Push project to GitHub (exclude `.env`)
- [ ] Import repository into Vercel/Netlify
- [ ] Set environment variables in hosting dashboard
- [ ] Deploy and test on mobile + desktop
