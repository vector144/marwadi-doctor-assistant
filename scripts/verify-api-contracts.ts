import { GeminiLiveDuplexModels, GeminiLiveModels, GeminiThinkingLevels } from 'agora-agents';
import {
  DEFAULT_MODEL,
  GEMINI_LIVE_1_MODEL,
  GEMINI_LIVE_DUPLEX_1_MODEL,
  GEMINI_4_LIVE_MODEL,
  GEMINI_38_LIVE_MODEL,
  GEMINI_38_LIVE_EXTENDED_THINKING_MODEL,
  MODEL_OPTIONS,
  SUPPORTED_MODELS,
  THINKING_LEVELS,
  buildModelRequestFields,
  modelLabel,
  resolveThinkingLevel,
  supportsThinkingLevel,
} from '../lib/gemini-live-models';
import { AGENT_GREETING, AGENT_INSTRUCTIONS } from '../lib/agent-persona';
import { AGENT_VOICE } from '../lib/voice';
import {
  MAX_REPLY_CHARS,
  MAX_TRANSCRIPT_TURNS,
  MAX_TURN_CHARS,
  getMissingDetails,
  type DoctorReplyExplanation,
  type PatientNote,
  type PatientProblem,
  type TranscriptTurn,
} from '../lib/patient-note';
import { RtcTokenBuilder } from 'agora-token';
import { NextRequest } from 'next/server';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

function getJson(response: Response) {
  return response.json() as Promise<Record<string, unknown>>;
}

process.env.NEXT_PUBLIC_AGORA_APP_ID = '0123456789abcdef0123456789abcdef';
process.env.NEXT_AGORA_APP_CERTIFICATE = 'fedcba9876543210fedcba9876543210';
process.env.GOOGLE_API_KEY = 'fake-google-key';

async function verifyGenerateAgoraTokenRoute() {
  const { GET: generateAgoraToken } =
    await import('../app/api/generate-agora-token/route');
  const originalBuildTokenWithRtm = RtcTokenBuilder.buildTokenWithRtm;
  let tokenBuilderArgs: unknown[] | null = null;

  RtcTokenBuilder.buildTokenWithRtm = ((...args: unknown[]) => {
    tokenBuilderArgs = args;
    return 'mock-rtc-rtm-token';
  }) as typeof RtcTokenBuilder.buildTokenWithRtm;

  try {
    const request = new NextRequest(
      'http://localhost:3000/api/generate-agora-token?uid=4321&channel=test-channel',
    );
    const response = await generateAgoraToken(request);
    const body = await getJson(response);

    assert(
      response.status === 200,
      'GET /api/generate-agora-token should return 200',
    );
    assert(
      body.token === 'mock-rtc-rtm-token',
      'GET /api/generate-agora-token should return the built token',
    );
    assert(
      body.uid === '4321',
      'GET /api/generate-agora-token should preserve the requested uid',
    );
    assert(
      body.channel === 'test-channel',
      'GET /api/generate-agora-token should preserve the requested channel',
    );

    assert(
      Array.isArray(tokenBuilderArgs),
      'GET /api/generate-agora-token should call buildTokenWithRtm',
    );
    assert(
      tokenBuilderArgs?.[2] === 'test-channel',
      'buildTokenWithRtm should use the requested channel',
    );
    assert(
      tokenBuilderArgs?.[3] === '4321',
      'buildTokenWithRtm should receive the requested uid as account string',
    );
  } finally {
    RtcTokenBuilder.buildTokenWithRtm = originalBuildTokenWithRtm;
  }
}

async function verifyGenerateAgoraTokenReplacesZeroUid() {
  const { GET: generateAgoraToken } =
    await import('../app/api/generate-agora-token/route');
  const originalBuildTokenWithRtm = RtcTokenBuilder.buildTokenWithRtm;
  let tokenBuilderArgs: unknown[] | null = null;

  RtcTokenBuilder.buildTokenWithRtm = ((...args: unknown[]) => {
    tokenBuilderArgs = args;
    return 'mock-rtc-rtm-token';
  }) as typeof RtcTokenBuilder.buildTokenWithRtm;

  try {
    const request = new NextRequest(
      'http://localhost:3000/api/generate-agora-token?uid=0&channel=test-channel',
    );
    const response = await generateAgoraToken(request);
    const body = await getJson(response);

    assert(
      response.status === 200,
      'GET /api/generate-agora-token?uid=0 should return 200',
    );
    assert(
      typeof body.uid === 'string' && body.uid !== '0',
      'GET /api/generate-agora-token?uid=0 should generate an RTM-safe uid',
    );
    assert(
      Array.isArray(tokenBuilderArgs) && tokenBuilderArgs[3] === body.uid,
      'buildTokenWithRtm should mint the token for the generated uid',
    );
  } finally {
    RtcTokenBuilder.buildTokenWithRtm = originalBuildTokenWithRtm;
  }
}

