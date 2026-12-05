// Round 255: a server to play the descent into the Hollow by hand (or to film it). It is the real server code with
// the road's scripted grader (no model is called): the answer "ok" meets every objective of the conversation. It
// prints where it listens and its token; put both in the page's Settings (Server), or in `parallang.settings` in the
// browser's storage, with Strict checking on (`parallang.display`: { strict: true }; the scripted grader plays no
// light turns). Its lines are the scripted grader's own, not a model's.
//
//   node client/scripts/descent-play.mjs
//
// Then, in the page's console (window.__parallang.store):
//   await s.startJourney(); s.onRoadArrived();
//   await s.devJump({ unitId: 'work', gate: true });   // the A2 gate's last conversation (unit 24, the end of A2)
//   await s.roadTravel(s.road.rails); s.onRoadArrived(); await s.sendMessage('ok');
//   await s.playRoadEvent(); await s.endRoadEvent();   // the stitching from A2 to B1; the follower comes up
//   await s.sendMessage('ok');                         // its "Follow me": the descent starts by itself after the read
// (s = window.__parallang.store.getState(), read again after each step.) With the browser pane hidden, frames do not
// run: window.__parallangRoad.step(1 / 30) moves the view by hand. localStorage 'parallang.hollowSpreadPick' = '2'/'2.5'
// spreads the Hollow's trees.
import { loadGameContent } from '../../server/src/content-loader.js';
import { createRuntime } from '../../server/test/helpers.js';
import { RoadProvider, fullAnswer } from '../../server/test/road-helpers.js';

const content = loadGameContent({ language: 'it' });
const runtime = await createRuntime({ language: 'it', content, provider: new RoadProvider(content), clock: () => new Date(), serviceOptions: { exchangeLimit: 3 } });
const submit = runtime.service.submitDialogue.bind(runtime.service);
runtime.service.submitDialogue = async (learnerId, request) => submit(learnerId, request?.message?.trim().toLowerCase() === 'ok' ? { ...request, message: fullAnswer(runtime, learnerId) } : request);
console.log(JSON.stringify({ serverUrl: runtime.baseUrl, token: runtime.token }));
process.on('SIGINT', async () => { await runtime.close(); process.exit(0); });
