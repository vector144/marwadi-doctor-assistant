'use client';

import { useEffect, useMemo, useRef } from 'react';
import { MessageCircle, Stethoscope, UserRound } from 'lucide-react';

type TranscriptMessage = {
  turn_id?: string | number;
  uid: number;
  text?: string;
  createdAt?: number;
};

type QuickstartTranscriptPanelProps = {
  messageList: TranscriptMessage[];
  currentInProgressMessage: TranscriptMessage | null;
  agentUID: string;
};

const EXAMPLES = [
  { hi: 'म्हारो माथो दुखै है', en: 'My head hurts' },
  { hi: 'म्हनै ताव क्यूं आवै है?', en: 'Why do I get a fever?' },
  { hi: 'घर पर कांई ध्यान राखूं?', en: 'What care should I take at home?' },
];

function formatMessageTime(createdAt?: number) {
  if (!createdAt) return null;
  return new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(createdAt));
}

export function QuickstartTranscriptPanel({
  messageList,
  currentInProgressMessage,
  agentUID,
}: QuickstartTranscriptPanelProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const messages = useMemo(
    () =>
      currentInProgressMessage
        ? [...messageList, currentInProgressMessage]
        : messageList,
    [currentInProgressMessage, messageList],
  );

  useEffect(() => {
    const node = scrollRef.current;
    if (!node || messages.length === 0) return;
    node.scrollTop = node.scrollHeight;
  }, [messages]);

  return (
    <section
      className="flex h-full min-h-0 w-full flex-col overflow-hidden rounded-xl border-2 border-primary bg-background"
      aria-label="Transcription panel"
    >
      <h2 className="flex shrink-0 items-center gap-2 border-b-2 border-primary bg-card px-4 py-2 text-lg font-extrabold leading-snug text-primary">
        <MessageCircle className="h-5 w-5 shrink-0" strokeWidth={2.5} aria-hidden="true" />
        <span>
          <span lang="hi">बातचीत</span>{' '}
          <span className="text-base font-semibold">/ Conversation</span>
        </span>
      </h2>

      <div
        ref={scrollRef}
        className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-3 py-3 lg:px-4"
      >
        {messages.length === 0 ? (
          <div className="lg:my-auto">
            <p className="text-base">
              <span lang="hi" className="text-lg font-extrabold">
                आप यूं बोल सको हो
              </span>{' '}
              / You can say
            </p>
            <ul className="mt-2 space-y-2">
              {EXAMPLES.map((example) => (
                <li
                  key={example.en}
                  className="rounded-xl border border-border bg-card px-3 py-1.5 lg:py-2.5"
                >
                  <span lang="hi" className="text-lg font-semibold leading-snug">
                    {example.hi}
                  </span>
                  <span className="ml-2 text-base text-muted-foreground lg:ml-0 lg:block">
                    {example.en}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          messages.map((message, index) => {
            const isAgent = String(message.uid) === agentUID;
            const text = message.text?.trim();
            const time = formatMessageTime(message.createdAt);
            const Icon = isAgent ? Stethoscope : UserRound;

            return (
              <article
                key={`${message.turn_id ?? message.uid}-${index}`}
                className={`flex max-w-[94%] gap-2 ${isAgent ? 'self-start' : 'flex-row-reverse self-end'}`}
              >
                <span
                  className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                    isAgent ? 'bg-primary text-primary-foreground' : 'clinic-band text-primary'
                  }`}
                >
                  <Icon className="h-5 w-5" strokeWidth={2.25} aria-hidden="true" />
                </span>
                <div className={`flex min-w-0 flex-col ${isAgent ? '' : 'items-end'}`}>
                  <p className="px-1 text-sm font-semibold text-muted-foreground">
                    {isAgent ? (
                      <>
                        <span lang="hi">धापू</span> / Assistant
                      </>
                    ) : (
                      <>
                        <span lang="hi">मरीज़</span> / Patient
                      </>
                    )}
                    {time && <span className="ml-2 font-normal">{time}</span>}
                  </p>
                  <p
                    lang="hi"
                    className={`max-w-full whitespace-pre-wrap break-words rounded-2xl border px-3.5 py-2 text-lg leading-relaxed ${
                      isAgent
                        ? 'rounded-tl-sm border-border bg-card'
                        : 'clinic-band rounded-tr-sm border-transparent'
                    }`}
                  >
                    {text || '...'}
                  </p>
                </div>
              </article>
            );
          })
        )}
      </div>
    </section>
  );
}
