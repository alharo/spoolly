interface Env {
  THREADS_APP_ID?: string;
}

const SCOPES = [
  'threads_basic',
  'threads_content_publish',
  'threads_manage_insights',
  'threads_manage_replies',
  'threads_read_replies',
].join(',');

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const url = new URL(context.request.url);
  const appId = url.searchParams.get('app_id') || context.env.THREADS_APP_ID || '';
  const redirectUri =
    url.searchParams.get('redirect_uri') || `${url.origin}/api/threads/auth/callback`;
  const state = url.searchParams.get('state') || crypto.randomUUID();

  if (!appId) {
    return Response.json(
      {
        error: 'THREADS_APP_ID belum dikonfigurasi.',
        hint: 'Masukkan Threads App ID di halaman Settings > Threads API, atau set environment variable THREADS_APP_ID di Cloudflare Pages.',
      },
      { status: 400 }
    );
  }

  const authUrl = new URL('https://threads.net/oauth/authorize');
  authUrl.searchParams.set('client_id', appId);
  authUrl.searchParams.set('redirect_uri', redirectUri);
  authUrl.searchParams.set('scope', SCOPES);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('state', state);

  return Response.json({
    authUrl: authUrl.toString(),
    redirectUri,
    scopes: SCOPES.split(','),
    state,
  });
};
