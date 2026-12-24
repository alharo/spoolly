import { useState } from 'react';
import { CheckCircle2, MessageSquareWarning } from 'lucide-react';
import type { ScheduledThread } from '../types';
import { formatScheduleTime } from '../utils/scheduler';

interface ApprovalsViewProps {
  threads: ScheduledThread[];
  onApprove: (id: string) => void;
  onRequestRevision: (id: string, note: string) => void;
  onEditThread: (thread: ScheduledThread) => void;
}

export function ApprovalsView({
  threads,
  onApprove,
  onRequestRevision,
  onEditThread,
}: ApprovalsViewProps) {
  const [notes, setNotes] = useState<Record<string, string>>({});

  const reviewItems = threads.filter(
    (t) => t.status === 'pending_approval' || t.status === 'revision_requested'
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="panel">
        <div className="panel-header">
          <h2>Alur Persetujuan Tim & Klien (Approval Workflow)</h2>
          <span className="chip warning">
            {threads.filter((t) => t.status === 'pending_approval').length} menunggu persetujuan
          </span>
        </div>

        <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {reviewItems.length === 0 ? (
            <div style={{ padding: '28px 16px', textAlign: 'center', color: 'var(--text-muted)' }}>
              Semua draf sudah disetujui! Tidak ada antrean review saat ini.
            </div>
          ) : (
            reviewItems.map((item) => (
              <article
                key={item.id}
                style={{
                  padding: 16,
                  borderRadius: 12,
                  border: '1px solid var(--border)',
                  background: 'var(--bg-page)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className={`chip ${item.status === 'pending_approval' ? 'warning' : 'danger'}`}>
                      {item.status === 'pending_approval' ? 'Menunggu Approve' : 'Perlu Revisi'}
                    </span>
                    <span className="chip mono">{formatScheduleTime(item.scheduledAt)}</span>
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      Oleh: {item.author}
                    </span>
                  </div>
                  <button type="button" className="btn btn-sm" onClick={() => onEditThread(item)}>
                    Buka di Composer
                  </button>
                </div>

                <div>
                  <strong style={{ fontSize: '0.95rem' }}>{item.title}</strong>
                  {item.chunks.map((c, idx) => (
                    <p
                      key={c.id}
                      style={{
                        margin: '8px 0 0',
                        padding: '10px 12px',
                        borderRadius: 8,
                        background: 'var(--bg-surface)',
                        border: '1px solid var(--border)',
                        fontSize: '0.85rem',
                        whiteSpace: 'pre-line',
                      }}
                    >
                      <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                        Post #{idx + 1}
                      </span>
                      <br />
                      {c.text}
                    </p>
                  ))}
                </div>

                {item.reviewerNote && (
                  <div
                    style={{
                      padding: '8px 12px',
                      borderRadius: 8,
                      background: 'color-mix(in srgb, var(--danger) 8%, var(--bg-surface))',
                      fontSize: '0.82rem',
                      color: 'var(--danger)',
                    }}
                  >
                    <strong>Catatan Reviewer:</strong> {item.reviewerNote}
                  </div>
                )}

                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                  <input
                    className="input"
                    style={{ flex: '1 1 240px', padding: '7px 10px', fontSize: '0.82rem' }}
                    placeholder="Tulis catatan revisi untuk penulis (jika perlu perbaikan)..."
                    value={notes[item.id] || ''}
                    onChange={(e) => setNotes((prev) => ({ ...prev, [item.id]: e.target.value }))}
                  />
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      onRequestRevision(
                        item.id,
                        notes[item.id]?.trim() || 'Mohon perbaiki hook pembuka agar lebih spesifik.'
                      );
                      setNotes((prev) => ({ ...prev, [item.id]: '' }));
                    }}
                  >
                    <MessageSquareWarning size={14} /> Minta Revisi
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={() => onApprove(item.id)}
                  >
                    <CheckCircle2 size={14} /> Approve & Masukkan Jadwal
                  </button>
                </div>
              </article>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
