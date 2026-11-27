# Deploying MediRush

Target setup: **MongoDB Atlas** (database) → **Render** (API) → **Vercel** ×3 (customer, pharmacy, rider apps).
Deploy in this order, because each step needs a URL from the previous one.

---

## 1. MongoDB Atlas

1. Create a project and a cluster. The free **M0** tier works for testing — it is a replica set, which MediRush
   needs for transactions (order acceptance, rider assignment, delivery completion).
   Pick a region near your Render region (e.g. AWS Mumbai `ap-south-1`).
2. **Database Access** → add a database user with *Read and write to any database*. Use a generated password.
3. **Network Access** → allow Render to connect. Render's free instances have no fixed IP, so you must allow
   `0.0.0.0/0` (any IP; access still requires the user/password). On a paid Render plan you can use its static
   outbound IPs instead — prefer that for production.
4. **Connect → Drivers** → copy the connection string and set the database name to `medirush`:
   `mongodb+srv://<user>:<password>@<cluster>.mongodb.net/medirush?retryWrites=true&w=majority`

## 2. API on Render

1. Push the repository to GitHub.
2. Render → **New → Blueprint** → choose the repo. Render reads `render.yaml` and creates `medirush-api`.
3. When prompted, set:
   - `MONGODB_URI` — the Atlas string from step 1.
   - `CORS_ORIGINS` — leave a placeholder for now (e.g. `http://localhost:5173`); you'll update it in step 4.
   - `JWT_SECRET` is generated automatically.
4. Wait for the deploy, then open `https://<your-api>.onrender.com/api/v1/health` →
   `{"success":true,"data":{"status":"ok","db":"connected"}}`.
5. Open the service **Shell** and load data:
   ```bash
   npm run seed:catalog          # master catalog: safe to re-run, never deletes, no demo accounts
   ADMIN_NAME="Ops Admin" ADMIN_EMAIL=you@yourdomain.in ADMIN_PHONE=9XXXXXXXXX ADMIN_PASSWORD='…' npm run create:admin
   ```
   > ⚠️ Never run `npm run seed` against production — it **wipes** the database (it refuses when `NODE_ENV=production`).

## 3. Frontends on Vercel (three projects)

Create three Vercel projects from the same repository:

| Project | Root Directory | Env var |
|---|---|---|
| medirush (customer) | `customer-app` | `VITE_API_URL=https://<your-api>.onrender.com/api/v1` |
| medirush-pharmacy | `pharmacy-app` | same |
| medirush-rider | `rider-app` | same |

Framework preset **Vite**, build command `npm run build`, output directory `dist` (Vercel detects these).
Each app has a `vercel.json` that rewrites all paths to `index.html` so deep links work.

## 4. Connect them (CORS)

On Render, set `CORS_ORIGINS` to the three Vercel URLs, comma-separated, no trailing slashes:

```
https://medirush.vercel.app,https://medirush-pharmacy.vercel.app,https://medirush-rider.vercel.app
```

Render redeploys automatically. Requests from any other website are refused by the browser.

## 5. Onboard partners

1. Pharmacies register in the pharmacy app; riders register in the rider app. Both start as **PENDING**.
2. Approve them as admin (Postman collection in `postman/`):
   - `POST /auth/admin/login`
   - `GET /admin/pharmacies?status=PENDING` → `PATCH /admin/pharmacies/:id/status` `{ "accountStatus": "APPROVED" }`
   - same for `/admin/riders`
3. Each pharmacy adds its stock from the catalog (Inventory → Add medicine) and goes **Online**.
4. Make sure **every pincode a pharmacy serves is also covered by at least one rider** — otherwise ready parcels
   wait in "Searching for rider" until an admin assigns someone (`POST /admin/deliveries/:id/assign`).

## 6. Post-deploy smoke test

- [ ] Customer: register, add an address in a served pincode, place a COD order.
- [ ] Pharmacy: the order appears under *Incoming orders* within ~5 s; accept → prepare → pack → ready.
- [ ] Rider: request appears; accept → steps → enter the customer's code → delivered.
- [ ] Customer: tracking shows *Delivered*; leave a review.
- [ ] Demo online payment: success and failure paths, and cancellation before acceptance shows *Not charged*.

## Operational notes

- **Background jobs** (offer expiry, unpaid-order expiry) run inside the API process every `JOB_INTERVAL_SEC`.
  Render's free tier **sleeps after ~15 min idle** — jobs pause and the first request takes ~30–60 s.
  Expired offers can't be accepted while asleep (accept checks the deadline), and the job catches up on wake,
  but for real use choose a paid instance (always on).
- Running several API instances is safe: every job and state change uses guarded, idempotent writes.
- **Secrets** live only in Render/Vercel environment settings. `VITE_*` variables are public by design — never
  put secrets in them.
- Payments are **simulated**. Integrating a real gateway means replacing `POST /orders/:id/payment/demo` with the
  provider's checkout + webhook; the payment status model (`AUTHORIZED → PAID / VOIDED / REFUNDED`) already fits.
- Backups: enable Atlas backups (paid tiers) or scheduled `mongodump` before going live.
