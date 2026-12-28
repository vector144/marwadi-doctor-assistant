'use client';

import type { ReactNode } from 'react';
import { ClipboardCheck } from 'lucide-react';
import { ClinicBoard } from './clinic/ClinicBoard';
import { mukta } from './clinic/font';

type QuickstartConversationLayoutProps = {
  banner: ReactNode;
  statusPanel: ReactNode;
  pipelineMetrics: ReactNode;
  transcriptPanel: ReactNode;
  visualizer: ReactNode;
  controls: ReactNode;
  onEndConversation: () => void;
};

// The slots come from ConversationComponent; the clinic-* classes that restyle them are in globals.css.
export function QuickstartConversationLayout({
  banner,
  statusPanel,
  pipelineMetrics,
  transcriptPanel,
  visualizer,
  controls,
  onEndConversation,
}: QuickstartConversationLayoutProps) {
  return (
    <div className={`clinic-call ${mukta.variable} flex min-h-0 flex-1 flex-col text-left`}>
      <div className="clinic-banner shrink-0">{banner}</div>

      <header className="shrink-0 bg-primary px-4 py-1.5 text-primary-foreground md:px-6 md:py-3">
        <ClinicBoard compact />
      </header>

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:flex-row-reverse lg:overflow-hidden">
        <main className="flex shrink-0 flex-col lg:min-h-0 lg:flex-1 lg:shrink lg:overflow-y-auto">
          <div className="clinic-orb flex h-[clamp(15rem,48dvh,34rem)] shrink-0 justify-center px-4 pt-3 lg:h-auto lg:min-h-28 lg:flex-1 lg:pt-5">
            {visualizer}
          </div>

          <div className="clinic-actions clinic-band clinic-stripe relative grid shrink-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-1.5 px-4 pb-3 pt-2 lg:flex lg:h-36 lg:justify-center lg:gap-6 lg:py-3">
            <div className="clinic-controls contents">
              {controls}
              <p className="mic-label order-first col-span-2 text-center text-base font-semibold leading-tight lg:order-none lg:text-left lg:text-lg">
                <span className="mic-is-on inline-block">
                  <span lang="hi" className="font-extrabold lg:block">
                    माइक चालू है, बोलो सा
                  </span>
                  <span className="lg:hidden"> · </span>Mic is on, please speak
                </span>
                <span className="mic-is-off inline-block">
                  <span lang="hi" className="font-extrabold lg:block">
                    माइक बंद है, दबाओ सा
                  </span>
                  <span className="lg:hidden"> · </span>Mic is off, tap it
                </span>
              </p>
            </div>

            <button
              type="button"
              onClick={onEndConversation}
              aria-label="बात पूरी हुई / Finish. End conversation"
              className="flex min-h-16 w-full items-center justify-center gap-3 rounded-xl border-2 border-destructive bg-card px-5 py-2 text-destructive transition-colors hover:bg-destructive hover:text-destructive-foreground focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-foreground lg:ml-4 lg:w-auto lg:px-8"
            >
              <ClipboardCheck className="h-8 w-8 shrink-0" aria-hidden="true" />
              <span className="flex flex-col text-left">
                <span lang="hi" className="text-2xl font-extrabold leading-tight">
                  बात पूरी हुई
                </span>
                <span className="text-base font-semibold leading-tight">Finish</span>
              </span>
            </button>
          </div>
        </main>

        <aside className="clinic-band relative flex min-h-48 flex-1 flex-col px-3 pt-1 lg:min-h-0 lg:w-[27rem] lg:flex-none lg:bg-transparent lg:px-6 lg:pt-6">
          {/* On wide screens the painted band runs on behind the conversation. */}
          <div className="clinic-band clinic-stripe absolute inset-x-0 bottom-0 hidden h-36 lg:block" />
          <div className="relative min-h-0 flex-1">{transcriptPanel}</div>
        </aside>
      </div>

      {/* Room for the page's fixed Agora credit on the right. */}
      <div className="clinic-tech clinic-band flex h-14 shrink-0 items-center gap-1 pl-2 pr-48 md:h-[4.5rem] md:pl-4">
        {statusPanel}
        {pipelineMetrics}
      </div>
    </div>
  );
}
