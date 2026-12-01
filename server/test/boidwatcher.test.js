// Round 245: the follower of the boids, a birdwatcher of the road's boids (content/world/boids.yaml,
// prompts/system/boids.txt). At each hop, by a chance of 0.1, he takes an ordinary site of the frontier (never the
// rails' nor a gate's); once his first conversation is finished he takes none by chance again, and exactly 10 hops
// later every site of the frontier offers his second meeting, so the walk arrives at him wherever it goes. Then never
// again. His conversation is a review's, about boidwatching; the second is sad and ends on the void.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGameContent } from '../src/content-loader.js';
import { PACING } from '../src/road/pacing.js';
import { BOIDWATCHER, boidwatcherOffer } from '../src/road/service.js';
import { moveTo, road, roadRuntime, startHere, talkHere, walkOn } from './road-helpers.js';

const frontier = (ids) => ids.map((id) => ({ id, from: 'x' }));
const offers = (entries) => new Map(entries);

test('the pack has the boidwatcher: two meetings, the first all joy, the second sad and ending on the void', () => {
  const { boidwatcher } = loadGameContent({ language: 'it' });
  assert.equal(boidwatcher.meetings.length, 2);
  const [first, second] = boidwatcher.meetings;
  assert.equal(first.name, second.name);
  assert.match(boidwatcher.figure, /safari/);
  assert.match(boidwatcher.figure, /pith helmet/);
  assert.match(boidwatcher.figure, /binoculars/);
  assert.match(first.says.join(' '), /flock/i);
  assert.doesNotMatch(first.says.join(' '), /hole|void|sad/i, 'nothing wrong at the first meeting');
  assert.match(second.knows, /sad/);
  assert.match(second.says.join(' '), /hole/i);
  assert.match(second.says.at(-1), /follow them\? Into the void|go after them\. Into the void/i);
  assert.match(second.farewell, /follow them into the void/);
  assert.deepEqual(BOIDWATCHER, { chance: 0.1, again: 10 });
  assert.equal(PACING.hints.boids, 1);
});

test('by chance, about one hop in ten, he takes an ordinary site: never the rails\' nor a gate\'s', () => {
  const sites = frontier(['a', 'b', 'c', 'd']);
  const kinds = offers([['a', { kind: 'unit' }], ['b', { kind: 'gate' }], ['c', { kind: 'review' }], ['d', { kind: 'checkpoint' }]]);
  let taken = 0;
  const trials = 20000;
  for (let hops = 0; hops < trials; hops += 1) {
    const offer = boidwatcherOffer({ seed: 77 + (hops % 13), hops, step: hops >> 1 }, sites, 'a', kinds);
    if (!offer) continue;
    taken += 1;
    assert.equal(offer.meeting, 1);
    assert.deepEqual(offer.sites, ['c'], 'the one ordinary site that is not the rails\'');
  }
  assert.ok(Math.abs(taken / trials - BOIDWATCHER.chance) < 0.01, `${taken} of ${trials}`);
  // With nothing ordinary to take, nothing.
  for (let hops = 0; hops < 500; hops += 1) assert.equal(boidwatcherOffer({ seed: 5, hops, step: 0 }, frontier(['a', 'b']), 'a', kinds), null);
  // Not while he is already here.
  for (let hops = 0; hops < 500; hops += 1) assert.equal(boidwatcherOffer({ seed: 5, hops, step: 0, current: { activity: { kind: 'boids' } } }, sites, 'a', kinds), null);
});

test('once met, he comes exactly 10 hops later, at every site, and then never again', () => {
  const sites = frontier(['a', 'b', 'c']);
  const kinds = offers([['a', { kind: 'unit' }], ['b', { kind: 'gate' }], ['c', { kind: 'review' }]]);
  const met = 40;
  for (let hops = met; hops < met + 200; hops += 1) {
    const offer = boidwatcherOffer({ seed: 9, hops, step: hops, boidwatcher: { met } }, sites, 'a', kinds);
    if (hops + 1 === met + 10) assert.deepEqual(offer, { sites: ['a', 'b', 'c'], meeting: 2 });
    else assert.equal(offer, null, `hops ${hops}`);
  }
});

