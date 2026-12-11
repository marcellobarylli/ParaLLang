// 2026-12-11 (the owner): the Monk's meetings. Where a sword duel's character says "a good hit", the Monk's says
// something of Zen. A few of these are handed to the narrator each turn (zenNotes), to draw on, never to recite as a
// lecture. Gathered from the Zen tradition: the koans of the Blue Cliff Record and the Gateless Gate, the tea ceremony,
// Bashō, Dōgen, Shunryu Suzuki and the stories of Paul Reps's Zen Flesh, Zen Bones.
export const ZEN = Object.freeze([
  'Yunmen\'s word in the Blue Cliff Record: every day is a good day (nichinichi kore kōnichi).',
  'ichi-go ichi-e, "one time, one meeting": this meeting will not come again (from the tea ceremony).',
  'wabi-sabi: the beauty of what is imperfect, unfinished and passing.',
  'shoshin, the beginner\'s mind: in it there are many possibilities, in the expert\'s few (Shunryu Suzuki).',
  'Nan-in pours tea until the visitor\'s cup overflows: a full cup cannot take more; empty your cup.',
  'Bashō: an old pond, a frog jumps in, the sound of water.',
  'Dōgen: to study the self is to forget the self.',
  'Hakuin\'s koan: two hands clap and there is a sound; what is the sound of one hand?',
  'Joshu\'s "Mu!" when asked whether a dog has Buddha-nature.',
  'the finger pointing at the moon is not the moon.',
  'before awakening, chop wood, carry water; after awakening, chop wood, carry water.',
  'the ensō, the circle brushed in one breath, never quite closed.',
  'mushin, the mind without mind: the hand moves before the thought.',
  'the kyōsaku, the teacher\'s stick that taps a sleepy shoulder in zazen, given and received with a bow.',
  'zazen, just sitting (shikantaza): nothing to gain.',
  'when walking, just walk; when sitting, just sit.',
  'the raked gravel of a dry garden, and Ryōan-ji\'s fifteen stones, one always hidden from wherever you sit.',
  'kintsugi: a broken bowl mended with gold, more lovely for its cracks.',
  'ma: the pause between two notes, the room between two words.',
  'the temple bell rung once, and the long quiet after it.',
  'the koan of the original face: what was your face before your parents were born?',
  'Bodhidharma, nine years facing the wall.',
  'the ox-herding pictures: the seeker looks for the ox while riding it.',
  'a cup of tea drunk slowly, as if it were the whole world.',
]);

/** `count` notes for this turn, chosen by `random` (Math.random), each once. */
export function zenNotes(count = 2, random = Math.random) {
  const pool = [...ZEN];
  const notes = [];
  while (notes.length < count && pool.length) notes.push(pool.splice(Math.floor(random() * pool.length), 1)[0]);
  return notes;
}
