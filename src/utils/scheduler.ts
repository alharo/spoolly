import type { QueueSlot, ScheduledThread, ThreadsApiConfig } from '../types';

export function findNextOpenSlot(
  slots: QueueSlot[],
  existingThreads: ScheduledThread[],
  fromDate = new Date()
): string {
  const activeSlots = slots
    .filter((s) => s.enabled && s.days.length > 0)
    .sort((a, b) => a.time.localeCompare(b.time));

  if (activeSlots.length === 0) {
    const fallback = new Date(fromDate.getTime() + 3600_000);
    fallback.setMinutes(0, 0, 0);
    return fallback.toISOString();
  }

  const occupiedKeys = new Set(
    existingThreads
      .filter((t) => t.status === 'scheduled')
      .map((t) => {
        const d = new Date(t.scheduledAt);
        return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}-${d.getHours()}-${d.getMinutes()}`;
      })
  );

  for (let dayOffset = 0; dayOffset < 60; dayOffset++) {
    const candidateDay = new Date(fromDate);
    candidateDay.setDate(candidateDay.getDate() + dayOffset);
    const dow = candidateDay.getDay();

    for (const slot of activeSlots) {
      if (!slot.days.includes(dow)) continue;
      const [hStr, mStr] = slot.time.split(':');
      const h = Number(hStr);
      const m = Number(mStr);
      const candidate = new Date(candidateDay);
      candidate.setHours(h, m, 0, 0);

      if (candidate.getTime() <= fromDate.getTime() + 60_000) continue;

      const key = `${candidate.getFullYear()}-${candidate.getMonth()}-${candidate.getDate()}-${h}-${m}`;
      if (!occupiedKeys.has(key)) {
        return candidate.toISOString();
      }
    }
  }

  return new Date(fromDate.getTime() + 24 * 3600_000).toISOString();
}

export function formatScheduleTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString('id-ID', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function toLocalDateTimeInput(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(
    d.getMinutes()
  )}`;
}

export interface CsvImportRow {
  text: string;
  scheduledAt: string;
  topicTag: string;
  autoPlug: string;
  platforms: string;
}

export function parseCsvText(csv: string): CsvImportRow[] {
  const lines = csv
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) return [];

  const rows: CsvImportRow[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols: string[] = [];
    let current = '';
    let inQuotes = false;
    const line = lines[i];

    for (let j = 0; j < line.length; j++) {
      const ch = line[j];
      if (ch === '"' && line[j + 1] === '"') {
        current += '"';
        j++;
      } else if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === ',' && !inQuotes) {
        cols.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    cols.push(current.trim());

    if (!cols[0]) continue;
    rows.push({
      text: cols[0],
      scheduledAt: cols[1] || '',
      topicTag: cols[2] || '',
      autoPlug: cols[3] || '',
      platforms: cols[4] || 'threads',
    });
  }
  return rows;
}

export const SAMPLE_CSV_TEMPLATE = `text,scheduled_at,topic_tag,auto_plug,platforms
"Tips produktivitas 2027: blokir 90 menit pertama di pagi hari tanpa membuka notifikasi. Siapa yang sudah mencoba?",2026-12-26T08:00:00,Produktivitas,"Download template jadwal harian gratis di bio 🔗",threads|x
"3 pelajaran penting setelah 60 hari rutin menulis utas di Threads: konsistensi mengalahkan perfeksionisme.",2026-12-27T12:00:00,ThreadsIndonesia,"",threads|linkedin
"Kenapa brand lokal mulai memindahkan budget edukasi produk ke Threads? Karena tingkat balasannya 3x lebih hangat.",2026-12-28T19:00:00,BisnisLokal,"Tulis 'STUDIO' di reply kalau mau lihat studi kasus lengkapnya.",threads|instagram`;

function bridgeHeaders(secret?: string): Record<string, string> {
  const h: Record<string, string> = { 'Content-Type': 'application/json' };
  if (secret?.trim()) h.Authorization = `Bearer ${secret.trim()}`;
  return h;
}

export async function testBridgeConnection(
  bridgeUrl: string,
  bridgeSecret?: string
): Promise<{ ok: boolean; handle?: string; name?: string; message: string }> {
  const cleanUrl = bridgeUrl.trim().replace(/\/+$/, '');
  if (!cleanUrl) return { ok: false, message: 'Bridge URL belum diisi.' };
  try {
    const res = await fetch(`${cleanUrl}/health`, {
      method: 'GET',
      headers: bridgeHeaders(bridgeSecret),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      return { ok: false, message: data.error || 'Bridge tidak merespons dengan benar.' };
    }
    const handle = data.profile?.handle || data.profile?.username || '';
    const name = data.profile?.name || '';
    return {
      ok: true,
      handle: String(handle).replace(/^@/, ''),
      name: String(name),
      message: handle
        ? `Terhubung ke @bintangtimurlangit/threads-mcp sebagai @${String(handle).replace(/^@/, '')}!`
        : 'Bridge aktif dan terhubung ke @bintangtimurlangit/threads-mcp!',
    };
  } catch {
    return {
      ok: false,
      message:
        'Tidak bisa menjangkau Bridge URL. Pastikan `npm run bridge` sudah berjalan di komputer/VPS Anda.',
    };
  }
}

export async function publishThreadToApi(
  thread: ScheduledThread,
  apiConfig: ThreadsApiConfig
): Promise<{ mode: 'live' | 'bridge' | 'sandbox'; rootPostId: string; message: string }> {
  // Mode 1: GitHub MCP Bridge (@bintangtimurlangit/threads-mcp — tanpa Meta Developer Account)
  if (apiConfig.connectionMode === 'bridge' && apiConfig.bridgeUrl.trim()) {
    const cleanUrl = apiConfig.bridgeUrl.trim().replace(/\/+$/, '');
    try {
      const res = await fetch(`${cleanUrl}/publish`, {
        method: 'POST',
        headers: bridgeHeaders(apiConfig.bridgeSecret),
        body: JSON.stringify({
          posts: thread.chunks.map((c) => ({
            text: c.text,
            topicTag: c.topicTag,
            media: c.media.map((m) => ({ type: m.type, url: m.url, altText: m.altText })),
          })),
          autoPlug: thread.autoPlug,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Bridge gagal mempublikasikan utas.');
      return {
        mode: 'bridge',
        rootPostId: data.rootPostId || `mcp_${Date.now()}`,
        message: data.message || 'Berhasil terbit via GitHub Threads MCP Bridge!',
      };
    } catch (err) {
      return {
        mode: 'sandbox',
        rootPostId: `th_sim_${Date.now()}`,
        message: `Bridge belum aktif (${
          err instanceof Error ? err.message : 'offline'
        }). Disimpan sebagai Sandbox — jalankan \`npm run bridge\` untuk publish nyata.`,
      };
    }
  }

  // Mode 2: Official Meta Threads Graph API v1.0
  try {
    const res = await fetch('/api/threads/publish', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        accessToken: apiConfig.accessToken || undefined,
        userId: apiConfig.userId || undefined,
        posts: thread.chunks.map((c) => ({
          text: c.text,
          topicTag: c.topicTag,
          media: c.media.map((m) => ({ type: m.type, url: m.url, altText: m.altText })),
        })),
        autoPlug: thread.autoPlug,
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal publish.');
    return {
      mode: data.mode || 'sandbox',
      rootPostId: data.rootPostId || `th_sim_${Date.now()}`,
      message: data.message || 'Berhasil dipublikasikan.',
    };
  } catch {
    return {
      mode: 'sandbox',
      rootPostId: `th_local_${Date.now()}`,
      message: 'Dipublikasikan (Sandbox Mode). Hubungkan GitHub Bridge atau Official API untuk publish nyata.',
    };
  }
}
