import { NextResponse } from 'next/server';
import { AGENT_VOICE } from '@/lib/voice';

const API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
// Models to try, in order. The next one starts when one fails, or alongside it after
// `staggerMs` without an answer. The first good answer wins. Google is often overloaded
// (503, or no answer at all) for a while, so each model gets more than one chance.
// /api/explain-reply asks twice, so two text timeouts must fit in a 60 s function limit.
type Plan = { models: string[]; staggerMs: number; timeoutMs: number };
const TEXT: Plan = {
  models: ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'],
  staggerMs: 5_000,
  timeoutMs: 26_000,
};
const SPEECH: Plan = {
  models: ['gemini-3.8-flash-tts', 'gemini-3.1-flash-tts-preview', 'gemini-3.8-flash-tts'],
  staggerMs: 12_000,
  timeoutMs: 50_000,
};
const RETRY_STATUSES = [429, 500, 503];
const RETRY_DELAY_MS = 1000; // overload often hits both models at once and passes quickly

/** Gemini failed or answered with something unusable. Routes turn it into a 502. */
export class GeminiError extends Error {}

type Part = {
  text?: string;
  thought?: boolean;
  inlineData?: { mimeType?: string; data?: string };
};

type Answer = { parts: Part[] } | { error: GeminiError; canRetry: boolean };

// Never rejects, so an attempt that lost the race cannot become an unhandled rejection.
async function ask(model: string, apiKey: string, body: object, signal: AbortSignal): Promise<Answer> {
  const fail = (message: string, canRetry = false) => ({
    error: new GeminiError(`${model} ${message}`),
    canRetry,
  });
  let response: Response;
  let data;
  try {
    response = await fetch(`${API_BASE}/${model}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify(body),
      signal,
    });
    data = await response.json();
  } catch (error) {
    return fail(`request failed: ${error instanceof Error ? error.name : 'unknown'}`);
  }
  if (!response.ok) {
    // Only the status: Google's error message can repeat the API key.
    return fail(
      `returned ${response.status} ${data?.error?.status ?? ''}`,
      RETRY_STATUSES.includes(response.status),
    );
  }

  // Anything but STOP means blocked or cut short, and half an instruction is unsafe.
  const candidate = data?.candidates?.[0];
  if (candidate?.finishReason !== 'STOP' || !Array.isArray(candidate.content?.parts)) {
    const reason = data?.promptFeedback?.blockReason ?? candidate?.finishReason ?? 'no candidate';
    return fail(`gave no complete answer: ${reason}`);
  }
  return { parts: candidate.content.parts };
}

const sleep = (ms: number) => new Promise<null>((resolve) => setTimeout(resolve, ms, null));

async function generate({ models, staggerMs, timeoutMs }: Plan, body: object): Promise<Part[]> {
  const apiKey = process.env.GOOGLE_API_KEY;
  if (!apiKey) throw new Error('GOOGLE_API_KEY is not set');

  const finished = new AbortController();
  const signal = AbortSignal.any([finished.signal, AbortSignal.timeout(timeoutMs)]);
  const running = new Map<number, Promise<{ id: number; answer: Answer }>>();
  let started = 0;
  try {
    for (;;) {
      if (started < models.length) {
        const id = started++;
        running.set(id, ask(models[id], apiKey, body, signal).then((answer) => ({ id, answer })));
      }
      const settled = await Promise.race([
        ...running.values(),
        ...(started < models.length ? [sleep(staggerMs)] : []),
      ]);
      if (!settled) continue; // slow: start the next model alongside it

      const { id, answer } = settled;
      running.delete(id);
      if ('parts' in answer) return answer.parts;
      const isLast = started >= models.length && running.size === 0;
      if (!answer.canRetry || isLast) throw answer.error;
      if (started < models.length) await sleep(RETRY_DELAY_MS);
    }
  } finally {
    finished.abort();
  }
}

/** Asks for JSON matching `schema`. The caller still has to validate the result. */
export async function generateJson(system: string, input: string, schema: object): Promise<unknown> {
  const parts = await generate(
    TEXT,
    {
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts: [{ text: input }] }],
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: schema,
        thinkingConfig: { thinkingLevel: 'low' },
      },
    },
  );
  const text = parts.filter((part) => !part.thought).map((part) => part.text ?? '').join('');
  try {
    return JSON.parse(text);
  } catch {
    throw new GeminiError('answer was not valid JSON');
  }
}

/** Speaks `text` and returns a WAV file. */
export async function generateSpeech(text: string): Promise<Buffer<ArrayBuffer>> {
  const parts = await generate(
    SPEECH,
    {
      contents: [{ role: 'user', parts: [{ text }] }],
      generationConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: AGENT_VOICE } } },
      },
    },
  );
  const audio = parts.find((part) => part.inlineData?.data)?.inlineData;
  const mimeType = audio?.mimeType ?? '';
  const bytes = Buffer.from(audio?.data ?? '', 'base64');
  // The 3.8 model answers with a finished WAV file, the 3.1 one with raw PCM.
  if (/^audio\/(x-)?wav\b/i.test(mimeType) && bytes.toString('latin1', 0, 4) === 'RIFF') return bytes;
  const sampleRate = Number(/^audio\/l16\b.*rate=(\d+)/i.exec(mimeType)?.[1]);
  if (!sampleRate) throw new GeminiError(`no usable audio in the answer (${mimeType || 'none'})`);
  return pcmToWav(bytes, sampleRate);
}

// 16-bit mono PCM behind the standard 44-byte header.
function pcmToWav(pcm: Buffer, sampleRate: number): Buffer<ArrayBuffer> {
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write('WAVEfmt ', 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

export function badRequest(error: string) {
  return NextResponse.json({ error }, { status: 400 });
}

/** 502 with `userMessage` when Gemini is at fault, 500 for anything else. */
export function failure(error: unknown, userMessage: string) {
  if (error instanceof GeminiError) {
    console.error('Gemini error:', error.message);
    return NextResponse.json({ error: userMessage }, { status: 502 });
  }
  console.error('Internal error:', error);
  return NextResponse.json(
    { error: error instanceof Error ? error.message : 'Internal error' },
    { status: 500 },
  );
}
