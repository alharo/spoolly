#!/usr/bin/env node
/**
 * Spoolly Local Bridge for @bintangtimurlangit/threads-mcp
 *
 * Menghubungkan aplikasi web Spoolly (https://spoolly.pages.dev) ke
 * MCP server @bintangtimurlangit/threads-mcp tanpa akun Meta Developer.
 *
 * Cara pakai:
 *   1. npm install -g @bintangtimurlangit/threads-mcp
 *   2. threads-mcp-login   (login sekali ke akun Threads Anda)
 *   3. npm run bridge      (menjalankan bridge di http://localhost:8787)
 */

import http from 'node:http';
import { spawn } from 'node:child_process';

const PORT = Number(process.env.BRIDGE_PORT || 8787);
const BRIDGE_SECRET = (process.env.BRIDGE_SECRET || '').trim();
const MCP_COMMAND = process.env.THREADS_MCP_CMD || 'threads-mcp';
const USE_XVFB = process.env.USE_XVFB === '1';

class McpStdioClient {
  constructor() {
    this.proc = null;
    this.buffer = '';
    this.nextId = 1;
    this.pending = new Map();
    this.initialized = false;
  }

  ensureStarted() {
    if (this.proc && !this.proc.killed) return;
    const cmd = USE_XVFB ? 'xvfb-run' : MCP_COMMAND;
    const args = USE_XVFB ? ['-a', MCP_COMMAND] : [];

    this.proc = spawn(cmd, args, {
      stdio: ['pipe', 'pipe', 'pipe'],
      shell: process.platform === 'win32',
    });

    this.proc.stdout.setEncoding('utf8');
    this.proc.stdout.on('data', (chunk) => {
      this.buffer += chunk;
      let idx;
      while ((idx = this.buffer.indexOf('\n')) !== -1) {
        const line = this.buffer.slice(0, idx).trim();
        this.buffer = this.buffer.slice(idx + 1);
        if (!line) continue;
        try {
          const msg = JSON.parse(line);
          if (msg.id !== undefined && this.pending.has(msg.id)) {
            const { resolve, reject } = this.pending.get(msg.id);
            this.pending.delete(msg.id);
            if (msg.error) reject(new Error(msg.error.message || 'MCP error'));
            else resolve(msg.result);
          }
        } catch {
          // Ignore non-JSON log lines
        }
      }
    });

    this.proc.stderr.setEncoding('utf8');
    this.proc.stderr.on('data', (d) => {
      process.stderr.write(`[threads-mcp] ${d}`);
    });

    this.proc.on('exit', (code) => {
      this.initialized = false;
      this.proc = null;
      for (const [, { reject }] of this.pending) {
        reject(new Error(`threads-mcp process exited (code ${code})`));
      }
      this.pending.clear();
    });
  }

  sendRaw(payload) {
    this.ensureStarted();
    this.proc.stdin.write(`${JSON.stringify(payload)}\n`);
  }

  request(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = this.nextId++;
      const timer = setTimeout(() => {
        if (this.pending.has(id)) {
          this.pending.delete(id);
          reject(new Error(`Timeout menunggu respon MCP (${method})`));
        }
      }, 90_000);

      this.pending.set(id, {
        resolve: (val) => {
          clearTimeout(timer);
          resolve(val);
        },
        reject: (err) => {
          clearTimeout(timer);
          reject(err);
        },
      });

      this.sendRaw({ jsonrpc: '2.0', id, method, params });
    });
  }

  async init() {
    if (this.initialized) return;
    await this.request('initialize', {
      protocolVersion: '2024-11-05',
      capabilities: {},
      clientInfo: { name: 'spoolly-bridge', version: '1.0.0' },
    });
    this.sendRaw({ jsonrpc: '2.0', method: 'notifications/initialized' });
    this.initialized = true;
  }

  async callTool(name, args = {}) {
    await this.init();
    const res = await this.request('tools/call', { name, arguments: args });
    if (res?.isError) {
      const errText =
        res?.content?.map((c) => c.text).filter(Boolean).join('\n') || `Tool ${name} gagal.`;
      throw new Error(errText);
    }
    return res;
  }
}

const mcp = new McpStdioClient();

function setCors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
}

