// @vitest-environment node
// 2026-12-05 (the owner): the duel in the 3D views (scene/duel.js): the order of an exchange, the poses, and the rig
// and swords put on a figure.
import { describe, expect, test } from 'vitest';
import { Group, Mesh, MeshBasicMaterial, PerspectiveCamera, Scene, BoxGeometry } from 'three';
import { createMannequin } from '@parallang/aesthetic';
import { DUEL_CRITICAL_GAP, DUEL_SOUNDS, DUEL_TIMES, VOID_CLOUD, createDuel, duelLength, duelTimeline, fallenPose, foePose, playerPose } from '../duel.js';

const kinds = (outcome) => duelTimeline(outcome).map((event) => event.kind);

describe('an exchange', () => {
  test('the character lunges first; parried or through; then the player\'s strike when they asked; a fall on the last heart', () => {
    expect(kinds({ deflected: true })).toEqual(['lunge', 'parry']);
    expect(kinds({ deflected: false })).toEqual(['lunge', 'wound']);
    expect(kinds({ deflected: true, struck: true })).toEqual(['lunge', 'parry', 'swing', 'strike']);
    expect(kinds({ deflected: false, struck: true, won: true })).toEqual(['lunge', 'wound', 'swing', 'strike', 'fall']);
    expect(kinds({ deflected: true, won: true })).toEqual(['lunge', 'parry'], 'no fall without a strike');
    const times = duelTimeline({ struck: true, won: true }).map((event) => event.at);
    expect([...times].sort((a, b) => a - b)).toEqual(times);
    expect(Math.max(...times)).toBeLessThan(DUEL_TIMES.end);
  });

  test('the character lunges at the player when its blow lands, and recoils when struck', () => {
    const rest = foePose(null, {}, 0);
    expect(foePose(DUEL_TIMES.foeHit, { deflected: false }).x).toBeGreaterThan(rest.x + 0.3);
    expect(foePose(DUEL_TIMES.foeHit, { deflected: false }).lean).toBeLessThan(-0.2);
    const struck = foePose(DUEL_TIMES.playerHit + 0.09, { struck: true });
    expect(struck.x).toBeLessThan(-0.2);
    expect(struck.lean).toBeGreaterThan(0.3);
    expect(foePose(DUEL_TIMES.end, { struck: true }).x).toBeCloseTo(0, 5);
  });

  test('a beaten character kneels and drops its sword', () => {
    const fallen = fallenPose(5);
    expect(fallen.y).toBeLessThan(-0.3);
    expect(fallen.dropped).toBe(1);
    expect(foePose(DUEL_TIMES.fall + 2, { struck: true, won: true }).dropped).toBe(1);
  });

  test('the player\'s sword rises to parry, drops when the blow gets through, and cuts across when they strike', () => {
    const guard = playerPose(null, {}, 0);
    const parry = playerPose(DUEL_TIMES.foeHit - 0.04, { deflected: true });
    expect(parry.y).toBeGreaterThan(guard.y + 0.2);
    expect(parry.roll).toBeGreaterThan(guard.roll + 0.8);
    expect(playerPose(DUEL_TIMES.foeHit + 0.08, { deflected: false }).y).toBeLessThan(guard.y - 0.15);
    const cut = playerPose(DUEL_TIMES.playerHit + 0.04, { struck: true });
    expect(cut.x).toBeLessThan(-0.35);
    expect(cut.pitch).toBeGreaterThan(1);
    expect(playerPose(DUEL_TIMES.end, { struck: true }).x).toBeCloseTo(0, 2);
  });
});

