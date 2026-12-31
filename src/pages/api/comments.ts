import type { APIRoute } from 'astro';

export const prerender = false;

export const GET: APIRoute = async ({ url, locals }) => {
  const slug = url.searchParams.get('slug');
  if (!slug) {
    return new Response(JSON.stringify({ error: 'Missing slug' }), { status: 400 });
  }

  const db = locals.runtime.env.DB;
  const { results } = await db
    .prepare('SELECT id, author, body, created_at FROM comments WHERE slug = ? AND approved = 1 ORDER BY created_at ASC')
    .bind(slug)
    .all();

  return new Response(JSON.stringify(results), {
    headers: { 'Content-Type': 'application/json' },
  });
};

export const POST: APIRoute = async ({ request, locals }) => {
  const data = await request.json();
  const slug = String(data.slug || '').trim();
  const author = String(data.author || '').trim().slice(0, 60);
  const body = String(data.body || '').trim().slice(0, 2000);

  if (!slug || !author || !body) {
    return new Response(JSON.stringify({ error: 'Name and comment are required' }), { status: 400 });
  }

  const db = locals.runtime.env.DB;
  await db
    .prepare('INSERT INTO comments (slug, author, body) VALUES (?, ?, ?)')
    .bind(slug, author, body)
    .run();

  return new Response(JSON.stringify({ ok: true }), { status: 201 });
};

