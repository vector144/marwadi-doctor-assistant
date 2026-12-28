'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Languages, Loader2, RotateCw, Square, TriangleAlert, Volume2 } from 'lucide-react';
import {
  MAX_REPLY_CHARS,
  type Bilingual,
  type DoctorReplyExplanation,
} from '@/lib/patient-note';
import { focusRing, plainButton, type Lang } from './noteText';
import { postJson } from './postJson';

const T = {
  heading: { hi: 'मरीज़ को जवाब', en: 'Reply to the patient' },
  label: {
    hi: 'मरीज़ को क्या करना है, हिंदी या अंग्रेज़ी में लिखें',
    en: 'Write what the patient should do, in Hindi or English',
  },
  tooLong: {
    hi: `जवाब बहुत लंबा है। ${MAX_REPLY_CHARS} अक्षर तक लिखें।`,
    en: `The reply is too long. Keep it under ${MAX_REPLY_CHARS} characters.`,
  },
  explain: { hi: 'मारवाड़ी में समझाएँ', en: 'Explain in Marwadi' },
  explaining: { hi: 'मारवाड़ी में लिखा जा रहा है…', en: 'Writing it in Marwadi…' },
  explainFailed: { hi: 'मारवाड़ी में नहीं लिख पाए।', en: 'Could not write it in Marwadi.' },
  marwadi: { hi: 'मरीज़ यह सुनेगा (मारवाड़ी)', en: 'What the patient will hear (Marwadi)' },
  back: {
    hi: 'मरीज़ जो सुनेगा, उसका वापस अनुवाद',
    en: 'What the patient will hear, translated back',
  },
  missing: {
    hi: 'ये नंबर मारवाड़ी में नहीं मिले, दवा की मात्रा जाँचें:',
    en: 'These numbers are missing from the Marwadi. Check the doses:',
  },
  checkFirst: {
    hi: 'सुनाने से पहले अनुवाद जाँच लें।',
    en: 'Check the translation before playing it.',
  },
  checked: { hi: 'मैंने जाँच लिया', en: 'I checked it' },
  play: { hi: 'मरीज़ को सुनाएँ', en: 'Play to patient' },
  playAgain: { hi: 'फिर से सुनाएँ', en: 'Play again' },
  preparing: { hi: 'आवाज़ बन रही है…', en: 'Preparing the voice…' },
  stop: { hi: 'रोकें', en: 'Stop' },
  playFailed: { hi: 'आवाज़ नहीं चल पाई।', en: 'Could not play the voice.' },
  retry: { hi: 'फिर से कोशिश करें', en: 'Try again' },
} satisfies Record<string, Bilingual>;

type AudioState = 'none' | 'loading' | 'playing' | 'ready';

const mainButton = `inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-primary px-5 text-lg font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50 ${focusRing}`;

const messageOf = (err: unknown) => (err instanceof Error ? err.message : 'Unknown error');

