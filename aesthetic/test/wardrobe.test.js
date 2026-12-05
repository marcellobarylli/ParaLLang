// The owner (2026-12-05): the road's characters as dressed mannequins (src/scene/wardrobe.js).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { HATS, LOWER_GARMENTS, SKIN_TONES, UPPER_GARMENTS, createMannequin, createFollower, outfitFor, wardrobeSeed } from '../src/index.js';

const materials = { plain: { name: 'plain' }, void: { name: 'void' } };

describe('the wardrobe', () => {
  test('5 skin tones, 10 upper garments, 10 lower garments and 20 hats, each with a name of its own', () => {
    assert.equal(SKIN_TONES.length, 5);
    assert.equal(UPPER_GARMENTS.length, 10);
    assert.equal(LOWER_GARMENTS.length, 10);
    assert.equal(HATS.length, 20);
    for (const list of [SKIN_TONES, UPPER_GARMENTS, LOWER_GARMENTS, HATS]) assert.equal(new Set(list.map((each) => each.id)).size, list.length);
    assert.ok(!HATS.some((hat) => /mushroom/.test(hat.id)), 'the mushroom cap is the void\'s alone');
  });

  test('the skin tones are pastel and pale: light, and none saturated', () => {
    for (const { id, colour } of SKIN_TONES) {
      const [hi, lo] = [Math.max(...colour), Math.min(...colour)];
      assert.ok(hi >= 0.65 && hi <= 0.97, `${id} is pale`);
      assert.ok((hi - lo) / hi < 0.32, `${id} is not saturated`);
    }
  });

  test('every combination builds: a figure on its origin, within reach of its axis, under 2.2 m, in muted colours', () => {
    const counts = [];
    for (let hat = 0; hat < HATS.length; hat += 1) {
      for (let upper = 0; upper < UPPER_GARMENTS.length; upper += 1) {
        for (let lower = 0; lower < LOWER_GARMENTS.length; lower += 1) {
          const figure = createMannequin(materials, { outfit: { skin: (hat + upper + lower) % 5, upper, lower, hat } });
          counts.push(figure.triangles);
          assert.ok(figure.height > 1.86 && figure.height < 2.2, `${HATS[hat].id}: ${figure.height}`);
          if (upper > 0 || lower > 0) continue;
          const mesh = figure.group.children[0];
          assert.equal(mesh.material, materials.plain);
          const { position, color } = mesh.geometry.attributes;
          for (let k = 0; k < position.count; k += 1) {
            assert.ok(position.getY(k) >= -0.03 && Math.hypot(position.getX(k), position.getZ(k)) <= 0.5 + 1e-6, `${HATS[hat].id} stays near its axis`);
            const rgb = [color.getX(k), color.getY(k), color.getZ(k)];
            assert.ok(Math.max(...rgb) <= 1.2, 'nothing glows: a facet is lit at most 1.2 times its colour, and no colour is above 1');
          }
        }
      }
    }
    assert.ok(Math.max(...counts) <= 1100, `${Math.max(...counts)} triangles at most`);
  });

  test('a name always dresses the same way, and names spread over the whole wardrobe', () => {
    const outfit = outfitFor(wardrobeSeed('Ottavio Brambilla'));
    assert.deepEqual(outfitFor(wardrobeSeed('Ottavio Brambilla')), outfit);
    assert.deepEqual(createMannequin(materials, { seed: wardrobeSeed('Ottavio Brambilla') }).outfit, outfit);
    const seen = { skin: new Set(), upper: new Set(), lower: new Set(), hat: new Set() };
    const whole = new Set();
    for (let k = 0; k < 600; k += 1) {
      const each = outfitFor(wardrobeSeed(`Character ${k}`));
      for (const part of Object.keys(seen)) seen[part].add(each[part]);
      whole.add(JSON.stringify(each));
    }
    assert.deepEqual([seen.skin.size, seen.upper.size, seen.lower.size, seen.hat.size], [5, 10, 10, 20]);
    assert.ok(whole.size > 550, `${whole.size} different outfits in 600 names`);
  });

  test('the follower of the void keeps its own figure, the mannequin under the clothes', () => {
    const follower = createFollower(materials);
    assert.equal(follower.group.children[0].material, materials.void);
    assert.equal(follower.group.name, 'follower');
  });
});
