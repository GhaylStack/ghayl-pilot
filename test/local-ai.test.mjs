import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { Readable } from 'node:stream';
import http from 'node:http';
import { crc32, deflateSync } from 'node:zlib';
import { inspectImage, transcribeWav, suggestSteps } from '../src/local-ai.mjs';
import { planCommand } from '../src/core.mjs';

function wav(dataSize = 32000) {
  const audio = Buffer.alloc(44 + dataSize);
  audio.write('RIFF');
  audio.writeUInt32LE(audio.length - 8, 4);
  audio.write('WAVEfmt ', 8);
  audio.writeUInt32LE(16, 16);
  audio.writeUInt16LE(1, 20);
  audio.writeUInt16LE(1, 22);
  audio.writeUInt32LE(16000, 24);
  audio.writeUInt32LE(32000, 28);
  audio.writeUInt16LE(2, 32);
  audio.writeUInt16LE(16, 34);
  audio.write('data', 36);
  audio.writeUInt32LE(dataSize, 40);
  return audio;
}

function chunk(kind, payload = Buffer.alloc(0)) {
  const bytes = Buffer.alloc(payload.length + 12);
  bytes.writeUInt32BE(payload.length);
  bytes.write(kind, 4);
  payload.copy(bytes, 8);
  bytes.writeUInt32BE(crc32(bytes.subarray(4, -4)), bytes.length - 4);
  return bytes;
}

function image(width = 1) {
  const header = Buffer.from('00000001000000010806000000', 'hex');
  header.writeUInt32BE(width);
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', header),
    chunk('tEXt', Buffer.from('notes\0do-not-send')), chunk('IDAT', deflateSync(Buffer.alloc(5))), chunk('IEND'),
  ]);
}

// No listener, DNS or outbound connection in these tests.
function service(t, raw = '{}', statusCode = 200) {
  const calls = [];
  t.mock.method(http, 'request', (options, callback) => {
    const req = new EventEmitter();
    req.end = body => {
      calls.push({ options, body });
      if (raw instanceof Error) return req.emit('error', raw);
      const bytes = Buffer.from(raw);
      const res = Readable.from([bytes.subarray(0, 3), bytes.subarray(3)]);
      res.statusCode = statusCode;
      callback(res);
    };
    return req;
  });
  for (const key of ['GHAYL_VISION_MODEL', 'GHAYL_PLANNER_MODEL']) {
    const previous = process.env[key];
    delete process.env[key];
    t.after(() => {
      if (previous === undefined) delete process.env[key];
      else process.env[key] = previous;
    });
  }
  return calls;
}

test('local speech posts bounded WAV and language to loopback', async t => {
  const calls = service(t, JSON.stringify({text: '  افتح الحاسبة  '}));
  const sample = wav(960000);
  assert.equal(await transcribeWav(sample, 'ar'), 'افتح الحاسبة');
  assert.equal(calls.length, 1);
  const {options, body} = calls[0];
  assert.equal(options.hostname, '127.0.0.1');
  assert.equal(options.port, 8178);
  assert.equal(options.path, '/v1/audio/transcriptions');
  assert.equal(options.method, 'POST');
  assert.ok(options.signal instanceof AbortSignal);
  assert.equal(options.headers['Content-Length'], body.length);
  assert.deepEqual(options.agent.options.proxyEnv, {});
  assert.match(options.headers['Content-Type'], /^multipart\/form-data; boundary=ghayl-/);
  assert.ok(body.includes('name="language"\r\n\r\nar\r\n'));
  assert.ok(body.includes(sample));
});

test('reject malformed audio, noncanonical format and oversized recording before transport', async t => {
  const calls = service(t);
  const stereo = wav();
  stereo.writeUInt16LE(2, 22);
  for (const file of [stereo, wav(0), wav(3), wav(960002), wav().subarray(0, 46), '']) {
    await assert.rejects(transcribeWav(file, 'en'), {code:'INVALID_INPUT'});
  }
  await assert.rejects(transcribeWav(wav(), 'de'), {code:'INVALID_INPUT'});
  assert.equal(calls.length, 0);
});