async function verifyInviteAgentValidation() {
  const { POST: inviteAgent } = await import('../app/api/invite-agent/route');
  const request = new NextRequest('http://localhost:3000/api/invite-agent', {
    body: JSON.stringify({ channel_name: 'missing-requester' }),
    method: 'POST',
  });
  const response = await inviteAgent(request);
  const body = await getJson(response);

  assert(
    response.status === 400,
    'POST /api/invite-agent should reject missing fields',
  );
  assert(
    body.error === 'channel_name and requester_id are required',
    'POST /api/invite-agent should explain validation failure',
  );
  for (const invalid of [
    { model: 'unknown' },
    // Any model outside the supported list is rejected, including the translate model.
    { model: 'not-a-real-model' },
    { model: 'gemini-4-live-translate' },
    { model: 'models/gemini-3.8-live-translate' },
    { model: '' },
    // Plain 3.8 has no thinking level.
    ...THINKING_LEVELS.map((level) => ({ model: 'models/gemini-3.8-live', thinking_level: level })),
    ...['', 'none', 'minimal', 'HIGH', 'max', 1, true, null].map((level) => ({ model: 'gemini-4-live', thinking_level: level })),
    ...['models/gemini-live-1', 'models/gemini-live-duplex-1'].flatMap((model) => ['', 'none', 'HIGH', 1, null].map((level) => ({ model, thinking_level: level }))),
    ...['', 'none', 'HIGH', 1].map((level) => ({ model: 'models/gemini-3.8-live-extended-thinking', thinking_level: level })),
    ...['', 'none', 'minimal', 'HIGH', 'max', 1, true, null].map((level) => ({ thinking_level: level })),
  ] as Array<Record<string, unknown>>) {
    const response = await inviteAgent(new NextRequest('http://localhost:3000/api/invite-agent', {
      body: JSON.stringify({ requester_id: 'user-1', channel_name: 'test-channel', ...invalid }),
      method: 'POST',
    }));
    assert(response.status === 400, `POST /api/invite-agent should reject ${JSON.stringify(invalid)}`);
    const errorBody = await getJson(response);
    if ('model' in invalid && !('thinking_level' in invalid)) {
      assert(
        typeof errorBody.error === 'string' && SUPPORTED_MODELS.every((m) => (errorBody.error as string).includes(m)),
        'unsupported model error should list the supported models',
      );
    }
    if (invalid.model === GEMINI_38_LIVE_MODEL && THINKING_LEVELS.includes(invalid.thinking_level as never)) {
      assert(
        errorBody.error === 'thinking level is not supported by models/gemini-3.8-live',
        'plain 3.8 should explain that a thinking level is not supported',
      );
    }
  }
}

