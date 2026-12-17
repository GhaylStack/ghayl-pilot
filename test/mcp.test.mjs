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
const plan = (id, text) => call(id, 'pilot_plan', { text });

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
  assert.equal(replies[1].result.serverInfo.version, '1.2.0-rc.1');
  assert.deepEqual(replies[1].result.capabilities, { tools: { listChanged: false } });
  assert.deepEqual(replies[2].result, {});
  assert.equal(replies[3].error.code, -32002);
  const tools = replies[4].result.tools;
  assert.deepEqual(tools.map(t => t.name), ['pilot_capabilities', 'pilot_preview', 'pilot_plan']);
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
  assert.equal(info.result.structuredContent.maxPlanSteps, 5);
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

test('MCP plans 1–5 steps in order, removing all original lines and execution flags', () => {
  const first = 'افتح الحاسبة';
  const multi = [first, 'next tab', 'مرر للأسفل ٣', 'zoom in', 'open files'];
  const [, single, five] = run(initialize, ready, plan(2, first),
    plan(3, multi.map(line => line.padEnd(512)).join('\r\n') + '\r\n'));
  assert.equal(single.result.structuredContent.steps.length, 1);
  const data = five.result.structuredContent;
  assert.deepEqual(JSON.parse(five.result.content[0].text), data);
  assert.equal(data.status, 'ready');
  assert.equal(data.canExecute, false);
  assert.deepEqual(data.steps.map(step => step.action.type), ['open', 'tab', 'scroll', 'zoom', 'open']);
  assert.equal(data.steps[2].action.amount, 3);
  for (const step of data.steps) {
    assert.equal(step.canExecute, false);
    assert.equal(step.mode, 'preview');
    assert.ok(step.guide.ar && step.guide.en);
    assert.equal('text' in step, false);
    assert.equal('plan' in step, false);
  }
  assert.ok(!JSON.stringify(five).includes(first));
});

test('MCP blocks the entire plan at the first invalid line and redacts sensitive input', () => {
  const invalid = [
    ['open files\ntype secret-9148\nzoom out', 2, 'invalid'],
    ['اكتب سرّي-9148', 1, 'invalid'],
    ['open files\n\nopen browser', 2, 'empty'],
    ['scroll up\n' + 'a'.repeat(513), 2, 'too-long'],
    ['zoom in\n'.repeat(6), 6, 'too-many'],
    ['zoom in\nhelp', 2, 'invalid'],
    ['stop', 1, 'invalid']
  ];
  const [, ...messages] = run(initialize, ready, ...invalid.map(([text], i) => plan(i + 2, text)));
  assert.doesNotMatch(JSON.stringify(messages), /9148/);
  assert.equal(messages.length, invalid.length);
  messages.forEach(({ result }, i) => {
    const [, line, reason] = invalid[i];
    assert.deepEqual(result.structuredContent, {
      mode: 'preview', status: 'blocked', canExecute: false, steps: [], line, reason
    });
  });
});

test('MCP rejects malformed plan arguments without changing the session', () => {
  const [, ...replies] = run(initialize, ready, plan(2, ['zoom in']), plan(3, ''),
    plan(4, 'x'.repeat(2571)), call(5, 'pilot_plan', { text: 'zoom in', execute: true }),
    preview(6, 'zoom in\nzoom out'), preview(7, 'next tab'));
  assert.deepEqual(replies.map(r => r.error?.code), [-32602, -32602, -32602, -32602, -32602, undefined]);
  assert.equal(replies.at(-1).result.structuredContent.action.direction, 'next');
});

// Optional interoperability check. Set PILOT_MCP_PYTHON to a Python executable
// with the MCP SDK installed. The Node application has no Python dependency.
if (process.env.PILOT_MCP_PYTHON) {
  test('Python MCP SDK discovers and calls the read-only tools over stdio', () => {
    const script = String.raw`
import asyncio, sys
from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client

async def check():
    server = StdioServerParameters(command=sys.argv[1], args=[sys.argv[2]])
    async with stdio_client(server) as transport, ClientSession(*transport) as client:
        info = await client.initialize()
        assert info.serverInfo.version == "1.2.0-rc.1"
        catalog = await client.list_tools()
        assert {t.name for t in catalog.tools} == {"pilot_capabilities", "pilot_preview", "pilot_plan"}
        caps = await client.call_tool("pilot_capabilities", arguments={})
        assert caps.structuredContent["maxPlanSteps"] == 5
        preview = await client.call_tool("pilot_preview", arguments={"text": "type key-13579"})
        assert "13579" not in preview.model_dump_json()
        plan = await client.call_tool("pilot_plan", arguments={"text": "افتح الحاسبة\nzoom in"})
        assert [s["action"]["type"] for s in plan.structuredContent["steps"]] == ["open", "zoom"]
        assert plan.structuredContent["canExecute"] is False
        blocked = await client.call_tool("pilot_plan", arguments={"text": "zoom out\ntype key-13579"})
        assert blocked.structuredContent["steps"] == []
        assert "13579" not in blocked.model_dump_json()

asyncio.run(check())
`;
    const child = spawnSync(process.env.PILOT_MCP_PYTHON, ['-B', '-X', 'utf8', '-c', script,
      process.execPath, main], { encoding: 'utf8', timeout: 30000 });
    assert.equal(child.error, undefined);
    assert.equal(child.status, 0, child.stderr);
  });
}
