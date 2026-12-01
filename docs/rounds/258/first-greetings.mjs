// Fresh learners on a live playtest server: the first conversation's greeting, then one reply.
const base = `http://127.0.0.1:${process.argv[2]}`;
const n = Number(process.argv[3] ?? 4);
async function call(path, { method = 'GET', body, learnerId } = {}) {
  const r = await fetch(base + path, { method, headers: { 'content-type': 'application/json', ...(learnerId ? { 'X-Learner-Id': learnerId } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
  const d = await r.json(); if (!r.ok) throw new Error(`${path}: ${JSON.stringify(d)}`); return d;
}
const show = (m) => `${m.narrative ? `  [narration] ${m.narrative}\n` : ''}  ${m.dialogue.speaker}: ${m.dialogue.native}${m.dialogue.translation ? `\n    (${m.dialogue.translation})` : ''}`;
await Promise.all(Array.from({ length: n }, async (_, i) => {
  const { learnerId } = await call('/api/learner', { method: 'POST', body: {} });
  await call('/api/road', { learnerId });
  const { encounter } = await call('/api/encounter/start', { method: 'POST', learnerId, body: { road: true } });
  const greet = encounter.transcript.filter((m) => m.role === 'npc').at(-1);
  const turn = await call('/api/encounter/dialogue', { method: 'POST', learnerId, body: { encounterId: encounter.id, version: encounter.version, attemptId: crypto.randomUUID(), message: 'Ciao! Sono Marco.' } }).catch((e) => ({ error: e.message }));
  const reply = turn.encounter?.transcript.filter((m) => m.role === 'npc').at(-1);
  console.log(`--- learner ${i + 1}\nGREETING\n${show(greet)}\nREPLY to "Ciao! Sono Marco."\n${reply ? show(reply) : turn.error}\n`);
}));
