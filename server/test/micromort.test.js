// Round 133: Micromort Mountain, the minimal version. Eduardo's ledge, a location encounter in both packs; a run
// starts there, and the Ta Prohm run beside it is untouched. Round 253: the wine festival at the top, a road-only
// encounter, is the run's goal: resolving Eduardo opens the way up, and resolving the festival completes it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { loadGameContent } from '../src/content-loader.js';
import { PassingProvider, api, createRuntime, passingAnswers } from './helpers.js';

for (const language of ['it', 'es']) {
  test(`${language}: the mountain loads as Eduardo's ledge and the festival above it, on the micromort level, and his three words are the answers`, () => {
    const { dungeons, encounters, world, vocabularyById } = loadGameContent({ language });
    const mountain = dungeons.get('micromort_mountain');
    assert.equal(mountain.level, 'micromort');
    assert.deepEqual(mountain.sites.map((site) => [site.id, site.encounter, site.figure]), [['ankle_ledge', 'micromort_eduardo', 'hiker'], ['wine_festival', 'micromort_wine_festival', 'hiker']]);
    assert.deepEqual([mountain.start, mountain.goal, mountain.paths.map((path) => path.between)], ['ankle_ledge', 'wine_festival', [['ankle_ledge', 'wine_festival']]]);
    const festival = encounters.get('micromort_wine_festival');
    assert.deepEqual([festival.character.name, festival.encounter.road_only, festival.encounter.location, festival.scene.name], ['Eduardo', true, undefined, 'The Wine Festival, Micromort Mountain']);
    const eduardo = encounters.get('micromort_eduardo');
    assert.equal(eduardo.character.name, 'Eduardo');
    assert.equal(eduardo.encounter.location, 'micromort_trail');
    assert.equal(world.locationsById.get('micromort_trail').encounter, 'micromort_eduardo');
    assert.deepEqual(eduardo.encounter.objectives.map((objective) => objective.id), ['offer_help', 'ask_top', 'ask_party']);
    // Each accepted example holds a form of the word the objective asks for.
    for (const objective of eduardo.encounter.objectives) {
      const forms = objective.required_target_groups.flat().flatMap((id) => vocabularyById.get(id).surface_variants.map((form) => form.toLowerCase()));
      for (const example of objective.accepted_examples) assert.ok(forms.some((form) => example.toLowerCase().includes(form)), `${objective.id}: ${example}`);
    }
    assert.equal(dungeons.get('ta_prohm').sites.length, 7); // the temple is as it was
  });

  test(`${language}: a run on the mountain starts at Eduardo, the festival completes it, and Ta Prohm's run stays fresh`, async (t) => {
    const content = loadGameContent({ language });
    const runtime = await createRuntime({ language, content, provider: new PassingProvider(content) });
    t.after(runtime.close);
    const { data: { learnerId } } = await api(runtime, '/api/learner', { method: 'POST', body: {} });
    const fresh = await api(runtime, '/api/dungeons/micromort_mountain/map?client=121', { learnerId });
    assert.equal(fresh.status, 200);
    assert.deepEqual(fresh.data.dungeon.sites.map((site) => [site.id, site.characterName, site.at]), [['ankle_ledge', 'Eduardo', [3, 22]], ['wine_festival', 'Eduardo', [-6, -150]]]);
    assert.deepEqual([fresh.data.progress.at, fresh.data.progress.complete, fresh.data.progress.sites.ankle_ledge.state], ['ankle_ledge', false, 'current']);

    const started = await api(runtime, '/api/encounter/start', { learnerId, method: 'POST', body: { dungeonId: 'micromort_mountain', client: 121 } });
    assert.equal(started.status, 200, JSON.stringify(started.data.error));
    assert.equal(started.data.encounter.encounterId, 'micromort_eduardo');
    assert.equal(started.data.encounter.siteId, 'ankle_ledge');
    let current = started.data.encounter;
    for (const message of passingAnswers(content, 'micromort_eduardo')) {
      current = (await runtime.service.submitDialogue(learnerId, { encounterId: current.id, version: current.version, attemptId: randomUUID(), message })).encounter;
    }
    assert.equal(current.state, 'resolved');
    const halfway = (await api(runtime, '/api/dungeons/micromort_mountain/map?client=121', { learnerId })).data.progress;
    assert.deepEqual([halfway.complete, halfway.clearedSiteIds, halfway.sites.wine_festival.reachable], [false, ['ankle_ledge'], true]);
    const up = await api(runtime, '/api/dungeons/micromort_mountain/move', { learnerId, method: 'POST', body: { siteId: 'wine_festival', client: 121 } });
    assert.equal(up.status, 200, JSON.stringify(up.data.error));
    const toast = await api(runtime, '/api/encounter/start', { learnerId, method: 'POST', body: { dungeonId: 'micromort_mountain', client: 121 } });
    assert.equal(toast.status, 200, JSON.stringify(toast.data.error));
    assert.deepEqual([toast.data.encounter.encounterId, toast.data.encounter.siteId], ['micromort_wine_festival', 'wine_festival']);
    current = toast.data.encounter;
    for (const message of passingAnswers(content, 'micromort_wine_festival')) {
      current = (await runtime.service.submitDialogue(learnerId, { encounterId: current.id, version: current.version, attemptId: randomUUID(), message })).encounter;
    }
    assert.equal(current.state, 'resolved');
    const done = (await api(runtime, '/api/dungeons/micromort_mountain/map?client=121', { learnerId })).data.progress;
    assert.deepEqual([done.complete, done.clearedSiteIds], [true, ['ankle_ledge', 'wine_festival']]);
    const temple = (await api(runtime, '/api/dungeons/ta_prohm/map?client=121', { learnerId })).data.progress;
    assert.deepEqual([temple.complete, temple.clearedSiteIds, temple.at], [false, [], 'face_gate']);
  });
}
