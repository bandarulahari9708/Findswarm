import test from 'node:test';
import assert from 'node:assert/strict';

process.env.FINDSWARM_OFFLINE_TEST = '1';
delete process.env.GEMINI_API_KEY;
process.env.VERCEL = '1';

const { default: app } = await import('../src/server.js');

let server;
let baseUrl;

test.before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('Responses include security headers and hide x-powered-by', async () => {
  const res = await fetch(`${baseUrl}/api/health`);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(res.headers.get('x-frame-options'), 'DENY');
  assert.equal(res.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
  assert.equal(res.headers.get('permissions-policy'), 'camera=(), microphone=(), geolocation=()');
  assert.equal(res.headers.get('x-powered-by'), null);
});

test('POST /api/items/submit rejects non-image file uploads with 400', async () => {
  const form = new FormData();
  form.append('type', 'LOST');
  form.append('title', 'Executable disguised upload test');
  form.append('description', 'Testing MIME validation rejection');
  form.append('location', 'Central Library 2nd Floor');
  form.append('image', new Blob(['#!/bin/sh\necho bad'], { type: 'text/plain' }), 'payload.txt');

  const res = await fetch(`${baseUrl}/api/items/submit`, {
    method: 'POST',
    body: form,
  });
  assert.equal(res.status, 400);
  const body = await res.json();
  assert.match(body.error, /Unsupported file type/i);
});

test('POST /api/items/submit enforces field length bounds', async () => {
  const longTitle = 'A'.repeat(165);
  const form = new FormData();
  form.append('type', 'FOUND');
  form.append('title', longTitle);
  form.append('description', 'Normal description');
  form.append('location', 'Main Cafeteria');

  const titleRes = await fetch(`${baseUrl}/api/items/submit`, { method: 'POST', body: form });
  assert.equal(titleRes.status, 400);

  const longDesc = 'B'.repeat(2005);
  const form2 = new FormData();
  form2.append('type', 'FOUND');
  form2.append('title', 'Valid Title');
  form2.append('description', longDesc);
  form2.append('location', 'Main Cafeteria');

  const descRes = await fetch(`${baseUrl}/api/items/submit`, { method: 'POST', body: form2 });
  assert.equal(descRes.status, 400);
});

test('Unknown API route returns structured JSON 404', async () => {
  const res = await fetch(`${baseUrl}/api/non-existent-endpoint`);
  assert.equal(res.status, 404);
  const body = await res.json();
  assert.equal(body.error, 'API route not found.');
});

test('Public state hides secret anti-fraud clues and handover PIN on OPEN items', async () => {
  const res = await fetch(`${baseUrl}/api/state`);
  assert.equal(res.status, 200);
  const state = await res.json();
  const openItems = [...state.foundItems, ...state.lostItems].filter((i) => i.status === 'OPEN');
  assert.ok(openItems.length > 0, 'Expected seeded OPEN items');
  for (const item of openItems) {
    assert.equal(item.handover_pin ?? null, null);
    assert.equal(item.hidden_verification_details, undefined);
    assert.equal(item.hidden_quiz_clues ?? null, null);
  }
});
