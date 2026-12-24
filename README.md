# Spoolly (`spoolly.pages.dev`)

Aplikasi web penjadwalan utas **Threads**, manajemen antrean, kalender visual drag-and-drop, bulk CSV, otomatisasi Evergreen & Auto-Plug, AI Writing Assistant, analitik performa, Unified Inbox, dan Approval Workflow — dibangun dengan **React + TypeScript + Vite** dan **Cloudflare Pages Functions** untuk integrasi **Official Meta Threads Graph API v1.0**.

## Fitur Utama
1. **Penjadwalan & Manajemen Antrean** — Auto-Publish via Official Threads API, Slot Antrean Harian, Visual Calendar (Mingguan/Bulanan dengan drag-and-drop), dan Bulk Scheduling CSV.
2. **Thread Composer & Format Utas** — Multi-post chained thread dengan penghitung 500 karakter, pratinjau langsung, lampiran Foto/Video/Carousel, Topic Tag (maks 1 per post), Alt Text, dan Cross-Posting (Instagram, X, LinkedIn, Bluesky).
3. **Otomatisasi & Content Recycling** — Evergreen Recycling, Auto-Plug / First Comment (langsung atau berdasarkan target likes), dan AI Assistant (artikel ke utas, perbaikan tata bahasa, 3 variasi hook).
4. **Analitik & Evaluasi** — Metrik historis (Views, Likes, Replies, Reposts, Quotes, Pengikut), heatmap Best Time to Post, serta ekspor CSV & PDF.
5. **Kolaborasi & Interaksi** — Unified Inbox terpadu & Approval Workflow untuk tim/agensi.

## Konfigurasi Official Threads API (Cloudflare Pages)
Tambahkan Environment Variables berikut di **Cloudflare Pages → `spoolly` → Settings → Environment Variables**:
- `THREADS_APP_ID`
- `THREADS_APP_SECRET`
- `GEMINI_API_KEY` *(opsional, untuk mengaktifkan AI Assistant berbasis Gemini Flash)*

Redirect Callback URL di Meta for Developers:
`https://spoolly.pages.dev/api/threads/auth/callback`
