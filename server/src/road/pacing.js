// Round 144: the pacing of the curriculum: what the next conversation should be. Pure: it reads the curriculum
// (curriculum.js) and a learner's progress and never writes. The numbers are a first setting from the sources read for
// the round (docs/curriculum.md gives each rule its source); none has been tuned by play.
//
// A conversation is one of four kinds:
//
//   lesson      the next new lesson of the current unit: new words, which the character models before asking for them
//   review      three objectives from earlier lessons, from at least two units when there are two (interleaving),
//               cards that are due first; no new words, and the character does not say the answers first (retrieval)
//   repair      a lesson that went badly, again, with someone else, after a gap
//   checkpoint  the unit's gate: one objective from each of its lessons and some from earlier units, without hints,
//               taken at least one conversation after the unit's last lesson (a test after a delay, not straight
//               after teaching). The next unit opens at PACING.checkpointPass.
//   unit        (round 173, streamlined mode) the whole unit in one conversation: the first objective of each of its
//               lessons, taught as a lesson is. Finishing it completes the unit, whatever the score, and the next
//               conversation is the next unit's. No reviews or repairs until the curriculum is finished.
//   gate        (round 185, streamlined mode) after every PACING.gateEvery units, the gate of those units in a legacy
//               dungeon: one conversation for each of them, in turn, each asking for an objective of each of the
//               unit's lessons (another than the unit conversation asked for), without the words said first. Each
//               counts whatever the score; the next unit opens after the last of them.
//   void        (round 243) after a pull has been watched, the conversation of the follower of the void who comes up
//               out of the ground where the learner stands: a review's objectives (composeReview), asked for by
//               someone who speaks of what is under the world (encounters.js). It is never planned: service.js puts
//               it at the learner's site when the pull is seen. It records as a review does.
//   boids       (round 245) the conversation of the follower of the boids, a birdwatcher: a review's objectives, at a
//               site of the map he takes by chance (service.js, boidwatcherOffer), and once more ten hops after the
//               first. Never planned. It records as a review does.
//
// How often a review comes depends on how the last conversations went: the target is about 85 % of objectives met
// cleanly. Above PACING.easyAbove reviews thin out, below PACING.hardBelow each new lesson is followed by one.

export const PACING = Object.freeze({
  targetSuccess: 0.85,
  easyAbove: 0.92,
  hardBelow: 0.75,
  window: 5, // the conversations the success rate is taken over
  newPerReview: Object.freeze({ easy: 3, normal: 2, hard: 1 }), // new lessons between two reviews
  reviewObjectives: 3,
  repairBelow: 0.6, // a lesson that scored below this is offered again ...
  repairGap: 2, // ... once this many conversations have passed
  checkpointPass: 0.8,
  checkpointGap: 1, // conversations between a unit's last lesson (or a failed try) and its checkpoint
  hints: Object.freeze({ lesson: 3, unit: 3, repair: 2, review: 1, checkpoint: 0, gate: 2, void: 1, boids: 1 }), // round 243: `void`, the follower's conversation after a pull; round 245: `boids`, the boidwatcher's
  gateEvery: 3, // round 185: streamlined mode's gate comes after this many units
  levelGateParts: 5, // round 251: the gate that ends a level (in Angkor Wat) has this many conversations, over all the level's units
  escalation: 0.05, // the share of target language rises by this much per turn
  recent: 8, // scores kept
});

export const emptyProgress = () => ({ lessons: {}, checkpoints: {}, gates: {}, recent: [], sinceReview: 0 });

/**
 * A conversation's score: the share of its objectives met cleanly. One met by a correction or after a hint counts half.
 * Round 154: one not met at all (a light exchange that ran out of turns) counts nothing.
 */
export function scoreOf({ total, corrected = 0, hinted = 0, missed = 0 }) {
  if (!(total > 0)) return 0;
  const met = Math.max(0, total - missed);
  return Math.max(0, Math.min(1, (met - 0.5 * Math.min(met, corrected + hinted)) / total));
}

