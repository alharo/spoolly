# Spoolly (`spoolly.pages.dev`)

Aplikasi web penjadwalan utas **Threads**, manajemen antrean, kalender visual drag-and-drop, bulk CSV, otomatisasi Evergreen & Auto-Plug, AI Writing Assistant, analitik performa, Unified Inbox, dan Approval Workflow.

## Mode Koneksi Threads (Pilih Salah Satu)

### 1. Mode GitHub Bridge (`@bintangtimurlangit/threads-mcp`) — Tanpa Akun Meta Developer
Direkomendasikan jika akun Meta for Developers Anda terkena pembatasan lokasi/registrasi:

```bash
# 1. Install Threads MCP dari GitHub/npm
npm install -g @bintangtimurlangit/threads-mcp

# 2. Login sekali ke akun Threads Anda
threads-mcp-login

# 3. Jalankan Spoolly Local Bridge
git clone https://github.com/alharo/spoolly.git && cd spoolly
npm run bridge
```

Lalu buka https://spoolly.pages.dev → **Threads API & MCP** → klik **Tes Koneksi & Sinkronkan Profil** (`http://localhost:8787`).

*(Opsional: jika ingin mengakses bridge dari HP/perangkat lain, jalankan `npx cloudflared tunnel --url http://localhost:8787` dan tempel URL tunnel ke kolom Bridge URL.)*

### 2. Mode Official Meta Threads Graph API (`v1.0`)
Tambahkan Environment Variables berikut di **Cloudflare Pages → `spoolly` → Settings → Variables and Secrets**:
- `THREADS_APP_ID`
- `THREADS_APP_SECRET`
- `GEMINI_API_KEY` *(opsional, untuk AI Assistant berbasis Gemini Flash)*

Redirect Callback URL: `https://spoolly.pages.dev/api/threads/auth/callback`
