# 03 Code Map

> Directory-level ownership map and where to change behavior safely.

## Top-Level Layout

```text
app/                 Next.js routes + API handlers
components/          Client UI and RTC/RTM lifecycle
lib/                 Shared constants (incl. gemini-live-models.ts model IDs, default and thinking levels) and transcript helpers
scripts/             Verification and doctor helpers
docs/                Human-oriented guides
docs/ai/             Progressive disclosure docs (this system)
public/              Static assets and branding
types/               Shared TypeScript route/component contracts
```

## API Route Ownership (`app/api`)

- `generate-agora-token/route.ts`: builds RTC+RTM token via `buildTokenWithRtm`.
- `invite-agent/route.ts`: validates input/env, configures and starts agent session.
- `stop-conversation/route.ts`: stops agent and handles idempotent already-stopping cases.
- `patient-note/route.ts`: transcript to a Hindi and English note.
- `explain-reply/route.ts`: doctor's reply to Marwadi, with back-translation and missing numbers.
- `speak-marwadi/route.ts`: Marwadi text to a WAV file.

## Client Ownership (`components`)

- `LandingPage.tsx`: pre-call shell, token/invite/RTM bootstrap, conversation mount/unmount.
- `ConversationComponent.tsx`: RTC join, mic publish, toolkit init, transcript/metrics/issues state.
- `QuickstartConversationLayout.tsx`: in-call framing and slots.
- `QuickstartTranscriptPanel.tsx`: live transcript panel.
- `QuickstartPipelineMetrics.tsx`: latency chips from metrics stream.
- `ConnectionStatusPanel.tsx` + `ConversationErrorCard.tsx`: issue rendering/severity.
- `EmergencyBanner.tsx`: 108 and Tele-MANAS 14416 banner during the call.
- `PatientNoteScreen.tsx`, `PatientNoteSheet.tsx`, `noteText.ts`: after-call note, its print layout, labels and copy text.
- `DoctorReply.tsx`: doctor's reply, translation check and playback.
- `postJson.ts`: POST helper that throws the server's error message.

## Shared Logic (`lib`)

- `agora.ts`: default constants (`DEFAULT_AGENT_UID`).
- `patient-note.ts`: shared note and reply types, size limits, `getMissingDetails`.
- `emergency-signs.ts`: danger-sign keywords in Marwadi, Hindi, English and romanised Hindi.
- `server/gemini.ts`: server-only Gemini REST calls for the note, reply and speech routes.
- `voice.ts`: the assistant's voice, shared by the call and `speak-marwadi`.
- `conversation.ts`: transcript normalization, spacing cleanup, timestamp normalization, visualizer state mapping.

## Validation and Tooling

- `scripts/verify-api-contracts.ts`: imports route handlers and validates contract behavior.
- `scripts/doctor.mjs`: local setup checks consumed by `pnpm run doctor`.
- `tailwind.config.ts`: includes `agora-agent-uikit` dist classes in content scan.

## Fast File Lookup

- Change agent greeting/prompt text or the active job -> `lib/agent-persona.ts`.
- Change what the note contains -> `lib/patient-note.ts`, `app/api/patient-note/route.ts`, `components/PatientNoteSheet.tsx` and `components/noteText.ts`.
- Change danger signs -> `lib/emergency-signs.ts`.
- Change the note, translation or speech models -> `lib/server/gemini.ts`.
- Change agent model/VAD -> `app/api/invite-agent/route.ts`.
- Change the default model or the dropdown options -> `lib/gemini-live-models.ts` (`DEFAULT_MODEL`, `MODEL_OPTIONS`) and `components/ModelSelect.tsx`.
- Change token policy/channel naming -> `app/api/generate-agora-token/route.ts`.
- Change transcript mapping behavior -> `lib/conversation.ts` + `components/ConversationComponent.tsx`.
- Change session bootstrap UX -> `components/LandingPage.tsx`.

## Additional Component Roles

- `QuickstartPreCallCard.tsx`: start CTA and pre-call messaging.
- `QuickstartConversationLayout.tsx`: shared in-call composition shell.
- `MicrophoneSelector.tsx`: input-device selection UI.
- `ConnectionStatusPanel.tsx`: summary + detailed connection issue panel.
- `ErrorBoundary.tsx`: runtime guardrail for conversation subtree.

## Type Contract Locations

- `types/conversation.ts`: request/response payloads and component prop types.
- `types/env.d.ts`: typed environment variable expectations.
- `types/jsx.d.ts` and `react-jsx.d.ts`: JSX typing support details.

## Static and Styling Assets

- `public/*`: icons, logos, and heading SVG assets used in pre-call/in-call experience.
- `app/globals.css` and `styles/globals.css`: baseline theme/layout styles.
- `tailwind.config.ts`: utility class scan and theme extension.

## Verification Path Mapping

- API contract behavior test: `scripts/verify-api-contracts.ts`.
- Environment and prerequisites check: `scripts/doctor.mjs`.
- Aggregate check chain: `pnpm run verify` script in `package.json`.

## Ownership Boundaries

- `components/` owns client runtime lifecycle and UI state.
- `app/api/` owns privileged operations needing app certificate.
- `lib/` owns pure transforms reusable across client modules.
- `docs/` owns human-facing implementation narrative and runbooks.

## Related Deep Dives

- [conversation_lifecycle.md](L2/conversation_lifecycle.md) — Cross-file call path during start/stop.
- [from_scratch_bootstrap.md](L2/from_scratch_bootstrap.md) — Official baseline map for recreating the quickstart recipe.
- [transcript_pipeline.md](L2/transcript_pipeline.md) — Mapping and rendering flow from toolkit events.