test('on the road: met by chance, talked to about boids, and met again exactly 10 hops later, sad, wondering about the void', async (t) => {
  const { runtime, provider, learnerId } = await roadRuntime(t, { streamlined: true });
  await talkHere(runtime, learnerId);
  // Walk the rails until he takes a site (never the rails'), then walk to him.
  let view = (await road(runtime, learnerId)).data;
  let his = null;
  for (let hop = 0; hop < 120 && !his; hop += 1) {
    his = view.road.frontier.find((site) => site.offer.kind === 'boids') ?? null;
    if (!his) view = await walkOn(runtime, learnerId);
  }
  assert.ok(his, 'he came within 120 hops');
  assert.notEqual(his.id, view.road.rails);
  assert.equal(view.road.frontier.filter((site) => site.offer.kind === 'boids').length, 1, 'at one site');
  assert.deepEqual([his.offer.character.name, his.offer.character.role, his.offer.title], ['Cuthbert Plover', 'a follower of the boids', 'A man with binoculars']);
  view = (await moveTo(runtime, learnerId, his.id)).data;
  assert.deepEqual([view.road.current.kind, view.road.current.character.name], ['boids', 'Cuthbert Plover']);
  // A reload: streamlined mode does not replace him with the next unit's conversation.
  view = (await road(runtime, learnerId)).data;
  assert.equal(view.road.current.kind, 'boids');
  const prompts = [];
  const narrate = provider.narrate.bind(provider);
  provider.narrate = (messages) => { prompts.push(messages[0].content); return narrate(messages); };
  const started = await startHere(runtime, learnerId);
  assert.equal(started.status, 200);
  assert.deepEqual([started.data.encounter.character.name, started.data.encounter.road.kind], ['Cuthbert Plover', 'boids']);
  assert.match(prompts.at(-1), /WHO Cuthbert Plover IS\. Cuthbert Plover is one of the people of the road, and a follower of the boids/);
  assert.match(prompts.at(-1), /A flock of cubes, pale blue/);
  assert.match(prompts.at(-1), /at their first meeting: Nothing: this is the first time/);
  await talkHere(runtime, learnerId);
  let stored = (await runtime.service.loadEnvelope(learnerId)).road;
  const met = stored.hops;
  assert.deepEqual(stored.boidwatcher, { met });
  // Nine walks without him, by chance or otherwise; the tenth arrives at him wherever it goes.
  view = (await road(runtime, learnerId)).data;
  for (let hop = 1; hop < BOIDWATCHER.again; hop += 1) {
    view = await walkOn(runtime, learnerId);
    assert.equal(view.road.hops, met + hop);
    if (hop < BOIDWATCHER.again - 1) assert.ok(view.road.frontier.every((site) => site.offer.kind !== 'boids'), `not at hop ${hop}`);
  }
  if (view.road.current) { await talkHere(runtime, learnerId); view = (await road(runtime, learnerId)).data; }
  assert.ok(view.road.frontier.length > 0);
  assert.ok(view.road.frontier.every((site) => site.offer.kind === 'boids' && site.offer.title === 'The boidwatcher, again'), 'every way on leads to him');
  const last = view.road.frontier.at(-1).id; // not the rails': it is anywhere
  view = (await moveTo(runtime, learnerId, last)).data;
  assert.equal(view.road.hops, met + BOIDWATCHER.again);
  assert.deepEqual([view.road.current.kind, view.road.current.title], ['boids', 'The boidwatcher, again']);
  await startHere(runtime, learnerId);
  assert.match(prompts.at(-1), /flying into the hole/);
  assert.match(prompts.at(-1), /Cuthbert Plover said: Hush\. Up there\./, 'told what he said the first time');
  const turn = await talkHere(runtime, learnerId);
  assert.match(turn.encounter.resolvedMessage, /follow them into the void/, 'it ends with him wondering');
  stored = (await runtime.service.loadEnvelope(learnerId)).road;
  assert.deepEqual(stored.boidwatcher, { met, done: true });
  // Never again.
  for (let hop = 0; hop < 40; hop += 1) {
    view = await walkOn(runtime, learnerId);
    assert.ok(view.road.frontier.every((site) => site.offer.kind !== 'boids'), `gone for good (hop ${hop})`);
  }
});