test('vision sends a single image without metadata and returns guidance as text', async t => {
  const calls = service(t, JSON.stringify({message:{content:'Use the upper tab.'}}));
  assert.equal(await inspectImage(image(), 'Where?', 'en'), 'Use the upper tab.');
  const {options, body} = calls[0];
  assert.equal(options.hostname, '127.0.0.1');
  assert.equal(options.port, 11434);
  assert.equal(options.path, '/api/chat');
  const data = JSON.parse(body);
  assert.equal(data.stream, false);
  assert.equal(data.model, 'qwen2.5vl:3b');
  assert.equal(data.tools, undefined);
  assert.equal(data.messages[1].content, 'Where?');
  assert.equal(data.messages[1].images.length, 1);
  const bytes = Buffer.from(data.messages[1].images[0], 'base64');
  assert.ok(bytes.includes('IDAT'));
  assert.equal(bytes.includes('do-not-send'), false);
  process.env.GHAYL_VISION_MODEL = 'llava:latest';
  await inspectImage(image(), 'أين؟', 'ar');
  assert.equal(JSON.parse(calls[1].body).model, 'llava:latest');
});

test('vision rejects broken or excessive input and non-local model identifiers', async t => {
  const calls = service(t);
  const damaged = image();
  damaged[40] ^= 1;
  for (const file of [null, image(8193), image(0), damaged, image().subarray(0,-12), Buffer.alloc(3145729)]) {
    await assert.rejects(inspectImage(file, '?', 'en'), {code:'INVALID_INPUT'});
  }
  for (const question of [' ', 'a'.repeat(501), 5]) {
    await assert.rejects(inspectImage(image(), question, 'ar'), {code:'INVALID_INPUT'});
  }
  for (const model of ['llava:cloud', 'remote:9b-cloud', 'http://example.test', 'a\nb']) {
    process.env.GHAYL_VISION_MODEL = model;
    await assert.rejects(inspectImage(image(), '?', 'en'), {code:'INVALID_MODEL'});
  }
  assert.equal(calls.length, 0);
});

test('local clients reject redirects with no follow-up or response disclosure', async t => {
  const calls = service(t, 'private info', 307);
  await assert.rejects(transcribeWav(wav(), 'ar'), {code:'UNAVAILABLE'});
  assert.equal(calls.length, 1);
});

test('transport failures do not expose details', async t => {
  service(t, new Error('private info'));
  await assert.rejects(inspectImage(image(), '?', 'ar'), error =>
    error.code === 'UNAVAILABLE' && !error.message.includes('private info'));
});

for (const [name, raw] of [
  ['malformed response', '???'],
  ['excess response bytes', ' '.repeat(66000) + '{"message":{"content":"ok"}}'],
  ['oversize text', JSON.stringify({message:{content:'a'.repeat(4097)}})],
  ['tool requests', JSON.stringify({message:{content:'do it', tool_calls:[{}]}})],
]) {
  test('reject ' + name, async t => {
    service(t, raw);
    await assert.rejects(inspectImage(image(), '?', 'en'), {code:'BAD_RESPONSE'});
  });
}

test('cancelled requests do not send private data', async t => {
  const calls = service(t);
  const signal = AbortSignal.abort();
  await assert.rejects(transcribeWav(wav(), 'ar', signal), {code:'CANCELLED'});
  await assert.rejects(inspectImage(image(), '?', 'en', signal), {code:'CANCELLED'});
  assert.equal(calls.length, 0);
});

test('cancelling an active request aborts the HTTP signal', async t => {
  const controller = new AbortController();
  t.mock.method(http, 'request', options => {
    const req = new EventEmitter();
    req.end = () => {
      options.signal.addEventListener('abort', () => req.emit('error', new Error('abort')), {once:true});
      controller.abort();
    };
    return req;
  });
  await assert.rejects(transcribeWav(wav(), 'ar', controller.signal), {code:'CANCELLED'});
});

function reply(plan, extra = {}) {
  return JSON.stringify({message:{role:'assistant', content:JSON.stringify(plan), ...extra}});
}

