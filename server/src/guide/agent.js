import Anthropic from '@anthropic-ai/sdk';
import { READ_LINES } from './source.js';

// The game guide (the owner, 2026-12-06): a player asks about the game ("is there a setting for…", "can I…") and
// Claude answers from the game's own code, as deployed. It runs on CLAUDE_API_KEY, the key the encounters use for
// friends' turns (round 183). Its only tools read the copy of the repository in the server's image (source.js): it
// cannot write, run or fetch anything.
export const GUIDE_DEFAULT_MODEL = 'claude-opus-5-5';
export const GUIDE_ROUNDS = 10; // looks at the code before it must answer
const MAX_TOKENS = 16_000;
const TIMEOUT_MS = 120_000;
const MAX_TURNS = 20;
const QUESTION_CHARS = 4_000;
const ANSWER_CHARS = 8_000;

export const GUIDE_TOOLS = [
  {
    name: 'list_directory',
    description: 'List the files and folders directly inside a folder of the game\'s repository (the root when path is empty), with the number of files in each folder.',
    input_schema: { type: 'object', properties: { path: { type: 'string', description: 'A folder, such as client/src/components. Empty for the root.' } }, required: [], additionalProperties: false },
  },
  {
    name: 'find_files',
    description: 'Find files whose path holds every word given, case ignored. For example "settings sheet" finds client/src/components/SettingsSheet.jsx.',
    input_schema: { type: 'object', properties: { pattern: { type: 'string', description: 'Words of the file\'s path.' } }, required: ['pattern'], additionalProperties: false },
  },
  {
    name: 'search_code',
    description: 'Search every readable file (or those under path) for lines holding the text, case ignored. Returns file:line: text for up to 80 lines.',
    input_schema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'The text to look for, or a JavaScript regular expression when regex is true.' },
        path: { type: 'string', description: 'Optional: a folder or file to search in, such as client/src.' },
        regex: { type: 'boolean', description: 'Treat query as a regular expression.' },
      },
      required: ['query'],
      additionalProperties: false,
    },
  },
  {
    name: 'read_file',
    description: `Read a file of the repository with line numbers, up to ${READ_LINES} lines from offset (the first line is 1).`,
    input_schema: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'The file, such as client/src/components/SettingsSheet.jsx.' },
        offset: { type: 'integer', description: 'The first line to read; 1 by default.' },
        limit: { type: 'integer', description: `How many lines; ${READ_LINES} at most.` },
      },
      required: ['path'],
      additionalProperties: false,
    },
  },
];

export function guideSystemPrompt({ commit = null } = {}) {
  return `You are the game guide of Journathan Returns (the repository and older documents call it ParaLLang or Inkspore), a language-learning game played in the browser. Players ask you what the game can do: whether there is a setting for something, how to do something, where something is, why something happens.

You answer from the game's own code. The tools read a copy of the repository as it is deployed now${commit ? ` (commit ${commit.slice(0, 7)})` : ''}: the web client the players use (client/src, with the 3D scenes in aesthetic/src), the server (server/src), the content (content/: characters, encounters, vocabulary, the curriculum), the prompts, STATUS.md (a log of every change, newest first) and the design notes (docs/, parallang.md, parallang_obsidian/). The settings a player can change are in client/src/components/SettingsSheet.jsx; the game menu is GameMenu in client/src/components/DungeonScreen.jsx. You can only read: you cannot change the game, its settings or a player's save, and you never offer to.

Look before you answer. Search for the words of the question, read the code that decides it, then answer. Do not guess from a file's name, and do not answer from memory of other games.

How to answer:
- Answer the question first, in plain words for a player: yes or no, then what to do (for example: Menu, then Settings, then the switch's label as the screen shows it).
- Give the setting's or button's label as the code shows it, in quotation marks.
- If the game cannot do it, say so, and name the nearest thing it can do, if there is one.
- Name a file only when the player asks how something works, or when it helps them tell a developer where to look.
- Keep it short: a few sentences, or a short list for steps. No headings.
- If the code does not settle the question, say what you found and what you could not find.`;
}

const asText = (value, limit) => String(value ?? '').slice(0, limit);

