# Translation Wrapper - Supabase Setup Guide

## Quick Start (15 minutes)

### Step 1: Create Supabase Project

1. Go to https://supabase.com → **"Start your project"**
2. Sign up with GitHub (fastest)
3. Click **"New Project"**
4. Settings:
   - **Name**: `translation-wrapper`
   - **Password**: Generate a strong one (save it!)
   - **Region**: Pick closest (Singapore for YTL)
5. Wait ~2 min for project to spin up

### Step 2: Get Your API Keys

1. Go to **Settings → API** in your Supabase dashboard
2. Copy these values:
   - **Project URL**: `https://xxx.supabase.co`
   - **anon public key**: `eyJhbG...` (under "Project API keys")

### Step 3: Create Database Tables

1. Go to **SQL Editor** in Supabase dashboard
2. Click **"New query"**
3. Paste the entire contents of `supabase/migrations/001_initial_schema.sql`
4. Click **"Run"**
5. You should see: "Success. No rows returned"

### Step 4: Create a Test User

1. Go to **Authentication → Users**
2. Click **"Add user"**
3. Enter:
   - Email: your work email
   - Password: a secure password
4. Check **"Auto confirm user"**
5. Click **"Create user"**

### Step 5: Configure Frontend Environment

1. Create `frontend/.env` file:
```bash
cp frontend/.env.example frontend/.env
```

2. Edit `frontend/.env` with your Supabase values:
```
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key-here
```

### Step 6: Test Locally

```bash
cd frontend
npm run dev
```

Visit http://localhost:5173 and login with your test user credentials.

---

## Edge Functions Setup (Optional - for AI Translation)

### Deploy the Translate Function

1. Install Supabase CLI:
```bash
npm install -g supabase
```

2. Login to Supabase:
```bash
supabase login
```

3. Link your project:
```bash
supabase link --project-ref YOUR_PROJECT_ID
```

4. Set GEMINI_API_KEY secret:
```bash
supabase secrets set GEMINI_API_KEY=your-gemini-api-key
```

5. Deploy the function:
```bash
supabase functions deploy translate
supabase functions deploy export
```

### Get Your Gemini API Key

1. Go to https://aistudio.google.com/app/apikey
2. Click **"Create API key"**
3. Copy the key

---

## Vercel Deployment

### Step 1: Create GitHub Repository

```bash
cd translation-wrapper
git init
git add .
git commit -m "Initial commit - Translation Wrapper with Supabase"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/translation-wrapper.git
git push -u origin main
```

### Step 2: Deploy to Vercel

1. Go to https://vercel.com
2. Click **"Add New Project"**
3. Import your GitHub repository
4. Configure:
   - **Framework Preset**: Vite
   - **Root Directory**: `frontend`
5. Add Environment Variables:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
6. Click **"Deploy"**

### Step 3: Update Supabase CORS

1. Go to Supabase Dashboard → **Authentication → URL Configuration**
2. Add your Vercel URL to **Site URL**
3. Add to **Redirect URLs**: `https://your-app.vercel.app/*`

---

## Project Structure

```
translation-wrapper/
├── frontend/                 # React + Vite frontend
│   ├── src/
│   │   ├── components/      # UI components
│   │   ├── context/         # Auth context
│   │   ├── lib/             # Supabase client
│   │   ├── pages/           # Page components
│   │   └── services/        # API layer
│   └── .env                 # Environment variables
├── supabase/
│   ├── functions/           # Edge functions
│   │   ├── translate/       # AI translation
│   │   └── export/          # Excel export
│   └── migrations/          # Database schema
└── backend/                  # (DEPRECATED - using Supabase)
```

---

## Troubleshooting

### "Invalid API key" Error
- Check your `.env` file has correct values
- Ensure no extra spaces or quotes around the values

### "Permission denied" Error
- Verify RLS policies are created (run the SQL migration)
- Make sure you're logged in

### Edge Function Not Working
- Check Supabase Function Logs in dashboard
- Verify GEMINI_API_KEY secret is set

### Login Not Working
- Make sure user is created in Authentication → Users
- Check user is confirmed (not pending)

---

## Support

For issues with this tool, contact: weyxuan.chin@ytlcomms.my
