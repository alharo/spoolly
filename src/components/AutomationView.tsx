import { RefreshCw, Sparkles, Zap } from 'lucide-react';
import type { ScheduledThread } from '../types';

interface AutomationViewProps {
  threads: ScheduledThread[];
  onRecycleNow: (thread: ScheduledThread) => void;
  onToggleEvergreen: (id: string) => void;
  onOpenComposerWithPosts: (posts: string[]) => void;
}

export function AutomationView({
  threads,
  onRecycleNow,
  onToggleEvergreen,
  onOpenComposerWithPosts,
}: AutomationViewProps) {
  const evergreenCandidates = threads.filter((t) => t.status === 'published' || t.evergreen.enabled);
  const autoPlugThreads = threads.filter((t) => t.autoPlug.enabled);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Evergreen / Content Recycling */}
      <section className="panel">
        <div className="panel-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <RefreshCw size={17} />
            <h2>Evergreen & Content Recycling</h2>
          </div>
          <span className="chip success">
            {threads.filter((t) => t.evergreen.enabled).length} utas aktif didaur ulang
          </span>
        </div>

        <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
            Utas dengan performa tinggi dapat dijadwalkan ulang secara otomatis ke slot kosong masa depan tanpa harus menulis dari nol.
          </p>

          {evergreenCandidates.map((t) => (
            <div
              key={t.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 14,
                flexWrap: 'wrap',
                padding: 14,
                borderRadius: 10,
                border: '1px solid var(--border)',
                background: 'var(--bg-page)',
              }}
            >
              <div style={{ flex: '1 1 300px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <strong style={{ fontSize: '0.9rem' }}>{t.title}</strong>
                  <span className={`chip ${t.evergreen.enabled ? 'success' : ''}`}>
                    {t.evergreen.enabled ? `Tiap ${t.evergreen.intervalDays} hari` : 'Nonaktif'}
                  </span>
                  {t.metrics && (
                    <span className="chip mono">
                      {t.metrics.views.toLocaleString('id-ID')} views • {t.metrics.likes} likes
                    </span>
                  )}
                </div>
                <p style={{ margin: '6px 0 0', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                  {t.chunks[0]?.text.slice(0, 140)}…
                </p>
              </div>

              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="btn btn-sm" onClick={() => onToggleEvergreen(t.id)}>
                  {t.evergreen.enabled ? 'Jeda Evergreen' : 'Aktifkan Evergreen'}
                </button>
                <button type="button" className="btn btn-sm btn-primary" onClick={() => onRecycleNow(t)}>
                  <RefreshCw size={13} /> Re-Queue Sekarang
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Auto-Plug / First Comment Rules */}
      <section className="panel">
        <div className="panel-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Zap size={17} />
            <h2>Aturan Auto-Plug / First Comment Aktif</h2>
          </div>
          <span className="chip">{autoPlugThreads.length} terpasang</span>
        </div>
        <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {autoPlugThreads.length === 0 ? (
            <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.84rem' }}>
              Belum ada utas dengan Auto-Plug aktif. Aktifkan di Thread Composer saat menulis utas.
            </p>
          ) : (
            autoPlugThreads.map((t) => (
              <div
                key={t.id}
                style={{
                  padding: 12,
                  borderRadius: 10,
                  border: '1px solid var(--border)',
                  background: 'var(--bg-page)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: 12,
                  flexWrap: 'wrap',
                }}
              >
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.86rem' }}>{t.title}</div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: 4 }}>
                    Balasan otomatis: “{t.autoPlug.text}”
                  </div>
                </div>
                <span className="chip success" style={{ alignSelf: 'center' }}>
                  {t.autoPlug.trigger === 'immediate'
                    ? 'Langsung setelah terbit'
                    : `Trigger >= ${t.autoPlug.likesThreshold} likes`}
                </span>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Quick AI Templates */}
      <section className="panel">
        <div className="panel-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Sparkles size={17} />
            <h2>Template Cepat AI Thread Generator</h2>
          </div>
        </div>
        <div className="panel-body" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12 }}>
          {[
            {
              title: 'Utas Studi Kasus 3-Post',
              desc: 'Struktur Hook -> Bukti/Angka -> Pelajaran + CTA diskusi.',
              posts: [
                '🧵 Kami baru saja menguji eksperimen konten selama 30 hari di Threads.\n\nHasilnya: engagement naik 180% hanya dengan mengubah 1 kebiasaan ini 👇 (1/3)',
                'Kebiasaan yang kami ubah: berhenti menulis 1 paragraf panjang dan memecahnya jadi utas 3-4 bagian dengan 1 ide per post. (2/3)',
                'Pelajaran terpenting: balas 10 komentar pertama dalam 30 menit setelah tayang.\n\nMau kami bagikan checklist lengkapnya? Tulis di bawah 👇 (3/3)',
              ],
            },
            {
              title: 'Utas Listicle Edukatif',
              desc: 'Format daftar 4 poin ringkas yang mudah disimpan audiens.',
              posts: [
                '🧵 4 hal kecil yang bikin akun Threads kamu berkembang jauh lebih cepat di 2027 (tanpa iklan) 👇 (1/2)',
                '1. Pakai maksimal 1 Topic Tag relevan\n2. Isi Alt Text di setiap gambar\n3. Jadwalkan di slot prime-time (08.00 & 19.00)\n4. Taruh link promosi di Auto-Plug, bukan di post utama (2/2)',
              ],
            },
            {
              title: 'Utas Unpopular Opinion',
              desc: 'Pancing diskusi organik dengan sudut pandang kontras.',
              posts: [
                'Unpopular opinion soal media sosial: kamu tidak butuh viral setiap minggu untuk membangun bisnis yang sehat.\n\nKamu cuma butuh 500 pembaca setia yang rutin berdiskusi di kolom reply.\n\nSetuju atau justru sebaliknya?',
              ],
            },
          ].map((tpl) => (
            <div
              key={tpl.title}
              style={{
                padding: 14,
                borderRadius: 10,
                border: '1px solid var(--border)',
                background: 'var(--bg-page)',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <strong style={{ fontSize: '0.88rem' }}>{tpl.title}</strong>
              <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-secondary)', flex: 1 }}>
                {tpl.desc}
              </p>
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={() => onOpenComposerWithPosts(tpl.posts)}
              >
                Buka di Composer
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
