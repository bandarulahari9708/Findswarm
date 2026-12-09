import test from 'node:test';
import assert from 'node:assert/strict';

// Isolate tests from live Supabase & Gemini so `npm test` never mutates production data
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

test('GET /api/health returns service status', async () => {
  const res = await fetch(`${baseUrl}/api/health`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.ok, true);
  assert.equal(body.service, 'FindSwarm AI Backend');
});

test('GET /api/state masks secret clues and handover PIN on OPEN items', async () => {
  const res = await fetch(`${baseUrl}/api/state`);
  assert.equal(res.status, 200);
  const state = await res.json();

  assert.equal(state.lostItems.length, 3);
  assert.equal(state.foundItems.length, 3);

  for (const item of [...state.lostItems, ...state.foundItems]) {
    assert.equal(item.status, 'OPEN');
    assert.equal(item.handover_pin, null);
    assert.equal(item.hidden_verification_details, undefined);
    assert.equal(item.extracted_attributes?.distinctive_marks, undefined);
    assert.equal(item.extracted_attributes?.hidden_quiz_clues, undefined);
  }
});

test('Auth API: signup, validation errors, login, forgot/reset password, and /me', async () => {
  // Reject dummy domain
  const dummyRes = await fetch(`${baseUrl}/api/auth/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName: 'Dummy User',
      email: 'user@test.com',
      password: 'Password123',
    }),
  });
  assert.equal(dummyRes.status, 400);

  // Reject weak password
  const weakPwdRes = await fetch(`${baseUrl}/api/auth/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName: 'Weak User',
      email: 'weak.user@gmail.com',
      password: '123',
    }),
  });
  assert.equal(weakPwdRes.status, 400);

  // Valid signup
  const email = 'automated.tester@gmail.com';
  const signupRes = await fetch(`${baseUrl}/api/auth/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName: 'Automated Tester',
      email,
      password: 'Password123',
    }),
  });
  assert.equal(signupRes.status, 201);
  const signupBody = await signupRes.json();
  assert.equal(signupBody.user.email, email);
  assert.ok(signupBody.token);

  // Duplicate signup -> 409
  const dupRes = await fetch(`${baseUrl}/api/auth/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName: 'Automated Tester',
      email,
      password: 'Password123',
    }),
  });
  assert.equal(dupRes.status, 409);

  // Wrong password login -> 401
  const badLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'WrongPassword9' }),
  });
  assert.equal(badLogin.status, 401);

  // Forgot password with mismatched fullName -> 403
  const mismatchForgotRes = await fetch(`${baseUrl}/api/auth/forgot-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, fullName: 'Wrong Name' }),
  });
  assert.equal(mismatchForgotRes.status, 403);

  // Forgot password with matching fullName -> 6-digit code
  const forgotRes = await fetch(`${baseUrl}/api/auth/forgot-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, fullName: 'Automated Tester' }),
  });
  assert.equal(forgotRes.status, 200);
  const forgotBody = await forgotRes.json();
  assert.equal(forgotBody.ok, true);
  assert.equal(forgotBody.resetCode.length, 6);

  // Wrong reset code -> 400
  const badReset = await fetch(`${baseUrl}/api/auth/reset-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, resetCode: '000000', newPassword: 'NewPassword99' }),
  });
  assert.equal(badReset.status, 400);

  // Valid reset -> 200
  const goodReset = await fetch(`${baseUrl}/api/auth/reset-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email,
      resetCode: forgotBody.resetCode,
      newPassword: 'NewPassword99',
    }),
  });
  assert.equal(goodReset.status, 200);

  // Login with updated password -> 200 + /me check
  const goodLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'NewPassword99' }),
  });
  assert.equal(goodLogin.status, 200);
  const loginBody = await goodLogin.json();

  const meRes = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Authorization: `Bearer ${loginBody.token}` },
  });
  assert.equal(meRes.status, 200);
  const meBody = await meRes.json();
  assert.equal(meBody.user.email, email);
});

