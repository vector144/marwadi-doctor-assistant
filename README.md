# Doctor's Assistant in Marwadi (डॉक्टर सहायक)

A voice assistant for clinics in rural Rajasthan. The patient tells Dhapu, an AI helper, what is wrong, in Marwadi. The doctor gets a short note in Hindi and English, types a reply, and the patient hears it in Marwadi.

**Live demo:** https://marwadi-doctor-assistant.netlify.app (use made-up details)

It is a demo, not a medical device. Read [Limits](#limits) first. For a 2-minute walkthrough, see [docs/DEMO.md](docs/DEMO.md).

Built at DevFest Jodhpur 2026, where the theme was the Marwadi language. It is built on Agora's [agora-gemini-mllm-nextjs](https://github.com/AgoraIO-Community/agora-gemini-mllm-nextjs) quickstart: Next.js, Agora Conversational AI Engine and Gemini Live.

The original standalone Gemini 3.8 version is on the [gemini-live-3.8](https://github.com/AgoraIO-Community/agora-gemini-mllm-nextjs/tree/gemini-live-3.8) branch.

## Prerequisites

- Node.js 22+ and [pnpm](https://pnpm.io/)
- An Agora project with an App ID and App Certificate ([Agora Console](https://console.agora.io/))
- A Google API key with access to the Gemini Live models

## Setup

```bash
git clone https://github.com/vector144/marwadi-doctor-assistant.git
cd marwadi-doctor-assistant
pnpm install
cp .env.local.example .env.local
pnpm dev --port 3001
```

Fill in `.env.local` before starting, then open http://localhost:3001 and allow the microphone.

| Variable | Description |
| --- | --- |
| `NEXT_PUBLIC_AGORA_APP_ID` | Agora App ID |
| `NEXT_AGORA_APP_CERTIFICATE` | Agora App Certificate (server-side only) |
| `GOOGLE_API_KEY` | Google API key (server-side only) |

With the Agora CLI, `agora init <name> --recipe agora-gemini-mllm-nextjs` fills in the Agora values. Add `GOOGLE_API_KEY` yourself.

## How it works

- The browser joins an Agora RTC channel and gets its token from `/api/generate-agora-token`.
- `/api/invite-agent` starts an agent for the selected model (Gemini Live 1 by default) in that channel through the `agora-agents` SDK. The agent greets you first.
- Transcripts, connection status and errors arrive over Agora RTM.
- During the call, `lib/emergency-signs.ts` looks for danger signs in the patient's words. A banner then shows 108, or Tele-MANAS 14416 if the patient talks about suicide or self-harm.
- When the call ends, `/api/stop-conversation` stops the agent and `/api/patient-note` turns the transcript into a note in Hindi and English. The doctor can copy or print it.
- The doctor types a reply. `/api/explain-reply` puts it into easy Marwadi, translates that back in a separate call, and lists any number that went missing.
- The doctor checks the translation and presses "I checked it". Then `/api/speak-marwadi` makes the audio for the patient.

The prompt and greeting are in `lib/agent-persona.ts`, where the active job is `JOBS.doctor`. The voice and language are in `app/api/invite-agent/route.ts`.

## Limits

- This is not a medical device. It gives no diagnosis and no advice about medicines.
- The note is written by AI and can be wrong. The doctor must confirm it with the patient.
- The Marwadi can be wrong too. The missing-number check only finds numbers that were lost, not ones that were added or mixed up, so read the back-translation every time.
- The danger-sign check looks for keywords. It can miss an emergency or raise a false alarm.
- Speech recognition is set to Hindi because Marwadi has no language code, so some words will be misheard.
- The app saves nothing. The note is gone once you start a new patient or close the page. The audio, transcript, note and reply do go to Google, and the call goes through Agora.
- Use made-up patients for demos. Using real patient data would first need consent, a privacy review and a clinical review.

## Models

The pre-call screen has a model dropdown with five choices:

| Model | Model ID | SDK class | Thinking level | Notes |
|---|---|---|---|---|
| **Gemini Live 1** (default) | `models/gemini-live-1` | `GeminiLive` | Optional | Use this one for Marwadi. |
| Gemini Live Duplex 1 | `models/gemini-live-duplex-1` | `GeminiLiveDuplex` | Optional | Full-duplex. English (en-US) only, server VAD only, no conversation history or text input, prebuilt voices only. |
| Gemini 4 Live | `gemini-4-live` | `GeminiLive` | Optional | |
| Gemini 3.8 Live | `models/gemini-3.8-live` | `GeminiLive` | Not supported | A thinking level returns 400. |
| Gemini 3.8 Extended Thinking | `models/gemini-3.8-live-extended-thinking` | `GeminiLive` | Optional | |

Gemini Live Duplex 1 and Gemini Live 1 need `agora-agents` 2.20.0 or later. The SDK also supports `gemini-4-live-translate` for speech translation; this demo is conversational and does not offer it.

The dropdown sends the choice in the `model` field of `/api/invite-agent`, and the call screen shows which model is running. The route reads the Gemini Live 1 and Live Duplex 1 IDs from the SDK constants (`GeminiLiveModels.Live1`, `GeminiLiveDuplexModels.LiveDuplex1`). Gemini Live Duplex 1 uses the SDK's separate `GeminiLiveDuplex` vendor (`gemini_duplex`) and the recipe sends none of the unsupported settings. The default is `DEFAULT_MODEL` in `lib/gemini-live-models.ts`.

Marwadi has no language code of its own, so every `GeminiLive` model is started with language code `hi` (Hindi) and the voice `Aoede` (`lib/voice.ts`). Duplex 1 gets neither setting.

A thinking level slider (Default, Low, Medium or High) shows for Gemini Live Duplex 1, Gemini Live 1, Gemini 4 Live and Gemini 3.8 Extended Thinking. It is hidden for Gemini 3.8 Live, which has no thinking level, and switching to it clears any level. When no level is set, `thinking_level` is omitted and the model default applies.

## Verify

```bash
pnpm run lint
pnpm run typecheck
pnpm run verify:api
pnpm run build
```

`pnpm run verify` runs these plus `pnpm run doctor`, which needs `.env.local`. `verify:api` mocks the session start and never calls Agora or Google.

With real credentials, `node --import tsx scripts/live-gemini-smoke.ts` starts a live agent, confirms it is running and stops it. This incurs usage.

## Deploy

Set the three environment variables above on your host. A public link spends your Agora and Google quota: `lib/server/limit.ts` limits each visitor and a call ends after 10 minutes, but set budgets in both consoles too. See [AGENTS.md](./AGENTS.md) and the [recipe contract](./docs/ai/RECIPE.md) for details. Licensed under [MIT](./LICENSE).
