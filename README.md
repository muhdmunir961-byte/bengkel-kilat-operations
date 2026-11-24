# Bengkel Kilat

A mobile-first PWA prototype for a Malaysian body & paint workshop.

## Included

- Owner dashboard with live-seeded KPIs, stage funnel, revenue chart and technician load.
- Digital job cards: 9-stage pipeline, assigned technician, notes, demo before/process/after photos and job activity.
- HR attendance: clock in/out, GPS placeholder, calendar heatmap, late state and staff view.
- Invoices: line items, SST, deposits, partial payment, print/PDF and share summary.
- Customer feedback: 1–5 stars, tags, comments, rating breakdown and operation insights.
- Four demo roles: Owner, Admin Kaunter, Juruteknik and Pelanggan.
- PWA manifest, offline service worker, responsive mobile/desktop layout, localStorage demo persistence.
- Production handoff in `api/`: Neon Postgres schema, Cloudflare Worker routes and R2 photo upload seam.

## Preview

Open `index.html` in the GripHub preview, or serve the folder with any static server:

```sh
node -e "const http=require('http'),fs=require('fs'),path=require('path');const root=process.cwd();http.createServer((req,res)=>{let p=decodeURIComponent(req.url.split('?')[0]);if(p==='/'||p==='')p='/index.html';fs.readFile(path.join(root,p),(e,d)=>{res.writeHead(e?404:200);res.end(e?'not found':d)})}).listen(4173)"
```

The first open seeds realistic demo data. Use **Tetapan → Reset data demo** to return to the original state.

## Backend direction

The app currently runs without a server so it can be previewed on a phone. For production use:

1. Neon stores the relational records.
2. Cloudflare R2 stores photos.
3. `api/worker.js` is the API seam between the PWA and both services.
4. Follow `api/README.md` and run `api/schema.sql` before connecting the frontend adapter.

Never put `DATABASE_URL`, Cloudflare secrets or R2 credentials in browser JavaScript.
