import { useState } from 'react';
import { CheckCheck, Send } from 'lucide-react';
import type { InboxMessage, ThreadsApiConfig } from '../types';

interface InboxViewProps {
  messages: InboxMessage[];
  apiConfig: ThreadsApiConfig;
  onReplyMessage: (id: string, text: string, mode: 'live' | 'bridge' | 'sandbox') => void;
  onMarkResolved: (id: string) => void;
  onSelectMessage: (id: string) => void;
}

export function InboxView({
  messages,
  apiConfig,
  onReplyMessage,
  onMarkResolved,
  onSelectMessage,
}: InboxViewProps) {
  const [filter, setFilter] = useState<'all' | 'unread' | 'resolved'>('all');
  const [selectedId, setSelectedId] = useState<string>(messages[0]?.id || '');
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);

  const visible = messages.filter((m) => {
    if (filter === 'unread') return m.unread;
    if (filter === 'resolved') return m.resolved;
    return true;
  });

  const active = messages.find((m) => m.id === selectedId) || visible[0] || null;

  const handleSendReply = async () => {
    if (!active || !replyText.trim()) return;
    setSending(true);
    let mode: 'live' | 'bridge' | 'sandbox' = 'sandbox';
    try {
      if (apiConfig.connectionMode === 'bridge' && apiConfig.bridgeUrl.trim()) {
        const cleanUrl = apiConfig.bridgeUrl.trim().replace(/\/+$/, '');
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (apiConfig.bridgeSecret?.trim()) {
          headers.Authorization = `Bearer ${apiConfig.bridgeSecret.trim()}`;
        }
        const res = await fetch(`${cleanUrl}/reply`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            url: active.postUrl,
            handle: active.authorHandle.replace(/^@/, ''),
            code: active.replyToId,
            text: replyText.trim(),
          }),
        });
        if (res.ok) mode = 'bridge';
      } else {
        const res = await fetch('/api/threads/reply', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            accessToken: apiConfig.accessToken || undefined,
            userId: apiConfig.userId || undefined,
            replyToId: active.replyToId,
            text: replyText.trim(),
          }),
        });
        if (res.ok) {
          const data = await res.json();
          mode = data.mode === 'live' ? 'live' : 'sandbox';
        }
      }
    } catch {
      // local fallback
    } finally {
      onReplyMessage(active.id, replyText.trim(), mode);
      setReplyText('');
      setSending(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', gap: 6 }}>
        <button
          type="button"
          className={`btn btn-sm ${filter === 'all' ? 'btn-primary' : ''}`}
          onClick={() => setFilter('all')}
        >
          Semua ({messages.length})
        </button>
        <button
          type="button"
          className={`btn btn-sm ${filter === 'unread' ? 'btn-primary' : ''}`}
          onClick={() => setFilter('unread')}
        >
          Belum Dibaca ({messages.filter((m) => m.unread).length})
        </button>
        <button
          type="button"
          className={`btn btn-sm ${filter === 'resolved' ? 'btn-primary' : ''}`}
          onClick={() => setFilter('resolved')}
        >
          Selesai ({messages.filter((m) => m.resolved).length})
        </button>
      </div>

      <div className="inbox-grid">
        <div className="inbox-list">
          {visible.map((m) => (
            <button
              key={m.id}
              type="button"
              className={`inbox-item ${active?.id === m.id ? 'selected' : ''}`}
              onClick={() => {
                setSelectedId(m.id);
                onSelectMessage(m.id);
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <strong style={{ fontSize: '0.86rem' }}>
                  {m.unread ? '● ' : ''}
                  {m.authorName}
                </strong>
                <span className="chip" style={{ textTransform: 'capitalize', padding: '1px 7px', fontSize: '0.68rem' }}>
                  {m.platform}
                </span>
              </div>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{m.authorHandle}</span>
              <p
                style={{
                  margin: '4px 0 0',
                  fontSize: '0.82rem',
                  color: 'var(--text-secondary)',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {m.message}
              </p>
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', padding: 20, gap: 14 }}>
          {active ? (
            <>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingBottom: 12, borderBottom: '1px solid var(--border)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div className="avatar-circle">{active.avatarInitials}</div>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>{active.authorName}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      {active.authorHandle} • Membalas: “{active.postPreview}”
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className={`btn btn-sm ${active.resolved ? '' : 'btn-primary'}`}
                  onClick={() => onMarkResolved(active.id)}
                >
                  <CheckCheck size={14} /> {active.resolved ? 'Buka Kembali' : 'Tandai Selesai'}
                </button>
              </div>

              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div
                  style={{
                    alignSelf: 'flex-start',
                    maxWidth: '82%',
                    padding: '11px 14px',
                    borderRadius: 12,
                    background: 'var(--bg-subtle)',
                    border: '1px solid var(--border)',
                    fontSize: '0.88rem',
                  }}
                >
                  {active.message}
                </div>

                {active.replies.map((r) => (
                  <div
                    key={r.id}
                    style={{
                      alignSelf: 'flex-end',
                      maxWidth: '82%',
                      padding: '11px 14px',
                      borderRadius: 12,
                      background: 'var(--accent)',
                      color: 'var(--accent-fg)',
                      fontSize: '0.88rem',
                    }}
                  >
                    <div>{r.text}</div>
                    <div style={{ fontSize: '0.7rem', opacity: 0.75, marginTop: 4 }}>
                      {r.sender} • {r.mode === 'live' ? 'Live Threads API' : 'Sandbox'}
                    </div>
                  </div>
                ))}
              </div>

              <div style={{ display: 'flex', gap: 8, paddingTop: 12, borderTop: '1px solid var(--border)' }}>
                <input
                  className="input"
                  placeholder={`Balas komentar ${active.authorHandle}...`}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSendReply();
                    }
                  }}
                />
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={sending || !replyText.trim()}
                  onClick={handleSendReply}
                >
                  <Send size={14} /> {sending ? 'Mengirim...' : 'Balas'}
                </button>
              </div>
            </>
          ) : (
            <div style={{ color: 'var(--text-muted)', margin: 'auto' }}>Pilih percakapan di sebelah kiri.</div>
          )}
        </div>
      </div>
    </div>
  );
}
