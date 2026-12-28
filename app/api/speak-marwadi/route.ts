import { badRequest, failure, generateSpeech } from '@/lib/server/gemini';
import { limited } from '@/lib/server/limit';

const MAX_SPEECH_CHARS = 3000;

export async function POST(request: Request) {
  const tooMany = limited(request, 'speak-marwadi', 20);
  if (tooMany) return tooMany;
  const body = await request.json().catch(() => null);
  const text = typeof body?.text === 'string' ? body.text.trim() : '';
  if (!text) return badRequest('text is required');
  if (text.length > MAX_SPEECH_CHARS) {
    return badRequest(`text must be at most ${MAX_SPEECH_CHARS} characters`);
  }

  try {
    const wav = await generateSpeech(text);
    return new Response(wav, {
      headers: { 'Content-Type': 'audio/wav', 'Cache-Control': 'no-store' },
    });
  } catch (error) {
    return failure(error, 'Could not make the audio. Please try again.');
  }
}
