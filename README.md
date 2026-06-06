# OSRT Group site

Static pages plus a small **Node.js** server with **SQLite** for contact submissions, the gallery, and admin login.

## Run locally (live on your machine)

```bash
npm install
npm start
```

Open **http://localhost:3000/** (not `file://` — forms, gallery, and admin need the server).

### SQLite / “disk I/O error” on Mac

If the project lives in **iCloud Desktop & Documents** or **Downloads** (often synced), SQLite can fail. **Move the folder** to something like `~/Projects/harman` and run again.

If it still fails, delete the local DB and restart (you’ll lose stored leads/uploads for that copy):

```bash
rm -f data/site.db data/site.db-wal data/site.db-shm
npm start
```

- **Admin:** http://localhost:3000/admin.html — default dev login is user `admin` / password `password123` unless you set `ADMIN_PASSWORD_HASH` in `.env`.
- **Database file:** `data/site.db`
- **Uploaded gallery images:** `uploads/`

Copy `.env.example` to `.env` and set `SESSION_SECRET` and `ADMIN_PASSWORD_HASH` before any public deployment.

## Production checklist

1. Set `NODE_ENV=production`, a strong `SESSION_SECRET`, and `ADMIN_PASSWORD_HASH` (generate with `node -e "console.log(require('bcryptjs').hashSync('your-password',10))"`).
2. Run behind **HTTPS** (e.g. nginx or Caddy as a reverse proxy to `node server.js`).
3. Keep `data/` and `uploads/` on persistent disk and back them up if needed.
4. Process manager (optional): `pm2 start server.js --name osrt-site`.