for (const [lang, request, steps] of [
  ['ar', 'أبغى أفتح المتصفح وبعدها أروح للتبويب التالي وأكبّر الصفحة', ['افتح المتصفح', 'التبويب التالي', 'كبر الصفحة']],
  ['en', 'Go to Files then Downloads, scroll down two, zoom in and out.',
    ['open files', 'open downloads', 'scroll down 2', 'zoom in', 'zoom out']],
]) {
  test('planner proposes only known single steps in ' + lang, async t => {
    const calls = service(t, reply({status:'ready', steps}));
    assert.deepEqual(await suggestSteps(request, lang), steps);
    assert.equal(calls.length, 1);
    const {options, body} = calls[0];
    assert.equal(options.hostname, '127.0.0.1');
    assert.equal(options.port, 11434);
    assert.equal(options.path, '/api/chat');
    const data = JSON.parse(body);
    assert.equal(data.model, 'qwen2.5:3b');
    assert.equal(data.stream, false);
    assert.equal(data.tools, undefined);
    assert.equal(data.messages[1].content, request);
    assert.equal(data.format.additionalProperties, false);
    assert.equal(data.format.properties.steps.maxItems, 5);
    const choices = data.format.properties.steps.items.enum;
    assert.equal(new Set(choices).size, 30);
    for (const word of choices) {
      const item = planCommand(word);
      assert.ok(item.canExecute);
      assert.ok(['tab','open','zoom','scroll'].includes(item.action.type));
    }
  });
}

test('planner rejects unsafe input and invalid model names before transport', async t => {
  const calls = service(t);
  for (const text of [null,'','A'.repeat(513),'open\nfiles','a\u202eb']) {
    await assert.rejects(suggestSteps(text, 'en'), {code:'INVALID_INPUT'});
  }
  await assert.rejects(suggestSteps('help', 'tr'), {code:'INVALID_INPUT'});
  for (const text of ['help','cancel','اكتب شيئًا','type secret']) {
    await assert.rejects(suggestSteps(text, 'ar'), {code:'UNSUPPORTED'});
  }
  await assert.rejects(suggestSteps('open files', 'en', AbortSignal.abort()), {code:'CANCELLED'});
  process.env.GHAYL_PLANNER_MODEL = 'llama:cloud';
  await assert.rejects(suggestSteps('open files','en'), {code:'INVALID_MODEL'});
  assert.equal(calls.length, 0);
});

test('planner isolates the model selection and verifies recognized commands', async t => {
  const calls = service(t, reply({status:'ready', steps:['open calculator']}));
  process.env.GHAYL_PLANNER_MODEL = 'local-model:2b';
  assert.deepEqual(await suggestSteps('افتح الحاسبة','en'), ['open calculator']);
  assert.equal(JSON.parse(calls[0].body).model, 'local-model:2b');
  await assert.rejects(suggestSteps('open browser','en'), {code:'BAD_RESPONSE'});
});

for (const [name, raw, code = 'BAD_RESPONSE'] of [
  ['unclear intent', reply({status:'ambiguous',steps:[]}), 'AMBIGUOUS'],
  ['unsupported intent', reply({status:'unsupported',steps:[]}), 'UNSUPPORTED'],
  ['a partial answer', reply({status:'unsupported',steps:['zoom in']})],
  ['a blank proposal', reply({status:'ready',steps:[]})],
  ['a non-string command', reply({status:'ready',steps:[{type:'open'}]})],
  ['a sixth step', reply({status:'ready',steps:Array(6).fill('zoom in')})],
  ['an extra field', reply({status:'ready',steps:['open files'], action:'type text'})],
  ['a typing step', reply({status:'ready',steps:['open files','type Hello']})],
  ['a joined command', reply({status:'ready',steps:['zoom in then zoom out']})],
  ['an out-of-range step', reply({status:'ready',steps:['scroll up 99']})],
  ['a tool call', reply({status:'ready',steps:['open files']}, {tool_calls:[{}]})],
  ['unstructured prose', JSON.stringify({message:{content:'Open the browser.'}})],
]) {
  test('planner rejects ' + name, async t => {
    service(t, raw);
    await assert.rejects(suggestSteps('Can you take me there?', 'en'), {code});
  });
}
