interface MediaAttachment {
  type: 'IMAGE' | 'VIDEO';
  url: string;
  altText?: string;
}

interface ThreadPostPayload {
  text: string;
  topicTag?: string;
  media?: MediaAttachment[];
}

interface PublishRequestBody {
  accessToken?: string;
  userId?: string;
  posts: ThreadPostPayload[];
  autoPlug?: {
    enabled: boolean;
    text: string;
    trigger: 'immediate' | 'likes_threshold';
    likesThreshold?: number;
  };
}

const GRAPH_BASE = 'https://graph.threads.net/v1.0';

async function createAndPublishContainer(
  userId: string,
  accessToken: string,
  params: Record<string, string>
): Promise<{ containerId: string; mediaId: string }> {
  const createBody = new URLSearchParams({ ...params, access_token: accessToken });
  const createRes = await fetch(`${GRAPH_BASE}/${userId}/threads`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: createBody.toString(),
  });
  const createJson = (await createRes.json()) as { id?: string; error?: { message?: string } };
  if (!createRes.ok || !createJson.id) {
    throw new Error(createJson.error?.message || 'Gagal membuat Threads media container.');
  }

  // Official Meta guidance: short pause before publishing container
  await new Promise((r) => setTimeout(r, 750));

  const pubBody = new URLSearchParams({
    creation_id: createJson.id,
    access_token: accessToken,
  });
  const pubRes = await fetch(`${GRAPH_BASE}/${userId}/threads_publish`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: pubBody.toString(),
  });
  const pubJson = (await pubRes.json()) as { id?: string; error?: { message?: string } };
  if (!pubRes.ok || !pubJson.id) {
    throw new Error(pubJson.error?.message || 'Gagal mempublikasikan Threads container.');
  }

  return { containerId: createJson.id, mediaId: pubJson.id };
}

export const onRequestPost: PagesFunction = async (context) => {
  try {
    const body = (await context.request.json()) as PublishRequestBody;

    if (!Array.isArray(body.posts) || body.posts.length === 0) {
      return Response.json({ error: 'Minimal 1 post diperlukan untuk publikasi.' }, { status: 400 });
    }

    for (let i = 0; i < body.posts.length; i++) {
      if ((body.posts[i].text || '').length > 500) {
        return Response.json(
          { error: `Post #${i + 1} melebihi batas 500 karakter Threads.` },
          { status: 400 }
        );
      }
    }

    const accessToken = body.accessToken?.trim();
    const userId = body.userId?.trim() || 'me';

    // Sandbox Mode when no live Meta Threads Access Token is connected
    if (!accessToken) {
      const publishedIds = body.posts.map((_, idx) => `th_sim_${Date.now()}_${idx + 1}`);
      const autoPlugId =
        body.autoPlug?.enabled && body.autoPlug.trigger === 'immediate' && body.autoPlug.text.trim()
          ? `th_sim_plug_${Date.now()}`
          : null;

      return Response.json({
        mode: 'sandbox',
        publishedAt: new Date().toISOString(),
        rootPostId: publishedIds[0],
        publishedIds,
        autoPlugId,
        message:
          'Berhasil dipublikasikan di Sandbox Mode. Hubungkan Meta Threads Access Token di Settings untuk publish langsung ke graph.threads.net.',
      });
    }

    // Live Official Threads Graph API v1.0 publishing
    const publishedIds: string[] = [];
    let previousId: string | undefined;

    for (const post of body.posts) {
      const media = (post.media || []).filter((m) => m.url && m.url.startsWith('http'));
      const params: Record<string, string> = { text: post.text };
      if (post.topicTag?.trim()) {
        params.topic_tag = post.topicTag.trim().replace(/^#/, '');
      }
      if (previousId) {
        params.reply_to_id = previousId;
      }

      if (media.length === 0) {
        params.media_type = 'TEXT';
      } else if (media.length === 1) {
        params.media_type = media[0].type;
        if (media[0].type === 'IMAGE') params.image_url = media[0].url;
        if (media[0].type === 'VIDEO') params.video_url = media[0].url;
        if (media[0].altText?.trim()) params.alt_text = media[0].altText.trim();
      } else {
        // Multi-media Carousel (up to 20 items)
        const childIds: string[] = [];
        for (const item of media.slice(0, 20)) {
          const itemParams = new URLSearchParams({
            is_carousel_item: 'true',
            media_type: item.type,
            access_token: accessToken,
          });
          if (item.type === 'IMAGE') itemParams.set('image_url', item.url);
          if (item.type === 'VIDEO') itemParams.set('video_url', item.url);
          if (item.altText?.trim()) itemParams.set('alt_text', item.altText.trim());

          const itemRes = await fetch(`${GRAPH_BASE}/${userId}/threads`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: itemParams.toString(),
          });
          const itemJson = (await itemRes.json()) as { id?: string; error?: { message?: string } };
          if (!itemRes.ok || !itemJson.id) {
            throw new Error(itemJson.error?.message || 'Gagal membuat carousel item.');
          }
          childIds.push(itemJson.id);
        }
        params.media_type = 'CAROUSEL';
        params.children = childIds.join(',');
      }

      const result = await createAndPublishContainer(userId, accessToken, params);
      publishedIds.push(result.mediaId);
      previousId = result.mediaId;
    }

    // Immediate Auto-Plug / First Comment
    let autoPlugId: string | null = null;
    if (
      body.autoPlug?.enabled &&
      body.autoPlug.trigger === 'immediate' &&
      body.autoPlug.text.trim() &&
      previousId
    ) {
      const plugResult = await createAndPublishContainer(userId, accessToken, {
        media_type: 'TEXT',
        text: body.autoPlug.text.trim(),
        reply_to_id: previousId,
      });
      autoPlugId = plugResult.mediaId;
    }

    return Response.json({
      mode: 'live',
      publishedAt: new Date().toISOString(),
      rootPostId: publishedIds[0],
      publishedIds,
      autoPlugId,
      message: 'Utas berhasil diterbitkan melalui Official Threads Graph API v1.0.',
    });
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : 'Terjadi kesalahan saat publish ke Threads.' },
      { status: 500 }
    );
  }
};
