import { useMemo, useState } from 'react';
import { Clock, Download, Printer } from 'lucide-react';
import { BEST_TIME_MATRIX, generateMetricSeries, HEATMAP_DAYS, HEATMAP_HOURS } from '../data/seed';
import type { ScheduledThread } from '../types';

interface AnalyticsViewProps {
  threads: ScheduledThread[];
  onApplyBestSlots: (times: string[]) => void;
}

export function AnalyticsView({ threads, onApplyBestSlots }: AnalyticsViewProps) {
  const [range, setRange] = useState<7 | 30 | 90>(30);
  const series = useMemo(() => generateMetricSeries(range), [range]);

  const totals = useMemo(() => {
    const views = series.reduce((s, d) => s + d.views, 0);
    const likes = series.reduce((s, d) => s + d.likes, 0);
    const replies = series.reduce((s, d) => s + d.replies, 0);
    const reposts = series.reduce((s, d) => s + d.reposts, 0);
    const quotes = series.reduce((s, d) => s + d.quotes, 0);
    const followerGain = series.length > 1 ? series[series.length - 1].followers - series[0].followers : 0;
    const currentFollowers = series[series.length - 1]?.followers || 0;
    return { views, likes, replies, reposts, quotes, followerGain, currentFollowers };
  }, [series]);

  const maxViews = Math.max(...series.map((d) => d.views), 1);
  const svgW = 720;
  const svgH = 210;
  const padX = 28;
  const padY = 20;
  const points = series
    .map((d, i) => {
      const x = padX + (i / Math.max(series.length - 1, 1)) * (svgW - padX * 2);
      const y = svgH - padY - (d.views / maxViews) * (svgH - padY * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  const areaPoints = `${padX},${svgH - padY} ${points} ${svgW - padX},${svgH - padY}`;

  const exportCsvReport = () => {
    const header = 'date,views,likes,replies,reposts,quotes,followers\n';
    const rows = series
      .map((d) => `${d.date},${d.views},${d.likes},${d.replies},${d.reposts},${d.quotes},${d.followers}`)
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `spoolly-analytics-${range}d.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const publishedThreads = threads.filter((t) => t.status === 'published');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Top Action Bar */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
        <div style={{ display: 'flex', gap: 6 }}>
          {([7, 30, 90] as const).map((r) => (
            <button
              key={r}
              type="button"
              className={`btn btn-sm ${range === r ? 'btn-primary' : ''}`}
              onClick={() => setRange(r)}
            >
              {r} Hari Terakhir
            </button>
          ))}
        </div>

        <div className="no-print" style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="btn btn-sm" onClick={exportCsvReport}>
            <Download size={14} /> Ekspor Spreadsheet (CSV)
          </button>
          <button type="button" className="btn btn-sm btn-primary" onClick={() => window.print()}>
            <Printer size={14} /> Cetak / Simpan PDF
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Total Views</div>
          <div className="kpi-value">{totals.views.toLocaleString('id-ID')}</div>
          <div className="kpi-delta">+18,4% vs periode lalu</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Likes</div>
          <div className="kpi-value">{totals.likes.toLocaleString('id-ID')}</div>
          <div className="kpi-delta">ER {((totals.likes / Math.max(totals.views, 1)) * 100).toFixed(2)}%</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Replies</div>
          <div className="kpi-value">{totals.replies.toLocaleString('id-ID')}</div>
          <div className="kpi-delta">Sinyal percakapan kuat</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Reposts & Quotes</div>
          <div className="kpi-value">{(totals.reposts + totals.quotes).toLocaleString('id-ID')}</div>
          <div className="kpi-delta">{totals.quotes} quote threads</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Pengikut</div>
          <div className="kpi-value">{totals.currentFollowers.toLocaleString('id-ID')}</div>
          <div className="kpi-delta">+{totals.followerGain.toLocaleString('id-ID')} pengikut baru</div>
        </div>
      </div>

      {/* Trend Chart */}
      <section className="panel">
        <div className="panel-header">
          <h2>Tren Views Harian ({range} Hari)</h2>
          <span className="chip mono">Puncak: {maxViews.toLocaleString('id-ID')} views/hari</span>
        </div>
        <div className="panel-body">
          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            style={{ width: '100%', height: 'auto', display: 'block' }}
            role="img"
            aria-label="Grafik tren views harian Threads"
          >
            <defs>
              <linearGradient id="viewsFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--brand-warm)" stopOpacity="0.28" />
                <stop offset="100%" stopColor="var(--brand-warm)" stopOpacity="0.01" />
              </linearGradient>
            </defs>
            <polygon points={areaPoints} fill="url(#viewsFill)" />
            <polyline
              points={points}
              fill="none"
              stroke="var(--brand-warm)"
              strokeWidth="2.5"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            {[0, Math.floor(series.length / 2), series.length - 1].map((idx) => {
              const d = series[idx];
              if (!d) return null;
              const x = padX + (idx / Math.max(series.length - 1, 1)) * (svgW - padX * 2);
              return (
                <text
                  key={idx}
                  x={x}
                  y={svgH - 4}
                  textAnchor="middle"
                  fontSize="11"
                  fill="var(--text-muted)"
                >
                  {d.label}
                </text>
              );
            })}
          </svg>
        </div>
      </section>

      {/* Best Time to Post Heatmap */}
      <section className="panel">
        <div className="panel-header" style={{ flexWrap: 'wrap' }}>
          <div>
            <h2>Best Time to Post (Heatmap Interaksi Audiens WIB)</h2>
            <p style={{ margin: '3px 0 0', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              Rekomendasi puncak interaksi: <strong>08:00</strong>, <strong>12:00</strong>, dan{' '}
              <strong>19:00 WIB</strong> (Selasa – Kamis tertinggi)
            </p>
          </div>
          <button
            type="button"
            className="btn btn-sm btn-primary no-print"
            onClick={() => onApplyBestSlots(['08:00', '12:00', '19:00'])}
          >
            <Clock size={14} /> Terapkan ke Slot Antrean
          </button>
        </div>
        <div className="panel-body" style={{ overflowX: 'auto' }}>
          <table className="heatmap-table">
            <thead>
              <tr>
                <th style={{ width: 46 }} />
                {HEATMAP_HOURS.map((h) => (
                  <th key={h} className="mono" style={{ fontSize: '0.72rem', color: 'var(--text-muted)', paddingBottom: 6 }}>
                    {String(h).padStart(2, '0')}:00
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {HEATMAP_DAYS.map((day, dIdx) => (
                <tr key={day}>
                  <td style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-secondary)' }}>{day}</td>
                  {BEST_TIME_MATRIX[dIdx].map((score, hIdx) => {
                    const alpha = Math.max(0.12, score / 100);
                    return (
                      <td
                        key={hIdx}
                        className="heatmap-cell"
                        title={`${day} ${String(HEATMAP_HOURS[hIdx]).padStart(2, '0')}:00 — Skor ${score}/100`}
                        style={{
                          background: `color-mix(in srgb, var(--brand-warm) ${Math.round(alpha * 85)}%, var(--bg-subtle))`,
                          color: score >= 75 ? '#fff' : 'var(--text-primary)',
                        }}
                      >
                        {score}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Top Published Threads Table */}
      <section className="panel">
        <div className="panel-header">
          <h2>Performa Utas Terbaru</h2>
        </div>
        <div className="panel-body" style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border)', textAlign: 'left', color: 'var(--text-muted)' }}>
                <th style={{ padding: '8px 6px' }}>Judul Utas</th>
                <th style={{ padding: '8px 6px' }}>Views</th>
                <th style={{ padding: '8px 6px' }}>Likes</th>
                <th style={{ padding: '8px 6px' }}>Replies</th>
                <th style={{ padding: '8px 6px' }}>Reposts</th>
                <th style={{ padding: '8px 6px' }}>Quotes</th>
              </tr>
            </thead>
            <tbody>
              {publishedThreads.map((t) => (
                <tr key={t.id} style={{ borderBottom: '1px solid var(--border)' }}>
                  <td style={{ padding: '10px 6px', fontWeight: 600 }}>{t.title}</td>
                  <td className="mono" style={{ padding: '10px 6px' }}>
                    {(t.metrics?.views || 0).toLocaleString('id-ID')}
                  </td>
                  <td className="mono" style={{ padding: '10px 6px' }}>{t.metrics?.likes || 0}</td>
                  <td className="mono" style={{ padding: '10px 6px' }}>{t.metrics?.replies || 0}</td>
                  <td className="mono" style={{ padding: '10px 6px' }}>{t.metrics?.reposts || 0}</td>
                  <td className="mono" style={{ padding: '10px 6px' }}>{t.metrics?.quotes || 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