/** The mean score of the last conversations, or null before there are two. */
export function successRate(progress) {
  const recent = (progress.recent ?? []).slice(-PACING.window);
  return recent.length < 2 ? null : recent.reduce((sum, value) => sum + value, 0) / recent.length;
}

const lessonState = (progress, id) => progress.lessons?.[id] ?? null;
const isDone = (progress, id) => (lessonState(progress, id)?.done ?? 0) > 0;
const passedUnit = (progress, unit) => progress.checkpoints?.[unit.id]?.passed === true;

/**
 * Round 173: the progress as streamlined mode reads it: a unit of which any lesson was finished (one conversation
 * covered it) counts as complete. Pure; marks such a unit's checkpoint `streamlined: true`.
 */
export function streamlineProgress(curriculum, progress, step) {
  const touched = curriculum.units.filter((unit) => !passedUnit(progress, unit) && unit.lessons.some((lesson) => isDone(progress, lesson.id)));
  if (!touched.length) return progress;
  const checkpoints = { ...(progress.checkpoints ?? {}) };
  for (const unit of touched) {
    const before = checkpoints[unit.id];
    checkpoints[unit.id] = { tries: before?.tries ?? 0, best: before?.best ?? 0, last: before?.last ?? 0, passed: true, step: before?.step ?? step, streamlined: true };
  }
  return { ...progress, checkpoints };
}

/** Round 173: the objectives of a unit conversation (streamlined mode): the first of each of the unit's lessons. */
export function composeUnit(curriculum, unitId) {
  const unit = curriculum.units.find((candidate) => candidate.id === unitId);
  return unit ? unit.lessons.map((lesson) => [lesson.id, lesson.objectives[0].id]) : [];
}

/**
 * Round 185: the gate streamlined mode owes now, as an activity, or null. A gate is owed when the units completed are
 * a multiple of PACING.gateEvery (or the curriculum is finished, the last ones being fewer) and its conversations are
 * not all played: `progress.gates[gateId].parts` counts those played. `gateId` is the id of the gate's last unit.
 */
export function gateDue(curriculum, progress) {
  const pos = position(curriculum, progress);
  const done = pos.complete ? curriculum.units.length : pos.unit.index;
  if (done === 0 || (!pos.complete && done % PACING.gateEvery !== 0)) return null;
  const from = pos.complete ? Math.floor((done - 1) / PACING.gateEvery) * PACING.gateEvery : done - PACING.gateEvery;
  const units = curriculum.units.slice(from, done);
  const gateId = units.at(-1).id;
  const part = progress.gates?.[gateId]?.parts ?? 0;
  // Round 251: the gate that ends a level is the level's own: PACING.levelGateParts conversations over all its units.
  if (endsLevel(curriculum, done - 1)) {
    const levelUnits = unitsOfLevel(curriculum, done - 1);
    const groups = levelGateGroups(levelUnits.map((unit) => unit.id));
    if (part >= groups.length) return null;
    const cefr = stageCefr(curriculum, units.at(-1));
    return { kind: 'gate', gateId, unitIds: levelUnits.map((unit) => unit.id), parts: groups.length, level: cefr, part, unitId: groups[part][0], partUnitIds: groups[part], why: `The gate of ${cefr}, ${part + 1} of ${groups.length}.` };
  }
  if (part >= units.length) return null;
  return { kind: 'gate', gateId, unitIds: units.map((unit) => unit.id), part, unitId: units[part].id, why: `The gate of the last units, ${part + 1} of ${units.length}.` };
}