test('Full 4-Agent Lost & Found Pipeline: photo upload -> match -> anti-fraud verify -> notifications -> handover -> reset', async () => {
  // Missing fields validation -> 400
  const invalidFd = new FormData();
  invalidFd.append('type', 'LOST');
  const invalidSubmit = await fetch(`${baseUrl}/api/items/submit`, {
    method: 'POST',
    body: invalidFd,
  });
  assert.equal(invalidSubmit.status, 400);

  // Upload lost item with PNG photo
  const pngB64 =
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  const fd = new FormData();
  fd.append('type', 'LOST');
  fd.append('title', 'Lost Sony WH-1000XM4 Headphones');
  fd.append(
    'description',
    'Matte black Sony ANC headphones with silver scratch on left earcup inside grey zip pouch'
  );
  fd.append('location', 'Central Library 2nd Floor');
  fd.append('contactEmail', 'qa.student@bestiu.edu.in');
  fd.append(
    'image',
    new Blob([Buffer.from(pngB64, 'base64')], { type: 'image/png' }),
    'lost-sony.png'
  );

  const submitRes = await fetch(`${baseUrl}/api/items/submit`, {
    method: 'POST',
    body: fd,
  });
  assert.equal(submitRes.status, 201);
  const submitBody = await submitRes.json();
  assert.ok(submitBody.item.imageUrl.startsWith('data:image/png;base64,'));
  assert.ok(submitBody.matches.length >= 1);
  assert.ok(submitBody.matches[0].confidence_score > 65);
  assert.equal(submitBody.verificationChallenge.questions.length, 2);

  const matchId = submitBody.matches[0].matchId;

  // Impostor rejection
  const impostorRes = await fetch(`${baseUrl}/api/items/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      matchId,
      answers: ['Brand new no scratches', 'Plain black box'],
    }),
  });
  assert.equal(impostorRes.status, 200);
  const impostorBody = await impostorRes.json();
  assert.equal(impostorBody.verified, false);
  assert.equal(impostorBody.recovery, null);

  // True owner verification -> triggers Agent 4 notifications + 4-digit PIN
  const ownerRes = await fetch(`${baseUrl}/api/items/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      matchId,
      answers: [
        'Small silver diagonal scratch on the left earcup',
        'Dark grey soft zip pouch with AUX cable',
      ],
    }),
  });
  assert.equal(ownerRes.status, 200);
  const ownerBody = await ownerRes.json();
  assert.equal(ownerBody.verified, true);
  assert.match(ownerBody.recovery.handover_pin, /^\d{4}$/);
  assert.ok(ownerBody.recovery.pickup_point.includes('Central Library'));
  assert.ok(ownerBody.recovery.notifications.owner.smsPreview.includes(ownerBody.recovery.handover_pin));
  assert.ok(ownerBody.recovery.notifications.finder.emailBody.includes(ownerBody.recovery.handover_pin));

  // Public card still masks handover_pin while unlocking distinctive_marks
  const verifiedFound = ownerBody.state.foundItems.find((i) => i.id === 'found-1');
  assert.equal(verifiedFound.status, 'VERIFIED');
  assert.equal(verifiedFound.handover_pin, null);
  assert.ok(verifiedFound.extracted_attributes.distinctive_marks.length > 0);

  // Wrong PIN fails handover -> 400
  const badPinRes = await fetch(`${baseUrl}/api/items/recover`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ matchId, pin: '0000' }),
  });
  assert.equal(badPinRes.status, 400);

  // Valid PIN completes handover -> RECOVERED
  const goodPinRes = await fetch(`${baseUrl}/api/items/recover`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ matchId, pin: ownerBody.recovery.handover_pin }),
  });
  assert.equal(goodPinRes.status, 200);
  const goodPinBody = await goodPinRes.json();
  assert.equal(goodPinBody.recovered, true);
  assert.equal(goodPinBody.status, 'RECOVERED');

  // Demo reset restores clean 6 seeded items
  const resetRes = await fetch(`${baseUrl}/api/demo/reset`, { method: 'POST' });
  assert.equal(resetRes.status, 200);
  const resetBody = await resetRes.json();
  assert.equal(resetBody.ok, true);
  assert.equal(resetBody.state.lostItems.length + resetBody.state.foundItems.length, 6);
  assert.equal(resetBody.state.matches.length, 0);
});