describe('the duel in a scene', () => {
  const setup = () => {
    const scene = new Scene();
    const camera = new PerspectiveCamera(60, 0.5, 0.3, 900);
    camera.updateProjectionMatrix();
    const figure = new Group();
    figure.add(new Mesh(new BoxGeometry(0.4, 1.8, 0.4)));
    scene.add(figure);
    const wounds = [];
    const sounds = [];
    const duel = createDuel({ scene, camera, materials: { plain: new MeshBasicMaterial() }, frame: () => ({ width: 400, height: 800, centreX: 200, centreY: 400, viewWidth: 400, viewHeight: 800 }), onWound: () => wounds.push(1), onSound: (kind, delay) => sounds.push([kind, delay]) });
    return { scene, camera, figure, duel, wounds, sounds };
  };

  test('the figure gets a rig and a sword in its hand; its own mesh is kept under the rig', () => {
    const { figure, duel } = setup();
    const mesh = figure.children[0];
    duel.setOpponent(figure, { facing: 'x', height: 1.8 });
    expect(figure.getObjectByName('duel-rig')).toBeTruthy();
    expect(figure.getObjectByName('duel-sword')).toBeTruthy();
    expect(mesh.parent?.parent?.name).toBe('duel-rig');
    duel.setOpponent(null);
    expect(figure.getObjectByName('duel-sword')).toBeUndefined();
    duel.setOpponent(figure, { facing: 'z' }); // the rig is made once
    expect(figure.children.length).toBe(1);
  });

  // The owner (2026-12-05): a road character's prop (aesthetic props.js) stands still while the character duels.
  test('a prop in the figure\'s group stays out of the rig, on the side away from the sword', () => {
    const { figure, duel } = setup();
    const prop = new Group();
    prop.name = 'prop:stall';
    figure.add(prop);
    duel.setOpponent(figure, { facing: 'x', height: 1.8 });
    expect(prop.parent).toBe(figure);
    expect(figure.getObjectByName('duel-sword').position.z).toBeGreaterThan(0); // the right hand; props stand at -z
    duel.play({ deflected: false, struck: true, won: true });
    for (let k = 0; k < 120; k += 1) duel.update(1 / 40);
    expect(prop.position.toArray()).toEqual([0, 0, 0]);
    expect(prop.rotation.toArray().slice(0, 3)).toEqual([0, 0, 0]);
    duel.dispose();
  });

  test('an exchange plays to its end: a wound calls back, the first-person sword stays in front of the eye', () => {
    const { figure, duel, wounds, camera } = setup();
    duel.setOpponent(figure, { height: 1.8 });
    duel.setActive(true);
    duel.play({ deflected: false, struck: true, won: true });
    for (let k = 0; k < 120; k += 1) duel.update(1 / 40);
    expect(wounds.length).toBe(1);
    expect(duel.state.exchange).toBeNull();
    expect(duel.state.down).toBeGreaterThan(0);
    expect(duel.holder.visible).toBe(true);
    const grip = duel.holder.children[0];
    expect(grip.position.z).toBeLessThan(-camera.near); // past the near plane
    expect(grip.position.x).toBeGreaterThan(0); // at the right
    expect(grip.position.y).toBeLessThan(0); // and low
    duel.setActive(false);
    for (let k = 0; k < 40; k += 1) duel.update(1 / 40);
    expect(duel.holder.visible).toBe(false);
    duel.dispose();
  });
});