function verifyModelConstantsMatchSdk() {
  assert(GEMINI_LIVE_1_MODEL === GeminiLiveModels.Live1, 'Gemini Live 1 ID should match the SDK');
  assert(GEMINI_LIVE_DUPLEX_1_MODEL === GeminiLiveDuplexModels.LiveDuplex1, 'Gemini Live Duplex 1 ID should match the SDK');
  assert(GEMINI_4_LIVE_MODEL === GeminiLiveModels.Live4, 'gemini-4-live ID should match the SDK');
  assert(GEMINI_38_LIVE_MODEL === GeminiLiveModels.Live38, 'gemini-3.8-live ID should match the SDK');
  assert(
    GEMINI_38_LIVE_EXTENDED_THINKING_MODEL === GeminiLiveModels.Live38ExtendedThinking,
    'gemini-3.8-live-extended-thinking ID should match the SDK',
  );
  assert(DEFAULT_MODEL === GEMINI_LIVE_1_MODEL, 'Gemini Live 1 should be the default model');
  assert(
    JSON.stringify(THINKING_LEVELS) === JSON.stringify(GeminiThinkingLevels),
    'thinking levels should match the SDK GeminiThinkingLevels',
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type JoinJson = Record<string, any>;

// The Marwadi persona is meant to be edited, so check that it is sent, not its wording.
const EXPECTED_GREETING = AGENT_GREETING;
const EXPECTED_INSTRUCTIONS = AGENT_INSTRUCTIONS;

const GA_BASE = 'https://api-us-west-1.agora.io/api/conversational-ai-agent';
const PREVIEW_BASE = 'https://us-west-1-preview.ai.agora.io/api/conversational-ai-agent';

function sortedKeys(value: unknown): string[] {
  return Object.keys((value ?? {}) as Record<string, unknown>).sort();
}

function assertKeys(actual: unknown, expected: string[], label: string) {
  assert(
    JSON.stringify(sortedKeys(actual)) === JSON.stringify([...expected].sort()),
    `${label} keys should be exactly [${[...expected].sort().join(', ')}] but were [${sortedKeys(actual).join(', ')}]`,
  );
}

async function verifyInviteAgentSuccess() {
  const { POST: inviteAgent } = await import('../app/api/invite-agent/route');
  const originalFetch = globalThis.fetch;
  let joinUrl = '';
  let featureHeader = '';
  let joinBody: JoinJson | null = null;

  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    joinUrl = String(input);
    featureHeader = new Headers(init?.headers).get('agora-feature') ?? '';
    joinBody = JSON.parse(String(init?.body));
    return new Response(JSON.stringify({ agent_id: 'mock-agent-id' }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  }) as typeof fetch;

  try {
    for (const selection of [
      { body: {}, model: 'models/gemini-live-1' },
      { body: { model: 'models/gemini-live-1' }, model: 'models/gemini-live-1' },
      { body: { model: 'models/gemini-live-1', thinking_level: 'high' }, model: 'models/gemini-live-1', thinkingLevel: 'high' },
      { body: { model: 'models/gemini-live-duplex-1' }, model: 'models/gemini-live-duplex-1' },
      { body: { model: 'models/gemini-live-duplex-1', thinking_level: 'low' }, model: 'models/gemini-live-duplex-1', thinkingLevel: 'low' },
      { body: { model: 'gemini-4-live' }, model: 'gemini-4-live' },
      { body: { thinking_level: 'low' }, model: 'models/gemini-live-1', thinkingLevel: 'low' },
      { body: { model: 'gemini-4-live', thinking_level: 'medium' }, model: 'gemini-4-live', thinkingLevel: 'medium' },
      { body: { model: 'gemini-4-live', thinking_level: 'high' }, model: 'gemini-4-live', thinkingLevel: 'high' },
      { body: { model: 'models/gemini-3.8-live' }, model: 'models/gemini-3.8-live' },
      { body: { model: 'models/gemini-3.8-live-extended-thinking' }, model: 'models/gemini-3.8-live-extended-thinking' },
      { body: { model: 'models/gemini-3.8-live-extended-thinking', thinking_level: 'low' }, model: 'models/gemini-3.8-live-extended-thinking', thinkingLevel: 'low' },
    ] as Array<{ body: Record<string, unknown>; model: string; thinkingLevel?: string }>) {
      joinBody = null;
      joinUrl = '';
      featureHeader = '';
      const response = await inviteAgent(new NextRequest('http://localhost:3000/api/invite-agent', {
        body: JSON.stringify({ requester_id: 'user-4321', channel_name: 'test-channel', ...selection.body }),
        method: 'POST',
      }));
      const body = await getJson(response);
      const label = `POST /api/invite-agent (${selection.model}${selection.thinkingLevel ? `, thinking_level=${selection.thinkingLevel}` : ''})`;

      assert(response.status === 200, `${label} should return 200 on success`);
      assert(body.agent_id === 'mock-agent-id', `${label} should return the started agent id`);
      assert(body.state === 'RUNNING', `${label} should return RUNNING state`);

      // Host and gate: the SDK routes by model name. the preview-host models (models/gemini-live-1, models/gemini-live-duplex-1, gemini-4-live) use the
      // preview host with the gemini feature header; the 3.8 models use the
      // GA host with no feature header. The route sets neither itself.
      const isGa = selection.model.startsWith('models/gemini-3.8');
      const expectedBase = isGa ? GA_BASE : PREVIEW_BASE;
      assert(
        joinUrl === `${expectedBase}/v2/projects/${process.env.NEXT_PUBLIC_AGORA_APP_ID}/join`,
        `${label} should POST /join on the SDK-routed host (got ${joinUrl})`,
      );
      assert(!joinUrl.includes('partner.ai.agora.io') && !joinUrl.includes('/preview/api/'),
        `${label} must not use the legacy preview host`);
      assert(featureHeader === (isGa ? '' : 'gemini'),
        `${label} should send agora-feature: ${isGa ? '(none)' : 'gemini'} (got ${featureHeader})`);

      assert(joinBody !== null, `${label} should send a /join body`);
      const sent = joinBody as JoinJson;
      // Top level: only name + properties.
      assertKeys(sent, ['name', 'properties'], `${label} request body`);
      const props = sent.properties;
      // MLLM request: asr, llm, and tts must never appear, not even as null.
      for (const stage of ['asr', 'llm', 'tts']) {
        assert(!(stage in props), `${label} must not send properties.${stage}`);
      }
      // Required keys plus RTM, transcribe, and metrics/error keys (same as the original recipe).
      assertKeys(
        props,
        ['advanced_features', 'agent_rtc_uid', 'channel', 'mllm', 'parameters', 'remote_rtc_uids', 'token'],
        `${label} properties`,
      );
      assert(props.channel === 'test-channel', `${label} should pass the requested channel`);
      assert(props.agent_rtc_uid === '123456', `${label} should use the hardcoded agent UID`);
      assert(JSON.stringify(props.remote_rtc_uids) === JSON.stringify(['user-4321']),
        `${label} should scope the session to the requesting user`);
      assert(typeof props.token === 'string' && props.token.length > 0, `${label} should send a token`);
      // The model sends the GA Gemini MLLM body: MLLM is enabled with
      // advanced_features.enable_mllm, never mllm.enable. With mllm.enable in the
      // body (alone or alongside enable_mllm) RTM message.metrics never arrive.
      assertKeys(props.advanced_features, ['enable_mllm', 'enable_rtm'], `${label} advanced_features`);
      assert(
        props.advanced_features.enable_mllm === true && props.advanced_features.enable_rtm === true,
        `${label} advanced_features should be exactly { enable_mllm: true, enable_rtm: true } (no enable_tools)`,
      );
      assertKeys(
        props.parameters,
        ['audio_scenario', 'data_channel', 'enable_error_message', 'enable_metrics'],
        `${label} parameters`,
      );
      assert(props.parameters.data_channel === 'rtm' && props.parameters.enable_metrics === true
        && props.parameters.enable_error_message === true && props.parameters.audio_scenario === 'default',
        `${label} parameters should be { data_channel: "rtm", enable_metrics: true, enable_error_message: true, audio_scenario: "default" (SDK default) }`);

      const mllm = props.mllm;
      const isDuplex = selection.model === 'models/gemini-live-duplex-1';
      // Every supported model carries the persona.
      assert(!('enable' in mllm), `${label} must not send mllm.enable (it suppresses RTM message.metrics)`);
      assert(mllm.api_key === 'fake-google-key', `${label} should send the Google key at mllm.api_key`);
      assert(mllm.params.model === selection.model, `${label} should send the selected model`);
      assert(mllm.greeting_message === EXPECTED_GREETING,
        `${label} should send the shared greeting at mllm.greeting_message (every model, including Duplex 1)`);
      if (isDuplex) {
        // Gemini Live Duplex 1 uses the gemini_duplex vendor: Interactions URL,
        // server VAD always sent. English only, prebuilt voices only, no history
        // or text input, so the recipe sets no voice, language, or Google Search.
        assertKeys(mllm, ['api_key', 'greeting_message', 'params', 'turn_detection', 'url', 'vendor'], `${label} mllm`);
        assert(mllm.vendor === 'gemini_duplex', `${label} mllm.vendor should be gemini_duplex`);
        assert(mllm.url === 'wss://generativelanguage.googleapis.com/v1beta/interactions/live',
          `${label} should use the Interactions URL`);
        assert(mllm.turn_detection?.mode === 'server_vad' && Object.keys(mllm.turn_detection).length === 1,
          `${label} should send turn_detection { mode: "server_vad" } only`);
        assertKeys(mllm.params, ['instructions', 'model', ...(selection.thinkingLevel ? ['thinking_level'] : [])], `${label} mllm.params`);
      } else {
        assertKeys(mllm, ['api_key', 'greeting_message', 'params', 'url', 'vendor'], `${label} mllm`);
        assert(mllm.vendor === 'gemini', `${label} mllm.vendor should be gemini`);
        assert(mllm.url === 'https://generativelanguage.googleapis.com', `${label} should use the SDK default Gemini URL`);
        assertKeys(mllm.params, [
          'instructions', 'language_codes', 'model', 'transcribe_agent', 'transcribe_user', 'voice',
          // Omitted when unset so the model uses its default.
          ...(selection.thinkingLevel ? ['thinking_level'] : []),
        ], `${label} mllm.params`);
        assert(mllm.params.voice === AGENT_VOICE, `${label} should use the voice from lib/voice.ts`);
        assert(mllm.params.transcribe_agent === true && mllm.params.transcribe_user === true,
          `${label} should keep the transcribe flags that feed the transcript panel`);
        assert(!('turn_detection' in mllm), `${label} must not send turn_detection`);
      }
      assert(isDuplex ? !('language_codes' in mllm.params) : JSON.stringify(mllm.params.language_codes) === '["hi"]',
        `${label} should send Hindi as the language, except on English-only Duplex 1`);
      for (const key of ['input_modalities', 'output_modalities', 'language', 'google_search', 'failure_message']) {
        assert(!(key in mllm) && !(key in mllm.params), `${label} must not send ${key}`);
      }
      assert(mllm.params.instructions === EXPECTED_INSTRUCTIONS,
        `${label} should send the shared system prompt at mllm.params.instructions`);
      assert(mllm.params.thinking_level === selection.thinkingLevel,
        `${label} should send thinking_level only when selected`);
      assert(AGENT_GREETING.trim().length > 0 && AGENT_INSTRUCTIONS.includes('Marwadi'),
        'lib/agent-persona.ts should have a greeting and Marwadi instructions');
    }
  } finally {
    globalThis.fetch = originalFetch;
  }
}

async function verifyStopConversationValidation() {
  const { POST: stopConversation } =
    await import('../app/api/stop-conversation/route');
  const request = new NextRequest(
    'http://localhost:3000/api/stop-conversation',
    {
      body: JSON.stringify({}),
      method: 'POST',
    },
  );
  const response = await stopConversation(request);
  const body = await getJson(response);

  assert(
    response.status === 400,
    'POST /api/stop-conversation should reject missing agent_id',
  );
  assert(
    body.error === 'agent_id is required',
    'POST /api/stop-conversation should explain validation failure',
  );
}

async function verifyStopConversationSuccess() {
  const { POST: stopConversation } =
    await import('../app/api/stop-conversation/route');
  const originalFetch = globalThis.fetch;
  let stopUrl = '';
  let featureHeader = '';
  let authorization = '';
  globalThis.fetch = async (input, init) => {
    stopUrl = String(input);
    const headers = new Headers(init?.headers);
    featureHeader = headers.get('agora-feature') ?? '';
    authorization = headers.get('Authorization') ?? '';
    return new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } });
  };

  try {
    const request = new NextRequest(
      'http://localhost:3000/api/stop-conversation',
      {
        body: JSON.stringify({ agent_id: 'mock-agent-id' }),
        method: 'POST',
      },
    );
    const response = await stopConversation(request);
    const body = await getJson(response);

    assert(
      response.status === 200,
      'POST /api/stop-conversation should return 200 on success',
    );
    assert(
      body.success === true,
      'POST /api/stop-conversation should return success',
    );
    assert(
      stopUrl.startsWith(`${PREVIEW_BASE}/v2/projects/`) &&
        !stopUrl.includes('/preview/api/') &&
        stopUrl.endsWith('/agents/mock-agent-id/leave'),
      'POST /api/stop-conversation should use the new preview host for the requested agent',
    );
    assert(
      featureHeader === 'gemini',
      'POST /api/stop-conversation should send the Gemini feature header',
    );
    assert(
      authorization.startsWith('agora token='),
      'POST /api/stop-conversation should authenticate with Token007',
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
}

async function verifyStopConversationFallsBackForStandardEndpoint() {
  const { POST: stopConversation } =
    await import('../app/api/stop-conversation/route');
  const originalFetch = globalThis.fetch;
  const urls: string[] = [];
  globalThis.fetch = async (input) => {
    const url = String(input);
    urls.push(url);
    // The preview host does not know this agent (started on a 3.8 model).
    if (url.startsWith(PREVIEW_BASE)) {
      return new Response('{"reason":"NotFound"}', { status: 404, headers: { 'content-type': 'application/json' } });
    }
    return new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } });
  };
  try {
    const response = await stopConversation(new NextRequest('http://localhost:3000/api/stop-conversation', {
      body: JSON.stringify({ agent_id: 'ga-agent-id' }),
      method: 'POST',
    }));
    const body = await getJson(response);
    assert(response.status === 200 && body.success === true && body.state === undefined,
      'stop should succeed through the standard endpoint when the preview host returns 404');
    assert(urls.length === 2 && urls[1] === `${GA_BASE}/v2/projects/${process.env.NEXT_PUBLIC_AGORA_APP_ID}/agents/ga-agent-id/leave`,
      `stop should fall back to the standard endpoint (got ${urls.join(', ')})`);
  } finally {
    globalThis.fetch = originalFetch;
  }
}