const stageCefr = (curriculum, unit) => curriculum.stages?.find((stage) => stage.id === unit?.stageId)?.cefr ?? null;
/** Round 218: whether the unit at `index` is the last of its level (the next unit's level is another). */
export function endsLevel(curriculum, index) {
  const unit = curriculum.units[index];
  const next = curriculum.units[index + 1];
  return Boolean(unit && next) && stageCefr(curriculum, unit) !== stageCefr(curriculum, next);
}
/** Round 251: the units of the level of the unit at `index`, in order. */
export function unitsOfLevel(curriculum, index) {
  const cefr = stageCefr(curriculum, curriculum.units[index]);
  return curriculum.units.filter((unit) => stageCefr(curriculum, unit) === cefr);
}
/** Round 251: a level's unit ids cut into PACING.levelGateParts runs in order, as even as they go (12 units: 2, 3, 2, 3, 2). */
export function levelGateGroups(unitIds) {
  const parts = Math.min(PACING.levelGateParts, unitIds.length);
  return Array.from({ length: parts }, (_, p) => unitIds.slice(Math.round((p * unitIds.length) / parts), Math.round(((p + 1) * unitIds.length) / parts)));
}
/** Round 251: how many conversations the gate whose last unit is at `index` has. */
export function gatePartsAt(curriculum, index) {
  if (endsLevel(curriculum, index)) return levelGateGroups(unitsOfLevel(curriculum, index)).length;
  return index + 1 - Math.floor(index / PACING.gateEvery) * PACING.gateEvery;
}

/**
 * Round 185: how far streamlined mode's next gate is: { gateId, hops } (`hops` the unit conversations before it, 0
 * when it is owed now), or null once the curriculum is finished and its last gate played.
 */
export function nextGate(curriculum, progress) {
  const due = gateDue(curriculum, progress);
  if (due) return { gateId: due.gateId, hops: 0 };
  const pos = position(curriculum, progress);
  if (pos.complete) return null;
  const end = Math.min(curriculum.units.length, (Math.floor(pos.unit.index / PACING.gateEvery) + 1) * PACING.gateEvery);
  return { gateId: curriculum.units[end - 1].id, hops: end - pos.unit.index };
}

/**
 * Round 243: the stage the learner is playing in: the stage of the unit they are in (the last stage once the
 * curriculum is finished). In streamlined mode a gate still owed belongs to the units it closes, so the stage is its
 * last unit's until the gate's last conversation is played.
 */
export function stageAt(curriculum, progress, { streamlined = false } = {}) {
  const stageOf = (unit) => curriculum.stages.find((stage) => stage.id === unit?.stageId) ?? curriculum.stages.at(-1);
  const gate = streamlined ? gateDue(curriculum, progress) : null;
  if (gate) return stageOf(curriculum.units.find((unit) => unit.id === gate.gateId));
  return stageOf(position(curriculum, progress).unit);
}

/** Round 243: what a stage is called beside its level: 'A1.1', 'A1.2', 'A2.1' (its place among the stages of its level). */
export function stageLabel(curriculum, stage) {
  const same = curriculum.stages.filter((other) => other.cefr === stage.cefr);
  return `${stage.cefr}.${same.findIndex((other) => other.id === stage.id) + 1}`;
}

/**
 * Round 243: whether the stage `after` comes later in the curriculum than `before` (A1.1 to A1.2, A1.2 to A2.1, and
 * so on). The owner: a stitching comes at every transition, within a level too; round 213 had it at a change of level.
 */
export function stageRose(curriculum, before, after) {
  const ids = curriculum.stages.map((stage) => stage.id);
  return ids.indexOf(after?.id) > ids.indexOf(before?.id);
}

/**
 * Round 256: whether the curriculum is finished: every unit complete and, streamlined, its last gate played (the B2
 * test, the owner calls it). The conversation that makes this true is the last stitching's.
 */
export function finished(curriculum, progress, { streamlined = false } = {}) {
  return position(curriculum, progress).complete && !(streamlined && gateDue(curriculum, progress));
}

/** Round 213 (issue #23): the level the learner is playing at: the `cefr` of their stage (stageAt). */
export function levelAt(curriculum, progress, options = {}) {
  return stageAt(curriculum, progress, options).cefr;
}

