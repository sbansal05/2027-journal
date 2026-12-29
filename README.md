# Siddhi's 2027 Diary

A private diary website. The pages are plain HTML, CSS and JavaScript with no build step. Supabase provides sign-in, the Postgres database and private photo storage.

## Try it on your computer

Needs Node 22 or newer.

    npm install
    npm run demo     # http://localhost:4173, demo@example.com / demo-password
    npm test         # checks the database privacy rules

The demo uses a pretend database that empties when you stop it.



| Path | What it does |
| --- | --- |
| `public/index.html`, `styles.css` | The page and its look |
| `public/app.js` | Every diary page, both themes, saving |
| `public/backend.js` | Sign-in, database and photos |
| `public/config.js` | The two values you fill in |
| `supabase/migrations/` | Database table and privacy rules |
| `tests/` | Privacy tests and the local demo |