function sendJson(res, status, data) {
  setCors(res);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch (e) {
        reject(new Error('Body JSON tidak valid.'));
      }
    });
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  setCors(res);
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  if (BRIDGE_SECRET) {
    const auth = req.headers.authorization || '';
    if (auth !== `Bearer ${BRIDGE_SECRET}`) {
      sendJson(res, 401, { error: 'Unauthorized: Bridge Secret tidak cocok.' });
      return;
    }
  }

  const url = new URL(req.url || '/', `http://localhost:${PORT}`);

  try {
    if (req.method === 'GET' && url.pathname === '/health') {
      const result = await mcp.callTool('whoami', {});
      const profile = result.structuredContent || {};
      const text = result.content?.map((c) => c.text).join('\n') || '';
      sendJson(res, 200, {
        ok: true,
        provider: '@bintangtimurlangit/threads-mcp',
        profile,
        text,
      });
      return;
    }

    if (req.method === 'POST' && url.pathname === '/publish') {
      const body = await readJsonBody(req);
      const posts = Array.isArray(body.posts) ? body.posts : [];
      if (posts.length === 0) {
        sendJson(res, 400, { error: 'Minimal 1 post diperlukan.' });
        return;
      }

      const first = posts[0];
      const chain = posts.slice(1).map((p) => p.text).filter(Boolean);
      const media = (first.media || [])
        .map((m) => m.url)
        .filter((u) => typeof u === 'string' && u.startsWith('http'));

      const createArgs = { text: first.text || '' };
      if (chain.length > 0) createArgs.chain = chain;
      if (media.length > 0) createArgs.media = media;

      const created = await mcp.callTool('create_thread', createArgs);
      const createdStruct = created.structuredContent || {};
      const createdUrl = createdStruct.url || '';
      const createdCode = createdStruct.code || `mcp_${Date.now()}`;

      let autoPlugResult = null;
      if (
        body.autoPlug?.enabled &&
        body.autoPlug.trigger === 'immediate' &&
        body.autoPlug.text?.trim() &&
        createdUrl
      ) {
        autoPlugResult = await mcp.callTool('reply_to_thread', {
          url: createdUrl,
          text: body.autoPlug.text.trim(),
        });
      }

      sendJson(res, 200, {
        mode: 'bridge',
        rootPostId: createdCode,
        postUrl: createdUrl,
        autoPlugSent: Boolean(autoPlugResult),
        message: 'Berhasil dipublikasikan ke Threads via @bintangtimurlangit/threads-mcp!',
      });
      return;
    }

    if (req.method === 'POST' && url.pathname === '/reply') {
      const body = await readJsonBody(req);
      if (!body.text?.trim()) {
        sendJson(res, 400, { error: 'Teks balasan wajib diisi.' });
        return;
      }
      const replyArgs = { text: body.text.trim() };
      if (body.url) replyArgs.url = body.url;
      else if (body.handle && body.code) {
        replyArgs.handle = body.handle;
        replyArgs.code = body.code;
      } else {
        sendJson(res, 400, { error: 'Perlu url atau handle + code post Threads.' });
        return;
      }

      await mcp.callTool('reply_to_thread', replyArgs);
      sendJson(res, 200, {
        mode: 'bridge',
        message: 'Balasan berhasil dikirim ke Threads via @bintangtimurlangit/threads-mcp!',
      });
      return;
    }

    if (req.method === 'GET' && url.pathname === '/inbox') {
      const notifRes = await mcp.callTool('get_notifications', { kind: 'replies' });
      sendJson(res, 200, {
        ok: true,
        notifications: notifRes.structuredContent?.notifications || [],
      });
      return;
    }

    sendJson(res, 404, { error: 'Endpoint bridge tidak ditemukan.' });
  } catch (err) {
    sendJson(res, 500, {
      error: err instanceof Error ? err.message : 'Gagal menjalankan command threads-mcp.',
    });
  }
});

server.listen(PORT, () => {
  console.log(`\nSpoolly Threads MCP Bridge aktif di http://localhost:${PORT}`);
  console.log(`Menggunakan MCP server: ${USE_XVFB ? 'xvfb-run -a ' : ''}${MCP_COMMAND}`);
  console.log(`Buka https://spoolly.pages.dev -> Threads API & MCP -> pilih Mode GitHub Bridge.\n`);
});