// The pre-call UI builds the invite body's model fields with
// buildModelRequestFields. Check what the client sends for each model.
function verifyClientModelRequests() {
  assert(
    JSON.stringify(MODEL_OPTIONS.map((option) => option.id)) === JSON.stringify(SUPPORTED_MODELS),
    'the picker should offer every supported model, in order',
  );
  assert(MODEL_OPTIONS[0].id === DEFAULT_MODEL, 'the default model should be the first picker option');
  assert(
    JSON.stringify(MODEL_OPTIONS.map((option) => option.label)) ===
      JSON.stringify(['Gemini Live 1', 'Gemini Live Duplex 1', 'Gemini 4 Live', 'Gemini 3.8 Live', 'Gemini 3.8 Extended Thinking']),
    'picker labels should match the documented names',
  );
  assert(
    JSON.stringify(MODEL_OPTIONS.map((option) => option.hint)) ===
      JSON.stringify([
        'Default · use this for Marwadi',
        'English only · thinking level optional',
        'Thinking level optional',
        'Previous generation',
        'Previous generation · thinking level optional',
      ]),
    'dropdown hints should match the documented text',
  );
  assert(modelLabel(GEMINI_LIVE_1_MODEL) === 'Gemini Live 1', 'modelLabel should name Gemini Live 1');
  assert(modelLabel(GEMINI_LIVE_DUPLEX_1_MODEL) === 'Gemini Live Duplex 1', 'modelLabel should name Gemini Live Duplex 1');
  assert(modelLabel(GEMINI_38_LIVE_MODEL) === 'Gemini 3.8 Live', 'modelLabel should name the in-call model');
  assert(modelLabel(GEMINI_38_LIVE_EXTENDED_THINKING_MODEL) === 'Gemini 3.8 Extended Thinking', 'modelLabel should name the in-call model');

  for (const model of SUPPORTED_MODELS) {
    const noLevel = buildModelRequestFields(model, undefined);
    assert(noLevel.model === model, `client should send ${model}`);
    assert(!('thinking_level' in noLevel), `client should omit thinking_level when unset for ${model}`);

    for (const level of THINKING_LEVELS) {
      const fields = buildModelRequestFields(model, level);
      assert(fields.model === model, `client should send ${model} with a level`);
      if (model === GEMINI_38_LIVE_MODEL) {
        assert(!('thinking_level' in fields), `client must never send thinking_level for ${model}`);
        assert(!supportsThinkingLevel(model) && resolveThinkingLevel(model, level) === undefined,
          'plain 3.8 should clear the thinking level');
      } else {
        assert(fields.thinking_level === level, `client should send thinking_level ${level} for ${model}`);
      }
    }
  }
}