/** Round 213: whether `after` is a later level of the curriculum than `before` ('A1' to 'A2', and so on). */
export function levelRose(curriculum, before, after) {
  const levels = [...new Set(curriculum.stages.map((stage) => stage.cefr))];
  return levels.indexOf(after) > levels.indexOf(before);
}

/**
 * Round 213: the progress of a learner put down at a unit (the developer's jump in Settings). Every unit before
 * `index` is complete, with the marks it had or full marks, and its gates are played; the unit at `index` and all
 * after it are untouched. With `gate`, the learner stands before the gate that closes the unit at `index` instead:
 * streamlined, the last conversation of the gate of its three units; otherwise the unit's own gate, its lessons done.
 * Round 251: with `first` too (streamlined), the gate's first conversation, so all of it can be walked.
 */
export function jumpProgress(curriculum, progress, { index, gate = false, first = false, streamlined = false, step = 0 }) {
  const lessons = {};
  const checkpoints = {};
  const gates = {};
  const full = (at) => ({ done: 1, best: 1, last: 1, step: at, first: at, seen: at });
  const complete = gate && streamlined ? index + 1 : index;
  curriculum.units.slice(0, complete).forEach((unit) => {
    for (const lesson of unit.lessons) lessons[lesson.id] = isDone(progress, lesson.id) ? progress.lessons[lesson.id] : full(step);
    checkpoints[unit.id] = passedUnit(progress, unit) ? progress.checkpoints[unit.id] : { tries: 1, best: 1, last: 1, passed: true, step, ...(streamlined ? { streamlined: true } : {}) };
  });
  for (let end = PACING.gateEvery; end <= complete; end += PACING.gateEvery) {
    const id = curriculum.units[end - 1].id;
    const owed = gate && streamlined && end === complete;
    // Round 251: a gate that ends a level has more conversations; `first` stands before the gate's first of them.
    const played = owed ? (first ? 0 : gatePartsAt(curriculum, end - 1) - 1) : gatePartsAt(curriculum, end - 1);
    if (played > 0) gates[id] = { parts: played, scores: new Array(played).fill(1), step };
  }
  if (gate && !streamlined) {
    // The unit's lessons were taught long enough ago for its gate to be offered now.
    const taught = step - PACING.checkpointGap;
    for (const lesson of curriculum.units[index].lessons) lessons[lesson.id] = full(taught);
  }
  return { lessons, checkpoints, gates, recent: [...(progress.recent ?? [])], sinceReview: 0 };
}

/**
 * Round 251: the objectives of one conversation of the gate that ends a level, over the units of its run: three, the
 * k-th from unit k (round the run) and its k-th lesson, so units and lessons mix. The third objective of each lesson,
 * which neither the unit's conversation (the first) nor an earlier gate (the second) asked for.
 */
export function composeLevelGatePart(curriculum, unitIds) {
  const units = unitIds.map((id) => curriculum.units.find((unit) => unit.id === id)).filter(Boolean);
  if (!units.length) return [];
  return Array.from({ length: 3 }, (_, k) => {
    const unit = units[k % units.length];
    const lesson = unit.lessons[k % unit.lessons.length];
    return [lesson.id, lesson.objectives[2 % lesson.objectives.length].id];
  });
}

/** Round 185: the objectives of one conversation of a gate: an objective of each of the unit's lessons, the second where there is one. */
export function composeGatePart(curriculum, unitId) {
  const unit = curriculum.units.find((candidate) => candidate.id === unitId);
  return unit ? unit.lessons.map((lesson) => [lesson.id, lesson.objectives[1 % lesson.objectives.length].id]) : [];
}

/** Where the learner is: the first unit whose checkpoint is not passed, and the totals. */
export function position(curriculum, progress) {
  const unit = curriculum.units.find((candidate) => !passedUnit(progress, candidate)) ?? null;
  const lessons = curriculum.units.flatMap((candidate) => candidate.lessons);
  return {
    unit,
    complete: unit === null,
    lessonsDone: lessons.filter((lesson) => isDone(progress, lesson.id)).length,
    lessonsTotal: lessons.length,
    unitsDone: curriculum.units.filter((candidate) => passedUnit(progress, candidate)).length,
    unitsTotal: curriculum.units.length,
  };
}

