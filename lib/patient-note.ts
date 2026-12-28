// Shared shapes for the doctor's assistant. Client-safe: no SDK or secret imports.
//
// Patient speaks Marwadi -> transcript -> POST /api/patient-note -> PatientNote
// Doctor writes a reply  -> POST /api/explain-reply -> DoctorReplyExplanation
//                        -> POST /api/speak-marwadi -> audio/wav

export type Bilingual = { en: string; hi: string };

export type TranscriptTurn = {
  speaker: 'patient' | 'assistant';
  text: string;
};

// "none" means the patient was asked and said no. "not_mentioned" means it never
// came up. A doctor must be able to tell these apart, above all for allergies.
export type NoteListStatus = 'reported' | 'none' | 'not_mentioned';

export type NoteList = {
  status: NoteListStatus;
  items: Bilingual[];
};

export type PatientProblem = {
  what: Bilingual;
  since: Bilingual | null;
  details: Bilingual | null;
  /** The patient's own words. The server drops any quote that is not in the transcript. */
  quote: string | null;
};

export type PatientNote = {
  name: Bilingual | null;
  age: Bilingual | null;
  sex: 'female' | 'male' | null;
  village: Bilingual | null;
  /** Set when someone else speaks for the patient, such as a mother for her child. */
  spokenBy: Bilingual | null;
  problems: PatientProblem[];
  /** Danger signs the patient said they have. Never a diagnosis. */
  dangerSigns: Bilingual[];
  medicines: NoteList;
  allergies: NoteList;
  pastIllnesses: NoteList;
  questionsForDoctor: Bilingual[];
};

export type DoctorReplyExplanation = {
  /** The doctor's reply in easy spoken Marwadi, Devanagari script, digits kept as 0-9. */
  marwadi: string;
  /** What the Marwadi says, translated back so the doctor can check it before the patient hears it. */
  backTranslation: Bilingual;
  /** Numbers in the doctor's reply that are absent from the Marwadi, e.g. a lost dose. */
  missingNumbers: string[];
};

export const MAX_TRANSCRIPT_TURNS = 200;
export const MAX_TURN_CHARS = 2000;
export const MAX_REPLY_CHARS = 1500;

// What the doctor still has to ask, worked out from the note and not by the model.
export function getMissingDetails(note: PatientNote): Bilingual[] {
  const missing: Bilingual[] = [];
  if (!note.name) missing.push({ en: 'Name', hi: 'नाम' });
  if (!note.age) missing.push({ en: 'Age', hi: 'उम्र' });
  if (note.problems.length === 0) {
    missing.push({ en: 'Main problem', hi: 'मुख्य तकलीफ़' });
  } else if (note.problems.some((problem) => !problem.since)) {
    missing.push({ en: 'Since when', hi: 'कब से' });
  }
  if (note.medicines.status === 'not_mentioned') {
    missing.push({ en: 'Current medicines', hi: 'चल रही दवाइयाँ' });
  }
  if (note.allergies.status === 'not_mentioned') {
    missing.push({ en: 'Allergies', hi: 'एलर्जी' });
  }
  if (note.pastIllnesses.status === 'not_mentioned') {
    missing.push({ en: 'Past illnesses', hi: 'पुरानी बीमारियाँ' });
  }
  return missing;
}
