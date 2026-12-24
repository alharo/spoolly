import { useEffect, useState } from 'react';
import {
  BarChart3,
  Calendar,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  Inbox,
  Menu,
  Moon,
  PenSquare,
  RefreshCw,
  Settings,
  Sun,
} from 'lucide-react';
import { INITIAL_INBOX, INITIAL_SLOTS, INITIAL_THREADS } from './data/seed';
import type {
  InboxMessage,
  NavTab,
  PlatformId,
  QueueSlot,
  ScheduledThread,
  ThreadsApiConfig,
} from './types';
import { findNextOpenSlot, publishThreadToApi, type CsvImportRow } from './utils/scheduler';
import { ThreadComposerView } from './components/ThreadComposerView';
import { QueueView } from './components/QueueView';
import { CalendarView } from './components/CalendarView';
import { AutomationView } from './components/AutomationView';
import { AnalyticsView } from './components/AnalyticsView';
import { InboxView } from './components/InboxView';
import { ApprovalsView } from './components/ApprovalsView';
import { SettingsView } from './components/SettingsView';
import { BulkCsvDialog } from './components/BulkCsvDialog';

const STORAGE_KEYS = {
  threads: 'spoolly_threads_v1',
  slots: 'spoolly_slots_v1',
  inbox: 'spoolly_inbox_v1',
  api: 'spoolly_api_v1',
  theme: 'spoolly_theme_v1',
};

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

const DEFAULT_API: ThreadsApiConfig = {
  connectionMode: 'bridge',
  bridgeUrl: 'http://localhost:8787',
  bridgeSecret: '',
  bridgeConnected: false,
  appId: '',
  userId: '',
  username: 'alharo.studio',
  displayName: 'Alharo Studio',
  accessToken: '',
};

const TAB_TITLES: Record<NavTab, string> = {
  composer: 'Thread Composer',
  queue: 'Antrean & Slot Jadwal',
  calendar: 'Kalender Visual',
  automation: 'Otomatisasi & Recycling',
  analytics: 'Analitik & Laporan',
  inbox: 'Unified Inbox',
  approvals: 'Approval Workflow',
  settings: 'Threads API & Integrasi',
};

