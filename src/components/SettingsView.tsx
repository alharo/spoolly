import { useState } from 'react';
import { Check, Copy, ExternalLink, KeyRound, Link2, Terminal } from 'lucide-react';
import type { ThreadsApiConfig } from '../types';

interface SettingsViewProps {
  apiConfig: ThreadsApiConfig;
  onSaveConfig: (cfg: ThreadsApiConfig) => void;
  onDisconnect: () => void;
  onNotify: (msg: string) => void;
}

const GITHUB_ALTERNATIVES = [
  {
    name: 'fbsamples/threads_api',
    kind: 'Official Meta Sample',
    stars: '~297',
    url: 'https://github.com/fbsamples/threads_api',
    desc: 'Repositori referensi resmi dari Meta untuk OAuth, publishing, dan webhook Threads Graph API.',
  },
  {
    name: 'quinnjr/threads-mcp',
    kind: 'Threads MCP (TypeScript)',
    stars: '25',
    url: 'https://github.com/quinnjr/threads-mcp',
    desc: 'MCP server TypeScript untuk integrasi Threads dengan Claude/AI agent lengkap dengan rate limiting & caching.',
  },
  {
    name: 'thenavidm/threads-mcp-cli',
    kind: 'Threads MCP + CLI',
    stars: '6',
    url: 'https://github.com/thenavidm/threads-mcp-cli',
    desc: '30 tools untuk posting, chained threads, carousel, replies, insights, dan keyword search.',
  },
  {
    name: 'sergekostenchuk/mlllm-threads-mcp',
    kind: 'Threads MCP (50+ tools)',
    stars: '6',
    url: 'https://github.com/sergekostenchuk/mlllm-threads-mcp',
    desc: 'Server MCP Meta Threads dengan 50+ method API.',
  },
  {
    name: 'junhoyeo/threads-api',
    kind: 'Unofficial Node/TS SDK',
    stars: '1.6k+',
    url: 'https://github.com/junhoyeo/threads-api',
    desc: 'Client reverse-engineered populer untuk Threads (tanpa Meta App Review, tidak disarankan untuk produksi skala besar).',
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

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://spoolly.pages.dev';
  const redirectUri = `${origin}/api/threads/auth/callback`;

  const copyText = (key: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(key);
    setTimeout(() => setCopied(null), 1800);
  };

  const handleStartOAuth = async () => {
    if (!draft.appId.trim()) {
      onNotify('Masukkan Threads App ID terlebih dahulu sebelum memulai OAuth.');
      return;
    }
    onSaveConfig(draft);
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
      // Fallback direct URL
    }
    const fallbackUrl = `https://threads.net/oauth/authorize?client_id=${encodeURIComponent(
      draft.appId.trim()
    )}&redirect_uri=${encodeURIComponent(
      redirectUri
    )}&scope=threads_basic,threads_content_publish,threads_manage_insights,threads_manage_replies,threads_read_replies&response_type=code`;
    window.location.href = fallbackUrl;
  };

  const mcpSnippet = JSON.stringify(
    {
      mcpServers: {
        threads: {
          command: 'npx',
          args: ['-y', 'threads-mcp'],
          env: {
            THREADS_ACCESS_TOKEN: '<LONG_LIVED_ACCESS_TOKEN_ANDA>',
            THREADS_USER_ID: draft.userId || '<THREADS_USER_ID_ANDA>',
          },
        },
      },
    },
    null,
    2
  );

  const isLive = Boolean(apiConfig.accessToken.trim());

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Official Threads API v1.0 Configuration */}
      <section className="panel">
        <div className="panel-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <KeyRound size={17} />
            <h2>Integrasi Official Meta Threads Graph API (v1.0)</h2>
          </div>
          <span className={`chip ${isLive ? 'success' : 'warning'}`}>
            {isLive ? `Terhubung: @${apiConfig.username || 'threads_user'}` : 'Sandbox Mode'}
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
            <strong>Langkah Setup API Resmi Threads di Meta for Developers:</strong>
            <ol style={{ margin: '6px 0 0', paddingLeft: 18 }}>
              <li>
                Buka{' '}
                <a href="https://developers.facebook.com/apps" target="_blank" rel="noreferrer">
                  developers.facebook.com/apps
                </a>{' '}
                → klik <strong>Create App</strong> → pilih use case <strong>Access the Threads API</strong>.
              </li>
              <li>
                Di menu <strong>Threads API → Settings</strong>, tambahkan <em>Redirect Callback URL</em> berikut:
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6 }}>
                  <code className="mono" style={{ padding: '4px 8px', background: 'var(--bg-surface)', borderRadius: 6, border: '1px solid var(--border)' }}>
                    {redirectUri}
                  </code>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => copyText('redirect', redirectUri)}
                  >
                    {copied === 'redirect' ? <Check size={13} /> : <Copy size={13} />} Salin
                  </button>
                </div>
              </li>
              <li>
                Tambahkan <code>THREADS_APP_ID</code> dan <code>THREADS_APP_SECRET</code> di{' '}
                <strong>Cloudflare Pages → Settings → Environment Variables</strong> (atau tempel Long-Lived Access Token di bawah untuk uji langsung).
              </li>
            </ol>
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
                placeholder="me atau 2610948271..."
                value={draft.userId}
                onChange={(e) => setDraft({ ...draft, userId: e.target.value })}
              />
            </div>

            <div className="field">
              <label htmlFor="threads-username">Username Tampilan</label>
              <input
                id="threads-username"
                className="input"
                placeholder="alharo.studio"
                value={draft.username}
                onChange={(e) => setDraft({ ...draft, username: e.target.value })}
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="threads-token">
              Threads Long-Lived Access Token (disimpan lokal di browser Anda, dikirim hanya ke <code>/api/threads/*</code>)
            </label>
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
                onSaveConfig(draft);
                onNotify('Konfigurasi Threads API berhasil disimpan.');
              }}
            >
              Simpan Konfigurasi
            </button>
            <button type="button" className="btn btn-warm" onClick={handleStartOAuth}>
              <Link2 size={15} /> Hubungkan via OAuth Meta Threads
            </button>
            {isLive && (
              <button type="button" className="btn btn-danger" onClick={onDisconnect}>
                Putuskan Koneksi Token
              </button>
            )}
          </div>
        </div>
      </section>

      {/* GitHub Threads API & MCP Alternatives */}
      <section className="panel">
        <div className="panel-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Terminal size={17} />
            <h2>Alternatif API & MCP Threads di GitHub</h2>
          </div>
        </div>
        <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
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
                <div style={{ display: 'flex', gap: 6 }}>
                  <span className="chip">{repo.kind}</span>
                  <span className="chip mono">★ {repo.stars}</span>
                </div>
                <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                  {repo.desc}
                </p>
              </a>
            ))}
          </div>

          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
              <strong style={{ fontSize: '0.82rem' }}>Contoh Konfigurasi MCP Threads (Claude / AI Agent)</strong>
              <button type="button" className="btn btn-sm" onClick={() => copyText('mcp', mcpSnippet)}>
                {copied === 'mcp' ? <Check size={13} /> : <Copy size={13} />} Salin JSON
              </button>
            </div>
            <pre
              className="mono"
              style={{
                margin: 0,
                padding: 14,
                borderRadius: 10,
                background: '#121215',
                color: '#e4e4e7',
                fontSize: '0.78rem',
                overflowX: 'auto',
                colorScheme: 'dark',
              }}
            >
              {mcpSnippet}
            </pre>
          </div>
        </div>
      </section>
    </div>
  );
}
