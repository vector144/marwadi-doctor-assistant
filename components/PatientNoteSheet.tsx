import type { ReactNode } from 'react';
import { TriangleAlert } from 'lucide-react';
import {
  getMissingDetails,
  type Bilingual,
  type NoteList,
  type PatientNote,
} from '@/lib/patient-note';
import { L, emptyListLabel, formatNoteTime, type DangerSign, type Lang } from './noteText';

type PatientNoteSheetProps = {
  /** null while the note is being written, or when it failed. */
  note: PatientNote | null;
  dangerSigns: DangerSign[];
  endedAt: Date;
  lang: Lang;
  /** Shown in place of the note's body while note is null. */
  children: ReactNode;
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="break-inside-avoid">
      <h2 className="mb-1 text-base font-bold text-neutral-700">{title}</h2>
      {children}
    </section>
  );
}

function ListSection({ title, list, lang }: { title: Bilingual; list: NoteList; lang: Lang }) {
  return (
    <Section title={title[lang]}>
      {list.items.length > 0 ? (
        <ul className="list-disc space-y-0.5 pl-5 font-semibold">
          {list.items.map((item, index) => (
            <li key={index}>{item[lang]}</li>
          ))}
        </ul>
      ) : list.status === 'none' ? (
        <p>{emptyListLabel(list)[lang]}</p>
      ) : (
        <p className="inline-block rounded border-2 border-dashed border-amber-800 px-2 font-bold text-amber-900">
          {emptyListLabel(list)[lang]}
        </p>
      )}
    </Section>
  );
}

// The clinic slip (parcha). White paper with dark ink in both colour schemes; the only part that prints.
export function PatientNoteSheet({
  note,
  dangerSigns,
  endedAt,
  lang,
  children,
}: PatientNoteSheetProps) {
  const missing = note ? getMissingDetails(note) : [];
  const facts: [Bilingual, Bilingual | null][] = note
    ? [
        [L.name, note.name],
        [L.age, note.age],
        [L.sex, note.sex && L[note.sex]],
        [L.village, note.village],
        ...(note.spokenBy ? [[L.spokenBy, note.spokenBy] as [Bilingual, Bilingual]] : []),
      ]
    : [];

  return (
    <article
      lang={lang}
      className="parcha break-words rounded-sm border border-neutral-300 bg-white p-4 text-lg leading-relaxed text-neutral-900 shadow-md [color-scheme:light] sm:p-8 print:border-0 print:p-0 print:shadow-none"
    >
      <header className="flex flex-wrap items-baseline justify-between gap-x-6 border-b-4 border-double border-neutral-800 pb-2">
        <h1 className="text-2xl font-bold">{L.title[lang]}</h1>
        <time dateTime={endedAt.toISOString()} className="font-semibold">
          {formatNoteTime(endedAt, lang)}
        </time>
      </header>

      {dangerSigns.length > 0 && (
        <section className="mt-4 break-inside-avoid border-2 border-red-700 bg-red-50 px-4 py-3 text-red-900">
          <h2 className="flex items-center gap-2 text-xl font-bold">
            <TriangleAlert className="h-6 w-6 shrink-0" aria-hidden="true" />
            {L.dangerSigns[lang]}
          </h2>
          <ul className="list-disc pl-8 text-xl font-bold">
            {dangerSigns.map(({ label, heardInCall }, index) => (
              <li key={index}>
                {label[lang]}
                {heardInCall && (
                  <span className="text-base font-normal"> ({L.heardInCall[lang]})</span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {!note ? (
        children
      ) : (
        <>
          <dl className="flex flex-wrap gap-x-8 gap-y-1 border-b border-neutral-400 py-3">
            {facts.map(([label, value]) => (
              <div key={label.en} className="flex min-w-0 flex-wrap items-baseline gap-x-2">
                <dt className="text-base text-neutral-700">{label[lang]}:</dt>
                <dd className={`min-w-0 ${value ? 'text-xl font-bold' : 'text-neutral-700'}`}>
                  {(value ?? L.notKnown)[lang]}
                </dd>
              </div>
            ))}
          </dl>

          <div className="grid gap-6 py-4 md:grid-cols-[minmax(0,1fr)_16rem] md:gap-0 print:grid-cols-[minmax(0,1fr)_16rem] print:gap-0">
            <div className="space-y-5 md:pr-6 print:pr-6">
              <Section title={L.problems[lang]}>
                {note.problems.length === 0 ? (
                  <p>{L.noProblems[lang]}</p>
                ) : (
                  <ol className="space-y-3">
                    {note.problems.map((problem, index) => (
                      <li key={index} className="flex break-inside-avoid gap-2">
                        <span className="text-xl font-bold">{index + 1}.</span>
                        <div className="min-w-0">
                          <p className="text-xl font-bold">{problem.what[lang]}</p>
                          <p>
                            <span className="text-neutral-700">{L.since[lang]}:</span>{' '}
                            {problem.since ? (
                              <strong>{problem.since[lang]}</strong>
                            ) : (
                              L.notKnown[lang]
                            )}
                          </p>
                          {problem.details && <p>{problem.details[lang]}</p>}
                          {problem.quote && (
                            <p className="text-neutral-700">
                              <span className="text-base">{L.patientWords[lang]}: </span>
                              <q lang="hi">{problem.quote}</q>
                            </p>
                          )}
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
              </Section>
              {note.questionsForDoctor.length > 0 && (
                <Section title={L.questions[lang]}>
                  <ul className="list-disc space-y-0.5 pl-5">
                    {note.questionsForDoctor.map((question, index) => (
                      <li key={index}>{question[lang]}</li>
                    ))}
                  </ul>
                </Section>
              )}
            </div>

            <div className="space-y-5 border-t border-neutral-400 pt-4 md:border-l md:border-t-0 md:pl-6 md:pt-0 print:border-l print:border-t-0 print:pl-6 print:pt-0">
              <ListSection title={L.allergies} list={note.allergies} lang={lang} />
              <ListSection title={L.medicines} list={note.medicines} lang={lang} />
              <ListSection title={L.pastIllnesses} list={note.pastIllnesses} lang={lang} />
            </div>
          </div>

          {missing.length > 0 && (
            <section className="break-inside-avoid border-t border-neutral-400 pt-3">
              <h2 className="inline font-bold">{L.stillToAsk[lang]}: </h2>
              <p className="inline">{missing.map((detail) => detail[lang]).join(', ')}</p>
            </section>
          )}
          <p className="mt-3 text-sm text-neutral-700">{L.aiNotice[lang]}</p>
        </>
      )}
    </article>
  );
}
