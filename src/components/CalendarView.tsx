import { useState } from 'react';
import { ChevronLeft, ChevronRight, GripVertical } from 'lucide-react';
import type { ScheduledThread } from '../types';

interface CalendarViewProps {
  threads: ScheduledThread[];
  onRescheduleDate: (threadId: string, newDateYmd: string) => void;
  onEditThread: (thread: ScheduledThread) => void;
}

const WEEKDAYS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

function toYmd(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function CalendarView({ threads, onRescheduleDate, onEditThread }: CalendarViewProps) {
  const [mode, setMode] = useState<'week' | 'month'>('month');
  const [cursor, setCursor] = useState(() => new Date());
  const [dragOverYmd, setDragOverYmd] = useState<string | null>(null);

  const cells: Array<{ date: Date; ymd: string; inMonth: boolean }> = [];

  if (mode === 'month') {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const first = new Date(year, month, 1);
    const startOffset = first.getDay();
    const startDate = new Date(year, month, 1 - startOffset);
    for (let i = 0; i < 35; i++) {
      const d = new Date(startDate);
      d.setDate(startDate.getDate() + i);
      cells.push({ date: d, ymd: toYmd(d), inMonth: d.getMonth() === month });
    }
  } else {
    const start = new Date(cursor);
    start.setDate(cursor.getDate() - cursor.getDay());
    for (let i = 0; i < 7; i++) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      cells.push({ date: d, ymd: toYmd(d), inMonth: true });
    }
  }

  const navigate = (dir: -1 | 1) => {
    const next = new Date(cursor);
    if (mode === 'month') next.setMonth(cursor.getMonth() + dir);
    else next.setDate(cursor.getDate() + dir * 7);
    setCursor(next);
  };

  const eventsByYmd = new Map<string, ScheduledThread[]>();
  for (const t of threads) {
    const ymd = toYmd(new Date(t.scheduledAt));
    const list = eventsByYmd.get(ymd) || [];
    list.push(t);
    eventsByYmd.set(ymd, list);
  }

  const todayYmd = toYmd(new Date());

  return (
    <div className="panel">
      <div className="panel-header" style={{ flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button type="button" className="btn btn-icon" onClick={() => navigate(-1)} aria-label="Sebelumnya">
            <ChevronLeft size={16} />
          </button>
          <h2 style={{ minWidth: 165, textAlign: 'center' }}>
            {cursor.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}
          </h2>
          <button type="button" className="btn btn-icon" onClick={() => navigate(1)} aria-label="Berikutnya">
            <ChevronRight size={16} />
          </button>
          <button type="button" className="btn btn-sm" onClick={() => setCursor(new Date())}>
            Hari Ini
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
            Tarik & lepas (drag-and-drop) kartu ke tanggal lain untuk menjadwal ulang
          </span>
          <button
            type="button"
            className={`btn btn-sm ${mode === 'week' ? 'btn-primary' : ''}`}
            onClick={() => setMode('week')}
          >
            Mingguan
          </button>
          <button
            type="button"
            className={`btn btn-sm ${mode === 'month' ? 'btn-primary' : ''}`}
            onClick={() => setMode('month')}
          >
            Bulanan
          </button>
        </div>
      </div>

      <div className="calendar-grid">
        {WEEKDAYS.map((day) => (
          <div key={day} className="calendar-head-cell">
            {day}
          </div>
        ))}

        {cells.map((cell) => {
          const dayEvents = (eventsByYmd.get(cell.ymd) || []).sort(
            (a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime()
          );
          const isToday = cell.ymd === todayYmd;

          return (
            <div
              key={cell.ymd}
              className={`calendar-cell ${!cell.inMonth ? 'outside' : ''} ${
                dragOverYmd === cell.ymd ? 'drag-over' : ''
              }`}
              style={{ minHeight: mode === 'week' ? 280 : 124 }}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverYmd(cell.ymd);
              }}
              onDragLeave={() => setDragOverYmd(null)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOverYmd(null);
                const threadId = e.dataTransfer.getData('text/plain');
                if (threadId) onRescheduleDate(threadId, cell.ymd);
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span
                  className="mono"
                  style={{
                    fontSize: '0.76rem',
                    fontWeight: 700,
                    padding: '1px 6px',
                    borderRadius: 6,
                    background: isToday ? 'var(--brand-warm)' : 'transparent',
                    color: isToday ? '#fff' : 'var(--text-secondary)',
                  }}
                >
                  {cell.date.getDate()}
                </span>
                {dayEvents.length > 0 && (
                  <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                    {dayEvents.length} post
                  </span>
                )}
              </div>

              {dayEvents.map((ev) => {
                const timeStr = new Date(ev.scheduledAt).toLocaleTimeString('id-ID', {
                  hour: '2-digit',
                  minute: '2-digit',
                });
                return (
                  <div
                    key={ev.id}
                    draggable
                    onDragStart={(e) => e.dataTransfer.setData('text/plain', ev.id)}
                    onClick={() => onEditThread(ev)}
                    className="calendar-event"
                    title="Klik untuk edit atau tarik ke tanggal lain"
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 2 }}>
                      <GripVertical size={11} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                      <span className="mono" style={{ fontWeight: 700, fontSize: '0.7rem' }}>
                        {timeStr}
                      </span>
                      <span
                        style={{
                          marginLeft: 'auto',
                          width: 7,
                          height: 7,
                          borderRadius: '50%',
                          background:
                            ev.status === 'published'
                              ? 'var(--success)'
                              : ev.status === 'pending_approval'
                              ? 'var(--warning)'
                              : 'var(--accent)',
                        }}
                      />
                    </div>
                    <div
                      style={{
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                        fontWeight: 600,
                      }}
                    >
                      {ev.title}
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}
