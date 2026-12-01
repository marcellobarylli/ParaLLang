// Round 255: the spores that drift past the camera on the way down into the Hollow (and back up). A few small pale
// points in a box round the camera: they fall slowly, like snow, and stream past as the camera moves up or down, so
// that a black screen still says "you are moving". One draw call; no PS1 shader (a point is a point at any
// resolution), no fog, nothing lit. In the road's main bundle, because the shaft is shown before the Hollow's own
// module has loaded.
import { AdditiveBlending, BufferGeometry, Float32BufferAttribute, Points, PointsMaterial } from 'three';
import { createRandom } from '../util/random.js';

export const SPORES = Object.freeze({
  count: 75, // the owner (2026-12-01): half the 150 there were
  box: Object.freeze([9, 14, 9]), // metres: half-extents round the camera (x, y, z)
  fall: 0.35, // metres per second: their own slow fall
  sway: 0.25, // metres: how far one wanders sideways
  size: 2, // pixels of the PS1 frame
  colour: 0xdde8ee,
});

/** The spores: `object` to add to a scene; `update(dt, camera, velocityY)` keeps them round the camera. */
export function createSpores({ seed = 255, count = SPORES.count } = {}) {
  const rng = createRandom(seed);
  const [bx, by, bz] = SPORES.box;
  const local = new Float32Array(count * 3);
  const phase = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    local[i * 3] = (rng.next() * 2 - 1) * bx;
    local[i * 3 + 1] = (rng.next() * 2 - 1) * by;
    local[i * 3 + 2] = (rng.next() * 2 - 1) * bz;
    phase[i] = rng.next() * Math.PI * 2;
  }
  const positions = new Float32Array(count * 3);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  const material = new PointsMaterial({ color: SPORES.colour, size: SPORES.size, sizeAttenuation: false, transparent: true, opacity: 0.9, depthWrite: false, blending: AdditiveBlending, fog: false });
  const object = new Points(geometry, material);
  object.name = 'spores';
  object.frustumCulled = false;
  let time = 0;
  const wrapTo = (value, half) => ((((value + half) % (2 * half)) + 2 * half) % (2 * half)) - half;
  return {
    object,
    /** `velocityY`: the camera's own vertical speed (m/s); the spores move the other way past it, and fall. */
    update(dt, camera, velocityY = 0) {
      time += dt;
      const attribute = geometry.attributes.position;
      for (let i = 0; i < count; i += 1) {
        local[i * 3 + 1] = wrapTo(local[i * 3 + 1] - (velocityY + SPORES.fall) * dt, by);
        const sway = Math.sin(time * 0.4 + phase[i]) * SPORES.sway;
        attribute.array[i * 3] = camera.position.x + local[i * 3] + sway;
        attribute.array[i * 3 + 1] = camera.position.y + local[i * 3 + 1];
        attribute.array[i * 3 + 2] = camera.position.z + local[i * 3 + 2] + Math.cos(time * 0.3 + phase[i]) * SPORES.sway;
      }
      attribute.needsUpdate = true;
    },
    dispose() { geometry.dispose(); material.dispose(); },
  };
}
