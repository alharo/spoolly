const GRAPH_BASE = 'https://graph.threads.net/v1.0';

export const onRequestPost: PagesFunction = async (context) => {
  try {
    const body = (await context.request.json()) as {
      accessToken?: string;
      userId?: string;
      replyToId: string;
      text: string;
    };

    if (!body.replyToId || !body.text?.trim()) {
      return Response.json({ error: 'replyToId dan teks balasan wajib diisi.' }, { status: 400 });
    }

    if (!body.accessToken?.trim()) {
      return Response.json({
        mode: 'sandbox',
        replyId: `th_reply_sim_${Date.now()}`,
        repliedAt: new Date().toISOString(),
        message: 'Balasan dikirim di Sandbox Mode.',
      });
    }

    const userId = body.userId?.trim() || 'me';
    const accessToken = body.accessToken.trim();

    const createRes = await fetch(`${GRAPH_BASE}/${userId}/threads`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        media_type: 'TEXT',
        text: body.text.trim(),
        reply_to_id: body.replyToId,
        access_token: accessToken,
      }).toString(),
    });
    const createJson = (await createRes.json()) as { id?: string; error?: { message?: string } };
    if (!createRes.ok || !createJson.id) {
      throw new Error(createJson.error?.message || 'Gagal membuat reply container.');
    }

    const pubRes = await fetch(`${GRAPH_BASE}/${userId}/threads_publish`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        creation_id: createJson.id,
        access_token: accessToken,
      }).toString(),
    });
    const pubJson = (await pubRes.json()) as { id?: string; error?: { message?: string } };
    if (!pubRes.ok || !pubJson.id) {
      throw new Error(pubJson.error?.message || 'Gagal mempublikasikan balasan.');
    }

    return Response.json({
      mode: 'live',
      replyId: pubJson.id,
      repliedAt: new Date().toISOString(),
      message: 'Balasan berhasil dikirim melalui Official Threads API.',
    });
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : 'Gagal mengirim balasan.' },
      { status: 500 }
    );
  }
};