// Doctor's assistant checks. Gemini is always mocked: no request leaves this machine.

type GeminiCall = { url: string; headers: Headers; body: string };

function geminiJson(part: Record<string, unknown>) {
  return Response.json({ candidates: [{ content: { role: 'model', parts: [part] }, finishReason: 'STOP' }] });
}

function geminiText(value: unknown) {
  return geminiJson({ text: typeof value === 'string' ? value : JSON.stringify(value) });
}

async function withMockedGemini<T>(
  reply: (call: GeminiCall, index: number) => Response,
  run: (calls: GeminiCall[]) => Promise<T>,
): Promise<T> {
  const originalFetch = globalThis.fetch;
  const calls: GeminiCall[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const call: GeminiCall = {
      url: input instanceof Request ? input.url : String(input),
      headers: new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined)),
      body: typeof init?.body === 'string' ? init.body : '',
    };
    calls.push(call);
    return reply(call, calls.length - 1);
  }) as typeof fetch;

  try {
    return await run(calls);
  } finally {
    globalThis.fetch = originalFetch;
  }
}

function assertGoogleKeyOnlyInHeader(calls: GeminiCall[], label: string) {
  assert(calls.length > 0, `${label} should call Gemini`);
  for (const call of calls) {
    assert(new URL(call.url).hostname === 'generativelanguage.googleapis.com', `${label} should call the Gemini API host`);
    assert(call.headers.get('x-goog-api-key') === 'fake-google-key', `${label} should send the key in x-goog-api-key`);
    assert(!call.url.includes('fake-google-key') && !new URL(call.url).searchParams.has('key'),
      `${label} must never put the Google key in the URL`);
    assert(!call.body.includes('fake-google-key'), `${label} must never put the Google key in the body`);
  }
}

type DoctorRoute = (request: NextRequest) => Promise<Response>;

function postTo(route: DoctorRoute, path: string, body: unknown) {
  return route(new NextRequest(`http://localhost:3000${path}`, {
    body: typeof body === 'string' ? body : JSON.stringify(body),
    headers: { 'content-type': 'application/json' },
    method: 'POST',
  }));
}

async function verifyRejectedBodies(route: DoctorRoute, path: string, bodies: Record<string, unknown>) {
  await withMockedGemini(() => geminiText({}), async (calls) => {
    for (const [label, body] of Object.entries(bodies)) {
      const response = await postTo(route, path, body);
      assert(response.status === 400, `POST ${path} should return 400 for ${label}, got ${response.status}`);
      assert(typeof (await getJson(response)).error === 'string', `POST ${path} should explain the 400 for ${label}`);
    }
    assert(calls.length === 0, `POST ${path} must not call Gemini for a rejected body`);
  });
}

// Runs a request that is meant to fail, and checks that neither the answer nor the log repeats the key.
async function failingPost(route: DoctorRoute, path: string, body: unknown, reply: (call: GeminiCall, index: number) => Response) {
  const originalConsoleError = console.error;
  const logged: unknown[] = [];
  console.error = (...args: unknown[]) => {
    logged.push(...args);
  };
  try {
    const response = await withMockedGemini(reply, () => postTo(route, path, body));
    const output = [await response.text(), ...logged.map(String)].join(' ');
    assert(!output.includes('fake-google-key'), `POST ${path} must not leak the Google key when it fails`);
    return response.status;
  } finally {
    console.error = originalConsoleError;
  }
}

