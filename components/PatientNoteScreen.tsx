'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Copy, Loader2, Plus, Printer, RotateCw } from 'lucide-react';
import { findEmergencySigns } from '@/lib/emergency-signs';
import {
  MAX_TRANSCRIPT_TURNS,
  type Bilingual,
  type PatientNote,
  type TranscriptTurn,
} from '@/lib/patient-note';
import { DoctorReply } from './DoctorReply';
import { focusRing, mergeDangerSigns, noteToText, plainButton, type Lang } from './noteText';
import { PatientNoteSheet } from './PatientNoteSheet';
import { postJson } from './postJson';

const T = {
  writing: { hi: 'पर्चा बन रहा है…', en: 'Writing the note…' },
  failed: {
    hi: 'पर्चा नहीं बन पाया। बातचीत अभी यहीं है, नई कॉल की ज़रूरत नहीं।',
    en: 'The note could not be written. The conversation is still here, so no new call is needed.',
  },
  retry: { hi: 'फिर से कोशिश करें', en: 'Try again' },
  copy: { hi: 'कॉपी करें', en: 'Copy' },
  copied: { hi: 'पर्चा कॉपी हो गया', en: 'Note copied' },
  copyFailed: { hi: 'कॉपी नहीं हो पाया', en: 'Could not copy' },
  print: { hi: 'प्रिंट करें', en: 'Print' },
  newPatient: { hi: 'नया मरीज़', en: 'New patient' },
  confirmTitle: { hi: 'यह पर्चा मिट जाएगा', en: 'This note will be erased' },
  confirmBody: {
    hi: 'पर्चा और बातचीत कहीं सेव नहीं हैं। ज़रूरत हो तो पहले प्रिंट या कॉपी कर लें।',
    en: 'The note and the conversation are not saved anywhere. Print or copy the note first if you need it.',
  },
  keep: { hi: 'पर्चा रखें', en: 'Keep this note' },
  erase: { hi: 'मिटाएँ, नया मरीज़', en: 'Erase and start new' },
  conversation: { hi: 'पूरी बातचीत', en: 'Full conversation' },
  longCall: {
    hi: 'कॉल लंबी थी, इसलिए शुरू का हिस्सा पर्चे में नहीं हो सकता है।',
    en: 'This was a long call, so its beginning may be missing from the note.',
  },
  patient: { hi: 'मरीज़', en: 'Patient' },
  assistant: { hi: 'सहायक', en: 'Assistant' },
} satisfies Record<string, Bilingual>;

type PatientNoteScreenProps = {
  transcript: TranscriptTurn[];
  endedAt: Date;
  onNewPatient: () => void;
};