// 2026-12-05 (the owner): the fight is seen before the reply's text comes back, and heard.
describe('the exchange watched and heard', () => {
  test('it is watched to the end of what it shows: the parry, the strike after it, the character on its knees', () => {
    expect(duelLength({ deflected: true })).toBeGreaterThan(DUEL_TIMES.foeHit + 0.4);
    expect(duelLength({ struck: true })).toBeGreaterThan(DUEL_TIMES.playerHit + 0.3);
    expect(duelLength({ struck: true, won: true })).toBeGreaterThan(DUEL_TIMES.fall + 0.6);
    expect(duelLength({ struck: true, won: true })).toBeLessThanOrEqual(DUEL_TIMES.end);
    // 2026-12-06 (the owner): a critical's two blows in one exchange: the sword's sweep back, or two shurikens 0.25 s apart.
    expect(duelLength({ struck: true, critical: true })).toBeCloseTo(duelLength({ struck: true }) + DUEL_CRITICAL_GAP.sword);
    expect(duelLength({ struck: true, critical: true }, 'shuriken')).toBeCloseTo(duelLength({ struck: true }) + 0.25);
  });

  // 2026-12-06 (the owner): a critical is one flowing motion: down across to the left through the character (the first
  // blow), then straight back across to the right (the second, 0.42 s later), and back to guard; never back to guard
  // between the two.
  test('a critical\'s sword cuts across and sweeps back the other way in one motion', () => {
    const outcome = { deflected: true, struck: true, critical: true, gap: DUEL_CRITICAL_GAP.sword };
    const first = playerPose(DUEL_TIMES.playerHit + 0.04, outcome);
    const between = playerPose(DUEL_TIMES.playerHit + 0.04 + DUEL_CRITICAL_GAP.sword / 2, outcome);
    const second = playerPose(DUEL_TIMES.playerHit + DUEL_CRITICAL_GAP.sword + 0.04, outcome);
    const guard = playerPose(null, outcome);
    expect(first.x).toBeLessThan(guard.x - 0.3); // the cut: to the left
    expect(second.x).toBeGreaterThan(guard.x + 0.15); // the sweep back: to the right
    expect(Math.sign(first.roll - guard.roll)).toBe(-Math.sign(second.roll - guard.roll)); // the blade leans the other way
    expect(between.push).toBeGreaterThan(0.2); // still out at the character between the blows, not back on guard
    expect(playerPose(DUEL_TIMES.playerHit + DUEL_CRITICAL_GAP.sword + 0.6, outcome).push).toBeLessThan(0.01); // back on guard
    expect(duelTimeline(outcome).filter((event) => event.kind === 'strike').map((event) => event.at)).toEqual([DUEL_TIMES.playerHit, DUEL_TIMES.playerHit + DUEL_CRITICAL_GAP.sword]);
  });

  // 2026-12-06 (the owner): the first-person weapons are drawn after everything, the transparent pass's water and rain
  // too (three.js draws the transparent after the opaque, whatever the renderOrder).
  // 2026-12-06 (the owner): the ring of ground under a figure stays on the ground; moved with the figure in a duel it was
  // a platform stuck to its feet.
  test('a duelling figure moves without its ring of ground', () => {
    const scene = new Scene();
    const camera = new PerspectiveCamera(60, 0.5, 0.3, 900);
    const made = createMannequin({ plain: new MeshBasicMaterial() }, { seed: 3 });
    scene.add(made.group);
    const duel = createDuel({ scene, camera, materials: { plain: new MeshBasicMaterial() }, frame: () => ({ width: 400, height: 800, centreX: 200, centreY: 400, viewWidth: 400, viewHeight: 800 }) });
    duel.setOpponent(made.group, { height: made.height });
    const ring = made.group.getObjectByName('figure-ground');
    expect(ring.parent).toBe(made.group); // not in the rig
    expect(duel.foe.body.getObjectByName('figure-ground')).toBeUndefined();
    expect(duel.foe.body.children.length).toBeGreaterThan(0); // the body is
    duel.dispose();
  });

  test('the held sword and shuriken are drawn last: in the transparent pass, after the water and the rain', () => {
    const scene = new Scene();
    const camera = new PerspectiveCamera(60, 0.5, 0.3, 900);
    const duel = createDuel({ scene, camera, materials: { plain: new MeshBasicMaterial() }, frame: () => ({ width: 400, height: 800, centreX: 200, centreY: 400, viewWidth: 400, viewHeight: 800 }) });
    const held = [];
    duel.holder.traverse((object) => { if (object.isMesh && object.renderOrder === 1000) held.push(object); });
    expect(held.length).toBeGreaterThanOrEqual(2); // the sword and the shuriken
    for (const mesh of held) expect([mesh.material.transparent, mesh.material.depthTest, mesh.material.depthWrite, mesh.material.opacity]).toEqual([true, false, false, 1]);
    duel.dispose();
  });

  test('each event of an exchange is heard once: the lunge\'s whoosh, the clang of the block, the strike, the fall', () => {
    const scene = new Scene();
    const camera = new PerspectiveCamera(60, 0.5, 0.3, 900);
    camera.updateProjectionMatrix();
    const figure = new Group();
    figure.add(new Mesh(new BoxGeometry(0.4, 1.8, 0.4)));
    scene.add(figure);
    const sounds = [];
    const duel = createDuel({ scene, camera, materials: { plain: new MeshBasicMaterial() }, frame: () => ({ width: 400, height: 800, centreX: 200, centreY: 400, viewWidth: 400, viewHeight: 800 }), onSound: (kind, delay) => sounds.push([kind, delay]) });
    duel.setOpponent(figure, { height: 1.8 });
    duel.setActive(true);
    duel.play({ deflected: true, struck: true, won: true });
    for (let k = 0; k < 120; k += 1) duel.update(1 / 40);
    expect(sounds).toEqual([DUEL_SOUNDS.lunge, DUEL_SOUNDS.parry, DUEL_SOUNDS.swing, DUEL_SOUNDS.strike, DUEL_SOUNDS.fall]);
    sounds.length = 0;
    duel.play({ deflected: false, struck: true, critical: true });
    for (let k = 0; k < 120; k += 1) duel.update(1 / 40);
    expect(sounds.map(([kind]) => kind)).toEqual(['whoosh', 'wound', 'whoosh', 'critical', 'whoosh', 'critical']); // 2026-12-06: a critical's two blows
    sounds.length = 0;
    duel.play({ deflected: true, struck: true, critical: true, won: true });
    for (let k = 0; k < 160; k += 1) duel.update(1 / 40);
    expect(sounds.map(([kind]) => kind)).toEqual(['whoosh', 'clang', 'whoosh', 'critical', 'whoosh', 'critical', 'fall'], 'the fall after the second blow');
    sounds.length = 0;
    duel.play({ deflected: true, struck: true, from: 0.95 }); // Word Slash's strike, without the lunge
    for (let k = 0; k < 120; k += 1) duel.update(1 / 40);
    expect(sounds.map(([kind]) => kind)).toEqual(['whoosh', 'hit']);
    duel.dispose();
  });
});