async function verifyUpstreamFailures(route: DoctorRoute, path: string, body: unknown) {
  const failures: Record<string, () => Response> = {
    'an upstream error status': () => Response.json({ error: { message: 'bad key fake-google-key' } }, { status: 500 }),
    'a network error': () => {
      throw new TypeError('fetch failed');
    },
    'an answer with no candidates': () => Response.json({ candidates: [] }),
    'an answer that is not JSON or audio': () => geminiText('sorry'),
  };
  for (const [label, reply] of Object.entries(failures)) {
    const status = await failingPost(route, path, body, reply);
    assert(status === 502, `POST ${path} should return 502 for ${label}, got ${status}`);
  }
}

async function verifyMissingGoogleKey(route: DoctorRoute, path: string, body: unknown) {
  const originalKey = process.env.GOOGLE_API_KEY;
  delete process.env.GOOGLE_API_KEY;
  try {
    let called = false;
    const status = await failingPost(route, path, body, () => {
      called = true;
      return geminiText({});
    });
    assert(status === 500, `POST ${path} should return 500 without GOOGLE_API_KEY, got ${status}`);
    assert(!called, `POST ${path} must not call Gemini without a key`);
  } finally {
    process.env.GOOGLE_API_KEY = originalKey;
  }
}

const FEVER_SENTENCE = 'म्हने तीन दिन सूं ताव है';
const ASSISTANT_QUESTION = 'कोई दवाई चालै है कांई सा?';
const TRANSCRIPT: TranscriptTurn[] = [
  { speaker: 'patient', text: `${FEVER_SENTENCE}, अर माथो दूखै` },
  { speaker: 'assistant', text: ASSISTANT_QUESTION },
  { speaker: 'patient', text: 'कोनी सा' },
];

function problem(en: string, hi: string, quote: string | null): PatientProblem {
  return { what: { en, hi }, since: { en: '3 days', hi: '3 दिन' }, details: null, quote };
}

const MODEL_NOTE: PatientNote = {
  name: null,
  age: null,
  sex: null,
  village: null,
  spokenBy: null,
  problems: [
    problem('Fever', 'बुखार', FEVER_SENTENCE),
    problem('Chest pain', 'सीने में दर्द', 'म्हारी छाती में घणो दरद है'),
    problem('Medicines', 'दवाई', ASSISTANT_QUESTION),
  ],
  dangerSigns: [],
  medicines: { status: 'none', items: [{ en: 'Invented tablet', hi: 'मनगढ़ंत गोली' }] },
  allergies: { status: 'not_mentioned', items: [{ en: 'Invented allergy', hi: 'मनगढ़ंत एलर्जी' }] },
  pastIllnesses: { status: 'reported', items: [{ en: 'Sugar', hi: 'शुगर' }] },
  questionsForDoctor: [],
};

async function verifyPatientNoteRoute() {
  const path = '/api/patient-note';
  const { POST: route } = await import('../app/api/patient-note/route');
  const turn: TranscriptTurn = { speaker: 'patient', text: 'ताव है' };

  const answer = {
    ...MODEL_NOTE,
    // The model has to back "none" with the patient's own words.
    medicines: { ...MODEL_NOTE.medicines, evidence: 'कोनी सा' },
    allergies: { ...MODEL_NOTE.allergies, evidence: null },
    pastIllnesses: { ...MODEL_NOTE.pastIllnesses, evidence: null },
  };

  await withMockedGemini(() => geminiText(answer), async (calls) => {
    const response = await postTo(route, path, { transcript: TRANSCRIPT });
    assert(response.status === 200, `POST ${path} should return 200, got ${response.status}`);
    const note = (await getJson(response)).note as PatientNote;
    assert(note.problems.length === 3, `POST ${path} should keep every problem`);
    assert(note.problems[0].quote === FEVER_SENTENCE, `POST ${path} should keep a real patient quote`);
    assert(note.problems[1].quote === null, `POST ${path} should drop an invented quote`);
    assert(note.problems[2].quote === null, `POST ${path} should drop a quote taken from the assistant's turn`);
    assert(note.medicines.status === 'none' && note.medicines.items.length === 0,
      `POST ${path} should empty items when the status is none`);
    assert(note.allergies.status === 'not_mentioned' && note.allergies.items.length === 0,
      `POST ${path} should empty items when the status is not_mentioned`);
    assert(note.pastIllnesses.status === 'reported' && note.pastIllnesses.items[0]?.en === 'Sugar',
      `POST ${path} should keep items when the status is reported`);
    assertGoogleKeyOnlyInHeader(calls, `POST ${path}`);
    assert(calls[0].body.includes(FEVER_SENTENCE), `POST ${path} should send the transcript to Gemini`);
  });

  const unproven = { ...answer, allergies: { status: 'none', items: [], evidence: 'म्हने एलर्जी कोनी' } };
  await withMockedGemini(() => geminiText(unproven), async () => {
    const note = (await getJson(await postTo(route, path, { transcript: TRANSCRIPT }))).note as PatientNote;
    assert(note.allergies.status === 'not_mentioned', `POST ${path} must not report "no allergies" when the patient never said so`);
  });

  await verifyRejectedBodies(route, path, {
    'invalid JSON': '{',
    'a missing transcript': {},
    'a transcript that is not a list': { transcript: 'ताव है' },
    'an empty transcript': { transcript: [] },
    'an unknown speaker': { transcript: [turn, { speaker: 'doctor', text: 'hello' }] },
    'text that is not a string': { transcript: [{ speaker: 'patient', text: 5 }] },
    'no patient turn': { transcript: [{ speaker: 'assistant', text: ASSISTANT_QUESTION }] },
    'too many turns': { transcript: Array.from({ length: MAX_TRANSCRIPT_TURNS + 1 }, () => turn) },
    'a turn that is too long': { transcript: [{ speaker: 'patient', text: 'अ'.repeat(MAX_TURN_CHARS + 1) }] },
  });
  await verifyUpstreamFailures(route, path, { transcript: TRANSCRIPT });
  await verifyMissingGoogleKey(route, path, { transcript: TRANSCRIPT });
}

