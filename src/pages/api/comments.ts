import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';

export const prerender = false;

async function verifyTurnstile(token: string, ip: string | null) {
  const form = new FormData();
  form.set('secret', env.TURNSTILE_SECRET_KEY);
  form.set('response', token);
  if (ip) form.set('remoteip', ip);

  try {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: form,
    });
    const result = await res.json<{ success: boolean; 'error-codes'?: string[] }>();
    if (!result.success) console.warn('Turnstile rejected a comment', result['error-codes']);
    return result.success === true;
  } catch (err) {
    console.error('Turnstile verification failed', err);
    return false;
  }
}

async function sendAlert(origin: string, slug: string, author: string, body: string) {
  try {
    await env.EMAIL.send({
      from: 'comments@rolzy.net',
      to: env.NOTIFY_EMAIL,
      subject: `New comment from ${author.replace(/\s+/g, ' ')}`,
      text: `${author} commented on ${origin}/blog/${encodeURI(slug)}/\n\n${body}`,
    });
  } catch (err) {
    // The comment is already saved, so only log this.
    console.error('Failed to send comment alert', err);
  }
}

export const GET: APIRoute = async ({ url }) => {
  const slug = url.searchParams.get('slug');
  if (!slug) {
    return new Response(JSON.stringify({ error: 'Missing slug' }), { status: 400 });
  }

  const db = env.DB;
  const { results } = await db
    .prepare('SELECT id, author, body, created_at FROM comments WHERE slug = ? AND approved = 1 ORDER BY created_at ASC')
    .bind(slug)
    .all();

  return new Response(JSON.stringify(results), {
    headers: { 'Content-Type': 'application/json' },
  });
};

export const POST: APIRoute = async ({ request, url, locals }) => {
  const data = await request.json();
  const slug = String(data.slug || '').trim();
  const author = String(data.author || '').trim().slice(0, 60);
  const body = String(data.body || '').trim().slice(0, 2000);
  const token = String(data.token || '');

  if (!slug || !author || !body) {
    return new Response(JSON.stringify({ error: 'Name and comment are required' }), { status: 400 });
  }

  if (!token || !(await verifyTurnstile(token, request.headers.get('CF-Connecting-IP')))) {
    return new Response(JSON.stringify({ error: 'Captcha check failed' }), { status: 403 });
  }

  const db = env.DB;
  await db
    .prepare('INSERT INTO comments (slug, author, body) VALUES (?, ?, ?)')
    .bind(slug, author, body)
    .run();

  locals.cfContext.waitUntil(sendAlert(url.origin, slug, author, body));

  return new Response(JSON.stringify({ ok: true }), { status: 201 });
};