export function DoctorReply({ lang }: { lang: Lang }) {
  const [reply, setReply] = useState('');
  const [explanation, setExplanation] = useState<DoctorReplyExplanation | null>(null);
  const [isExplaining, setIsExplaining] = useState(false);
  const [isChecked, setIsChecked] = useState(false);
  const [audioState, setAudioState] = useState<AudioState>('none');
  const [error, setError] = useState<{ title: Bilingual; detail: string } | null>(null);

  // At most one request runs at a time; starting over aborts it, so a stale answer is never shown.
  const requestRef = useRef<AbortController | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const dropRequestAndAudio = () => {
    requestRef.current?.abort();
    if (audioRef.current) {
      audioRef.current.onpause = null; // the event comes late and would undo the reset
      audioRef.current.pause();
      URL.revokeObjectURL(audioRef.current.src);
      audioRef.current = null;
    }
  };
  useEffect(() => dropRequestAndAudio, []);

  const reset = () => {
    dropRequestAndAudio();
    setExplanation(null);
    setIsExplaining(false);
    setIsChecked(false);
    setAudioState('none');
    setError(null);
  };

  const handleExplain = async () => {
    reset();
    const request = new AbortController();
    requestRef.current = request;
    setIsExplaining(true);
    try {
      const response = await postJson(
        '/api/explain-reply',
        { reply: reply.trim() },
        request.signal,
      );
      const data = (await response.json()) as { explanation: DoctorReplyExplanation };
      if (request.signal.aborted) return;
      setExplanation(data.explanation);
    } catch (err) {
      if (request.signal.aborted) return;
      setError({ title: T.explainFailed, detail: messageOf(err) });
    }
    setIsExplaining(false);
  };

  const handlePlay = async () => {
    if (!explanation) return;
    setError(null);
    const request = new AbortController();
    requestRef.current = request;
    try {
      if (!audioRef.current) {
        setAudioState('loading');
        const response = await postJson(
          '/api/speak-marwadi',
          { text: explanation.marwadi },
          request.signal,
        );
        const blob = await response.blob();
        if (request.signal.aborted) return;
        const audio = new Audio(URL.createObjectURL(blob));
        audio.onplay = () => setAudioState('playing');
        audio.onpause = () => setAudioState('ready'); // also fires at the end
        audioRef.current = audio;
      }
      audioRef.current.currentTime = 0;
      await audioRef.current.play();
    } catch (err) {
      if (request.signal.aborted) return;
      setAudioState(audioRef.current ? 'ready' : 'none');
      setError({ title: T.playFailed, detail: messageOf(err) });
    }
  };

  const isTooLong = reply.trim().length > MAX_REPLY_CHARS;

  return (
    <section
      lang={lang}
      aria-labelledby="reply-heading"
      className="space-y-4 rounded-md border border-border bg-card p-4 text-lg leading-relaxed text-card-foreground sm:p-6 print:hidden"
    >
      <h2 id="reply-heading" className="text-xl font-bold">
        {T.heading[lang]}
      </h2>
      <div>
        <label htmlFor="doctor-reply" className="mb-1 block text-base font-medium">
          {T.label[lang]}
        </label>
        <textarea
          id="doctor-reply"
          rows={4}
          value={reply}
          onChange={(event) => {
            setReply(event.target.value);
            reset();
          }}
          aria-invalid={isTooLong}
          aria-describedby={isTooLong ? 'reply-too-long' : undefined}
          className={`block w-full rounded-md border border-foreground/50 bg-background p-3 text-lg leading-relaxed ${focusRing}`}
        />
        {isTooLong && (
          <p id="reply-too-long" role="alert" className="mt-1 text-base font-semibold">
            {T.tooLong[lang]} ({reply.trim().length})
          </p>
        )}
      </div>

      {!explanation && (
        <button
          type="button"
          className={mainButton}
          disabled={!reply.trim() || isTooLong || isExplaining}
          onClick={handleExplain}
        >
          {isExplaining ? (
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
          ) : (
            <Languages className="h-5 w-5" aria-hidden="true" />
          )}
          {T.explain[lang]}
        </button>
      )}

      {explanation && (
        <>
          <div className="grid gap-5 md:grid-cols-2">
            <div className="min-w-0">
              <h3 className="text-base font-semibold">{T.marwadi[lang]}</h3>
              <p lang="hi" className="mt-1 whitespace-pre-wrap break-words text-2xl leading-relaxed">
                {explanation.marwadi}
              </p>
            </div>
            <div className="min-w-0 border-t border-border pt-4 md:border-l md:border-t-0 md:pl-5 md:pt-0">
              <h3 className="text-base font-semibold">{T.back[lang]}</h3>
              <p className="mt-1 whitespace-pre-wrap break-words">
                {explanation.backTranslation[lang]}
              </p>
            </div>
          </div>

          {explanation.missingNumbers.length > 0 && (
            <div
              role="alert"
              className="flex gap-3 rounded-md border-2 border-red-700 bg-red-50 p-4 font-semibold text-red-900"
            >
              <TriangleAlert className="mt-1 h-6 w-6 shrink-0" aria-hidden="true" />
              <p>
                {T.missing[lang]}{' '}
                <span className="text-xl font-bold">{explanation.missingNumbers.join(', ')}</span>
              </p>
            </div>
          )}

          {!isChecked ? (
            <div className="space-y-2">
              <p>{T.checkFirst[lang]}</p>
              <button type="button" className={mainButton} onClick={() => setIsChecked(true)}>
                <Check className="h-5 w-5" aria-hidden="true" />
                {T.checked[lang]}
              </button>
            </div>
          ) : audioState === 'playing' ? (
            <button
              type="button"
              className={mainButton}
              onClick={() => audioRef.current?.pause()}
            >
              <Square className="h-5 w-5" aria-hidden="true" />
              {T.stop[lang]}
            </button>
          ) : (
            <button
              type="button"
              autoFocus
              className={mainButton}
              disabled={audioState === 'loading'}
              onClick={handlePlay}
            >
              {audioState === 'loading' ? (
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              ) : (
                <Volume2 className="h-5 w-5" aria-hidden="true" />
              )}
              {(audioState === 'ready' ? T.playAgain : T.play)[lang]}
            </button>
          )}
        </>
      )}

      <p role="status" className="text-base font-medium empty:hidden">
        {isExplaining && T.explaining[lang]}
        {audioState === 'loading' && T.preparing[lang]}
      </p>

      {error && (
        <div role="alert" className="flex flex-wrap items-center gap-3">
          <p>
            <strong>{error.title[lang]}</strong>{' '}
            <span lang="en" className="text-base">
              {error.detail}
            </span>
          </p>
          <button
            type="button"
            className={plainButton}
            onClick={explanation ? handlePlay : handleExplain}
          >
            <RotateCw className="h-5 w-5" aria-hidden="true" />
            {T.retry[lang]}
          </button>
        </div>
      )}
    </section>
  );
}
