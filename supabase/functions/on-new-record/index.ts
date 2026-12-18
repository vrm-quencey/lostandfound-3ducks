import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

// Verified Resend account email — free tier only allows sending here until a domain is verified
const RESEND_TEST_EMAIL = 'vinceriddick.moreno@carsu.edu.ph';

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });

  const webhookSecret = Deno.env.get('WEBHOOK_SECRET');
  if (!webhookSecret || req.headers.get('x-webhook-secret') !== webhookSecret) {
    return new Response('Unauthorized', { status: 401 });
  }

  let payload;
  try {
    payload = await req.json();
  } catch {
    return Response.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }

  if (payload.type !== 'INSERT' || payload.schema !== 'public') {
    return Response.json({ ignored: true });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const resendKey = Deno.env.get('RESEND_API_KEY');

  if (!supabaseUrl || !serviceKey || !resendKey) {
    return Response.json({ error: 'Supabase or Resend secrets are missing' }, { status: 503 });
  }

  const admin = createClient(supabaseUrl, serviceKey);
  const record = payload.record;

  let subject = '';
  let html = '';

  if (payload.table === 'items' && record?.id && record?.user_id) {
    subject = `New ${record.status || 'lost'} item: ${record.title || 'Item reported'}`;
    html = `
      <h2>CSU Lost &amp; Found</h2>
      <p>A new <strong>${escapeHtml(record.status || 'lost')}</strong> item was reported.</p>
      <p><strong>${escapeHtml(record.title || '')}</strong> · ${escapeHtml(record.category || '')}</p>
      <p>${escapeHtml(record.description || '')}</p>
      <p>Location: ${escapeHtml(record.location || '')}</p>
    `;
  } else if (payload.table === 'claims' && record?.item_id) {
    const { data: item, error: itemError } = await admin
      .from('items')
      .select('id,user_id,title')
      .eq('id', record.item_id)
      .single();

    if (itemError || !item) {
      return Response.json({ error: 'Claim item was not found' }, { status: 404 });
    }

    subject = `A claim was submitted for ${item.title}`;
    html = `
      <h2>CSU Lost &amp; Found</h2>
      <p>Someone submitted a claim on <strong>${escapeHtml(item.title)}</strong>.</p>
      <p>Sign in to review the verification answer.</p>
    `;
  } else {
    return Response.json({ ignored: true, reason: 'No email handler for this table' });
  }

  const from = Deno.env.get('EMAIL_FROM') || 'CSU Lost & Found <onboarding@resend.dev>';

  // Send only to the verified Resend email for the demo
  const recipients = [RESEND_TEST_EMAIL];

  // Retry limit on outside call (rubric D.5): max 2 attempts, short backoff
  async function sendResend(to: string, maxAttempts = 2): Promise<Response> {
    let lastStatus = 0;
    let lastBody = '';
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${resendKey}`,
        },
        body: JSON.stringify({ from, to, subject, html }),
      });
      if (res.ok) return res;
      lastStatus = res.status;
      lastBody = await res.text();
      if (attempt < maxAttempts) await new Promise((r) => setTimeout(r, 400));
    }
    return new Response(
      JSON.stringify({
        error: `Resend failed after ${maxAttempts} attempts`,
        status: lastStatus,
        details: lastBody,
      }),
      { status: 502, headers: { 'Content-Type': 'application/json' } }
    );
  }

  const results = await Promise.all(recipients.map((to) => sendResend(to)));

  for (const res of results) {
    if (!res.ok) {
      const errText = await res.text();
      console.error('Resend rejected:', errText);
      return Response.json(
        { error: 'Resend rejected one or more messages', details: errText },
        { status: 502 }
      );
    }
  }

  return Response.json({ sent: recipients.length });
});

function escapeHtml(value: string) {
  return String(value).replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!)
  );
}