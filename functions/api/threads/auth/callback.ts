interface Env {
  THREADS_APP_ID?: string;
  THREADS_APP_SECRET?: string;
}

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const url = new URL(context.request.url);
  const code = url.searchParams.get('code');
  const error = url.searchParams.get('error');
  const errorDesc = url.searchParams.get('error_description');

  if (error) {
    return Response.redirect(
      `${url.origin}/?tab=settings&threads_error=${encodeURIComponent(errorDesc || error)}`,
      302
    );
  }

  if (!code) {
    return Response.json({ error: 'Missing OAuth authorization code.' }, { status: 400 });
  }

  const appId = context.env.THREADS_APP_ID;
  const appSecret = context.env.THREADS_APP_SECRET;
  const redirectUri = `${url.origin}/api/threads/auth/callback`;

  if (!appId || !appSecret) {
    return Response.redirect(
      `${url.origin}/?tab=settings&threads_error=${encodeURIComponent(
        'THREADS_APP_ID dan THREADS_APP_SECRET perlu diset di Cloudflare Pages Environment Variables untuk menyelesaikan OAuth.'
      )}`,
      302
    );
  }

  try {
    // Step 1: Exchange authorization code for short-lived access token
    const tokenForm = new URLSearchParams({
      client_id: appId,
      client_secret: appSecret,
      grant_type: 'authorization_code',
      redirect_uri: redirectUri,
      code,
    });

    const shortRes = await fetch('https://graph.threads.net/oauth/access_token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: tokenForm.toString(),
    });
    const shortData = (await shortRes.json()) as {
      access_token?: string;
      user_id?: string;
      error?: { message?: string };
    };

    if (!shortRes.ok || !shortData.access_token) {
      throw new Error(shortData.error?.message || 'Gagal menukar OAuth code menjadi access token.');
    }

    // Step 2: Exchange short-lived token for 60-day long-lived token
    const longUrl = new URL('https://graph.threads.net/access_token');
    longUrl.searchParams.set('grant_type', 'th_exchange_token');
    longUrl.searchParams.set('client_secret', appSecret);
    longUrl.searchParams.set('access_token', shortData.access_token);

    const longRes = await fetch(longUrl.toString());
    const longData = (await longRes.json()) as {
      access_token?: string;
      expires_in?: number;
    };

    const finalToken = longData.access_token || shortData.access_token;
    const expiresIn = longData.expires_in || 3600;

    // Step 3: Fetch user profile
    const meUrl = new URL('https://graph.threads.net/v1.0/me');
    meUrl.searchParams.set('fields', 'id,username,name,threads_profile_picture_url');
    meUrl.searchParams.set('access_token', finalToken);

    const meRes = await fetch(meUrl.toString());
    const meData = (await meRes.json()) as {
      id?: string;
      username?: string;
      name?: string;
      threads_profile_picture_url?: string;
    };

    const fragment = new URLSearchParams({
      threads_connected: '1',
      user_id: meData.id || shortData.user_id || '',
      username: meData.username || '',
      name: meData.name || '',
      access_token: finalToken,
      expires_in: String(expiresIn),
    });

    return Response.redirect(`${url.origin}/?tab=settings#${fragment.toString()}`, 302);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'OAuth callback error';
    return Response.redirect(
      `${url.origin}/?tab=settings&threads_error=${encodeURIComponent(msg)}`,
      302
    );
  }
};
