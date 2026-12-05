// 2026-12-05 (the owner): Ta Prohm and Angkor Wat in the look of the road's country they are entered from.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createWorld, levelSkin } from '../src/index.js';
import { BIOMES } from '../../server/src/road/terrain.js';

const skins = Object.fromEntries(Object.keys(BIOMES).map((key) => [key, levelSkin(key, BIOMES[key])]));
const snow = levelSkin('peaks', BIOMES.peaks, { cover: 'snow' });

test('the jungle has no skin; every other biome has one, and snow ground has its own whatever the biome', () => {
  assert.equal(skins.jungle, null);
  for (const [key, skin] of Object.entries(skins)) if (key !== 'jungle') assert.equal(skin.key, key);
  assert.equal(skins.desert.ground, 'sand');
  assert.equal(skins.woodland.ground, null);
  assert.equal(skins.desert.bare, true, 'a desert\'s giants stand bare');
  assert.equal(skins.blossom.bare, false);
  assert.equal(skins.desert.palms, true, 'a desert keeps Angkor Wat\'s palms, as its oases have them');
  assert.equal(skins.woodland.palms, false);
  assert.equal(snow.ground, 'snow');
  assert.equal(snow.ice, true);
  assert.equal(levelSkin('jungle', BIOMES.jungle, { cover: 'snow' }), snow);
});

const materialsOf = (world) => {
  const names = new Set();
  world.scene.traverse((object) => { if (object.isMesh) names.add(object.material.name); });
  return names;
};

for (const level of ['taprohm', 'angkor']) {
  test(`${level}: each skin builds, grows the road's trees, lays its ground and stays inside the jungle level's triangles`, () => {
    const jungle = createWorld(level, { seed: 7 });
    for (const skin of [...Object.values(skins).filter(Boolean), snow]) {
      const world = createWorld(level, { seed: 7, skin });
      assert.ok(world.name.endsWith(skin.key));
      assert.ok(world.scene.getObjectByName('trees'), `${skin.key}: the road's trees`);
      const names = materialsOf(world);
      if (skin.ground) assert.ok(names.has(skin.ground), `${skin.key}: ${skin.ground} ground`);
      assert.ok(world.stats.triangles <= jungle.stats.triangles, `${skin.key}: ${world.stats.triangles} triangles`);
    }
    assert.ok(!jungle.scene.getObjectByName('trees'), 'the jungle level is as it was');
  });
}

test('Angkor Wat under snow has a frozen moat and no reflection', () => {
  const world = createWorld('angkor', { seed: 7, skin: snow });
  assert.ok(materialsOf(world).has('ice'));
  assert.equal(world.stats.reflectedTriangles, 0);
});
