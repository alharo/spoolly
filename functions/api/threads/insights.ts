const GRAPH_BASE = 'https://graph.threads.net/v1.0';

export const onRequestGet: PagesFunction = async (context) => {
  const url = new URL(context.request.url);
  const accessToken = url.searchParams.get('access_token')?.trim();
  const userId = url.searchParams.get('user_id')?.trim() || 'me';
  const since = url.searchParams.get('since');
  const until = url.searchParams.get('until');

  if (!accessToken) {
    return Response.json({
      mode: 'sandbox',
      message: 'Menggunakan data analitik demo. Hubungkan Threads Access Token di Settings untuk data real-time.',
      metrics: null,
    });
  }

  try {
    const metricsUrl = new URL(`${GRAPH_BASE}/${userId}/threads_insights`);
    metricsUrl.searchParams.set('metric', 'views,likes,replies,reposts,quotes,followers_count');
    metricsUrl.searchParams.set('access_token', accessToken);
    if (since) metricsUrl.searchParams.set('since', since);
    if (until) metricsUrl.searchParams.set('until', until);

    const res = await fetch(metricsUrl.toString());
    const data = (await res.json()) as { data?: unknown[]; error?: { message?: string } };
    if (!res.ok) {
      throw new Error(data.error?.message || 'Gagal mengambil Threads insights.');
    }

    return Response.json({
      mode: 'live',
      metrics: data.data || [],
      fetchedAt: new Date().toISOString(),
    });
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : 'Gagal mengambil insights.' },
      { status: 500 }
    );
  }
};