// The lessons the learner has finished at least once, in curriculum order.
const doneLessons = (curriculum, progress) => curriculum.units.flatMap((unit) => unit.lessons).filter((lesson) => isDone(progress, lesson.id));

/**
 * What may be played now, the recommended conversation first: [{ kind, lessonId?, unitId?, why }]. `step` is the
 * number of conversations finished so far. On rails the first is taken; on the map the others are offered beside it.
 * Round 173: `streamlined` offers only the current unit, in one conversation, at every site.
 */
export function plan(curriculum, progress, step, { streamlined = false } = {}) {
  const pos = position(curriculum, progress);
  if (streamlined) {
    // Round 185: every PACING.gateEvery units, their gate in a legacy dungeon, before the next unit.
    const gate = gateDue(curriculum, progress);
    if (gate) return [gate];
    if (!pos.complete) return [{ kind: 'unit', unitId: pos.unit.id, why: 'The next exercise, in one conversation.' }];
  }
  const done = doneLessons(curriculum, progress);
  const reviewable = done.length >= 2;
  const rate = successRate(progress);
  const pace = rate === null ? 'normal' : rate >= PACING.easyAbove ? 'easy' : rate < PACING.hardBelow ? 'hard' : 'normal';
  const weak = [...done]
    .filter((lesson) => lessonState(progress, lesson.id).last < PACING.repairBelow && step - lessonState(progress, lesson.id).step >= PACING.repairGap)
    .sort((a, b) => lessonState(progress, a.id).last - lessonState(progress, b.id).last)[0] ?? null;
  const review = reviewable ? { kind: 'review', why: 'Earlier words, mixed, so they stay.' } : null;
  const repair = weak ? { kind: 'repair', lessonId: weak.id, unitId: weak.unitId, why: 'This one went badly last time. Again, with someone else.' } : null;
  const options = [];
  const add = (activity) => { if (activity && !options.some((other) => other.kind === activity.kind && other.lessonId === activity.lessonId)) options.push(activity); };

  if (pos.complete) {
    // The curriculum is finished: the road goes on as review and repair.
    add(repair);
    add(review);
    const oldest = [...done].sort((a, b) => lessonState(progress, a.id).step - lessonState(progress, b.id).step)[0];
    if (oldest) add({ kind: 'repair', lessonId: oldest.id, unitId: oldest.unitId, why: 'An old lesson, for the pleasure of it.' });
    return options;
  }

  const { unit } = pos;
  const pending = unit.lessons.filter((lesson) => !isDone(progress, lesson.id));
  if (!pending.length) {
    const checkpoint = progress.checkpoints?.[unit.id] ?? null;
    // Counted from the last try, or before the first try from when the unit's last lesson was first finished (a
    // repair in between is the corrective conversation, not new teaching).
    const taught = Math.max(...unit.lessons.map((lesson) => lessonState(progress, lesson.id).first ?? lessonState(progress, lesson.id).step));
    const since = step - (checkpoint ? checkpoint.step : taught);
    const gate = { kind: 'checkpoint', unitId: unit.id, why: checkpoint ? 'The gate again, with different questions.' : 'The gate of this unit: everything it taught, without hints.' };
    // After a failed try, the unit's weakest lesson is the corrective conversation.
    const corrective = checkpoint && !checkpoint.passed
      ? [...unit.lessons].sort((a, b) => lessonState(progress, a.id).last - lessonState(progress, b.id).last)[0] : null;
    const fix = corrective ? { kind: 'repair', lessonId: corrective.id, unitId: unit.id, why: 'Before the gate again: the lesson that needs it most.' } : null;
    // The gate is a test after a delay: at least PACING.checkpointGap conversations after the last lesson or try.
    if (since >= PACING.checkpointGap) { add(gate); add(fix ?? repair); add(review); }
    else { add(fix ?? repair ?? review); add(review); }
    if (!options.length) add(gate); // nothing to review yet (a unit of one lesson at the very start)
    return options;
  }

  const next = { kind: 'lesson', lessonId: pending[0].id, unitId: unit.id, why: 'New words.' };
  const reviewNow = (progress.sinceReview ?? 0) >= PACING.newPerReview[pace] && (repair || review);
  if (reviewNow) { add(repair ?? review); add(next); add(review); }
  else { add(next); add(repair); add(review); }
  return options;
}

