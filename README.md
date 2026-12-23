# NeuroBridge

Bridging the gap between rehabilitation resources and recovery.

NeuroBridge connects donated rehabilitation equipment with stroke survivors, hospitals and rehabilitation centres in Ghana. It is free to use, takes no payments, and does not give medical advice.

## Run it

You need [Node.js](https://nodejs.org) 22.13 or newer.

```bash
npm install
```
```bash
npm run seed
```
```bash
npm run dev
```

Open http://localhost:5173. `npm run seed` adds sample people. The password for all of them is `password123`.

| Sign in as | To see |
| --- | --- |
| donor@example.com | Donor dashboard |
| patient@example.com | Stroke survivor dashboard |
| caregiver@example.com | A caregiver who helps the survivor |
| hospital@example.com | Hospital portal |
| admin@example.com | Admin dashboard, as a qualified reviewer |
| colleague@example.com | Admin dashboard, as a coordinator |

The terminal prints each email instead of sending it, so look there for confirmation links.

To start clean, stop the app and delete the `data` folder.

## How a donation moves

1. Someone asks for equipment. An administrator checks the request and writes the short text donors see.
2. A donor lists an item. An administrator checks it.
3. The two are matched. A team member whose professional registration was checked records a **suitability check**. Then the item passes a **safety check** list.
4. The donor sets the delivery details, with a transport partner if needed, and marks the item as handed over.
5. The recipient confirms it arrived. Only then does it count as completed.

## Where things are

| Folder | What it holds |
| --- | --- |
| `shared/` | The rules: who may see and do what, the database tables, the catalogue and the hospital directory |
| `server/` | Sign-in, private files, email and rate limits |
| `src/` | The screens |
| `preview/` | A one-file demo that runs the same rules in the browser |
| `test/` | Tests for permissions, privacy and the whole journey |

```bash
npm test
```

## Put it online

Follow `docs/launch-kit.md`. It covers hosting, email, data protection registration, reviewers, hospitals and transport, with draft letters and agreements.

It runs as one Node process with a SQLite database, so the host needs a disk that keeps its files. `Dockerfile` and `render.live.yaml` are included.

`render.yaml` is only for the public demo: a free static site with sample people that runs in the visitor's browser and stores nothing. Build it with `npm run preview:page`.

| Setting | Meaning |
| --- | --- |
| `NODE_ENV=production` | The live site: secure cookies, daily backups, sign-ups closed until an administrator opens them |
| `APP_URL` | Public https:// address. The live site will not start without it |
| `DATA_DIR` | Folder for the database, photos and private documents |
| `SMTP_URL`, `MAIL_FROM` | Your email service. Without them nobody can confirm their address |
| `TRUST_PROXY` | How many proxies sit in front of the app. Start with 1, then check `/api/my-address` |
| `PORT` | Defaults to 3001 |

Create the first administrator on the server:

```bash
npm run user -- create-admin you@example.com "Your Name"
```

Copy everything, including private files, to `backups/` in the data folder:

```bash
npm run backup
```
