import express from 'express';
import cors from 'cors';
import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import { createEncounterRouter } from './routes/encounter.js';
import { AppError, OUTDATED_CLIENT, requireClient } from './errors.js';
import { currentRequest, requestContext } from './request-context.js';
import { clientAddress } from './players.js';
import { LinkCodes } from './link-codes.js';
import { STYLE_HEADER, parseStyle } from './style.js';
import { GuideError } from './guide/agent.js';
import { DEFAULT_SOURCE, SOURCE_LANGUAGES, gameKey } from './source-language.js';

const digest = (value) => createHash('sha256').update(String(value)).digest();

// Optional shared secret (PARALLANG_TOKEN): when set, every request except the health check needs the
// X-ParaLLang-Token header with that value. Round 092 (review R1.1): an allowlist of one path, compared as the router
// matches it (Express 5 is case-insensitive and ignores a trailing slash), so /API/world is not a way around it.
// Unknown paths are 401 without the token, not 404. CORS preflights are answered by cors() before this check.
const isHealth = (path) => path.toLowerCase().replace(/\/+$/, '') === '/api/health';
// Round 171: PARALLANG_FRIEND_CODE is a second code that opens the same game to the owner's friends. Their turns run
// on Gemini (llm/friend-router.js); the request's access ('owner' or 'friend') and the friend's own Gemini key, if they
// sent one as X-Gemini-Key, are kept in the request context for the rest of the request.
const matches = (given, expected) => Boolean(given && expected && timingSafeEqual(digest(given), expected));
// Round 257: with `demo` on, a request with no valid code but X-ParaLLang-Demo: 1 plays the public demo
// (access 'demo': a few conversations with the model, then Word Pop; LearningService.openSession).
function requireToken(token, friendCode, demo = false) {
  const expected = digest(token);
  const friend = friendCode ? digest(friendCode) : null;
  return (req, res, next) => {
    if (isHealth(req.path)) return next();
    const given = req.get('X-ParaLLang-Token');
    if (matches(given, expected)) return requestContext.run({ access: 'owner' }, next);
    if (matches(given, friend)) return requestContext.run({ access: 'friend', geminiKey: req.get(GEMINI_KEY_HEADER)?.trim() || null }, next);
    if (demo && !given && req.get(DEMO_HEADER) === '1') return requestContext.run({ access: 'demo' }, next);
    return next(new AppError('A valid X-ParaLLang-Token header is required.', { status: 401, code: 'UNAUTHORIZED' }));
  };
}
export const DEMO_HEADER = 'X-ParaLLang-Demo';
export const GEMINI_KEY_HEADER = 'X-Gemini-Key';

// Round 181: one server plays several languages. Each language has its own service (content, saves, Spellbook), and a
// request names its game's language in X-ParaLLang-Language; a request without it plays the server's default, as
// every client before round 181 did. A language the server does not play is refused, not swapped for another.
export const LANGUAGE_HEADER = 'X-ParaLLang-Language';
// 2026-12-07 (the owner): the player's own language (source-language.js) in X-ParaLLang-Source. A game played from
// English sends none, as before; a German game sends `de`. Each pair of target and source has its own service, under
// the key `gameKey` gives it.
export const SOURCE_HEADER = 'X-ParaLLang-Source';