export function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('composer');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [editingThread, setEditingThread] = useState<ScheduledThread | null>(null);
  const [publishingId, setPublishingId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [threads, setThreads] = useState<ScheduledThread[]>(() =>
    loadJson(STORAGE_KEYS.threads, INITIAL_THREADS)
  );
  const [slots, setSlots] = useState<QueueSlot[]>(() =>
    loadJson(STORAGE_KEYS.slots, INITIAL_SLOTS)
  );
  const [inbox, setInbox] = useState<InboxMessage[]>(() =>
    loadJson(STORAGE_KEYS.inbox, INITIAL_INBOX)
  );
  const [apiConfig, setApiConfig] = useState<ThreadsApiConfig>(() => ({
    ...DEFAULT_API,
    ...loadJson<Partial<ThreadsApiConfig>>(STORAGE_KEYS.api, {}),
  }));
  const [theme, setTheme] = useState<'system' | 'light' | 'dark'>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.theme);
    return saved === 'light' || saved === 'dark' ? saved : 'system';
  });

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3600);
  };

  // Sync theme to document root
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'system') root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', theme);
    localStorage.setItem(STORAGE_KEYS.theme, theme);
  }, [theme]);

  // Persist states
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.threads, JSON.stringify(threads));
  }, [threads]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.slots, JSON.stringify(slots));
  }, [slots]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.inbox, JSON.stringify(inbox));
  }, [inbox]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.api, JSON.stringify(apiConfig));
  }, [apiConfig]);

  // Handle Official Threads OAuth callback fragment or error param
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get('tab');
    const errParam = params.get('threads_error');
    if (tabParam === 'settings') setActiveTab('settings');
    if (errParam) {
      notify(`Threads OAuth: ${errParam}`);
      window.history.replaceState({}, '', window.location.pathname);
    }

    if (window.location.hash.includes('threads_connected=1')) {
      const frag = new URLSearchParams(window.location.hash.slice(1));
      const token = frag.get('access_token') || '';
      const userId = frag.get('user_id') || '';
      const username = frag.get('username') || '';
      const name = frag.get('name') || '';
      const expiresIn = Number(frag.get('expires_in') || '5184000');
      if (token) {
        setApiConfig((prev) => ({
          ...prev,
          accessToken: token,
          userId: userId || prev.userId,
          username: username || prev.username,
          displayName: name || prev.displayName,
          connectedAt: new Date().toISOString(),
          expiresIn,
        }));
        setActiveTab('settings');
        notify(`Berhasil terhubung ke akun Threads @${username || userId}!`);
        window.history.replaceState({}, '', window.location.pathname);
      }
    }
  }, []);

  // Auto-Publish checker (runs every 30s for due scheduled threads)
  useEffect(() => {
    const timer = setInterval(() => {
      const nowMs = Date.now();
      const due = threads.find(
        (t) => t.status === 'scheduled' && new Date(t.scheduledAt).getTime() <= nowMs
      );
      if (due && !publishingId) {
        handlePublishNow(due.id);
      }
    }, 30_000);
    return () => clearInterval(timer);
  }, [threads, publishingId, apiConfig]);

  const handlePublishNow = async (id: string) => {
    const target = threads.find((t) => t.id === id);
    if (!target) return;
    setPublishingId(id);
    const result = await publishThreadToApi(target, apiConfig);
    setThreads((prev) =>
      prev.map((t) =>
        t.id === id
          ? {
              ...t,
              status: 'published',
              publishedAt: new Date().toISOString(),
              publishMode: result.mode,
              remotePostId: result.rootPostId,
              metrics: t.metrics || {
                views: 120,
                likes: 8,
                replies: 2,
                reposts: 1,
                quotes: 0,
              },
            }
          : t
      )
    );
    setPublishingId(null);
    notify(result.message);
  };

  const handleSaveThread = (
    payload: Omit<ScheduledThread, 'id' | 'scheduledAt'> & {
      id?: string;
      scheduledAt?: string;
      useNextQueueSlot?: boolean;
      publishImmediately?: boolean;
    }
  ) => {
    const scheduledAt =
      payload.useNextQueueSlot || !payload.scheduledAt
        ? findNextOpenSlot(slots, threads)
        : payload.scheduledAt;

    const threadId = payload.id || `th-${Date.now()}`;
    const nextItem: ScheduledThread = {
      id: threadId,
      title: payload.title,
      chunks: payload.chunks,
      platforms: payload.platforms,
      status: payload.status,
      scheduledAt,
      author: payload.author,
      autoPlug: payload.autoPlug,
      evergreen: payload.evergreen,
    };

    setThreads((prev) => {
      const exists = prev.some((t) => t.id === threadId);
      return exists ? prev.map((t) => (t.id === threadId ? nextItem : t)) : [nextItem, ...prev];
    });
    setEditingThread(null);

    if (payload.publishImmediately) {
      setTimeout(() => handlePublishNow(threadId), 50);
    } else if (payload.status === 'pending_approval') {
      notify('Utas dikirim ke tab Approval Workflow untuk review tim/klien.');
      setActiveTab('approvals');
    } else {
      notify('Utas berhasil masuk ke jadwal antrean!');
      setActiveTab('queue');
    }
  };

  const handleImportCsvRows = (rows: CsvImportRow[]) => {
    let workingList = [...threads];
    const added: ScheduledThread[] = [];

    for (const row of rows) {
      const parsedDate = row.scheduledAt ? new Date(row.scheduledAt) : null;
      const validIso =
        parsedDate && !Number.isNaN(parsedDate.getTime())
          ? parsedDate.toISOString()
          : findNextOpenSlot(slots, workingList);

      const plats = row.platforms
        .split(/[|;,]/)
        .map((s) => s.trim().toLowerCase())
        .filter((s): s is PlatformId =>
          ['threads', 'instagram', 'x', 'linkedin', 'bluesky'].includes(s)
        );

      const item: ScheduledThread = {
        id: `th-csv-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        title: row.text.slice(0, 64),
        status: 'scheduled',
        scheduledAt: validIso,
        author: 'Bulk CSV Import',
        platforms: plats.length ? plats : ['threads'],
        chunks: [
          {
            id: `c-csv-${Math.random().toString(36).slice(2, 7)}`,
            text: row.text.slice(0, 500),
            topicTag: row.topicTag.replace(/^#/, ''),
            media: [],
          },
        ],
        autoPlug: {
          enabled: Boolean(row.autoPlug),
          text: row.autoPlug,
          trigger: 'immediate',
          likesThreshold: 50,
        },
        evergreen: {
          enabled: false,
          intervalDays: 30,
          minLikesToRecycle: 80,
          recycleCount: 0,
        },
      };
      added.push(item);
      workingList = [item, ...workingList];
    }

    setThreads((prev) => [...added, ...prev]);
    notify(`${added.length} draf dari CSV berhasil dijadwalkan!`);
    setActiveTab('queue');
  };

  const handleRescheduleDate = (threadId: string, newDateYmd: string) => {
    const [y, m, d] = newDateYmd.split('-').map(Number);
    setThreads((prev) =>
      prev.map((t) => {
        if (t.id !== threadId) return t;
        const old = new Date(t.scheduledAt);
        old.setFullYear(y, m - 1, d);
        return { ...t, scheduledAt: old.toISOString() };
      })
    );
    notify('Jadwal utas dipindahkan di kalender.');
  };

  const handleRecycleNow = (source: ScheduledThread) => {
    const nextSlot = findNextOpenSlot(slots, threads);
    const cloned: ScheduledThread = {
      ...source,
      id: `th-rec-${Date.now()}`,
      status: 'scheduled',
      scheduledAt: nextSlot,
      publishedAt: undefined,
      evergreen: {
        ...source.evergreen,
        enabled: true,
        recycleCount: source.evergreen.recycleCount + 1,
      },
    };
    setThreads((prev) => [cloned, ...prev]);
    notify('Utas evergreen dijadwalkan ulang ke slot kosong berikutnya!');
  };

  const handleApplyBestSlots = (times: string[]) => {
    const updated: QueueSlot[] = times.map((time, idx) => ({
      id: `slot-best-${idx}`,
      time,
      days: [1, 2, 3, 4, 5, 6, 0],
      enabled: true,
    }));
    setSlots(updated);
    notify('Slot antrean diperbarui ke jam terbaik (08:00, 12:00, 19:00 WIB).');
  };

  const pendingApprovals = threads.filter((t) => t.status === 'pending_approval').length;
  const unreadInbox = inbox.filter((m) => m.unread).length;
  const scheduledCount = threads.filter((t) => t.status === 'scheduled').length;
  const isBridgeLive = apiConfig.connectionMode === 'bridge' && apiConfig.bridgeConnected;
  const isOfficialLive = apiConfig.connectionMode === 'official' && Boolean(apiConfig.accessToken.trim());
  const isLiveConnected = isBridgeLive || isOfficialLive;

  const navItems: Array<{
    id: NavTab;
    label: string;
    icon: typeof PenSquare;
    badge?: number;
    alert?: boolean;
    group: 'main' | 'growth' | 'team';
  }> = [
    { id: 'composer', label: 'Thread Composer', icon: PenSquare, group: 'main' },
    { id: 'queue', label: 'Antrean & Slot', icon: Clock, badge: scheduledCount, group: 'main' },
    { id: 'calendar', label: 'Kalender Visual', icon: Calendar, group: 'main' },
    { id: 'automation', label: 'Otomatisasi & AI', icon: RefreshCw, group: 'growth' },
    { id: 'analytics', label: 'Analitik & Laporan', icon: BarChart3, group: 'growth' },
    { id: 'inbox', label: 'Unified Inbox', icon: Inbox, badge: unreadInbox, alert: unreadInbox > 0, group: 'team' },
    {
      id: 'approvals',
      label: 'Approval Workflow',
      icon: CheckCircle2,
      badge: pendingApprovals,
      alert: pendingApprovals > 0,
      group: 'team',
    },
    { id: 'settings', label: 'Threads API & MCP', icon: Settings, group: 'team' },
  ];

  const selectTab = (id: NavTab) => {
    setActiveTab(id);
    setSidebarOpen(false);
  };

  return (
    <div className="app-shell">
      {/* Sidebar */}
      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`} aria-label="Navigasi utama">
        <div className="brand-row">
          <div className="brand-mark">
            <span className="brand-icon">@</span>
            <span>Spoolly</span>
          </div>
          <span className="chip mono" style={{ fontSize: '0.66rem', padding: '1px 6px' }}>
            v1.0
          </span>
        </div>

        <div className="nav-section-label">Konten & Jadwal</div>
        <nav className="nav-list">
          {navItems
            .filter((i) => i.group === 'main')
            .map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`nav-btn ${activeTab === item.id ? 'active' : ''}`}
                  onClick={() => selectTab(item.id)}
                >
                  <Icon size={16} />
                  <span>{item.label}</span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className={`nav-badge ${item.alert ? 'alert' : ''}`}>{item.badge}</span>
                  )}
                </button>
              );
            })}
        </nav>

        <div className="nav-section-label">Otomatisasi & Analitik</div>
        <nav className="nav-list">
          {navItems
            .filter((i) => i.group === 'growth')
            .map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`nav-btn ${activeTab === item.id ? 'active' : ''}`}
                  onClick={() => selectTab(item.id)}
                >
                  <Icon size={16} />
                  <span>{item.label}</span>
                </button>
              );
            })}
        </nav>

        <div className="nav-section-label">Tim & Integrasi</div>
        <nav className="nav-list">
          {navItems
            .filter((i) => i.group === 'team')
            .map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`nav-btn ${activeTab === item.id ? 'active' : ''}`}
                  onClick={() => selectTab(item.id)}
                >
                  <Icon size={16} />
                  <span>{item.label}</span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className={`nav-badge ${item.alert ? 'alert' : ''}`}>{item.badge}</span>
                  )}
                </button>
              );
            })}
        </nav>

        <div className="sidebar-footer">
          <div className="connection-pill">
            <span className={`status-dot ${isLiveConnected ? 'live' : ''}`} />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '0.78rem' }}>
                @{apiConfig.username || 'alharo.studio'}
              </div>
              <div style={{ fontSize: '0.7rem' }}>
                {isBridgeLive
                  ? 'GitHub Bridge (threads-mcp)'
                  : isOfficialLive
                  ? 'Official Threads API Live'
                  : 'Sandbox Mode (Siap Uji)'}
              </div>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="main-area">
        <header className="topbar">
          <div className="topbar-title-group">
            <button
              type="button"
              className="btn btn-icon mobile-menu-btn"
              onClick={() => setSidebarOpen((v) => !v)}
              aria-label="Buka menu"
            >
              <Menu size={17} />
            </button>
            <h1>{TAB_TITLES[activeTab]}</h1>
          </div>

          <div className="topbar-actions">
            <button type="button" className="btn btn-sm" onClick={() => setBulkOpen(true)}>
              <FileSpreadsheet size={15} /> Bulk CSV
            </button>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => {
                setEditingThread(null);
                setActiveTab('composer');
              }}
            >
              <PenSquare size={14} /> Utas Baru
            </button>
            <button
              type="button"
              className="btn btn-icon"
              aria-label="Ganti tema terang atau gelap"
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            >
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </button>
          </div>
        </header>

        <main className="page-content">
          {activeTab === 'composer' && (
            <ThreadComposerView
              key={editingThread?.id || 'new'}
              editingThread={editingThread}
              username={apiConfig.username || 'alharo.studio'}
              onSaveThread={handleSaveThread}
              onClearEditing={() => setEditingThread(null)}
            />
          )}

          {activeTab === 'queue' && (
            <QueueView
              threads={threads}
              slots={slots}
              onUpdateSlots={setSlots}
              onPublishNow={handlePublishNow}
              onDeleteThread={(id) => {
                setThreads((prev) => prev.filter((t) => t.id !== id));
                notify('Utas dihapus.');
              }}
              onEditThread={(thread) => {
                setEditingThread(thread);
                setActiveTab('composer');
              }}
              onOpenBulkCsv={() => setBulkOpen(true)}
              publishingId={publishingId}
            />
          )}

          {activeTab === 'calendar' && (
            <CalendarView
              threads={threads}
              onRescheduleDate={handleRescheduleDate}
              onEditThread={(thread) => {
                setEditingThread(thread);
                setActiveTab('composer');
              }}
            />
          )}

          {activeTab === 'automation' && (
            <AutomationView
              threads={threads}
              onRecycleNow={handleRecycleNow}
              onToggleEvergreen={(id) =>
                setThreads((prev) =>
                  prev.map((t) =>
                    t.id === id
                      ? { ...t, evergreen: { ...t.evergreen, enabled: !t.evergreen.enabled } }
                      : t
                  )
                )
              }
              onOpenComposerWithPosts={(posts) => {
                setEditingThread({
                  id: `th-tpl-${Date.now()}`,
                  title: 'Draf dari Template AI',
                  status: 'draft',
                  scheduledAt: findNextOpenSlot(slots, threads),
                  author: 'Raka Pratama',
                  platforms: ['threads'],
                  chunks: posts.map((text, idx) => ({
                    id: `tpl-${Date.now()}-${idx}`,
                    text,
                    topicTag: '',
                    media: [],
                  })),
                  autoPlug: { enabled: false, text: '', trigger: 'immediate', likesThreshold: 50 },
                  evergreen: { enabled: false, intervalDays: 30, minLikesToRecycle: 80, recycleCount: 0 },
                });
                setActiveTab('composer');
              }}
            />
          )}

          {activeTab === 'analytics' && (
            <AnalyticsView threads={threads} onApplyBestSlots={handleApplyBestSlots} />
          )}

          {activeTab === 'inbox' && (
            <InboxView
              messages={inbox}
              apiConfig={apiConfig}
              onSelectMessage={(id) =>
                setInbox((prev) => prev.map((m) => (m.id === id ? { ...m, unread: false } : m)))
              }
              onMarkResolved={(id) =>
                setInbox((prev) =>
                  prev.map((m) => (m.id === id ? { ...m, resolved: !m.resolved, unread: false } : m))
                )
              }
              onReplyMessage={(id, text, mode) => {
                setInbox((prev) =>
                  prev.map((m) =>
                    m.id === id
                      ? {
                          ...m,
                          unread: false,
                          replies: [
                            ...m.replies,
                            {
                              id: `rep-${Date.now()}`,
                              sender: 'Anda',
                              text,
                              sentAt: new Date().toISOString(),
                              mode,
                            },
                          ],
                        }
                      : m
                  )
                );
                notify(
                  `Balasan dikirim (${
                    mode === 'bridge'
                      ? 'GitHub Bridge'
                      : mode === 'live'
                      ? 'Live Threads API'
                      : 'Sandbox'
                  }).`
                );
              }}
            />
          )}

          {activeTab === 'approvals' && (
            <ApprovalsView
              threads={threads}
              onApprove={(id) => {
                setThreads((prev) =>
                  prev.map((t) =>
                    t.id === id ? { ...t, status: 'scheduled', reviewerNote: undefined } : t
                  )
                );
                notify('Draf disetujui dan masuk ke jadwal tayang!');
              }}
              onRequestRevision={(id, note) => {
                setThreads((prev) =>
                  prev.map((t) =>
                    t.id === id ? { ...t, status: 'revision_requested', reviewerNote: note } : t
                  )
                );
                notify('Permintaan revisi dikirim ke penulis.');
              }}
              onEditThread={(thread) => {
                setEditingThread(thread);
                setActiveTab('composer');
              }}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              apiConfig={apiConfig}
              onSaveConfig={setApiConfig}
              onDisconnect={() => {
                setApiConfig((prev) => ({
                  ...prev,
                  accessToken: '',
                  bridgeConnected: false,
                  connectedAt: undefined,
                }));
                notify('Koneksi diputus. Kembali ke Sandbox Mode.');
              }}
              onNotify={notify}
            />
          )}
        </main>
      </div>

      <BulkCsvDialog
        open={bulkOpen}
        onClose={() => setBulkOpen(false)}
        onImportRows={handleImportCsvRows}
      />

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
}
export default App;
