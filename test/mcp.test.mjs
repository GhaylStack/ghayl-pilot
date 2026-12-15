import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const main = fileURLToPath(new URL('../src/mcp.mjs', import.meta.url));
const rpc = (id, method, params) => ({ jsonrpc: '2.0', id, method, params });
const initialize = rpc(1, 'initialize', {
  protocolVersion: '2025-06-18', capabilities: {},
  clientInfo: { name: 'pilot-test', version: '1.0' }
});
const ready = rpc(undefined, 'notifications/initialized');
const call = (id, name, args) => rpc(id, 'tools/call', { name, arguments: args });
const preview = (id, text) => call(id, 'pilot_preview', { text });

function run(...messages) {
  const input = messages.map(m => (typeof m === 'string' ? m : JSON.stringify(m)) + '\r\n').join('');
  const proc = spawnSync(process.execPath, [main], { input, encoding: 'utf8', timeout: 8000 });
  assert.equal(proc.error, undefined);
  assert.equal(proc.status, 0, proc.stderr);
  assert.equal(proc.stderr, '');
  return proc.stdout.trim().split('\n').filter(Boolean).map(line => JSON.parse(line));
}

test('MCP requires the initialize handshake, honors ping and ignores notifications', () => {
  const replies = run(ready, rpc(0, 'tools/list'), initialize, rpc('p', 'ping'),
    rpc(2, 'tools/list'), ready, rpc(undefined, 'unknown'), rpc(3, 'tools/list'), initialize);
  assert.deepEqual(replies.map(r => r.id), [0, 1, 'p', 2, 3, 1]);
  assert.equal(replies[0].error.code, -32002);
  assert.equal(replies[1].result.protocolVersion, '2025-06-18');
  assert.deepEqual(replies[1].result.capabilities, { tools: { listChanged: false } });
  assert.deepEqual(replies[2].result, {});
  assert.equal(replies[3].error.code, -32002);
  const tools = replies[4].result.tools;
  assert.deepEqual(tools.map(t => t.name), ['pilot_capabilities', 'pilot_preview']);
  assert.ok(tools.every(t => t.annotations.readOnlyHint && !t.annotations.openWorldHint));
  assert.equal(replies[5].error.code, -32600);
});

test('MCP previews known commands and has no execution path', () => {
  const [, info, ar, en, tab, zoom, stop, help] = run(initialize, ready,
    call(2, 'pilot_capabilities'), preview(3, 'افتح الحاسبة'), preview(4, 'scroll down 3'),
    preview(5, 'next tab'), preview(6, 'zoom out'), preview(7, 'توقف'), preview(8, 'help'));
  for (const message of [info, ar, en, tab, zoom, stop, help]) {
    const result = message.result;
    assert.deepEqual(result.structuredContent, JSON.parse(result.content[0].text));
    assert.equal(result.structuredContent.canExecute, false);
    assert.equal(result.structuredContent.mode, 'preview');
  }
  assert.equal(info.result.structuredContent.screenAccess, false);
  assert.equal(info.result.structuredContent.microphoneAccess, false);
  assert.match(ar.result.structuredContent.guide.ar, /[ء-ي]/);
  assert.match(ar.result.structuredContent.summary.en, /calculator/iu);
  assert.deepEqual(ar.result.structuredContent.action, { type: 'open', target: 'calculator' });
  assert.deepEqual(en.result.structuredContent.action, { type: 'scroll', direction: 'down', amount: 3 });
  assert.deepEqual(tab.result.structuredContent.action, { type: 'tab', direction: 'next' });
  assert.deepEqual(zoom.result.structuredContent.action, { type: 'zoom', direction: 'out' });
  assert.equal(stop.result.structuredContent.status, 'stop');
  assert.equal(help.result.structuredContent.status, 'help');
});

test('MCP never returns dictated text, unknown command text or invalid argument contents', () => {
  const replies = run(initialize, ready, preview(2, 'اكتب سرّي-314159'),
    preview(3, 'type key-314159'), preview(4, 'weird-314159'),
    call(5, 'pilot_preview', { text: 'افتح الحاسبة', execute: '314159' }));
  assert.doesNotMatch(JSON.stringify(replies), /314159/);
  for (const r of replies.slice(1, 3)) {
    const data = r.result.structuredContent;
    assert.equal(data.canExecute, false);
    assert.deepEqual(data.action, { type: 'type', redacted: true });
    assert.equal(data.guide, undefined);
    assert.equal(data.summary, undefined);
  }
  assert.equal(replies[3].result.structuredContent.status, 'blocked');
  assert.equal(replies[4].error.code, -32602);
});

test('MCP rejects malformed messages, unknown tools and oversize input, then recovers', () => {
  const replies = run('{bad', [], rpc(0, 'initialize', {}), initialize, ready,
    rpc(2, 'unknown'), call(3, 'pilot_execute', {}), preview(4, 42), preview(5, ' '),
    preview(6, 'a'.repeat(513)), preview(7, 'help\nstop'),
    call(8, 'pilot_capabilities', { debug: true }), 'x'.repeat(131072), rpc('ok', 'ping'));
  assert.deepEqual(replies.map(r => r.error?.code), [
    -32700, -32600, -32602, undefined, -32601, -32602, -32602, -32602,
    -32602, -32602, -32602, -32600, undefined
  ]);
  assert.deepEqual(replies.at(-1), { jsonrpc: '2.0', id: 'ok', result: {} });
});