export function createApp({ service, services: given = null, defaultLanguage = null, logger = console, token = null, friendCode = null, saves = null, narratorVoice = null, demo = false, players = null, cloudflare = false, links = new LinkCodes(), guide = null, guideLimit = 3 }) {
  // A service without content (a test's stub) plays under its own key and lists no language.
  const services = new Map(given ? Object.entries(given) : [[service.content?.language?.code ?? 'default', service]]);
  const targetOf = (key) => services.get(key)?.content?.language?.code ?? key;
  const sourceOf = (key) => services.get(key)?.content?.source?.code ?? DEFAULT_SOURCE;
  const fallback = defaultLanguage && services.has(defaultLanguage) ? defaultLanguage : services.keys().next().value;
  // The languages to learn, each once, with the sources it is played from when that is not English alone.
  const sourcesOfTarget = new Map();
  for (const key of services.keys()) sourcesOfTarget.set(targetOf(key), [...(sourcesOfTarget.get(targetOf(key)) ?? []), sourceOf(key)]);
  const languages = [];
  for (const each of services.values()) {
    const language = each.content?.language;
    if (!language || languages.some((entry) => entry.code === language.code)) continue;
    const sources = sourcesOfTarget.get(language.code);
    languages.push({ code: language.code, name: language.name, tag: language.tag, ...(sources.length === 1 && sources[0] === DEFAULT_SOURCE ? {} : { sources }) });
  }
  const sourceCodes = [...new Set([...services.keys()].map(sourceOf))];
  const sourceLanguages = sourceCodes.length > 1 || sourceCodes[0] !== DEFAULT_SOURCE ? sourceCodes.map((code) => SOURCE_LANGUAGES[code]).filter(Boolean) : null;
  // The service a request plays: its language and source; with no source, English, or else the first the language has.
  const keyOf = (req) => {
    const target = req.get(LANGUAGE_HEADER)?.trim().toLowerCase() || targetOf(fallback);
    const source = req.get(SOURCE_HEADER)?.trim().toLowerCase();
    if (source) return gameKey(target, source);
    if (services.has(target)) return target;
    return [...services.keys()].find((key) => targetOf(key) === target) ?? target;
  };
  const app = express();
  app.use(cors());
  // Round 145: with `saves` (where the saves are kept, and whether the last copy to GitHub went through) the health
  // check says so, so the owner can see from outside that the store is the one they set up.
  // Round 181: the languages are public, as the health check is, so a page can offer them before it has a token.
  app.get('/api/health', (req, res) => res.json({ status: 'ok', languages, defaultLanguage: targetOf(fallback), ...(sourceLanguages ? { sourceLanguages } : {}), ...(saves ? { saves: saves() } : {}), ...(narratorVoice?.status ? { narrator: narratorVoice.status() } : {}), ...(guide ? { guide: { model: guide.model, commit: guide.commit } } : {}) })); // round 202: whether the narrator has a hosted voice, and how its last call went
  if (token) app.use(requireToken(token, friendCode, demo));
  else app.use((req, res, next) => requestContext.run({ access: 'owner' }, next));
  // The owner (2026-12-05): the player's Minimalist and Absurdist switches (style.js), for the prompts of this request.
  app.use((req, res, next) => { const context = currentRequest(); const style = parseStyle(req.get(STYLE_HEADER)); if (context && style) context.style = style; next(); });
  // Round 257: who is playing, by a keyed hash of their address (players.js); the address is not kept.
  if (players) app.use((req, res, next) => { const context = currentRequest(); if (context) context.player = players.seen(clientAddress(req, { cloudflare }), context.access); next(); });
  // Round 257: the owner's count of players (owner's token only).
  app.get('/api/stats', (req, res, next) => {
    if (currentRequest()?.access !== 'owner' || !token) return next(new AppError('The player counts are the owner\'s.', { status: 403, code: 'OWNER_ONLY' }));
    if (!players) return next(new AppError('This server does not count players.', { status: 404, code: 'NO_STATS' }));
    return res.json(players.stats());
  });
  // Device link codes (link-codes.js, 2026-12-02): a device asks for a code for its run (in its game's language), and
  // another device trades the code for that run: the learner id, the language, the slot's own settings and a fresh
  // copy of the save for its browser. Both routes stand outside the language's routes, since the second device does
  // not yet know the language. Wrong guesses are counted per address (hashed; never kept as it is).
  const guesser = (req) => {
    const address = clientAddress(req, { cloudflare });
    return players?.hash ? players.hash(address) : digest(address).toString('hex').slice(0, 16);
  };
  app.post('/api/link', express.json({ limit: '4kb' }), async (req, res, next) => {
    try {
      const key = keyOf(req);
      const service = services.get(key);
      if (!service) throw new AppError(`This server does not play the language "${key}".`, { status: 400, code: 'LANGUAGE_UNAVAILABLE' });
      const learnerId = req.get('X-Learner-Id');
      await service.exportSave(learnerId); // a learner the server does not hold is refused, as on every other route
      const source = sourceOf(key);
      res.json(links.create({ learnerId, language: targetOf(key), ...(source !== DEFAULT_SOURCE ? { source } : {}), slot: req.body?.slot }));
    } catch (error) { next(error); }
  });
  app.post('/api/link/redeem', express.json({ limit: '4kb' }), async (req, res, next) => {
    try {
      const who = guesser(req);
      if (links.blocked(who)) throw new AppError('Too many codes that were not right. Wait ten minutes and try again.', { status: 429, code: 'LINK_GUESSES' });
      const run = links.redeem(req.body?.code, who);
      if (!run) throw new AppError('That code is not in use. A code works once, for ten minutes: make a new one on the other device.', { status: 404, code: 'LINK_UNKNOWN' });
      let copy;
      try { copy = await services.get(gameKey(run.language, run.source ?? DEFAULT_SOURCE)).exportSave(run.learnerId); }
      catch { throw new AppError('The server no longer holds that run. Open it on the other device first, then make a new code.', { status: 404, code: 'LINK_RUN_LOST' }); }
      res.json({ ...run, copy });
    } catch (error) { next(error); }
  });
  // Round 202: the narrator's hosted voice. The text to read comes in, a sound file goes out; a friend's own Gemini
  // key is used when they sent one. Without a voice (no key on the server) the answer is NARRATOR_UNAVAILABLE and the
  // page reads with the device's voice.
  app.post('/api/narrate', express.json({ limit: '16kb' }), async (req, res, next) => {
    try {
      // Round 257: the demo reads with the device's voice; the hosted voice is paid for.
      if (!narratorVoice || currentRequest()?.access === 'demo') throw new AppError('The narrator has no hosted voice on this server.', { status: 503, code: 'NARRATOR_UNAVAILABLE', details: { pause: false } });
      const clip = await narratorVoice.speak(req.body?.text, { apiKey: currentRequest()?.geminiKey ?? null, voice: req.body?.voice ?? null, style: req.body?.style ?? null, gender: req.body?.gender ?? null, character: typeof req.body?.character === 'string' ? req.body.character.slice(0, 200) : null }); // 2026-12-05: `style: 'dialogue'`, a character's line
      res.set({ 'Content-Type': clip.type, 'Cache-Control': 'private, max-age=86400' }).send(clip.audio);
    } catch (error) { next(error); }
  });
  // The game guide (the owner, 2026-12-06): a question about the game, answered by Claude from the game's code
  // (guide/agent.js), on CLAUDE_API_KEY. The page sends the conversation so far; the server keeps none of it. The
  // owner and friends may ask; the public demo may not (it is paid for). At most `guideLimit` questions at once.
  let guideRuns = 0;
  app.post('/api/guide', express.json({ limit: '64kb' }), async (req, res, next) => {
    let counted = false;
    try {
      if (currentRequest()?.access === 'demo') throw new AppError('The game guide is for players with a code.', { status: 403, code: 'GUIDE_NOT_IN_DEMO' });
      if (!guide) throw new AppError('The game guide needs a Claude API key on the server (CLAUDE_API_KEY).', { status: 503, code: 'GUIDE_UNAVAILABLE' });
      if (guideRuns >= guideLimit) throw new AppError('The guide is answering other questions. Ask again in a minute.', { status: 429, code: 'GUIDE_BUSY', retryable: true });
      guideRuns += 1;
      counted = true;
      const stop = new AbortController();
      res.on('close', () => { if (!res.writableEnded) stop.abort(); });
      res.json(await guide.ask(req.body?.history, { signal: stop.signal }));
    } catch (error) {
      next(error instanceof GuideError ? new AppError(error.message, { status: error.status, code: error.code, retryable: error.status >= 500 }) : error);
    } finally {
      if (counted) guideRuns -= 1;
    }
  });
  const routers = new Map([...services].map(([code, each]) => [code, gameRoutes(each, languages, sourceLanguages)]));
  app.use((req, res, next) => {
    const asked = keyOf(req);
    const router = routers.get(asked);
    if (!router) {
      const playable = [...new Set([...services.keys()].map(targetOf))];
      return next(new AppError(`This server does not play the language "${asked}". It plays: ${[...services.keys()].join(', ')}.`, {
        status: 400, code: 'LANGUAGE_UNAVAILABLE', details: { languages: playable },
      }));
    }
    return router(req, res, next);
  });
  app.use((error, req, res, _next) => {
    const requestId = randomUUID();
    const isAppError = error instanceof AppError;
    const appError = isAppError ? error : new AppError('An unexpected server error occurred.');
    const safeFields = appError.logFields ? ` ${JSON.stringify(appError.logFields)}` : '';
    const unexpectedMessage = isAppError ? '' : ` ${error.message}`;
    logger.error?.(`[${requestId}] ${appError.code}${safeFields}${unexpectedMessage}`);
    res.status(appError.status).json({
      error: { code: appError.code, message: appError.message, retryable: appError.retryable, requestId, details: appError.details },
    });
  });
  return app;
}