/**
 * The objectives of a review: PACING.reviewObjectives of them, each as [lessonId, objectiveId]. Lessons with a card
 * due come first, then the weakest, then those not seen for longest; a second unit is brought in when there is one.
 * `isDue(objective)` says whether any card of the objective's words is due.
 */
export function composeReview(curriculum, progress, step, isDue = () => false) {
  const done = doneLessons(curriculum, progress);
  const order = done.map((lesson, index) => ({
    lesson, index,
    due: lesson.objectives.filter((objective) => isDue(objective)),
    state: lessonState(progress, lesson.id),
  })).sort((a, b) => (b.due.length > 0) - (a.due.length > 0)
    || a.state.last - b.state.last
    || (a.state.seen ?? a.state.step) - (b.state.seen ?? b.state.step)
    || a.index - b.index);
  const picks = [];
  const used = new Set();
  const units = new Set();
  const take = (entry) => {
    const pool = entry.due.length ? entry.due : entry.lesson.objectives;
    const free = pool.filter((objective) => !picks.some(([, id]) => id === objective.id));
    const objective = free[(step + entry.index) % Math.max(1, free.length)] ?? null;
    if (!objective) return false;
    picks.push([entry.lesson.id, objective.id]);
    used.add(entry.lesson.id);
    units.add(entry.lesson.unitId);
    return true;
  };
  while (picks.length < PACING.reviewObjectives) {
    const fresh = order.filter((entry) => !used.has(entry.lesson.id));
    // Interleave: while only one unit is in the review, a lesson of another unit goes first.
    const other = units.size === 1 ? fresh.find((entry) => !units.has(entry.lesson.unitId)) : null;
    const entry = other ?? fresh[0] ?? order.find((candidate) => candidate.lesson.objectives.some((objective) => !picks.some(([, id]) => id === objective.id)));
    if (!entry || !take(entry)) break;
  }
  return picks;
}

/**
 * The objectives of a unit's checkpoint: one from each of its lessons (a different one on each try), one from the
 * unit before, and at the end of a stage one from each of up to three other units of the stage.
 */
export function composeCheckpoint(curriculum, progress, unitId) {
  const unit = curriculum.units.find((candidate) => candidate.id === unitId);
  if (!unit) return [];
  const tries = progress.checkpoints?.[unitId]?.tries ?? 0;
  const one = (lesson, turn) => [lesson.id, lesson.objectives[(tries + turn) % lesson.objectives.length].id];
  const picks = unit.lessons.map((lesson, turn) => one(lesson, turn));
  const stageUnits = curriculum.units.filter((candidate) => candidate.stageId === unit.stageId);
  const lastOfStage = stageUnits.at(-1).id === unit.id;
  const earlier = lastOfStage
    ? stageUnits.filter((candidate) => candidate.id !== unit.id).slice(-3)
    : curriculum.units.slice(Math.max(0, unit.index - 1), unit.index);
  earlier.forEach((other, turn) => { const lesson = other.lessons[(tries + turn) % other.lessons.length]; picks.push(one(lesson, turn + 1)); });
  return picks;
}

