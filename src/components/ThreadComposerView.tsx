import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Clock,
  Hash,
  Heart,
  Image as ImageIcon,
  MessageCircle,
  Plus,
  RefreshCw,
  Repeat2,
  Send,
  Sparkles,
  Trash2,
  Video,
  Zap,
} from 'lucide-react';
import type {
  AutoPlugConfig,
  EvergreenConfig,
  MediaItem,
  PlatformId,
  PostStatus,
  ScheduledThread,
  ThreadChunk,
} from '../types';
import { toLocalDateTimeInput } from '../utils/scheduler';

interface ThreadComposerViewProps {
  editingThread: ScheduledThread | null;
  username: string;
  onSaveThread: (
    payload: Omit<ScheduledThread, 'id' | 'scheduledAt'> & {
      id?: string;
      scheduledAt?: string;
      useNextQueueSlot?: boolean;
      publishImmediately?: boolean;
    }
  ) => void;
  onClearEditing: () => void;
}

const PLATFORMS: Array<{ id: PlatformId; label: string; limit: number }> = [
  { id: 'threads', label: 'Threads', limit: 500 },
  { id: 'instagram', label: 'Instagram', limit: 2200 },
  { id: 'x', label: 'X (Twitter)', limit: 280 },
  { id: 'linkedin', label: 'LinkedIn', limit: 3000 },
  { id: 'bluesky', label: 'Bluesky', limit: 300 },
];

