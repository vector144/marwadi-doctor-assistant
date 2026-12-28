'use client';

import {
  ChevronDown,
  ClipboardPen,
  Loader2,
  MessageCircleQuestion,
  Mic,
  Phone,
  Speech,
  TriangleAlert,
} from 'lucide-react';
import { ClinicBoard } from './clinic/ClinicBoard';
import { mukta } from './clinic/font';
import { ModelSelect } from './ModelSelect';
import { ThinkingLevelChoice } from './ThinkingLevelChoice';
import {
  MODEL_OPTIONS,
  supportsThinkingLevel,
  type SupportedModel,
  type ThinkingLevel,
} from '@/lib/gemini-live-models';

type QuickstartPreCallCardProps = {
  isLoading: boolean;
  error: string | null;
  onStartConversation: () => void;
  model: SupportedModel;
  onModelChange: (model: SupportedModel) => void;
  thinkingLevel: ThinkingLevel | undefined;
  onThinkingLevelChange: (level: ThinkingLevel | undefined) => void;
};

const STEPS = [
  { icon: Speech, hi: 'आप बोलो', en: 'You speak' },
  { icon: MessageCircleQuestion, hi: 'धापू पूछैला', en: 'It asks' },
  { icon: ClipboardPen, hi: 'डॉक्टर नै पर्चो', en: 'Doctor gets your note' },
];

export function QuickstartPreCallCard({
  isLoading,
  error,
  onStartConversation,
  model,
  onModelChange,
  thinkingLevel,
  onThinkingLevelChange,
}: QuickstartPreCallCardProps) {
  return (
    // Wider than the parent by its px-4, so the wall reaches both edges.
    <div
      className={`clinic-start ${mukta.variable} flex min-h-0 w-[calc(100%+2rem)] flex-1 flex-col text-center`}
    >
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <div className="flex flex-[1_0_auto] flex-col items-center justify-center gap-4 px-4 py-4 sm:gap-6 sm:py-6">
          <ClinicBoard />

          <div>
            <h2 lang="hi" className="text-2xl font-extrabold leading-snug sm:text-3xl sm:leading-snug">
              आपरी तकलीफ बताओ सा
            </h2>
            <p className="text-base sm:text-lg">Tell us what is troubling you</p>
          </div>

          <ol className="grid w-full max-w-2xl grid-cols-3 gap-2 sm:gap-6">
            {STEPS.map(({ icon: Icon, hi, en }) => (
              <li key={en} className="flex flex-col items-center">
                <Icon
                  className="mb-1 h-11 w-11 text-primary sm:h-14 sm:w-14"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span lang="hi" className="text-lg font-extrabold leading-snug sm:text-2xl">
                  {hi}
                </span>
                <span className="text-sm leading-snug sm:text-base">{en}</span>
              </li>
            ))}
          </ol>
        </div>

        <div className="clinic-band clinic-stripe flex shrink-0 flex-col items-center gap-3 px-4 pb-1 pt-5">
          <button
            type="button"
            onClick={onStartConversation}
            disabled={isLoading}
            className="flex min-h-24 w-full max-w-xl items-center justify-center gap-5 rounded-xl bg-primary px-5 py-3 text-primary-foreground transition-colors hover:bg-[hsl(157_64%_15%)] focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-4 disabled:cursor-wait"
            aria-label={
              isLoading
                ? 'Starting conversation with AI agent'
                : 'Start conversation with AI agent'
            }
          >
            <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-primary-foreground text-primary">
              {isLoading ? (
                <Loader2 className="h-9 w-9 animate-spin" aria-hidden="true" />
              ) : (
                <Mic className="h-9 w-9" strokeWidth={2.25} aria-hidden="true" />
              )}
            </span>
            <span className="flex flex-col text-left">
              <span lang="hi" className="text-3xl font-extrabold leading-tight sm:text-4xl sm:leading-tight">
                {isLoading ? 'थोड़ो रुको सा…' : 'बात शुरू करो'}
              </span>
              <span className="text-lg font-semibold leading-tight">
                {isLoading ? 'Connecting, please wait' : 'Start talking'}
              </span>
            </span>
          </button>

          {error && (
            <p
              role="alert"
              className="flex w-full max-w-xl items-start gap-3 rounded-lg border-2 border-foreground bg-card px-4 py-3 text-left text-base"
            >
              <TriangleAlert className="mt-0.5 h-6 w-6 shrink-0" aria-hidden="true" />
              <span>
                <strong lang="hi" className="block text-lg">
                  बात शुरू नहीं हो पाई। फिर से कोशिश करें।
                </strong>
                {error}
              </span>
            </p>
          )}

          <a
            href="tel:108"
            className="inline-flex min-h-11 items-center gap-2 rounded-md border-2 border-destructive bg-card px-4 text-base font-extrabold text-destructive focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            <Phone className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>
              <span lang="hi">इमरजेंसी में 108 पर फ़ोन करो</span> · Call 108
            </span>
          </a>

          <div className="max-w-2xl space-y-1 text-sm leading-snug sm:text-base sm:leading-snug">
            <p className="font-semibold">
              <span lang="hi">यह AI सहायक है, डॉक्टर नहीं।</span> This is an AI assistant, not a
              doctor.
            </p>
            <p>
              <span lang="hi">
                आपकी बात Google और Agora की AI सेवाओं में जाती है। डेमो में असली जानकारी न दें।
              </span>{' '}
              What you say is processed by Google and Agora AI services. Use made-up details in
              demos.
            </p>
          </div>

          <details
            className="group w-full max-w-md text-left"
            onToggle={(event) => {
              if (event.currentTarget.open) {
                event.currentTarget.scrollIntoView({ block: 'nearest' });
              }
            }}
          >
            <summary className="mx-auto flex min-h-11 w-fit cursor-pointer list-none items-center gap-1 rounded-md px-3 text-sm font-semibold underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 [&::-webkit-details-marker]:hidden">
              Staff settings
              <ChevronDown
                className="h-4 w-4 transition-transform group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>
            <div className="staff-panel mb-2 rounded-lg p-4">
              <ModelSelect
                label="Model"
                options={MODEL_OPTIONS}
                value={model}
                onChange={onModelChange}
                disabled={isLoading}
              />
              {/* Plain Gemini 3.8 Live has no thinking level, so the slider is hidden. */}
              {supportsThinkingLevel(model) && (
                <ThinkingLevelChoice
                  thinkingLevel={thinkingLevel}
                  onThinkingLevelChange={onThinkingLevelChange}
                  disabled={isLoading}
                />
              )}
            </div>
          </details>
        </div>
      </div>

      {/* Keeps the page's fixed Agora credit clear of everything above. */}
      <div className="clinic-band h-14 shrink-0 md:h-[4.5rem]" />
    </div>
  );
}