/** The progress after a conversation of `activity` ({ kind, lessonId?, unitId?, picks? }) scored `score`, as conversation number `step`. */
export function record(progress, activity, score, step) {
  const next = {
    lessons: { ...(progress.lessons ?? {}) },
    checkpoints: { ...(progress.checkpoints ?? {}) },
    gates: { ...(progress.gates ?? {}) },
    recent: [...(progress.recent ?? []), score].slice(-PACING.recent),
    sinceReview: activity.kind === 'lesson' ? (progress.sinceReview ?? 0) + 1 : 0,
  };
  const touch = (lessonId, change) => {
    const before = next.lessons[lessonId];
    if (!before && !change.done) return; // a review cannot finish a lesson that was never taught
    next.lessons[lessonId] = { done: 0, best: 0, last: 0, step, ...(before ?? {}), ...change, seen: step };
  };
  if (activity.kind === 'unit') {
    // Round 173: the whole unit in one conversation: each of its lessons counts as done, and the unit is complete.
    for (const lessonId of new Set((activity.picks ?? []).map(([id]) => id))) {
      const before = next.lessons[lessonId];
      touch(lessonId, { done: (before?.done ?? 0) + 1, best: Math.max(before?.best ?? 0, score), last: score, step, first: before?.first ?? before?.step ?? step });
    }
    const before = next.checkpoints[activity.unitId];
    next.checkpoints[activity.unitId] = { tries: (before?.tries ?? 0) + 1, best: Math.max(before?.best ?? 0, score), last: score, passed: true, step, streamlined: true };
  } else if (activity.kind === 'lesson' || activity.kind === 'repair') {
    const before = next.lessons[activity.lessonId];
    touch(activity.lessonId, { done: (before?.done ?? 0) + 1, best: Math.max(before?.best ?? 0, score), last: score, step, first: before?.first ?? before?.step ?? step });
  } else {
    for (const [lessonId] of activity.picks ?? []) touch(lessonId, {});
  }
  if (activity.kind === 'gate') {
    // Round 185: one more of the gate's conversations played, whatever the score.
    const before = next.gates[activity.gateId];
    next.gates[activity.gateId] = { parts: Math.max(before?.parts ?? 0, (activity.part ?? 0) + 1), scores: [...(before?.scores ?? []), score], step };
  }
  if (activity.kind === 'checkpoint') {
    const before = next.checkpoints[activity.unitId];
    next.checkpoints[activity.unitId] = {
      tries: (before?.tries ?? 0) + 1, best: Math.max(before?.best ?? 0, score), last: score,
      passed: before?.passed === true || score >= PACING.checkpointPass, step,
    };
  }
  return next;
}

/** The curriculum with the learner's marks, for the "where am I" view. */
export function overview(curriculum, progress) {
  const pos = position(curriculum, progress);
  const rate = successRate(progress);
  return {
    stages: curriculum.stages.map((stage) => ({
      id: stage.id, cefr: stage.cefr, name: stage.name, canDo: stage.canDo.trim(),
      units: stage.units.map((unit) => {
        const checkpoint = progress.checkpoints?.[unit.id] ?? null;
        return {
          id: unit.id, title: unit.title, canDo: unit.canDo, grammar: unit.grammar,
          state: checkpoint?.passed ? 'done' : pos.unit?.id === unit.id ? 'current' : 'locked',
          lessons: unit.lessons.map((lesson) => {
            const state = lessonState(progress, lesson.id);
            return { id: lesson.id, title: lesson.title, done: state?.done ?? 0, best: state?.best ?? null, last: state?.last ?? null };
          }),
          checkpoint: checkpoint ? { tries: checkpoint.tries, best: checkpoint.best, passed: checkpoint.passed } : { tries: 0, best: null, passed: false },
        };
      }),
    })),
    position: pos.unit ? { stageId: pos.unit.stageId, unitId: pos.unit.id, unitTitle: pos.unit.title, cefr: curriculum.stages.find((stage) => stage.id === pos.unit.stageId).cefr } : null,
    complete: pos.complete,
    totals: { lessonsDone: pos.lessonsDone, lessonsTotal: pos.lessonsTotal, unitsDone: pos.unitsDone, unitsTotal: pos.unitsTotal },
    successRate: rate === null ? null : Math.round(rate * 100) / 100,
    target: PACING.targetSuccess,
  };
}
