// @vitest-environment node
// 2026-12-06 (the owner): the Ninja's duel (scene/ninja.js, played by scene/duel.js with the shuriken): the dodge, the
// throw, and the shuriken that sticks in the character.
import { describe, expect, test } from 'vitest';
import { BoxGeometry, Group, Mesh, MeshBasicMaterial, PerspectiveCamera, Scene, Vector3 } from 'three';
import { DUEL_TIMES, createDuel } from '../duel.js';
import { dodgeAt, dodgeOffset, flightAt, lungeIntoAir, ninjaHandPose, ninjaTimes } from '../ninja.js';

describe('the Ninja\'s poses', () => {
  test('the dodge is fullest as the blade comes down, and only for a blow answered', () => {
    expect(dodgeAt(null)).toBe(0);
    expect(dodgeAt(DUEL_TIMES.foeHit - 0.02, { deflected: true })).toBeCloseTo(1, 5);
    expect(dodgeAt(DUEL_TIMES.foeHit, { deflected: false })).toBe(0);
    expect(dodgeAt(1, { deflected: true })).toBe(0);
    const step = dodgeOffset(1);
    expect(step.right).toBeGreaterThan(0.3);
    expect(step.up).toBeLessThan(0);
    expect(lungeIntoAir(DUEL_TIMES.foeHit + 0.12).x).toBeGreaterThan(0.1); // the cut goes on through the air
  });

  test('the shuriken leaves the hand, flies to the character by the strike, and a fresh one comes up', () => {
    const { release, redraw, drawn } = ninjaTimes();
    const outcome = { deflected: true, struck: true };
    expect(ninjaHandPose(null).held).toBe(1);
    expect(ninjaHandPose(release - 0.01, outcome).held).toBe(1);
    expect(ninjaHandPose(release + 0.01, outcome).held).toBe(0);
    expect(ninjaHandPose((redraw + drawn) / 2, outcome).held).toBeGreaterThan(0);
    expect(ninjaHandPose(drawn + 0.1, outcome).held).toBe(1);
    expect(ninjaHandPose(release + 0.01, { deflected: true }).held).toBe(1); // no question, no throw
    expect(flightAt(release - 0.01, outcome)).toBeNull();
    expect(flightAt(release, outcome).k).toBe(0);
    expect(flightAt(DUEL_TIMES.playerHit, outcome)).toMatchObject({ k: 1, landed: true });
    expect(flightAt(DUEL_TIMES.playerHit, { struck: false })).toBeNull();
  });
});

describe('the duel with the shuriken', () => {
  const setup = () => {
    const scene = new Scene();
    const camera = new PerspectiveCamera(60, 0.5, 0.1, 100);
    camera.position.set(0, 1.6, 4);
    camera.lookAt(0, 1.2, 0);
    camera.updateMatrixWorld(true);
    const figure = new Group();
    figure.add(new Mesh(new BoxGeometry(0.4, 1.8, 0.4)));
    scene.add(figure);
    const sounds = [];
    const duel = createDuel({ scene, camera, materials: { plain: new MeshBasicMaterial() }, frame: () => ({ width: 400, height: 800, centreX: 200, centreY: 400, viewWidth: 400, viewHeight: 800 }), onSound: (kind) => sounds.push(kind) });
    duel.setOpponent(figure, { facing: 'z', height: 1.8 });
    duel.setActive(true);
    return { scene, camera, figure, duel, sounds };
  };
  const runTo = (duel, camera, seconds, step = 1 / 40) => {
    let t = 0;
    while (t < seconds - 1e-9) {
      camera.position.set(0, 1.6, 4); // the view places the camera again every frame
      camera.lookAt(0, 1.2, 0);
      duel.update(step);
      t += step;
    }
  };

  test('the sword is the default; the shuriken replaces it in the hand', () => {
    const { duel, scene } = setup();
    expect(duel.weapon).toBe('sword');
    duel.setWeapon('shuriken');
    duel.update(0.5);
    expect(duel.state).toMatchObject({ weapon: 'shuriken', starHeld: true });
    expect(scene.getObjectByName('duel-shuriken').visible).toBe(true);
    duel.setWeapon('nunchucks');
    expect(duel.weapon).toBe('sword');
    duel.dispose();
  });

  test('a dodge steps the eye aside with a whoosh, no clang; the thrown shuriken flies and sticks in the character', () => {
    const { duel, camera, figure, sounds } = setup();
    duel.setWeapon('shuriken');
    runTo(duel, camera, 0.5);
    duel.play({ deflected: true, struck: true });
    runTo(duel, camera, DUEL_TIMES.foeHit - 0.02);
    expect(duel.state.dodge).toBeGreaterThan(0.9);
    expect(camera.position.x).toBeGreaterThan(0.3); // stepped to the right of where the view put it
    runTo(duel, camera, ninjaTimes().release + 0.06 - (DUEL_TIMES.foeHit - 0.02));
    expect(sounds.slice(0, 2)).toEqual(['whoosh', 'whoosh']); // the lunge, and the blade past the dodge (no clang)
    expect(duel.state.thrown).toBe('flying');
    expect(duel.state.starHeld).toBe(false);
    runTo(duel, camera, DUEL_TIMES.playerHit + 0.1 - (ninjaTimes().release + 0.06));
    expect(duel.state.thrown).toBe('stuck');
    expect(sounds).toContain('hit');
    const stuck = figure.getObjectByName('duel-shuriken-thrown');
    expect(stuck).toBeTruthy();
    const at = stuck.getWorldPosition(new Vector3());
    expect(at.y).toBeGreaterThan(0.8); // in the chest
    runTo(duel, camera, DUEL_TIMES.end);
    expect(duel.state.thrown).toBeNull();
    expect(duel.state.starHeld).toBe(true);
    duel.dispose();
  });

  // 2026-12-06 (the owner): a critical throws two shurikens in rapid succession: they land a quarter of a second apart.
  test('a critical throws two shurikens that land 0.25 s apart, and both stick', () => {
    const { duel, camera } = setup();
    duel.setWeapon('shuriken');
    duel.play({ deflected: true, struck: true, critical: true });
    runTo(duel, camera, DUEL_TIMES.playerHit + 0.1);
    expect(duel.state.thrownAll).toEqual(['stuck', 'flying']); // the second already on its way
    expect(duel.state.strikes).toBe(1);
    runTo(duel, camera, 0.2);
    expect(duel.state.thrownAll).toEqual(['stuck', 'stuck']);
    expect(duel.state.strikes).toBe(2);
    expect(duel.state.exchange.second).toBe(true);
    expect(flightAt(DUEL_TIMES.playerHit + 0.1, { struck: true }, 1)).toBeNull(); // no second one without a critical
    duel.dispose();
  });

  test('a blow that gets through wounds the Ninja as it does the Knight', () => {
    const { duel, camera, sounds } = setup();
    duel.setWeapon('shuriken');
    duel.play({ deflected: false });
    runTo(duel, camera, 1);
    expect(sounds).toEqual(['whoosh', 'wound']);
    duel.dispose();
  });
});
