import { DoubleSide, FrontSide, ShaderMaterial, Vector2, Vector3, Vector4 } from 'three';
import { CLEAR_ROOM, ps1FragmentShader, ps1VertexShader } from './shaders.js';
import { hexToRgb } from '../palette.js';

// Uniforms shared by every PS1 material in a scene. Materials reference the same uniform
// objects, so one change (a toggle, a preset, the clock) reaches the whole scene at once.
export function createPS1Uniforms() {
  return {
    uResolution: { value: new Vector2(320, 240) },
    uJitter: { value: 1 },
    uAffine: { value: 1 },
    uAffineNear: { value: new Vector2(5, 16) }, // round 193: metres over which the mapping turns affine
    uSunDir: { value: new Vector3(0.5, 0.4, 0.7).normalize() },
    uSunColor: { value: new Vector3(0.8, 0.7, 0.55) },
    uAmbientSky: { value: new Vector3(0.45, 0.48, 0.58) },
    uAmbientGround: { value: new Vector3(0.3, 0.26, 0.2) },
    uLightBoost: { value: 1 },
    uFogColor: { value: new Vector3(0.85, 0.72, 0.55) },
    uFogNear: { value: 50 },
    uFogFar: { value: 230 },
    uTime: { value: 0 },
    uClearWay: { value: new Vector4() }, // 2026-12-06: the clear view (setClearView)
    uClearHeights: { value: new Vector4() },
    uCorruption: { value: 0 },
    uGlowColor: { value: new Vector3(...hexToRgb('#c08cff')) },
    uGlowHot: { value: new Vector3(...hexToRgb('#c08cff')) },
  };
}

// The materials the ground is made of, by name: the clear view leaves them under the eye.
const GROUND = /^(ground|litter|kiln-floor|lava|sand|snow|rock|strata|cobble|road\d+|water|ice|void|far-land)$/;

/**
 * 2026-12-06 (the owner): the clear view. When the camera leaps back there may be a wall, a tree or a rise of the land
 * between it and the character: while it is on, nothing of the world between `eye` and `feet` ([x, y, z] each) is drawn
 * but the ground, whose height under the eye is `floor`. Null turns it off. It holds for every material of these
 * uniforms but those of `keptInView`.
 */
export function setClearView(uniforms, view = null) {
  const heights = uniforms.uClearHeights.value;
  if (!view) { heights.set(0, 0, 0, 0); return; }
  const { eye, feet, floor } = view;
  const [dx, dz] = [feet[0] - eye[0], feet[2] - eye[2]];
  const distance = Math.hypot(dx, dz);
  if (!(distance > CLEAR_ROOM.radius)) { heights.set(0, 0, 0, 0); return; }
  uniforms.uClearWay.value.set(eye[0], eye[2], dx / distance, dz / distance);
  heights.set(distance, eye[1], floor, feet[1]);
}

/** `materials` with a plain one the clear view never takes: for what is fought with, which flies through it. */
export function keptInView(materials) {
  if (!materials.plain?.uniforms) return materials;
  const plain = materials.plain.clone();
  plain.uniforms = { ...materials.plain.uniforms, uClearAs: { value: 2 } };
  return { ...materials, plain };
}

/**
 * A PS1 material. Options:
 *  map         DataTexture (nearest filtered) or null for vertex colour only
 *  tint        [r,g,b] multiplier
 *  lit         false for unlit surfaces (sky, sun)
 *  fog         0..1, how much depth cueing applies
 *  alphaTest   > 0 for cut-out textures (fronds, grass)
 *  transparent / opacity
 *  scroll      [u,v] texture scroll per second (water)
 *  sway        foliage sway amplitude, weighted by uv.y
 *  ripple      vertical vertex wave amplitude (water)
 *  glow        0..1, how strongly the surface glows with corruption
 *  glowMask    true: the texture alpha marks the glowing parts (0 = glows)
 *  glowDark    [lo, hi]: the dark parts of the texture glow, fully below luminance lo, not above hi
 *  glowFade    [height, share]: the glow fades with height, down to `share` of itself at `height`
 *  rise        [speed, height]: ember quads rise `height` metres at `speed` and start again
 *  doubleSided
 */
export function createPS1Material(shared, options = {}) {
  const {
    name = 'ps1',
    map = null,
    tint = [1, 1, 1],
    lit = true,
    fog = 1,
    alphaTest = 0,
    transparent = false,
    opacity = 1,
    scroll = [0, 0],
    sway = 0,
    ripple = 0,
    glow = 0,
    glowMask = false,
    glowDark = [0, 0],
    glowFade = [0, 0],
    rise = [0, 0],
    doubleSided = false,
    depthWrite,
  } = options;

  const uniforms = {
    ...shared,
    uMap: { value: map },
    uHasMap: { value: map ? 1 : 0 },
    uTint: { value: new Vector3(...tint) },
    uLit: { value: lit ? 1 : 0 },
    uFogAmount: { value: fog },
    uAlphaTest: { value: alphaTest },
    uOpacity: { value: opacity },
    uScroll: { value: new Vector2(...scroll) },
    uSway: { value: sway },
    uRipple: { value: ripple },
    uGlow: { value: glow },
    uGlowMask: { value: glowMask ? 1 : 0 },
    uGlowDark: { value: new Vector2(...glowDark) },
    uGlowFade: { value: new Vector2(...glowFade) },
    uRise: { value: new Vector2(...rise) },
    uClearAs: { value: GROUND.test(name) ? 1 : 0 },
  };

  const material = new ShaderMaterial({
    name,
    uniforms,
    vertexShader: ps1VertexShader,
    fragmentShader: ps1FragmentShader,
    vertexColors: true,
    transparent,
    side: doubleSided ? DoubleSide : FrontSide,
    depthWrite: depthWrite ?? !transparent,
  });
  material.userData.ps1 = true;
  return material;
}
