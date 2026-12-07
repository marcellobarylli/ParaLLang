import { resolve } from 'node:path';
import { createLLMAdapter } from './src/llm/index.js';
import { FriendRouter } from './src/llm/friend-router.js';
import { listenHostForProvider, loadRootEnv, productionTokenProblem, resolveSourceLanguages, resolveTargetLanguages, saveDirForLanguage } from './src/config.js';
import { loadGameContent, readLanguage } from './src/content-loader.js';
import { gameKey, sourcesForPack } from './src/source-language.js';
import { JsonLearningStorage } from './src/learning-storage.js';
import { GitHubSaves, MirroredLearningStorage, githubSavesConfig } from './src/github-saves.js';
import { saveSummary } from './src/road/service.js';
import { LearningService } from './src/learning-service.js';
import { createApp } from './src/app.js';
import { GameGuide } from './src/guide/agent.js';
import { GuideSource } from './src/guide/source.js';
import { createNarratorVoice } from './src/narrator-voice.js';
import { PlayerLedger, demoLimits } from './src/players.js';

loadRootEnv();

// Round 114: a hosted (production) server never starts without its access token.
const tokenProblem = productionTokenProblem();
if (tokenProblem) {
  console.error(`ParaLLang server not started: ${tokenProblem}`);
  process.exit(1);
}

const port = Number(process.env.PORT || 3001);
const selectedProvider = process.env.LLM_PROVIDER || 'openai';
const host = listenHostForProvider(selectedProvider);
// Round 181: every language the server plays is loaded now, default first (TARGET_LANGUAGES, or TARGET_LANGUAGE alone).
// 2026-12-07 (the owner): and each from every source language it can be played from (English, German), the English
// pack from German only. A target with no source the server offers is not played.
const offeredSources = resolveSourceLanguages();
const contents = resolveTargetLanguages().flatMap((language) => sourcesForPack(readLanguage({ language }))
  .filter((source) => offeredSources.includes(source))
  .map((source) => loadGameContent({ language, source })));
const keyOf = (content) => gameKey(content.language.code, content.source.code);
// Round 144: the curriculum is read now (the loader reads it on first use), so its content errors stop the start.
const curriculumLine = (content) => (content.curriculum
  ? `Curriculum (${content.language.code}): ${content.curriculum.stages.length} stages, ${content.curriculum.units.length} units, ${content.curriculum.lessonsById.size} lessons`
  : `Curriculum (${content.language.code}): none in this language pack`);
// Round 171: with PARALLANG_FRIEND_CODE set, friends' turns run on Gemini (their own key, or GEMINI_API_KEY) and the
// owner's on LLM_PROVIDER. Round 183: with CLAUDE_API_KEY, friends without a key of their own play on Claude.
const friendCode = (process.env.PARALLANG_FRIEND_CODE || '').trim() || null;
// Round 257: PARALLANG_DEMO=on opens the public demo to visitors without a code; their turns take the friends' route.
const demo = (process.env.PARALLANG_DEMO || '').trim().toLowerCase() === 'on';
const primaryProvider = createLLMAdapter();
const provider = friendCode || demo
  ? new FriendRouter({ primary: primaryProvider, geminiKey: (process.env.GEMINI_API_KEY || '').trim() || null, geminiModel: (process.env.GEMINI_MODEL || '').trim() || null, geminiFallbackModel: (process.env.GEMINI_FALLBACK_MODEL || '').trim() || undefined,
    claudeKey: (process.env.CLAUDE_API_KEY || '').trim() || null, claudeModel: (process.env.FRIENDS_CLAUDE_MODEL || '').trim() || null })
  : primaryProvider;
// Round 145: with a GitHub token and repository the saves are also written to GitHub and read back from there when
// the disk has lost them (github-saves.js). Wrong settings do not stop the server (the game would be down for a
// setting that is optional): saves stay on the disk, and the log and the health check say why.
const githubSettings = githubSavesConfig();
const github = githubSettings?.problem ? null : githubSettings;
const remote = github ? new GitHubSaves(github) : null;
// Each language keeps its saves apart: on the disk in its own folder, on GitHub under its own code (round 003).
const storageFor = (content) => {
  const disk = new JsonLearningStorage({
    saveDir: saveDirForLanguage(process.env.PARALLANG_SAVE_DIR || resolve(import.meta.dirname, 'data', 'saves'), keyOf(content)),
  });
  return remote
    ? new MirroredLearningStorage({ local: disk, remote, language: keyOf(content), describe: (envelope) => saveSummary(content, envelope) })
    : disk;
};
// Round 053: PARALLANG_ATMOSPHERE=on turns the map's LLM atmosphere line on (off by default: the CLI runner is serial).
// Round 076: PARALLANG_PREFETCH=on writes an open encounter's greeting while the player reads the map card (off by
// default: one call per arrival where the player stays 1.5 s).
const flag = (name) => (process.env[name] || '').trim().toLowerCase() === 'on';
// Round 257: the players by a keyed hash of their address, and the demo's spending, one ledger for every language;
// kept next to the saves and, with the GitHub saves, on their branch. The hash's key is PARALLANG_STATS_SALT (without
// it, one made for this run). And when the model's credit was found spent, one latch for every language.
const statsKey = (process.env.PARALLANG_STATS_SALT || '').trim() || null;
const players = new PlayerLedger({ file: resolve(process.env.PARALLANG_SAVE_DIR || resolve(import.meta.dirname, 'data', 'saves'), 'players.json'), key: statsKey, remote, limits: demoLimits() });
const spent = { owner: 0, guest: 0 };
const down = { owner: 0, guest: 0 }; // round 257 (amendment): a model out of reach, one latch for every language
const services = Object.fromEntries(contents.map((content) => [keyOf(content),
  new LearningService({ provider, storage: storageFor(content), content, atmosphere: flag('PARALLANG_ATMOSPHERE'), prefetch: flag('PARALLANG_PREFETCH'), players, spent, down })]));
