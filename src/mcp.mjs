// The MCP transport owns no device adapters or execution handles.
import { once } from 'node:events';
import { planCommand } from './core.mjs';
import { previewSequence } from './sequence.mjs';

const MAX_LINE = 16 * 1024;
const MAX_TEXT = 512;
const MAX_STEPS = 5;
const MAX_PLAN = (MAX_TEXT + 2) * MAX_STEPS; // Optional CRLF after every step.
const annotations = {
  readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false
};
const tools = [
  {
    name: 'pilot_capabilities',
    description: 'List this local preview server’s supported commands and limits.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations
  },
  {
    name: 'pilot_preview',
    description: 'Preview one Arabic or English command without touching the desktop. Do not submit secrets.',
    inputSchema: {
      type: 'object',
      properties: { text: { type: 'string', minLength: 1, maxLength: MAX_TEXT } },
      required: ['text'], additionalProperties: false
    },
    annotations
  },
  {
    name: 'pilot_plan',
    description: 'Preview one to five Arabic or English commands, one per line. A rejected line blocks the entire plan. Never include secrets.',
    inputSchema: {
      type: 'object',
      properties: { text: { type: 'string', minLength: 1, maxLength: MAX_PLAN } },
      required: ['text'], additionalProperties: false
    },
    annotations
  }
];

const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const error = (id, code, message) => ({ jsonrpc: '2.0', id, error: { code, message } });
const output = (id, result) => ({ jsonrpc: '2.0', id, result });
const toolOutput = (id, data) => output(id, {
  content: [{ type: 'text', text: JSON.stringify(data) }], structuredContent: data
});

// Never serialize a raw plan. The parser may retain user text in multiple fields.
function safePreview({ action, status, summary, guide }) {
  let safeAction = null;
  if (status === 'ready' && action) {
    switch (action.type) {
      case 'scroll': safeAction = { type: 'scroll', direction: action.direction, amount: action.amount }; break;
      case 'tab': case 'zoom': safeAction = { type: action.type, direction: action.direction }; break;
      case 'open': safeAction = { type: 'open', target: action.target }; break;
      case 'type': safeAction = { type: 'type', redacted: true }; break;
    }
  }
  const result = { mode: 'preview', status, action: safeAction, canExecute: false };
  if (safeAction && !safeAction.redacted) Object.assign(result, { summary, guide });
  return result;
}

function safeSequence(text) {
  const { status, steps, line, reason } = previewSequence(text);
  const result = { mode: 'preview', canExecute: false, status, steps: [] };
  if (status !== 'ready') return { ...result, line, reason };
  result.steps = steps.map(({ plan }) => safePreview(plan));
  return result;
}

function callTool(id, params) {
  const invalid = () => error(id, -32602, 'Invalid tool name or arguments');
  const args = params.arguments === undefined ? {} : params.arguments;
  if (!isRecord(args)) return invalid();
  if (params.name === 'pilot_capabilities' && Object.keys(args).length === 0) {
    return toolOutput(id, {
      mode: 'preview', languages: ['ar', 'en'], canExecute: false,
      screenAccess: false, microphoneAccess: false, maxTextLength: MAX_TEXT,
      maxPlanSteps: MAX_STEPS, maxPlanLength: MAX_PLAN,
      commands: ['open', 'scroll', 'tab', 'zoom', 'type', 'help', 'stop'],
      examples: ['افتح الحاسبة', 'scroll down 3']
    });
  }
  if (Object.keys(args).length !== 1 || typeof args.text !== 'string') return invalid();
  if (params.name === 'pilot_plan') {
    if (!args.text.length || args.text.length > MAX_PLAN) return invalid();
    return toolOutput(id, safeSequence(args.text));
  }
  if (params.name !== 'pilot_preview' || !args.text.trim() || args.text.length > MAX_TEXT ||
      /[\u0000-\u001f\u007f\u2028\u2029]/u.test(args.text)) return invalid();
  return toolOutput(id, safePreview(planCommand(args.text)));
}

let phase = 'initial';
function handle(request) {
  if (!isRecord(request) || request.jsonrpc !== '2.0' || typeof request.method !== 'string') {
    return error(null, -32600, 'Invalid request');
  }
  const { method, id, params = {} } = request;
  if (id === undefined) {
    if (method === 'notifications/initialized' && phase === 'negotiated' && isRecord(params)) {
      phase = 'ready';
    }
    return;
  }
  if (typeof id !== 'string' && !Number.isSafeInteger(id)) return error(null, -32600, 'Invalid id');
  if (!isRecord(params)) return error(id, -32602, 'Expected named parameters');
  if (method === 'ping') return output(id, {});
  if (method === 'initialize') {
    if (phase !== 'initial') return error(id, -32600, 'Already initialized');
    if (typeof params.protocolVersion !== 'string' || !isRecord(params.capabilities) ||
        typeof params.clientInfo?.name !== 'string' || typeof params.clientInfo?.version !== 'string') {
      return error(id, -32602, 'Invalid initialization parameters');
    }
    phase = 'negotiated';
    return output(id, {
      protocolVersion: '2025-06-18',
      capabilities: { tools: { listChanged: false } },
      serverInfo: { name: 'ghayl-pilot', version: '1.2.0-rc.1' },
      instructions: 'Read-only previews. No desktop actions or input capture.'
    });
  }
  if (phase !== 'ready') return error(id, -32002, 'Complete initialization first');
  if (method === 'tools/list') return output(id, { tools });
  if (method === 'tools/call') return callTool(id, params);
  return error(id, -32601, 'Method not found');
}

const decoder = new TextDecoder('utf-8', { fatal: true });
function parseFrame(bytes) {
  let request;
  try { request = JSON.parse(decoder.decode(bytes)); }
  catch { return error(null, -32700, 'Invalid UTF-8 or JSON'); }
  try { return handle(request); }
  catch { return error(request?.id ?? null, -32603, 'Internal error'); }
}

// Keep bounded memory even if a sender never terminates a line. After an
// oversized message, discard its entire tail before reading another request.
async function serve() {
  const frame = Buffer.alloc(MAX_LINE);
  let length = 0;
  let overflow = false;
  for await (const chunk of process.stdin) {
    for (const byte of chunk) {
      if (byte !== 10) {
        if (length < MAX_LINE) frame[length++] = byte;
        else overflow = true;
        continue;
      }
      const reply = overflow ? error(null, -32600, 'Frame exceeds 16 KiB') :
        parseFrame(frame.subarray(0, length));
      frame.fill(0, 0, length);
      length = 0;
      overflow = false;
      if (reply && !process.stdout.write(JSON.stringify(reply) + '\n')) {
        await once(process.stdout, 'drain');
      }
    }
  }
}

process.stdout.on('error', (err) => process.exit(err.code === 'EPIPE' ? 0 : 1));
serve().catch(() => { process.exitCode = 1; });
