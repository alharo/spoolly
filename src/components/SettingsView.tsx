import { useState } from 'react';
import { Check, Copy, ExternalLink, KeyRound, Link2, PlugZap, Terminal } from 'lucide-react';
import type { ThreadsApiConfig } from '../types';
import { testBridgeConnection } from '../utils/scheduler';

interface SettingsViewProps {
  apiConfig: ThreadsApiConfig;
  onSaveConfig: (cfg: ThreadsApiConfig) => void;
  onDisconnect: () => void;
  onNotify: (msg: string) => void;
}

const GITHUB_ALTERNATIVES = [
  {
    name: 'bintangtimurlangit/threads-mcp',
    kind: 'Aktif • Tanpa Meta Dev Account',
    stars: 'MCP + Browser',
    url: 'https://github.com/bintangtimurlangit/threads-mcp',
    desc: 'Pilihan utama Spoolly Bridge: 24 tools (posting, chained threads, carousel, reply, schedule, notifications) lewat sesi login browser Anda sendiri.',
  },
  {
    name: 'quinnjr/threads-mcp',
    kind: 'Threads MCP (TypeScript)',
    stars: '25',
    url: 'https://github.com/quinnjr/threads-mcp',
    desc: 'MCP server TypeScript untuk Official Threads API dengan rate limiting, caching, dan webhooks.',
  },
  {
    name: 'thenavidm/threads-mcp-cli',
    kind: 'Threads MCP + CLI',
    stars: '6',
    url: 'https://github.com/thenavidm/threads-mcp-cli',
    desc: '30 tools untuk posting, chained threads, carousel, replies, insights, dan keyword search.',
  },
  {
    name: 'fbsamples/threads_api',
    kind: 'Official Meta Sample',
    stars: '~297',
    url: 'https://github.com/fbsamples/threads_api',
    desc: 'Repositori referensi resmi dari Meta untuk OAuth, publishing, dan webhook Threads Graph API.',
  },
];

