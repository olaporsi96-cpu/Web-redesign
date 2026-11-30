import { NextResponse } from 'next/server';
import { createMathChallenge, verifyMathChallenge } from '../../../utils/contact-challenge.cjs';
import { sendResendEmail } from '../../../utils/resend-email';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const RECIPIENT = 'contactus@adebolacollege.org';
const WINDOW_MS = 10 * 60 * 1000;
const MAX_MESSAGES_PER_WINDOW = 4;
const rateLimits = new Map();

function signingSecret() {
  return process.env.CONTACT_CHALLENGE_SECRET
    || process.env.SUPABASE_SERVICE_ROLE_KEY
    || process.env.RESEND_API_KEY
    || '';
}

function clientIp(request) {
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  return forwarded || request.headers.get('x-real-ip') || 'unknown';
}

function rateLimited(ip, now = Date.now()) {
  const current = (rateLimits.get(ip) || []).filter((timestamp) => now - timestamp < WINDOW_MS);
  if (current.length >= MAX_MESSAGES_PER_WINDOW) {
    rateLimits.set(ip, current);
    return true;
  }
  current.push(now);
  rateLimits.set(ip, current);
  if (rateLimits.size > 5000) {
    for (const [key, timestamps] of rateLimits) {
      if (!timestamps.some((timestamp) => now - timestamp < WINDOW_MS)) rateLimits.delete(key);
    }
  }
  return false;
}

function clean(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

export async function GET() {
  try {
    const challenge = createMathChallenge(signingSecret());
    return NextResponse.json({ ok: true, question: challenge.question, token: challenge.token });
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Contact verification is temporarily unavailable.' },
      { status: 503 },
    );
  }
}

export async function POST(request) {
  let payload;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid contact form submission.' }, { status: 400 });
  }

  const name = clean(payload?.name);
  const email = clean(payload?.email).toLowerCase();
  const message = clean(payload?.message);
  const answer = clean(String(payload?.captchaAnswer ?? ''));
  const challengeToken = clean(payload?.challengeToken);
  const honeypot = clean(payload?.website);

  if (honeypot) return NextResponse.json({ ok: true });

  if (!name || name.length > 100) {
    return NextResponse.json({ ok: false, error: 'Enter your name (up to 100 characters).' }, { status: 400 });
  }
  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ ok: false, error: 'Enter a valid email address.' }, { status: 400 });
  }
  if (!message || message.length > 12000) {
    return NextResponse.json({ ok: false, error: 'Enter a message of up to 12,000 characters.' }, { status: 400 });
  }
  if (!verifyMathChallenge(challengeToken, answer, signingSecret())) {
    return NextResponse.json(
      { ok: false, error: 'The arithmetic answer is incorrect or expired. Please try the new question.' },
      { status: 400 },
    );
  }

  if (rateLimited(clientIp(request))) {
    return NextResponse.json(
      { ok: false, error: 'Too many messages were submitted from this connection. Please try again later.' },
      { status: 429 },
    );
  }

  const subject = 'Website enquiry from ' + name;
  const text = [
    'A new message was submitted through the Adebola College website contact form.',
    '',
    'Name: ' + name,
    'Email: ' + email,
    '',
    'Message:',
    message,
  ].join('\n');
  const html = [
    '<p>A new message was submitted through the Adebola College website contact form.</p>',
    '<p><strong>Name:</strong> ' + escapeHtml(name) + '<br><strong>Email:</strong> ' + escapeHtml(email) + '</p>',
    '<p><strong>Message:</strong></p>',
    '<p style="white-space:pre-wrap">' + escapeHtml(message) + '</p>',
  ].join('');

  const result = await sendResendEmail({
    to: RECIPIENT,
    subject,
    text,
    html,
    replyTo: email,
  });
  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: 'We could not send your message right now. Please email contactus@adebolacollege.org directly.' },
      { status: 502 },
    );
  }
  return NextResponse.json({
    ok: true,
    message: 'Your message has been sent to Adebola College. Thank you for contacting us.',
  });
}