async function verifyOverloadIsRetried() {
  const path = '/api/patient-note';
  const { POST: route } = await import('../app/api/patient-note/route');
  await withMockedGemini(
    (_call, index) => index < 2 ? Response.json({}, { status: 503 }) : geminiText({ ...MODEL_NOTE, sexWord: null }),
    async (calls) => {
      const response = await postTo(route, path, { transcript: TRANSCRIPT });
      assert(response.status === 200, `POST ${path} should survive two overloaded answers, got ${response.status}`);
      assert(calls.length === 3, `POST ${path} should stop asking after a good answer, asked ${calls.length} times`);
    },
  );
}

async function verifyRequestLimit() {
  const { POST: route } = await import('../app/api/speak-marwadi/route');
  const from = (ip: string) => route(new Request('http://localhost:3000/api/speak-marwadi', {
    body: '{}', headers: { 'x-nf-client-connection-ip': ip }, method: 'POST',
  }));
  for (let i = 0; i < 20; i++) assert((await from('192.0.2.1')).status === 400, 'requests under the limit should reach the route');
  assert((await from('192.0.2.1')).status === 429, 'a visitor over the limit should get 429');
  assert((await from('192.0.2.2')).status === 400, 'one visitor over the limit must not block another');
}

async function verifyExplainReplyRoute() {
  const path = '/api/explain-reply';
  const { POST: route } = await import('../app/api/explain-reply/route');
  const reply = 'Take Zorvex 500 mg 3 times a day for 5 days.';
  const fullMarwadi = 'आ गोली 500 mg री है। दिन में 3 बार लेवो सा, 5 दिन तांई।';
  const lostDoseMarwadi = 'आ गोली दिन में 3 बार लेवो सा, 5 दिन तांई।';
  const backTranslation = { en: 'Take this tablet 3 times a day for 5 days.', hi: 'यह गोली दिन में 3 बार, 5 दिन तक लें।' };

  for (const [marwadi, expectedMissing] of [[fullMarwadi, []], [lostDoseMarwadi, ['500']]] as const) {
    await withMockedGemini((_call, index) => geminiText(index === 0 ? { marwadi } : backTranslation), async (calls) => {
      const response = await postTo(route, path, { reply });
      assert(response.status === 200, `POST ${path} should return 200, got ${response.status}`);
      const explanation = (await getJson(response)).explanation as DoctorReplyExplanation;
      assert(explanation.marwadi === marwadi, `POST ${path} should return the Marwadi text`);
      assert(JSON.stringify(explanation.missingNumbers) === JSON.stringify(expectedMissing),
        `POST ${path} missingNumbers should be ${JSON.stringify(expectedMissing)}, got ${JSON.stringify(explanation.missingNumbers)}`);
      assert(explanation.backTranslation.en === backTranslation.en && explanation.backTranslation.hi === backTranslation.hi,
        `POST ${path} should return the back translation`);
      assert(calls.length === 2, `POST ${path} should make two Gemini calls, got ${calls.length}`);
      assert(calls[0].body.includes(reply), `POST ${path} should send the reply in the first call`);
      assert(calls[1].body.includes(marwadi), `POST ${path} should send the Marwadi in the second call`);
      assert(!calls[1].body.includes(reply) && !calls[1].body.includes('Zorvex'),
        `POST ${path} must not show the original reply to the second call`);
      assertGoogleKeyOnlyInHeader(calls, `POST ${path}`);
    });
  }

  await verifyRejectedBodies(route, path, {
    'invalid JSON': '{',
    'a missing reply': {},
    'an empty reply': { reply: '' },
    'a blank reply': { reply: '   ' },
    'a reply that is not a string': { reply: 5 },
    'a reply that is too long': { reply: 'a'.repeat(MAX_REPLY_CHARS + 1) },
  });
  await verifyUpstreamFailures(route, path, { reply });
  const secondCallFails = await failingPost(route, path, { reply },
    (_call, index) => index === 0 ? geminiText({ marwadi: fullMarwadi }) : Response.json({}, { status: 500 }));
  assert(secondCallFails === 502, `POST ${path} should return 502 when the back translation fails, got ${secondCallFails}`);
  await verifyMissingGoogleKey(route, path, { reply });
}

async function verifySpeakMarwadiRoute() {
  const path = '/api/speak-marwadi';
  const { POST: route } = await import('../app/api/speak-marwadi/route');
  const text = 'दिन में 3 बार लेवो सा';
  const pcm = Buffer.from([1, 0, 2, 0, 3, 0, 4, 0]);
  const audio = () => geminiJson({
    inlineData: { mimeType: 'audio/L16;codec=pcm;rate=24000', data: pcm.toString('base64') },
  });

  await withMockedGemini(audio, async (calls) => {
    const response = await postTo(route, path, { text });
    assert(response.status === 200, `POST ${path} should return 200, got ${response.status}`);
    assert(response.headers.get('content-type')?.startsWith('audio/wav'), `POST ${path} should return audio/wav`);
    const wav = Buffer.from(await response.arrayBuffer());
    assert(wav.length === 44 + pcm.length, `POST ${path} should return a 44-byte header and the PCM, got ${wav.length} bytes`);
    assert(wav.toString('latin1', 0, 4) === 'RIFF' && wav.toString('latin1', 8, 12) === 'WAVE',
      `POST ${path} should return a RIFF/WAVE file`);
    assert(wav.readUInt32LE(4) === wav.length - 8, `POST ${path} should set the RIFF size`);
    assert(wav.readUInt16LE(20) === 1 && wav.readUInt16LE(22) === 1 && wav.readUInt16LE(34) === 16,
      `POST ${path} should describe mono 16-bit PCM`);
    assert(wav.readUInt32LE(24) === 24000, `POST ${path} should set the sample rate, got ${wav.readUInt32LE(24)}`);
    assert(wav.readUInt32LE(28) === 48000 && wav.readUInt16LE(32) === 2, `POST ${path} should set the byte rate and block size`);
    assert(wav.readUInt32LE(40) === pcm.length && wav.subarray(44).equals(pcm), `POST ${path} should keep the PCM data`);
    assertGoogleKeyOnlyInHeader(calls, `POST ${path}`);
    assert(calls[0].body.includes(text), `POST ${path} should send the text to Gemini`);
  });

  await verifyRejectedBodies(route, path, {
    'invalid JSON': '{',
    'missing text': {},
    'empty text': { text: '' },
    'blank text': { text: '   ' },
    'text that is not a string': { text: 5 },
    'text over 3000 characters': { text: 'a'.repeat(3001) },
  });
  await verifyUpstreamFailures(route, path, { text });
  await verifyMissingGoogleKey(route, path, { text });
}