export function PatientNoteScreen({ transcript, endedAt, onNewPatient }: PatientNoteScreenProps) {
  const [lang, setLang] = useState<Lang>('hi');
  const [note, setNote] = useState<PatientNote | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [copyStatus, setCopyStatus] = useState<Bilingual | null>(null);
  const confirmRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    // The timer keeps StrictMode's simulated unmount from sending the request twice.
    const timer = setTimeout(async () => {
      try {
        const response = await postJson('/api/patient-note', { transcript }, controller.signal);
        const data = (await response.json()) as { note: PatientNote };
        if (!controller.signal.aborted) setNote(data.note);
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(err instanceof Error ? err.message : 'Unknown error');
        }
      }
    }, 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [transcript, attempt]);

  // Worked out in the browser, so danger signs show even while the note loads or if it fails.
  const callSigns = useMemo(
    () =>
      findEmergencySigns(
        transcript.filter((turn) => turn.speaker === 'patient').map((turn) => turn.text),
      ).map((sign) => sign.label),
    [transcript],
  );
  const dangerSigns = useMemo(() => mergeDangerSigns(note, callSigns), [note, callSigns]);

  const handleCopy = async () => {
    if (!note) return;
    try {
      await navigator.clipboard.writeText(noteToText(note, dangerSigns, endedAt, lang));
      setCopyStatus(T.copied);
    } catch {
      setCopyStatus(T.copyFailed);
    }
  };

  return (
    <div className="min-h-dvh bg-background text-foreground print:min-h-0">
      <div className="mx-auto max-w-4xl space-y-5 px-3 py-4 sm:px-6 print:max-w-none print:p-0">
        <div lang={lang} className="flex flex-wrap items-center gap-2 print:hidden">
          <div
            role="group"
            aria-label="भाषा · Language"
            className="mr-auto flex overflow-hidden rounded-md border border-foreground/40"
          >
            {(['hi', 'en'] as const).map((option) => (
              <button
                key={option}
                type="button"
                lang={option}
                aria-pressed={lang === option}
                onClick={() => {
                  setLang(option);
                  setCopyStatus(null);
                }}
                className={`min-h-11 px-4 text-base font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-current ${
                  lang === option ? 'bg-primary text-primary-foreground' : 'bg-card hover:bg-muted'
                }`}
              >
                {option === 'hi' ? 'हिंदी' : 'English'}
              </button>
            ))}
          </div>
          <button type="button" className={plainButton} disabled={!note} onClick={handleCopy}>
            <Copy className="h-5 w-5" aria-hidden="true" />
            {T.copy[lang]}
          </button>
          <button
            type="button"
            className={plainButton}
            disabled={!note}
            onClick={() => window.print()}
          >
            <Printer className="h-5 w-5" aria-hidden="true" />
            {T.print[lang]}
          </button>
          <button
            type="button"
            className={plainButton}
            onClick={() => confirmRef.current?.showModal()}
          >
            <Plus className="h-5 w-5" aria-hidden="true" />
            {T.newPatient[lang]}
          </button>
          <p role="status" className="w-full text-right text-base font-medium empty:hidden">
            {copyStatus?.[lang]}
          </p>
        </div>

        <PatientNoteSheet note={note} dangerSigns={dangerSigns} endedAt={endedAt} lang={lang}>
          {error ? (
            <div role="alert" className="space-y-3 py-8">
              <p className="text-xl font-bold">{T.failed[lang]}</p>
              <p lang="en" className="text-base text-neutral-700">
                {error}
              </p>
              <button
                type="button"
                className="inline-flex min-h-11 items-center gap-2 rounded-md bg-neutral-900 px-5 text-base font-semibold text-white hover:bg-neutral-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900"
                onClick={() => {
                  setError(null);
                  setAttempt((count) => count + 1);
                }}
              >
                <RotateCw className="h-5 w-5" aria-hidden="true" />
                {T.retry[lang]}
              </button>
            </div>
          ) : (
            <p role="status" className="flex items-center gap-3 py-12 text-xl font-semibold">
              <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
              {T.writing[lang]}
            </p>
          )}
        </PatientNoteSheet>

        <DoctorReply lang={lang} />

        <details
          lang={lang}
          className="rounded-md border border-border bg-card text-card-foreground print:hidden"
        >
          <summary
            className={`min-h-11 cursor-pointer rounded-md px-4 py-2.5 text-lg font-semibold ${focusRing}`}
          >
            {T.conversation[lang]}
          </summary>
          <div className="space-y-3 border-t border-border p-4 text-base leading-relaxed">
            {transcript.length === MAX_TRANSCRIPT_TURNS && <p>{T.longCall[lang]}</p>}
            {transcript.map((turn, index) => (
              <p key={index} className="break-words">
                <strong>{T[turn.speaker][lang]}:</strong> <span lang="hi">{turn.text}</span>
              </p>
            ))}
          </div>
        </details>
      </div>

      <dialog
        ref={confirmRef}
        lang={lang}
        aria-labelledby="new-patient-title"
        className="w-[min(92vw,28rem)] rounded-lg border border-border bg-card p-6 text-card-foreground backdrop:bg-black/60"
      >
        <h2 id="new-patient-title" className="text-xl font-bold">
          {T.confirmTitle[lang]}
        </h2>
        <p className="mt-2 text-base leading-relaxed">{T.confirmBody[lang]}</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <button
            type="button"
            className={plainButton}
            onClick={() => confirmRef.current?.close()}
          >
            {T.keep[lang]}
          </button>
          <button
            type="button"
            className={`inline-flex min-h-11 items-center rounded-md bg-destructive px-4 text-base font-semibold text-destructive-foreground hover:opacity-90 ${focusRing}`}
            onClick={onNewPatient}
          >
            {T.erase[lang]}
          </button>
        </div>
      </dialog>
    </div>
  );
}