// 2026-12-06 (the owner): a follower of the void holds a black cloud, and a blade that meets it booms low.
describe('a follower of the void', () => {
  test('holds a black cloud in place of the sword, which churns and booms when a blade meets it', () => {
    const scene = new Scene();
    const camera = new PerspectiveCamera(60, 0.5, 0.3, 900);
    camera.updateProjectionMatrix();
    const figure = new Group();
    figure.add(new Mesh(new BoxGeometry(0.4, 1.9, 0.4)));
    scene.add(figure);
    const sounds = [];
    const duel = createDuel({ scene, camera, materials: { plain: new MeshBasicMaterial() }, frame: () => ({ width: 400, height: 800, centreX: 200, centreY: 400, viewWidth: 400, viewHeight: 800 }), onSound: (kind, delay) => sounds.push([kind, delay]) });
    duel.setOpponent(figure, { height: 1.95, cloud: true });
    expect(duel.state.cloud).toBe(true);
    const held = figure.getObjectByName('duel-sword');
    const puffs = held.children.filter((child) => child.name === 'void-cloud-puff');
    expect(puffs).toHaveLength(VOID_CLOUD.puffs.length);
    expect(puffs[0].material.color.getHex()).toBe(VOID_CLOUD.colour);
    const before = puffs.map((puff) => puff.scale.x);
    duel.setActive(true);
    duel.play({ deflected: true, struck: true });
    for (let k = 0; k < 120; k += 1) duel.update(1 / 40);
    expect(puffs.map((puff) => puff.scale.x)).not.toEqual(before);
    expect(sounds.map(([kind]) => kind)).toEqual(['whoosh', 'voidClash', 'whoosh', 'hit']);
    // The same figure with a sword again: the cloud goes.
    duel.setOpponent(figure, { height: 1.95 });
    expect(duel.state.cloud).toBe(false);
    expect(figure.getObjectByName('duel-sword').children.some((child) => child.name === 'void-cloud-puff')).toBe(false);
  });

  test('moves with the duel into another scene (the Hollow) and back', () => {
    const scene = new Scene();
    const below = new Scene();
    const camera = new PerspectiveCamera(60, 0.5, 0.3, 900);
    const duel = createDuel({ scene, camera, materials: { plain: new MeshBasicMaterial() }, frame: () => ({ width: 400, height: 800, centreX: 200, centreY: 400, viewWidth: 400, viewHeight: 800 }) });
    duel.setScene(below);
    expect(duel.holder.parent).toBe(below);
    duel.setScene(scene);
    expect(duel.holder.parent).toBe(scene);
  });
});