export function SettingsView({
  apiConfig,
  onSaveConfig,
  onDisconnect,
  onNotify,
}: SettingsViewProps) {
  const [draft, setDraft] = useState<ThreadsApiConfig>(apiConfig);
  const [copied, setCopied] = useState<string | null>(null);
  const [testingBridge, setTestingBridge] = useState(false);

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://spoolly.pages.dev';
  const redirectUri = `${origin}/api/threads/auth/callback`;

  const copyText = (key: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(key);
    setTimeout(() => setCopied(null), 1800);
  };

  const handleTestBridge = async () => {
    setTestingBridge(true);
    const res = await testBridgeConnection(draft.bridgeUrl, draft.bridgeSecret);
    setTestingBridge(false);
    if (res.ok) {
      const updated: ThreadsApiConfig = {
        ...draft,
        connectionMode: 'bridge',
        bridgeConnected: true,
        username: res.handle || draft.username,
        displayName: res.name || draft.displayName,
        connectedAt: new Date().toISOString(),
      };
      setDraft(updated);
      onSaveConfig(updated);
      onNotify(res.message);
    } else {
      const updated: ThreadsApiConfig = { ...draft, bridgeConnected: false };
      setDraft(updated);
      onSaveConfig(updated);
      onNotify(res.message);
    }
  };

  const handleStartOAuth = async () => {
    if (!draft.appId.trim()) {
      onNotify('Masukkan Threads App ID terlebih dahulu sebelum memulai OAuth.');
      return;
    }
    onSaveConfig({ ...draft, connectionMode: 'official' });
    try {
      const res = await fetch(
        `/api/threads/auth/url?app_id=${encodeURIComponent(draft.appId.trim())}&redirect_uri=${encodeURIComponent(
          redirectUri
        )}`
      );
      const data = await res.json();
      if (data.authUrl) {
        window.location.href = data.authUrl;
        return;
      }
    } catch {
      // Fallback
    }
    window.location.href = `https://threads.net/oauth/authorize?client_id=${encodeURIComponent(
      draft.appId.trim()
    )}&redirect_uri=${encodeURIComponent(
      redirectUri
    )}&scope=threads_basic,threads_content_publish,threads_manage_insights,threads_manage_replies,threads_read_replies&response_type=code`;
  };

  const bridgeSetupCmd = `# 1. Install Threads MCP (tanpa akun Meta Developer)
npm install -g @bintangtimurlangit/threads-mcp

# 2. Login sekali ke akun Threads Anda
threads-mcp-login

# 3. Clone repo Spoolly & jalankan Bridge lokal
git clone https://github.com/alharo/spoolly.git && cd spoolly
npm run bridge`;

  const isOfficialLive = apiConfig.connectionMode === 'official' && Boolean(apiConfig.accessToken.trim());
  const isBridgeLive = apiConfig.connectionMode === 'bridge' && apiConfig.bridgeConnected;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Mode Switcher */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button
          type="button"
          className={`btn ${draft.connectionMode === 'bridge' ? 'btn-primary' : ''}`}
          onClick={() => {
            const next = { ...draft, connectionMode: 'bridge' as const };
            setDraft(next);
            onSaveConfig(next);
          }}
        >
          <PlugZap size={15} /> Mode 1: GitHub Bridge (Tanpa Meta Dev Account)
        </button>
        <button
          type="button"
          className={`btn ${draft.connectionMode === 'official' ? 'btn-primary' : ''}`}
          onClick={() => {
            const next = { ...draft, connectionMode: 'official' as const };
            setDraft(next);
            onSaveConfig(next);
          }}
        >
          <KeyRound size={15} /> Mode 2: Official Meta Threads API
        </button>
      </div>

      {/* MODE 1: GitHub Bridge (@bintangtimurlangit/threads-mcp) */}
      {draft.connectionMode === 'bridge' && (
        <section className="panel">
          <div className="panel-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <PlugZap size={17} />
              <h2>GitHub Bridge — @bintangtimurlangit/threads-mcp</h2>
            </div>
            <span className={`chip ${isBridgeLive ? 'success' : 'warning'}`}>
              {isBridgeLive ? `Terhubung: @${apiConfig.username}` : 'Menunggu Bridge Lokal'}
            </span>
          </div>

          <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div
              style={{
                padding: 14,
                borderRadius: 10,
                background: 'var(--bg-subtle)',
                border: '1px solid var(--border)',
                fontSize: '0.83rem',
                lineHeight: 1.6,
              }}
            >
              <strong>Cara Aktifkan Tanpa Akun Meta Developer (3 Menit):</strong>
              <p style={{ margin: '6px 0 8px', color: 'var(--text-secondary)' }}>
                Karena Meta for Developers membatasi akses dashboard pada sebagian akun, Spoolly sudah menyediakan{' '}
                <code>bridge/server.mjs</code> yang menghubungkan website ini langsung ke repo GitHub{' '}
                <a href="https://github.com/bintangtimurlangit/threads-mcp" target="_blank" rel="noreferrer">
                  bintangtimurlangit/threads-mcp
                </a>{' '}
                (memakai sesi login browser Threads Anda sendiri).
              </p>
              <div style={{ position: 'relative' }}>
                <pre
                  className="mono"
                  style={{
                    margin: 0,
                    padding: 12,
                    borderRadius: 8,
                    background: '#121215',
                    color: '#e4e4e7',
                    fontSize: '0.76rem',
                    overflowX: 'auto',
                    colorScheme: 'dark',
                  }}
                >
                  {bridgeSetupCmd}
                </pre>
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{ position: 'absolute', top: 8, right: 8 }}
                  onClick={() => copyText('bridgeCmd', bridgeSetupCmd)}
                >
                  {copied === 'bridgeCmd' ? <Check size={13} /> : <Copy size={13} />} Salin
                </button>
              </div>
              <p style={{ margin: '8px 0 0', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                Tips: Jika ingin akses dari HP / perangkat lain, jalankan{' '}
                <code>npx cloudflared tunnel --url http://localhost:8787</code> lalu tempel URL{' '}
                <code>https://...trycloudflare.com</code> di kolom Bridge URL di bawah.
              </p>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12 }}>
              <div className="field">
                <label htmlFor="bridge-url">Bridge URL</label>
                <input
                  id="bridge-url"
                  className="input mono"
                  placeholder="http://localhost:8787"
                  value={draft.bridgeUrl}
                  onChange={(e) => setDraft({ ...draft, bridgeUrl: e.target.value })}
                />
              </div>

              <div className="field">
                <label htmlFor="bridge-secret">Bridge Secret (opsional, jika set BRIDGE_SECRET)</label>
                <input
                  id="bridge-secret"
                  type="password"
                  className="input mono"
                  placeholder="Kosongkan jika lokal saja"
                  value={draft.bridgeSecret}
                  onChange={(e) => setDraft({ ...draft, bridgeSecret: e.target.value })}
                />
              </div>

              <div className="field">
                <label htmlFor="bridge-username">Username Tampilan</label>
                <input
                  id="bridge-username"
                  className="input"
                  placeholder="username_threads_anda"
                  value={draft.username}
                  onChange={(e) => setDraft({ ...draft, username: e.target.value })}
                />
              </div>
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-primary"
                disabled={testingBridge}
                onClick={handleTestBridge}
              >
                <PlugZap size={15} /> {testingBridge ? 'Mengecek Bridge...' : 'Tes Koneksi & Sinkronkan Profil'}
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  onSaveConfig(draft);
                  onNotify('Pengaturan GitHub Bridge disimpan.');
                }}
              >
                Simpan Pengaturan
              </button>
              {isBridgeLive && (
                <button type="button" className="btn btn-danger" onClick={onDisconnect}>
                  Putuskan Bridge
                </button>
              )}
            </div>
          </div>
        </section>
      )}

      {/* MODE 2: Official Meta Threads API */}
      {draft.connectionMode === 'official' && (
        <section className="panel">
          <div className="panel-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <KeyRound size={17} />
              <h2>Integrasi Official Meta Threads Graph API (v1.0)</h2>
            </div>
            <span className={`chip ${isOfficialLive ? 'success' : 'warning'}`}>
              {isOfficialLive ? `Terhubung: @${apiConfig.username || 'threads_user'}` : 'Sandbox Mode'}
            </span>
          </div>

          <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div
              style={{
                padding: 14,
                borderRadius: 10,
                background: 'var(--bg-subtle)',
                border: '1px solid var(--border)',
                fontSize: '0.83rem',
                lineHeight: 1.6,
              }}
            >
              <strong>Redirect Callback URL untuk Meta App Settings:</strong>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6 }}>
                <code className="mono" style={{ padding: '4px 8px', background: 'var(--bg-surface)', borderRadius: 6, border: '1px solid var(--border)' }}>
                  {redirectUri}
                </code>
                <button type="button" className="btn btn-sm" onClick={() => copyText('redirect', redirectUri)}>
                  {copied === 'redirect' ? <Check size={13} /> : <Copy size={13} />} Salin
                </button>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12 }}>
              <div className="field">
                <label htmlFor="threads-app-id">Threads App ID</label>
                <input
                  id="threads-app-id"
                  className="input mono"
                  placeholder="Contoh: 123456789012345"
                  value={draft.appId}
                  onChange={(e) => setDraft({ ...draft, appId: e.target.value })}
                />
              </div>

              <div className="field">
                <label htmlFor="threads-user-id">Threads User ID (opsional, default: me)</label>
                <input
                  id="threads-user-id"
                  className="input mono"
                  placeholder="me"
                  value={draft.userId}
                  onChange={(e) => setDraft({ ...draft, userId: e.target.value })}
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="threads-token">Threads Long-Lived Access Token</label>
              <input
                id="threads-token"
                type="password"
                className="input mono"
                placeholder="THQWJ..."
                value={draft.accessToken}
                onChange={(e) => setDraft({ ...draft, accessToken: e.target.value })}
              />
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  onSaveConfig({ ...draft, connectionMode: 'official' });
                  onNotify('Konfigurasi Official Threads API disimpan.');
                }}
              >
                Simpan Konfigurasi
              </button>
              <button type="button" className="btn btn-warm" onClick={handleStartOAuth}>
                <Link2 size={15} /> Hubungkan via OAuth Meta Threads
              </button>
              {isOfficialLive && (
                <button type="button" className="btn btn-danger" onClick={onDisconnect}>
                  Putuskan Token
                </button>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Curated GitHub Repos */}
      <section className="panel">
        <div className="panel-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Terminal size={17} />
            <h2>Referensi Repositori API & MCP Threads di GitHub</h2>
          </div>
        </div>
        <div className="panel-body">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12 }}>
            {GITHUB_ALTERNATIVES.map((repo) => (
              <a
                key={repo.name}
                href={repo.url}
                target="_blank"
                rel="noreferrer"
                style={{
                  textDecoration: 'none',
                  color: 'inherit',
                  padding: 14,
                  borderRadius: 10,
                  border: '1px solid var(--border)',
                  background: 'var(--bg-page)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <strong className="mono" style={{ fontSize: '0.82rem' }}>
                    {repo.name}
                  </strong>
                  <ExternalLink size={13} style={{ color: 'var(--text-muted)' }} />
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <span className="chip">{repo.kind}</span>
                  <span className="chip mono">{repo.stars}</span>
                </div>
                <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                  {repo.desc}
                </p>
              </a>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
