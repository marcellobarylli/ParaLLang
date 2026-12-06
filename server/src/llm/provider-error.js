import { AppError } from '../errors.js';

const definitions = {
  'missing-cli': {
    code: 'CLI_MISSING', status: 503, retryable: false,
    message: 'The selected provider CLI was not found. Install its official CLI or set the matching CLI path, then restart Journathan Returns.',
  },
  'unsupported-configuration': {
    code: 'CLI_UNSUPPORTED', status: 503, retryable: false,
    message: 'The selected CLI cannot provide the required isolated subscription mode. Update its configuration or choose a compatible installed version.',
  },
  authentication: {
    code: 'CLI_AUTH_REQUIRED', status: 503, retryable: false,
    message: 'The selected CLI is not signed in with its native subscription. Sign in with the official CLI, run npm run check:provider, then retry.',
  },
  'model-unavailable': {
    code: 'CLI_MODEL_UNAVAILABLE', status: 503, retryable: false,
    message: 'The requested model is unavailable for this CLI subscription. Set LLM_MODEL to a model available to the signed-in account (LLM_MODEL=default uses the account\'s own default with claude-cli).',
  },
  quota: {
    code: 'CLI_QUOTA_EXHAUSTED', status: 429, retryable: true,
    message: 'The selected CLI subscription has reached a usage limit. Wait for access to recover, then retry this unchanged response.',
  },
  busy: {
    code: 'CLI_BUSY', status: 503, retryable: true,
    message: 'The local provider queue is full. Wait for the current requests to finish, then retry.',
  },
  timeout: {
    code: 'CLI_TIMEOUT', status: 504, retryable: true,
    message: 'The selected CLI did not finish before the configured deadline. Your progress was not changed; retry when ready.',
  },
  'output-limit': {
    code: 'CLI_OUTPUT_LIMIT', status: 503, retryable: true,
    message: 'The selected CLI produced more output than Journathan Returns can safely accept. Your progress was not changed.',
  },
  'invalid-response': {
    code: 'CLI_INVALID_RESPONSE', status: 503, retryable: true,
    message: 'The selected CLI returned an invalid structured response. Your progress was not changed; retry when ready.',
  },
  interrupted: {
    code: 'CLI_INTERRUPTED', status: 503, retryable: true,
    message: 'The selected CLI process was interrupted. Your progress was not changed; retry after the server is ready.',
  },
  process: {
    code: 'CLI_PROCESS_FAILURE', status: 503, retryable: true,
    message: 'The selected CLI process did not complete successfully. Check provider setup, then retry.',
  },
  // Round 171: a friend's turn on the hosted server runs on Gemini (llm/friend-router.js). These three tell the page to
  // show the steps for connecting a free key.
  'model-setup': {
    code: 'MODEL_SETUP_REQUIRED', status: 503, retryable: false,
    message: 'No AI model is connected for you yet. Add a free Gemini key to play.',
  },
  'model-key-invalid': {
    code: 'MODEL_KEY_INVALID', status: 503, retryable: false,
    message: 'Google did not accept the Gemini key. Check it, or make a new one.',
  },
  'model-quota': {
    code: 'MODEL_QUOTA_EXHAUSTED', status: 429, retryable: true,
    message: 'The free Gemini allowance in use has run out for now. Add your own free key to keep playing, or try again later.',
  },
  provider: {
    code: 'PROVIDER_FAILURE', status: 503, retryable: true,
    message: 'The selected provider is temporarily unavailable. Your progress was not changed; retry in a moment.',
  },
};

export class ProviderError extends AppError {
  constructor(category, { provider, exitCode, signal, elapsedMs, internal } = {}) {
    const definition = definitions[category] ?? definitions.provider;
    super(definition.message, {
      status: definition.status,
      code: definition.code,
      retryable: definition.retryable,
    });
    this.name = 'ProviderError';
    this.category = definitions[category] ? category : 'provider';
    this.provider = provider;
    this.logFields = {
      ...(provider ? { provider } : {}),
      category: this.category,
      ...(Number.isInteger(exitCode) ? { exitCode } : {}),
      ...(signal ? { signal } : {}),
      ...(Number.isFinite(elapsedMs) ? { elapsedMs: Math.round(elapsedMs) } : {}),
    };
    if (internal !== undefined) Object.defineProperty(this, 'internal', { value: internal, enumerable: false });
  }
}

const categoryCodes = new Map([
  ['authentication_error', 'authentication'], ['not_logged_in', 'authentication'], ['login_required', 'authentication'],
  ['model_not_found', 'model-unavailable'], ['invalid_model', 'model-unavailable'], ['model_unavailable', 'model-unavailable'],
  ['quota_exceeded', 'quota'], ['usage_limit_reached', 'quota'],
]);

export function providerErrorFromMachineCode(code, fields = {}) {
  return new ProviderError(categoryCodes.get(String(code ?? '').toLowerCase()) ?? 'provider', fields);
}

// Round 257: a failure that says the model's credit or access is gone (not a passing overload): the server then
// plays encounters as Word Pop for a while (LearningService.callProvider, `SPENT_LATCH_MS`). Anthropic answers a
// spent credit with 400 "Your credit balance is too low…", a billing error with 402; Google a spent quota with 429
// RESOURCE_EXHAUSTED; a revoked key is 401 or 403.
const SPENT_WORDS = /credit balance|billing|insufficient|quota|resource_exhausted|spend limit|usage limit/i;
const SPENT_CATEGORIES = new Set(['quota', 'authentication', 'model-setup', 'model-key-invalid', 'model-quota']);
export function isSpent(error) {
  if (!error) return false;
  if (error instanceof ProviderError) return SPENT_CATEGORIES.has(error.category);
  const status = Number(error.status);
  const said = `${error.apiMessage ?? ''} ${error.error?.message ?? ''} ${error.error?.error?.message ?? ''} ${error.error?.status ?? ''} ${error.type ?? ''} ${error.message ?? ''}`;
  if (status === 401 || status === 402) return true;
  if ([400, 403, 429].includes(status)) return SPENT_WORDS.test(said) || /billing_error|permission_error/.test(said);
  return false;
}

// Round 257 (amendment): a failure that says the model is out of reach for now (not a bad reply): unreachable, timed
// out, overloaded, rate limited, or the CLI unable to run. The server then skips that model for a while.
const DOWN_CATEGORIES = new Set(['missing-cli', 'unsupported-configuration', 'model-unavailable', 'busy', 'timeout', 'interrupted', 'process', 'provider']);
export function isDown(error) {
  if (!error) return false;
  if (error instanceof ProviderError) return DOWN_CATEGORIES.has(error.category);
  const status = Number(error.status);
  if (status >= 500 || status === 408 || status === 429) return true;
  if (['APIConnectionError', 'APIConnectionTimeoutError', 'AbortError', 'TimeoutError'].includes(error.name)) return true;
  return /timed? ?out|ECONNRE|ENOTFOUND|EAI_AGAIN|fetch failed|network|socket hang up/i.test(String(error.message ?? ''));
}
