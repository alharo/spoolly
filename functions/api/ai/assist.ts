interface Env {
  GEMINI_API_KEY?: string;
}

interface AssistBody {
  action: 'summarize_to_thread' | 'improve_grammar' | 'generate_hooks';
  input: string;
  tone?: 'casual' | 'professional' | 'storytelling';
}

function splitIntoThreadPosts(raw: string): string[] {
  const cleaned = raw.replace(/\r\n/g, '\n').trim();
  const paragraphs = cleaned
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  for (const para of paragraphs) {
    if (para.length <= 440) {
      chunks.push(para);
    } else {
      const sentences = para.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [para];
      let current = '';
      for (const s of sentences) {
        const trimmed = s.trim();
        if ((current + ' ' + trimmed).trim().length > 440) {
          if (current) chunks.push(current.trim());
          current = trimmed.slice(0, 440);
        } else {
          current = (current + ' ' + trimmed).trim();
        }
      }
      if (current) chunks.push(current.trim());
    }
  }

  if (chunks.length === 0) return [cleaned.slice(0, 480)];
  if (chunks.length === 1 && chunks[0].length > 180) {
    const mid = chunks[0].lastIndexOf(' ', Math.floor(chunks[0].length / 2));
    if (mid > 40) {
      return [
        `🧵 ${chunks[0].slice(0, mid).trim()}\n\n(1/2)`,
        `${chunks[0].slice(mid).trim()}\n\nApa pendapatmu? Tulis di reply 👇 (2/2)`,
      ];
    }
  }

  const total = chunks.length;
  return chunks.map((c, idx) =>
    idx === 0
      ? `🧵 ${c}\n\n(${idx + 1}/${total})`
      : `${c}\n\n(${idx + 1}/${total})`
  );
}

function polishText(raw: string, tone: string): string {
  let text = raw
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (!text) return '';
  // Capitalize first letter of sentences
  text = text.replace(/(^\s*|[.!?]\s+)([a-z])/g, (_, p1, p2) => p1 + p2.toUpperCase());
  if (tone === 'casual' && !/[!?👇✨🧵]$/.test(text)) {
    text += ' — setuju nggak?';
  } else if (tone === 'professional' && !/[.!?]$/.test(text)) {
    text += '.';
  }
  return text.slice(0, 500);
}

function buildHooks(raw: string): string[] {
  const topic = raw.split(/\n/)[0].replace(/^🧵\s*/, '').trim().slice(0, 110) || 'strategi konten di Threads';
  return [
    `Kebanyakan orang masih salah kaprah soal ${topic.toLowerCase()}.\n\nIni 3 hal yang baru saya sadari setelah mencobanya langsung 🧵👇`,
    `Unpopular opinion: ${topic}.\n\nSimpan utas ini kalau kamu ingin hasil 2x lebih konsisten tanpa burnout 👇`,
    `Saya menghabiskan 30 hari menguji ${topic.toLowerCase()}.\n\nHasilnya jauh di luar dugaan. Begini ringkasannya dalam 60 detik 🧵`,
  ];
}

export const onRequestPost: PagesFunction<Env> = async (context) => {
  try {
    const body = (await context.request.json()) as AssistBody;
    const input = (body.input || '').trim();
    if (!input) {
      return Response.json({ error: 'Masukkan teks terlebih dahulu.' }, { status: 400 });
    }

    const tone = body.tone || 'casual';

    // If GEMINI_API_KEY is configured in Cloudflare Pages, use Gemini Flash for live AI generation
    if (context.env.GEMINI_API_KEY) {
      const promptMap: Record<AssistBody['action'], string> = {
        summarize_to_thread: `Ubah artikel/catatan berikut menjadi utas Threads (3-5 post, masing-masing WAJIB maksimal 450 karakter, bahasa Indonesia natural, gaya ${tone}). Kembalikan JSON array of strings saja tanpa markdown fence.\n\nTeks:\n${input}`,
        improve_grammar: `Perbaiki tata bahasa, keterbacaan, dan ritme kalimat untuk posting Threads (WAJIB maksimal 480 karakter, gaya ${tone}). Kembalikan JSON object {"text": "..."} saja.\n\nTeks:\n${input}`,
        generate_hooks: `Buat 3 variasi hook pembuka Threads yang kuat, spesifik, dan memicu diskusi (masing-masing maksimal 260 karakter, gaya ${tone}) dari topik ini. Kembalikan JSON array of 3 strings saja.\n\nTopik:\n${input}`,
      };

      const aiRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${context.env.GEMINI_API_KEY}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: promptMap[body.action] }] }],
            generationConfig: { responseMimeType: 'application/json' },
          }),
        }
      );

      if (aiRes.ok) {
        const aiJson = (await aiRes.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const rawText = aiJson.candidates?.[0]?.content?.parts?.[0]?.text;
        if (rawText) {
          const parsed = JSON.parse(rawText);
          if (body.action === 'summarize_to_thread' && Array.isArray(parsed)) {
            return Response.json({ provider: 'gemini', posts: parsed.map((s) => String(s).slice(0, 500)) });
          }
          if (body.action === 'improve_grammar' && parsed?.text) {
            return Response.json({ provider: 'gemini', text: String(parsed.text).slice(0, 500) });
          }
          if (body.action === 'generate_hooks' && Array.isArray(parsed)) {
            return Response.json({ provider: 'gemini', hooks: parsed.slice(0, 3).map(String) });
          }
        }
      }
    }

    // Built-in local editorial engine fallback (works immediately with zero API keys)
    if (body.action === 'summarize_to_thread') {
      return Response.json({ provider: 'spoolly-local', posts: splitIntoThreadPosts(input) });
    }
    if (body.action === 'improve_grammar') {
      return Response.json({ provider: 'spoolly-local', text: polishText(input, tone) });
    }
    return Response.json({ provider: 'spoolly-local', hooks: buildHooks(input) });
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : 'Gagal memproses AI Assistant.' },
      { status: 500 }
    );
  }
};
