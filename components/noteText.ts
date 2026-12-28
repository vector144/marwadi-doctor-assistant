import {
  getMissingDetails,
  type Bilingual,
  type NoteList,
  type PatientNote,
} from '@/lib/patient-note';

export type Lang = keyof Bilingual;

export type DangerSign = { label: Bilingual; heardInCall: boolean };

// Shared by the controls around the sheet, which follow the app's light or dark colours.
export const focusRing =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground';
export const plainButton = `inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-foreground/40 bg-card px-4 text-base font-semibold text-foreground hover:bg-muted disabled:opacity-50 ${focusRing}`;

export const L = {
  title: { hi: 'मरीज़ का पर्चा', en: 'Patient note' },
  name: { hi: 'नाम', en: 'Name' },
  age: { hi: 'उम्र', en: 'Age' },
  sex: { hi: 'लिंग', en: 'Sex' },
  female: { hi: 'महिला', en: 'Female' },
  male: { hi: 'पुरुष', en: 'Male' },
  village: { hi: 'गाँव', en: 'Village' },
  spokenBy: { hi: 'मरीज़ की ओर से बोले', en: 'Speaking for the patient' },
  notKnown: { hi: 'पता नहीं', en: 'Not known' },
  dangerSigns: { hi: 'ख़तरे के लक्षण', en: 'Danger signs' },
  heardInCall: { hi: 'कॉल में सुना गया', en: 'heard in the call' },
  problems: { hi: 'तकलीफ़', en: 'Problems' },
  noProblems: { hi: 'कोई तकलीफ़ दर्ज नहीं हुई', en: 'No problem was recorded' },
  since: { hi: 'कब से', en: 'Since' },
  patientWords: { hi: 'मरीज़ के शब्द', en: "Patient's words" },
  medicines: { hi: 'चल रही दवाइयाँ', en: 'Current medicines' },
  allergies: { hi: 'एलर्जी', en: 'Allergies' },
  pastIllnesses: { hi: 'पुरानी बीमारियाँ', en: 'Past illnesses' },
  none: { hi: 'कोई नहीं (पूछा गया)', en: 'None (asked)' },
  notAsked: { hi: 'नहीं पूछा गया', en: 'Not asked' },
  unclear: { hi: 'बताया, पर साफ़ नहीं', en: 'Mentioned, but not clear' },
  questions: { hi: 'मरीज़ के सवाल', en: "Patient's questions" },
  stillToAsk: { hi: 'अभी पूछना बाकी', en: 'Still to ask' },
  aiNotice: {
    hi: 'यह पर्चा AI ने कॉल की बातचीत से लिखा है। मरीज़ से पूछकर पक्का करें।',
    en: 'Written by AI from a voice call. Confirm it with the patient.',
  },
} satisfies Record<string, Bilingual>;

export function formatNoteTime(date: Date, lang: Lang) {
  return new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

/** Text for a list the patient did not fill: "asked, none" and "not asked" must differ. */
export function emptyListLabel(list: NoteList) {
  if (list.status === 'none') return L.none;
  return list.status === 'reported' ? L.unclear : L.notAsked;
}

// The note's danger signs first, then any the call found that the note does not list.
export function mergeDangerSigns(note: PatientNote | null, callSigns: Bilingual[]): DangerSign[] {
  const same = (a: Bilingual, b: Bilingual) =>
    a.en.trim().toLowerCase() === b.en.trim().toLowerCase() || a.hi.trim() === b.hi.trim();
  const fromNote = note?.dangerSigns ?? [];
  return [
    ...fromNote.map((label) => ({
      label,
      heardInCall: callSigns.some((sign) => same(sign, label)),
    })),
    ...callSigns
      .filter((sign) => !fromNote.some((label) => same(sign, label)))
      .map((label) => ({ label, heardInCall: true })),
  ];
}

export function noteToText(note: PatientNote, signs: DangerSign[], time: Date, lang: Lang) {
  const row = (label: Bilingual, value: Bilingual | null) =>
    `${label[lang]}: ${(value ?? L.notKnown)[lang]}`;
  const listRow = (label: Bilingual, list: NoteList) =>
    `${label[lang]}: ${
      list.items.map((item) => item[lang]).join(', ') || emptyListLabel(list)[lang]
    }`;
  const section = (label: Bilingual, lines: string[]) =>
    lines.length > 0 ? ['', `${label[lang]}:`, ...lines] : [];

  return [
    `${L.title[lang]} (${formatNoteTime(time, lang)})`,
    ...section(
      L.dangerSigns,
      signs.map(
        ({ label, heardInCall }) =>
          `- ${label[lang]}${heardInCall ? ` (${L.heardInCall[lang]})` : ''}`,
      ),
    ),
    '',
    row(L.name, note.name),
    row(L.age, note.age),
    row(L.sex, note.sex && L[note.sex]),
    row(L.village, note.village),
    ...(note.spokenBy ? [row(L.spokenBy, note.spokenBy)] : []),
    ...section(
      L.problems,
      note.problems.length === 0
        ? [L.noProblems[lang]]
        : note.problems.flatMap((problem, index) => [
            `${index + 1}. ${problem.what[lang]}`,
            `   ${row(L.since, problem.since)}`,
            ...(problem.details ? [`   ${problem.details[lang]}`] : []),
            ...(problem.quote ? [`   ${L.patientWords[lang]}: “${problem.quote}”`] : []),
          ]),
    ),
    '',
    listRow(L.medicines, note.medicines),
    listRow(L.allergies, note.allergies),
    listRow(L.pastIllnesses, note.pastIllnesses),
    ...section(
      L.questions,
      note.questionsForDoctor.map((question) => `- ${question[lang]}`),
    ),
    ...section(
      L.stillToAsk,
      getMissingDetails(note).map((detail) => `- ${detail[lang]}`),
    ),
    '',
    L.aiNotice[lang],
  ].join('\n');
}