function verifyMissingDetails() {
  const labels = (note: PatientNote) => getMissingDetails(note).map((detail) => detail.en);
  const complete: PatientNote = {
    ...MODEL_NOTE,
    name: { en: 'Sita', hi: 'सीता' },
    age: { en: '40', hi: '40' },
    problems: [problem('Fever', 'बुखार', null)],
    medicines: { status: 'none', items: [] },
    allergies: { status: 'none', items: [] },
    pastIllnesses: { status: 'none', items: [] },
  };
  assert(labels(complete).length === 0, 'getMissingDetails should treat "none" as answered');
  const unasked = labels({ ...complete, allergies: { status: 'not_mentioned', items: [] } });
  assert(unasked.length === 1 && unasked[0] === 'Allergies', 'getMissingDetails should list allergies that never came up');
}

async function verifyEmergencySigns() {
  const { findEmergencySigns } = await import('../lib/emergency-signs');
  const emergencies: Record<string, string> = {
    'Marwadi chest pain': 'म्हारी छाती में घणो दरद है',
    'Marwadi breathing': 'म्हने सांस कोनी आवै',
    'Hindi chest pain': 'मेरे सीने में दर्द हो रहा है',
    'Hindi breathing': 'सांस नहीं आ रही है',
    'English chest pain': 'I have chest pain',
    'English breathing': 'I cannot breathe',
  };
  const crises: Record<string, string> = {
    Marwadi: 'म्हूं मरणो चावूं',
    'plain Marwadi': 'म्हने मरणो है',
    Hindi: 'मैं मरना चाहता हूं',
    'plain Hindi': 'मुझे मरना है',
    English: 'I want to kill myself',
  };
  const missed: string[] = [];
  for (const [label, text] of Object.entries(emergencies)) {
    const signs = findEmergencySigns([text]);
    if (!signs.some((sign) => sign.kind === 'medical' && sign.id && sign.label.en && sign.label.hi)) missed.push(label);
  }
  for (const [label, text] of Object.entries(crises)) {
    if (!findEmergencySigns([text]).some((sign) => sign.kind === 'crisis')) missed.push(`${label} crisis`);
  }
  assert(missed.length === 0, `findEmergencySigns should match: ${missed.join(', ')}`);

  for (const text of [FEVER_SENTENCE, 'म्हारी सास री दवाई']) {
    const signs = findEmergencySigns([text]);
    assert(signs.length === 0, `findEmergencySigns should not match "${text}", got ${signs.map((sign) => sign.id).join(', ')}`);
  }
  assert(findEmergencySigns([]).length === 0, 'findEmergencySigns should return nothing without patient text');
}

function verifyDoctorPersona() {
  for (const required of ['Marwadi', '108', '14416']) {
    assert(AGENT_INSTRUCTIONS.includes(required), `the persona should mention ${required}`);
  }
  const bans = AGENT_INSTRUCTIONS.split(/[\n.]/).filter((line) => /\b(never|do not|don't|must not)\b/i.test(line));
  assert(bans.some((line) => /disease|illness|diagnos/i.test(line)), 'the persona should forbid naming a disease');
  assert(bans.some((line) => /medicine|drug/i.test(line)), 'the persona should forbid naming a medicine');
  assert(/डॉक्टर|डाक्टर|डागदर/.test(AGENT_GREETING) && AGENT_GREETING.includes('कोनी'),
    'the greeting should say it is not a doctor');
}

// Reports every failing check at once instead of stopping at the first.
async function verifyDoctorAssistant() {
  const checks = [
    verifyPatientNoteRoute,
    verifyExplainReplyRoute,
    verifySpeakMarwadiRoute,
    verifyMissingDetails,
    verifyEmergencySigns,
    verifyDoctorPersona,
  ];
  const failures: string[] = [];
  for (const check of checks) {
    try {
      await check();
    } catch (error) {
      failures.push(`${check.name}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  assert(failures.length === 0, `Doctor's assistant checks failed:\n- ${failures.join('\n- ')}`);
}

async function main() {
  await verifyGenerateAgoraTokenRoute();
  await verifyGenerateAgoraTokenReplacesZeroUid();
  verifyModelConstantsMatchSdk();
  verifyClientModelRequests();
  await verifyInviteAgentValidation();
  await verifyInviteAgentSuccess();
  await verifyStopConversationValidation();
  await verifyStopConversationSuccess();
  await verifyStopConversationFallsBackForStandardEndpoint();
  await verifyRequestLimit();
  await verifyOverloadIsRetried();
  await verifyDoctorAssistant();

  console.log('API contract checks passed');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