// The conversation as the page keeps it: [{ role: 'user' | 'guide', text }], the player's question last.
export function guideMessages(history) {
  if (!Array.isArray(history) || !history.length) throw new GuideError('Ask the guide something.', 'GUIDE_EMPTY', 400);
  const turns = history.slice(-MAX_TURNS).map((turn) => (turn?.role === 'guide'
    ? { role: 'assistant', content: asText(turn.text, ANSWER_CHARS) }
    : { role: 'user', content: asText(turn?.text, QUESTION_CHARS) }))
    .filter((turn) => turn.content.trim());
  while (turns[0] && turns[0].role !== 'user') turns.shift();
  if (turns.at(-1)?.role !== 'user') throw new GuideError('Ask the guide something.', 'GUIDE_EMPTY', 400);
  const joined = [];
  for (const turn of turns) {
    const last = joined.at(-1);
    if (last?.role === turn.role) last.content += `\n\n${turn.content}`;
    else joined.push({ ...turn });
  }
  return joined;
}

export class GuideError extends Error {
  constructor(message, code = 'GUIDE_FAILED', status = 502) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

async function runTool(source, call) {
  const input = call.input && typeof call.input === 'object' ? call.input : {};
  switch (call.name) {
    case 'list_directory': return source.list(typeof input.path === 'string' ? input.path : '');
    case 'find_files': return source.find(input.pattern);
    case 'search_code': return source.search(input.query, { path: typeof input.path === 'string' ? input.path : '', regex: input.regex === true });
    case 'read_file': return source.read(input.path, { offset: input.offset, limit: input.limit });
    default: throw new Error(`The guide has no tool "${call.name}".`);
  }
}

export class GameGuide {
  constructor({ apiKey = null, client = null, model = null, effort = 'medium', source, commit = null, rounds = GUIDE_ROUNDS }) {
    if (!client && !apiKey) throw new Error('The game guide needs a Claude API key (CLAUDE_API_KEY).');
    if (!source) throw new Error('The game guide needs the source it reads.');
    this.client = client ?? new Anthropic({ apiKey, timeout: TIMEOUT_MS, maxRetries: 2 });
    this.model = model || GUIDE_DEFAULT_MODEL;
    this.effort = effort;
    this.source = source;
    this.commit = commit;
    this.rounds = rounds;
    this.system = guideSystemPrompt({ commit });
  }

  // Answers the last question of `history`. Returns { answer, looked: [tool calls made], model, commit }.
  async ask(history, { signal } = {}) {
    const messages = guideMessages(history);
    const looked = [];
    for (let round = 0; ; round += 1) {
      const last = round >= this.rounds;
      let response;
      try {
        response = await this.client.beta.messages.create({
          model: this.model,
          max_tokens: MAX_TOKENS,
          system: this.system,
          tools: GUIDE_TOOLS,
          messages,
          cache_control: { type: 'ephemeral' },
          output_config: { effort: this.effort },
          // A request Claude declines is tried again on the model the API picks for that kind of refusal.
          betas: ['server-side-fallback-2026-07-01'],
          fallbacks: 'default',
          ...(last ? { tool_choice: { type: 'none' } } : {}),
        }, signal ? { signal } : undefined);
      } catch (error) {
        if (signal?.aborted) throw error;
        throw new GuideError(`Claude did not answer: ${error?.message ?? error}`);
      }
      if (response.stop_reason === 'refusal') throw new GuideError('Claude declined to answer that question.', 'GUIDE_DECLINED', 422);
      if (response.stop_reason === 'max_tokens') throw new GuideError('The guide ran out of room before it finished. Ask a narrower question.');
      messages.push({ role: 'assistant', content: response.content });
      if (response.stop_reason === 'pause_turn') continue;
      const calls = response.content.filter((block) => block.type === 'tool_use');
      if (!calls.length) {
        const answer = response.content.filter((block) => block.type === 'text').map((block) => block.text).join('').trim();
        if (!answer) throw new GuideError('The guide came back without an answer. Ask again.');
        return { answer, looked, model: response.model ?? this.model, commit: this.commit };
      }
      const results = await Promise.all(calls.map(async (call) => {
        looked.push({ tool: call.name, input: call.input });
        try { return { type: 'tool_result', tool_use_id: call.id, content: await runTool(this.source, call) }; }
        catch (error) { return { type: 'tool_result', tool_use_id: call.id, content: String(error?.message ?? error), is_error: true }; }
      }));
      const content = round + 1 >= this.rounds
        ? [...results, { type: 'text', text: 'That was your last look at the code. Answer now from what you have read.' }]
        : results;
      messages.push({ role: 'user', content });
    }
  }
}