const emptyChunk = (): ThreadChunk => ({
  id: `chunk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
  text: '',
  topicTag: '',
  media: [],
});

export function ThreadComposerView({
  editingThread,
  username,
  onSaveThread,
  onClearEditing,
}: ThreadComposerViewProps) {
  const [title, setTitle] = useState(editingThread?.title || '');
  const [chunks, setChunks] = useState<ThreadChunk[]>(
    editingThread?.chunks?.length ? editingThread.chunks : [emptyChunk()]
  );
  const [platforms, setPlatforms] = useState<PlatformId[]>(
    editingThread?.platforms?.length ? editingThread.platforms : ['threads']
  );
  const [scheduleMode, setScheduleMode] = useState<'queue' | 'custom'>('queue');
  const [customDate, setCustomDate] = useState(
    toLocalDateTimeInput(editingThread?.scheduledAt || new Date(Date.now() + 3600_000).toISOString())
  );
  const [autoPlug, setAutoPlug] = useState<AutoPlugConfig>(
    editingThread?.autoPlug || {
      enabled: false,
      text: '',
      trigger: 'immediate',
      likesThreshold: 50,
    }
  );
  const [evergreen, setEvergreen] = useState<EvergreenConfig>(
    editingThread?.evergreen || {
      enabled: false,
      intervalDays: 30,
      minLikesToRecycle: 80,
      recycleCount: 0,
    }
  );

  // AI Assistant state
  const [aiOpen, setAiOpen] = useState(false);
  const [aiInput, setAiInput] = useState('');
  const [aiTone, setAiTone] = useState<'casual' | 'professional' | 'storytelling'>('casual');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiHooks, setAiHooks] = useState<string[]>([]);

  // Media URL helper per chunk
  const [mediaUrlDraft, setMediaUrlDraft] = useState<Record<string, string>>({});

  const overLimit = chunks.some((c) => c.text.length > 500);
  const hasContent = chunks.some((c) => c.text.trim().length > 0);

  const updateChunk = (id: string, patch: Partial<ThreadChunk>) => {
    setChunks((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  };

  const moveChunk = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= chunks.length) return;
    const copy = [...chunks];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    setChunks(copy);
  };

  const addMediaFile = (chunkId: string, files: FileList | null) => {
    if (!files || files.length === 0) return;
    Array.from(files).forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result !== 'string') return;
        const item: MediaItem = {
          id: `m-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          type: file.type.startsWith('video') ? 'VIDEO' : 'IMAGE',
          url: reader.result,
          altText: '',
          name: file.name,
        };
        setChunks((prev) =>
          prev.map((c) => (c.id === chunkId ? { ...c, media: [...c.media, item] } : c))
        );
      };
      reader.readAsDataURL(file);
    });
  };

  const addMediaByUrl = (chunkId: string, type: 'IMAGE' | 'VIDEO') => {
    const url = (mediaUrlDraft[chunkId] || '').trim();
    if (!url) return;
    const item: MediaItem = {
      id: `m-${Date.now()}`,
      type,
      url,
      altText: '',
    };
    setChunks((prev) =>
      prev.map((c) => (c.id === chunkId ? { ...c, media: [...c.media, item] } : c))
    );
    setMediaUrlDraft((prev) => ({ ...prev, [chunkId]: '' }));
  };

  const togglePlatform = (id: PlatformId) => {
    if (id === 'threads') return; // Threads is primary
    setPlatforms((prev) => (prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]));
  };

  const runAiAssist = async (action: 'summarize_to_thread' | 'improve_grammar' | 'generate_hooks') => {
    const source = aiInput.trim() || chunks.map((c) => c.text).join('\n\n').trim();
    if (!source) return;
    setAiLoading(true);
    try {
      const res = await fetch('/api/ai/assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, input: source, tone: aiTone }),
      });
      if (!res.ok) throw new Error('fallback');
      const data = await res.json();
      if (action === 'summarize_to_thread' && Array.isArray(data.posts)) {
        setChunks(
          data.posts.map((text: string) => ({
            ...emptyChunk(),
            text: String(text).slice(0, 500),
          }))
        );
      } else if (action === 'improve_grammar' && data.text) {
        updateChunk(chunks[0].id, { text: String(data.text).slice(0, 500) });
      } else if (action === 'generate_hooks' && Array.isArray(data.hooks)) {
        setAiHooks(data.hooks);
      }
    } catch {
      // Client-side fallback when Vite dev runs without Pages Functions
      if (action === 'summarize_to_thread') {
        const parts = source
          .split(/\n{2,}/)
          .filter(Boolean)
          .map((p, i, arr) => `${i === 0 ? '🧵 ' : ''}${p.trim().slice(0, 440)}\n\n(${i + 1}/${arr.length})`);
        setChunks(
          (parts.length ? parts : [source.slice(0, 480)]).map((text) => ({ ...emptyChunk(), text }))
        );
      } else if (action === 'improve_grammar') {
        const cleaned = source.replace(/[ \t]+/g, ' ').trim();
        updateChunk(chunks[0].id, { text: cleaned.charAt(0).toUpperCase() + cleaned.slice(1, 500) });
      } else {
        const topic = source.split('\n')[0].slice(0, 90);
        setAiHooks([
          `Kebanyakan orang melewatkan hal penting soal ${topic.toLowerCase()}. Ini 3 poin kuncinya 🧵👇`,
          `Unpopular opinion: ${topic}. Simpan utas ini kalau kamu mau hasil lebih konsisten 👇`,
          `Ringkasan 60 detik soal ${topic.toLowerCase()} berdasarkan praktik nyata 🧵`,
        ]);
      }
    } finally {
      setAiLoading(false);
    }
  };

  const handleSubmit = (status: PostStatus, publishImmediately = false) => {
    if (!hasContent || overLimit) return;
    const autoTitle =
      title.trim() || chunks[0].text.split('\n')[0].replace(/^🧵\s*/, '').slice(0, 68) || 'Utas Baru';
    onSaveThread({
      id: editingThread?.id,
      title: autoTitle,
      chunks,
      platforms,
      status,
      author: editingThread?.author || 'Raka Pratama',
      autoPlug,
      evergreen,
      useNextQueueSlot: scheduleMode === 'queue' && status === 'scheduled',
      scheduledAt: scheduleMode === 'custom' ? new Date(customDate).toISOString() : undefined,
      publishImmediately,
    });
    if (!editingThread) {
      setTitle('');
      setChunks([emptyChunk()]);
      setAutoPlug({ enabled: false, text: '', trigger: 'immediate', likesThreshold: 50 });
    }
  };

  return (
    <div className="composer-grid">
      {/* Left: Thread Editor */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {editingThread && (
          <div
            className="panel"
            style={{
              padding: '12px 16px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              background: 'var(--bg-subtle)',
            }}
          >
            <span style={{ fontSize: '0.84rem' }}>
              Sedang mengedit: <strong>{editingThread.title}</strong>
            </span>
            <button type="button" className="btn btn-sm" onClick={onClearEditing}>
              Buat Utas Baru
            </button>
          </div>
        )}

        {/* Top Bar: Title + Cross-Post + AI Toggle */}
        <div className="panel">
          <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end', flexWrap: 'wrap' }}>
              <div className="field" style={{ flex: 1, minWidth: 220 }}>
                <label htmlFor="thread-title">Judul Internal / Kampanye (opsional)</label>
                <input
                  id="thread-title"
                  className="input"
                  placeholder="Contoh: Edukasi Algoritma Threads Minggu #4"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>
              <button
                type="button"
                className={`btn ${aiOpen ? 'btn-warm' : ''}`}
                onClick={() => setAiOpen((v) => !v)}
              >
                <Sparkles size={15} /> AI Assistant
              </button>
            </div>

            {/* Cross-Posting Selector */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                Cross-Posting:
              </span>
              {PLATFORMS.map((p) => {
                const active = platforms.includes(p.id);
                const firstLen = chunks[0]?.text.length || 0;
                const warnLimit = active && firstLen > p.limit;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => togglePlatform(p.id)}
                    className={`chip ${active ? 'active' : ''}`}
                    style={{ cursor: p.id === 'threads' ? 'default' : 'pointer' }}
                  >
                    {p.label}
                    {warnLimit && <span style={{ color: '#fbbf24' }}> (&gt;{p.limit})</span>}
                  </button>
                );
              })}
            </div>

            {/* Inline AI Assistant Drawer */}
            {aiOpen && (
              <div
                style={{
                  padding: 14,
                  borderRadius: 10,
                  border: '1px solid var(--border)',
                  background: 'var(--bg-subtle)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                  <strong style={{ fontSize: '0.84rem' }}>AI Writing Assistant</strong>
                  <select
                    className="select"
                    style={{ width: 'auto', padding: '4px 10px', fontSize: '0.78rem' }}
                    value={aiTone}
                    onChange={(e) => setAiTone(e.target.value as 'casual' | 'professional' | 'storytelling')}
                    aria-label="Pilih gaya bahasa AI"
                  >
                    <option value="casual">Gaya Kasual & Percakapan</option>
                    <option value="professional">Gaya Profesional</option>
                    <option value="storytelling">Gaya Storytelling</option>
                  </select>
                </div>

                <textarea
                  className="textarea"
                  style={{ minHeight: 74 }}
                  placeholder="Tempel artikel panjang, catatan mentah, atau biarkan kosong untuk memproses teks di Post #1..."
                  value={aiInput}
                  onChange={(e) => setAiInput(e.target.value)}
                />

                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    disabled={aiLoading}
                    onClick={() => runAiAssist('summarize_to_thread')}
                  >
                    Ubah Artikel jadi Utas
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    disabled={aiLoading}
                    onClick={() => runAiAssist('improve_grammar')}
                  >
                    Perbaiki Tata Bahasa
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    disabled={aiLoading}
                    onClick={() => runAiAssist('generate_hooks')}
                  >
                    Buat 3 Variasi Hook
                  </button>
                </div>

                {aiHooks.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                      Klik hook untuk pakai di Post #1:
                    </span>
                    {aiHooks.map((hook, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => updateChunk(chunks[0].id, { text: hook })}
                        style={{
                          textAlign: 'left',
                          padding: '8px 10px',
                          borderRadius: 8,
                          border: '1px solid var(--border)',
                          background: 'var(--bg-surface)',
                          fontSize: '0.82rem',
                          cursor: 'pointer',
                        }}
                      >
                        {hook}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Chained Thread Chunks */}
        <div>
          {chunks.map((chunk, idx) => {
            const len = chunk.text.length;
            const meterClass = len > 500 ? 'over' : len > 440 ? 'warn' : '';
            return (
              <div key={chunk.id}>
                <div className="thread-chunk-card">
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                    <span className="chip mono">
                      Post #{idx + 1} / {chunks.length}
                    </span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span className={`char-meter ${meterClass}`}>{len} / 500</span>
                      {chunks.length > 1 && (
                        <>
                          <button
                            type="button"
                            className="btn btn-sm btn-icon"
                            disabled={idx === 0}
                            onClick={() => moveChunk(idx, -1)}
                            aria-label="Naikkan urutan post"
                          >
                            <ArrowUp size={13} />
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-icon"
                            disabled={idx === chunks.length - 1}
                            onClick={() => moveChunk(idx, 1)}
                            aria-label="Turunkan urutan post"
                          >
                            <ArrowDown size={13} />
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-icon btn-danger"
                            onClick={() => setChunks((prev) => prev.filter((c) => c.id !== chunk.id))}
                            aria-label="Hapus post dari utas"
                          >
                            <Trash2 size={13} />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  <textarea
                    className="textarea"
                    placeholder={
                      idx === 0
                        ? 'Tulis hook pembuka yang memancing diskusi di Threads...'
                        : `Lanjutkan utas bagian #${idx + 1}...`
                    }
                    value={chunk.text}
                    onChange={(e) => updateChunk(chunk.id, { text: e.target.value })}
                  />

                  {/* Topic Tag (max 1 per Threads post) & Media Controls */}
                  <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: '1 1 180px' }}>
                      <Hash size={14} style={{ color: 'var(--text-muted)' }} />
                      <input
                        className="input"
                        style={{ padding: '6px 10px', fontSize: '0.8rem' }}
                        placeholder="Topik / Tag (maks 1 per post)"
                        value={chunk.topicTag}
                        onChange={(e) =>
                          updateChunk(chunk.id, {
                            topicTag: e.target.value.replace(/[#,\s]+/g, '').slice(0, 40),
                          })
                        }
                      />
                    </div>

                    <label className="btn btn-sm" style={{ cursor: 'pointer' }}>
                      <ImageIcon size={14} /> Foto / Carousel
                      <input
                        type="file"
                        accept="image/*,video/*"
                        multiple
                        style={{ display: 'none' }}
                        onChange={(e) => addMediaFile(chunk.id, e.target.files)}
                      />
                    </label>

                    <div style={{ display: 'flex', gap: 4, flex: '1 1 200px' }}>
                      <input
                        className="input"
                        style={{ padding: '6px 10px', fontSize: '0.78rem' }}
                        placeholder="Atau tempel URL gambar/video..."
                        value={mediaUrlDraft[chunk.id] || ''}
                        onChange={(e) =>
                          setMediaUrlDraft((prev) => ({ ...prev, [chunk.id]: e.target.value }))
                        }
                      />
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => addMediaByUrl(chunk.id, 'IMAGE')}
                        title="Tambah URL gambar"
                      >
                        <ImageIcon size={13} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => addMediaByUrl(chunk.id, 'VIDEO')}
                        title="Tambah URL video"
                      >
                        <Video size={13} />
                      </button>
                    </div>
                  </div>

                  {/* Attached Media + Alt Text */}
                  {chunk.media.length > 0 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
                      <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                        Lampiran ({chunk.media.length > 1 ? `Carousel ${chunk.media.length} item` : chunk.media[0].type})
                      </span>
                      {chunk.media.map((m) => (
                        <div
                          key={m.id}
                          style={{
                            display: 'grid',
                            gridTemplateColumns: '64px minmax(0, 1fr) auto',
                            gap: 10,
                            alignItems: 'center',
                            padding: 8,
                            borderRadius: 8,
                            border: '1px solid var(--border)',
                            background: 'var(--bg-subtle)',
                          }}
                        >
                          {m.type === 'IMAGE' ? (
                            <img
                              src={m.url}
                              alt={m.altText || 'Lampiran'}
                              style={{ width: 64, height: 48, objectFit: 'cover', borderRadius: 6 }}
                            />
                          ) : (
                            <div
                              style={{
                                width: 64,
                                height: 48,
                                borderRadius: 6,
                                background: 'var(--bg-elevated)',
                                display: 'grid',
                                placeItems: 'center',
                              }}
                            >
                              <Video size={18} />
                            </div>
                          )}
                          <input
                            className="input"
                            style={{ padding: '6px 10px', fontSize: '0.78rem' }}
                            placeholder="Alt Text (deskripsi aksesibilitas & pencarian)..."
                            value={m.altText}
                            onChange={(e) =>
                              updateChunk(chunk.id, {
                                media: chunk.media.map((item) =>
                                  item.id === m.id ? { ...item, altText: e.target.value } : item
                                ),
                              })
                            }
                          />
                          <button
                            type="button"
                            className="btn btn-sm btn-icon btn-danger"
                            aria-label="Hapus media"
                            onClick={() =>
                              updateChunk(chunk.id, {
                                media: chunk.media.filter((item) => item.id !== m.id),
                              })
                            }
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                {idx < chunks.length - 1 && <div className="thread-connector" />}
              </div>
            );
          })}

          <button
            type="button"
            className="btn"
            style={{ width: '100%' }}
            onClick={() => setChunks((prev) => [...prev, emptyChunk()])}
          >
            <Plus size={15} /> Tambah Post ke Utas (#{chunks.length + 1})
          </button>
        </div>

        {/* Auto-Plug & Evergreen Options */}
        <div className="panel">
          <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: '0.88rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={autoPlug.enabled}
                  onChange={(e) => setAutoPlug({ ...autoPlug, enabled: e.target.checked })}
                />
                <Zap size={15} /> Auto-Plug / First Comment
              </label>
              {autoPlug.enabled && (
                <select
                  className="select"
                  style={{ width: 'auto', padding: '4px 10px', fontSize: '0.78rem' }}
                  value={autoPlug.trigger}
                  onChange={(e) =>
                    setAutoPlug({
                      ...autoPlug,
                      trigger: e.target.value as 'immediate' | 'likes_threshold',
                    })
                  }
                >
                  <option value="immediate">Langsung setelah terbit</option>
                  <option value="likes_threshold">Saat mencapai target likes</option>
                </select>
              )}
            </div>

            {autoPlug.enabled && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {autoPlug.trigger === 'likes_threshold' && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.82rem' }}>
                    <span>Kirim otomatis ketika mencapai</span>
                    <input
                      type="number"
                      min={5}
                      max={10000}
                      className="input mono"
                      style={{ width: 90, padding: '4px 8px' }}
                      value={autoPlug.likesThreshold}
                      onChange={(e) =>
                        setAutoPlug({ ...autoPlug, likesThreshold: Number(e.target.value) || 50 })
                      }
                    />
                    <span>likes</span>
                  </div>
                )}
                <textarea
                  className="textarea"
                  style={{ minHeight: 68 }}
                  placeholder="Tulis balasan pertama (tautan newsletter, ajakan follow, atau promo)..."
                  value={autoPlug.text}
                  onChange={(e) => setAutoPlug({ ...autoPlug, text: e.target.value })}
                />
              </div>
            )}

            <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: '0.88rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={evergreen.enabled}
                  onChange={(e) => setEvergreen({ ...evergreen, enabled: e.target.checked })}
                />
                <RefreshCw size={15} /> Evergreen / Content Recycling
              </label>
              {evergreen.enabled && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.8rem' }}>
                  <span>Ulang tiap</span>
                  <select
                    className="select"
                    style={{ width: 'auto', padding: '4px 8px', fontSize: '0.8rem' }}
                    value={evergreen.intervalDays}
                    onChange={(e) =>
                      setEvergreen({ ...evergreen, intervalDays: Number(e.target.value) })
                    }
                  >
                    <option value={14}>14 hari</option>
                    <option value={21}>21 hari</option>
                    <option value={30}>30 hari</option>
                    <option value={60}>60 hari</option>
                  </select>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Scheduling & Publish Actions */}
        <div className="panel">
          <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`btn btn-sm ${scheduleMode === 'queue' ? 'btn-primary' : ''}`}
                onClick={() => setScheduleMode('queue')}
              >
                <Clock size={14} /> Slot Antrean Otomatis
              </button>
              <button
                type="button"
                className={`btn btn-sm ${scheduleMode === 'custom' ? 'btn-primary' : ''}`}
                onClick={() => setScheduleMode('custom')}
              >
                Pilih Tanggal & Jam Spesifik
              </button>
              {scheduleMode === 'custom' && (
                <input
                  type="datetime-local"
                  className="input mono"
                  style={{ width: 'auto', padding: '6px 10px', fontSize: '0.82rem' }}
                  value={customDate}
                  onChange={(e) => setCustomDate(e.target.value)}
                />
              )}
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn"
                disabled={!hasContent || overLimit}
                onClick={() => handleSubmit('pending_approval')}
              >
                <CheckCircle2 size={15} /> Kirim untuk Approval
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={!hasContent || overLimit}
                onClick={() => handleSubmit('scheduled')}
              >
                <Clock size={15} />{' '}
                {scheduleMode === 'queue' ? 'Masukkan ke Antrean' : 'Jadwalkan Utas'}
              </button>
              <button
                type="button"
                className="btn btn-warm"
                disabled={!hasContent || overLimit}
                onClick={() => handleSubmit('scheduled', true)}
              >
                <Send size={15} /> Publish Sekarang
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Right: Live Threads Preview */}
      <aside className="preview-shell" aria-label="Pratinjau tampilan Threads">
        <div className="panel-header">
          <h2>Pratinjau Threads</h2>
          <span className="chip mono">{chunks.length} post</span>
        </div>

        <div>
          {chunks.map((chunk, idx) => (
            <div key={chunk.id} className="preview-post">
              <div className="preview-avatar-col">
                <div className="avatar-circle">{username.slice(0, 2).toUpperCase()}</div>
                {(idx < chunks.length - 1 || (autoPlug.enabled && autoPlug.text.trim())) && (
                  <div className="preview-line" />
                )}
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <strong style={{ fontSize: '0.86rem' }}>{username}</strong>
                  {chunk.topicTag && (
                    <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                      &gt; {chunk.topicTag}
                    </span>
                  )}
                  <span style={{ marginLeft: 'auto', fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                    Baru saja
                  </span>
                </div>

                <div className="preview-text">
                  {chunk.text || (
                    <span style={{ color: 'var(--text-muted)' }}>
                      Tulis isi utas di sebelah kiri untuk melihat pratinjau langsung...
                    </span>
                  )}
                </div>

                {chunk.media.length > 0 && (
                  <div className="preview-carousel">
                    {chunk.media.map((m) =>
                      m.type === 'IMAGE' ? (
                        <img
                          key={m.id}
                          src={m.url}
                          alt={m.altText || 'Pratinjau'}
                          className="preview-media-item"
                        />
                      ) : (
                        <div
                          key={m.id}
                          className="preview-media-item"
                          style={{ display: 'grid', placeItems: 'center', color: 'var(--text-muted)' }}
                        >
                          <Video size={26} />
                        </div>
                      )
                    )}
                  </div>
                )}

                <div style={{ display: 'flex', gap: 16, marginTop: 8, color: 'var(--text-muted)' }}>
                  <Heart size={15} />
                  <MessageCircle size={15} />
                  <Repeat2 size={15} />
                  <Send size={15} />
                </div>
              </div>
            </div>
          ))}

          {autoPlug.enabled && autoPlug.text.trim() && (
            <div className="preview-post" style={{ background: 'var(--bg-subtle)' }}>
              <div className="preview-avatar-col">
                <div className="avatar-circle">{username.slice(0, 2).toUpperCase()}</div>
              </div>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <strong style={{ fontSize: '0.84rem' }}>{username}</strong>
                  <span className="chip success" style={{ padding: '1px 6px', fontSize: '0.68rem' }}>
                    Auto-Plug
                  </span>
                </div>
                <div className="preview-text">{autoPlug.text}</div>
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
