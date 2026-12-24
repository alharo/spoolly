import { useState } from 'react';
import {
  Clock,
  FileSpreadsheet,
  Play,
  Plus,
  RefreshCw,
  Send,
  Trash2,
  Zap,
} from 'lucide-react';
import type { QueueSlot, ScheduledThread } from '../types';
import { formatScheduleTime } from '../utils/scheduler';

interface QueueViewProps {
  threads: ScheduledThread[];
  slots: QueueSlot[];
  onUpdateSlots: (slots: QueueSlot[]) => void;
  onPublishNow: (id: string) => void;
  onDeleteThread: (id: string) => void;
  onEditThread: (thread: ScheduledThread) => void;
  onOpenBulkCsv: () => void;
  publishingId: string | null;
}

const DAY_LABELS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

export function QueueView({
  threads,
  slots,
  onUpdateSlots,
  onPublishNow,
  onDeleteThread,
  onEditThread,
  onOpenBulkCsv,
  publishingId,
}: QueueViewProps) {
  const [newTime, setNewTime] = useState('15:30');
  const [filter, setFilter] = useState<'scheduled' | 'draft' | 'published'>('scheduled');

  const filtered = threads
    .filter((t) => {
      if (filter === 'scheduled') return t.status === 'scheduled';
      if (filter === 'draft')
        return t.status === 'draft' || t.status === 'pending_approval' || t.status === 'revision_requested';
      return t.status === 'published';
    })
    .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime());

  const handleAddSlot = () => {
    if (!newTime) return;
    if (slots.some((s) => s.time === newTime)) return;
    const updated: QueueSlot[] = [
      ...slots,
      { id: `slot-${Date.now()}`, time: newTime, days: [1, 2, 3, 4, 5, 6, 0], enabled: true },
    ].sort((a, b) => a.time.localeCompare(b.time));
    onUpdateSlots(updated);
  };

  const toggleSlotDay = (slotId: string, day: number) => {
    onUpdateSlots(
      slots.map((s) => {
        if (s.id !== slotId) return s;
        const exists = s.days.includes(day);
        return {
          ...s,
          days: exists ? s.days.filter((d) => d !== day) : [...s.days, day].sort(),
        };
      })
    );
  };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.45fr) minmax(300px, 0.75fr)', gap: 20 }}>
      {/* Left: Queue List */}
      <div className="panel">
        <div className="panel-header">
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`btn btn-sm ${filter === 'scheduled' ? 'btn-primary' : ''}`}
              onClick={() => setFilter('scheduled')}
            >
              Terjadwal ({threads.filter((t) => t.status === 'scheduled').length})
            </button>
            <button
              type="button"
              className={`btn btn-sm ${filter === 'draft' ? 'btn-primary' : ''}`}
              onClick={() => setFilter('draft')}
            >
              Draf & Review (
              {
                threads.filter(
                  (t) =>
                    t.status === 'draft' ||
                    t.status === 'pending_approval' ||
                    t.status === 'revision_requested'
                ).length
              }
              )
            </button>
            <button
              type="button"
              className={`btn btn-sm ${filter === 'published' ? 'btn-primary' : ''}`}
              onClick={() => setFilter('published')}
            >
              Terbit ({threads.filter((t) => t.status === 'published').length})
            </button>
          </div>
          <button type="button" className="btn btn-sm" onClick={onOpenBulkCsv}>
            <FileSpreadsheet size={15} /> Bulk CSV
          </button>
        </div>

        <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {filtered.length === 0 ? (
            <div style={{ padding: '32px 16px', textAlign: 'center', color: 'var(--text-muted)' }}>
              Belum ada utas di kategori ini. Buat utas baru di Composer atau impor massal via CSV.
            </div>
          ) : (
            filtered.map((item) => (
              <article
                key={item.id}
                style={{
                  padding: 16,
                  borderRadius: 12,
                  border: '1px solid var(--border)',
                  background: 'var(--bg-page)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span className="chip mono">
                      <Clock size={12} /> {formatScheduleTime(item.scheduledAt)}
                    </span>
                    <span className="chip">{item.chunks.length} post utas</span>
                    {item.autoPlug.enabled && (
                      <span className="chip success">
                        <Zap size={12} /> Auto-Plug
                      </span>
                    )}
                    {item.evergreen.enabled && (
                      <span className="chip">
                        <RefreshCw size={12} /> Evergreen {item.evergreen.intervalDays}h
                      </span>
                    )}
                    {item.status === 'published' && item.publishMode && (
                      <span
                        className={`chip ${
                          item.publishMode === 'live' || item.publishMode === 'bridge'
                            ? 'success'
                            : 'warning'
                        }`}
                      >
                        {item.publishMode === 'live'
                          ? 'Live API'
                          : item.publishMode === 'bridge'
                          ? 'GitHub Bridge'
                          : 'Sandbox'}
                      </span>
                    )}
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    {item.platforms.map((p) => (
                      <span key={p} className="chip" style={{ textTransform: 'capitalize' }}>
                        {p}
                      </span>
                    ))}
                  </div>
                </div>

                <div>
                  <strong style={{ fontSize: '0.94rem' }}>{item.title}</strong>
                  <p
                    style={{
                      margin: '6px 0 0',
                      fontSize: '0.86rem',
                      color: 'var(--text-secondary)',
                      whiteSpace: 'pre-line',
                      display: '-webkit-box',
                      WebkitLineClamp: 3,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                    }}
                  >
                    {item.chunks[0]?.text}
                  </p>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingTop: 6, borderTop: '1px solid var(--border)' }}>
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    Penulis: {item.author}
                    {item.chunks[0]?.topicTag ? ` • Topik: #${item.chunks[0].topicTag}` : ''}
                  </span>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button type="button" className="btn btn-sm" onClick={() => onEditThread(item)}>
                      Edit
                    </button>
                    {item.status !== 'published' && (
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        disabled={publishingId === item.id}
                        onClick={() => onPublishNow(item.id)}
                      >
                        {publishingId === item.id ? (
                          'Mengirim...'
                        ) : (
                          <>
                            <Send size={13} /> Auto-Publish Sekarang
                          </>
                        )}
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      aria-label="Hapus utas"
                      onClick={() => onDeleteThread(item.id)}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              </article>
            ))
          )}
        </div>
      </div>

      {/* Right: Recurring Queue Slots */}
      <div className="panel" style={{ alignSelf: 'start' }}>
        <div className="panel-header">
          <h2>Slot Antrean Harian</h2>
          <span className="chip success">
            <Play size={11} /> Aktif
          </span>
        </div>
        <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
            Setiap draf yang Anda klik <strong>Masukkan Antrean</strong> akan otomatis mengisi slot kosong berikutnya di bawah ini (WIB).
          </p>

          <div style={{ display: 'flex', gap: 8 }}>
            <input
              type="time"
              className="input mono"
              value={newTime}
              onChange={(e) => setNewTime(e.target.value)}
              aria-label="Tambah jam slot baru"
            />
            <button type="button" className="btn btn-primary" onClick={handleAddSlot}>
              <Plus size={15} /> Tambah
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {slots.map((slot) => (
              <div
                key={slot.id}
                style={{
                  padding: 12,
                  borderRadius: 10,
                  border: '1px solid var(--border)',
                  background: 'var(--bg-page)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={slot.enabled}
                      onChange={() =>
                        onUpdateSlots(
                          slots.map((s) => (s.id === slot.id ? { ...s, enabled: !s.enabled } : s))
                        )
                      }
                    />
                    <span className="mono" style={{ fontSize: '0.96rem' }}>
                      {slot.time} WIB
                    </span>
                  </label>
                  <button
                    type="button"
                    className="btn btn-sm btn-danger"
                    aria-label={`Hapus slot ${slot.time}`}
                    onClick={() => onUpdateSlots(slots.filter((s) => s.id !== slot.id))}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>

                <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                  {DAY_LABELS.map((label, dayIdx) => {
                    const active = slot.days.includes(dayIdx);
                    return (
                      <button
                        key={label}
                        type="button"
                        onClick={() => toggleSlotDay(slot.id, dayIdx)}
                        className={`chip ${active ? 'active' : ''}`}
                        style={{ cursor: 'pointer', padding: '2px 7px', fontSize: '0.7rem' }}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