const [defaultLanguage] = Object.keys(services);
const service = services[defaultLanguage];
const storages = Object.values(services).map((each) => each.storage);
// Round 181: the saves' status is the default language's store's (they share the GitHub settings and repository).
const savesStatus = () => (github ? { ...service.storage.status } : { kind: 'disk', ...(githubSettings?.problem ? { problem: githubSettings.problem } : {}) });
// Round 040 (critique 1.2): the ends are trimmed, as fetch trims header values.
// Round 202: the narrator reads in a hosted voice (Gemini text-to-speech) when the server has GEMINI_API_KEY or a
// friend sends their own; NARRATOR_TTS_MODEL and NARRATOR_VOICE change the model and the voice.
const narratorVoice = createNarratorVoice({ apiKey: (process.env.GEMINI_API_KEY || '').trim() || null, model: (process.env.NARRATOR_TTS_MODEL || '').trim() || undefined, voice: (process.env.NARRATOR_VOICE || '').trim() || undefined });
// The game guide (the owner, 2026-12-06): Claude answers players' questions from the game's code, on CLAUDE_API_KEY,
// with read-only tools over the repository's copy in this image (src/guide). GUIDE_CLAUDE_MODEL picks the model.
const claudeKey = (process.env.CLAUDE_API_KEY || '').trim() || null;
const guide = claudeKey ? new GameGuide({ apiKey: claudeKey, model: (process.env.GUIDE_CLAUDE_MODEL || '').trim() || null,
  source: new GuideSource({ root: resolve(import.meta.dirname, '..') }), commit: (process.env.RENDER_GIT_COMMIT || '').trim() || null }) : null;
const app = createApp({ services, narratorVoice, guide, defaultLanguage, token: (process.env.PARALLANG_TOKEN || '').trim() || null, friendCode, saves: savesStatus,
  demo, players, cloudflare: Boolean(process.env.RENDER) || (process.env.PARALLANG_TRUST_PROXY || '').trim().toLowerCase() === 'cloudflare' }); // round 257

if (process.env.NODE_ENV !== 'test') {
  players.load(); // round 257: the counts kept on GitHub, when the disk has lost them
  const server = app.listen(port, host, () => {
    console.log(`ParaLLang server listening on http://${host}:${port}`);
    if (demo) console.log(`Public demo on (PARALLANG_DEMO): ${players.limits.conversations} conversations with the model a game and an address a day, ${players.limits.dailyCap} a day in all; then Word Pop`);
    if (!statsKey) console.log('Players are counted with a key made for this run (no PARALLANG_STATS_SALT): counts do not join across restarts');
    console.log(`LLM provider: ${selectedProvider}`);
    console.log(guide ? `Game guide: Claude (${guide.model}) on CLAUDE_API_KEY, reading the code${guide.commit ? ` at ${guide.commit.slice(0, 7)}` : ''}` : 'Game guide: off (no CLAUDE_API_KEY)');
    if (friendCode && process.env.CLAUDE_API_KEY) console.log(`Friends (PARALLANG_FRIEND_CODE): Claude (${process.env.FRIENDS_CLAUDE_MODEL || 'claude-sonnet-5-5'}) on CLAUDE_API_KEY${process.env.GEMINI_API_KEY ? ', Gemini when Claude fails' : ''}; Gemini when they add their own key`);
    else if (friendCode) console.log(`Friends (PARALLANG_FRIEND_CODE): Gemini, ${process.env.GEMINI_API_KEY ? 'on the server\'s GEMINI_API_KEY or their own key' : 'on their own key only (no GEMINI_API_KEY)'}`);
    for (const each of Object.values(services)) {
      const { language, source } = each.content;
      console.log(`Target language: ${language.name} (${language.code}) from ${source.name}${keyOf(each.content) === defaultLanguage ? ', the default' : ''}; saves: ${each.storage.saveDir}`);
      console.log(curriculumLine(each.content));
    }
    if (githubSettings?.problem) console.error(`Saves are on the disk only: ${githubSettings.problem}`);
    else console.log(github ? `Saves are also written to GitHub: ${github.repo}, branch ${github.branch}, folder ${github.dir}` : 'Saves are on the disk only (no PARALLANG_GITHUB_TOKEN and PARALLANG_GITHUB_REPO).');
  });
  let stopping = false;
  const stop = async () => {
    if (stopping) return;
    stopping = true;
    server.close();
    await players.flush(); // round 257
    for (const storage of storages) await storage.flush?.(); // round 145: the copies to GitHub still waiting are written before the process ends
    for (const each of Object.values(services)) await each.shutdown();
  };
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
}

export { app, service, services };
export default app;