// The game's routes for one language's service.
function gameRoutes(service, languages, sourceLanguages = null) {
  const app = express.Router();
  // Round 144: a save put back from the player's own copy. A save is larger than any other request (about 150 kB
  // after long play), so this one route reads its body with its own limit, before the small one below.
  app.post('/api/save/restore', express.json({ limit: '2mb' }), async (req, res, next) => {
    try { res.json(await service.restoreSave(req.body ?? {})); }
    catch (error) { next(error); }
  });
  app.use(express.json({ limit: '32kb' }));

  app.post('/api/learner', async (req, res, next) => {
    // Round 181: with the languages the server plays, so a new game's title can offer them without another request.
    try { res.status(req.body?.learnerId ? 200 : 201).json({ ...(await service.createOrRecoverLearner(req.body?.learnerId)), languages, ...(sourceLanguages ? { sourceLanguages } : {}) }); }
    catch (error) { next(error); }
  });
  // Round 039: deletes the learner named by X-Learner-Id (the app's "Remove" on the Saves screen).
  app.delete('/api/learner', async (req, res, next) => {
    try { res.json(await service.deleteLearner(req.get('X-Learner-Id'))); }
    catch (error) { next(error); }
  });
  app.use('/api/encounter', createEncounterRouter(service));
  app.get('/api/onboarding', (req, res) => res.json(service.getOnboarding()));

  app.get('/api/world', async (req, res, next) => {
    try { res.json(await service.getWorld(req.get('X-Learner-Id'))); }
    catch (error) { next(error); }
  });
  // Round 053 (backlog A10): the current location's atmosphere line, or null; asked for apart from the map.
  app.get('/api/world/atmosphere', async (req, res, next) => {
    try { res.json(await service.getAtmosphere(req.get('X-Learner-Id'))); }
    catch (error) { next(error); }
  });
  app.post('/api/world/move', async (req, res, next) => {
    try { res.json(await service.moveTo(req.get('X-Learner-Id'), req.body ?? {})); }
    catch (error) { next(error); }
  });

  // Round 114: a dungeon with the learner's run, and a new run. Round 119: the dungeon is a map, and a move walks it.
  // Review 1 of round 119 (R1.1): the map is read at /map. The path the client of rounds 115 to 118 reads answers
  // with what to do, which that client shows on its route card: its page is older than this server.
  // Review 1 of round 121 (R1.2): the dungeon's routes ask for the client's contract (errors.js), so a page of
  // rounds 119 and 120, which knows no level seal, is told the same.
  app.get('/api/dungeons/:id/map', async (req, res, next) => {
    try { requireClient(req.query.client); res.json(await service.getDungeon(req.get('X-Learner-Id'), req.params.id)); }
    catch (error) { next(error); }
  });
  app.get('/api/dungeons/:id', (req, res, next) => next(new AppError(OUTDATED_CLIENT, { status: 426, code: 'CLIENT_OUTDATED' })));
  app.post('/api/dungeons/:id/reset', async (req, res, next) => {
    try { requireClient(req.body?.client); res.json(await service.resetDungeon(req.get('X-Learner-Id'), req.params.id)); }
    catch (error) { next(error); }
  });
  app.post('/api/dungeons/:id/move', async (req, res, next) => {
    try { requireClient(req.body?.client); res.json(await service.moveInDungeon(req.get('X-Learner-Id'), req.params.id, req.body ?? {})); }
    catch (error) { next(error); }
  });

  // Round 144: Journathan Returns: the learner's place on the endless graph with what each site ahead offers and the
  // curriculum's marks; a walk to a site; a new road. And the whole save, for a copy the player keeps.
  app.get('/api/road', async (req, res, next) => {
    try { res.json(await service.getRoad(req.get('X-Learner-Id'), { seed: req.query?.seed ?? null })); } // round 175: the title's seed
    catch (error) { next(error); }
  });
  // Round 161 (issue #9): the whole journey, as the ids of the sites walked to.
  app.get('/api/road/walk', async (req, res, next) => {
    try { res.json(await service.getRoadWalk(req.get('X-Learner-Id'))); }
    catch (error) { next(error); }
  });
  app.post('/api/road/move', async (req, res, next) => {
    try { res.json(await service.moveOnRoad(req.get('X-Learner-Id'), req.body ?? {})); }
    catch (error) { next(error); }
  });
  // Round 173: streamlined mode (Settings): { streamlined: true | false }.
  app.post('/api/road/mode', async (req, res, next) => {
    try { res.json(await service.setRoadMode(req.get('X-Learner-Id'), req.body ?? {})); }
    catch (error) { next(error); }
  });
  // Round 213 (issue #23): a world event (the pull) was played to the end: { number }.
  app.post('/api/road/event', async (req, res, next) => {
    try { res.json(await service.seeRoadEvent(req.get('X-Learner-Id'), req.body ?? {})); }
    catch (error) { next(error); }
  });
  // Round 255: the graph's spacing (Settings, "Developer"); the save is moved over to it.
  app.post('/api/road/spacing', async (req, res, next) => {
    try { res.json(await service.setRoadSpacing(req.get('X-Learner-Id'), req.body ?? {})); }
    catch (error) { next(error); }
  });
  // Round 213: the developer's jump to a unit of the curriculum: { unitId, gate?, unpull? }.
  app.post('/api/road/jump', async (req, res, next) => {
    try { res.json(await service.jumpRoad(req.get('X-Learner-Id'), req.body ?? {})); }
    catch (error) { next(error); }
  });
  app.post('/api/road/reset', async (req, res, next) => {
    try { res.json(await service.resetRoad(req.get('X-Learner-Id'), req.body ?? {})); }
    catch (error) { next(error); }
  });
  app.get('/api/save', async (req, res, next) => {
    try { res.json(await service.exportSave(req.get('X-Learner-Id'))); }
    catch (error) { next(error); }
  });

  app.get('/api/party', async (req, res, next) => {
    try { res.json(await service.getParty(req.get('X-Learner-Id'))); }
    catch (error) { next(error); }
  });
  app.post('/api/party/recruit', async (req, res, next) => {
    try { res.json(await service.recruit(req.get('X-Learner-Id'), req.body ?? {})); }
    catch (error) { next(error); }
  });

  app.get('/api/spellbook', async (req, res, next) => {
    try { res.json(await service.getSpellbook(req.get('X-Learner-Id'))); }
    catch (error) { next(error); }
  });
  app.get('/api/spellbook/pairs', async (req, res, next) => { // round 228: the words of the waiting game Word Pop
    try { res.json(await service.waitWords(req.get('X-Learner-Id'))); }
    catch (error) { next(error); }
  });
  app.post('/api/spellbook/review', async (req, res, next) => {
    try { res.json(await service.createReviewChallenge(req.get('X-Learner-Id'), req.body?.vocabularyId ?? null)); }
    catch (error) { next(error); }
  });
  app.post('/api/spellbook/review/submit', async (req, res, next) => {
    try { res.json(await service.submitReview(req.get('X-Learner-Id'), req.body ?? {})); }
    catch (error) { next(error); }
  });

  // Round 111 (backlog B8): read a redacted annex anyway.
  app.post('/api/spellbook/annex/read', async (req, res, next) => {
    try { res.json(await service.readAnnex(req.get('X-Learner-Id'), req.body ?? {})); }
    catch (error) { next(error); }
  });

  return app;
}
