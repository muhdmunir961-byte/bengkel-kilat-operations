# Bengkel Kilat

A light operations workspace PWA for a Malaysian body & paint workshop. The static, no-build frontend supports desktop rail/sidebar navigation and mobile bottom navigation.

## Workspace revamp · 2025.3

- Role-based demo login for Owner, Admin, Juruteknik and Pelanggan with role PINs.
- Single workspace sidebar; no duplicated rail navigation.
- Four-KPI overview with user greeting, company banner, recent jobs, all-jobs table, activity, revenue, technician load and photo storage.
- Five-column Board/List job workflow, mapping all nine original stages without deleting them.
- Tabbed job details with customer/vehicle, project stages, persistent comments, history, photos and invoice/payment access.
- Versioned settings migration forces light once for legacy users; new light/dark/system choices persist afterwards.
- Custom confirmation sheets for clock in/out, destructive invoice actions, logout and demo reset.
- User profile with photo upload, team cards with attendance status, feedback/rating views and process-photo upload.
- Versioned service worker with network-first HTML/CSS/JS, old-cache cleanup, immediate activation and guarded reload.
- `_headers` prevents CDN caching of the HTML, service worker, CSS and JavaScript.

## Checks

```sh
npm run check
npm test
```

## QR bayaran (invois)

- Setiap invois menjana QR bayaran sendiri: jumlah = baki semasa, rujukan = no. invois.
- QR guna format EMVCo/DuitNow. Tetapkan **ID DuitNow** dalam Settings → Workshop profile supaya ia boleh menerima bayaran; tanpa ID ia hanya pratonton.
- Bayaran tidak direkod dengan mengimbas. Pelanggan tekan "Saya sudah bayar", dan owner **sahkan secara manual** sebelum baki berubah.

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
