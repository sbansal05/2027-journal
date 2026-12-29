# Siddhi's 2027 Diary

A private diary website. The pages are plain HTML, CSS and JavaScript with no build step. Supabase provides sign-in, the Postgres database and private photo storage.

## Try it on your computer

Needs Node 22 or newer.

    npm install
    npm run demo     # http://localhost:4173, demo@example.com / demo-password
    npm test         # checks the database privacy rules

The demo uses a pretend database that empties when you stop it.

## Put it online

### 1. Create the database (Supabase)

1. Create a project at https://supabase.com. Mumbai is the closest region for India.
2. Open **SQL Editor**, paste all of `supabase/migrations/20261228000000_diary.sql`, and run it once.
3. In the **Authentication** settings, turn off new sign-ups, so nobody else can make an account.
4. Under **Authentication > Users**, add Siddhi's email with a temporary password and mark the user as confirmed.
5. In **Settings > API Keys**, copy the **publishable** key (`sb_publishable_...`). Also copy the project URL.

### 2. Connect the site

Put those two values in `public/config.js`. Both are safe to be public, because the database rules decide what each person can reach. Never put a secret key (`sb_secret_...` or `service_role`) in this project.

### 3. Host it (Vercel or Netlify)

- **Vercel:** push this folder to a private GitHub repository and import it, or run `npx vercel --prod` here. `vercel.json` has the settings.
- **Netlify:** import the same repository, or drag in the project. `netlify.toml` has the settings.

Add a custom domain in the host's domain settings.

### 4. Check it

1. Sign in, write a line in Today, and wait for "Saved ✓".
2. Open the site on another device, sign in, and check that the line is there.
3. Add a photo and check that it appears.
4. Have Siddhi change the temporary password with the button at the bottom of the page.

## Good to know

- **Who can read it:** other accounts and visitors cannot. Whoever owns the Supabase project can, through its dashboard. For full privacy, Siddhi should own that project.
- **Forgotten password:** the project owner sets a new one in Supabase. The site has no reset email.
- **Free plan:** Supabase pauses free projects after a week of inactivity. The data stays, and the owner restores the project from the dashboard. Paid plans are not paused.
- **Backups:** "Back up" downloads all writing as a file that "Restore" can read. Photos are not in it.
- **Offline:** writing typed without a connection stays on that device and saves when it reconnects. The page itself needs a connection to open.

## What is where

| Path | What it does |
| --- | --- |
| `public/index.html`, `styles.css` | The page and its look |
| `public/app.js` | Every diary page, both themes, saving |
| `public/backend.js` | Sign-in, database and photos |
| `public/config.js` | The two values you fill in |
| `supabase/migrations/` | Database table and privacy rules |
| `tests/` | Privacy tests and the local demo |
