import test from 'node:test';
import assert from 'node:assert/strict';
import { marker, updateComment } from '../src/comment.mjs';

const options = { apiUrl: 'https://example.com/api/v3', repository: 'example/project', number: 12,
  token: 'test-token', summary: '# Drupal Config Review\n' };
const json = (value) => new Response(JSON.stringify(value), { headers: { 'Content-Type': 'application/json' } });

test('creates a marked comment when no existing comment contains the marker', async () => {
  const calls = [];
  await updateComment({ ...options, fetchImpl: async (url, init) => {
    calls.push({ url, init });
    return calls.length === 1 ? json([{ id: 1, body: 'An unrelated comment.' }]) : json({ id: 2 });
  } });
  assert.equal(calls.length, 2);
  assert.equal(calls[0].url, 'https://example.com/api/v3/repos/example/project/issues/12/comments?per_page=100&page=1');
  assert.equal(calls[0].init.headers.Authorization, 'Bearer test-token');
  assert.equal(calls[1].url, 'https://example.com/api/v3/repos/example/project/issues/12/comments');
  assert.equal(calls[1].init.method, 'POST');
  assert.deepEqual(JSON.parse(calls[1].init.body), { body: `${marker}\n${options.summary}` });
});

test('updates the marked comment rather than adding another comment', async () => {
  const calls = [];
  await updateComment({ ...options, fetchImpl: async (url, init) => {
    calls.push({ url, init });
    return calls.length === 1 ? json([{ id: 1, body: 'Unrelated' }, { id: 9, body: `${marker}\nOld summary` }]) : json({});
  } });
  assert.equal(calls.length, 2);
  assert.equal(calls[1].url, 'https://example.com/api/v3/repos/example/project/issues/comments/9');
  assert.equal(calls[1].init.method, 'PATCH');
  assert.equal(JSON.parse(calls[1].init.body).body, `${marker}\n${options.summary}`);
});

test('finds a marked comment beyond the first page', async () => {
  const calls = [];
  await updateComment({ ...options, fetchImpl: async (url, init) => {
    calls.push({ url, init });
    if (calls.length === 1) return json(Array.from({ length: 100 }, (_, id) => ({ id, body: 'Unrelated' })));
    if (calls.length === 2) return json([{ id: 101, body: marker }]);
    return json({});
  } });
  assert.equal(calls.length, 3);
  assert.ok(calls[1].url.endsWith('page=2'));
  assert.ok(calls[2].url.endsWith('/issues/comments/101'));
  assert.equal(calls[2].init.method, 'PATCH');
});

test('403 during listing, creation or update warns about permissions without failing', async () => {
  for (const phase of ['list', 'create', 'update']) {
    const warnings = [];
    let calls = 0;
    await updateComment({ ...options, warn: (message) => warnings.push(message), fetchImpl: async () => {
      calls++;
      if (phase === 'list' || calls === 2) return new Response('', { status: 403 });
      return json(phase === 'update' ? [{ id: 9, body: marker }] : []);
    } });
    assert.equal(calls, phase === 'list' ? 1 : 2);
    assert.equal(warnings.length, 1);
    assert.match(warnings[0], /Grant pull-requests: write/);
  }
});

test('other HTTP errors fail without exposing response bodies or tokens', async () => {
  await assert.rejects(updateComment({ ...options, fetchImpl: async () => new Response('private response', { status: 500 }) }),
    { message: 'GitHub comment request failed (HTTP 500).' });
  await assert.rejects(updateComment({ ...options, token: '', fetchImpl: async () => assert.fail('Must not fetch without a token.') }), /github-token is required/);
});
