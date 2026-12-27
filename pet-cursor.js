/*! pet-cursor 8.1.1
 * Required Notice: Copyright (c) 2026 SeanLuis (https://github.com/SeanLuis/pets)
 * Free for noncommercial use only, under the PolyForm Noncommercial License 1.0.0:
 * https://polyformproject.org/licenses/noncommercial/1.0.0
 *
 * Replaces the mouse pointer with an animated pet.
 * Everything is drawn in code (a 3D skeleton projected onto a 2D canvas): no images, no dependencies.
 *
 * Usage: load this file with data-pet="capybara" data-size="88" on the script tag,
 * or:  const m = PetCursor({ pet: 'capybara', size: 88 })
 *
 * Other languages: PetCursor.translate({ 'Otter': 'Nutria', 'a:Otter': 'una', … }) once, before creating the pet.
 * What is missing stays in English; without calling it, everything is in English.
 */
(function (global) {
  'use strict';

  /* ───────────── Minimal math ─────────────
   * World: x is right, y is toward the viewer, z is up. */
  const TAU = Math.PI * 2, PI = Math.PI;
  const CAM = 0.5, SP = Math.sin(CAM), CP = Math.cos(CAM);
  const SEE = [0, CP, SP];           // toward the camera
  const sin = Math.sin, cos = Math.cos, abs = Math.abs, min = Math.min, max = Math.max;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, k) => a + (b - a) * k;
  const smooth = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
  const bounce = k => { k = clamp(k, 0, 1); return 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2; };
  // rises between a-b, holds, falls between c-d
  const plateau = (u, a, b, c, d) => smooth((u - a) / (b - a)) * (1 - smooth((u - c) / (d - c)));
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const addScaled = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
  const mix3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
  const normalize = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const en = (O, M, a, b, c) => [
    O[0] + M.f[0] * a + M.s[0] * b + M.u[0] * c,
    O[1] + M.f[1] * a + M.s[1] * b + M.u[1] * c,
    O[2] + M.f[2] * a + M.s[2] * b + M.u[2] * c];
  const comb = (a, x, b, y) => [a[0] * x + b[0] * y, a[1] * x + b[1] * y, a[2] * x + b[2] * y];
  const AXES = { f: [1, 0, 0], s: [0, 1, 0], u: [0, 0, 1] };
  // f = forward, s = its right, u = up
  function turnBy(M, yaw, pitch, roll) {
    let { f, s, u } = M;
    if (yaw) { const c = cos(yaw), n = sin(yaw);[f, s] = [comb(f, c, s, n), comb(s, c, f, -n)]; }
    if (pitch) { const c = cos(pitch), n = sin(pitch);[f, u] = [comb(f, c, u, n), comb(u, c, f, -n)]; }
    if (roll) { const c = cos(roll), n = sin(roll);[u, s] = [comb(u, c, s, n), comb(s, c, u, -n)]; }
    return { f, s, u };
  }
  const step01 = (a, b, v) => smooth((v - a) / (b - a));   // 0 before a, 1 after b
  const angle = a => ((a + PI) % TAU + TAU) % TAU - PI;  // wraps an angle to -π…π
  const depth = p => p[1] * CP + p[2] * SP;

  /* ───────────── Pets ───────────── */
  const BODY = { L: .27, z: .46, rh: .335, rm: .35, rc: .315, fs: .18, hx: .06, hz: .13, hf: .13, hu: .21, rb: .325, sl: .27, su: -.085, sw: .055, rs: .215, paw: .12 };
  const WORDS = {}, tr = s => WORDS[s] || s; // what PetCursor.translate received; anything missing stays in English
  const PETS = {
    capybara: {
      background: '#f0dca2', food: 'watermelon', name: 'Capybara', un: 'a', motto: 'Never drops a thing, never in a rush.', quirk: 'juggle', body: BODY, ears: 'tiny', face: 'broad', fur: 'forelocks', tail: 0, voice: [[900, 1750, .13, 'sine', 0], [1300, 2150, .16, 'sine', .15]], head: 'orange', shout: 'wheek!', eyelid: .82,
      colors: {
        chestnut: { n: 'Chestnut', c: '#b9763f', o: '#8a5029', t: '#5b3220', h: '#4a281a', l: '#d99b62' },
        honey: { n: 'Honey', c: '#dba052', o: '#b0752f', t: '#7d4a22', h: '#6a3c1c', l: '#f0c27e' },
        cacao: { n: 'Cocoa', c: '#7d4c34', o: '#5a3324', t: '#3a2018', h: '#2c1812', l: '#a16d4e' },
        ash: { n: 'Ash', c: '#9a918a', o: '#736a64', t: '#4c4541', h: '#3b3532', l: '#bdb5ad' }
      }
    },
    dog: {
      background: '#8fcbe6', food: 'bone', name: 'Caramel dog', short: 'Caramel', un: 'a', motto: 'Chases its tail and almost catches it.', quirk: 'tailChase', tail: 'curly', ears: 'floppy', face: 'snout', voice: [[420, 190, .12, 'sawtooth', 0], [460, 180, .15, 'sawtooth', .2]], head: 'none', shout: 'woof!', eyelid: 1,
      body: { ...BODY, z: .55, rh: .275, rm: .285, rc: .3, L: .33, sl: .25, su: -.075, sw: .015, rs: .145, rb: .28, paw: .1, hu: .22, hf: .1 },
      colors: {
        caramelo: { n: 'Caramel', c: '#dc9a4d', o: '#b27330', t: '#a5662a', h: '#2f1c14', l: '#fbe6c4' },
        chocolate: { n: 'Chocolate', c: '#8a5638', o: '#643a25', t: '#5a3221', h: '#24130d', l: '#d9b08d' },
        cream: { n: 'Cream', c: '#f0d9b0', o: '#cdb084', t: '#c39f6e', h: '#3a271c', l: '#fff6e6' },
        black: { n: 'Black', c: '#4a4544', o: '#302c2c', t: '#2c2828', h: '#151212', l: '#d8a468' }
      }
    },
    axolotl: {
      background: '#6fc0bb', food: 'shrimp', name: 'Axolotl', step: 'undulate', un: 'an', motto: 'Always smiling. Speaks fluent bubble.', quirk: 'blowBubbles', tail: 'fin', ears: 'gills', face: 'smile', patches: 'freckles', voice: [[180, 620, .14, 'sine', 0], [260, 820, .12, 'sine', .16]], head: 'none', shout: 'bloop!', eyelid: 1,
      body: { ...BODY, z: .37, rh: .235, rm: .265, rc: .265, L: .33, sl: .13, su: -.05, sw: .1, rs: .235, rb: .305, paw: .082, hu: .16, hf: .17, fs: .2 },
      colors: {
        pink: { n: 'Pink', c: '#f6a9b8', o: '#df7f95', t: '#ec8fa4', h: '#4a2030', l: '#ffd6dc', b: '#e34f78' },
        gold: { n: 'Golden', c: '#f3cc5e', o: '#d49f31', t: '#dfae42', h: '#4a3110', l: '#fdeaae', b: '#ee7e35' },
        mint: { n: 'Mint', c: '#8bd3b8', o: '#5cae91', t: '#69b99c', h: '#17372e', l: '#c9f0e1', b: '#1f8f7c' },
        night: { n: 'Night', c: '#5a5f86', o: '#3f4366', t: '#484c71', h: '#17182b', l: '#8d93bd', b: '#b06ad0' }
      }
    }
,
    cat: {
      background: '#f8b4a6', food: 'fish', name: 'Cat', un: 'a', motto: 'If it\'s soft, it gets kneaded.', quirk: 'knead', tail: 'longer', ears: 'tips', face: 'snout', head: 'none', shout: 'meow!', eyelid: 1, whiskers: 1, nose: .62, eyeR: 1.08, eyeS: .66,
      voice: [[620, 940, .16, 'triangle', 0], [940, 520, .26, 'triangle', .15]],
      body: { ...BODY, z: .5, rh: .262, rm: .268, rc: .262, L: .3, sl: .19, su: -.095, sw: .035, rs: .145, rb: .315, paw: .086, hu: .22, hf: .1, hx: .04 },
      colors: {
        calico: { n: 'Calico', c: '#fff4e2', o: '#d9c3a3', t: '#fff4e2', h: '#4a2a1e', l: '#ffffff', na: '#e77b86', i: '#f3a9ab', e: '#86b049', m1: '#e8913a', m2: '#4b3830' },
        orange: { n: 'Orange', c: '#ee9a3f', o: '#c4701f', t: '#fbe3c0', h: '#4a2414', l: '#fdebd0', na: '#e0696f', i: '#f6b7a4', e: '#6fae5a', r: '#c56c1c' },
        gray: { n: 'Gray', c: '#9ba3ad', o: '#727a86', t: '#eef0f2', h: '#2c3038', l: '#f1f3f5', na: '#d77b86', i: '#e6b0b4', e: '#e2b53a', r: '#6b7380' },
        siamese: { n: 'Siamese', c: '#f2e3c9', o: '#cdb591', t: '#5b4034', h: '#33211a', l: '#7a5a48', f: '#f2e3c9', na: '#3b2620', i: '#8a6555', e: '#5aa7d8' }
      }
    },
    rabbit: {
      background: '#a9d58e', food: 'carrot', name: 'Rabbit', step: 'hops', un: 'a', motto: 'Stands on two legs to keep watch.', quirk: 'lookout', tail: 'pompom', ears: 'long', face: 'snout', head: 'none', shout: 'sniff!', eyelid: 1, whiskers: 1, nose: .55, eyeR: 1.02, eyeS: .84,
      voice: [[1500, 1250, .06, 'sine', 0], [1600, 1300, .06, 'sine', .1], [1500, 1200, .08, 'sine', .2]],
      body: { ...BODY, z: .41, rh: .305, rm: .285, rc: .25, L: .24, sl: .16, su: -.075, sw: .04, rs: .155, rb: .295, paw: .09, hu: .235, hf: .08 },
      colors: {
        sand: { n: 'Sand', c: '#dcb88d', o: '#b18a5d', t: '#c79f70', h: '#4b2c1f', l: '#fff3e0', na: '#dd7f86', i: '#f2aeae' },
        snow: { n: 'Snow', c: '#fffaf2', o: '#d8cbbb', t: '#f3e8db', h: '#4b3029', l: '#ffffff', na: '#ea8793', i: '#f8bcc0' },
        smoke: { n: 'Smoke', c: '#8f96a3', o: '#697080', t: '#7c8492', h: '#2a2d36', l: '#e9ebef', na: '#d98790', i: '#dba6ab' },
        coffee: { n: 'Coffee', c: '#8a5c42', o: '#63402d', t: '#714a35', h: '#2b1710', l: '#e7cdb2', na: '#c96f70', i: '#d59a8a' }
      }
    },
    fox: {
      background: '#f7cd6b', food: 'grapes', name: 'Fox', un: 'a', motto: 'Crouches, wiggles its tail and pounces.', quirk: 'stalk', tail: 'bushy', ears: 'tips', face: 'snout', head: 'none', shout: 'yip!', eyelid: .9, nose: .85, cheeks: 1, tailTip: 1, eyeS: .7,
      voice: [[760, 1350, .07, 'sawtooth', 0], [820, 1450, .07, 'sawtooth', .13]],
      body: { ...BODY, z: .5, rh: .25, rm: .262, rc: .262, L: .31, sl: .33, su: -.1, sw: 0, rs: .09, rb: .3, paw: .084, hu: .22, hf: .1 },
      colors: {
        redTone: { n: 'Red', c: '#e8682c', o: '#b84414', t: '#3b211a', h: '#2a1512', l: '#fff3e2', i: '#3b211a' },
        arctic: { n: 'Arctic', c: '#f4f7f8', o: '#c3cfd6', t: '#dfe7eb', h: '#2b323a', l: '#ffffff', i: '#cdb8bd' },
        silver: { n: 'Silver', c: '#5c626e', o: '#40454f', t: '#23262d', h: '#121318', l: '#dfe3e8', i: '#23262d' }
      }
    },
    panda: {
      background: '#8fca9b', food: 'bamboo', name: 'Panda', media: 0, un: 'a', motto: 'Does somersaults for no reason at all.', quirk: 'somersault', tail: 'pompom', ears: 'rounded', face: 'snout', head: 'none', shout: 'nom!', eyelid: 1, nose: .8, mask: 'eyePatches', eyeS: .68,
      voice: [[260, 340, .14, 'triangle', 0], [330, 240, .2, 'triangle', .16]],
      body: { ...BODY, z: .48, rh: .345, rm: .355, rc: .325, L: .25, sl: .19, su: -.08, sw: .04, rs: .165, rb: .345, paw: .13, hu: .215, hf: .1 },
      colors: {
        classic: { n: 'Classic', c: '#fffaf0', o: '#d8ccbb', t: '#332c2c', h: '#231c1c', l: '#ffffff', p: '#3d3535', po: '#241e1e', or: '#3d3535' },
        chestnut: { n: 'Chestnut', c: '#fbeedb', o: '#d9bd98', t: '#7a4a2e', h: '#3a2016', l: '#fffaf0', p: '#8a5636', po: '#623a22', or: '#8a5636' },
        rosy: { n: 'Rosy', c: '#fff4f3', o: '#e6c6c8', t: '#d9718a', h: '#5c2738', l: '#ffffff', p: '#e4849b', po: '#bd5b75', or: '#e4849b' }
      }
    },
    raccoon: {
      background: '#b7aeea', food: 'cookie', name: 'Raccoon', un: 'a', motto: 'Washes its hands, even when they\'re clean.', quirk: 'washHands', tail: 'bushy', ears: 'tips', face: 'snout', head: 'none', shout: 'chrrr!', eyelid: .95, nose: .8, mask: 'stripe', rings: 1, eyeS: .66,
      voice: [[300, 420, .05, 'square', 0], [320, 440, .05, 'square', .07], [340, 460, .05, 'square', .14], [360, 480, .05, 'square', .21]],
      body: { ...BODY, z: .45, rh: .305, rm: .305, rc: .285, L: .27, sl: .27, su: -.095, sw: 0, rs: .11, rb: .315, paw: .088, hu: .215, hf: .1 },
      colors: {
        gray: { n: 'Gray', c: '#9a9a9c', o: '#6f7075', t: '#33333a', h: '#1f1f25', l: '#f3efe6', i: '#e7ddd2', p: '#6a6b70', po: '#4a4b50' },
        cinnamon: { n: 'Cinnamon', c: '#c08a5b', o: '#93613a', t: '#4b2c1e', h: '#2a1710', l: '#fdeed9', i: '#f0d3b6', p: '#7d5034', po: '#583522' },
        blue: { n: 'Bluish', c: '#8d9fc0', o: '#64769a', t: '#2f3a58', h: '#1b2238', l: '#eef2fb', i: '#d3dcf0', p: '#56678d', po: '#3d4b6c' }
      }
    },
    sheep: {
      background: '#9ad3ea', food: 'clover', name: 'Sheep', un: 'a', motto: 'Bounces with joy, and so do its curls.', quirk: 'bounceUp', tail: 'pompom', ears: 'droopy', face: 'snout', fur: 'wool', head: 'none', shout: 'baaa!', eyelid: .95, nose: .5, eyeS: .72, eyeR: .95,
      voice: [[430, 400, .09, 'sawtooth', 0], [440, 395, .09, 'sawtooth', .1], [435, 380, .16, 'sawtooth', .2]],
      body: { ...BODY, z: .54, rh: .29, rm: .31, rc: .28, L: .23, sl: .2, su: -.1, sw: .03, rs: .15, rb: .255, paw: .085, hu: .2, hf: .17 },
      colors: {
        cream: { n: 'Cream', c: '#fff5e3', o: '#dcc7a6', t: '#4a362e', h: '#2a1b15', l: '#6a5044', f: '#5a4238', fo: '#3f2c24', p: '#5a4238', po: '#3f2c24', or: '#5a4238', na: '#2a1b15' },
        cloud: { n: 'Cloud', c: '#f3f6fb', o: '#c4cedd', t: '#e7c4b0', h: '#5a3a30', l: '#fbe6da', f: '#f3d3c2', fo: '#d3a893', p: '#e7c4b0', po: '#c79b85', or: '#f3d3c2', na: '#d98c86' },
        cotton: { n: 'Cotton candy', c: '#ffc7dc', o: '#e693b4', t: '#8a5a86', h: '#4a2a48', l: '#fff0f6', f: '#fff0f6', fo: '#e6c3d4', p: '#d98fb4', po: '#b76c92', or: '#fff0f6', na: '#d9668f' },
        night: { n: 'Black sheep', c: '#4d4650', o: '#332d37', t: '#2a242e', h: '#17121a', l: '#d9c7b4', f: '#d9c7b4', fo: '#b19c86', p: '#3a333e', po: '#251f28', or: '#d9c7b4', na: '#6b4a42' }
      }
    },
    dragon: {
      background: '#f6a88a', food: 'chili', name: 'Dragon', un: 'a', motto: 'Practicing its fire. Just sparks, for now.', quirk: 'littleFlame', tail: 'dragon', ears: 'horns', face: 'smile', head: 'none', shout: 'grrr!', eyelid: 1, wings: 1, spikes: 1, nostrils: 1, eyeS: .74, eyeR: 1.12,
      voice: [[130, 95, .3, 'sawtooth', 0], [190, 110, .22, 'sawtooth', .1]],
      body: { ...BODY, z: .47, rh: .3, rm: .31, rc: .28, L: .27, sl: .2, su: -.09, sw: .075, rs: .19, rb: .325, paw: .108, hu: .235, hf: .1 },
      colors: {
        mint: { n: 'Mint', c: '#5fbf9a', o: '#3a9070', t: '#4aa784', h: '#143c30', l: '#fbeebd', b: '#f3a63b', bo: '#c5761a', e: '#f0c13c' },
        ember: { n: 'Ember', c: '#e2574c', o: '#ad3230', t: '#c5433c', h: '#3c1012', l: '#ffdf9e', b: '#ffc23d', bo: '#d38a16', e: '#ffd35c' },
        sky: { n: 'Sky', c: '#6ea8ea', o: '#437ab8', t: '#5791d3', h: '#142c4c', l: '#fdf3d3', b: '#ff8f9e', bo: '#d45d71', e: '#ffcf4d' },
        grape: { n: 'Grape', c: '#9a78d6', o: '#6d4ca9', t: '#8260bf', h: '#2a1649', l: '#ffe7c7', b: '#7fdcc0', bo: '#46a88b', e: '#ffd35c' }
      }
    },
    penguin: {
      background: '#9cc9f0', name: 'Penguin', un: 'a', motto: 'Walks as best it can, brakes on its belly.', quirk: 'flap', tail: 'duckling', ears: 'tailless', face: 'beak', beak: 'short', two: 1, quick: 'belly', head: 'none', shout: 'honk!', eyelid: 1, frac: 1, food: 'fish', eyeS: .7, eyeR: .92,
      voice: [[520, 380, .1, 'square', 0], [560, 360, .16, 'square', .13]],
      body: { ...BODY, foot: 1.2, z: .52, L: .15, rh: .31, rm: .325, rc: .285, ff: -.05, fs: .15, hx: .06, hz: 0, hf: .03, hu: .2, rb: .3, sl: .1, su: -.06, sw: 0, rs: .2, paw: .085, wing: .088 },
      colors: {
        classic: { n: 'Classic', c: '#3a4458', o: '#262d3d', t: '#3a4458', h: '#2a1a10', l: '#fffaf0', b: '#f6a02c', bo: '#c9741a', p: '#f6a02c', po: '#c9741a' },
        blue: { n: 'Blue', c: '#4f8fd6', o: '#356ba8', t: '#4f8fd6', h: '#13263f', l: '#fdfbf3', b: '#ffc23d', bo: '#d38a16', p: '#ffc23d', po: '#d38a16' },
        emperor: { n: 'Emperor', c: '#2f3038', o: '#1e1f26', t: '#2f3038', h: '#17110d', l: '#fff6dc', b: '#ef7d3a', bo: '#b95419', p: '#4b4a52', po: '#33323a', m: '#ffcf4d' },
        mint: { n: 'Mint', c: '#3f9d8a', o: '#2a7263', t: '#3f9d8a', h: '#0f2c26', l: '#fffaf0', b: '#ff9d5c', bo: '#cf6a2c', p: '#ff9d5c', po: '#cf6a2c' }
      }
    },
    duck: {
      background: '#a8dbe0', name: 'Duck', un: 'a', motto: 'Thinks it\'s a swan. Nobody has told it.', quirk: 'puddle', tail: 'duckling', ears: 'tailless', face: 'beak', beak: 'width', two: 1, tuft: 1, head: 'none', shout: 'quack!', eyelid: 1, food: 'bread', eyeS: .8, eyeR: .95,
      voice: [[380, 300, .09, 'sawtooth', 0], [400, 290, .11, 'sawtooth', .13]],
      body: { ...BODY, foot: .42, z: .5, L: .17, rh: .28, rm: .3, rc: .265, ff: -.02, fs: .13, hx: .02, hz: .17, hf: .08, hu: .22, rb: .285, sl: .1, su: -.04, sw: 0, rs: .19, paw: .078, wing: .1 },
      colors: {
        yellow: { n: 'Yellow', c: '#ffd84d', o: '#dba421', t: '#ffd84d', h: '#3b2410', l: '#fff0ad', b: '#ff9233', bo: '#cc6212', p: '#ff9233', po: '#cc6212' },
        white: { n: 'White', c: '#fffaf0', o: '#d6c9b6', t: '#fffaf0', h: '#3b2a20', l: '#ffffff', b: '#ffa63d', bo: '#cf7414', p: '#ffa63d', po: '#cf7414' },
        real: { n: 'Mallard', c: '#b9a48c', o: '#8d7960', t: '#b9a48c', h: '#23170f', l: '#e8dccb', f: '#2f8a63', fo: '#1f6347', b: '#f2c23e', bo: '#c08d17', p: '#f08a35', po: '#c05d13' }
      }
    },
    koala: {
      background: '#c3d79a', name: 'Koala', un: 'a', motto: 'Eats, hugs and goes back to sleep.', quirk: 'eat', tail: 0, ears: 'fluffy', face: 'snout', bigNose: 1, head: 'none', shout: 'mmm!', eyelid: .93, food: 'eucalyptus', eyeS: .74, eyeR: .92,
      voice: [[170, 120, .22, 'sawtooth', 0], [190, 110, .26, 'sawtooth', .24]],
      body: { ...BODY, z: .45, rh: .325, rm: .325, rc: .285, L: .23, sl: .16, su: -.09, sw: 0, rs: .165, rb: .35, paw: .108, hu: .2, hf: .08 },
      colors: {
        gray: { n: 'Gray', c: '#a3a9b3', o: '#777e8a', t: '#8b929e', h: '#2b2c35', l: '#f4f2ec', i: '#f0c9c6' },
        cinnamon: { n: 'Cinnamon', c: '#c79a72', o: '#99704c', t: '#aa8059', h: '#331d13', l: '#fff0dc', i: '#f3c1ae' },
        lilac: { n: 'Lilac', c: '#b9a7dc', o: '#8b77b4', t: '#a08cc8', h: '#2c2144', l: '#fbf3ff', i: '#f6bfd8' }
      }
    },
    hedgehog: {
      background: '#f2c79a', name: 'Hedgehog', un: 'a', motto: 'Startle it and it turns into a ball.', quirk: 'curlUp', tail: 0, ears: 'rounded', ear: .62, face: 'snout', spines: 1, head: 'none', shout: 'phew!', eyelid: 1, nose: .72, food: 'apple', eyeS: .66, eyeR: 1,
      voice: [[1200, 1900, .06, 'sine', 0], [1350, 2050, .06, 'sine', .1]],
      body: { ...BODY, z: .38, rh: .285, rm: .3, rc: .26, L: .22, sl: .24, su: -.09, sw: 0, rs: .1, rb: .285, paw: .078, hu: .15, hf: .12, fs: .16 },
      colors: {
        chestnut: { n: 'Chestnut', c: '#f3d6ae', o: '#c9a273', t: '#e3bd8c', h: '#2e1a10', l: '#fff3de', b: '#8a5a3a', bo: '#5d3822', bl: '#d9b48c', or: '#e3bd8c' },
        night: { n: 'Night', c: '#e9dccb', o: '#b9a48c', t: '#cdb9a0', h: '#1c1418', l: '#fffaf0', b: '#4c4658', bo: '#2f2a3a', bl: '#a89fb8', or: '#cdb9a0' },
        berry: { n: 'Berry', c: '#ffe2d6', o: '#e0a996', t: '#f5c4b3', h: '#4a1c22', l: '#fff8f3', b: '#e0566a', bo: '#a83248', bl: '#ffb9c0', or: '#f5c4b3' }
      }
    },
    turtle: {
      background: '#b6dc8f', name: 'Turtle', un: 'a', motto: 'In a hurry? Out comes the skateboard.', quirk: 'hideAway', tail: 'tailChase', ears: 'tailless', face: 'smile', shell: 1, quick: 'skateboard', head: 'none', shout: 'hello!', eyelid: 1, nostrils: 1, food: 'lettuce', eyeS: .78, eyeR: 1.05,
      voice: [[240, 330, .16, 'sine', 0], [300, 230, .2, 'sine', .18]],
      body: { ...BODY, z: .4, rh: .27, rm: .285, rc: .25, L: .22, sl: .12, su: -.06, sw: .05, rs: .19, rb: .275, paw: .095, hx: .09, hz: .08, hu: .17, hf: .15, fs: .2 },
      colors: {
        green: { n: 'Green', c: '#8fc65a', o: '#639a38', t: '#7ab548', h: '#1f3a12', l: '#eaf3b8', b: '#b9713a', bo: '#7c4620', bl: '#dc9a5a' },
        sea: { n: 'Sea', c: '#7cc7bb', o: '#4c9a8e', t: '#66b5a8', h: '#10332e', l: '#e4f7e6', b: '#3f7fb0', bo: '#275678', bl: '#78b4dc' },
        coral: { n: 'Coral', c: '#ffcf8a', o: '#d99b4c', t: '#f2b768', h: '#43240c', l: '#fff2d6', b: '#e2605a', bo: '#a53a3a', bl: '#ff968a' }
      }
    },
    alpaca: {
      background: '#f5b98f', name: 'Alpaca', un: 'an', motto: 'Chews, stares at you, spits.', quirk: 'spit', tail: 'pompom', ears: 'long', earK: .56, tuft: 'wool', face: 'snout', fur: 'wool', neck: 1, head: 'none', shout: 'hmmm!', eyelid: .92, nose: .5, food: 'grass', eyeS: .84, eyeR: 1.16,
      voice: [[310, 420, .24, 'triangle', 0], [420, 300, .2, 'triangle', .22]],
      body: { ...BODY, z: .56, rh: .245, rm: .26, rc: .245, L: .23, sl: .17, su: -.07, sw: .02, rs: .125, rb: .215, paw: .076, hx: .03, hz: .2, hu: .5, hf: .1, fs: .145 },
      colors: {
        cream: { n: 'Cream', c: '#fff1da', o: '#d9bd95', t: '#e8cda6', h: '#3d241a', l: '#fffaf0', f: '#fbe3c2', fo: '#d0ad82', p: '#e8cda6', po: '#c19c6e', na: '#7a4a3a', i: '#f3b7a8' },
        cinnamon: { n: 'Cinnamon', c: '#d08e57', o: '#a0622f', t: '#b57440', h: '#331a10', l: '#f7dcbc', f: '#dfa773', fo: '#a96f40', p: '#b57440', po: '#8b5429', na: '#4a2618', i: '#f0b08c' },
        gray: { n: 'Gray', c: '#b8b4bd', o: '#8b8693', t: '#9d98a6', h: '#25222c', l: '#f4f1f6', f: '#d9d5de', fo: '#a5a0ae', p: '#9d98a6', po: '#767180', na: '#4b4654', i: '#e6b9c0' },
        pink: { n: 'Pink', c: '#ffc4d2', o: '#e2909f', t: '#f3a9ba', h: '#4c2230', l: '#fff4f6', f: '#ffe6ea', fo: '#e8b4bf', p: '#f3a9ba', po: '#cc7a8d', na: '#b04f68', i: '#f79ab0' }
      }
    },
    tiger: {
      background: '#f9d27a', name: 'Tiger', un: 'a', motto: 'Roars out loud, then gets all shy.', quirk: 'roarOut', tail: 'longer', ears: 'rounded', ear: .86, face: 'snout', cheeks: 1, striped: 1, head: 'none', shout: 'grroar!', eyelid: 1, whiskers: 1, nose: .84, food: 'meat', eyeR: 1.04, eyeS: .66,
      voice: [[150, 210, .16, 'sawtooth', 0], [210, 85, .5, 'sawtooth', .15]],
      body: { ...BODY, z: .5, rh: .29, rm: .298, rc: .3, L: .31, sl: .2, su: -.09, sw: .045, rs: .16, rb: .335, paw: .112, hu: .22, hf: .1 },
      colors: {
        orange: { n: 'Orange', c: '#f39a3c', o: '#c96f19', t: '#fff0d8', h: '#3a1d10', l: '#fff6e6', na: '#e07a78', i: '#fff0d8', or: '#f39a3c', r: '#3f2418' },
        white: { n: 'White', c: '#fdf8ee', o: '#cfc3b2', t: '#ffffff', h: '#2c2a33', l: '#ffffff', na: '#ea9a9c', i: '#f3cfcd', or: '#fdf8ee', r: '#55525f', e: '#7cc0ea' },
        golden: { n: 'Golden', c: '#f3cf86', o: '#cc9f4c', t: '#fff6de', h: '#45270f', l: '#fffaf0', na: '#d9847a', i: '#fff6de', or: '#f3cf86', r: '#b9722c' }
      }
    },
    unicorn: {
      background: '#d9c2f5', name: 'Unicorn', un: 'a', motto: 'Rears up and leaves a rainbow behind.', quirk: 'rainbow', tail: 'mane', ears: 'tips', ear: .66, face: 'snout', mane: 1, horn: 1, hoof: 1, head: 'none', shout: 'neigh!', eyelid: 1, nose: .0, nostrils: 1, food: 'cupcake', eyeR: 1.12, eyeS: .76,
      voice: [[900, 1400, .1, 'triangle', 0], [1400, 760, .3, 'triangle', .1]],
      body: { ...BODY, z: .57, rh: .258, rm: .262, rc: .258, L: .28, sl: .19, su: -.1, sw: .03, rs: .15, rb: .28, paw: .086, hx: .05, hz: .18, hf: .1, hu: .25 },
      colors: {
        cloud: { n: 'Cloud', c: '#fffaf6', o: '#d8c9d6', t: '#e9b8dc', h: '#4b2f52', l: '#ffeaf3', i: '#f7bcd2', b: '#f48fb9', bo: '#c45f8d', b2: '#9b8cf0', b3: '#6d5cc4' },
        sky: { n: 'Sky', c: '#d3e8ff', o: '#97b6da', t: '#7fa6da', h: '#1d2f52', l: '#f3f9ff', i: '#f2bcd4', b: '#6fb4f2', bo: '#3f82c2', b2: '#ffd75e', b3: '#cf9a1e' },
        night: { n: 'Night', c: '#6a5c9e', o: '#473b75', t: '#54488a', h: '#1a1333', l: '#a99bd6', i: '#c79be0', b: '#5fd3d6', bo: '#2f989c', b2: '#ff8fc0', b3: '#c3558a' }
      }
    }
  };

  /* ───────────── Pets added in version 8 ─────────────
   * eyes: bulging, on top of the head · arms/legs: stands on two legs, with hands and long feet · touches: what it reaches
   * the mouse with, if not its hand · own: what it does instead of the shared reaction · hurry: how fast it runs. */
  Object.assign(PETS, {
    frog: {
      background: '#f7d58c', food: 'grapes', name: 'Frog', un: 'a', motto: 'Catches your clicks with its tongue.', quirk: 'hunt', step: 'hops', tail: 0, ears: 'tailless', face: 'smile', head: 'none', shout: 'ribbit!', eyelid: .95, nostrils: 1, touches: 'tongue', palm: 1, gestures: ['tiltHead', 'hunt', 'yawn', 'eat', 'stretch', 'jump'], crouch: .8, smiles: .55,
      eyes: { f: .3, s: .6, u: .74, r: .44 }, eyeS: .5, eyeE: .1, eyeR: 1.78, hatZ: -.01, chin: .085,
      voice: [[210, 160, .09, 'square', 0], [230, 150, .16, 'square', .12]],
      body: { ...BODY, L: .15, z: .315, rh: .29, rm: .305, rc: .275, fs: .2, ff: .17, hx: .05, hz: .03, hf: .1, hu: .13, rb: .315, sl: .075, su: -.075, sw: .12, rs: .235, paw: .072 },
      colors: {
        green: { n: 'Green', c: '#77c043', o: '#4b8c26', t: '#f39a3c', h: '#24400f', l: '#f6f3c0', e: '#f3c63a' },
        blue: { n: 'Blue', c: '#3f9fe0', o: '#2470ab', t: '#ffd04d', h: '#0f2c46', l: '#e2f4ff', e: '#ffd04d' },
        strawberry: { n: 'Strawberry', c: '#ea5a52', o: '#b23436', t: '#3f5fb0', h: '#42100f', l: '#ffd9c4', e: '#ffd768' }
      }
    },
    hamster: {
      background: '#bfe0c5', food: 'cookie', name: 'Hamster', un: 'a', motto: 'While you wait, it runs on its wheel.', quirk: 'hamsterWheel', tail: 'tailChase', ears: 'rounded', ear: .72, face: 'snout', head: 'none', shout: 'squeak!', eyelid: 1, whiskers: 1, nose: .5, cheeks: 1, cheekPuffs: 1, topline: 1, chin: .045, own: { loading: 'hamsterWheel', wait: 'hamsterWheel', receive: 'cheekStuff' }, eyeS: .72, eyeR: 1.06,
      voice: [[1500, 2100, .05, 'sine', 0], [1700, 2400, .05, 'sine', .08], [1500, 2000, .06, 'sine', .17]],
      body: { ...BODY, L: .15, z: .35, rh: .31, rm: .325, rc: .3, fs: .16, hx: .05, hz: .05, hf: .1, hu: .15, rb: .315, sl: .2, su: -.085, sw: .035, rs: .13, paw: .068 },
      colors: {
        golden: { n: 'Golden', c: '#e9a552', o: '#bb7728', t: '#f7b9a8', h: '#3c2110', l: '#fff7ea', na: '#e88b8b', i: '#f6b9b0', or: '#d8924a', lo: '#c27c2f' },
        gray: { n: 'Pearl gray', c: '#b3b1b8', o: '#85828d', t: '#f3bcb8', h: '#2b2830', l: '#ffffff', na: '#e2908f', i: '#f1bdb9', or: '#9f9ca6', lo: '#6c6975' },
        cream: { n: 'Cream', c: '#fbe3bd', o: '#d6b683', t: '#f6b7a9', h: '#432a17', l: '#fffdf8', na: '#e88b8b', i: '#f6b9b0', or: '#eccf9e', lo: '#dfb879' }
      }
    },
    kangaroo: {
      background: '#f4b183', food: 'carrot', name: 'Kangaroo', un: 'a', motto: 'Whatever you copy goes straight in the pouch.', quirk: 'pouch', step: 'hops', leap: 1, two: 1, arms: .37, legs: 1, tail: 'chunky', ears: 'long', earK: .66, face: 'snout', pouch: 1, gestures: ['tiltHead', 'sniff', 'eat', 'yawn', 'housefly', 'sneeze'], head: 'none', shout: 'boing!', eyelid: 1, nose: .72, own: { copy: 'pouchStuff', cut: 'pouchStuff' }, eyeS: .78, eyeR: 1.08,
      voice: [[260, 520, .09, 'triangle', 0], [300, 640, .12, 'triangle', .13]],
      body: { ...BODY, foot: 1.08, z: .56, L: .2, rh: .29, rm: .275, rc: .215, ff: -.05, fs: .17, hx: .05, hz: -.05, hf: .06, hu: .2, rb: .235, sl: .2, su: -.055, sw: .015, rs: .125, paw: .085, wing: .06, thigh: .19, plant: .3 },
      colors: {
        cinnamon: { n: 'Cinnamon', c: '#c98a55', o: '#96602f', t: '#6b4127', h: '#2c180e', l: '#f8e3c5', i: '#f0b9a0', cr: '#dea672' },
        gray: { n: 'Gray', c: '#a3a2a6', o: '#74737a', t: '#4c4b52', h: '#222127', l: '#f1eee8', i: '#e3b3ac', cr: '#bdbcc0' },
        reddish: { n: 'Reddish', c: '#d8683f', o: '#a34322', t: '#6e2c18', h: '#30120a', l: '#ffe2c8', i: '#f3b39b', cr: '#ec8a60' }
      }
    },
    otter: {
      background: '#8ed0d8', food: 'fish', name: 'Otter', un: 'an', motto: 'Slides on its belly, naps afloat.', quirk: 'float', tail: 'paddle', ears: 'rounded', ear: .5, face: 'snout', head: 'none', shout: 'eeek!', eyelid: 1, whiskers: 1, nose: 1.05, cheeks: 1, quick: 'belly', tummy: 1, own: { sleep: 'floatNap' }, smiles: .3, eyeS: .7, eyeR: .98,
      voice: [[1100, 1600, .07, 'triangle', 0], [1300, 1750, .07, 'triangle', .1], [1200, 1500, .09, 'triangle', .2]],
      body: { ...BODY, L: .33, z: .37, rh: .245, rm: .25, rc: .245, fs: .17, hx: .06, hz: .1, hf: .11, hu: .16, rb: .285, sl: .17, su: -.07, sw: .06, rs: .155, paw: .082 },
      colors: {
        coffee: { n: 'Coffee', c: '#8d6246', o: '#64412b', t: '#5b3a27', h: '#24140c', l: '#f3dfc4', or: '#7a523a', i: '#c79a7e' },
        honey: { n: 'Honey', c: '#c7935a', o: '#976736', t: '#7f552e', h: '#33200f', l: '#fff0d6', or: '#b17e48', i: '#eebf95' },
        silver: { n: 'Silvery', c: '#8e95a1', o: '#656c79', t: '#4f5561', h: '#20232b', l: '#f3f5f7', or: '#7b828f', i: '#b9bfca' }
      }
    },
    sloth: {
      background: '#b8dba2', food: 'eucalyptus', name: 'Sloth', un: 'a', motto: 'Hangs from buttons and dozes off on the way.', quirk: 'hang', tail: 0, ears: 'tailless', face: 'snout', fur: 'forelocks', head: 'none', shout: 'aaah!', eyelid: .66, nose: .95, mask: 'sloth', nails: 3, hurry: .52, hangs: 1, smiles: .8, eyeS: .66, eyeR: .92,
      voice: [[330, 220, .5, 'triangle', 0]],
      body: { ...BODY, L: .23, z: .43, rh: .29, rm: .315, rc: .285, fs: .19, hx: .08, hz: .04, hf: .15, hu: .17, rb: .29, sl: .16, su: -.06, sw: .05, rs: .165, paw: .098 },
      colors: {
        coffee: { n: 'Coffee', c: '#a88763', o: '#7b5f40', t: '#5e4431', h: '#2a1a10', l: '#f7e6c9' },
        moss: { n: 'Moss', c: '#a3a873', o: '#747a4a', t: '#565438', h: '#262413', l: '#f6efd0' },
        gray: { n: 'Gray', c: '#a19c98', o: '#746f6b', t: '#524b48', h: '#231f1d', l: '#f4ece2' }
      }
    },
    toucan: {
      background: '#a4dcb8', food: 'grapes', name: 'Toucan', un: 'a', motto: 'Too far to walk? It flies.', quirk: 'fruit', step: 'hops', leap: .42, two: 1, tail: 'feathers', ears: 'tailless', face: 'beak', beak: 'toucan', quick: 'flies', touches: 'beak', bib: 'tall', head: 'none', shout: 'krrok!', eyelid: 1, own: { receive: 'bring' }, eyeS: .84, eyeR: .92,
      voice: [[620, 480, .08, 'sawtooth', 0], [640, 470, .08, 'sawtooth', .11], [600, 420, .12, 'sawtooth', .22]],
      body: { ...BODY, foot: .92, z: .5, L: .16, rh: .245, rm: .275, rc: .25, ff: -.03, fs: .11, hx: .03, hz: .08, hf: .07, hu: .19, rb: .265, sl: .1, su: -.02, sw: 0, rs: .17, paw: .076, wing: .088 },
      colors: {
        classic: { n: 'Classic', c: '#33333d', o: '#1f1f27', t: '#33333d', h: '#17110d', l: '#fff8ea', b: '#ff9a26', bo: '#cc6a10', b2: '#2b2320', b3: '#ffd452', m: '#58b6e8', p: '#5d86a8', po: '#3c5f7c' },
        iris: { n: 'Rainbow beak', c: '#2f3d3a', o: '#1b2523', t: '#2f3d3a', h: '#0f1615', l: '#ffe45c', b: '#7ecb4f', bo: '#4c9430', b2: '#e2483d', b3: '#ff9d3c', m: '#8fd86a', p: '#6a9bc4', po: '#44719a' },
        redTone: { n: 'Red chest', c: '#3b3350', o: '#241e35', t: '#3b3350', h: '#130e1e', l: '#f2604d', b: '#ffd04d', bo: '#cf9a18', b2: '#33283f', b3: '#ff8a4a', m: '#ffb04d', p: '#8c7bb0', po: '#615288' }
      }
    },
    anteater: {
      background: '#eccf9a', food: 'antFx', name: 'Anteater', short: 'Anteater', un: 'an', motto: 'Slurps up whatever you delete.', quirk: 'ants', tail: 'duster', ears: 'rounded', ear: .5, face: 'snout', trunk: 1, head: 'none', shout: 'fsssp!', eyelid: .88, nose: 1.25, nails: 2, stripe: 1, own: { toss: 'vacuum', emptyTrash: 'vacuum', erase: 'slurp' }, eyeS: .78, eyeR: 1.5,
      voice: [[240, 520, .18, 'sine', 0], [520, 260, .14, 'sine', .18]],
      body: { ...BODY, L: .3, z: .49, rh: .265, rm: .275, rc: .27, fs: .17, hx: .1, hz: .06, hf: .12, hu: .1, rb: .185, sl: .47, su: -.17, sw: .0, rs: .07, paw: .102 },
      colors: {
        gray: { n: 'Gray', c: '#8f8a86', o: '#64605d', t: '#4a4643', h: '#1f1b19', l: '#e9e1d4', b: '#322d2b', bl: '#fdf6ea', p: '#d9d1c4', po: '#a8a093', or: '#8f8a86', i: '#5b5653' },
        cinnamon: { n: 'Cinnamon', c: '#d9ac6c', o: '#a97c3f', t: '#7a5330', h: '#2f1d0f', l: '#fdeccd', b: '#5a3520', bl: '#fff3dc', p: '#f3d6a2', po: '#bf9a63', or: '#d9ac6c', i: '#9a7040' },
        night: { n: 'Night', c: '#5f6384', o: '#40435f', t: '#33364f', h: '#15172a', l: '#c8cbe2', b: '#23253a', bl: '#eceefb', p: '#a9adcb', po: '#7a7ea0', or: '#5f6384', i: '#3c3f5a' }
      }
    },
    marmoset: {
      background: '#f3c6cf', food: 'grapes', name: 'Marmoset', short: 'Marmoset', un: 'a', motto: 'Steals your ball and won\'t give it back.', quirk: 'swing', tail: 'prehensile', ears: 'tufts', face: 'snout', head: 'none', shout: 'eee-ee!', eyelid: 1, nose: .62, mask: 'marmoset', thief: 1, smiles: .4, eyeS: .62, eyeR: 1.12,
      voice: [[1700, 2300, .07, 'triangle', 0], [1900, 2600, .06, 'triangle', .1], [2100, 1500, .1, 'triangle', .19]],
      body: { ...BODY, L: .21, z: .45, rh: .235, rm: .24, rc: .23, fs: .15, hx: .05, hz: .11, hf: .1, hu: .18, rb: .275, sl: .19, su: -.08, sw: .02, rs: .125, paw: .07 },
      colors: {
        gray: { n: 'White tufts', c: '#9b8f87', o: '#6d635c', t: '#54483f', h: '#241a14', l: '#f8efe3', ca: '#7b6252', q: '#fffaf0', qo: '#cdc2b3', r2: '#5f544c' },
        lion: { n: 'Golden lion', c: '#f0a23a', o: '#bd7318', t: '#c46f1c', h: '#351a08', l: '#ffe7bd', ca: '#c9843f', q: '#ffb44d', qo: '#cf7f1c', r2: '#c97a1f' },
        black: { n: 'Black tufts', c: '#6d6470', o: '#494150', t: '#3a3340', h: '#17121b', l: '#e9dfe8', ca: '#a58a93', q: '#38313d', qo: '#1d1822', r2: '#3f3845' }
      }
    },
    armadillo: {
      background: '#d8cdb8', food: 'apple', name: 'Armadillo', un: 'an', motto: 'When it\'s in a rush, it rolls.', quirk: 'bowling', tail: 'armor', ears: 'long', earK: .58, face: 'snout', plates: 1, quick: 'orb', head: 'none', shout: 'knock-knock!', eyelid: 1, nose: .7, nails: 2, eyeS: .72, eyeR: 1.02,
      voice: [[180, 260, .07, 'square', 0], [200, 280, .07, 'square', .11]],
      body: { ...BODY, L: .22, z: .38, rh: .27, rm: .285, rc: .255, fs: .16, hx: .1, hz: .05, hf: .13, hu: .14, rb: .25, sl: .25, su: -.095, sw: .0, rs: .092, paw: .078 },
      colors: {
        sand: { n: 'Sand', c: '#efc9a4', o: '#c1936a', t: '#dba77e', h: '#3a2214', l: '#ffeedd', b: '#b98f6d', bo: '#7e5a3f', bl: '#d8b18e', i: '#f3b3a4', na: '#d9807a' },
        rosy: { n: 'Rosy', c: '#fbd3cc', o: '#d79d98', t: '#efb3ac', h: '#48222a', l: '#fff3ef', b: '#e58d95', bo: '#ad5a68', bl: '#f7b3b6', i: '#f7a9a6', na: '#d4697a' },
        slate: { n: 'Slate', c: '#c9cdd6', o: '#969ca9', t: '#aab0bd', h: '#20242d', l: '#f3f5f8', b: '#66728a', bo: '#414b60', bl: '#8f9bb2', i: '#e2b5b8', na: '#b97a86' }
      }
    },
    jaguar: {
      background: '#8fce9d', food: 'meat', name: 'Jaguar', un: 'a', motto: 'Crouches, waits and pounces on the mouse.', quirk: 'ambush', tail: 'longer', ears: 'rounded', ear: .78, face: 'snout', cheeks: 1, rosettes: 1, stalks: 1, head: 'none', shout: 'grrowl!', eyelid: .94, whiskers: 1, nose: .92, eyeS: .66, eyeR: 1,
      voice: [[120, 170, .12, 'sawtooth', 0], [130, 90, .16, 'sawtooth', .16], [140, 80, .2, 'sawtooth', .34]],
      body: { ...BODY, L: .32, z: .47, rh: .285, rm: .3, rc: .31, fs: .19, hx: .07, hz: .09, hf: .13, hu: .2, rb: .325, sl: .215, su: -.095, sw: .055, rs: .165, paw: .118 },
      colors: {
        golden: { n: 'Golden', c: '#f0b54e', o: '#c0852a', t: '#ffeec9', h: '#33200f', l: '#fff6e2', na: '#d9776f', i: '#fff0d2', or: '#d9983a', rs: '#3b2416', r2: '#d3913a', e: '#b9cf5c' },
        panther: { n: 'Panther', c: '#4a4552', o: '#302c38', t: '#3b3743', h: '#121015', l: '#8d8597', na: '#6b5a68', i: '#8c7c8c', or: '#3c3844', rs: '#2a2631', r2: '#3b3642', e: '#e8c33d' },
        snow: { n: 'Snow', c: '#f1ece6', o: '#bfb6ad', t: '#ffffff', h: '#2d2a30', l: '#ffffff', na: '#e08d90', i: '#f5d2cf', or: '#d9d1c8', rs: '#4e4a55', r2: '#cfc6bd', e: '#7cc0ea' }
      }
    },
    chameleon: {
      background: '#f2b8a0', food: 'antFx', name: 'Chameleon', un: 'a', motto: 'Takes on the colors of whatever is under it.', quirk: 'camouflage', step: 'sways', tail: 'spiral', ears: 'tailless', face: 'smile', head: 'none', shout: '…', eyelid: .9, nostrils: 1, touches: 'tongue', cap: 1, crest: 1, petting: 1, pincer: 1, gestures: ['tiltHead', 'hunt', 'yawn', 'eat', 'stretch'], hurry: .78, eyes: { f: .34, s: .74, u: .34, r: .52, loco: 1 }, eyeS: .5, eyeE: .36, eyeR: 1.3, smiles: .3, hatZ: .03, chin: .07,
      voice: [[700, 520, .12, 'sine', 0], [520, 760, .16, 'sine', .14]],
      body: { ...BODY, L: .27, z: .48, rh: .205, rm: .285, rc: .235, fs: .15, hx: .07, hz: .07, hf: .12, hu: .13, rb: .28, sl: .19, su: -.08, sw: .055, rs: .175, paw: .068 },
      colors: {
        jungle: { n: 'Jungle', c: '#6cc25a', o: '#3f8b39', t: '#4ea244', h: '#173512', l: '#e2f3a8', b: '#f0c541', bo: '#b98f1c', r: '#bfe25c' },
        panther: { n: 'Turquoise', c: '#36b5b0', o: '#1d7f7f', t: '#2a9a97', h: '#08302f', l: '#d3f5e4', b: '#f0644f', bo: '#b43f31', r: '#ffb14d' },
        sunset: { n: 'Sunset', c: '#f3894a', o: '#bd5a22', t: '#dc7034', h: '#3f1808', l: '#ffe6b0', b: '#8d5ac7', bo: '#623a93', r: '#ffd05c' }
      }
    },
    octopus: {
      background: '#b9c6f2', food: 'shrimp', name: 'Octopus', un: 'an', motto: 'Eight arms, all of them busy.', quirk: 'multitask', tail: 0, ears: 'tailless', face: 'smile', eight: 1, gestures: ['tiltHead', 'housefly', 'eat', 'yawn', 'spin', 'multitask'], head: 'none', shout: 'blub!', eyelid: 1, smiles: .5, own: { getScared: 'ink', typeOn: 'typeKeys8' }, eyeS: .6, eyeR: 1.28,
      voice: [[300, 520, .1, 'sine', 0], [360, 640, .1, 'sine', .11], [420, 760, .12, 'sine', .22]],
      body: { ...BODY, L: .06, z: .31, rh: .235, rm: .25, rc: .235, fs: .2, ff: .3, hx: .02, hz: .05, hf: .03, hu: .23, rb: .325, sl: .11, su: -.1, sw: .0, rs: .21, paw: .082, radio: .47 },
      colors: {
        coral: { n: 'Coral', c: '#f4776a', o: '#c04a46', t: '#f4776a', h: '#481a1c', l: '#ffd3c2', b: '#ffb29f' },
        violet: { n: 'Violet', c: '#9a78dc', o: '#6b4db0', t: '#9a78dc', h: '#271645', l: '#e9dbff', b: '#bfa4f2' },
        sea: { n: 'Sea blue', c: '#4a9fd8', o: '#2a70a6', t: '#4a9fd8', h: '#0d2a45', l: '#d2edff', b: '#8acbf2' }
      }
    },
    dino: {
      background: '#f5dd8e', food: 'meat', name: 'Dinosaur', short: 'Dino', un: 'a', motto: 'Wants to touch everything. Its arms disagree.', quirk: 'shortArms', two: 1, arms: .2, legs: 1, tail: 'dino', ears: 'tailless', face: 'smile', head: 'eggshell', shout: 'rawr!', eyelid: 1, spikes: 1, backSpikes: 1, nostrils: 1, touches: 'head', handNails: 1, gestures: ['tiltHead', 'sniff', 'eat', 'yawn', 'housefly', 'sneeze'], eyeS: .78, eyeR: 1.14,
      voice: [[300, 420, .1, 'sawtooth', 0], [420, 220, .3, 'sawtooth', .1]],
      body: { ...BODY, foot: .5, z: .53, L: .2, rh: .27, rm: .275, rc: .235, ff: .02, fs: .16, hx: .07, hz: .13, hf: .1, hu: .19, rb: .315, sl: .17, su: -.085, sw: .085, rs: .2, paw: .092, wing: .05, thigh: .185, plant: .17 },
      colors: {
        lime: { n: 'Lime', c: '#8ecb52', o: '#5f9a2c', t: '#79b740', h: '#20390d', l: '#fdf2bd', b: '#ff8a4a', bo: '#c95a1f', r: '#6fae38', e: '#f5c33b' },
        skyBlue: { n: 'Sky blue', c: '#69bfe0', o: '#3a8fb3', t: '#55acd0', h: '#0f3142', l: '#fff3d2', b: '#ffcb45', bo: '#cf961a', r: '#4ba4c8', e: '#ffd35c' },
        pink: { n: 'Pink', c: '#f596b4', o: '#c9617f', t: '#e8809f', h: '#48182a', l: '#fff0dc', b: '#8f7be0', bo: '#604bb3', r: '#e4769a', e: '#ffd35c' }
      }
    }
  });
  for (const k in PETS) { const D = PETS[k].body; if (D.ff == null) PETS[k].body = { ...D, ff: D.L + .02 }; } // the paws land right under the shoulder and the hip
  const INK = '#2b1912', HALO = '#fff8ea', ORANGE = '#f68a1e';

  /* ───────────── Poses ─────────────
   * A pose is a flat list of numbers. Nothing in it is "yes or no": everything changes gradually,
   * so any pose can turn into any other without jumps. */
  const base = D => ({
    x: 0, y: 0, z: D.z, pitch: 0, roll: 0, yaw: 0, orb: 0, water: 0, curve: 0, inc: 0,
    hy: 0, hp: 0, hr: 0, hf: 0, hz: 0, hl: 0, cy: 0,
    af: 0, as: 0, az: 0, bf: 0, bs: 0, bz: 0, cf: 0, cs: 0, cz: 0, df: 0, ds: 0, dz: 0, pl: 0,
    eye: 1, arch: 0, extent: 0, joyful: 0, dizzy: 0, mouth: 0, ear: 0, flick: 0, tail: 0, tailZ: 0, hat: 1, gz: 0, gx: 0, gf: 0, letGo: 0, resp: 0,
    brow: 0, browZ: 0, gesture: 0, fright: 0, wink: 0, love: 0, star: 0, tongue: 0, blush: 0, cries: 0, sweat: 0, mx: 0, my: 0, // the face, and where the eyes are looking
    se: 0, slideAmt: 0, seashell: 0,
    lar: 0, lax: .5, lay: 0, laz: .1, cheekPuff: 0, young: 0, babyY: 0, ten: 0, hangAmt: 0, invis: 0, tone: 0, cam: 0, tipsOver: 0, air: 0 // air: off the ground, casts no shadow; tipsOver: half a turn, belly up and toward the viewer; cam: how far the head turns toward the viewer; long tongue and where it goes, full cheeks, the baby in the pouch, all eight arms up, hanging, invisible and the changing color
    // se: sitting, thigh tucked in; slideAmt: sliding (on its belly or on a skateboard); seashell: inside the shell
  });
  const blink = (t, a) => 1 - plateau(t, a, a + .07, a + .1, a + .2);

  function seated(D, k) {
    if (D.radio) return { z: D.z - .05 * k, af: -.03 * k, bf: -.03 * k, cf: .05 * k, df: .05 * k, se: k }; // the octopus rests on its skirt, with its legs all around
    if (D.foot) return { z: lerp(D.z, D.L * sin(D.foot) + D.rh * .97, k), af: .1 * k, bf: .1 * k, cf: .13 * k, df: .13 * k, cs: -.05 * k, ds: .05 * k, tailZ: -.3 * k };
    const p = .74 * k, L = D.L, z = D.z - (D.z - D.rh * .97) * k + L * sin(p), x = -L + L * cos(p);
    const chest = x + L * cos(p) + .05, d = lerp(0, chest - D.ff, k), foot = (D.ff - L + D.rh * .62) * k, ab = max(.05, D.rh * .8 - D.fs) * k; // the back feet peek out at the sides
    return { x, z, pitch: p, af: d, bf: d, as: .03 * k, bs: -.03 * k, cf: foot, df: foot, cs: -ab, ds: ab, tailZ: -.5 * k, se: k };
  }
  function lying(D, k) {
    if (D.radio) return { z: lerp(D.z, D.rh * .74, k), hz: -.09 * k, hp: -.05 * k, cf: .04 * k, df: .04 * k, se: k };
    if (D.foot) return { z: lerp(D.z, D.L * sin(D.foot) + D.rh * .93, k), hz: -.05 * k, hp: -.3 * k, hf: .05 * k, cf: .1 * k, df: .1 * k, tailZ: -.4 * k, as: -.02 * k, bs: .02 * k }; // on its feet, with the beak on its chest
    const z = lerp(D.z, D.rh * .96, k), height = D.rh * .96 + D.hz + D.hu;
    return {
      z, af: .17 * k, bf: .17 * k, as: .04 * k, bs: -.04 * k, cf: .16 * k, df: .16 * k, cs: -.09 * k, ds: .09 * k, se: k,
      hz: (D.rb * 1.02 - height) * k, hf: .1 * k, hp: .04 * k, tailZ: -.6 * k
    };
  }
  function standing(D, k) { if (D.foot) return { z: D.z + .03 * k, pitch: .2 * k }; const p = 1.05 * k; return { pitch: p, x: -D.L + D.L * cos(p), z: D.z + D.L * sin(p) * .9 }; } // on two legs
  const pose = (q, x) => { const o = { ...q }; for (const k in x) o[k] = (o[k] ?? (k === 'eye' ? 1 : 0)) + x[k]; return o; };
  // adds two partial poses on top of the base pose
  function addTo(D, a, b) { const o = {}; for (const q in { ...a, ...b }) { const n = q === 'z' ? D.z : 0; o[q] = (a[q] ?? n) + (b[q] ?? n) - n; } return o; }

  /* ───────────── Gait ─────────────
   * Everything comes from the real speed (in body units per second), as in an animal:
   * it walks in four beats, trots on diagonals and gallops with all four paws in the air.
   * v·support/frequency = stride length, so the planted paw moves at exactly the speed of the ground. */
  function march(v, D, M) {
    const k = Math.sqrt(D.z / .46), u = v / k, h = (M && M.step === 'hops') ? 1 : 0, bi = M && M.two ? 1 : 0, low = M && M.step === 'undulate' ? .55 : 1;
    const wt = step01(2.3, 3.7, u), wg = step01(6.2, 9.6, u) * low;
    let fr = u < 2 ? 1.15 + .72 * u : u < 5 ? lerp(2.59, 3.25, (u - 2) / 3) : lerp(3.25, 5, min(1, (u - 5) / 15)) + max(0, u - 20) * .05;
    if (h) fr = lerp(1.7, 4.6, step01(.6, 19, u)); if (low < 1) fr *= 1.18; if (bi && !h) fr *= 1.6; fr /= k;
    const two = (.6 * (1 - Math.exp(-u / 1.05)) + .22 * wg) * lerp(1, D.z / .46, .7) * (bi ? .68 : 1), support = clamp(two * fr / max(v, .02), .17, .68);
    // when in the cycle each paw lands: front left, front right, back left, back right
    const td = M && M.eight ? [0, .5, .54, .04, .08, .58, .62, .12] : bi && h ? [.5, 0, 0, .03] : bi ? [.5, 0, 0, .5] : h ? [.5, .57, 0, .035] : [lerp(.25, .5, wt), lerp(lerp(.75, 1, wt), .64, wg), 0, lerp(.5, .13, wg)];
    return { v, fr, support, A: support * v / fr / 2, height: lerp(lerp(.07, .1, wt), .15, wg) + h * .04 + (bi && h ? .06 + .1 * wg : 0) * (M && M.leap || 1), td, wt, wg, h, low, bi, leap: M && M.leap || 1, sways: M && M.step === 'sways' ? 1 : 0 };
  }
  const frac = x => x - Math.floor(x);
  // on its back in the water, and hanging by all four paws: the body turns but the face keeps looking this way
  function bellyUp(D, k, t) { const w = sin(t * 1.4); return { tipsOver: .8 * k, roll: .05 * w * k, z: lerp(D.z, D.rm * .82, k) + .012 * w * k, pl: k, hl: 0, cam: .35 * k, hp: .95 * k, hz: .02 * k, hf: -.02 * k, af: -.1 * k, bf: -.08 * k, as: .09 * k, bs: -.09 * k, cf: -.02 * k, df: -.02 * k, cz: (.14 + .02 * w) * k, dz: (.14 - .02 * w) * k, tail: .25 * w * k, tailZ: .1 * k, hat: 1 - k }; }
  function hanging(D, k, t) { const w = sin(t * 1.5) * k; return { tipsOver: .9 * k, roll: .07 * w * k, z: lerp(D.z, D.z * 1.02, k), y: .03 * w, pl: k, hl: 0, hz: -.13 * k, hf: .05 * k, hr: .06 * w, hy: .1 * w, cam: .5 * k, af: .06 * k, bf: .02 * k, cf: -.04 * k, df: 0, az: -.02 * k, bz: -.02 * k, cz: -.02 * k, dz: -.02 * k, air: k, hat: 1 }; }
  // hopping and on two legs: it crouches while planted, flies, and the tail works as a counterweight
  function leapTwo(D, g, f, a) {
    const s = g.leap, ph = frac(f), ap = g.support, G = g.wg, T = g.wt, en1 = ph < ap, q = en1 ? sin(PI * ph / ap) : (ph - ap) / (1 - ap), v = en1 ? 0 : 4 * q * (1 - q), h = s * (.07 + .1 * T + .2 * G) * v, c = en1 ? q * (.05 + .05 * T) * lerp(.6, 1, s) : 0, k = step01(.1, 1.4, g.v) * a, dir = en1 ? 0 : 1 - 2 * q;
    return { z: D.z + k * (h - c), pitch: k * (-.3 * T - .45 * G + .3 * dir * (1 - .4 * G) - .25 * c * 4) * lerp(.5, 1, s), hp: k * (.1 * T + .12 * G - .08 * dir), hz: -k * h * .1, ear: k * (-.7 * h * 2 - .2 * G + .3 * (1 - v)), tailZ: k * (-.35 * v + .25 * (en1 ? q : 0) + .2 * G) * s, tail: 0, af: -.02 * k, bf: -.02 * k, az: .08 * v * k, bz: .08 * v * k, as: -.1 * v * k * (1 - s), bs: .1 * v * k * (1 - s), mouth: .3 * G * a, gz: .05 * v * k, arch: 0 };
  }
  // how the body moves over those steps
  function bodyMarch(D, g, f, a) {
    if (g.bi && g.h) return leapTwo(D, g, f, a);
    if (g.bi) { // on two legs: shifts its weight from side to side, and when running it leans in and opens its wings
      const c = x => cos((f - x) * TAU), c2 = x => cos((f - x) * TAU * 2), T = g.wt, G = g.wg, W = 1 - T;
      return { z: D.z + a * (.018 * W + .034 * T) * c2(.3), y: a * -.045 * (1 - .5 * T) * c(.3), roll: a * (.15 * W + .1 * T + .07 * G) * c(.3), pitch: -a * (.22 * T + .5 * G), yaw: a * .1 * W * c(.55), hr: -a * (.1 * W + .05 * T) * c(.3), hp: a * (.08 * T + .12 * G), hz: -a * .012 * c2(.3), hy: -a * .08 * W * c(.55),
        as: -a * (.05 + .12 * T + .1 * G), bs: a * (.05 + .12 * T + .1 * G), az: a * (.03 + .16 * T + .16 * G + .07 * T * c2(.1)), bz: a * (.03 + .16 * T + .16 * G + .07 * T * c2(.1)), af: -a * .16 * G, bf: -a * .16 * G, tail: a * .8 * c(.2), tailZ: a * .4 * T, mouth: .5 * G * a, gz: a * (.012 * W + .03 * T) * (1 + c2(.5)), ear: a * -.3 * G };
    }
    const c1 = x => cos((f - x) * TAU), c2 = x => cos((f - x) * TAU * 2), G = g.h ? 0 : g.wg, T = g.h ? 0 : g.wt * (1 - g.wg), W = g.h ? 0 : 1 - g.wt, H = g.h * step01(.2, 1.6, g.v), HG = H * g.wg;
    const z = W * .012 * c2(.31) + T * .036 * c2(.47) + G * .056 * c2(.42) + H * lerp(.085, .1, HG) * (.55 + .45 * c1(.44)) - G * .02;
    return {
      z: D.z + a * z, x: g.sways * a * .045 * W * sin(f * TAU * 2), y: a * W * -.018 * c1(.36), roll: a * (W * .034 + T * .01 + (g.low < 1 ? .04 : 0)) * c1(.36),
      pitch: a * (W * .014 * c2(.1) + T * .012 * c2(.1) + G * .125 * c1(.3) + H * .17 * c1(.22) - G * .02),
      arch: a * (G * .2 + H * .22) * c1(.93), extent: a * (G * .13 + H * .12) * -c1(.93),
      hp: a * (W * .04 * c2(.08) + G * .05 * c1(.62) + H * .04 * c1(.6)), hz: -a * z * .55, hf: a * .05 * G,
      cy: a * (g.low < 1 ? .2 : .03 * W) * c1(.1), ear: a * (T * .1 * c2(.62) - G * (.4 - .16 * c2(.6)) - H * (.2 - .22 * c1(.7))), tailZ: a * (.16 * T + .45 * G),
      tail: a * (W * .5 + T * .3 + G * .22) * c1(.2), mouth: .3 * G * a, gz: a * (G * .045 * (1 + c2(.5)) + T * .012 * (1 + c2(.55)) + H * .04 * (1 + c1(.5)))
    };
  }
  // a paw on a treadmill: planted, it moves back at a steady speed; in the air, it returns along an arc with no corners
  function foot(f, support, A, height) {
    f = frac(f);
    if (f < support) return [lerp(A, -A, f / support), 0];
    const k = (f - support) / (1 - support), m = -2 * A * (1 - support) / support; // leaves and lands at the speed of the planted paw
    const k2 = k * k, k3 = k2 * k;
    return [-A * (2 * k3 - 3 * k2 + 1) + m * (k3 - 2 * k2 + k) + A * (3 * k2 - 2 * k3) + m * (k3 - k2), height * flight(k)];
  }
  const flight = k => sin(PI * Math.pow(clamp(k, 0, 1), .82)) ** 1.5;
  const RHYTHM = { step: 1.75, trotting: 4.6, gallop: 15 }, vDe = r => r < .5 ? lerp(RHYTHM.step, RHYTHM.trotting, r * 2) : lerp(RHYTHM.trotting, RHYTHM.gallop, r * 2 - 1);
  /* Walking in place, as on a treadmill: r goes from 0 (walk) through .5 (trot) to 1 (gallop), a is the amplitude. */
  function gait(D, f, r, a, turn = 0, M) {
    const g = march(vDe(r), D, M), o = bodyMarch(D, g, f, a), k = max(a, turn * .7);
    [['af', 'az'], ['bf', 'bz'], ['cf', 'cz'], ['df', 'dz']].forEach(([x, z], i) => { if (g.bi && i < 2) return; const q = foot(f - g.td[i], g.support, g.A * a, g.height * k); o[x] = q[0]; o[z] = q[1]; });
    if (M && M.quick && r > .8) return slide(D, M, o, a, f * (M.quick === 'belly' && M.two ? 1 : .5));
    return o;
  }
  /* When in a hurry: the penguin dives onto its belly and the turtle hops on its skateboard. k goes from 0 to 1. */
  function slide(D, M, o, k, f) {
    const w = sin(f * TAU), a3 = sin(f * TAU * 3); if (M.quick === 'orb') return k > .5 ? rolling(D, -TAU * f) : o;
    const q = M.quick === 'flies' ? { z: D.z + .58 - .05 * a3, y: 0, pitch: .3, roll: .05 * w, yaw: 0, hp: .02, hr: 0, hz: .012 * a3, hy: 0, hf: .02, af: 0, bf: 0, as: 0, bs: 0, az: .22 + .72 * a3, bz: .22 + .72 * a3, cf: 0, df: 0, cz: 0, dz: 0, mouth: .12, joyful: 0, gesture: 1, tail: .3 * w, tailZ: .15, gz: 0, ear: -.5, arch: 0, extent: 0, cy: 0 }
      : M.quick === 'belly' && !M.two ? { z: D.rm * .95, y: 0, pitch: .03 * w, roll: .05 * w, yaw: .04 * w, hp: .16, hr: 0, hz: 0, hy: 0, hf: .03, pl: 1, af: -.36, bf: -.36, as: -.05, bs: .05, az: .13, bz: .13, cf: -.16, df: -.16, cz: .12 + .03 * w, dz: .12 - .03 * w, mouth: .4, joyful: .85, tail: 1.1 * w, tailZ: 0, gz: 0, ear: -.4, arch: 0, extent: 0, cy: .1 * w }
      : M.quick === 'belly'
      ? { z: D.rm * .94, y: 0, pitch: .04 * w, roll: .05 * w, yaw: .05 * w, hp: .12, hr: 0, hz: 0, hy: 0, hf: 0, af: -.24, bf: -.24, as: -.12 - .03 * w, bs: .12 - .03 * w, az: .06, bz: .06, cz: .05 + .04 * w, dz: .05 - .04 * w, mouth: .45, joyful: .8, tail: w, tailZ: .2, gz: 0, ear: -.3, arch: 0, extent: 0, cy: 0 }
      : { z: D.z + .13 + .008 * sin(f * TAU * 2), y: 0, pitch: -.05, roll: .02 * w, hp: .12, hr: .03 * w, hz: 0, hy: 0, hf: .05, cy: 0, arch: 0, extent: 0, af: .05, bf: -.03, cf: -.02, df: .05, as: .05, bs: -.05, cs: .06, ds: -.06, az: .14, bz: .14, cz: .14, dz: .14, mouth: .35, joyful: 0, star: 0, gesture: 1, ear: -.3, tail: .4 * w, tailZ: .5, gz: 0 };
    const s = { ...o }; for (const n in q) s[n] = lerp(o[n] ?? (n === 'z' ? D.z : 0), q[n], k); s.slideAmt = k; return s;
  }
  const cycle = r => 1 / march(vDe(r), BODY).fr;

  /* Real footsteps: each planted paw stays pinned to its spot on the ground until it is time to lift,
   * and in the air it heads for where the body will be when it lands. */
  function makeFeet() {
    const F = [0, 1, 2, 3, 4, 5, 6, 7].map(() => ({ x: 0, y: 0, z: 0, g: 0, air: false, s: 0, tr: 0, w: 0, ground: 0 })); let ux = null, uy = 0, on = false;
    const smoothS = k => k * k * (3 - 2 * k);
    return {
      F,
      step(o) { // o: gx gy vx vy yaw wy v g phase D dt active paws fixed
        const { gx, gy, vx, vy, yaw, wy, g, phase, D, dt } = o, sideList = [-1, 1, -1, 1], cues = [], floorY = D.paw * .74, nP = D.radio ? 8 : 4;
        if (ux === null) { ux = gx; uy = gy; } const jx = gx - ux - vx * dt, jy = gy - uy - vy * dt, ax = vx * dt, ay = vy * dt, wc = lerp(1, .38, max(g.wg, g.h)); ux = gx; uy = gy;
        if (Math.hypot(jx, jy) > .4) for (const f of F) { f.x += jx; f.y += jy; } // it was suddenly moved somewhere else
        const base = (i, a) => { if (D.radio) return [D.radio * cos(ANG8[i] + a), D.radio * sin(ANG8[i] + a)]; const q = (i > 1 ? -1 : 1) * D.ff, n = sideList[i] * D.fs * (1 - .3 * g.wg); return [q * cos(a) - n * sin(a), q * sin(a) + n * cos(a)]; };
        if (o.active && !on) { on = true; F.forEach((f, i) => { if (i >= nP) return; const p = o.paws && o.paws[i], b = base(i, yaw), k = p && f.w < .5 && abs(p.b[0]) + abs(p.b[1]) < 1.6 ? p.b : [b[0], b[1], floorY]; if (f.w < .5) { f.x = gx + k[0]; f.y = gy + k[1]; f.z = max(0, k[2] - floorY); f.g = yaw; f.air = f.z > .02; f.s = f.air ? .5 : 0; f.tr = .14; } }); }
        if (!o.active) on = false;
        const Tst = g.support / g.fr, walks = o.idle ? false : g.v > .3; let pointerUp = F.filter(f => f.air).length;
        F.forEach((f, i) => { if (i >= nP) return;
          f.w = clamp(f.w + (o.active ? 1 : -1) * dt * (o.active ? 30 : 7), 0, 1);
          const ph = frac(phase - g.td[i]), b0 = base(i, yaw), err = Math.hypot(f.x - gx - b0[0], f.y - gy - b0[1]);
          if (o.fixed) { f.x = gx + b0[0]; f.y = gy + b0[1]; f.z = 0; f.air = false; f.g = yaw; return; }
          if (!f.air) {
            const far = err > max(.34, g.A * 1.75);
            if (walks ? ph >= g.support || far : err > (pointerUp ? .2 : .055) && pointerUp < (D.radio ? 3 : 2) && !(F[i ^ 1].air) && !(F[i ^ 2].air || D.radio && F[(i + 6) % 8].air)) { f.air = true; f.s = 0; f.tr = walks ? .1 : lerp(.15, .19, min(1, err * 3)); pointerUp++; }
          }
          if (f.air) {
            const onCue = walks && ph >= g.support, tr = max(1e-3, onCue ? (1 - ph) / g.fr : f.tr), s1 = min(1, f.s + (1 - f.s) * min(1, dt / tr)), e0 = smoothS(f.s), e1 = smoothS(s1), q = e1 >= .9999 ? 1 : (e1 - e0) / (1 - e0);
            const af = yaw + wy * (tr + Tst / 2) * .8, b = base(i, af), me = walks ? Tst / 2 : 0; f.tr = tr - dt; f.s = s1;
            const X = gx + vx * (tr + me) + b[0], Y = gy + vy * (tr + me) + b[1]; const R = [f.x + ax + (gx + b[0] + vx * me - f.x - ax) * q, f.y + ay + (gy + b[1] + vy * me - f.y - ay) * q]; f.x = lerp(R[0], f.x + (X - f.x) * q, wc); f.y = lerp(R[1], f.y + (Y - f.y) * q, wc); f.g += angle(af - f.g) * q; f.z += ((walks ? g.height : .055 + err * .12) * flight(s1) - f.z) * min(1, dt * 45 + q);
            if (s1 >= .999 || q === 1) { f.air = false; f.z = 0; f.s = 0; pointerUp--; cues.push(i); }
          }
        });
        return cues;
      },
      // position of each paw relative to the body, to build the skeleton
      sale(gx, gy, D) { return F.map(f => ({ p: [f.x - gx, f.y - gy, D.paw * .74 + f.z], g: f.g, w: smooth(f.w), pun: f.air ? sin(PI * min(1, f.s * 1.6)) * .75 - .35 * step01(.62, 1, f.s) : 0 })); }
    };
  }
  function rolling(D, ang) {
    return { orb: 1, pitch: ang, z: D.rm * 1.13, pl: 1, hl: 1, hp: -1.05, hf: -.05, eye: 0, hat: 0, ear: -.6 };
  }

  const CLIPS = {
    idle: {
      n: 'Stand still', d: 4, loop: 1, p: t => ({
        resp: sin(t * TAU / 2) * .5 + .5, hz: sin(t * TAU / 2 - .5) * .008, hy: .16 * sin(t * TAU / 4),
        eye: blink(t, 1.1) * blink(t, 3.2), flick: plateau(t, 2.3, 2.38, 2.4, 2.52) + plateau(t, 2.55, 2.63, 2.65, 2.78), tail: sin(t * TAU / 2) * .35
      })
    },
    walk: { n: 'Walk', d: cycle(0), v: RHYTHM.step, loop: 1, p: (t, u, D, M) => gait(D, u, 0, 1, 0, M) },
    trot: { n: 'Trot', d: cycle(.5), v: RHYTHM.trotting, loop: 1, p: (t, u, D, M) => gait(D, u, .5, 1, 0, M) },
    run: { n: 'Run', d: cycle(1), v: RHYTHM.gallop, loop: 1, p: (t, u, D, M) => gait(D, u, 1, 1, 0, M) },
    sit: {
      n: 'Sit', d: 4, loop: 1, p: (t, u, D) => ({
        ...seated(D, 1), resp: sin(t * TAU / 2) * .5 + .5, hy: .3 * sin(t * TAU / 4) * plateau(t, .6, 1.2, 3, 3.6), hr: .12 * plateau(t, 1.8, 2.1, 2.9, 3.2),
        eye: blink(t, .8) * blink(t, 2.6), tail: sin(t * TAU / 2) * .5
      })
    },
    loading: {
      n: 'Loading', d: 3.2, loop: 1, fx: 'segments', p: (t, u, D) => ({
        ...seated(D, 1), hp: .1 + .03 * sin(t * TAU / 1.6), hy: .1 * sin(t * TAU / 3.2), hr: .06 * sin(t * TAU / 3.2), eye: blink(t, 1.5), hat: 0, tail: sin(t * TAU / .8) * .3
      })
    },
    lieDown: {
      n: 'Lie down', d: 1.8, p: (t, u, D) => {
        const o = addTo(D, seated(D, plateau(u, 0, .32, .34, .75) * .5), lying(D, smooth(u * 1.2)));
        o.eye = 1 - smooth((u - .5) / .5); return o;
      }
    },
    sleep: {
      n: 'Sleep', d: 3.6, loop: 1, fx: 'zzz', p: (t, u, D) => {
        const r = sin(t * TAU / 3.6) * .5 + .5, e = lying(D, 1); return { ...e, resp: r * 1.5, hz: e.hz + r * .012, eye: 0, ear: -.35, gx: .012 * sin(t * TAU / 3.6) };
      }
    },
    wakeUp: {
      n: 'Wake up', d: 1.5, p: (t, u, D) => {
        const e = lying(D, 1 - smooth(u / .5)), m = plateau(u, .5, .62, .8, .98);
        return { ...e, eye: smooth(u / .25), mouth: plateau(u, .08, .25, .35, .52), hp: e.hp + .25 * plateau(u, .05, .25, .38, .56), hr: m * .3 * sin(t * 38), roll: m * .08 * sin(t * 38 + 1), ear: m * sin(t * 38) * .7, gx: m * .04 * sin(t * 38 + 2) };
      }
    },
    leftPaw: { n: 'Left paw', d: .5, p: (t, u, D) => littleHand(D, u, 1, 0) },
    rightPaw: { n: 'Right paw', d: .5, p: (t, u, D) => littleHand(D, u, 0, 1) },
    both: { n: 'Both paws', d: .62, p: (t, u, D) => littleHand(D, u, 1, 1) },
    shove: {
      n: 'Push', d: .8, loop: 1, p: (t, u, D) => {
        const w = gait(D, u, 0, .7);
        return { ...w, af: .3 + .025 * sin(u * TAU), bf: .3 - .025 * sin(u * TAU), az: .16, bz: .16, z: D.z - .05, x: .025 * sin(u * TAU * 2), pitch: -.18, hp: -.1, hf: .05, eye: .6, tail: sin(u * TAU) * .4, tailZ: .3, ear: -.3 };
      }
    },
    typeKeys: {
      n: 'Tap the keys', d: .56, loop: 1, p: (t, u, D) => {
        const g = f => sin(f * TAU) * .5 + .5; return { pitch: .2, z: D.z + D.L * sin(.2) * .8, af: .3, bf: .3, az: .26 + .2 * g(u), bz: .26 + .2 * g(u + .5), hp: -.18, hy: .06 * sin(u * TAU), ear: .25, gx: .012 * sin(u * TAU), tail: .4 * sin(u * TAU) };
      }
    },
    jump: {
      n: 'Little hop', d: .62, p: (t, u, D) => {
        const ag = plateau(u, 0, .16, .2, .34), v = clamp((u - .22) / .5, 0, 1), h = sin(v * PI) ** 1.4 * .42, falls = plateau(u, .7, .8, .82, 1);
        return { z: D.z - .1 * ag - .08 * falls + h, af: .1 * h, bf: .1 * h, cf: -.16 * h, df: -.16 * h, az: h * .85, bz: h * .85, cz: h * .75, dz: h * .75, pitch: .22 * sin(v * TAU) * .7, hz: -.03 * ag - .03 * falls, joyful: plateau(u, .15, .3, .75, .95), ear: .8 * h - .3 * falls, tailZ: h, gz: .22 * sin(clamp((u - .3) / .55, 0, 1) * PI) ** 2, mouth: h };
      }
    },
    shakeNo: {
      n: 'Shake its head', d: .9, p: (t, u, D) => {
        const k = plateau(u, 0, .16, .7, 1); return { hy: .52 * k * sin(t * TAU * 2.6), hr: .08 * k * sin(t * TAU * 2.6 + 1), hp: -.08 * k, eye: 1 - .75 * k, ear: -.4 * k + .3 * k * sin(t * TAU * 2.6 - .8), gx: -.04 * k * sin(t * TAU * 2.6), z: D.z - .02 * k };
      }
    },
    dryOff: {
      n: 'Shake dry', d: 1.1, p: (t, u, D) => {
        const k = plateau(u, .05, .25, .7, .98), w = t * 44; return { roll: .17 * k * sin(w), hr: .42 * k * sin(w - .7), y: .02 * k * sin(w), eye: 1 - k, ear: k * sin(w - 1.4) * .9, tail: k * sin(w - 2), hp: -.1 * k, z: D.z - .03 * k, gx: .05 * k * sin(w - 1) };
      }
    },
    dizzy: {
      n: 'Get dizzy', d: 3.2, fx: 'stars', p: (t, u, D) => {
        const g = smooth(u / .34), falls = smooth((u - .28) / .14), rises = smooth((u - .8) / .18), k = falls * (1 - rises), b = sin(t * 9) * k * .06, z0 = D.rm * .97;
        return {
          yaw: TAU * 2 * g, roll: 1.75 * k + .12 * sin(t * 14) * (1 - falls) * g, z: lerp(D.z, z0, k), pl: k, hl: k, hr: -.35 * k + b,
          af: .06 * k + b, bf: .1 * k - b, cf: -.05 * k - b, df: -.02 * k + b, az: .05 * k, bz: .02 * k,
          dizzy: plateau(u, .16, .24, .84, .93), mouth: k * .5, ear: -.4 * k, tailZ: -.4 * k, letGo: smooth((u - .26) / .16) * (1 - smooth((u - .82) / .16))
        };
      }
    },
    cuddles: {
      n: 'Snuggles', d: 2.6, loop: 1, fx: 'hearts', p: (t, u, D) => ({
        z: D.z + .008 * sin(t * TAU / .325), roll: .1 * sin(t * TAU / 1.3), y: .03 * sin(t * TAU / 1.3), hr: .22 * sin(t * TAU / 1.3 + .4), hp: .12, joyful: 1, ear: -.25, tail: sin(t * TAU / .325) * .8, tailZ: .3, gx: .02 * sin(t * TAU / 1.3)
      })
    },
    stretch: {
      n: 'Stretch', d: 2.6, p: (t, u, D) => {
        const k = plateau(u, .02, .36, .64, .98);
        return { pitch: -.42 * k, z: D.z - .06 * k, x: -.08 * k, af: .27 * k, bf: .27 * k, hp: .3 * k, hz: -.04 * k, hf: .05 * k, mouth: plateau(u, .2, .4, .55, .75), eye: 1 - plateau(u, .1, .3, .7, .9), tailZ: .7 * k, ear: -.5 * k };
      }
    },
    yell: {
      n: 'Call out', d: 1.1, fx: 'speech', p: (t, u, D) => {
        const k = plateau(u, 0, .18, .62, .95);
        return { hp: .3 * k, hz: .03 * k, z: D.z + .02 * k, pitch: .1 * k, mouth: k * (.75 + .25 * sin(t * 24)), ear: .4 * k, joyful: plateau(u, .04, .16, .68, .86), tailZ: .4 * k, tail: sin(t * 18) * k };
      }
    },
    rollOver: { n: 'Roll', d: .64, loop: 1, p: (t, u, D) => rolling(D, -TAU * u) },
    /* Quirks: every pet has its own and does it when left alone for a while. */
    juggle: {
      n: 'Juggle', d: 1.9, p: (t, u, D) => {
        const v = clamp((u - .2) / .54, 0, 1), k = plateau(u, .04, .2, .7, .92), a = plateau(u, .06, .17, .19, .3), c = plateau(u, .72, .78, .8, .95);
        return { gz: 1.05 * 4 * v * (1 - v), hp: .34 * k - .1 * c, z: D.z - .07 * a - .05 * c + .02 * k, hz: -.03 * c, joyful: plateau(u, .76, .84, .94, 1), ear: .3 * k, gx: .02 * sin(v * PI) };
      }
    },
    tailChase: {
      n: 'Chase its tail', d: 2.3, p: (t, u, D) => {
        const k = plateau(u, 0, .14, .8, 1), w = gait(D, t * 3, .2, .45 * k, k); return { ...w, yaw: TAU * 2 * smooth(u), curve: .32 * k, hy: .6 * k, roll: .1 * k, mouth: .5 * k, tail: .8 * k + .3 * sin(t * 20) * k, tailZ: .2 * k, ear: -.4 * k, hp: -.05 * k };
      }
    },
    blowBubbles: {
      n: 'Blow bubbles', d: 2.5, fx: 'blowBubbles', p: (t, u, D) => { const k = plateau(u, 0, .12, .85, 1); return { hp: .16 * k, mouth: k * (.2 + .2 * max(0, sin(t * TAU * 1.6))), joyful: k, ear: .3 * k * sin(t * 5), tail: .5 * sin(t * 4) * k, z: D.z + .012 * sin(t * 6) * k }; }
    },
    knead: {
      n: 'Knead', d: 2.8, fx: 'hearts', p: (t, u, D) => {
        const k = plateau(u, 0, .12, .86, 1), w = t * TAU / .7, a = max(0, sin(w)), b = max(0, -sin(w));
        return { af: (.14 + .05 * a) * k, bf: (.14 + .05 * b) * k, az: .17 * a * k, bz: .17 * b * k, pitch: -.12 * k, z: D.z - .03 * k, roll: .05 * sin(w) * k, hp: -.03 * k, hr: .1 * sin(w) * k, joyful: k, ear: -.15 * k, tail: .5 * sin(t * 3) * k, tailZ: .3 * k };
      }
    },
    lookout: {
      n: 'Keep watch', d: 2.7, p: (t, u, D) => {
        const k = plateau(u, 0, .16, .84, 1), p = 1.05 * k; return { pitch: p, x: -D.L + D.L * cos(p), z: D.z + D.L * sin(p) * .9, af: .02 * k, bf: .02 * k, az: .42 * k, bz: .42 * k, as: .05 * k, bs: -.05 * k, hf: -.03 * k, hy: .75 * k * sin((u - .16) * TAU * 1.15), ear: .5 * k, flick: .8 * plateau(u, .4, .44, .46, .52), eye: 1 };
      }
    },
    stalk: {
      n: 'Stalk', d: 2.2, p: (t, u, D) => {
        const k = plateau(u, 0, .14, .55, .64), v = clamp((u - .6) / .28, 0, 1), h = 4 * v * (1 - v) * .5, c = plateau(u, .86, .9, .91, 1), m = plateau(u, .2, .28, .5, .58) * sin(t * 24);
        return { z: D.z - .13 * k - .06 * c + h, pitch: -.16 * k + .5 * sin(v * TAU) * .8 * (v > 0 && v < 1 ? 1 : 0), af: .16 * k + .22 * h, bf: .16 * k + .22 * h, cf: -.2 * h, df: -.2 * h, az: h * .9, bz: h * .9, cz: h * .8, dz: h * .8, y: .03 * m, roll: .1 * m, hz: -.04 * k, hp: .1 * k, tail: 1.1 * m, tailZ: .4 * k + h, ear: .3 * k - .4 * h, eye: 1 };
      }
    },
    somersault: {
      n: 'Somersault', d: 1.8, p: (t, u, D) => {
        const k = plateau(u, .1, .3, .66, .86), e = smooth((u - .12) / .7), a = plateau(u, 0, .1, .12, .24); return { orb: k, pitch: e < .5 ? -TAU * e : TAU * (1 - e), z: lerp(D.z, D.rm * 1.13, k) - .08 * a, pl: k, hl: k, hp: -1.05 * k, hf: -.05 * k, eye: 1 - k, hat: 1 - k, ear: -.4 * k, joyful: plateau(u, .84, .9, .96, 1) };
      }
    },
    washHands: {
      n: 'Wash its hands', d: 2.8, p: (t, u, D) => {
        const k = plateau(u, 0, .16, .86, 1), q = seated(D, k), w = t * TAU * 2.2; return { ...q, af: q.af + .16 * k, bf: q.bf + .16 * k, az: (.34 + .035 * sin(w)) * k, bz: (.34 - .035 * sin(w)) * k, as: (.12 + .02 * cos(w)) * k, bs: (-.12 + .02 * cos(w)) * k, hp: -.22 * k, eye: 1 - .45 * k, ear: .15 * k * sin(w), tail: .3 * sin(t * 4) * k };
      }
    },
    bounceUp: {
      n: 'Bounce', d: 1.9, p: (t, u, D) => {
        const k = plateau(u, .02, .1, .9, 1), w = clamp((u - .08) / .84, 0, 1) * 3, f = w % 1, h = w > 0 && w < 3 ? 4 * f * (1 - f) * .3 : 0, c = k * (1 - step01(0, .16, f) * step01(1, .84, f)); return { z: D.z + h - .07 * c, az: h, bz: h, cz: h, dz: h, af: .05 * h, bf: .05 * h, cf: -.1 * h, df: -.1 * h, joyful: k, ear: 1.2 * h - .3 * c, tail: h, hz: -.03 * c, gz: .1 * h, roll: .05 * sin(w * PI) * k, mouth: h * 1.5 };
      }
    },
    littleFlame: {
      n: 'Breathe fire', d: 1.9, fx: 'fire', p: (t, u, D) => {
        const a = plateau(u, 0, .22, .3, .42), k = plateau(u, .34, .44, .8, .96); return { hp: .3 * a - .02 * k, z: D.z + .04 * a, pitch: .1 * a - .04 * k, hf: -.04 * a + .07 * k, mouth: k, tailZ: .5 * a + .5 * k + .1 * k * sin(t * 40), tail: .2 * sin(t * 9), ear: -.3 * k, resp: 2 * a, eye: 1 - .3 * k };
      }
    },
    /* Quirks of the ones that came later. */
    flap: {
      n: 'Try to fly', d: 2.7, viewOf: .3, p: (t, u, D) => {
        const a = plateau(u, 0, .1, .12, .2), k = plateau(u, .14, .22, .64, .7), s = sin(t * 36), h = k * (.05 + .025 * sin(t * 18)) + .2 * plateau(u, .36, .54, .56, .69), c = plateau(u, .68, .73, .77, .9), f = plateau(u, .74, .82, .94, 1);
        return { z: D.z - .06 * a + h - .1 * c, as: -(.3 + .1 * s) * k, bs: (.3 + .1 * s) * k, az: (.2 + .26 * s) * k, bz: (.2 + .26 * s) * k, cz: h * .8, dz: h * .8, hp: .24 * k - .16 * c - .1 * f, browZ: k, joyful: k * .0, mouth: .45 * k, brow: .5 * k - .8 * f, gesture: -.5 * f, tail: s * k, gz: h * .4, hr: .12 * f };
      }
    },
    puddle: {
      n: 'Splash in a puddle', d: 2.3, fx: 'puddle', p: (t, u, D) => {
        const k = plateau(u, .02, .1, .9, 1), w = clamp((u - .08) / .8, 0, 1) * 3, f = w % 1, on = w > 0 && w < 3 ? 1 : 0, h = on * 4 * f * (1 - f) * .26, c = k * (1 - step01(0, .16, f) * step01(1, .84, f));
        return { z: D.z + h - .07 * c, cz: h, dz: h, cf: .05 * h, df: -.05 * h, as: -.28 * k * (.4 + 2 * h), bs: .28 * k * (.4 + 2 * h), az: .1 * k + 1.1 * h, bz: .1 * k + 1.1 * h, joyful: k, mouth: .3 * k + h, ear: h * 2, tail: sin(t * 22) * k, gz: .2 * h, hp: .1 * k };
      }
    },
    eat: {
      n: 'Eat something yummy', d: 3.3, viewOf: .27, ob: 'food', p: (t, u, D) => {
        const k = plateau(u, 0, .12, .8, .9), m = k * (1 - plateau(u, 0, .1, .14, .2)), w = sin(t * 21), f = plateau(u, .8, .87, .95, 1), b = max(plateau(u, .15, .19, .2, .25), plateau(u, .37, .41, .42, .47), plateau(u, .59, .63, .64, .69));
        return pose(seated(D, 1), { af: .16 * k, bf: .16 * k, az: (.36 + .07 * b) * k, bz: (.36 + .07 * b) * k, as: .1 * k, bs: -.1 * k, hp: -.13 * k - .06 * b + .012 * w * m, hz: .006 * w * m, mouth: .75 * b + .16 * m * (1 - b) * (.5 + .5 * w), joyful: max(f, m * (1 - b) * .9), blush: .7 * m, tongue: f, ear: .08 * w * m + .2 * f, tail: .6 * sin(t * 9) * k, gesture: f, hr: .05 * sin(t * 2.2) * m });
      }
    },
    curlUp: {
      n: 'Curl into a ball', d: 3, viewOf: .26, p: (t, u, D) => {
        const s = plateau(u, 0, .04, .1, .2), k = plateau(u, .08, .22, .62, .84), w = sin(t * 19) * plateau(u, .3, .36, .52, .6), z = lerp(D.z, D.rm * 1.13, k);
        return { orb: k, z: z + .05 * s, pl: k, hl: k, hp: -1.05 * k, hf: -.05 * k, eye: 1 - plateau(u, .1, .2, .66, .74), hat: 1 - k, fright: s, roll: .1 * w, pitch: .1 * w, ear: .6 * s - .4 * k, browZ: plateau(u, .72, .8, .92, 1), hy: .5 * sin((u - .78) * 30) * plateau(u, .78, .84, .94, 1) };
      }
    },
    hideAway: {
      n: 'Hide', d: 3.2, viewOf: .24, p: (t, u, D) => {
        const s = plateau(u, 0, .04, .08, .16), a = plateau(u, .08, .18, .76, .92), e = plateau(u, .44, .5, .58, .64), k = a * (1 - .5 * e), w = sin(t * 23) * plateau(u, .22, .26, .36, .44);
        return { seashell: k, z: lerp(D.z, D.rm * .98, a), roll: .07 * w, pitch: .05 * w, fright: s, hy: .5 * e * sin(t * 7), eye: 1, browZ: max(s, e), hat: 1 - a, joyful: plateau(u, .9, .94, .97, 1), pl: 0, cf: .1 * a, df: .1 * a, af: -.08 * a, bf: -.08 * a, ear: 0 };
      }
    },
    spit: {
      n: 'Spit', d: 2.6, viewOf: .16, fx: 'spitFx', p: (t, u, D) => {
        const m = plateau(u, 0, .08, .4, .48), a = plateau(u, .42, .54, .56, .62), l = plateau(u, .57, .61, .64, .76), f = plateau(u, .74, .82, .95, 1), w = sin(t * 11);
        return { hy: .09 * w * m, hr: .06 * w * m, mouth: .16 * m * (.5 + .5 * sin(t * 22)) + .5 * l, hp: .22 * a - .04 * l + .22 * f, hf: -.05 * a + .13 * l, hz: .02 * a, x: -.03 * a + .04 * l, eye: -.25 * m + 1 - .5 * f, brow: .5 * a + .7 * l, ear: -.5 * a - .7 * l + .1 * f, gesture: f, resp: 2 * a, tail: .3 * w };
      }
    },
    roarOut: {
      n: 'Roar', d: 2.8, viewOf: .24, fx: 'roar', p: (t, u, D) => {
        const a = plateau(u, 0, .14, .18, .26), k = plateau(u, .2, .27, .54, .6), s = plateau(u, .6, .64, .7, .78), v = plateau(u, .72, .8, .95, 1), j = sin(t * 52) * k;
        return { z: D.z + .03 * a - .02 * k, pitch: .1 * a - .05 * k, x: -.05 * a + .04 * k, hp: .32 * a + .14 * k - .16 * v, hf: -.05 * a + .1 * k, hz: .03 * k, hy: .012 * j + .45 * v, mouth: .1 * a + 1 * k + .2 * s, brow: .5 * a + k - .7 * v, eye: 1 - .5 * k - .2 * v, resp: 2.4 * a, fright: .8 * s, blush: v, gesture: .5 * v - k * .2, ear: .3 * a - .6 * k - .5 * v, tailZ: .3 * a + .6 * k, tail: .2 * sin(t * 9), roll: .008 * j };
      }
    },
    rainbow: {
      n: 'Make a rainbow', d: 2.5, viewOf: .14, fx: 'rainbow', p: (t, u, D) => {
        const c = plateau(u, 0, .08, .1, .18), k = plateau(u, .1, .28, .66, .82), g = plateau(u, .8, .85, .86, .95), w = t * 13; const q = standing(D, k * .86);
        return { ...q, z: q.z - .06 * c - .05 * g, af: (.2 + .1 * sin(w)) * k, bf: (.2 - .1 * sin(w)) * k, az: (.62 + .12 * cos(w)) * k, bz: (.62 - .12 * cos(w)) * k, hp: .12 * k, hf: -.03 * k, joyful: plateau(u, .2, .3, .7, .8), mouth: .6 * k, ear: .5 * k - .3 * g, tailZ: .5 * k, tail: .6 * sin(t * 7) * k, star: 0, gz: .1 * g };
      }
    },
    /* ───────────── Quirks and reactions added in version 8 ───────────── */
    hunt: {
      n: 'Hunt with its tongue', d: 2.7, viewOf: .16, fx: 'littleFly', p: (t, u, D) => {
        const k = plateau(u, .02, .1, .84, .95), a = plateau(u, .34, .42, .46, .52), l = plateau(u, .48, .515, .54, .6), c = plateau(u, .58, .62, .76, .84), f = plateau(u, .74, .82, .95, 1), w = sin(t * 19);
        return pose(seated(D, .5 * k), { z: -.04 * a, hp: .16 * k - .06 * a + .04 * l, hy: .16 * sin(t * 5) * k * (1 - a), hf: -.03 * a + .06 * l, lar: l, lax: .82, laz: .3, mouth: .9 * l + .12 * c * (.5 + .5 * w), eye: -.9 * plateau(u, .6, .64, .68, .74), mx: .5 * sin(t * 5) * k, my: .5 * k, gesture: f + .4 * c, joyful: f, blush: .5 * f, hr: .06 * w * c });
      }
    },
    hamsterWheel: { n: 'Run on its wheel', d: 3.6, loop: 1, viewOf: .1, rea: 1, fx: 'wheel', p: (t, u, D, M) => { const o = gait(D, u * 13, .74, 1, 0, M.quick ? null : M); return { ...o, z: (o.z ?? D.z) + .03, hy: .1 * sin(u * TAU), hp: (o.hp || 0) + .06, joyful: 0, mouth: .35 + .1 * sin(u * TAU * 8), gesture: 1, ear: -.4, star: 0, eye: blink(t, 1.3) }; } },
    cheekStuff: {
      n: 'Stuff its cheeks', d: 2.7, rea: 1, viewOf: .3, ob: 'mouthful', p: (t, u, D) => {
        const m = plateau(u, 0, .08, .28, .38), g = plateau(u, .28, .38, .64, .74), c = plateau(u, .4, .44, .64, .68), f = plateau(u, .7, .78, .97, 1), w = sin(t * 30);
        return pose(seated(D, 1), { hp: .4 * m - .14 * g + .02 * w * c, af: .15 * g, bf: .15 * g, az: (.3 + .02 * w * c) * g, bz: (.3 - .02 * w * c) * g, as: .09 * g, bs: -.09 * g, mouth: .25 * m + .5 * c * (.5 + .5 * w), fright: .5 * m, browZ: m, cheekPuff: smooth((u - .4) / .26), joyful: f, blush: f, gesture: f, hr: .1 * sin(t * 7) * f, ear: .4 * m + .08 * w * c, tail: sin(t * 14) * f });
      }
    },
    pouch: {
      n: 'Show off its baby', d: 3.6, viewOf: .4, fx: 'hearts', p: (t, u, D) => {
        const e = plateau(u, .08, .2, .86, .97), m = plateau(u, .34, .46, .78, .88), s = plateau(u, .2, .26, .3, .36), f = plateau(u, .5, .58, .8, .9);
        return pose(seated(D, .1), { young: e * (.82 + .18 * abs(sin(t * 5))), babyY: .6 * sin(t * 3.1) * (1 - m), hp: -.42 * m + .1 * s, hz: .06 * e, hf: .05 * m, hr: .16 * f * sin(t * 3), fright: .4 * s, browZ: s, joyful: f, blush: m, gesture: 1, as: -.26 * e, bs: .26 * e, af: -.02 * e, bf: -.02 * e, az: .14 * e, bz: .14 * e, pitch: .16 * e, ear: .3 * s - .1 * m, tail: .3 * sin(t * 4) });
      }
    },
    pouchStuff: {
      n: 'Tuck it in the pouch', d: 2.1, rea: 1, viewOf: .37, ob: 'toPouch', p: (t, u, D) => {
        const a = plateau(u, 0, .12, .3, .44), g = plateau(u, .34, .46, .56, .66), p = plateau(u, .6, .68, .8, .9), f = plateau(u, .62, .72, .95, 1), w = abs(sin(t * 15));
        return pose(seated(D, .5), { af: .22 * a + .08 * g + .07 * p, bf: .22 * a + .08 * g + .07 * p, az: .42 * a + .1 * g + .13 * p + .05 * w * p, bz: .42 * a + .1 * g + .13 * p, as: .03, bs: -.03, hp: -.08 * a - .42 * g - .15 * p, young: .5 * plateau(u, .66, .74, .86, .95), brow: .4 * a, joyful: f, gesture: f, blush: f, ear: .3 * a, tail: .5 * sin(t * 9) * f });
      }
    },
    float: {
      n: 'Float on its back', d: 5, viewOf: .1, fx: 'pond', ob: 'clam', p: (t, u, D) => {
        const k = plateau(u, .02, .16, .88, 1), g = plateau(u, .26, .3, .56, .6), w = max(0, sin(t * 15)) ** 2, ab = plateau(u, .6, .64, .84, .88);
        return { ...bellyUp(D, k, t), az: lerp(0, .13 - .05 * w * g, k), bz: lerp(0, .12 + .14 * w * g, k), eye: 1 - .1 * k, my: -.3 * g, joyful: ab, mouth: .5 * plateau(u, .6, .63, .7, .78), star: 0, blush: .7 * k, gesture: k };
      }
    },
    floatNap: { n: 'Nap afloat', d: 4.8, loop: 1, viewOf: .1, fx: 'pond', p: (t, u, D) => ({ ...bellyUp(D, 1, u * TAU / 1.4), az: .1, bz: .1, eye: 0, resp: 1 + sin(u * TAU * 2), gesture: 1, ear: -.2 }) },
    hang: {
      n: 'Hang around', d: 5, viewOf: .13, fx: 'branch', p: (t, u, D) => { const k = plateau(u, .02, .16, .88, 1), b = plateau(u, .46, .56, .64, .74); return { ...hanging(D, k, t), mouth: b, eye: 1 - .5 * k - .5 * b, hp: .06 * k + .16 * b, joyful: plateau(u, .2, .28, .4, .46), resp: k + sin(t * 1.6) * k }; }
    },
    hanging: { n: 'Hang from the mouse', d: 6, loop: 1, viewOf: .13, p: (t, u, D) => { const b = plateau(u, .62, .7, .76, .84); return { ...hanging(D, 1, t), mouth: b, eye: (.55 - .55 * b) * blink(t, 1.7), hp: .06 + .14 * b, joyful: plateau(u, .1, .16, .3, .36), resp: 1 + sin(t * 1.6) }; } },
    nap: { n: 'Nap on the way', d: 3, rea: 1, fx: 'zzz', p: (t, u, D) => { const k = plateau(u, 0, .2, .82, 1), e = lying(D, k), s = plateau(u, .8, .85, .88, .96); return { ...e, eye: 1 - k, resp: (1.5 + sin(t * 4)) * k, hz: e.hz + .012 * sin(t * 4) * k, hr: .1 * k, fright: .7 * s, browZ: s, ear: -.3 * k }; } },
    fruit: {
      n: 'Toss a fruit and catch it', d: 2.8, viewOf: .2, ob: 'littleFruit', p: (t, u, D) => {
        const a = plateau(u, .0, .1, .16, .24), l = plateau(u, .24, .3, .32, .4), m = plateau(u, .34, .42, .56, .62), c = plateau(u, .57, .6, .62, .7), g = plateau(u, .62, .68, .72, .8), f = plateau(u, .76, .84, .96, 1);
        return { z: D.z - .05 * a + .06 * l - .05 * c, pitch: -.6 * a + .25 * m, hp: -.62 * a + .5 * l + .75 * m + .4 * g - .1 * c, hf: .04 * a, mouth: .35 * a + .9 * plateau(u, .26, .3, .54, .585), my: m, joyful: f, gesture: f, hz: .02 * sin(t * 26) * g, tail: .6 * sin(t * 13) * f, as: -.08 * l - .12 * f, bs: .08 * l + .12 * f, az: .12 * l + .14 * f * abs(sin(t * 13)), bz: .12 * l + .14 * f * abs(sin(t * 13)), ear: .2 * f };
      }
    },
    bring: {
      n: 'Bring a download in its beak', d: 2.8, rea: 1, viewOf: .2, ob: 'delivery', p: (t, u, D, M) => {
        const v = 1 - smooth((u - .08) / .34), b = plateau(u, .4, .45, .46, .56), s = plateau(u, .5, .56, .6, .66), f = plateau(u, .64, .72, .95, 1), o = v > .01 ? slide(D, M, { z: D.z }, clamp(v * 3, 0, 1), t * 1.7) : { z: D.z };
        return pose(o, { z: 1.0 * v - (clamp(v * 3, 0, 1)) * .3 - .07 * b, hp: -.1 * v - .3 * s, mouth: .8 * s - (o.mouth || 0) + .4 * f, joyful: f, gesture: f, pitch: 0, tail: .7 * sin(t * 13) * f, as: -.1 * f, bs: .1 * f, az: .15 * f * abs(sin(t * 12)), bz: .15 * f * abs(sin(t * 12)), hr: .1 * f * sin(t * 7) });
      }
    },
    ants: {
      n: 'Slurp up ants', d: 3.6, viewOf: .14, fx: 'ants', p: (t, u, D) => {
        const k = plateau(u, .02, .14, .8, .92), f = plateau(u, .84, .9, .97, 1), l = k * step01(.16, .2, u) * (1 - step01(.74, .78, u)) * max(0, sin(t * 13)); return { z: D.z - .06 * k, pitch: -.18 * k, hp: -.36 * k + .08 * f, hz: -.13 * k, hf: .04 * k + .01 * sin(t * 26) * k, hy: .1 * sin(t * 2.2) * k, lar: l, lax: .26, laz: -.03, mouth: .2 * l, my: -.7 * k, joyful: f, gesture: f, tail: .5 * sin(t * 4), tailZ: .35 * k, ear: .2 * l, resp: 1.2 * f };
      }
    },
    vacuum: {
      n: 'Slurp up what you deleted', d: 2.4, rea: 1, viewOf: .14, ob: 'vacuumed', p: (t, u, D) => {
        const k = plateau(u, .02, .12, .58, .68), p = plateau(u, .62, .68, .72, .8), f = plateau(u, .76, .84, .96, 1), j = sin(t * 60) * k; return { z: D.z - .03 * k + .03 * p, pitch: -.08 * k + .06 * p, x: -.05 * k, hp: -.14 * k + .3 * p, hf: .05 * k + .006 * j, hz: -.04 * k, mouth: .5 * k + .7 * plateau(u, .74, .78, .8, .86), resp: 4.5 * smooth((u - .2) / .4) * (1 - smooth((u - .74) / .12)), brow: .6 * k, eye: 1 - .3 * k, joyful: f, blush: p + f, gesture: f, ear: .4 * k + .08 * j, tailZ: .6 * k + .2 * f, tail: .5 * sin(t * 12) * f, gx: .004 * j };
      }
    },
    slurp: { n: 'Slurp up letters', d: .4, loop: 1, rea: 1, viewOf: .14, ob: 'glyphs', p: (t, u, D) => { const s = sin(u * TAU); return pose(seated(D, .8), { hp: -.3 + .05 * s, hf: .03 + .02 * s, lar: .8 * max(0, s), lax: .2, laz: -.05, mouth: .2, brow: .5, ear: .15 * s, tail: .4 * s, resp: 1.5, my: -.5 }); } },
    swing: {
      n: 'Swing from its tail', d: 4.6, viewOf: .1, fx: 'vine', p: (t, u, D) => {
        const k = plateau(u, .02, .14, .88, 1), w = sin((t - .6) * 3.3) * plateau(u, .1, .24, .78, .9), f = plateau(u, .22, .3, .8, .86); return { hangAmt: k, pitch: (-1.32 + .42 * w) * k, x: .34 * w * k - .02 * k, z: lerp(D.z, .82 + .1 * w * w, k), pl: k, hl: .55 * k, hp: .5 * k, af: (.2 + .1 * sin(t * 6)) * k, bf: (.2 - .1 * sin(t * 6)) * k, az: .05 * k, bz: .05 * k, as: -.12 * k, bs: .12 * k, cf: .02 * k, df: -.02 * k, cz: .12 * k, dz: .16 * k, joyful: f, mouth: .6 * f, blush: f, ear: -.6 * w, hat: 1, tailZ: .3 * k };
      }
    },
    bowling: {
      n: 'Go bowling', d: 3.7, viewOf: .05, fx: 'pins', p: (t, u, D) => {
        const k = plateau(u, .1, .2, .74, .86), a = smooth((u - .2) / .08), v = clamp((u - .28) / .17, 0, 1), r = smooth((u - .52) / .2), x = -.24 * a * (1 - v) + 1.02 * v ** 1.5 * (1 - r) - .0, f = plateau(u, .84, .9, .97, 1), s = plateau(u, 0, .04, .08, .14);
        return { orb: k, x, pitch: -x / (D.rm * 1.16) * 1.0, z: lerp(D.z, D.rm * 1.18, k) - .04 * s, pl: k, hl: k, hp: -1.05 * k + .1 * f, hf: -.05 * k, eye: 1 - k, hat: 1 - k, ear: -.5 * k + .3 * f, joyful: f, gesture: f, mouth: .5 * f, tail: .8 * sin(t * 15) * f, brow: s };
      }
    },
    ambush: {
      n: 'Ambush', d: 3.1, viewOf: .12, p: (t, u, D) => {
        const k = plateau(u, 0, .12, .4, .46), m = plateau(u, .2, .26, .38, .42) * sin(t * 26), v = clamp((u - .43) / .15, 0, 1), h = 4 * v * (1 - v) * .52, c = plateau(u, .57, .6, .72, .84), f = plateau(u, .66, .74, .9, .97), x = .55 * smooth(v) * (1 - smooth((u - .8) / .18));
        return { x, z: D.z - .17 * k - .12 * c + h, pitch: -.1 * k + .55 * sin(v * TAU) * (v > 0 && v < 1 ? 1 : 0) - .2 * c, af: .15 * k + .28 * h + .12 * c, bf: .15 * k + .28 * h + .12 * c, cf: .04 * k - .26 * h, df: .04 * k - .26 * h, az: h * 1.1, bz: h * 1.1, cz: h * .8, dz: h * .8, y: .025 * m, roll: .08 * m, hz: -.07 * k, hp: .12 * k + .1 * c, hf: .06 * k, eye: 1 - .15 * k, brow: .7 * k + .5 * h, fright: 0, mouth: 1.6 * h, ear: -.3 * k - .6 * h, tail: .25 * sin(t * 9) * k + 1.1 * m, tailZ: -.5 * k + h, joyful: f, gesture: f };
      }
    },
    camouflage: {
      n: 'Change color', d: 5, viewOf: .16, p: (t, u, D) => {
        const k = plateau(u, .02, .1, .92, 1), i = plateau(u, .54, .66, .84, .92), f = plateau(u, .88, .92, .97, 1); return { z: D.z - .02 * k + .006 * sin(t * 5), x: .012 * sin(t * 4.2) * k, tone: 3 * smooth((u - .06) / .44) * (1 - step01(.54, .66, u) * .0), invis: i, hy: .14 * sin(t * 2) * k * (1 - i), hr: .1 * sin(t * 2.6) * k * (1 - i), gesture: k, eye: 1, browZ: f, joyful: f, tailZ: .3 * k, tail: .4 * sin(t * 2.4) };
      }
    },
    multitask: {
      n: 'Eight things at once', d: 5, viewOf: .5, ob: 'eight', p: (t, u, D) => {
        const k = plateau(u, .02, .16, .86, .98), f = plateau(u, .7, .76, .92, .98); return { ten: k, z: D.z + .02 * sin(t * 6) * k, hy: .3 * sin(t * 2.4) * k * (1 - f), hr: .07 * sin(t * 3.2) * k, mx: .9 * sin(t * 5.1) * k * (1 - f), my: .4 * cos(t * 4.3) * k, hp: .05 * k, sweat: k * (1 - f), tongue: k * (1 - f), brow: .4 * k * (1 - f), joyful: f, gesture: f, mouth: .4 * f, resp: k };
      }
    },
    ink: {
      n: 'Squirt ink', d: 2, rea: 1, fx: 'ink', p: (t, u, D) => { const v = clamp((u - .04) / .26, 0, 1), h = sin(v * PI) * .4, k = plateau(u, 0, .05, .6, .8), b = plateau(u, .02, .24, .72, 1), s = plateau(u, .7, .78, .94, 1), j = sin(t * 60) * plateau(u, .3, .34, .5, .6); return { z: D.z + h, x: -.3 * b + .008 * j, az: h, bz: h, cz: h * .8, dz: h * .8, af: .2 * h, bf: .2 * h, fright: k, browZ: k, mouth: .5 * k, blush: s, gesture: .5 * s, eye: 1 - .3 * s, hp: .1 * h - .06 * s, roll: .03 * j, brow: -.6 * s }; }
    },
    typeKeys8: {
      n: 'Type with lots of arms', d: .5, loop: 1, rea: 1, ob: 'laptop', p: (t, u, D, M, x) => { const g = f => max(0, sin(f * TAU)), v = x && x.hurry || 0; return { z: D.z - .02, af: .14, bf: .14, as: .1, bs: -.1, az: .1 + (.17 + .1 * v) * g(u), bz: .1 + (.17 + .1 * v) * g(u + .5), hp: -.16 + .03 * sin(u * TAU * 2), hy: .07 * sin(u * TAU), hr: (.03 + .04 * v) * sin(u * TAU), brow: .35 + .5 * v, tongue: 1 - v, sweat: v, my: -.6 }; }
    },
    shortArms: {
      n: 'Try to reach', d: 3.8, viewOf: .1, ob: 'far', p: (t, u, D) => {
        const a = plateau(u, .04, .12, .3, .36), b = plateau(u, .36, .42, .5, .56), k = max(a, b), w = sin(t * 26), s = plateau(u, .54, .6, .66, .72), l = plateau(u, .7, .76, .79, .86), f = plateau(u, .84, .9, .97, 1), c = plateau(u, .8, .84, .92, .96);
        return { z: D.z - .03 * k - .06 * l, x: .05 * b + .1 * l, pitch: -.22 * k - .3 * l, af: .4 * k, bf: .4 * k, az: (.32 + .07 * w) * k, bz: (.32 - .07 * w) * k, hp: .12 * k - .22 * s - .5 * l, hf: -.04 * k + .28 * l, hz: -.12 * l, brow: .8 * a + .9 * b - .9 * s, sweat: b + .5 * s, tongue: b, gesture: -.6 * s + f, mouth: .9 * plateau(u, .7, .75, .78, .81) + .25 * c * (.5 + .5 * w), joyful: f, blush: f, ear: 0, tail: .5 * w * b + .7 * sin(t * 12) * f, tailZ: .3 * k - .3 * s, my: -.4 * k };
      }
    },
    /* ───────────── Gestures ─────────────
     * What it does at random when left in peace. x.s says it was already sitting. */
    paw: {
      n: 'Give a paw', d: 2.6, hand: 1, viewOf: .36, trick: 1, p: (t, u, D) => { const k = plateau(u, .08, .24, .78, .94), w = sin(t * 9) * plateau(u, .3, .4, .62, .74); return pose(seated(D, plateau(u, 0, .16, .86, 1)), { bf: .4 * k, bz: (.6 + .09 * w) * k, bs: .05 * k, hr: .14 * k, hp: .1 * k, joyful: plateau(u, .34, .42, .76, .84), gesture: k, ear: .3 * k, tail: sin(t * 13) * k, pitch: .02 * w }); }
    },
    spin: {
      n: 'Spin around', d: 1.9, trick: 1, p: (t, u, D) => { const e = smooth(clamp((u - .1) / .66, 0, 1)), k = plateau(u, .06, .16, .7, .8), s = x => max(0, sin((e * 4 + x) * TAU)) * .1 * k; return { yaw: TAU * e, z: D.z + .035 * abs(sin(e * 4 * TAU)) * k, az: s(0), dz: s(0), bz: s(.5), cz: s(.5), hy: .3 * k, cy: .18 * k, roll: .08 * k, tailZ: .5 * k, tail: .6 * k, ear: -.3 * k, joyful: plateau(u, .74, .82, .94, 1), mouth: .4 * k, as: .04 * k, bs: -.04 * k }; }
    },
    kiss: {
      n: 'Blow a kiss', d: 2.4, hand: 1, viewOf: .4, trick: 1, fx: 'kiss', p: (t, u, D) => { const a = plateau(u, .08, .22, .34, .46), b = plateau(u, .36, .5, .8, .95), al = D.rb * .5 + D.hu; return pose(seated(D, plateau(u, 0, .14, .88, 1)), { bf: (.12 * a + .34 * b), bz: (.36 + al) * a + (.5 + al * .5) * b, bs: -.16 * a + .02 * b, hp: -.1 * a + .1 * b, hr: .12 * b, joyful: max(a, b * .9), wink: 0, blush: max(a, b), gesture: b, tail: .7 * sin(t * 10) * b, ear: .3 * b }); }
    },
    balance: {
      n: 'Balance the ball', d: 3.4, viewOf: .3, trick: 1, ob: 'nose', p: (t, u, D) => { const k = plateau(u, .06, .18, .84, .95), w = sin(t * 3.4) * k, v = sin(t * 5.1 + 1) * k; return pose(seated(D, plateau(u, 0, .14, .88, 1)), { hp: (D.foot ? .75 : .98) * k + .04 * v, hr: .08 * w, hy: .1 * w, roll: .04 * w, x: .02 * w, af: .02 * k, my: .9 * k, tail: .5 * v, tailZ: .3 * k, ear: -.2 * k, tongue: k * .8, joyful: plateau(u, .88, .93, .97, 1) }); }
    },
    backflip: {
      n: 'Backflip', d: 1.5, trick: 1, p: (t, u, D) => { const ag = plateau(u, 0, .16, .2, .3), v = clamp((u - .22) / .46, 0, 1), h = 4 * v * (1 - v), e = smooth(v), falls = plateau(u, .66, .74, .78, .92), g = plateau(v, .04, .2, .8, .98); return { z: D.z - .13 * ag - .11 * falls + 1.02 * h, pitch: TAU * e + .16 * ag, hl: g, pl: g, az: .12 * g, bz: .12 * g, cz: .1 * g, dz: .1 * g, af: -.1 * g, bf: -.1 * g, cf: .1 * g, df: .1 * g, eye: 1 - .6 * g, ear: .6 * h - .4 * falls, tailZ: .5 * g, mouth: .7 * g, joyful: plateau(u, .74, .82, .94, 1), gz: 0 }; }
    },
    growUp: {
      n: 'Grow', d: 2.9, viewOf: .34, fx: 'sparkles', p: (t, u, D) => { const a = plateau(u, .02, .14, .24, .32), j = sin(t * 60) * plateau(u, .1, .16, .26, .31), v = clamp((u - .31) / .26, 0, 1), h = sin(v * PI) ** 1.2 * .5, f = plateau(u, .54, .64, .92, 1); return { z: D.z - .15 * a + h - .06 * plateau(u, .56, .6, .62, .7), x: .012 * j, roll: .02 * j, eye: 1 - a, az: h * .8, bz: h * .8, cz: h * .7, dz: h * .7, pitch: .12 * sin(v * TAU), ear: .5 * h - .5 * a, star: f * .95, mouth: .55 * f + .5 * h, tail: sin(t * 15) * f, tailZ: .4 * f, hp: .1 * f, resp: 1.5 * f, blush: f }; }
    },
    tiltHead: {
      n: 'Tilt its head', d: 1.9, viewOf: .27, p: (t, u, D, M, x) => { const a = plateau(u, .02, .1, .4, .48), b = plateau(u, .46, .56, .86, .97); return pose(x && x.s ? seated(D, 1) : { z: D.z }, { hr: .36 * a - .34 * b, hy: .1 * a - .1 * b, hp: .05 * (a + b), browZ: .8 * max(a, b), ear: .35 * a + .2 * b, flick: .6 * plateau(u, .1, .13, .15, .2), fright: .12 * max(a, b), tail: .3 * sin(t * 5), my: .3 }); }
    },
    sniff: {
      n: 'Sniff the floor', d: 2.7, viewOf: .16, p: (t, u, D) => {
        const k = plateau(u, 0, .16, .8, 1), s = max(0, sin(t * 3.4)) * sin(t * 44), y = sin(t * 2.4), aj = D.foot ? .5 : 1; return { z: D.z - .05 * k, pitch: -.16 * k * aj, x: .03 * k + .02 * y * k, hp: -.42 * k, hz: -(D.foot ? .1 : clamp(D.hu + D.hz - .1, .1, .4)) * k + .008 * s * k, hf: (D.foot ? .1 : .16) * k + .012 * s * k, hy: .32 * y * k, my: -.8 * k, eye: 1 - .25 * k, ear: .15 * k + .1 * s * k, tail: .5 * sin(t * 7) * k, tailZ: .45 * k };
      }
    },
    housefly: {
      n: 'Chase a fly', d: 3.6, viewOf: .24, fx: 'housefly', p: (t, u, D, M, x) => {
        const q = fly(u), k = plateau(u, .02, .1, .84, .95), a = plateau(u, .54, .6, .62, .67), g = plateau(u, .64, .69, .71, .8), f = plateau(u, .8, .86, .95, 1), h = .16 * plateau(u, .64, .69, .7, .77), base = x && x.s ? seated(D, 1 - plateau(u, .56, .64, .78, .9)) : { z: D.z };
        return pose(base, { z: h - .07 * a, hy: -.62 * q[0] * k, hp: (.12 - .42 * q[1]) * k, mx: -q[0] * k, my: -q[1] * k, bf: .26 * g, bz: .85 * g, af: .1 * g, az: .3 * g, pitch: .2 * g - .1 * a, cz: h * .6, dz: h * .6, fright: .25 * k * (1 - f), browZ: .5 * k, ear: .45 * k - .3 * a, tail: a * sin(t * 30) + .3 * sin(t * 4), tailZ: .3 * k, brow: .6 * a - .6 * f, gesture: -.5 * f, hr: .14 * f });
      }
    },
    lick: {
      n: 'Wash its face', d: 3.4, viewOf: .28, p: (t, u, D) => {
        const k = plateau(u, 0, .1, .88, 1), l = plateau(u, .1, .16, .4, .48), r = plateau(u, .46, .54, .82, .9), w = sin(t * 13), v = sin(t * 9); return pose(seated(D, 1), { bf: .14 * k + .02 * v * r, bz: (.44 + .05 * w * l + (.13 + .11 * v) * r) * k, bs: (-.1 + .1 * r) * k, hp: -.2 * k + .05 * w * l - .05 * v * r, hr: -.16 * k + .1 * v * r, hy: .08 * k, eye: -.75 * k, tongue: l * max(0, w), ear: -.2 * r + .25 * v * r, tail: .4 * sin(t * 2.4), roll: -.02 * k });
      }
    },
    preen: {
      n: 'Preen its feathers', d: 3, viewOf: .26, p: (t, u, D) => { const k = plateau(u, 0, .14, .74, .86), s = sin(t * 30) * k, f = plateau(u, .84, .88, .95, 1); return pose(seated(D, .7), { hy: 1 * k, hp: -.5 * k + .06 * s, hr: .2 * k, hz: -.05 * k, bs: .14 * k, bz: .16 * k, eye: -.7 * k, mouth: .2 * k * (.5 + .5 * sin(t * 30)), roll: .02 * s + .1 * f * sin(t * 40), tail: f * sin(t * 40), ear: .4 * f }); }
    },
    scratch: {
      n: 'Scratch its ear', d: 2.6, viewOf: .24, p: (t, u, D) => { const k = plateau(u, 0, .16, .82, .97), w = sin(t * 46), on = plateau(u, .16, .22, .76, .82); return pose(seated(D, 1), { df: (D.ff + .12) * k + .03 * w * on, dz: (.5 + D.hu * .5 + .05 * w * on) * k, ds: (.24 - D.fs) * k, hr: .4 * k + .035 * w * on, hy: .12 * k, hp: -.06 * k, hz: -.04 * k, roll: -.12 * k, eye: -k, joyful: .0, gesture: .6 * on, ear: .5 * w * on, tongue: .7 * on, tail: .3 * w * on }); }
    },
    wallow: {
      n: 'Roll around', d: 3, viewOf: .2, p: (t, u, D) => {
        const k = plateau(u, .02, .2, .78, .97), w = sin(t * 9) * k, v = cos(t * 9) * k; return { roll: 1.9 * k + .32 * w, z: lerp(D.z, D.rm * .97, k), pl: k, hl: k, hr: -.4 * k + .2 * v, hp: .1 * k, af: .1 * v, bf: -.1 * v, cf: -.08 * v, df: .08 * v, az: (.16 + .1 * w) * k, bz: (.16 - .1 * w) * k, cz: (.1 - .06 * w) * k, dz: (.1 + .06 * w) * k, curve: .22 * v, joyful: k, mouth: .4 * k, tongue: k, ear: .4 * v, tail: v, hat: 1 - step01(0, .16, u) * (1 - step01(.86, .98, u)) };
      }
    },
    sneeze: {
      n: 'Sneeze', d: 2, viewOf: .22, fx: 'sneezeFx', p: (t, u, D, M, x) => { const a = plateau(u, .04, .16, .2, .26), b = plateau(u, .26, .42, .46, .5), c = plateau(u, .47, .5, .55, .68), s = plateau(u, .6, .66, .86, .97); return pose(x && x.s ? seated(D, 1) : { z: D.z }, { hp: .16 * a + .34 * b - .3 * c, hf: -.02 * a - .05 * b + .11 * c, hz: .02 * b - .05 * c, z: -.05 * c, eye: -.4 * a - .8 * b - 1 * c, mouth: .2 * a + .45 * b + .3 * c, resp: a + 2.5 * b, brow: -.6 * (a + b) + .3 * c, ear: .3 * b - .9 * c, fright: .6 * s, browZ: s, gz: .14 * c, tail: .5 * c, gx: .03 * c, x: -.03 * c, blush: .6 * s }); }
    },
    shakeOff: {
      n: 'Rest its paw', d: 2.3, rea: 1, hand: 1, p: (t, u, D) => { const k = plateau(u, 0, .1, .9, 1), s = sin(t * 34) * plateau(u, .1, .16, .44, .52), r = sin(t * 9) * plateau(u, .5, .56, .86, .94); return pose(seated(D, 1), { bf: .16 * k, bz: (.5 + .05 * s) * k, bs: (.14 + .09 * s) * k, hp: .1 * k + .03 * r, hr: .08 * k, eye: -.35 * k, brow: -.8 * k, mouth: (.3 + .12 * r) * k, tongue: .7 * k, sweat: k, resp: (1 + r) * k, blush: .5 * k, ear: -.4 * k, tailZ: -.2 * k }); }
    },
    coffee: {
      n: 'Take a break', d: 5.2, rea: 1, viewOf: .27, ob: 'mug', p: (t, u, D) => {
        const k = plateau(u, 0, .08, .9, .98), b = max(plateau(u, .2, .27, .34, .4), plateau(u, .54, .61, .68, .74)), a = plateau(u, .4, .44, .5, .54) + plateau(u, .74, .78, .88, .94); return pose(seated(D, 1), { af: .17 * k - .02 * b, bf: .17 * k - .02 * b, az: (.27 + .2 * b) * k, bz: (.27 + .2 * b) * k, as: .11 * k, bs: -.11 * k, hp: -.1 * k + .2 * b + .05 * a, eye: -.2 * k - .7 * b, joyful: clamp(a, 0, 1), blush: .8 * k, gesture: k, resp: 1.8 * a, ear: -.15 * k, tail: .35 * sin(t * 2.6), hr: .09 * sin(t * 1.4) * k, roll: .025 * sin(t * 1.4) * k });
      }
    },
    /* ───────────── Reactions ─────────────
     * What happens on the computer, told with the body. `ob` is the object it uses and `rea` says
     * it plays on the spot. The last argument carries details: how fast you type, what was created… */
    typeOn: {
      n: 'Type', d: .5, loop: 1, rea: 1, ob: 'laptop', p: (t, u, D, M, x) => {
        const g = f => max(0, sin(f * TAU)), v = x && x.hurry || 0;
        return pose(seated(D, 1), { af: .17, bf: .17, as: .07, bs: -.07, az: .13 + (.15 + .1 * v) * g(u), bz: .13 + (.15 + .1 * v) * g(u + .5), hp: -.24 + .03 * sin(u * TAU * 2), hy: .05 * sin(u * TAU), hr: (.03 + .04 * v) * sin(u * TAU), ear: .1 - .3 * v, brow: .35 + .6 * v, tongue: 1 - v, sweat: v, tail: .4 * sin(t * 5) });
      }
    },
    erase: {
      n: 'Erase', d: .36, loop: 1, rea: 1, ob: 'eraser', p: (t, u, D) => { const s = sin(u * TAU); return pose(seated(D, 1), { af: .23 + .07 * s, bf: .23 + .07 * s, as: .12, bs: -.12, az: .12, bz: .12, pitch: -.1, hp: -.16, hy: .1 * s, roll: .03 * s, brow: .7, gesture: -.4, ear: .12 * s, tail: .5 * s }); }
    },
    toss: {
      n: 'Throw in the trash', d: 2.1, rea: 1, ob: 'toss', p: (t, u, D) => {
        const a = plateau(u, 0, .06, .34, .42), c = plateau(u, .36, .44, .46, .54), l = plateau(u, .46, .52, .58, .7), f = plateau(u, .74, .82, .97, 1), w = sin(t * 27);
        return pose(seated(D, 1), { af: .14 * a, bf: .14 * a - .08 * c + .36 * l, az: (.33 + .035 * w) * a, bz: (.33 - .035 * w) * a + .66 * c + .5 * l, as: .12 * a, bs: -.12 * a, hp: -.18 * a + .16 * l, hr: .03 * w * a, pitch: .1 * c - .12 * l, brow: .8 * a + .4 * c, gesture: f - .4 * a, joyful: f, ear: .4 * l + .2 * f, tail: .6 * sin(t * 12) * f, tailZ: .5 * f });
      }
    },
    emptyTrash: {
      n: 'Empty the trash', d: 2.2, rea: 1, ob: 'emptyTrash', p: (t, u, D) => {
        const k = plateau(u, .02, .2, .74, .88), s = plateau(u, .28, .34, .66, .72), f = plateau(u, .8, .88, .97, 1), w = sin(t * 24);
        return pose(standing(D, k), { af: .16 * k, bf: .16 * k, az: (.5 + .05 * w * s) * k, bz: (.5 + .05 * w * s) * k, as: .02, bs: -.02, roll: .05 * w * s, hp: -.2 * k, brow: .7 * k, eye: -.35 * s, joyful: f, gesture: f, hr: .12 * f, ear: .3 * w * s });
      }
    },
    create: {
      n: 'Create something new', d: 1.9, rea: 1, ob: 'create', p: (t, u, D) => {
        const a = plateau(u, 0, .12, .16, .3), k = plateau(u, .18, .36, .8, .96), b = .02 * sin(t * 13) * k;
        return pose(standing(D, k), { z: -.1 * a + b, af: .1 * a - .02 * k, bf: .1 * a - .02 * k, az: .02 * a + 1.02 * k, bz: .02 * a + 1.02 * k, as: -.13 * k, bs: .13 * k, hp: -.2 * a + .16 * k, brow: .5 * a, joyful: plateau(u, .3, .4, .86, .96), mouth: .5 * k, gesture: k, ear: .5 * k, tail: .8 * sin(t * 14) * k, tailZ: .5 * k });
      }
    },
    receive: {
      n: 'Catch a download', d: 2.5, rea: 1, ob: 'parcel', p: (t, u, D) => {
        const m = plateau(u, 0, .1, .44, .54), b = plateau(u, .36, .5, .9, 1), g = plateau(u, .53, .57, .58, .7), f = plateau(u, .64, .72, .94, 1);
        return pose(seated(D, 1), { z: -.06 * g, hp: .5 * m - .2 * g - .06 * f, af: .1 * b, bf: .1 * b, az: (.62 - .22 * smooth((u - .5) / .12)) * b, bz: (.62 - .22 * smooth((u - .5) / .12)) * b, as: -.02 * b, bs: .02 * b, fright: .6 * m, browZ: m, mouth: .3 * m + .35 * f, joyful: f, gesture: f, ear: .5 * m - .3 * g + .2 * f, hr: .1 * sin(t * 7) * f, tail: .8 * sin(t * 13) * (f + .4 * m) });
      }
    },
    copy: {
      n: 'Copy', d: 1.35, rea: 1, ob: 'copyOf', p: (t, u, D) => {
        const p = plateau(u, .1, .26, .3, .46), f = plateau(u, .42, .54, .92, 1); return pose(seated(D, 1), { af: .36 * p, az: .4 * p, pitch: -.04 * p, hp: -.12 * (1 - f), hr: -.08 * f, brow: .4 * (1 - f), joyful: f, gesture: f, ear: .3 * p, tail: .6 * sin(t * 12) * f });
      }
    },
    cut: {
      n: 'Cut', d: 1.35, rea: 1, ob: 'scissors', p: (t, u, D) => { const k = plateau(u, 0, .12, .8, 1), c = abs(sin(clamp((u - .12) / .6, 0, 1) * PI * 3)); return pose(seated(D, 1), { af: .2 * k, bf: .2 * k, az: (.26 + .05 * c) * k, bz: (.26 - .05 * c) * k, as: .1 * k, bs: -.1 * k, hp: -.18 * k, brow: .6 * k, tongue: k, ear: .2 * c * k }); }
    },
    paste: {
      n: 'Paste', d: 1.25, rea: 1, ob: 'note', p: (t, u, D) => {
        const k = plateau(u, .02, .24, .3, .44), g = plateau(u, .38, .44, .62, .8), f = plateau(u, .6, .7, .94, 1), q = standing(D, k);
        return pose(q, { z: -.1 * g, pitch: -.2 * g, af: .02 * k + .26 * g, bf: .02 * k + .26 * g, az: .78 * k + .02 * g, bz: .78 * k + .02 * g, hp: .14 * k - .12 * g, brow: .9 * k + .5 * g, mouth: .3 * k, joyful: f, gesture: f, ear: .6 * k - .5 * g, tailZ: .5 * g });
      }
    },
    undo: {
      n: 'Undo', d: 1.25, rea: 1, fx: 'spin', p: (t, u, D, M) => { const k = plateau(u, 0, .12, .84, 1), w = gait(D, -t * 3.4, .1, .4 * k, k, M); return pose(w, { yaw: -TAU * smooth(u), curve: -.25 * k, hy: -.4 * k, browZ: k, ear: .3 * k, eye: -.2 * k, gesture: .6 * k }); }
    },
    save: {
      n: 'Save', d: 1.7, rea: 1, ob: 'floppyDisk', p: (t, u, D) => {
        const k = plateau(u, .02, .16, .84, .98), a = plateau(u, .34, .46, .8, .92); return pose(seated(D, 1), { af: (.2 - .1 * a) * k, bf: (.2 - .1 * a) * k, az: (.32 - .04 * a) * k, bz: (.32 - .04 * a) * k, as: .06 * k, bs: -.06 * k, hp: -.2 * k + .08 * a, hr: .14 * sin(t * 6) * a, joyful: a, gesture: a, blush: a, brow: .3 * k * (1 - a), tail: .6 * sin(t * 12) * a });
      }
    },
    photo: {
      n: 'Pose for the screenshot', d: 1.7, rea: 1, hand: 1, ob: 'camera', p: (t, u, D) => {
        const k = plateau(u, .06, .24, .82, .98), f = plateau(u, .5, .53, .56, .68); return pose(seated(D, 1), { bf: .1 * k, bz: .9 * k, bs: .26 * k, hr: -.2 * k, hp: .06 * k, wink: k, gesture: k, tongue: .0, blush: .6 * k, ear: .3 * k + .3 * f, z: .02 * f, tail: .5 * sin(t * 10) * k });
      }
    },
    greet: { n: 'Say hello', d: 1.6, rea: 1, hand: 1, viewOf: .34, p: (t, u, D) => { const k = plateau(u, 0, .16, .82, 1), s = sin(t * 15); return pose(seated(D, 1), { bf: .1 * k, bz: .95 * k, bs: (.3 + .15 * s) * k, hr: .1 * k + .03 * s * k, hp: .08 * k, joyful: k, mouth: .45 * k, gesture: k, ear: .3 * k, tail: .8 * sin(t * 15 + 1) * k }); } },
    goodbye: { n: 'Say goodbye', d: 1.7, rea: 1, hand: 1, viewOf: .34, p: (t, u, D) => { const k = plateau(u, 0, .18, .82, 1), s = sin(t * 9); return pose(seated(D, 1), { bf: .1 * k, bz: .88 * k, bs: (.28 + .12 * s) * k, hr: .16 * k, hp: -.04 * k, brow: -.9 * k, gesture: -.5 * k, ear: -.4 * k, tailZ: -.2 * k }); } },
    plugIn: {
      n: 'Charge the battery', d: 1.9, rea: 1, ob: 'plug', fx: 'bolts', p: (t, u, D) => { const k = plateau(u, .26, .32, .66, .78), a = plateau(u, 0, .12, .26, .34), f = plateau(u, .7, .8, .95, 1), j = sin(t * 95); return pose(seated(D, 1), { af: .16 * a, bf: .16 * a, az: .26 * a + .3 * k, bz: .26 * a + .3 * k, as: .08 * a - .14 * k, bs: -.08 * a + .14 * k, x: .012 * j * k, roll: .03 * j * k, z: .04 * k, hr: .05 * sin(t * 83) * k, star: max(k, f * .9), browZ: k, mouth: .7 * k + .4 * f, ear: k * (.9 + .2 * j), tail: j * .3 * k + .8 * sin(t * 14) * f, tailZ: .9 * k + .4 * f }); }
    },
    tired: {
      n: 'Out of battery', d: 3.4, rea: 1, viewOf: .2, ob: 'battery', p: (t, u, D) => { const k = plateau(u, 0, .18, .86, 1), e = lying(D, k * .86), r = sin(t * 3.4); return pose(e, { hp: -.12 * k + .03 * r * k, hr: .12 * k, resp: (1 + r) * k, eye: -.62 * k, brow: -k, gesture: -k, mouth: .22 * k * (1 + r * .4), ear: -.7 * k, sweat: k, tail: -.2 }); }
    },
    usb: {
      n: 'Sniff a new device', d: 2, rea: 1, ob: 'usb', fx: 'question', p: (t, u, D) => { const k = plateau(u, 0, .14, .5, .6), f = plateau(u, .62, .7, .94, 1), s = sin(t * 26); return pose({ z: D.z - .05 * k, pitch: -.12 * k }, { hp: -.12 * k + .1 * f + .03 * s * k, hf: .09 * k + .02 * s * k, hr: .2 * k * sin(t * 3), browZ: k, fright: .25 * k, ear: .3 * k + .3 * f, joyful: f, mouth: .4 * f, gesture: f, tail: .3 * sin(t * 6) + .7 * sin(t * 15) * f, tailZ: .4 * k }); }
    },
    silence: { n: 'Keep quiet', d: 1.7, rea: 1, ob: 'speaker', p: (t, u, D) => { const k = plateau(u, 0, .16, .84, 1); return pose(seated(D, 1), { bf: .16 * k, bz: .56 * k, bs: -.16 * k, hp: -.06 * k, hr: .1 * k, eye: -.3 * k, browZ: k, gesture: -.15 * k, ear: -.5 * k }); } },
    search: {
      n: 'Search', d: 2.4, rea: 1, ob: 'magnifier', p: (t, u, D) => { const k = plateau(u, 0, .12, .86, 1), s = sin((u - .1) * TAU * 1.25); return pose({ z: D.z - .05 * k, pitch: -.1 * k }, { hy: .5 * s * k, hp: -.08 * k, hf: .05 * k, bf: .3 * k, bz: .5 * k, bs: (.02 + .1 * s) * k, brow: .5 * k, browZ: .3 * k, ear: .4 * k, tail: .5 * sin(t * 7), tailZ: .5 * k }); }
    },
    wait: {
      n: 'Wait', d: 3.2, loop: 1, rea: 1, ob: 'sand', p: (t, u, D) => { const g = max(0, sin(t * TAU / .4)) * plateau(u, .06, .12, .52, .58), s = plateau(u, .6, .7, .82, .92); return pose(seated(D, 1), { az: .09 * g, af: .05, eye: -.45 + .3 * s, hp: .04 + .16 * s, hr: .13, resp: 2 * s, mouth: .3 * plateau(u, .76, .8, .88, .94), brow: .3 * (1 - s) - .5 * s, gesture: -.5, ear: -.1 - .3 * s, tail: .5 * sin(t * TAU / .8) }); }
    },
    celebrate: {
      n: 'Celebrate', d: 2, rea: 1, fx: 'confetti', p: (t, u, D) => { const w = clamp((u - .06) / .76, 0, 1) * 3, f = w % 1, on = w > 0 && w < 3 ? 1 : 0, h = on * 4 * f * (1 - f) * .36, c = on * (1 - step01(0, .16, f) * step01(1, .84, f)), k = plateau(u, 0, .08, .92, 1); return { z: D.z + h - .08 * c, pitch: .34 * h * 2, af: .1 * h, bf: .1 * h, az: h * 1.9, bz: h * 1.9, as: -.3 * h, bs: .3 * h, cz: h * .8, dz: h * .8, star: k, mouth: .75 * k, ear: 1.3 * h - .3 * c, tail: sin(t * 17) * k, tailZ: .6 * k, gz: .22 * h, roll: .08 * sin(w * PI) * k }; }
    },
    getScared: {
      n: 'Get scared', d: 1.2, rea: 1, fx: 'exclaim', p: (t, u, D) => { const v = clamp((u - .04) / .34, 0, 1), h = sin(v * PI) * .34, k = plateau(u, 0, .06, .72, .98), b = plateau(u, .02, .3, .7, 1), j = sin(t * 60) * plateau(u, .38, .42, .6, .72); return { z: D.z + h - .05 * k * (v >= 1 ? 1 : 0), x: -.26 * b + .008 * j, az: h * 1.1, bz: h * 1.1, cz: h * .9, dz: h * .9, af: .14 * h, bf: .14 * h, cf: -.2 * h, df: -.2 * h, arch: .24 * k, fright: k, browZ: k, mouth: .55 * k, ear: 1.1 * k, tailZ: 1.1 * k, gz: .3 * h, roll: .02 * j }; }
    },
    think: {
      n: 'Think', d: 3.2, rea: 1, hand: 1, fx: 'idea', p: (t, u, D) => { const k = plateau(u, 0, .1, .62, .72), i = plateau(u, .66, .72, .94, 1); return pose(seated(D, 1), { bf: .13 * k, bz: .5 * k + .92 * i, bs: -.12 * k + .28 * i, hr: .17 * k, hp: .1 * k + .1 * i, hy: .22 * k * sin(t * 1.8), eye: -.22 * k, brow: .35 * k, browZ: i, fright: .3 * plateau(u, .66, .7, .74, .8), joyful: plateau(u, .76, .82, .94, 1), mouth: .5 * i, gesture: -.2 * k + i, ear: .1 * k + .6 * i, tail: .3 * sin(t * 2.4) * k + .7 * sin(t * 14) * i }); }
    },
    dance: {
      n: 'Listen to music', d: 1.04, loop: 1, rea: 1, ob: 'earphones', fx: 'notes', p: (t, u, D) => { const s = sin(u * TAU), b = abs(sin(u * TAU)); return { z: D.z - .045 * b + .02, roll: .09 * s, y: .035 * s, az: .1 * max(0, s), bz: .1 * max(0, -s), cz: .05 * max(0, -s), dz: .05 * max(0, s), hr: -.2 * s, hp: .08 - .1 * b, hz: -.02 * b, joyful: 1, gesture: 1, ear: -.2 + .16 * b, tail: s, tailZ: .35, gx: -.02 * s }; }
    },
    yawn: {
      n: 'Yawn', d: 2.7, rea: 1, p: (t, u, D) => { const k = plateau(u, .1, .36, .56, .74), f = plateau(u, 0, .12, .88, 1); return pose(seated(D, 1), { bf: .2 * k, bz: .5 * k, bs: -.05 * k, mouth: k, eye: -.4 * f - .6 * k, hp: .3 * k, hz: .02 * k, resp: 2 * k, ear: -.5 * k, brow: -.5 * f, cries: .8 * plateau(u, .5, .6, .8, .95), hr: .1 * k }); }
    },
    /* ───────────── Expressions ───────────── */
    happy: { n: 'Happy', d: 1.3, loop: 1, face: 1, p: (t, u, D) => ({ z: D.z + .035 * abs(sin(u * TAU)), joyful: 1, mouth: .55, gesture: 1, blush: .6, hp: .08, hr: .08 * sin(u * TAU), ear: .2 * abs(sin(u * TAU)), tail: sin(u * TAU * 2), tailZ: .4 }) },
    surprised: { n: 'Surprised', d: 2.4, loop: 1, face: 1, fx: 'exclaim', p: (t, u, D) => ({ z: D.z + .02 + .006 * sin(t * 9), fright: 1, browZ: 1, mouth: .5, hp: .08, hf: -.03, ear: .9, tailZ: .7, pitch: .05 }) },
    angry: { n: 'Angry', d: 1.2, loop: 1, face: 1, fx: 'anger', p: (t, u, D) => { const g = max(0, sin(u * TAU)) ** 2; return { z: D.z - .03, pitch: -.05, brow: 1, gesture: -1, eye: .72, hp: -.12, hf: .04, az: .14 * g, ear: -.65, tailZ: .7, tail: .7 * sin(t * 11), blush: .7, x: .006 * sin(t * 40) }; } },
    sad: { n: 'Sad', d: 3, loop: 1, face: 1, fx: 'cloud', p: (t, u, D) => pose(seated(D, 1), { brow: -1, gesture: -1, cries: 1, eye: -.25, hp: -.26 + .02 * sin(u * TAU), hr: .08, ear: -.8, resp: .6 + .6 * sin(u * TAU * 2), tailZ: -.2 }) },
    inLove: { n: 'In love', d: 2, loop: 1, face: 1, fx: 'hearts', p: (t, u, D) => pose(seated(D, 1), { love: 1, gesture: 1, blush: 1, hp: .1, hr: .16 * sin(u * TAU), roll: .05 * sin(u * TAU), tail: .7 * sin(u * TAU * 2), ear: .1 }) },
    proud: { n: 'Proud', d: 2.6, loop: 1, face: 1, fx: 'sparkles', p: (t, u, D) => pose(seated(D, 1), { eye: -1, gesture: 1, hp: .32 + .02 * sin(u * TAU), hf: -.02, resp: 1.6 + .5 * sin(u * TAU), blush: .4, ear: .25, tail: .5 * sin(u * TAU), browZ: .7 }) },
    cheeky: { n: 'Cheeky', d: 2.2, loop: 1, face: 1, p: (t, u, D) => ({ z: D.z - .02, wink: plateau(u, .06, .14, .86, .94), gesture: 1, tongue: plateau(u, .06, .14, .86, .94), hr: .2, hp: .04, ear: .1 * sin(u * TAU), tail: .7 * sin(u * TAU * 2), tailZ: .4, blush: .4 }) },
    scared: { n: 'Scared', d: 1.6, loop: 1, face: 1, p: (t, u, D) => { const j = sin(t * 55); return { z: D.z - .11, x: .008 * j, arch: .16, fright: .9, brow: -1, mouth: .22 + .04 * sin(t * 40), gesture: -1, hp: -.08, hz: -.03, hf: -.05, ear: -.9, tailZ: -1, sweat: 1, roll: .012 * j }; } },
    thoughtful: { n: 'Thoughtful', d: 3.4, loop: 1, face: 1, fx: 'dots', p: (t, u, D) => pose(seated(D, 1), { bf: .13, bz: .5, bs: -.12, hr: .17, hp: .1, hy: .2 * sin(u * TAU), eye: -.2, brow: .3, browZ: .2, gesture: -.15, tail: .3 * sin(u * TAU) }) },
    focused: { n: 'Focused', d: 2, loop: 1, face: 1, p: (t, u, D) => pose(seated(D, 1), { brow: .85, tongue: 1, eye: -.22, hp: -.12 + .02 * sin(u * TAU), hf: .03, ear: .25, tail: .25 * sin(u * TAU) }) },
    embarrassed: { n: 'Embarrassed', d: 2.6, loop: 1, face: 1, p: (t, u, D) => pose(seated(D, 1), { blush: 1, brow: -.7, gesture: .5, hy: .42 + .05 * sin(u * TAU), hp: -.14, hr: .14, eye: -.2, sweat: 1, ear: -.55, bf: .15, bz: .42, bs: -.02 }) },
    excited: { n: 'Excited', d: .8, loop: 1, face: 1, fx: 'sparkles', p: (t, u, D) => { const h = abs(sin(u * PI)) * .12; return { z: D.z + h, az: h * .8, bz: h * .8, cz: h * .5, dz: h * .5, star: 1, mouth: .7, gesture: 1, blush: .6, ear: 2.4 * h, tail: sin(t * 18), tailZ: .6, hp: .08 }; } },
    swim: {
      n: 'Swim' , d: 1.2, loop: 1, p: (t, u, D) => ({
        ...gait(D, u, .3, 1), hz: 0, cy: 0, y: 0, water: 1, z: D.z * .34 + .018 * sin(u * TAU), pitch: .1, roll: .05 * sin(u * TAU), hp: .1, hz: .02 * sin(u * TAU + 1), eye: .85, tail: sin(u * TAU) * .9, tailZ: -.2, ear: 0, mouth: 0
      })
    }
  };
  function littleHand(D, u, i, d) {
    const k = plateau(u, 0, .34, .5, 1), hits = smooth((u - .16) / .24), two = i && d;
    const f = (.24 + .36 * hits) * k, z = (.66 - .14 * hits) * k, pt = (two ? .5 : .32) * k;
    return {
      pitch: pt, x: (-D.L + D.L * cos(pt)) + .05 * hits * k, z: D.z + D.L * sin(pt) * .8, hp: .02 * k, hy: (i - d) * .12 * k, hr: (d - i) * .1 * k,
      af: i ? f : .02 * k, az: i ? z : 0, bf: d ? f : .02 * k, bz: d ? z : 0, as: -.09 * k * i, bs: .09 * k * d,
      joyful: two ? plateau(u, .14, .32, .66, .9) : 0, ear: .3 * k, gz: .08 * plateau(u, .2, .42, .44, .75), tailZ: .3 * k, mouth: two ? .5 * k : 0
    };
  }
  const otherHand = q => ({ ...q, af: q.bf, bf: q.af, az: q.bz, bz: q.az, as: -q.bs, bs: -q.as, hr: -q.hr }); // waves with the hand in view, whichever way it faces
  // where the fly is, around the head (−1…1): it comes, hovers and gets away
  function fly(u) { const e = step01(.66, .8, u); return [sin(u * 15) * .75 + .25 * sin(u * 41) + e * 2.6, -.35 + .4 * cos(u * 21) + .12 * sin(u * 53) - e * 1.6]; }
  const TRICK_NAMES = ['paw', 'spin', 'kiss', 'balance', 'backflip'], QUIRKS = Object.values(PETS).map(m => m.quirk), GESTURES = ['tiltHead', 'sniff', 'housefly', 'lick', 'preen', 'scratch', 'wallow', 'sneeze', 'eat', 'stretch', 'yawn'], IDLES = new Set([...QUIRKS, ...GESTURES, ...TRICK_NAMES]);
  /* What it does when something happens on the computer. The three apps and the web send these names. */
  const EVENTS = { delete: ['toss'], emptyTrash: ['emptyTrash'], create: ['create', { shownItem: 'leaf' }], folder: ['create', { shownItem: 'folder' }], download: ['receive'], copy: ['copy'], cut: ['cut'], paste: ['paste'], undo: ['undo'], save: ['save'], screenshot: ['photo'], open: ['greet'], close: ['goodbye'], power: ['plugIn'], battery: ['tired'], usb: ['usb'], silence: ['silence'], volume: ['yell'], search: ['search'], done: ['celebrate'], error: ['getScared'], night: ['yawn'], think: ['think'], food: ['eat'], restBreak: ['coffee'], streak: ['celebrate'] };
  function complete(D, q) { const P = base(D); for (const k in q) if (k in P) P[k] = q[k]; return P; }
  function poseFor(D, clip, t, M, x) {
    const c = CLIPS[clip], u = c.loop ? ((t / c.d) % 1 + 1) % 1 : clamp(t / c.d, 0, 1);
    return complete(D, c.p(u * c.d, u, D, M, x));
  }

  /* ───────────── Skeleton → parts ───────────── */
  const TAILS = {
    curly: { n: 7, seg: .075, sale: .72, height: .12, rises: .95, elevates: .6, shakes: .16, curve: .3, r: k => lerp(.075, .05, k) },
    fin: { n: 6, seg: .1, sale: .72, height: 0, rises: .05, elevates: .6, shakes: .22, curve: .02, r: k => lerp(.17, .035, k ** .8) },
    longer: { n: 9, seg: .082, sale: .82, height: .1, rises: .85, elevates: .5, shakes: .13, curve: k => k < .5 ? .1 : -.2, r: k => lerp(.062, .05, k) },
    bushy: { n: 7, seg: .092, sale: .8, height: .06, rises: .35, elevates: .7, shakes: .17, curve: .12, r: k => .05 + .115 * sin(PI * clamp(k * .86 + .06, 0, 1)) ** .8 },
    tailChase: { n: 3, seg: .06, sale: .95, height: -.06, rises: -.1, elevates: .5, shakes: .3, curve: .1, r: k => lerp(.06, .018, k) },
    duckling: { n: 3, seg: .06, sale: .9, height: 0, rises: .5, elevates: .5, shakes: .3, curve: .28, r: k => lerp(.115, .025, k) },
    mane: { n: 9, seg: .082, sale: .86, height: .12, rises: .5, elevates: .8, shakes: .14, curve: k => k < .35 ? -.42 : -.12, r: k => .062 + .07 * sin(PI * clamp(k * .9 + .08, 0, 1)) ** .8 * (k > .95 ? .4 : 1) },
    pompom: { n: 1, seg: .05, sale: .95, height: .06, rises: .4, elevates: .2, shakes: .2, curve: 0, r: () => .115 },
    dragon: { n: 8, seg: .085, sale: .7, height: -.02, rises: .02, elevates: .6, shakes: .17, curve: .09, r: k => k === 1 ? .012 : k > .8 ? .085 : lerp(.16, .045, k) }
  };
  /* ───────────── Bodies added in version 8 ───────────── */
  Object.assign(TAILS, {
    chunky: { n: 9, seg: .098, sale: .5, height: -.1, rises: -.5, elevates: .55, shakes: .09, curve: k => k < .45 ? .08 : .1, r: k => lerp(.15, .034, k ** .85) },
    paddle: { n: 7, seg: .088, sale: .72, height: -.02, rises: .02, elevates: .6, shakes: .17, curve: .03, r: k => lerp(.125, .05, k) },
    feathers: { n: 4, seg: .085, sale: .8, height: 0, rises: -.12, elevates: .5, shakes: .2, curve: .02, r: k => lerp(.1, .06, k) },
    duster: { n: 8, seg: .105, sale: .76, height: .04, rises: .3, elevates: .6, shakes: .11, curve: k => k < .5 ? .02 : -.13, r: k => .05 + .15 * sin(PI * clamp(k * .8 + .1, 0, 1)) ** .7 },
    prehensile: { n: 13, seg: .082, sale: .85, height: .06, rises: 1.05, elevates: .45, shakes: .08, curve: k => k < .45 ? .06 : -.42, r: k => lerp(.058, .042, k) },
    armor: { n: 7, seg: .078, sale: .84, height: -.06, rises: -.22, elevates: .5, shakes: .17, curve: .06, r: k => lerp(.085, .02, k) },
    spiral: { n: 17, seg: .076, sale: .8, height: .0, rises: .12, elevates: .35, shakes: .05, curve: k => k < .34 ? .06 : -.52 * (.45 + k * .75), r: k => lerp(.095, .03, k) },
    dino: { n: 8, seg: .085, sale: .55, height: -.02, rises: .02, elevates: .5, shakes: .13, curve: .05, r: k => lerp(.17, .03, k ** .9) }
  });
  // curved tube that runs smoothly through every point of the guide [[point, radius], …]
  function tube(guide, N) {
    const pts = [], ra = [], m = guide.length - 1; for (let j = 0; j <= N; j++) {
      const u = j / N * m, a = min(m - 1, Math.floor(u)), f = u - a, p0 = guide[max(0, a - 1)][0], p1 = guide[a][0], p2 = guide[a + 1][0], p3 = guide[min(m, a + 2)][0], f2 = f * f, f3 = f2 * f;
      pts.push([0, 1, 2].map(n => .5 * (2 * p1[n] + (p2[n] - p0[n]) * f + (2 * p0[n] - 5 * p1[n] + 4 * p2[n] - p3[n]) * f2 + (3 * p1[n] - p0[n] - 3 * p2[n] + p3[n]) * f3))); ra.push(lerp(guide[a][1], guide[a + 1][1], smooth(f)));
    } return { pts, ra, k: pts.slice(1).map((p, j) => [pts[j], ra[j], p, ra[j + 1]]) };
  }
  const length3 = v => Math.hypot(v[0], v[1], v[2]);
  // what goes to the mouse when the hand does not reach: whichever of the two signals is further along
  const touching = (M, P) => { if (!M.touches || !P.claw) return null; let q = null; for (const g of P.claw) if (g.touches && g.w > .004 && (!q || g.w > q.w)) q = g; return q; };
  const clawDe = (M, P, i) => { const g = P.claw && P.claw[i]; return g && !(M.touches && g.touches) ? g : null; };

  // arm with a hand, for the ones that stand: it rests folded on the chest and reaches as far as its length allows
  function arm8(i, A) {
    const { M, col, P, D, O, B, RR, chestPt, vive, b } = A, s = i % 2 ? 1 : -1, q = i ? ['bf', 'bs', 'bz'] : ['af', 'as', 'az'], r = D.wing * vive, G = clawDe(M, P, i), w = G ? G.w : 0, x = P[q[0]], z = P[q[2]], usa = step01(.08, .34, max(z, x * .8)), t = M.arms, T = touching(M, P), an = T ? T.w : 0;
    const cd = en(chestPt, B, -.03, s * D.rc * .8, (M.handNails ? -.13 : -.07) * b), nailEnd = en(cd, RR, t * (M.handNails ? .8 : .42), s * -.02, -t * (M.handNails ? .35 : .62));
    let pi = mix3(nailEnd, en(O, RR, x * 1.05 + .06, s * lerp(.12, .2, usa) + P[q[1]], lerp(.08, -.2, usa) - .1 * usa * (1 - step01(.5, .95, z)) + z), usa); if (an > .01) pi = mix3(pi, addScaled(addScaled(cd, RR.f, t), RR.u, t * (.3 + .5 * sin((A.t8 || 0) * 30 + i * 2.6))), an);
    let v = addScaled(pi, cd, -1), d = length3(v) || 1; const limit = t * 1.12; if (d > limit) pi = addScaled(cd, v, limit / d);
    if (w > .001) { v = addScaled(G.p, cd, -1); d = length3(v) || 1; pi = mix3(pi, addScaled(cd, v, min(1, t * 2.4 / d)), w); }
    pi = mix3(cd, pi, vive); const dir = normalize(addScaled(pi, cd, -1)), short = 1 - step01(.4 * t, 1.05 * t, length3(addScaled(pi, cd, -1))), co = addScaled(addScaled(addScaled(mix3(cd, pi, .5), RR.u, -.13 * short * t / .37), RR.s, s * .07 * short), RR.f, -.05 * short), g = tube([[cd, r * 1.25], [co, r * 1.0], [pi, r * .92]], 5), pc = addScaled(pi, dir, r * .5), lat = RR.s;
    const k = g.k; if (M.handNails) for (const e of [-.55, .55]) k.push([addScaled(pi, lat, e * r), r * .5, addScaled(addScaled(pc, lat, e * r * 1.1), dir, r * .9), r * .3]); else k.push([pi, r * .92, pc, r * .98]);
    A.hu.push({ c: i % 2 ? '#e8434f' : '#2f8fe0', p: [cd, co, pi] }); const l2 = s * dot(RR.s, SEE);
    return { id: 'paw', arm: 1, c: col.c, o: col.o, t: M.handNails ? null : col.t, mi: 3, cutLine: g.pts[4], haste: pc, k, a: cd, b: pi, z: depth(mix3(cd, pi, .5)), front: max(step01(-.28, .02, l2 + .5 * dot(RR.f, SEE)), step01(.1, .4, w)), raises: 1, over: max(w, usa) * step01(-.35, .1, l2 + .5 * dot(RR.f, SEE)) };
  }
  // strong jumper's leg: big thigh, raised heel and long foot
  function leg8(i, A) {
    const { M, col, P, D, O, B, RR, root, cad, vive } = A, s = i % 2 ? 1 : -1, q = i === 2 ? ['cf', 'cs', 'cz'] : ['df', 'ds', 'dz'], r = D.paw * vive, floorY = r * .7, cl = P.feet ? P.feet[i] : null, gr = D.thigh * vive, lp = D.plant;
    const cd = en(cad, B, .05, s * (D.rh * .98 - gr * .55), .0); let g = en([0, 0, 0], root, -D.ff + P[q[0]], s * D.fs + P[q[1]], floorY + P[q[2]]), F = root.f;
    if (cl && cl.w > 0) { g = mix3(g, [cl.p[0], cl.p[1], cl.p[2] - D.paw * .74 + floorY], cl.w); F = normalize(mix3(F, [cos(cl.g), sin(cl.g), -cl.pun * .8], cl.w)); }
    const su = clamp(P.pl, 0, 1); if (su > 0) { g = mix3(g, en(O, RR, -D.ff + P[q[0]], s * D.fs + P[q[1]], floorY - D.z + P[q[2]]), su); F = normalize(mix3(F, RR.f, su)); }
    const al = clamp(g[2] - floorY, 0, .5), pi = mix3(cd, g, vive); if (al > .02) F = normalize(addScaled(F, [0, 0, 1], -al * 1.6));
    const dd = length3(addScaled(pi, cd, -1)), short = 1 - step01(.16, .5, dd), ro = addScaled(addScaled(mix3(cd, pi, .42), root.f, .1 + .1 * short), [0, 0, 1], .02 + .05 * short), ta = addScaled(addScaled(pi, F, -.05 - .05 * short), [0, 0, 1], .085 + .05 * short), g8 = tube([[cd, gr], [ro, gr * .74], [ta, r * .92], [pi, r * .84]], 6), k = g8.k, pt = f => addScaled(pi, F, lp * f), lat = normalize([-F[1], F[0], 0]);
    k.push([pi, r * .84, pt(.55), r * .8]); if (M.handNails) for (const e of [-1, 0, 1]) k.push([pt(.5), r * .7, addScaled(pt(.92 + (e ? 0 : .12)), lat, e * r * .62), r * .4]); else k.push([pt(.55), r * .8, pt(1), r * .56]);
    A.hu.push({ c: i % 2 ? '#e8434f' : '#2f8fe0', p: [cd, ro, ta, pi, pt(1)] });
    return { id: 'paw', afterThat: 1, leg: 1, c: col.c, o: col.o, t: M.handNails ? null : col.t, mi: 5, cutLine: addScaled(pi, [0, 0, 1], r * .5), haste: pt(.4), k, a: addScaled(cd, B.u, gr * .5), b: pi, z: depth(mix3(cd, pi, .5)), front: step01(-.12, .16, s * .85 * dot(RR.s, SEE) + .3 * dot(RR.f, SEE)), raises: 0, over: 0 };
  }
  // wing open in flight: bone, long feathers and the web that joins them
  function wingFlight8(i, A) {
    const { col, P, D, O, B, RR, vive } = A, s = i % 2 ? 1 : -1, e = clamp(P.slideAmt, 0, 1) * vive, w = P[i ? 'bz' : 'az'], cd = en(O, B, D.L * .55, s * D.rm * .66, .1), out = normalize(comb(RR.s, s * cos(w), RR.u, sin(w))), at = addScaled(B.f, RR.u, 0), f = (a, d) => addScaled(addScaled(cd, out, a * e), at, -d * e), m = f(.36, -.06), t = [f(.74, .02), f(.68, .2), f(.52, .32), f(.33, .38), f(.14, .36)], r = D.wing;
    const k = [[cd, r * .95, m, r * .8], [m, r * .8, t[0], r * .42], [m, r * .7, t[1], r * .4], [mix3(cd, m, .7), r * .75, t[2], r * .42], [mix3(cd, m, .4), r * .75, t[3], r * .44], [cd, r * .8, t[4], r * .46]];
    A.hu.push({ c: i % 2 ? '#e8434f' : '#2f8fe0', p: [cd, m, t[0]] });
    return { id: 'paw', wing: 1, flies: 1, whole: 1, lin: 1, c: col.c, o: col.o, t: null, k, cloth: [cd, m, t[0], t[1], t[2], t[3], t[4]], veins: [[m, t[1]], [mix3(cd, m, .7), t[2]], [mix3(cd, m, .4), t[3]]], a: cd, b: t[0], z: depth(mix3(cd, m, .5)) + (dot(out, SEE) > 0 ? .2 : -.2), front: step01(-.12, .12, dot(out, SEE)), raises: 1, over: 0 };
  }
  // sucker toes, pincers and claws: they go on the tip of the finished paw
  function tips8(p, i, A) {
    const { M, col, vive } = A, { F, lat, r, b } = p, afterThat = i > 1;
    if (M.palm || M.pincer) { p.k.length = p.k.length - 2; const la = M.pincer ? .6 : afterThat ? 1.5 : 1.15, z0 = addScaled(b, F, r * .2), nz = [0, 0, -r * .34]; for (const e of M.pincer ? [-.5, .5] : [-1, 0, 1]) { const f = addScaled(addScaled(z0, F, r * (la + (e ? 0 : .35)) * 1.15), lat, e * r * (M.pincer ? .7 : 1.25)), q = [f[0], f[1], max(r * .4, f[2] + nz[2] * .9)]; p.k.push([z0, r * .62, q, r * .34], [q, r * (M.pincer ? .42 : .56), q, r * (M.pincer ? .42 : .56)]); } p.F = null; }
    if (M.nails && vive > .1) { const k = [], n = M.nails; for (let j = 0; j < n; j++) { const e = n > 1 ? j / (n - 1) * 2 - 1 : 0, a = addScaled(addScaled(p.pc, lat, e * r * .55), F, r * .35), m = addScaled(addScaled(a, F, r * .75), [0, 0, 1], -r * .12), c = addScaled(addScaled(a, F, r * 1.15), [0, 0, 1], -r * .55); c[2] = max(c[2], .012); k.push([a, r * .24, m, r * .2], [m, r * .2, c, r * .07]); } return { id: 'a', c: '#f6e8c8', o: '#b8a27a', lin: 1, k, a: null, b, z: p.z + .002, front: p.front, afterThat: p.afterThat, raises: 0, over: p.over, letGo: 1 }; }
    return null;
  }
  // long tongue: shoots straight out of the mouth, with a fat tip
  function tongue8(A, mouth, H, rs) {
    const { M, P } = A, g = touching(M, P), w = g ? step01(.3, 1, g.w) : 0, e = max(w, clamp(P.lar, 0, 1)); if (e < .02 || M.touches && M.touches !== 'tongue') return null;
    const sale = en(mouth, H, rs * (M.trunk ? .7 : .86), 0, M.trunk ? -.01 : -.035), dest = w > .01 && g ? g.p : en(mouth, H, rs + P.lax, P.lay, P.laz), pu = mix3(sale, dest, e), n = 6, r = M.trunk ? .02 : .03, k = [], cu = M.trunk ? 1 : .35; let q = sale; for (let i = 1; i <= n; i++) { const t = i / n, p = mix3(sale, pu, t); p[2] += sin(t * PI) * .05 * cu; k.push([q, r, p, r]); q = p; }
    if (!M.trunk) k.push([pu, .055, addScaled(pu, normalize(addScaled(pu, sale, -1)), .03), .05]); return { id: 'tongue', lin: 1, c: '#f27d86', o: '#c44b5a', k, front: 1, tip: pu };
  }

  /* The octopus: a big mantle, a short skirt and eight arms that sprout in a ring. Each one walks, touches or holds on its own. */
  const ANG8 = [0, 1, 2, 3, 4, 5, 6, 7].map(i => (i % 2 ? 1 : -1) * (PI / 8 + (i >> 1) * PI / 4));
  function buildOctopus(M, col, P, yaw, sideOf) {
    const D = M.body, root = turnBy(AXES, yaw + P.yaw, 0, 0), roll = P.roll * sideOf + P.inc, RR = turnBy(root, 0, 0, roll), B = turnBy(root, 0, P.pitch, roll), O = en([0, 0, 0], root, P.x, P.y, P.z), b = 1 - P.orb, hu = [], inf = 1 + P.resp * .03, cc = 0;
    const rm = lerp(D.rm, D.rm * 1.1, P.orb), rh = D.rh, rc = D.rc, cad = en(O, B, -D.L, 0, 0), chestPt = en(O, B, D.L, 0, 0), med = O, body = { id: 'body', c: col.c, o: col.o, k: [[cad, rh, med, rm], [med, rm, chestPt, rc]], O, B, rm, med, chestPt, rc, Bd: B, cad, rh, RR };
    const H = turnBy(turnBy(root, 0, 0, 0), P.hy + P.curve * .5, P.hp + P.pitch * P.hl, P.hr * sideOf + roll * lerp(.6, 1, P.hl)), cue = en(O, B, D.hx, 0, D.hz * b), hc = en(cue, H, D.hf + P.hf, 0, D.hu * lerp(1, .3, P.orb)); hc[2] += P.hz;
    const rb = D.rb * inf, mouth = en(hc, H, D.sl, 0, D.su), ma = en(hc, H, -.1 - .04 * P.ear * .3, P.tail * .015, D.rb * (.52 + .06 * P.resp * .3) * lerp(1, .3, P.orb)), hi = en(mouth, H, 0, -.02, 0), hd = en(mouth, H, 0, .02, 0);
    const head = { id: 'head', c: col.c, o: col.o, k: [[hc, rb, hi, D.rs], [hc, rb, hd, D.rs], [hi, D.rs, hd, D.rs], [ma, rb * .94, hc, rb]], hc, H, mouth, ma };
    const vive = 1 - step01(.25, .85, P.orb), sec = step01(.5, 1, P.water), paws = [], pk = ['af as az', 'bf bs bz', 'af as az', 'bf bs bz', 'cf cs cz', 'df ds dz', 'cf cs cz', 'df ds dz'].map(q => q.split(' ')), ten = clamp(P.ten, 0, 1), re = (P.phase8 || 0), T = touching(M, P);
    if (vive * (1 - sec) > .02) for (let i = 0; i < 8; i++) {
      const s = i % 2 ? 1 : -1, row = i >> 1, an = ANG8[i], d = comb(root.f, cos(an), root.s, sin(an)), r = D.paw * vive * (1 - sec), q = pk[i], pr = row === 0 || row === 3 ? 1 : .72, cl = P.feet && P.feet[i], floorY = r * .62;
      const q0 = addScaled(addScaled(O, d, rm * .62), RR.u, -.07), G = i < 2 ? clawDe(M, P, i) : P.arms && P.arms[i], w = G ? G.w : 0, raises = max(0, P[q[2]]) * pr;
      let g = addScaled(addScaled([P.x * root.f[0], P.x * root.f[1], 0], d, D.radio), root.f, P[q[0]] * pr); g = addScaled(g, root.s, P[q[1]] * pr); g[2] = floorY + raises; let af = 0;
      if (cl && cl.w > 0) { g = mix3(g, [cl.p[0], cl.p[1], cl.p[2] - D.paw * .74 + floorY], cl.w); af = cl.w; }
      if (P.pl > 0) g = mix3(g, addScaled(addScaled(O, d, .4), RR.u, -.16 + .06 * sin(re * 5 + i)), P.pl);
      if (ten > .01) { const u = addScaled(addScaled(addScaled(O, root.f, [.34, .16, -.05, -.16][row]), root.s, s * ([.62, .9, .84, .44][row] + .02 * cos(re * 5 + i))), [0, 0, 1], [.02, .3, .72, 1.12][row] + .035 * sin(re * 7 + i * 1.7)); g = mix3(g, u, ten); }
      if (w > .001) { let v = addScaled(G.p, q0, -1); const l = length3(v) || 1, limit = 1.5; if (l > limit) v = v.map(n => n * limit / l); g = mix3(g, addScaled(q0, v, 1), w); }
      g = mix3(q0, g, vive); const up = max(w, ten, step01(.06, .3, g[2] - floorY)), li = addScaled(g, q0, -1), l = length3(li) || 1, on = (.012 + .03 * up) * vive, ph = re * (2 + 3 * up) + i * 1.9, lat = normalize([-d[1], d[0], 0]);
      const p1 = addScaled(addScaled(addScaled(q0, d, .15 * (1 - .3 * up)), [0, 0, 1], .035 + .04 * up), lat, on * sin(ph)), p2 = addScaled(addScaled(addScaled(mix3(q0, g, .66), d, .05 * (1 - up)), [0, 0, 1], lerp(-.035, .06, up)), lat, on * 1.6 * sin(ph - 1.1)), finish = w > .3 ? addScaled(g, normalize(li), .03) : addScaled(addScaled(addScaled(g, d, .06 * (1 - up)), [0, 0, 1], lerp(.045, .06, up)), lat, .05 * up * sin(ph - 2.2) + .012), t = tube([[q0, r * 1.5], [p1, r * 1.22], [p2, r * .84], [g, r * .56], [finish, r * .36]], 9);
      const ve = dot(d, SEE), nu = normalize(comb(d, -.55, [0, 0, 1], -.6)); hu.push({ c: s > 0 ? '#e8434f' : '#2f8fe0', p: [q0, p1, p2, g] });
      paws.push({ id: 'paw', tentacle: 1, c: col.c, o: col.o, t: null, k: t.k, a: addScaled(q0, d, -.05), b: g, vent: { pts: t.pts, ra: t.ra, d, li: normalize(li), up }, z: depth(mix3(q0, g, .55)), front: max(step01(-.1, .14, ve), step01(.2, .5, w)), raises: 1, over: up * step01(-.3, .15, ve + .25 * w), F: null });
    }
    hu.unshift({ c: '#f0a400', p: [cad, O, chestPt, cue, hc, ma] }); const e = touching(M, P); void e; void T;
    const A = { M, col, P, D, O, B, RR, root, hu, vive, b };
    return { body, head, paws, apend: [], tail: null, extras: [], bones: hu, H, hc, mouth, O, B, D, root, RR, col, M, P, headFront: 1, bi: 0, belly: 0, octopus: 1, A };
  }

  /* Features that change the outline of the head and what sticks out of it. */
  function features8(head, apend, extras, A) {
    const { M, col, P, D, H, hc, mouth, rb, rs, cc, O, B, Bt, Bd, RR, hu, rm, med, chestPt, cad, rh, rc, kv } = A, peek = dot(H.f, SEE), lively = 1 - cc, bo = 1 - step01(.3, .8, P.orb), flv = P.ear * .5 + P.flick * .2;
    if (M.eyes && lively > .2) { const q = M.eyes; head.eye = []; for (const s of [-1, 1]) { const c = en(hc, H, q.f * rb, s * q.s * rb, q.u * rb * (1 - .25 * P.orb)), r = q.r * rb; head.eye.push([c, r]); head.k.push([c, r, addScaled(c, H.u, -.03), r]); } }
    if (M.cheekPuffs) for (const s of [-1, 1]) { const m = .18 + .82 * clamp(P.cheekPuff, 0, 1), c = en(hc, H, rb * .5, s * rb * (.5 + .22 * m), -rb * .46); head.k.push([c, rb * (.36 + .22 * m), c, rb * (.36 + .22 * m)]); }
    if (M.cap) head.k.push([en(hc, H, -.05, 0, .12), .15, en(hc, H, -.22 - flv * .05, 0, .3 * bo), .045]);
    if (M.ears === 'tufts') for (const s of [-1, 1]) { // tufts of fur at the sides
      const n = normalize(comb(comb(H.s, s * .95, H.u, .22), 1, H.f, -.12)), bm = addScaled(hc, n, D.rb * .84), k = []; for (let j = 0; j < 6; j++) { const a = -.75 + j * .4 + flv * .35, q = normalize(comb(comb(H.s, s * cos(a), H.u, sin(a) + .18), 1, H.f, -.3)); const pk = P.helmet ? .5 : 1; k.push([addScaled(bm, q, .02), .062, addScaled(bm, q, .15 * pk), .05], [addScaled(bm, q, .15 * pk), .05, addScaled(addScaled(bm, q, .27 * pk), H.u, -.02), .012]); }
      apend.push({ id: 'ear', lin: 1, c: col.q, o: col.qo, k, front: step01(-.15, .2, s * dot(H.s, SEE) - .15 * peek) }); hu.push({ c: '#27a567', p: [hc, bm] });
    }
    if (M.beak === 'toucan') { // huge and light: the lower half drops as it opens
      const ab = clamp(P.mouth, 0, 1), y0 = D.su + .03, p = (f, u) => en(hc, H, D.rb * .8 + f, 0, y0 + u), f = step01(-.12, .16, peek), al = .05 * ab; const ar = [[p(-.04, .02 + al), .115, p(.14, .035 + al * 1.6), .1], [p(.14, .035 + al * 1.6), .1, p(.3, .005 + al * 2.2), .074], [p(.3, .005 + al * 2.2), .074, p(.41, -.065 + al * 2.4), .034]], ba = [[p(-.03, -.07), .074, p(.17, -.085 - .1 * ab), .056], [p(.17, -.085 - .1 * ab), .056, p(.35, -.105 - .2 * ab), .026]];
      if (ab > .04) apend.push({ id: 'mouth', c: '#8d2b2b', o: '#7c1f24', k: [[p(0, -.03), .05, p(.12, -.03 - .04 * ab), .03 * ab + .015]], front: f });
      apend.push({ id: 'beak', c: col.b3, o: col.bo, k: ba, front: f, stripes: [[1, 2, col.b]] }); apend.push({ id: 'beak', c: col.b, o: col.bo, k: ar, front: f, toucan: [p(-.04, .02 + al), p(.14, .035 + al * 1.6), p(.3, .005 + al * 2.2), p(.41, -.065 + al * 2.4)] }); A.beakTip = p(.4, -.08); hu.push({ c: '#27a567', p: [hc, p(.14, .03), p(.41, -.06)] });
    }
    const L = tongue8(A, mouth, H, rs); if (L) { L.front = step01(-.5, -.1, peek); apend.push(L); }
    // crest: little spikes along the back
    if (M.crest || M.backSpikes) { const kx = 1 - step01(.2, .7, P.orb), pu = (q, u, a, e = 1) => ({ id: 'spike', lin: 1, c: M.crest ? col.c : col.b, o: M.crest ? col.o : col.bo, k: [[q, .055 * e, addScaled(addScaled(q, u, .13 * e), a, -.06 * e), .014]], front: 1 }); if (kx > .05) { if (M.crest) for (let i = 0; i < 7; i++) { const t = i / 6, q = t < .5 ? mix3(cad, med, t * 2) : mix3(med, chestPt, t * 2 - 1), r = t < .5 ? lerp(rh, rm, t * 2) : lerp(rm, rc, t * 2 - 1); extras.push(pu(addScaled(q, B.u, r * .94), B.u, B.f, .62)); } if (M.backSpikes) for (const [a, u] of [[-.02, .98], [-.62, .72], [-.95, .12]].slice(P.lid > .5 ? 2 : 0)) { const n = normalize(comb(H.f, a, H.u, u)); apend.push({ ...pu(addScaled(hc, n, D.rb * .93), n, H.f, .95), front: step01(.25, .6, -peek) }); } } }
    if (M.plates) { // the armor: two shields and, between them, bands that spread when it bends
      const orb = step01(.25, .85, P.orb), e = 1 + .06 * orb, rises = .075 * (1 - orb), q = (f, M2) => en(O, M2, f * lerp(1, .15, orb), 0, rises + .01); extras.push({ id: 'armor', lin: 1, c: col.b, o: col.bo, orb, C: q(0, B), r: rm * lerp(1.06, 1.2, orb), k: [[q(-D.L * 1.05, Bt), lerp(rh * 1.07, rm * 1.18, orb), q(0, B), lerp(rm * 1.07, rm * 1.2, orb)], [q(0, B), lerp(rm * 1.07, rm * 1.2, orb), q(D.L * .98, Bd), lerp(rc * 1.06, rm * 1.18, orb)]], front: 1, e }); }
    if (M.pouch) { // the baby that lives in the pouch: it peeks out, looks around and hides
      const e = clamp(P.young, 0, 1), n = normalize(comb(B.f, cos(D.foot) - .25, B.u, -sin(D.foot))), nb = normalize(comb(B.f, -sin(.2), B.u, -cos(.2))), bo0 = addScaled(en(O, B, -D.L * .8, 0, 0), nb, D.rm * .92), c = addScaled(bo0, RR.u, -.08 + .3 * e), F = turnBy(RR, P.babyY || 0, .1, 0), ve = dot(RR.f, SEE); void n; A.pouch = { c: bo0, n: nb };
      if (e > .03 && P.orb < .3) { const g = f => en(c, F, f[0], f[1], f[2]); extras.push({ id: 'young', lin: 1, c: col.cr || col.c, o: col.o, F, cc: c, bo: bo0, k: [[c, .135, g([.08, 0, -.04]), .08]].concat([-1, 1].map(s => [g([-.02, s * .068, .1]), .04, g([-.03, s * .115, .235]), .027])), front: step01(-.05, .22, ve) }); } }
    if (M.trunk) hu.push({ c: '#27a567', p: [hc, mouth] });
  }
  function build(M, col, P, yaw, sideOf) {
    if (M.eight) return buildOctopus(M, col, P, yaw, sideOf); const D = M.body, bi = M.two ? 1 : 0, slideAmt = clamp(P.slideAmt, 0, 1), belly = M.quick === 'belly' || M.quick === 'flies' ? slideAmt : 0, root = turnBy(AXES, yaw + P.yaw, 0, 0), roll = P.roll * sideOf + P.inc - P.tipsOver * PI * (cos(yaw + P.yaw) < 0 ? -1 : 1), RR = turnBy(root, 0, 0, roll);
    const B = bi ? turnBy(RR, 0, lerp((D.foot + P.pitch * .42) * (1 - belly) + P.pitch * belly, P.pitch, clamp(P.orb, 0, 1)), 0) : turnBy(root, 0, P.pitch, roll); // on two legs, the torso stands upright and sways from side to side
    const kv = P.curve + P.cy, Bd = turnBy(B, kv, -P.arch, 0), Bt = turnBy(B, -kv, P.arch, 0), rd = turnBy(root, P.curve, 0, 0), rt = turnBy(root, -P.curve, 0, 0); // the spine bends as it turns
    const O = en([0, 0, 0], root, P.x, P.y, P.z), b = 1 - P.orb * .72, L = D.L * b * (1 + P.extent + belly * (bi && M.quick === 'belly' ? .75 : .12)), inf = 1 + P.resp * .028;
    const cad = en(O, Bt, -L, 0, 0), med = en(O, B, 0, 0, .012 + P.arch * .16), chestPt = en(O, Bd, L, 0, .01), hu = [];
    const rh = D.rh * inf + P.orb * (D.rm - D.rh), rm = D.rm * inf * (1 + P.orb * .13), rc = D.rc * inf + P.orb * (D.rm - D.rc);
    const body = { id: 'body', c: col.c, o: col.o, k: [[cad, rh, med, rm], [med, rm, chestPt, rc]], O, B, rm, med, chestPt, rc, Bd, cad, rh, RR };

    if (M.fur === 'wool') for (const f of [-.34, -.12, .1, .3]) for (let i = 0; i < 9; i++) { // curls: bumps all around the body
      const a = -.5 + i / 8 * (PI + 1) + (f > 0 ? .17 : 0), n = comb(B.s, cos(a), B.u, sin(a)), q = addScaled(en(O, f > 0 ? Bd : Bt, f * b, 0, .02), n, (f < -.3 || f > .25 ? .2 : .265) * (1 - P.orb * .1)); body.k.push([q, .125, q, .125]); (body.curls = body.curls || []).push([q, n]);
    }
    // head
    const cc = M.spines || M.shell ? max(P.seashell, step01(.3, .9, P.orb)) : clamp(P.seashell, 0, 1), cue = en(O, Bd, (L + D.hx * b) * (1 - .55 * cc), 0, D.hz * b * (1 - cc)), H = turnBy(rd, P.hy + (P.cam ? P.cam * clamp(angle(PI / 2 - yaw - P.yaw), -1.35, 1.35) : 0), P.hp + P.pitch * P.hl, P.hr * sideOf + (bi ? roll * lerp(.45, 1, P.hl) : roll * P.hl));
    const rb = D.rb * (1 - .4 * cc), hc = en(cue, H, (D.hf + P.hf + belly * .17) * b * (1 - .8 * cc), 0, D.hu * b * (1 - .42 * belly) * (1 - .9 * cc)); hc[2] += (P.hz + (P.chin || 0)) * (1 - cc);
    const toc = touching(M, P); if (toc && M.touches !== 'tongue') { let v = addScaled(toc.p, en(hc, H, D.sl + (M.beak === 'toucan' ? .42 : D.rs * .8), 0, D.su), -1); const l = length3(v), limit = M.beak === 'toucan' ? .46 : .5; if (l > limit) v = v.map(n => n * limit / l); for (let i = 0; i < 3; i++) hc[i] += v[i] * toc.w; } // reaches with its head
    const mouth = en(hc, H, D.sl * (1 - P.orb * .5) * (1 - .4 * cc), 0, D.su), hi = en(mouth, H, 0, -D.sw, 0), hd = en(mouth, H, 0, D.sw, 0);
    const head = { id: 'head', c: col.f || col.c, o: col.fo || col.o, k: [[hc, rb, hi, D.rs * (1 - .4 * cc)], [hc, rb, hd, D.rs * (1 - .4 * cc)], [hi, D.rs * (1 - .4 * cc), hd, D.rs * (1 - .4 * cc)], M.neck ? [mix3(cue, hc, .8), D.rb * .7, hc, D.rb * .86] : [cue, D.rc * (M.fur === 'wool' ? .55 : bi ? .62 : M.shell ? .56 : .74) * (1 - .5 * cc), hc, rb * .86]], hc, H, mouth };
    if (M.neck) { const a = en(O, Bd, L * .9, 0, .1 * b), z = en(hc, H, -.03, 0, -D.rb * .7), n = 4; for (let i = 0; i <= n; i++) { const q = mix3(a, z, i / n), e = lerp(.185, .14, i / n); body.k.push([q, e, q, e]); for (const s of [-.9, -.2, .5, 1.2]) body.curls.push([addScaled(q, normalize(comb(B.f, cos(s), B.s, sin(s))), e * .55), normalize(comb(B.f, cos(s), B.s, sin(s)))]); } }
    /* Legs: a curved tube from shoulder to foot. The curve bends gradually,
     * so no elbow pops out or locks when it stretches. */
    const sideList = [-1, 1, -1, 1], pk = [['af', 'as', 'az'], ['bf', 'bs', 'bz'], ['cf', 'cs', 'cz'], ['df', 'ds', 'dz']], paws = [], vive = (1 - step01(.25, .8, P.orb)) * (1 - step01(.5, 1, P.water) * .999) * (1 - .55 * cc);
    const A8 = { M, col, P, D, O, B, Bt, Bd, RR, root, hu, vive, b, cad, med, chestPt, H, hc, mouth, rb, rs: D.rs * (1 - .4 * cc), cc, rm, rh, rc, kv, t8: P.phase8 || 0 };
    if (vive > .02 && bi) for (let i = 0; i < 4; i++) paws.push(i < 2 ? M.arms ? arm8(i, A8) : M.quick === 'flies' && slideAmt > .04 ? wingFlight8(i, A8) : wing(i) : M.legs ? leg8(i, A8) : shank(i));
    // an arm that is really a wing: it comes out of the side and can go to any point
    function wing(i) {
      const s = sideList[i], q = pk[i], r = D.wing * vive, G = clawDe(M, P, i), w = G ? G.w : 0, x = P[q[0]], z = P[q[2]], usa = step01(.1, .34, max(z, x)), cd = addScaled(en(O, B, L * lerp(.62, .5, usa), s * D.rm * .84 * b, 0), RR.u, -.02);
      let pi = mix3(en(O, RR, x * 1.05 + .02, s * lerp(D.rm + .07, .2, usa) + P[q[1]], lerp(-.12, -.2, usa) - .13 * usa * (1 - step01(.5, .95, z)) + z), en(O, B, -L * .5 + x, s * (D.rm + .1) + P[q[1]], .02 + z), belly);
      let v = addScaled(pi, cd, -1), d = Math.hypot(v[0], v[1], v[2]) || 1; const limit = lerp(.42, .72, usa); if (d > limit) pi = addScaled(cd, v, limit / d);
      if (w > .001) { v = addScaled(G.p, cd, -1); d = Math.hypot(v[0], v[1], v[2]) || 1; pi = mix3(pi, addScaled(cd, v, min(1, .95 / d)), w); }
      pi = mix3(cd, pi, vive); const af = RR.s, ctl = addScaled(addScaled(mix3(cd, pi, .5), af, s * .09 * (1 - w)), RR.u, .05), N = 6, pts = [], ra = j => r * [.72, 1, 1.12, 1.08, .94, .74, .5][j];
      for (let j = 0; j <= N; j++) { const t = j / N, a = (1 - t) ** 2, c = 2 * t * (1 - t), e = t * t; pts.push([0, 1, 2].map(n => cd[n] * a + ctl[n] * c + pi[n] * e)); }
      hu.push({ c: i % 2 ? '#e8434f' : '#2f8fe0', p: [cd, pts[3], pi] }); const side2 = s * dot(RR.s, SEE);
      return { id: 'paw', wing: 1, c: col.c, o: col.o, t: null, k: pts.slice(1).map((p, j) => [pts[j], ra(j), p, ra(j + 1)]), a: cd, b: pi, z: depth(mix3(cd, pi, .5)), front: max(step01(-.3, .05, side2 + .35 * dot(RR.f, SEE)), step01(.1, .4, w)), raises: 1, over: max(w, usa) * step01(-.35, .1, side2 + .5 * dot(RR.f, SEE)) };
    }
    function shank(i) { // short bird leg, with a webbed foot
      const s = sideList[i], q = pk[i], r = D.paw * vive, floorY = r * .62, cl = P.feet ? P.feet[i] : null, cd = mix3(en(O, RR, .02, s * D.fs * .95, -L * sin(D.foot) - D.rh * .5), en(O, B, -L - D.rh * .45, s * D.fs * .8, -.03), belly);
      let g = en([0, 0, 0], root, -D.ff + P[q[0]], s * D.fs + P[q[1]], floorY + P[q[2]]), F = root.f; if (cl && cl.w > 0) { g = mix3(g, [cl.p[0], cl.p[1], cl.p[2] - D.paw * .74 + floorY], cl.w); F = normalize(mix3(F, [cos(cl.g), sin(cl.g), -cl.pun], cl.w)); }
      const letGo = max(belly, P.pl); if (letGo > 0) { g = mix3(g, mix3(en(O, RR, .05, s * D.fs, -D.z + floorY), en(O, B, -L - D.rh - .1, s * D.fs * .85, .02 + P[q[2]]), belly), letGo); F = normalize(mix3(F, comb(B.f, -1, B.u, .1), belly)); }
      const pi = mix3(cd, g, vive), pt = p => addScaled(pi, normalize(F), r * p), lat = normalize([-F[1], F[0], 0]), k = [[cd, r * .8, pi, r * .62], [pi, r * .62, addScaled(pt(1.45), lat, r * .75), r * .5], [pi, r * .62, pt(1.75), r * .52], [pi, r * .62, addScaled(pt(1.45), lat, -r * .75), r * .5]];
      hu.push({ c: i % 2 ? '#e8434f' : '#2f8fe0', p: [cd, mix3(cd, pi, .5), pi] });
      return { id: 'paw', foot: 1, c: col.p, o: col.po, t: null, k, a: null, b: pi, z: depth(mix3(cd, pi, .5)), front: step01(-.1, .4, dot(root.f, SEE)) * (1 - belly), raises: 0, over: 0 };
    }
    /* Front: shoulder, elbow slightly back and a round hand, wider than the wrist.
     * Back: thigh, knee forward and heel back; when sitting, the thigh tucks in and the foot lies flat. */
    const nails = []; if (vive > .02 && !bi) for (let i = 0; i < 4; i++) {
      const afterThat = i > 1, sf = afterThat ? -1 : 1, s = sideList[i], r = D.paw * vive, q = pk[i], Bx = afterThat ? Bt : Bd, rx = afterThat ? rt : rd, floorY = D.paw * .74, se = afterThat ? max(clamp(P.se, 0, 1), M.crouch ? M.crouch * (1 - step01(.05, .3, abs(P[q[0]]) + max(0, P.z - D.z) * 1.4 + (P.feet ? P.feet[i].p[2] - D.paw * .74 : 0) * 2)) : 0) * (1 - P.pl) : 0, ff = sf * D.ff * b, fs = s * D.fs, gr = min(r * 1.9, D.rh * .56) * vive;
      const cd = afterThat ? en(cad, Bt, .02, s * (rh * .92 - gr * .8), lerp(-.05, -.03, se)) : en(chestPt, Bd, -.02, s * min(D.fs, rc * .66), -.08), cl = P.feet ? P.feet[i] : null, G = afterThat ? null : clawDe(M, P, i), w = G ? G.w : 0;
      let g = en([0, 0, 0], rx, ff + P[q[0]], fs + P[q[1]], floorY + P[q[2]]), Fg = rx.f; if (cl && cl.w > 0) { g = mix3(g, cl.p, cl.w); g[2] += sin(cl.w * PI) * .05; Fg = normalize(mix3(Fg, [cos(cl.g), sin(cl.g), -cl.pun], cl.w)); }
      const l = en(O, Bx, ff + P[q[0]], fs + P[q[1]], floorY - D.z + P[q[2]]);
      let pi = mix3(g, l, P.pl), F = mix3(Fg, Bx.f, P.pl);
      if (w > .001) { // the paw goes to the exact point being touched
        let v = addScaled(G.p, cd, -1); const d = Math.hypot(v[0], v[1], v[2]) || 1, limit = 1.02; if (d > limit) v = v.map(n => n * limit / d);
        pi = mix3(pi, addScaled(cd, v, 1), w); pi[2] += sin(w * PI) * .06; F = mix3(F, normalize(v), w);
      }
      pi = mix3(cd, pi, vive); F = normalize(F);
      const dd = Math.hypot(pi[0] - cd[0], pi[1] - cd[1], pi[2] - cd[2]), lon = D.z - .08 - floorY, short = 1 - step01(.45 * lon, 1.05 * lon, dd), N = 6, pts = [], ra = []; let guide;
      if (afterThat) { const ro = addScaled(addScaled(mix3(cd, pi, .46), Bx.f, .05 + .12 * short), B.u, .03 * short), ta = addScaled(addScaled(mix3(cd, pi, .8), F, -.045 - .05 * short), [0, 0, 1], .02), rs = addScaled(addScaled(pi, F, r * .5), [0, 0, 1], .15 + r * .35), hs = addScaled(addScaled(pi, F, -r * .95), [0, 0, 1], r * .3); guide = [[cd, gr], [mix3(ro, rs, se), lerp(min(gr * .8, r * 1.4), gr * .84, se)], [mix3(ta, hs, se), lerp(r * .88, r, se)], [pi, r * .8]]; }
      else { const co = addScaled(addScaled(mix3(cd, pi, .48), Bx.f, (-.035 - .14 * short) * (1 - w)), B.u, -.08 * w); guide = [[cd, r * 1.32], [co, r * 1.02], [mix3(co, pi, .62), r * .84], [pi, r * .8]]; }
      for (let j = 0; j <= N; j++) { // runs smoothly through the four joints
        const u = j / N * 3, a = min(2, Math.floor(u)), f = u - a, p0 = guide[max(0, a - 1)][0], p1 = guide[a][0], p2 = guide[a + 1][0], p3 = guide[min(3, a + 2)][0], f2 = f * f, f3 = f2 * f;
        pts.push([0, 1, 2].map(n => .5 * (2 * p1[n] + (p2[n] - p0[n]) * f + (2 * p0[n] - 5 * p1[n] + 4 * p2[n] - p3[n]) * f2 + (3 * p1[n] - p0[n] - 3 * p2[n] + p3[n]) * f3))); ra.push(lerp(guide[a][1], guide[a + 1][1], smooth(f)));
      }
      let lat = [-F[1], F[0], 0]; const ln = Math.hypot(lat[0], lat[1]); lat = normalize(mix3(rx.s, lat, step01(.05, .4, ln))); const pc = addScaled(pi, F, r * (M.hoof ? .16 : .5)), an = M.hoof ? .06 : .3, k = pts.slice(1).map((p, j) => [pts[j], ra[j], p, ra[j + 1]]);
      if (se > .01 && !M.hoof) k.push([addScaled(pi, F, -r * .85 * se), r * .7, pi, r * .76]);
      k.push([pi, r * .8, pc, r * .78], [addScaled(pc, lat, -r * an), r * .72, addScaled(pc, lat, r * an), r * .72]);
      const front = step01(M.media === 0 ? .06 : -.08, M.media === 0 ? .14 : .2, s * .75 * dot(Bx.s, SEE) + sf * .35 * dot(Bx.f, SEE) - .2 * dot(Bx.u, SEE)), media = M.media ?? .55;
      paws.push({ id: 'paw', F, r, lat, pc, afterThat, c: M.media === 0 ? col.p : col.c, o: M.media === 0 ? col.po : col.o, t: M.media === 0 ? null : M.ears === 'floppy' ? col.l : col.p || col.t, mi: Math.max(1, Math.round(N * (afterThat ? min(1, media + .12) : media)) - 1), cutLine: mix3(pts[Math.round(N * (afterThat ? min(1, media + .12) : media))], addScaled(pi, [0, 0, 1], r * 1.15), se), haste: addScaled(pi, F, r * .25 * (1 - se)), whole: M.media === 0, k, a: afterThat ? addScaled(cd, B.u, gr * .75) : cd, b: pi, z: depth(mix3(cd, pi, .5)), front: max(front, step01(.1, .4, w) * step01(-.5, .1, s * dot(Bx.s, SEE))), raises: max(w, step01(.1, .4, pi[2] - floorY)) * (1 - P.pl), over: step01(.14, .4, pi[2] - floorY) * step01(-.25, .15, s * dot(Bx.s, SEE)) * (1 - P.pl) });
      hu.push({ c: i % 2 ? '#e8434f' : '#2f8fe0', p: [cd, guide[1][0], pi, pc] }); { const p = paws[paws.length - 1], u = tips8(p, i, A8); if (u) nails.push(u); }
    } paws.push(...nails);
    // ears and gills: each one knows how much it faces the camera
    const apend = [];
    for (const s of [-1, 1]) {
      const fl = P.ear * .5 + P.flick * (s > 0 ? .5 : -.1);
      if (M.ears === 'tiny') {
        const ta = P.lid || 0, n = normalize(comb(comb(H.f, -.42, H.s, s * lerp(.74, .95, ta)), 1, H.u, lerp(.78, .46, ta))), a = addScaled(hc, n, D.rb * .82), pu = addScaled(addScaled(a, normalize(comb(H.u, 1, H.s, s * (.55 - fl))), .135 * (1 - P.orb * .6)), H.f, -.03 + fl * .06);
        apend.push({ id: 'ear', c: col.c, o: col.o, i: col.t, k: [[a, .075, pu, .062]], a, pu, F: H.f, front: step01(-.15, .15, dot(n, SEE)) });
        hu.push({ c: '#27a567', p: [hc, a, pu] });
      } else if (M.ears === 'tips') {
        const ta = P.lid || 0, n = normalize(comb(comb(H.f, -.12, H.s, s * lerp(.64, .92, ta)), 1, H.u, lerp(.82, .42, ta))), T = normalize(comb(H.s, s * lerp(.8, .42, ta), H.u, lerp(-.6, -.9, ta))), bm = addScaled(hc, n, D.rb * .8), height = (M.rings ? .2 : .27) * (M.ear || 1) * (1 - P.orb * .7), up = normalize(comb(comb(H.u, lerp(1, .34, ta), H.s, s * (lerp(.36, .94, ta) - fl * .55)), 1, H.f, -.06 + fl * .5)), pu = addScaled(bm, up, height * lerp(1, P.helmet ? .55 : .84, ta)), an = (M.rings ? .095 : .1) * (M.ear || 1);
        apend.push({ id: 'ear', c: col.c, o: col.o, t: M.tailTip ? col.t : null, k: [[addScaled(bm, T, an), .05, pu, M.rings ? .045 : .024], [addScaled(bm, T, -an), .05, pu, M.rings ? .045 : .024], [bm, .1, pu, M.rings ? .05 : .03]], a: addScaled(bm, up, -.02), b: pu, F: H.f, int: [[addScaled(addScaled(bm, up, .05), H.f, .03), .05, addScaled(mix3(bm, pu, .72), H.f, .02), .016]], i: col.i || col.t, blend: 1, front: step01(-.1, .2, dot(n, SEE)) });
        hu.push({ c: '#27a567', p: [hc, bm, pu] });
      } else if (M.ears === 'long') {
        const ta = P.lid || 0, n = normalize(comb(comb(H.f, lerp(-.16, -.2, ta), H.s, s * lerp(.36, .92, ta)), 1, H.u, lerp(.92, .42, ta))), bm = addScaled(hc, n, D.rb * lerp(.84, .88, ta)), e = (1 - P.orb * .75) * (M.earK || 1) * lerp(1, .9, ta) * (P.helmet ? .64 : 1), gr = M.earK ? .72 : 1, d1 = normalize(comb(comb(H.u, lerp(1, -.42, ta), H.s, s * lerp(.2, .9, ta)), 1, H.f, fl * lerp(1.5, .6, ta) - .1)), d2 = normalize(comb(comb(H.u, lerp(1 + min(0, fl) * .8, -1 + abs(fl) * .7, ta), H.s, s * lerp(.34 + abs(fl) * .3, .22 + abs(fl) * .6, ta)), 1, H.f, fl * lerp(2.6, 1, ta) - .16)), m = addScaled(bm, d1, .24 * e), pu = addScaled(m, d2, .2 * e);
        apend.push({ id: 'ear', c: col.c, o: col.o, k: [[bm, .062 * gr, m, .08 * gr], [m, .08 * gr, pu, .05 * gr]], a: bm, b: pu, F: H.f, int: [[addScaled(bm, H.f, .035 * gr), .026 * gr, addScaled(m, H.f, .035 * gr), .042 * gr], [addScaled(m, H.f, .035 * gr), .042 * gr, addScaled(mix3(m, pu, .8), H.f, .025 * gr), .022 * gr]], i: col.i, blend: 1, front: step01(-.1, .2, dot(n, SEE)) });
        hu.push({ c: '#27a567', p: [hc, bm, m, pu] });
      } else if (M.ears === 'rounded') {
        const ta = P.lid || 0, n = normalize(comb(comb(H.f, -.16, H.s, s * lerp(.7, .92, ta)), 1, H.u, lerp(.74, .42, ta))), oe = M.ear || 1, bm = addScaled(hc, n, rb * .92), pu = addScaled(bm, normalize(comb(n, 1, H.f, fl * .6)), .06 * oe);
        apend.push({ id: 'ear', c: col.or || col.t, o: col.po || col.o, k: [[bm, .1 * oe, pu, .108 * oe]], pu, ir: .06 * oe, i: col.i, F: H.f, front: step01(.05, .5, dot(n, SEE)) * .0 });
        hu.push({ c: '#27a567', p: [hc, bm, pu] });
      } else if (M.ears === 'droopy') { // sheep: at the sides, with a woolly tuft on top
        const a = en(hc, H, -.06, s * .2, .06), cp = P.hatCrowns || 0, pu = en(hc, H, -.08 + fl * .1, s * (.4 - .1 * cp + fl * .04), -.02 - .2 * cp + fl * .24);
        apend.push({ id: 'ear', c: col.or || col.c, o: col.fo || col.o, k: [[a, .05, mix3(a, pu, .6), .072], [mix3(a, pu, .6), .072, pu, .04]], front: step01(-.2, .2, s * dot(H.s, SEE) + .1) });
        hu.push({ c: '#27a567', p: [hc, a, pu] });
        if (s > 0) apend.push({ id: 'wool', c: col.c, o: col.o, k: [[-.1, -.13, .2], [-.1, .13, .2], [.03, 0, .235], [-.16, 0, .25], [.04, -.1, .19], [.04, .1, .19]].map(([f, l, u]) => { const q = en(hc, H, f, l, u); return [q, .1, q, .1]; }), front: 1 });
      } else if (M.ears === 'horns') {
        const n = normalize(comb(comb(H.f, -.3, H.s, s * .46), 1, H.u, .84)), bm = addScaled(hc, n, D.rb * .88), m = addScaled(bm, normalize(comb(comb(H.u, .8, H.f, -.5), 1, H.s, s * .25)), P.helmet ? .07 : .13), pu = addScaled(m, normalize(comb(H.u, 1, H.f, .05)), P.helmet ? .05 : .11), a = en(hc, H, -.08, s * .27, -.02), ap = en(hc, H, -.16 + fl * .1, s * .43, .1 + fl * .2);
        apend.push({ id: 'fin', c: col.b, o: col.bo, k: [[a, .065, ap, .022], [en(hc, H, -.1, s * .27, -.09), .045, en(hc, H, -.17, s * .4, -.05), .02]], front: step01(-.1, .2, s * dot(H.s, SEE) - .1 * dot(H.f, SEE)) });
        apend.push({ id: 'horn', c: '#fff1cf', o: '#d9b981', k: [[bm, .058, m, .044], [m, .044, pu, .016]], front: step01(-.12, .12, dot(n, SEE)) });
        hu.push({ c: '#27a567', p: [hc, bm, m, pu] });
      } else if (M.ears === 'fluffy') { // koala: big, at the sides, with tufts
        const n = normalize(comb(comb(H.s, s * .9, H.u, .5), 1, H.f, -.2 + fl * .25)), bm = addScaled(hc, n, D.rb * .98), k = [[bm, .135, addScaled(bm, n, .05), .13]];
        for (let j = 0; j < 5; j++) { const a = -.95 + j * .5 + fl * .3, q = normalize(comb(H.s, s * cos(a), H.u, sin(a) + .25)); k.push([addScaled(bm, q, .07), .075, addScaled(bm, q, .2), .022]); }
        apend.push({ id: 'ear', c: col.c, o: col.o, k, F: H.f, int: [[addScaled(addScaled(bm, n, .02), H.f, .02), .075, addScaled(addScaled(bm, n, .06), H.f, .02), .07]], i: col.i, front: 0 });
        hu.push({ c: '#27a567', p: [hc, bm] });
      } else if (M.ears === 'tailless') {
      } else if (M.ears === 'floppy') {
        const cp = P.hatCrowns || 0, a = en(hc, H, -.05, s * .2, lerp(.2, .1, cp)), m = en(hc, H, -.05, s * (.31 + fl * -.12), .1 - .13 * cp + fl * -.05), pu = en(hc, H, -.02 + min(0, fl) * .4, s * (.33 - fl * .3), -.1 - .14 * cp - min(0, fl) * .34);
        apend.push({ id: 'ear', c: col.t, o: col.o, k: [[a, .07, m, .092], [m, .092, pu, .078]], front: step01(-.25, .1, s * dot(H.s, SEE) + .12) });
        hu.push({ c: '#27a567', p: [hc, a, m, pu] });
      } else if (M.ears === 'gills') for (let j = 0; j < 3; j++) {
        const e = .62 - j * .52, w = sin(j + fl * 4) * .03, a = en(hc, H, -.08, s * .25, .12 - j * .08), bk = P.helmet ? .5 : 1, m = en(hc, H, -.16, s * (.25 + (.12 + w) * bk), .12 - j * .08 + e * .12 * bk), pu = en(hc, H, -.2 - .04 * j, s * (.25 + (.22 + w) * bk), .12 - j * .08 + (e * .33 + P.ear * .06) * bk);
        apend.push({ id: 'gill', c: col.b, o: col.o, k: [[a, .042, m, .04], [m, .04, pu, .05]], front: step01(.1, .6, s * dot(H.s, SEE) - .25 * dot(H.f, SEE)) });
        if (j === 1) hu.push({ c: '#27a567', p: [hc, a, m, pu] });
      }
    }
    const peek = dot(H.f, SEE), cv = 1 - step01(.75, .97, cc);
    if (M.face === 'beak' && M.beak !== 'toucan') { // the lower half drops as it opens
      const ab = clamp(P.mouth, 0, 1), an = M.beak === 'width', y0 = D.su + .005, base = (f, u) => en(hc, H, D.rb * .8 + f, 0, y0 + u), f = step01(-.12, .16, peek), S2 = (p, s) => addScaled(p, H.s, s);
      const pointerUp = an ? [[S2(base(-.01, .01), -.06), .05, S2(base(.14, .025), -.058), .036], [S2(base(-.01, .01), .06), .05, S2(base(.14, .025), .058), .036], [S2(base(.14, .025), -.058), .036, S2(base(.14, .025), .058), .036], [base(-.01, .02), .064, base(.12, .02), .044]] : [[base(-.02, .01), .072, base(.12, -.02 + .02 * ab), .022]];
      const pointerDown = an ? [[S2(base(0, -.03), -.045), .045, S2(base(.13, -.025 - .1 * ab), -.045), .034], [S2(base(0, -.03), .045), .045, S2(base(.13, -.025 - .1 * ab), .045), .034], [S2(base(.13, -.025 - .1 * ab), -.045), .034, S2(base(.13, -.025 - .1 * ab), .045), .034]] : [[base(-.02, -.03), .052, base(.075, -.045 - .09 * ab), .02]];
      if (ab > .04) apend.push({ id: 'mouth', c: '#8d2b2b', o: '#7c1f24', k: [[base(-.02, -.01), .05, base(.05 + .02 * an, -.03 * ab), .03 * ab + .015]], front: f });
      apend.push({ id: 'beak', c: col.b, o: col.bo, k: pointerDown, front: f }); apend.push({ id: 'beak', c: col.b, o: col.bo, k: pointerUp, front: f, nar: [base(an ? .04 : .02, an ? .075 : .062), H.s, .026] });
    }
    if (M.tuft === 'wool') apend.push({ id: 'wool', c: col.c, o: col.o, k: [[-.03, -.06, .2], [-.03, .06, .2], [.07, 0, .19], [-.02, 0, .24], [.09, -.06, .15], [.09, .06, .15]].map(([f, l, u]) => { const q = en(hc, H, f, l, u); return [q, .075, q, .075]; }), front: step01(-.6, -.1, peek) });
    else if (M.tuft && (P.lid || 0) < .5) apend.push({ id: 'tuft', c: col.f || col.c, o: col.fo || col.o, k: [[-.05, .3, -.12, .42], [0, .31, .0, .44], [.05, .3, .1, .4]].map(([a, u, a2, u2]) => [en(hc, H, a - .02, 0, u * D.rb / .3), .034, en(hc, H, a2 - .03 + P.ear * -.05, 0, u2 * D.rb / .3), .016]), front: .0 });
    if (M.horn) { const n = normalize(comb(H.f, .62, H.u, .8)), a = addScaled(hc, n, D.rb * .9), pu = addScaled(a, normalize(comb(H.f, .5, H.u, .88)), (P.helmet ? .24 : .42) * (1 - P.orb * .6)); apend.push({ id: 'horn', c: '#ffd35c', o: '#d79a1c', a: null, k: [[a, .06, mix3(a, pu, .34), .045], [mix3(a, pu, .34), .045, mix3(a, pu, .68), .029], [mix3(a, pu, .68), .029, pu, .012]], rings: [[.7, '#fff3c0'], [1.6, '#fff3c0'], [2.4, '#fff3c0']], an: .02, front: step01(-.45, -.1, peek) }); hu.push({ c: '#27a567', p: [hc, a, pu] }); }
    if (M.mane) { // locks that arrive a little late to every movement
      const fl = P.ear * .16 + P.flick * .03, orb = (f, s, u, q) => { const p = en(hc, H, f - abs(fl) * (.3 - u) * .4, s + fl * (.35 - u), u); return [p, q, p, q]; }, behind = step01(-.1, .3, -peek);
      apend.push({ id: 'mane', c: col.b, o: col.bo, k: [orb(-.02, 0, .27, .1), orb(-.18, .02, .21, .12), orb(-.3, .02, -.06, .125), orb(-.27, .03, -.31, .1)], front: behind });
      apend.push({ id: 'mane', c: col.b2, o: col.b3, k: [orb(-.27, -.01, .08, .125), orb(-.3, .02, -.19, .12), orb(-.22, .03, -.42, .075)], front: behind });
      apend.push({ id: 'bangs', c: col.b, o: col.bo, k: [[en(hc, H, .03, .06, .26), .072, en(hc, H, .13, .15 + fl, .2), .05], [en(hc, H, .13, .15 + fl, .2), .05, en(hc, H, .15, .21 + fl, .1), .02], [en(hc, H, .03, -.06, .26), .07, en(hc, H, .13, -.15 + fl, .2), .046], [en(hc, H, .13, -.15 + fl, .2), .046, en(hc, H, .15, -.2 + fl, .11), .02]], front: step01(-.25, .1, peek) });
    }
    if (M.spines) { const k = []; for (const [e, n2] of [[1.35, 5], [.86, 7], [.36, 8], [-.1, 8]]) for (let i = 0; i < n2; i++) { const a = PI + (i / (n2 - 1) - .5) * (e > 1 ? 2.6 : 2.9), n = normalize(comb(comb(H.f, cos(a) * cos(e), H.s, sin(a) * cos(e)), 1, H.u, sin(e))), q = addScaled(hc, n, D.rb * .8); k.push([q, .085, addScaled(q, normalize(comb(n, 1, H.f, -.5)), .2 + .02 * (i % 2) + P.ear * .02), .014]); } apend.push({ id: 'spines', c: col.b, o: col.bo, k, front: step01(.0, .45, -peek) }); }
    // tail
    let tail = null; const kc = (1 - step01(.2, .7, P.orb)) * (1 - step01(.2, .8, cc)) * (M.tailK || 1);
    if (M.tail && kc > .03) {
      const T = TAILS[M.tail], n = T.n, pts = []; let p = bi ? addScaled(en(O, RR, 0, 0, 0), normalize(comb(comb(RR.f, -1, RR.u, -.5 * (1 - belly)), 1, B.f, -.6 * belly)), (D.rh + L * .55) * .93) : en(cad, Bt, -rh * T.sale, 0, T.height), dir = turnBy(bi ? RR : Bt, PI, T.rises + P.tailZ * T.elevates, 0); pts.push(p);
      for (let i = 1; i <= n; i++) { dir = turnBy(dir, P.tail * T.shakes, (typeof T.curve === 'function' ? T.curve(i / n) : T.curve) * (1 - P.hangAmt) - (P.hangAmt && i / n > .62 ? .75 * P.hangAmt : 0), 0); if (P.hangAmt && i / n <= .62) { const f = normalize(mix3(dir.f, [0, 0, 1], P.hangAmt * .8)); dir = { f, s: dir.s, u: normalize([dir.s[1] * f[2] - dir.s[2] * f[1], dir.s[2] * f[0] - dir.s[0] * f[2], dir.s[0] * f[1] - dir.s[1] * f[0]].map(v => -v)) }; } p = addScaled(p, dir.f, T.seg * kc); if (p[2] < .06) p[2] = .06; pts.push(p); }
      const ra = j => kc * T.r(j / n), k = []; for (let i = 0; i < n; i++) k.push([pts[i], ra(i), pts[i + 1], ra(i + 1)]);
      tail = { id: 'tail', c: M.tail === 'pompom' && M.ears === 'long' ? col.l : M.tail === 'pompom' && col.or && M.mask ? col.c : col.c, o: col.o, k, front: step01(.02, .45, -dot(Bt.f, SEE) + .1) }; if (n > 2) { tail.a = pts[0]; tail.b = pts[n]; }
      if (M.mane) { tail.c = col.b; tail.o = col.bo; tail.stripes = [[2, 4, col.b2], [6, n, col.b2]]; } if (M.tailTip) tail.stripes = [[n - 3, n, col.l]]; if (M.rings) { tail.rings = [[1.4, col.t], [2.9, col.t], [4.4, col.t]]; tail.stripes = [[n - 1, n, col.t]]; } if (M.tail === 'dragon') tail.stripes = [[n - 1, n, col.b]]; if (M.tail === 'longer' && col.m2) tail.stripes = [[5, n, col.m2]]; if (M.tail === 'longer' && col.r) tail.rings = [2, 3.6, 5.2, 6.8, 8.4].map(i => [i, col.r]); if (M.tail === 'longer' && col.f && col.e) tail.c = col.t; if (M.tail === 'prehensile') tail.rings = [1.5, 3.1, 4.7, 6.3, 7.9, 9.5].map(i => [i, col.r2]); if (M.plates) { tail.c = col.b; tail.o = col.bo; } if (M.beak === 'toucan') tail.stripes = [[0, 1, col.l]]; if (M.tail === 'dino') { tail.rings = [1.2, 2.6, 4, 5.4].map(i => [i, col.r]); tail.an = .05; }
      hu.push({ c: '#8a4fd6', p: [cad, ...pts] });
    }
    // wings and spines
    const extras = [], kx = 1 - step01(.2, .7, P.orb); features8(head, apend, extras, A8);
    if (M.spikes && kx > .03) for (const f of [-.27, -.08, .11]) { const q = en(O, f > 0 ? Bd : Bt, f, 0, rm * .93), pu = addScaled(addScaled(q, B.u, .13 * kx), B.f, -.07 * kx); extras.push({ id: 'spike', c: col.b, o: col.bo, k: [[q, .05 * kx, pu, .014 * kx]], front: 1 }); }
    if (M.wings && kx > .03) for (const s of [-1, 1]) {
      const w = .72 + P.tailZ * .7 + max(0, P.z - D.z) * 1.6 + P.tail * .22 * s, out = comb(B.s, s * cos(w), B.u, sin(w)), q = en(O, Bd, .08, s * .13, rm * .72), f = (a, d) => addScaled(addScaled(q, out, a * kx), B.f, -d * kx), t1 = f(.5, -.02), t2 = f(.46, .3), t3 = f(.2, .42);
      extras.push({ id: 'wing', c: col.b, o: col.bo, k: [[q, .042, t1, .02], [q, .042, t2, .018], [q, .042, t3, .018]], cloth: [q, t1, addScaled(mix3(t1, t2, .5), addScaled(q, mix3(t1, t2, .5), -1), .16), t2, addScaled(mix3(t2, t3, .5), addScaled(q, mix3(t2, t3, .5), -1), .16), t3], veins: [[q, t2]], front: step01(-.15, .3, s * dot(B.s, SEE) * .7 + dot(B.u, SEE) * .5 - dot(B.f, SEE) * .45) });
    }
    if (M.shell) { const q = en(O, B, -.02 * kx, 0, .075 * kx + .02), r = rm * lerp(1.1, 1.17, kx); extras.push({ id: 'shell', c: col.b, o: col.bo, C: q, r, edge: 1, k: [[en(q, Bt, -.1 * kx, 0, 0), r * .95, en(q, Bd, .1 * kx, 0, 0), r * .92]], front: 1 }); }
    if (M.spines) { // three rings of spines; curled into a ball, they cover it completely
      const k = [[addScaled(cad, B.u, .05), rh * .93, addScaled(med, B.u, .055), rm * .95], [addScaled(med, B.u, .055), rm * .95, addScaled(chestPt, B.u, .05), rc * .86]], bo = step01(.25, .85, P.orb), tip = .15 + .05 * P.resp * .2 + .05 * clamp(P.fright, 0, 1);
      for (const [f, n2] of [[-.36, 7], [-.24, 9], [-.08, 10], [.08, 10], [.22, 8]]) for (let i = 0; i < n2; i++) { const a = lerp(.02, -.9 * bo, 1) + i / (n2 - 1) * (PI + 1.8 * bo) + (n2 % 2 ? 0 : .06), n = normalize(comb(comb(B.s, cos(a), B.u, sin(a)), 1, B.f, f * 1.5 - .25)), q = addScaled(en(O, f > 0 ? Bd : Bt, f * b * .8, 0, .03 * (1 - bo)), n, rm * .82); k.push([q, .08, addScaled(q, normalize(comb(n, 1, B.f, -.45 * (1 - bo))), tip + rm * .16), .012]); }
      extras.push({ id: 'spines', c: col.b, o: col.bo, k, topline: 1, front: 1 }); }
    if (M.quick === 'skateboard' && slideAmt > .02) { const e = slideAmt, w = P.claw ? 0 : 0, board = (f, s, z) => en([P.x * .5, 0, 0], root, f * e, s, z * e), T = [], edge = s => [[-.62, .2], [-.46, .125], [.46, .125], [.62, .2]].map(([f, z]) => board(f, s, z)), b1 = edge(-.14), b2 = edge(.14); for (const l of [b1, b2]) for (let i = 0; i < 3; i++) T.push([l[i], .024, l[i + 1], .024]); T.push([b1[0], .024, b2[0], .024], [b1[3], .024, b2[3], .024]);
      extras.push({ id: 'wheel', c: '#fff3d6', o: '#c9b48c', k: [-1, 1].flatMap(s => [-.36, .36].map(f => { const p = board(f, s * .13, .055); return [p, .052 * e, p, .052 * e]; })), front: 0 }); extras.push({ id: 'board', c: '#e8434f', o: '#a82a38', k: T, cloth: [...b1, ...b2.reverse()], front: 0 }); }
    hu.unshift({ c: '#f0a400', p: [cad, med, chestPt, cue, hc, mouth] });
    const headFront = (bi ? lerp(1, step01(-.25, -.18, .8 * dot(B.f, SEE) + .5 * dot(B.u, SEE)), max(belly, P.orb, P.pl)) : step01(-.25, -.18, .8 * dot(Bd.f, SEE) + .5 * dot(Bd.u, SEE))) * cv;
    return { body, head, paws, apend, tail, extras, bones: hu, H, hc, mouth, O, B, D, root, RR, col, M, P, headFront, bi, belly, A: A8 };
  }

  /* ───────────── Painting ───────────── */
  function makeBrush(ctx, S) {
    const X = p => p[0] * S, Y = p => (p[1] * SP - p[2] * CP) * S;
    function capsule(k, e) {
      const x1 = X(k[0]), y1 = Y(k[0]), r1 = k[1] * S + e, x2 = X(k[2]), y2 = Y(k[2]), r2 = k[3] * S + e, dx = x2 - x1, dy = y2 - y1, d = Math.hypot(dx, dy);
      if (d <= abs(r1 - r2) + .01) { const g = r1 > r2; const x = g ? x1 : x2, y = g ? y1 : y2, r = max(r1, r2); ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU); ctx.closePath(); return; }
      const a = Math.atan2(dy, dx), o = Math.acos((r1 - r2) / d);
      ctx.moveTo(x1 + cos(a + o) * r1, y1 + sin(a + o) * r1);
      ctx.arc(x1, y1, r1, a + o, a - o + TAU); ctx.arc(x2, y2, r2, a - o, a + o); ctx.closePath();
    }
    const traceTo = (pz, e) => { ctx.beginPath(); for (const k of pz.k) capsule(k, e); if (pz.cloth) { const q = pz.cloth.map(p => [X(p), Y(p)]); let a = 0; for (let i = 0; i < q.length; i++) { const p = q[i], n = q[(i + 1) % q.length]; a += p[0] * n[1] - n[0] * p[1]; } if (a < 0) q.reverse(); q.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); } };
    // decal on a sphere: (x,y) in radians from n0; whatever falls behind sticks to the edge
    function decal(C, r, n0, rgt, arr) {
      const vis = dot(n0, SEE);
      return {
        vis, p(x, y) {
          const q = Math.hypot(x, y) || 1e-6, sq = sin(q) / q; let n = [0, 1, 2].map(i => n0[i] * cos(q) + (rgt[i] * x + arr[i] * y) * sq);
          const v = dot(n, SEE); if (v < 0) n = normalize(addScaled(n, SEE, -v));
          return [X(C) + n[0] * r * S, Y(C) + (n[1] * SP - n[2] * CP) * r * S];
        }
      };
    }
    function polygon(pts, close) { ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); if (close) ctx.closePath(); }
    const ellipseAt = (c, x, y, rx, ry) => { const o = []; for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; o.push(c.p(x + cos(a) * rx, y + sin(a) * ry)); } return o; };
    return { X, Y, traceTo, capsule, decal, polygon, ellipseAt, usar(c) { ctx = c; } };
  }
  function frameBoxDecal(H, yaw, elev) {
    const G = turnBy(H, yaw, elev, 0); return { n: G.f, rgt: G.s, arr: G.u };
  }

  const circ = (x, y, r) => c => { c.beginPath(); c.arc(x, y, r, 0, TAU); }, oval = (x, y, a, b, g = 0) => c => { c.beginPath(); c.ellipse(x, y, a, b, g, 0, TAU); };
  const tint = (c, f, col) => { f(c); c.fillStyle = col; c.fill(); };
  const ACCESSORIES = {
    eggshell: { // half of the egg it hatched from
      edge: [[-.265, .1], [-.2, .02], [-.13, .11], [-.055, .025], [.03, .115], [.105, .03], [.175, .11], [.235, .035], [.265, .1]],
      dome(c) { c.beginPath(); c.moveTo(-.265, .1); c.bezierCurveTo(-.3, -.16, -.13, -.3, 0, -.3); c.bezierCurveTo(.13, -.3, .3, -.16, .265, .1); for (let i = ACCESSORIES.eggshell.edge.length - 2; i > 0; i--) c.lineTo(ACCESSORIES.eggshell.edge[i][0], ACCESSORIES.eggshell.edge[i][1]); c.closePath(); },
      shape() { return [this.dome]; },
      paintOn(c, v, l) { this.dome(c); c.fillStyle = '#fff4da'; c.fill(); c.save(); c.clip(); for (const [x, y, r] of [[-.13, -.12, .05], [.09, -.2, .04], [.16, -.02, .055], [-.04, .0, .03], [-.2, .03, .03], [.02, -.11, .022]]) tint(c, oval(x, y, r, r * .86, .4), '#a9d36b'); tint(c, oval(-.1, -.19, .06, .035, -.6), 'rgba(255,255,255,.85)'); tint(c, oval(.24, -.02, .1, .3, .12), 'rgba(120,80,30,.16)'); c.strokeStyle = '#c9ad7c'; c.lineWidth = Math.max(l * .8, .012); c.beginPath(); c.moveTo(.105, .03); c.lineTo(.08, -.05); c.lineTo(.12, -.09); c.moveTo(-.2, .02); c.lineTo(-.175, -.05); c.stroke(); c.restore(); }
    },
    wool: {
      dome: c => { c.beginPath(); c.moveTo(-.265, .1); c.bezierCurveTo(-.28, -.16, -.13, -.27, 0, -.27); c.bezierCurveTo(.13, -.27, .28, -.16, .265, .1); c.closePath(); }, spin: c => { c.beginPath(); c.roundRect(-.3, .02, .6, .13, .06); },
      shape() { return [this.dome, this.spin, circ(0, -.3, .09)]; },
      paintOn(c, v, l) { tint(c, this.dome, '#3f86cc'); c.save(); c.clip(); tint(c, oval(.2, -.04, .16, .34, .2), '#2f6cab'); c.lineWidth = .05; c.strokeStyle = '#fff3dc'; c.beginPath(); for (let i = 0; i <= 8; i++) c[i ? 'lineTo' : 'moveTo'](-.3 + i * .075, -.075 + (i % 2 ? -.045 : .015)); c.stroke(); c.restore(); this.spin(c); c.fillStyle = '#fff3dc'; c.fill(); c.strokeStyle = '#dcc7a4'; c.lineWidth = Math.max(l, .014); for (let i = -4; i <= 4; i++) { c.beginPath(); c.moveTo(i * .062, .035); c.lineTo(i * .062, .135); c.stroke(); } tint(c, circ(0, -.3, .09), '#fff3dc'); tint(c, circ(.025, -.275, .05), '#eddcbb'); }
    },
    flowers: {
      spots: [[-.25, .05, .075, '#ff8fab'], [-.135, -.02, .085, '#fff6e0'], [0, -.045, .095, '#ff6f91'], [.135, -.02, .085, '#ffd24a'], [.25, .05, .075, '#b79cf0']],
      shape() { return this.spots.flatMap(([x, y, r]) => [circ(x, y, r), circ(x - r * .7, y + r * .75, r * .5)]); },
      paintOn(c) { for (const [x, y, r] of this.spots) { tint(c, oval(x - r * .75, y + r * .7, r * .62, r * .34, .6), '#6cbf5a'); tint(c, oval(x + r * .75, y + r * .7, r * .62, r * .34, -.6), '#57a848'); } for (const [x, y, r, k] of this.spots) { for (let i = 0; i < 5; i++) tint(c, circ(x + cos(i / 5 * TAU - PI / 2) * r * .56, y + sin(i / 5 * TAU - PI / 2) * r * .56, r * .5), k); tint(c, circ(x, y, r * .34), k === '#ffd24a' ? '#f08a3c' : '#ffd24a'); } }
    },
    leaves: {
      leaf: (x, y, g, e) => c => { const q = (a, b) => [x + (a * cos(g) - b * sin(g)) * e, y + (a * sin(g) + b * cos(g)) * e], P = [[0, .16], [-.05, .06], [-.17, .08], [-.13, 0], [-.2, -.07], [-.09, -.08], [-.08, -.17], [0, -.25], [.08, -.17], [.09, -.08], [.2, -.07], [.13, 0], [.17, .08], [.05, .06]]; c.beginPath(); P.forEach((p, i) => { const z = q(p[0], p[1]); i ? c.lineTo(z[0], z[1]) : c.moveTo(z[0], z[1]); }); c.closePath(); },
      shape() { return [this.leaf(-.09, -.02, -.5, .85), this.leaf(.08, -.05, .35, 1)]; },
      paintOn(c, v, l) { for (const [x, y, g, e, k, o] of [[-.09, -.02, -.5, .85, '#f2a72e', '#b9721a'], [.08, -.05, .35, 1, '#e2592c', '#9d3716']]) { tint(c, this.leaf(x, y, g, e), k); c.strokeStyle = o; c.lineWidth = Math.max(l, .016); c.beginPath(); for (const [a, b] of [[0, -.19], [-.11, -.05], [.11, -.05]]) { c.moveTo(x - .14 * e * sin(g), y + .14 * e * cos(g)); c.lineTo(x + (a * cos(g) - b * sin(g)) * e, y + (a * sin(g) + b * cos(g)) * e); } c.stroke(); } }
    },
    party: {
      cone: c => { c.beginPath(); c.moveTo(-.18, .06); c.lineTo(-.012, -.37); c.quadraticCurveTo(0, -.39, .012, -.37); c.lineTo(.18, .06); c.quadraticCurveTo(0, .12, -.18, .06); c.closePath(); },
      shape() { return [this.cone, circ(0, -.39, .062)]; },
      paintOn(c) { tint(c, this.cone, '#4fa8e8'); c.save(); c.clip(); c.lineWidth = .055; for (const [y, k] of [[.02, '#ffd24a'], [-.12, '#ff6f91'], [-.26, '#ffd24a']]) { c.strokeStyle = k; c.beginPath(); c.moveTo(-.22, y + .05); c.quadraticCurveTo(0, y + .07, .22, y - .03); c.stroke(); } tint(c, oval(.12, -.1, .06, .3, -.35), 'rgba(20,50,90,.18)'); c.restore(); tint(c, circ(0, -.39, .062), '#ff6f91'); tint(c, circ(-.018, -.408, .02), '#ffd0dc'); }
    },
    flower: {
      shape: () => [0, 1, 2, 3, 4].map(i => circ(cos(i / 5 * TAU - PI / 2) * .1, .04 + sin(i / 5 * TAU - PI / 2) * .08, .08)),
      paintOn(c) { for (const [r, k] of [[.08, '#ff5d73'], [.055, '#ff8494']]) for (let i = 0; i < 5; i++) tint(c, circ(cos(i / 5 * TAU - PI / 2) * .1, .04 + sin(i / 5 * TAU - PI / 2) * .08, r), k); tint(c, circ(0, .04, .055), '#ffd24a'); }
    },
    christmas: {
      cone: v => c => { c.beginPath(); c.moveTo(-.2, .02); c.quadraticCurveTo(-.17, -.24, .02 + v * .3, -.35); c.quadraticCurveTo(.22 + v, -.4, .3 + v, -.14); c.quadraticCurveTo(.15 + v * .5, -.24, .2, .02); c.closePath(); },
      stripe: c => { c.beginPath(); c.roundRect ? c.roundRect(-.24, -.045, .48, .115, .055) : c.rect(-.24, -.045, .48, .115); },
      shape(v) { return [this.cone(v), this.stripe, circ(.3 + v, -.12, .07)]; },
      paintOn(c, v, l) { tint(c, this.cone(v), '#d8323c'); c.save(); c.clip(); tint(c, oval(.16, -.08, .14, .3, .3), '#b3222e'); c.restore(); this.stripe(c); c.fillStyle = '#fff'; c.fill(); c.strokeStyle = '#d9c8b4'; c.lineWidth = l; c.stroke(); tint(c, circ(.3 + v, -.12, .07), '#fff'); tint(c, circ(.32 + v, -.1, .035), '#eadfce'); }
    },
    crown: {
      body: c => { c.beginPath(); c.moveTo(-.19, .05); c.lineTo(-.23, -.17); c.lineTo(-.11, -.08); c.lineTo(0, -.23); c.lineTo(.11, -.08); c.lineTo(.23, -.17); c.lineTo(.19, .05); c.quadraticCurveTo(0, .1, -.19, .05); c.closePath(); },
      shape() { return [this.body, circ(-.23, -.18, .03), circ(0, -.24, .03), circ(.23, -.18, .03)]; },
      paintOn(c) { tint(c, this.body, '#ffc93c'); c.save(); c.clip(); tint(c, oval(.17, 0, .12, .3), '#e59a1c'); c.restore(); for (const [x, y, k] of [[-.23, -.18, '#ff5d73'], [0, -.24, '#3aa7e0'], [.23, -.18, '#ff5d73']]) tint(c, circ(x, y, .03), k); tint(c, oval(0, .0, .035, .045), '#e3344b'); tint(c, circ(-.1, .005, .022), '#fff3cf'); tint(c, circ(.1, .005, .022), '#fff3cf'); }
    },
    strawHat: {
      wing: oval(0, .03, .4, .095), hatCrown: c => { c.beginPath(); c.moveTo(-.2, .02); c.quadraticCurveTo(-.2, -.22, 0, -.22); c.quadraticCurveTo(.2, -.22, .2, .02); c.quadraticCurveTo(0, .08, -.2, .02); c.closePath(); },
      shape() { return [this.wing, this.hatCrown]; },
      paintOn(c, v, l) { tint(c, this.wing, '#edc568'); c.save(); c.clip(); tint(c, oval(.06, .07, .4, .07), '#cf9f3e'); c.restore(); tint(c, this.hatCrown, '#f4d27c'); c.save(); c.clip(); tint(c, oval(.17, -.06, .1, .22), '#d9ab4a'); c.fillStyle = '#d8323c'; c.fillRect(-.3, -.045, .6, .06); c.strokeStyle = '#cf9f3e'; c.lineWidth = l; for (const y of [-.17, -.12, -.08]) { c.beginPath(); c.moveTo(-.2, y); c.quadraticCurveTo(0, y + .03, .2, y); c.stroke(); } c.restore(); }
    },
    bowTop: {
      bow: s => c => { c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(s * .08, -.17, s * .26, -.17, s * .24, 0); c.bezierCurveTo(s * .26, .13, s * .08, .13, 0, 0); c.closePath(); },
      shape() { return [this.bow(-1), this.bow(1), circ(0, 0, .06)]; },
      paintOn(c) { tint(c, this.bow(-1), '#ff5d8a'); tint(c, this.bow(1), '#f0447a'); tint(c, oval(-.12, -.03, .05, .035, .4), '#ff9dbb'); tint(c, oval(.12, -.03, .05, .035, -.4), '#ff86ab'); tint(c, circ(0, 0, .06), '#d92e64'); }
    }
  };
  /* Hats with texture: knitted wool, pleated velvet, braided straw, metal and satin. */
  const gradientOf = (c, x0, y0, x1, y1, l) => { const g = c.createLinearGradient(x0, y0, x1, y1); l.forEach((k, i) => g.addColorStop(i / (l.length - 1), k)); return g; };
  const furry = (x, y, a, b, n, d, s = 0) => c => { c.beginPath(); for (let i = 0; i <= n; i++) { const g = i / n * TAU, h = (i + .5) / n * TAU, r = 1 + (i * 7 % 5 / 5 - .4) * .06, px = x + cos(g) * a * r, py = y + sin(g) * b * r; if (!i) c.moveTo(px, py); else { const m = (i - .5) / n * TAU; c.quadraticCurveTo(x + cos(m) * (a + d) * 1.02, y + sin(m) * (b + d) * 1.02, px, py); } void h; } c.closePath(); void s; };
  const pompom = (c, x, y, r, light, mid, dark) => { tint(c, furry(x, y, r * .92, r * .92, 13, r * .16), mid); tint(c, furry(x - r * .14, y - r * .16, r * .66, r * .64, 11, r * .12), light); c.strokeStyle = dark; c.lineWidth = r * .1; c.beginPath(); for (let i = 0; i < 11; i++) { const g = i / 11 * TAU + .3, a = r * (i % 2 ? .5 : .68), b = a + r * .24; c.moveTo(x + cos(g) * a, y + sin(g) * a); c.lineTo(x + cos(g + .16) * b, y + sin(g + .16) * b); } c.stroke(); };
  Object.assign(ACCESSORIES, {
    ballCap: { // the visor points where the head is looking
      helmet: c => { c.beginPath(); c.moveTo(-.265, .085); c.bezierCurveTo(-.285, -.13, -.16, -.245, 0, -.25); c.bezierCurveTo(.16, -.245, .285, -.13, .265, .085); c.quadraticCurveTo(0, .165, -.265, .085); c.closePath(); },
      visor: m => c => { const P = (a, r, h = 0) => [(m.f[0] * cos(a) + m.s[0] * sin(a)) * r, .07 + (m.f[1] * cos(a) + m.s[1] * sin(a)) * r + h]; c.beginPath(); for (let i = 0; i <= 14; i++) { const a = -1.12 + i / 14 * 2.24, q = P(a, .25 + .165 * Math.pow(cos(a * 1.1), .6)); i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); } for (let i = 8; i >= 0; i--) { const q = P(-1.12 + i / 8 * 2.24, .22); c.lineTo(q[0], .07 + (q[1] - .07) * .3); } c.closePath(); },
      shape(v, m) { return [this.helmet, this.visor(m), circ(0, -.255, .03)]; },
      paintOn(c, v, l, m) {
        const h = Math.max(l * .8, .011), vis = () => { this.visor(m)(c); c.fillStyle = '#2b4f91'; c.fill(); c.save(); c.clip(); c.translate(0, -.016); this.visor(m)(c); c.fillStyle = '#4a78cc'; c.fill(); c.restore(); c.strokeStyle = '#1e3a70'; c.lineWidth = h; this.visor(m)(c); c.stroke(); c.save(); c.translate(m.f[0] * .05, .012 + m.f[1] * .05); c.scale(.86, .86); c.setLineDash && c.setLineDash([.02, .018]); c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = h * .7; this.visor(m)(c); c.stroke(); c.setLineDash && c.setLineDash([]); c.restore(); };
        if (m.f[2] < 0) vis(); this.helmet(c); c.fillStyle = gradientOf(c, -.2, -.22, .22, .1, ['#f8f4ea', '#efe7d6', '#cdbfa4']); c.fill(); c.save(); c.clip();
        c.strokeStyle = 'rgba(150,130,96,.65)'; c.lineWidth = h; c.beginPath(); for (const a of [0, PI / 3, 2 * PI / 3, PI, 4 * PI / 3, 5 * PI / 3]) { const x = m.f[0] * cos(a) + m.s[0] * sin(a), y = m.f[1] * cos(a) + m.s[1] * sin(a), d = m.f[2] * cos(a) + m.s[2] * sin(a); if (d < -.2) continue; c.moveTo(0, -.25); c.quadraticCurveTo(x * .27, -.2 + y * .1, x * .28, .09 + y * .2); } c.stroke();
        const k = m.f[2]; if (k > .05) { const x = m.f[0] * .21, y = -.055 + m.f[1] * .16, e = .35 + .65 * k; c.save(); c.translate(x, y); c.scale(Math.max(.3, e), 1); tint(c, oval(0, .022, .048, .038), '#e0473f'); for (const [a, b, r] of [[-.056, -.018, .018], [-.02, -.046, .02], [.022, -.046, .02], [.057, -.018, .018]]) tint(c, circ(a, b, r), '#e0473f'); c.restore(); }
        tint(c, oval(.22, -.02, .09, .26, .1), 'rgba(120,96,56,.22)'); tint(c, oval(-.12, -.15, .06, .09, .5), 'rgba(255,255,255,.5)'); c.restore(); tint(c, circ(0, -.255, .03), '#2b4f91'); tint(c, circ(-.006, -.262, .018), '#5f8cdd'); if (m.f[2] >= 0) vis(); }
    },
    beret: {
      plateDisc: v => c => { c.beginPath(); c.moveTo(-.3, .01); c.bezierCurveTo(-.36, -.12, -.18, -.235, .06, -.225); c.bezierCurveTo(.28, -.215, .4 + v * .2, -.09, .35 + v * .2, .015); c.bezierCurveTo(.31 + v * .1, .1, .18, .085, .1, .075); c.bezierCurveTo(-.05, .1, -.25, .1, -.3, .01); c.closePath(); },
      shape(v) { return [this.plateDisc(v), c => { c.beginPath(); c.roundRect(-.215, .02, .43, .1, .05); }, oval(.045, -.245, .018, .034, .2)]; },
      paintOn(c, v, l) {
        const h = Math.max(l * .7, .01); c.beginPath(); c.roundRect(-.215, .02, .43, .1, .05); c.fillStyle = gradientOf(c, -.2, 0, .2, 0, ['#5a2340', '#7a3155', '#4a1b34']); c.fill(); tint(c, oval(.045, -.245, .018, .034, .2), '#6a2949');
        this.plateDisc(v)(c); c.fillStyle = gradientOf(c, -.2, -.22, .2, .1, ['#b34f7e', '#963e69', '#6a2949']); c.fill(); c.save(); c.clip(); tint(c, oval(.2, .06, .3, .09, .05), 'rgba(50,10,32,.32)'); tint(c, oval(-.1, -.14, .13, .045, -.35), 'rgba(255,190,220,.26)'); c.strokeStyle = 'rgba(50,10,32,.36)'; c.lineWidth = .018; c.lineCap = 'round'; c.beginPath(); c.moveTo(.045, -.2); c.quadraticCurveTo(-.02, -.12, -.12, .02); c.moveTo(.06, -.2); c.quadraticCurveTo(.16, -.12, .2, -.01); c.moveTo(.07, -.205); c.quadraticCurveTo(.22, -.16, .3, -.06); c.stroke();
        c.fillStyle = 'rgba(255,220,236,.2)'; for (let i = 0; i < 34; i++) tint(c, circ(-.28 + (i * 37 % 61) / 61 * .6, -.2 + (i * 53 % 47) / 47 * .26, h * .5), 'rgba(255,220,236,.22)'); c.restore(); c.strokeStyle = 'rgba(255,200,226,.3)'; c.lineWidth = h; c.beginPath(); c.moveTo(-.2, .055); c.quadraticCurveTo(0, .085, .2, .055); c.stroke(); }
    },
    cowboy: {
      wing: c => { c.beginPath(); c.moveTo(-.45, -.075); c.bezierCurveTo(-.4, .02, -.22, .015, -.13, .02); c.lineTo(.13, .02); c.bezierCurveTo(.22, .015, .4, .02, .45, -.075); c.bezierCurveTo(.47, .06, .3, .15, 0, .15); c.bezierCurveTo(-.3, .15, -.47, .06, -.45, -.075); c.closePath(); },
      hatCrown: c => { c.beginPath(); c.moveTo(-.215, .055); c.bezierCurveTo(-.2, -.06, -.2, -.2, -.14, -.255); c.bezierCurveTo(-.09, -.3, -.04, -.25, 0, -.235); c.bezierCurveTo(.04, -.25, .09, -.3, .14, -.255); c.bezierCurveTo(.2, -.2, .2, -.06, .215, .055); c.quadraticCurveTo(0, .11, -.215, .055); c.closePath(); },
      shape() { return [this.wing, this.hatCrown]; },
      paintOn(c, v, l) {
        const h = Math.max(l * .7, .01); this.wing(c); c.fillStyle = gradientOf(c, -.4, -.05, .4, .12, ['#c98a4e', '#a8683a', '#7b4522']); c.fill(); c.save(); c.clip(); tint(c, oval(0, .055, .29, .05), 'rgba(60,28,8,.4)'); c.strokeStyle = 'rgba(255,214,160,.5)'; c.lineWidth = h; c.beginPath(); c.moveTo(-.43, -.03); c.bezierCurveTo(-.36, .09, -.2, .128, 0, .128); c.bezierCurveTo(.2, .128, .36, .09, .43, -.03); c.stroke(); c.restore();
        this.hatCrown(c); c.fillStyle = gradientOf(c, -.18, -.24, .2, .06, ['#d39a5c', '#b3733f', '#80491f']); c.fill(); c.save(); c.clip(); tint(c, x => { x.beginPath(); x.moveTo(-.07, -.29); x.bezierCurveTo(-.05, -.19, -.03, -.13, 0, -.1); x.bezierCurveTo(.03, -.13, .05, -.19, .07, -.29); x.closePath(); }, 'rgba(70,32,10,.36)'); tint(c, oval(.19, -.08, .07, .22, .05), 'rgba(70,32,10,.32)'); tint(c, oval(-.12, -.17, .035, .09, .15), 'rgba(255,222,176,.4)');
        c.beginPath(); c.moveTo(-.24, -.025); c.quadraticCurveTo(0, .03, .24, -.025); c.lineTo(.24, .045); c.quadraticCurveTo(0, .1, -.24, .045); c.closePath(); c.fillStyle = gradientOf(c, -.2, 0, .2, 0, ['#6b3517', '#4d240d', '#35170a']); c.fill(); c.fillStyle = '#ffd56a'; for (let i = -4; i <= 4; i++) if (i) tint(c, circ(i * .048, .036 - i * i * .0012, .009), '#ffd56a'); c.restore();
        c.beginPath(); for (let i = 0; i < 10; i++) { const a = -PI / 2 + i / 10 * TAU, r = i % 2 ? .024 : .052; c.lineTo(cos(a) * r, .034 + sin(a) * r); } c.closePath(); c.fillStyle = gradientOf(c, -.04, 0, .04, .07, ['#fff0b4', '#ffc93c', '#c98a14']); c.fill(); c.strokeStyle = '#7d4c08'; c.lineWidth = h; c.stroke(); }
    },
    chef: {
      cloud: v => c => { c.beginPath(); for (const [x, y, r] of [[-.2 + v * .4, -.2, .13], [-.08 + v * .5, -.285, .135], [.09 + v * .5, -.285, .135], [.21 + v * .4, -.2, .13], [0, -.17, .19]]) { c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU); } c.rect(-.19, -.17, .38, .16); }, ribbon: c => { c.beginPath(); c.moveTo(-.205, -.06); c.quadraticCurveTo(0, -.02, .205, -.06); c.lineTo(.22, .085); c.quadraticCurveTo(0, .14, -.22, .085); c.closePath(); },
      shape(v) { return [this.cloud(v), this.ribbon]; },
      paintOn(c, v, l) {
        const h = Math.max(l * .7, .01); this.cloud(v)(c); c.fillStyle = gradientOf(c, -.2, -.36, .2, 0, ['#ffffff', '#f7f4ee', '#d9d2c4']); c.fill(); c.save(); c.clip(); c.strokeStyle = 'rgba(150,138,116,.5)'; c.lineWidth = .016; c.lineCap = 'round'; c.beginPath(); for (const [x, w] of [[-.12, -.06], [-.04, -.02], [.045, .03], [.125, .07]]) { c.moveTo(x, -.05); c.quadraticCurveTo(x + w * .4, -.13, x + w + v * .3, -.2); } c.stroke(); for (const [x, y, r] of [[-.08 + v * .5, -.285, .135], [.09 + v * .5, -.285, .135]]) { c.strokeStyle = 'rgba(150,138,116,.34)'; c.beginPath(); c.arc(x, y, r * .96, .3, 1.5); c.stroke(); } tint(c, oval(.26 + v * .4, -.16, .09, .15, .2), 'rgba(140,126,100,.2)'); tint(c, oval(-.12 + v * .4, -.31, .05, .03, -.5), '#ffffff'); c.restore();
        this.ribbon(c); c.fillStyle = gradientOf(c, -.2, 0, .2, 0, ['#ffffff', '#f3eee4', '#cfc6b4']); c.fill(); c.save(); c.clip(); c.strokeStyle = 'rgba(150,138,116,.42)'; c.lineWidth = h; c.beginPath(); for (let i = -5; i <= 5; i++) { c.moveTo(i * .038, -.07); c.lineTo(i * .04, .14); } c.stroke(); tint(c, oval(0, -.05, .23, .025), 'rgba(120,106,80,.3)'); c.restore(); }
    },
    flowers: { ...ACCESSORIES.flowers,
      paintOn(c, v, l) {
        const L = this.spots, leaf = (x, y, a, b, g, k, o) => { tint(c, oval(x, y, a, b, g), k); c.strokeStyle = o; c.lineWidth = Math.max(l * .7, .009); c.beginPath(); c.moveTo(x - cos(g) * a * .8, y - sin(g) * a * .8); c.lineTo(x + cos(g) * a * .7, y + sin(g) * a * .7); c.stroke(); };
        for (const [x, y, r] of L) { leaf(x - r * .75, y + r * .7, r * .62, r * .34, .6, '#6cbf5a', '#3f8a3a'); leaf(x + r * .75, y + r * .7, r * .62, r * .34, -.6, '#4f9f45', '#2f7434'); }
        for (const [x, y, r, k] of L) { const light = lerpColor(k, '#ffffff', .42), osc = lerpColor(k, '#7a1f4a', .3), p = i => [x + cos(i / 5 * TAU - PI / 2) * r * .56, y + sin(i / 5 * TAU - PI / 2) * r * .56]; tint(c, circ(x + r * .06, y + r * .12, r * .92), 'rgba(40,20,20,.18)');
          for (let i = 0; i < 5; i++) { const q = p(i); tint(c, circ(q[0], q[1], r * .52), osc); tint(c, circ(q[0] - r * .03, q[1] - r * .035, r * .47), k); tint(c, circ(q[0] + (q[0] - x) * .28 - r * .06, q[1] + (q[1] - y) * .28 - r * .07, r * .24), light); } c.strokeStyle = osc; c.lineWidth = Math.max(l * .6, .008); c.beginPath(); for (let i = 0; i < 5; i++) { const q = p(i); c.moveTo(x, y); c.lineTo(x + (q[0] - x) * 1.15, y + (q[1] - y) * 1.15); } c.stroke();
          const centerCol = k === '#ffd24a' ? ['#d9682a', '#f6a24c'] : ['#e2a21c', '#ffe07a']; tint(c, circ(x, y, r * .34), centerCol[0]); tint(c, circ(x - r * .05, y - r * .06, r * .25), centerCol[1]); } }
    },
    leaves: { ...ACCESSORIES.leaves,
      paintOn(c, v, l) { for (const [x, y, g, e, a, k, o] of [[-.09, -.02, -.5, .85, '#ffd061', '#e0901f', '#9c5c12'], [.08, -.05, .35, 1, '#f58a45', '#c23d1f', '#7f2510']]) { const q = (a, b) => [x + (a * cos(g) - b * sin(g)) * e, y + (a * sin(g) + b * cos(g)) * e], P0 = q(0, -.25), P1 = q(0, .1), line = (l0, w, col) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); for (const [a, b, d, f] of l0) { const m = q(a, b), n = q(d, f); c.moveTo(m[0], m[1]); c.lineTo(n[0], n[1]); } c.stroke(); };
        this.leaf(x, y, g, e)(c); c.fillStyle = gradientOf(c, P0[0], P0[1], P1[0], P1[1], [a, k]); c.fill(); c.save(); c.clip(); c.beginPath(); for (const m of [[0, .2], [0, -.28], [.3, -.28], [.3, .2]]) { const n = q(m[0], m[1]); c.lineTo(n[0], n[1]); } c.closePath(); c.fillStyle = 'rgba(90,20,6,.2)'; c.fill(); c.restore();
        line([[0, .16, 0, -.2], [0, .04, -.12, -.05], [0, .04, .12, -.05]], Math.max(l, .016), o); line([[0, -.07, -.055, -.135], [0, -.07, .055, -.135], [-.07, -.012, -.1, .05], [.07, -.012, .1, .05], [-.06, -.005, -.12, -.015], [.06, -.005, .12, -.015]], Math.max(l * .6, .009), o); } }
    },
    party: { ...ACCESSORIES.party,
      paintOn(c, v, l) {
        this.cone(c); c.fillStyle = '#4fa8e8'; c.fill(); c.save(); c.clip(); c.lineWidth = .055; for (const [y, k] of [[.02, '#ffd24a'], [-.12, '#ff6f91'], [-.26, '#ffd24a']]) { c.strokeStyle = k; c.beginPath(); c.moveTo(-.22, y + .05); c.quadraticCurveTo(0, y + .07, .22, y - .03); c.stroke(); }
        for (const [x, y, k] of [[-.09, -.03, '#fff'], [.05, -.055, '#ffe28a'], [-.03, -.175, '#fff'], [.03, -.21, '#ffd0dc'], [.115, -.0, '#fff']]) tint(c, circ(x, y, .013), k); // rolled cardboard: light on the left, shadow on the right
        c.fillStyle = gradientOf(c, -.18, 0, .18, 0, ['rgba(10,40,90,.2)', 'rgba(255,255,255,.34)', 'rgba(255,255,255,0)', 'rgba(10,30,80,.16)', 'rgba(10,30,80,.42)']); c.fillRect(-.3, -.5, .6, .7); c.strokeStyle = 'rgba(10,30,80,.35)'; c.lineWidth = Math.max(l * .7, .009); c.beginPath(); c.moveTo(.0, -.39); c.quadraticCurveTo(.06, -.12, .1, .12); c.stroke(); c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = .014; c.beginPath(); c.moveTo(-.2, .045); c.quadraticCurveTo(0, .105, .2, .045); c.stroke(); c.restore(); pompom(c, 0, -.39, .066, '#ff9ab4', '#f4587e', 'rgba(150,20,60,.45)'); }
    },
    wool: {
      dome: c => { c.beginPath(); c.moveTo(-.27, .1); c.bezierCurveTo(-.3, -.14, -.17, -.29, .01, -.295); c.bezierCurveTo(.17, -.29, .3, -.14, .27, .1); c.closePath(); }, spin: c => { c.beginPath(); c.moveTo(-.285, .035); c.quadraticCurveTo(0, .0, .285, .035); c.quadraticCurveTo(.325, .09, .295, .155); c.quadraticCurveTo(0, .195, -.295, .155); c.quadraticCurveTo(-.325, .09, -.285, .035); c.closePath(); },
      shape(v) { return [this.dome, this.spin, circ(v * .25, -.33, .115)]; },
      paintOn(c, v, l) {
        this.dome(c); c.fillStyle = gradientOf(c, -.2, -.25, .24, .1, ['#5aa0e0', '#3f86cc', '#28639f']); c.fill(); c.save(); c.clip();
        const curve = (y, o = 0) => { c.moveTo(-.32, y + .035 + o); c.quadraticCurveTo(0, y - .02 + o, .32, y + .035 + o); }, braid = (y0, col) => { c.strokeStyle = col; c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i <= 12; i++) { const x = -.3 + i * .05; c[i ? 'lineTo' : 'moveTo'](x, y0 + .3 * x * x + (i % 2 ? -.034 : .022)); } c.stroke(); };
        c.strokeStyle = '#fff3dc'; c.lineWidth = .016; c.beginPath(); curve(-.155); curve(.0); c.stroke(); c.lineWidth = .036; braid(-.075, '#fff3dc'); c.fillStyle = '#ffd05a'; for (let i = -3; i <= 3; i++) { c.beginPath(); c.arc(i * .1, -.2 + .3 * (i * .1) ** 2, .013, 0, TAU); c.fill(); }
        c.strokeStyle = 'rgba(14,44,84,.26)'; c.lineWidth = Math.max(l * .7, .009); c.beginPath(); for (let j = 0; j < 9; j++) for (let i = -6; i <= 6; i++) { const y = -.27 + j * .038, x = i * .046 * (.55 + .5 * Math.min(1, (j + 1) / 6)), k = .3 * x * x; c.moveTo(x - .017, y - .012 + k); c.lineTo(x, y + .012 + k); c.lineTo(x + .017, y - .012 + k); } c.stroke(); // dots
        tint(c, oval(.25, -.02, .13, .34, .15), 'rgba(12,40,84,.24)'); tint(c, oval(-.13, -.17, .07, .1, .5), 'rgba(255,255,255,.16)'); c.restore();
        this.spin(c); c.fillStyle = gradientOf(c, 0, .02, 0, .19, ['#fffaf0', '#fff0d6', '#e3cfac']); c.fill(); c.save(); this.spin(c); c.clip(); c.lineWidth = .026; for (let i = -6; i <= 6; i++) { const x = i * .046; c.strokeStyle = 'rgba(166,132,84,.34)'; c.beginPath(); c.moveTo(x * .97, .01); c.quadraticCurveTo(x * 1.1 + .006, .1, x * 1.04, .2); c.stroke(); } c.restore();
        pompom(c, v * .25, -.33, .115, '#fffaf0', '#f0dfbe', 'rgba(170,138,92,.5)'); }
    },
    christmas: {
      cone: v => c => { c.beginPath(); c.moveTo(-.215, .02); c.bezierCurveTo(-.2, -.2, -.1, -.36, .04 + v * .3, -.375); c.bezierCurveTo(.2 + v * .7, -.39, .32 + v, -.3, .325 + v, -.13); c.bezierCurveTo(.27 + v, -.2, .22 + v * .6, -.21, .19 + v * .4, -.18); c.bezierCurveTo(.2, -.12, .21, -.05, .215, .02); c.closePath(); },
      stripe: furry(0, .015, .235, .05, 22, .018), shape(v) { return [this.cone(v), c => { c.beginPath(); c.roundRect(-.262, -.05, .524, .13, .062); }, circ(.32 + v, -.105, .082)]; },
      paintOn(c, v, l) {
        this.cone(v)(c); c.fillStyle = gradientOf(c, -.16, -.3, .26, .02, ['#f04a50', '#d8323c', '#a81f2f']); c.fill(); c.save(); c.clip();
        const pli = (a, col, w) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(a[0], a[1]); c.bezierCurveTo(a[2], a[3], a[4], a[5], a[6], a[7]); c.stroke(); }; c.lineCap = 'round';
        tint(c, x => { x.beginPath(); x.moveTo(.215, .06); x.bezierCurveTo(.2, -.1, .19, -.18, .1 + v * .3, -.27); x.bezierCurveTo(.12, -.14, .08, -.04, .07, .06); x.closePath(); }, 'rgba(108,10,28,.34)'); pli([.1 + v * .3, -.27, .2 + v * .6, -.3, .27 + v, -.26, .315 + v, -.17], 'rgba(108,10,28,.42)', .03);
        pli([-.02, -.34, -.08, -.24, -.12, -.14, -.12, -.02], 'rgba(255,170,160,.42)', .026); pli([.03, -.31, .0, -.2, -.02, -.1, .0, 0], 'rgba(108,10,28,.26)', .02); pli([.06, -.36, .14, -.36, .22 + v * .6, -.33, .26 + v, -.27], 'rgba(255,170,160,.4)', .018); tint(c, oval(0, .0, .26, .06), 'rgba(80,6,20,.3)'); c.restore();
        this.stripe(c); c.fillStyle = gradientOf(c, 0, -.05, 0, .08, ['#ffffff', '#fbf3e6', '#dccdb6']); c.fill(); c.strokeStyle = 'rgba(176,152,120,.5)'; c.lineWidth = Math.max(l * .7, .009); c.beginPath(); for (let i = -7; i <= 7; i++) { const x = i * .031, y = .012 + (i * 5 % 3) * .012; c.moveTo(x, y); c.quadraticCurveTo(x + .012, y + .004, x + .014, y + .022); } c.stroke(); pompom(c, .32 + v, -.105, .082, '#ffffff', '#f3e9da', 'rgba(176,152,120,.55)'); }
    },
    strawHat: {
      wing: c => { c.beginPath(); c.moveTo(-.41, .03); c.bezierCurveTo(-.4, -.06, -.2, -.07, 0, -.065); c.bezierCurveTo(.2, -.07, .4, -.06, .41, .03); c.bezierCurveTo(.36, .125, .16, .14, 0, .135); c.bezierCurveTo(-.16, .14, -.36, .125, -.41, .03); c.closePath(); }, hatCrown: c => { c.beginPath(); c.moveTo(-.205, .03); c.bezierCurveTo(-.215, -.12, -.17, -.235, -.07, -.235); c.quadraticCurveTo(0, -.205, .07, -.235); c.bezierCurveTo(.17, -.235, .215, -.12, .205, .03); c.quadraticCurveTo(0, .085, -.205, .03); c.closePath(); },
      shape() { return [this.wing, this.hatCrown]; },
      paintOn(c, v, l) {
        const h = Math.max(l * .65, .008); this.wing(c); c.fillStyle = gradientOf(c, -.3, -.06, .3, .13, ['#fbe3a2', '#efc96c', '#cf9a3c']); c.fill(); c.save(); c.clip(); c.lineWidth = h; c.strokeStyle = 'rgba(148,96,28,.42)'; for (const k of [.62, .72, .82, .92]) { c.beginPath(); c.ellipse(0, .035, .41 * k, .1 * k, 0, 0, TAU); c.stroke(); } c.beginPath(); for (let i = 0; i < 40; i++) { const g = i / 40 * TAU; c.moveTo(cos(g) * .22, .035 + sin(g) * .052); c.lineTo(cos(g + .07) * .41, .035 + sin(g + .07) * .1); } c.strokeStyle = 'rgba(255,246,210,.45)'; c.stroke(); tint(c, oval(.04, .05, .24, .055), 'rgba(110,64,14,.3)'); c.restore();
        this.hatCrown(c); c.fillStyle = gradientOf(c, -.18, -.2, .2, .04, ['#ffeab0', '#f3cf78', '#d3a045']); c.fill(); c.save(); c.clip(); c.lineWidth = h; c.strokeStyle = 'rgba(148,96,28,.4)'; for (let j = 0; j < 7; j++) { const y = -.215 + j * .032; c.beginPath(); c.moveTo(-.23, y); c.quadraticCurveTo(0, y + .045, .23, y); c.stroke(); } c.strokeStyle = 'rgba(148,96,28,.24)'; c.beginPath(); for (let i = -7; i <= 7; i++) { c.moveTo(i * .026, -.25); c.quadraticCurveTo(i * .033, -.1, i * .031, .06); } c.stroke(); tint(c, oval(0, -.232, .07, .024), 'rgba(110,64,14,.34)'); tint(c, oval(.2, -.08, .075, .2, .06), 'rgba(120,70,16,.26)');
        c.beginPath(); c.moveTo(-.24, -.05); c.quadraticCurveTo(0, .008, .24, -.05); c.lineTo(.24, .022); c.quadraticCurveTo(0, .08, -.24, .022); c.closePath(); c.fillStyle = gradientOf(c, -.2, 0, .2, 0, ['#ee4c50', '#d8323c', '#9f1f2e']); c.fill(); c.strokeStyle = 'rgba(255,190,180,.5)'; c.lineWidth = h; c.beginPath(); c.moveTo(-.22, -.034); c.quadraticCurveTo(0, .022, .22, -.034); c.stroke(); c.restore();
        for (const [x, a, k] of [[.17, .5, '#c22a37'], [.17, -.55, '#dd3a43']]) { c.save(); c.translate(x, -.005); c.rotate(a); c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(.03, -.05, .1, -.045, .095, 0); c.bezierCurveTo(.1, .04, .03, .04, 0, 0); c.closePath(); c.fillStyle = k; c.fill(); c.strokeStyle = '#8a1626'; c.lineWidth = h; c.stroke(); c.restore(); } tint(c, circ(.17, -.004, .022), '#a81f2f'); }
    },
    crown: {
      body: c => { c.beginPath(); c.moveTo(-.19, .05); c.lineTo(-.235, -.17); c.quadraticCurveTo(-.16, -.1, -.115, -.07); c.quadraticCurveTo(-.05, -.12, 0, -.235); c.quadraticCurveTo(.05, -.12, .115, -.07); c.quadraticCurveTo(.16, -.1, .235, -.17); c.lineTo(.19, .05); c.quadraticCurveTo(0, .105, -.19, .05); c.closePath(); },
      shape() { return [this.body, circ(-.235, -.185, .034), circ(0, -.25, .036), circ(.235, -.185, .034)]; },
      paintOn(c, v, l) {
        this.body(c); c.fillStyle = gradientOf(c, -.22, 0, .22, 0, ['#d18a1b', '#ffe08a', '#ffc12e', '#ffeeb0', '#e29a20', '#b06f0e']); c.fill(); c.save(); c.clip(); c.lineWidth = .05; c.strokeStyle = gradientOf(c, -.2, 0, .2, 0, ['#b06f0e', '#fff0b8', '#e8a42a', '#a8650a']); c.beginPath(); c.moveTo(-.22, .022); c.quadraticCurveTo(0, .08, .22, .022); c.stroke(); c.strokeStyle = 'rgba(128,72,8,.55)'; c.lineWidth = Math.max(l * .7, .009); c.beginPath(); c.moveTo(-.22, -.008); c.quadraticCurveTo(0, .048, .22, -.008); c.stroke(); c.restore();
        const gem = (x, y, a, b, k, o) => { tint(c, oval(x, y, a * 1.3, b * 1.3), '#9a5c0a'); tint(c, oval(x, y, a, b), k); tint(c, oval(x + a * .2, y + b * .3, a * .7, b * .55), o); tint(c, oval(x - a * .35, y - b * .4, a * .3, b * .24), 'rgba(255,255,255,.9)'); }; gem(0, .012, .036, .044, '#e8364c', '#a5142c'); gem(-.108, .0, .022, .026, '#3aa7e0', '#1c6ea6'); gem(.108, .0, .022, .026, '#3aa7e0', '#1c6ea6');
        for (const [x, y] of [[-.235, -.185], [0, -.25], [.235, -.185]]) { tint(c, circ(x, y, .034), '#d9cbb8'); tint(c, circ(x - .005, y - .006, .027), '#fffaf0'); tint(c, circ(x - .011, y - .013, .009), '#ffffff'); } }
    },
    bowTop: {
      bow: s => c => { c.beginPath(); c.moveTo(0, -.01); c.bezierCurveTo(s * .06, -.14, s * .2, -.2, s * .27, -.13); c.quadraticCurveTo(s * .235, -.02, s * .265, .09); c.bezierCurveTo(s * .2, .15, s * .06, .1, 0, .01); c.closePath(); }, tail: s => c => { c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(s * .06, .1, s * .16, .2); c.lineTo(s * .125, .135); c.lineTo(s * .205, .15); c.quadraticCurveTo(s * .1, .08, s * .03, -.02); c.closePath(); },
      shape() { return [this.tail(-1), this.tail(1), this.bow(-1), this.bow(1), circ(0, 0, .06)]; },
      paintOn(c, v, l) {
        const w = Math.max(l * .7, .01); for (const s of [-1, 1]) { this.tail(s)(c); c.fillStyle = '#d5336a'; c.fill(); }
        for (const s of [-1, 1]) { this.bow(s)(c); c.fillStyle = gradientOf(c, 0, -.16, 0, .13, s < 0 ? ['#ff8fb2', '#ff5d8a', '#dc3a6d'] : ['#ff7ca4', '#f0447a', '#c42a5c']); c.fill(); c.save(); c.clip(); tint(c, x => { x.beginPath(); x.moveTo(s * .29, -.14); x.quadraticCurveTo(s * .2, -.02, s * .29, .1); x.closePath(); }, 'rgba(130,16,60,.4)'); c.strokeStyle = 'rgba(140,18,64,.45)'; c.lineWidth = w * 1.5; c.beginPath(); c.moveTo(s * .04, -.015); c.quadraticCurveTo(s * .12, -.075, s * .19, -.07); c.moveTo(s * .04, .012); c.quadraticCurveTo(s * .11, .04, s * .17, .035); c.stroke(); c.strokeStyle = 'rgba(255,224,234,.7)'; c.beginPath(); c.moveTo(s * .09, -.1); c.quadraticCurveTo(s * .15, -.145, s * .21, -.135); c.stroke(); c.restore(); }
        c.beginPath(); c.roundRect(-.05, -.058, .1, .116, .04); c.fillStyle = gradientOf(c, -.05, -.05, .05, .06, ['#ff7ca4', '#e23a70', '#b02252']); c.fill(); c.strokeStyle = 'rgba(120,14,54,.5)'; c.lineWidth = w; c.beginPath(); c.moveTo(-.016, -.045); c.quadraticCurveTo(-.006, 0, -.018, .045); c.moveTo(.018, -.045); c.quadraticCurveTo(.01, 0, .02, .045); c.stroke(); }
    }
  });
  /* ───────────── Objects ─────────────
   * The things it uses when reacting. They are drawn like stickers: light edge, ink and color. */
  const PAPER = '#fffdf6', STROKE = '#b9c7d8', BLUE = '#3f8fd6', RED_TONE = '#e8434f', GREEN = '#3f9d5a', GRAY = '#8b98a8';
  const rr = (x, y, w, h, r) => c => { c.beginPath(); c.roundRect(x, y, w, h, r); }, drawStroke = (p, closes = 1) => c => { c.beginPath(); p.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); if (closes) c.closePath(); };
  function sticker(c, l, pieces, lamps) { // pieces: [shape, color]; lamps: what goes on top without an edge
    c.lineJoin = c.lineCap = 'round'; for (const [w, k] of [[l * 2 + .12, HALO], [l * 2, INK]]) { c.strokeStyle = c.fillStyle = k; c.lineWidth = w; for (const [f] of pieces) { f(c); c.stroke(); c.fill(); } }
    for (const [f, k] of pieces) { f(c); c.fillStyle = k; c.fill(); } if (lamps) lamps(c);
  }
  const ruleLine = (c, k, w, ...p) => { c.strokeStyle = k; c.lineWidth = w; c.beginPath(); p.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.stroke(); };
  const SHAPES = {
    leaf(c, l, o = {}) { const w = .34, h = .42; sticker(c, l, [[drawStroke([[-w / 2, -h / 2], [w / 2 - .1, -h / 2], [w / 2, -h / 2 + .1], [w / 2, h / 2], [-w / 2, h / 2]]), o.c || PAPER]], c => { tint(c, drawStroke([[w / 2 - .1, -h / 2], [w / 2 - .1, -h / 2 + .1], [w / 2, -h / 2 + .1]]), '#d3dce8'); (o.r || [.17, .22, .22, .12]).forEach((n, i) => { if (n > .01) ruleLine(c, STROKE, .028, [-.11, -.09 + i * .08], [-.11 + n, -.09 + i * .08]); }); }); },
    folder(c, l) { sticker(c, l, [[c => { c.beginPath(); c.moveTo(-.24, -.17); c.lineTo(-.06, -.17); c.lineTo(-.01, -.11); c.lineTo(.24, -.11); c.lineTo(.24, .17); c.lineTo(-.24, .17); c.closePath(); }, '#e7a92f']], c => { tint(c, drawStroke([[-.24, -.05], [.24, -.05], [.24, .17], [-.24, .17]]), '#ffcb52'); ruleLine(c, '#fff0b8', .025, [-.2, -.015], [.2, -.015]); }); },
    orb(c, l) { sticker(c, l, [[drawStroke([[-.12, -.03], [-.07, -.12], [.03, -.13], [.11, -.07], [.13, .03], [.07, .12], [-.04, .13], [-.11, .07]]), PAPER]], c => { ruleLine(c, '#a9b6c6', .02, [-.07, -.04], [.0, .01], [.05, -.06]); ruleLine(c, '#a9b6c6', .02, [-.03, .08], [.0, .01], [.08, .05]); }); },
    bin(c, l, o = {}) { // lid: 0 closed, 1 open
      const a = o.lid || 0; sticker(c, l, [[c => { c.beginPath(); c.moveTo(-.19, -.4); c.lineTo(.19, -.4); c.lineTo(.155, -.02); c.quadraticCurveTo(0, .06, -.155, -.02); c.closePath(); }, '#9fb0c2'], [oval(0, -.4, .2, .06), '#5d6d80']], c => { for (const x of [-.09, 0, .09]) ruleLine(c, '#6f8196', .03, [x * 1.05, -.29], [x * .86, -.05]); });
      c.save(); c.translate(-.2, -.41); c.rotate(-1.75 * a); c.translate(.2, 0); sticker(c, l, [[c => { c.beginPath(); c.ellipse(0, -.01, .225, .055, 0, 0, TAU); }, '#b8c6d6'], [rr(-.06, -.105, .12, .055, .025), '#9fb0c2']]); c.restore(); },
    box(c, l) { sticker(c, l, [[rr(-.23, -.2, .46, .4, .03), '#d9a262']], c => { tint(c, rr(-.23, -.2, .46, .1, .03), '#e8b97b'); tint(c, rr(-.055, -.2, .11, .4, .0), '#f3d6a4'); c.save(); c.translate(.13, .09); tint(c, oval(0, .02, .032, .026), INK); for (const [x, y] of [[-.036, -.012], [-.013, -.034], [.013, -.034], [.036, -.012]]) tint(c, circ(x, y, .013), INK); c.restore(); }); },
    floppyDisk(c, l) { sticker(c, l, [[drawStroke([[-.19, -.19], [.13, -.19], [.19, -.13], [.19, .19], [-.19, .19]]), BLUE]], c => { tint(c, rr(-.1, -.19, .19, .13, .015), '#d5dfeb'); tint(c, rr(.02, -.17, .045, .09, .01), '#5d6d80'); tint(c, rr(-.13, .01, .26, .18, .02), PAPER); ruleLine(c, STROKE, .024, [-.09, .07], [.09, .07]); ruleLine(c, STROKE, .024, [-.09, .13], [.04, .13]); }); },
    camera(c, l, o = {}) { sticker(c, l, [[drawStroke([[-.03, .1], [-.16, .46], [-.11, .46], [0, .14], [.11, .46], [.16, .46], [.03, .1]]), '#5d6d80'], [rr(-.09, -.2, .18, .1, .03), '#44505f'], [rr(-.22, -.13, .44, .28, .05), '#44505f']], c => { tint(c, circ(0, .01, .105), '#d5dfeb'); tint(c, circ(0, .01, .078), '#26303c'); tint(c, circ(-.028, -.02, .025), '#9fd0f5'); tint(c, circ(.16, -.075, .025), o.lamp ? '#fff3b0' : RED_TONE); }); },
    magnifier(c, l) { c.save(); c.rotate(.6); sticker(c, l, [[rr(-.04, .17, .08, .27, .035), '#c5762f'], [circ(0, 0, .19), '#f6bd42']]); c.restore(); c.fillStyle = 'rgba(205,236,255,.92)'; circ(0, 0, .14)(c); c.fill(); },
    sand(c, l, o = {}) { const k = clamp(o.k || 0, 0, 1); c.save(); c.rotate(o.g || 0); sticker(c, l, [[c => { c.beginPath(); c.moveTo(-.13, -.22); c.lineTo(.13, -.22); c.quadraticCurveTo(.13, -.05, .025, 0); c.quadraticCurveTo(.13, .05, .13, .22); c.lineTo(-.13, .22); c.quadraticCurveTo(-.13, .05, -.025, 0); c.quadraticCurveTo(-.13, -.05, -.13, -.22); c.closePath(); }, '#dff1fb'], [rr(-.17, -.27, .34, .065, .025), '#c5762f'], [rr(-.17, .205, .34, .065, .025), '#c5762f']], c => { const a = 1 - k; if (a > .03) tint(c, drawStroke([[-.105 * a ** .5, -.03 - .15 * a], [.105 * a ** .5, -.03 - .15 * a], [0, -.01]]), '#f2b134'); if (k > .03) tint(c, drawStroke([[-.11, .2], [.11, .2], [.11 * (1 - k * .4), .2 - .06 * k], [0, .2 - .14 * k], [-.11 * (1 - k * .4), .2 - .06 * k]]), '#f2b134'); if (k > .02 && k < .98) ruleLine(c, '#f2b134', .02, [0, -.01], [0, .17]); }); c.restore(); },
    note(c, l) { sticker(c, l, [[drawStroke([[-.17, -.17], [.17, -.17], [.17, .1], [.1, .17], [-.17, .17]]), '#ffd84d']], c => { tint(c, drawStroke([[.17, .1], [.1, .1], [.1, .17]]), '#e2ac1c'); ruleLine(c, '#c08a12', .026, [-.1, -.07], [.1, -.07]); ruleLine(c, '#c08a12', .026, [-.1, .01], [.05, .01]); }); },
    scissors(c, l, o = {}) { const a = (o.a || 0) * .42 + .06; for (const s of [-1, 1]) { c.save(); c.rotate(s * a); sticker(c, l, [[drawStroke([[-.035, .02], [.035, .02], [.012, -.34], [-.012, -.34]]), '#d5dfeb'], [circ(s * .06, .13, .085), RED_TONE]], c => tint(c, circ(s * .06, .13, .042), HALO)); c.restore(); } tint(c, circ(0, .01, .022), INK); },
    plug(c, l) { c.strokeStyle = HALO; c.lineWidth = .19; const cab = () => { c.beginPath(); c.moveTo(.12, 0); c.bezierCurveTo(.4, 0, .3, .3, .62, .27); c.stroke(); }; cab(); c.strokeStyle = INK; c.lineWidth = .09; cab(); sticker(c, l, [[rr(-.2, -.075, .13, .035, .01), '#d5dfeb'], [rr(-.2, .04, .13, .035, .01), '#d5dfeb'], [rr(-.1, -.12, .24, .24, .06), GREEN]], c => { tint(c, drawStroke([[.05, -.08], [-.03, .015], [.02, .015], [-.01, .08], [.08, -.02], [.03, -.02]]), '#ffe066'); }); },
    usb(c, l) { sticker(c, l, [[rr(-.27, -.055, .14, .11, .012), '#d5dfeb'], [rr(-.15, -.085, .34, .17, .05), '#7a63c9']], c => { tint(c, rr(-.24, -.028, .035, .03, 0), '#5d6d80'); tint(c, rr(-.24, .012, .035, .03, 0), '#5d6d80'); tint(c, circ(.13, 0, .03), HALO); }); },
    battery(c, l, o = {}) { sticker(c, l, [[rr(-.2, -.1, .38, .2, .045), '#fdf4e3'], [rr(.18, -.045, .05, .09, .02), '#fdf4e3']], c => { const q = o.q ?? .16; if (o.ve !== 0) tint(c, rr(-.165, -.065, .31 * q, .13, .02), o.c || RED_TONE); }); },
    speaker(c, l, o = {}) { sticker(c, l, [[drawStroke([[-.17, -.06], [-.08, -.06], [.03, -.16], [.03, .16], [-.08, .06], [-.17, .06]]), GRAY]]); for (const [w, k] of [[.13, HALO], [.075, INK], [.045, RED_TONE]]) { ruleLine(c, k, w, [.1, -.07], [.23, .07]); ruleLine(c, k, w, [.23, -.07], [.1, .07]); } },
    bulb(c, l, o = {}) { sticker(c, l, [[rr(-.06, .08, .12, .1, .03), GRAY], [c => { c.beginPath(); c.arc(0, -.05, .14, PI * .8, PI * 2.2); c.lineTo(.055, .1); c.lineTo(-.055, .1); c.closePath(); }, '#ffd84d']], c => { tint(c, circ(-.05, -.1, .034), '#fff7cf'); ruleLine(c, '#5d6d80', .018, [-.05, .13], [.05, .13]); }); },
    tilde(c, l) { for (const [w, k] of [[.2, HALO], [.14, INK], [.085, GREEN]]) ruleLine(c, k, w, [-.12, .01], [-.03, .1], [.14, -.1]); },
    watermelon(c, l) { sticker(c, l, [[c => { c.beginPath(); c.moveTo(-.2, -.06); c.quadraticCurveTo(0, .3, .2, -.06); c.closePath(); }, '#3f9d5a']], c => { tint(c, c => { c.beginPath(); c.moveTo(-.17, -.06); c.quadraticCurveTo(0, .22, .17, -.06); c.closePath(); }, '#fff3e0'); tint(c, c => { c.beginPath(); c.moveTo(-.145, -.06); c.quadraticCurveTo(0, .17, .145, -.06); c.closePath(); }, '#ef4b5a'); for (const [x, y] of [[-.07, -.02], [0, .02], [.07, -.02]]) tint(c, oval(x, y, .011, .018), INK); }); },
    bone(c, l) { sticker(c, l, [[rr(-.13, -.035, .26, .07, .03), '#fff6e2'], [circ(-.14, -.04, .05), '#fff6e2'], [circ(-.14, .04, .05), '#fff6e2'], [circ(.14, -.04, .05), '#fff6e2'], [circ(.14, .04, .05), '#fff6e2']], c => tint(c, rr(-.12, .008, .24, .025, .012), '#e6d5b4')); },
    shrimp(c, l) { sticker(c, l, [[c => { c.beginPath(); c.arc(0, .02, .12, -PI * .95, PI * .45); c.arc(.02, .02, .045, PI * .4, -PI * .9, true); c.closePath(); }, '#ff9a78'], [drawStroke([[.04, .12], [-.04, .2], [.1, .19]]), '#f2714f']], c => { for (const a of [-2.3, -1.6, -.9, -.2]) ruleLine(c, '#e06a48', .02, [cos(a) * .06, .02 + sin(a) * .06], [cos(a) * .11, .02 + sin(a) * .11]); tint(c, circ(-.085, -.03, .014), INK); }); },
    fish(c, l) { sticker(c, l, [[drawStroke([[.09, 0], [.22, -.09], [.19, 0], [.22, .09]]), '#5b9bd0'], [oval(-.03, 0, .16, .085), '#7db9e8']], c => { tint(c, oval(-.04, .035, .13, .042), '#cfe7f8'); tint(c, circ(-.12, -.02, .018), INK); ruleLine(c, '#4b86b8', .016, [-.05, -.04], [-.03, 0], [-.05, .04]); ruleLine(c, '#4b86b8', .016, [.02, -.035], [.04, 0], [.02, .035]); }); },
    carrot(c, l) { c.save(); c.rotate(.5); sticker(c, l, [[drawStroke([[-.02, -.14], [-.06, -.25], [0, -.2], [.05, -.26], [.03, -.14]]), GREEN], [c => { c.beginPath(); c.moveTo(-.075, -.12); c.quadraticCurveTo(0, -.17, .075, -.12); c.quadraticCurveTo(.05, .08, 0, .2); c.quadraticCurveTo(-.05, .08, -.075, -.12); c.closePath(); }, '#ff8a33']], c => { ruleLine(c, '#d9641a', .018, [-.05, -.05], [0, -.045]); ruleLine(c, '#d9641a', .018, [.0, .03], [.04, .03]); }); c.restore(); },
    grapes(c, l) { sticker(c, l, [[rr(-.012, -.2, .024, .08, .01), '#7b5a33'], ...[[-.09, -.09], [0, -.1], [.09, -.09], [-.05, 0], [.05, 0], [0, .09]].map(([x, y]) => [circ(x, y, .06), '#8a5cc9'])], c => { for (const [x, y] of [[-.09, -.09], [0, -.1], [.09, -.09], [-.05, 0], [.05, 0], [0, .09]]) tint(c, circ(x - .018, y - .02, .016), '#c9a9f2'); }); },
    bamboo(c, l) { c.save(); c.rotate(.35); sticker(c, l, [[drawStroke([[.03, -.08], [.17, -.17], [.12, -.05]]), '#5fae4d'], [rr(-.04, -.22, .08, .44, .03), '#8fcf5f']], c => { for (const y of [-.09, .06]) ruleLine(c, '#4f9440', .022, [-.04, y], [.04, y]); ruleLine(c, '#c5ec9c', .016, [-.012, -.19], [-.012, .18]); }); c.restore(); },
    cookie(c, l) { sticker(c, l, [[circ(0, 0, .145), '#d9a055']], c => { tint(c, circ(-.02, -.025, .105), '#e6b46e'); for (const [x, y, r] of [[-.06, -.05, .022], [.05, -.07, .018], [.02, .03, .024], [-.05, .07, .018], [.09, .03, .018]]) tint(c, circ(x, y, r), '#5b3220'); }); },
    clover(c, l) { sticker(c, l, [[drawStroke([[-.012, .02], [.012, .02], [.04, .22], [.012, .22]]), '#3f8a3a'], ...[0, 1, 2, 3].map(i => [circ(cos(i * PI / 2 + PI / 4) * .078, -.03 + sin(i * PI / 2 + PI / 4) * .078, .074), '#5fb84f'])], c => { for (let i = 0; i < 4; i++) ruleLine(c, '#a5dd8a', .016, [0, -.03], [cos(i * PI / 2 + PI / 4) * .08, -.03 + sin(i * PI / 2 + PI / 4) * .08]); }); },
    chili(c, l) { sticker(c, l, [[rr(-.16, -.15, .03, .08, .012), GREEN], [c => { c.beginPath(); c.moveTo(-.2, -.06); c.quadraticCurveTo(-.14, -.13, -.07, -.07); c.quadraticCurveTo(.05, .06, .22, .08); c.quadraticCurveTo(-.02, .19, -.16, .06); c.quadraticCurveTo(-.21, 0, -.2, -.06); c.closePath(); }, '#e2392f']], c => ruleLine(c, '#ff9a86', .02, [-.15, -.04], [-.1, .03], [-.02, .07])); },
    bread(c, l) { sticker(c, l, [[c => { c.beginPath(); c.moveTo(-.12, .14); c.lineTo(-.12, -.02); c.bezierCurveTo(-.2, -.06, -.16, -.17, -.06, -.15); c.bezierCurveTo(-.02, -.18, .02, -.18, .06, -.15); c.bezierCurveTo(.16, -.17, .2, -.06, .12, -.02); c.lineTo(.12, .14); c.closePath(); }, '#c9853f']], c => tint(c, c => { c.beginPath(); c.moveTo(-.09, .11); c.lineTo(-.09, -.035); c.bezierCurveTo(-.15, -.07, -.11, -.13, -.05, -.12); c.quadraticCurveTo(0, -.15, .05, -.12); c.bezierCurveTo(.11, -.13, .15, -.07, .09, -.035); c.lineTo(.09, .11); c.closePath(); }, '#ffe2ae')); },
    apple(c, l) { sticker(c, l, [[rr(-.01, -.21, .025, .08, .01), '#6b4226'], [c => { c.beginPath(); c.moveTo(.02, -.16); c.quadraticCurveTo(.08, -.25, .15, -.19); c.quadraticCurveTo(.1, -.13, .02, -.16); c.closePath(); }, '#5fb84f'], [c => { c.beginPath(); c.moveTo(0, -.1); c.bezierCurveTo(.09, -.17, .19, -.09, .16, .04); c.bezierCurveTo(.13, .16, .05, .18, 0, .14); c.bezierCurveTo(-.05, .18, -.13, .16, -.16, .04); c.bezierCurveTo(-.19, -.09, -.09, -.17, 0, -.1); c.closePath(); }, '#e6394a']], c => tint(c, oval(-.08, -.03, .025, .05, .4), '#ff9da5')); },
    lettuce(c, l) { sticker(c, l, [[c => { c.beginPath(); c.moveTo(-.03, .2); for (const [a, b, x, y] of [[-.2, .14, -.14, .06], [-.24, -.02, -.14, -.06], [-.18, -.2, -.03, -.17], [.06, -.24, .11, -.13], [.23, -.1, .15, .0], [.22, .12, .1, .11]]) c.quadraticCurveTo(a, b, x, y); c.lineTo(.03, .2); c.closePath(); }, '#8ed05a']], c => { ruleLine(c, '#e3f7c1', .024, [0, .18], [0, -.1]); for (const y of [-.02, .07]) { ruleLine(c, '#e3f7c1', .015, [0, y + .03], [-.08, y - .03]); ruleLine(c, '#e3f7c1', .015, [0, y + .03], [.08, y - .03]); } }); },
    grass(c, l) { sticker(c, l, [-.7, -.35, 0, .35, .7].map((a, i) => [c => { const x = sin(a) * .24, y = -cos(a) * (.24 + .03 * (i % 2)); c.beginPath(); c.moveTo(-.03, .15); c.quadraticCurveTo(x * .3 - .03, y * .4, x, y + .02); c.quadraticCurveTo(x * .3 + .05, y * .3, .03, .15); c.closePath(); }, i % 2 ? '#7cc653' : '#5fae44']).concat([[rr(-.05, .07, .1, .035, .015), '#d9a94a']])); },
    meat(c, l) { c.save(); c.rotate(-.5); sticker(c, l, [[rr(.05, -.025, .19, .05, .02), '#fff6e2'], [circ(.24, -.03, .034), '#fff6e2'], [circ(.24, .03, .034), '#fff6e2'], [oval(-.05, 0, .15, .115), '#b4532f']], c => { tint(c, oval(-.08, -.03, .08, .045, -.2), '#d8774c'); }); c.restore(); },
    cupcake(c, l) { sticker(c, l, [[drawStroke([[-.12, 0], [.12, 0], [.085, .17], [-.085, .17]]), '#7cc7e8'], [c => { c.beginPath(); c.arc(-.07, -.03, .075, 0, TAU); c.arc(.07, -.03, .075, 0, TAU); c.arc(0, -.09, .085, 0, TAU); }, '#ff9cc2'], [circ(0, -.19, .035), '#e6394a']], c => { for (const x of [-.05, 0, .05]) ruleLine(c, '#4ea3c9', .016, [x * 1.3, .03], [x, .16]); for (const [x, y, k] of [[-.08, -.05, '#fff3b0'], [.06, -.06, '#fffdf6'], [0, -.1, '#8ee0c5'], [.03, 0, '#fff3b0']]) tint(c, rr(x, y, .03, .013, .006), k); }); },
    eucalyptus(c, l) { sticker(c, l, [[-1.05, .02], [.95, .0], [-.5, -.07], [.45, -.09], [0, -.14]].map(([a, y], i) => [c => { c.beginPath(); c.save(); c.translate(0, y + .06); c.rotate(a); c.moveTo(0, 0); c.quadraticCurveTo(.07, -.09, 0, -.19); c.quadraticCurveTo(-.07, -.09, 0, 0); c.closePath(); c.restore(); }, i % 2 ? '#7fb98a' : '#5f9f74']), c => ruleLine(c, '#7b5a33', .028, [0, .22], [0, -.06])); },
    mug(c, l) { sticker(c, l, [[c => { c.beginPath(); c.arc(.13, .01, .07, -PI * .5, PI * .5); c.arc(.13, .01, .035, PI * .5, -PI * .5, true); c.closePath(); }, '#fff8ea'], [rr(-.13, -.12, .26, .26, .05), '#fff8ea']], c => { tint(c, rr(-.1, -.105, .2, .05, .02), '#7a4a2e'); tint(c, rr(-.13, .02, .26, .05, 0), ORANGE); }); },
    eraser(c, l) { sticker(c, l, [[rr(-.15, -.08, .3, .16, .035), '#f58aa0']], c => { tint(c, rr(-.15, -.08, .16, .16, .035), BLUE); tint(c, rr(-.02, -.08, .03, .16, 0), PAPER); }); }
  };
  /* ───────────── Scenes added in version 8 ─────────────
   * What surrounds the newer pets. Each one gets { c, S, X, Y, R, t, u, k, rearward, ahead } and draws its own. */
  Object.assign(SHAPES, {
    antFx(c, l) { sticker(c, l, [[oval(-.09, 0, .075, .058), '#8a3b2a'], [circ(0, -.01, .045), '#8a3b2a'], [circ(.09, -.02, .058), '#a34a35']], c => { for (const x of [-.03, 0, .035]) for (const s of [-1, 1]) ruleLine(c, INK, .014, [x, .01], [x + s * .03, .085]); ruleLine(c, INK, .014, [.12, -.06], [.17, -.12]); tint(c, circ(.11, -.03, .013), '#fff'); }); },
    stone(c, l) { sticker(c, l, [[drawStroke([[-.09, .02], [-.05, -.06], [.05, -.07], [.1, 0], [.05, .07], [-.05, .07]]), '#8d98a6']], c => ruleLine(c, '#c3ccd6', .018, [-.04, -.03], [.03, -.04])); },
    clam(c, l, o = {}) { const a = o.a || 0; c.save(); c.rotate(-a * .5); sticker(c, l, [[c => { c.beginPath(); c.moveTo(-.13, .02); c.quadraticCurveTo(-.12, -.13, 0, -.13); c.quadraticCurveTo(.12, -.13, .13, .02); c.closePath(); }, '#f7b7a3']], c => { for (const x of [-.07, 0, .07]) ruleLine(c, '#d98770', .014, [x * .3, .0], [x, -.1]); }); c.restore(); if (a > .1) { tint(c, circ(.01, .0, .036 * a), INK); tint(c, circ(.01, .0, .028 * a), '#fffdf6'); tint(c, circ(0, -.01, .009 * a), '#cfe3ff'); } sticker(c, l, [[c => { c.beginPath(); c.moveTo(-.13, .02); c.quadraticCurveTo(-.11, .12, 0, .12); c.quadraticCurveTo(.11, .12, .13, .02); c.closePath(); }, '#fbd0bf']], c => { for (const x of [-.06, 0, .06]) ruleLine(c, '#d98770', .014, [x * .4, .03], [x, .09]); }); },
    berry(c, l) { sticker(c, l, [[circ(0, 0, .085), '#e6394a'], [drawStroke([[-.05, -.07], [0, -.045], [.05, -.07], [.02, -.1], [-.02, -.1]]), GREEN]], c => tint(c, oval(-.03, -.02, .018, .028, .4), '#ff9da5')); },
    glyph(c, l, o = {}) { c.font = '900 .3px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.strokeStyle = HALO; c.lineWidth = .1; if (c.strokeText) c.strokeText(o.q || 'a', 0, 0); c.fillStyle = INK; c.fillText(o.q || 'a', 0, 0); }
  });
  SHAPES.ants = SHAPES.antFx;
  const FX8 = {
    littleFly(e) { // it flutters about, and at the right moment it gets stuck to the tip of the tongue
      const { c, S, X, Y, R, t, u, k } = e; if (e.rearward || u > .605) return; const H = R.H, f = lerp(1.0, .82, step01(.42, .5, u)), w = 1 - step01(.4, .5, u); let q = en(R.mouth, H, R.D.rs + f + .1 * sin(t * 6.1) * w, .16 * sin(t * 4.3) * w, .2 + .1 * step01(.42, .5, u) + .16 * sin(t * 7.7 + 1) * w); const L = R.apend.find(p => p.id === 'tongue'); if (u > .505 && L) q = L.tip; const a = k * plateau(u, .02, .1, .6, .605); if (a < .02) return;
      c.save(); c.globalAlpha = a; c.translate(X(q), Y(q)); c.scale(S, S); const al = sin(t * 95); c.fillStyle = 'rgba(214,240,255,.95)'; c.strokeStyle = INK; c.lineWidth = .016; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * .05, -.055, .055, .026 + .016 * al, s * -.6, 0, TAU); c.fill(); c.stroke(); } tint(c, oval(0, 0, .058, .046), HALO); tint(c, oval(0, 0, .042, .032), INK); tint(c, circ(.03, -.012, .012), '#ef4b55'); c.restore();
    },
    wheel(e) {
      const { c, S, X, Y, R, t, k } = e, r = .93 * lerp(.6, 1, bounce(k)), z0 = r - .02, P = (a, s) => { const q = en([0, 0, z0], R.root, cos(a) * r, s, sin(a) * r); return [X(q), Y(q)]; }, far = dot(R.root.s, SEE) > 0 ? -1 : 1, an = .27, ring = (s, w, col) => { c.strokeStyle = col; c.lineWidth = S * w; c.beginPath(); for (let i = 0; i <= 44; i++) { const q = P(i / 44 * TAU, s); i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); } c.closePath(); c.stroke(); }, g = -t * 12;
      c.save(); c.globalAlpha = Math.min(1, k * 1.5); if (e.rearward) {
        const base = s => { const a = en([0, 0, z0], R.root, 0, s, 0), p1 = en([0, 0, 0], R.root, -.62, s * 1.2, 0), p2 = en([0, 0, 0], R.root, .62, s * 1.2, 0); return [[X(p1), Y(p1)], [X(a), Y(a)], [X(p2), Y(p2)]]; }, b = base(far * an * 1.15); for (const [w, q] of [[.19, HALO], [.115, INK], [.06, '#4b8fd6']]) { c.strokeStyle = q; c.lineWidth = S * w; c.beginPath(); b.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.stroke(); }
        for (const [w, q] of [[.2, HALO], [.12, INK]]) { ring(far * an, w, q); ring(-far * an, w, q); } ring(far * an, .055, '#c8323f');
        for (let i = 0; i < 16; i++) { const a = g + i / 16 * TAU, p = P(a, -an), q = P(a, an); for (const [w, z] of [[.075, INK], [.038, '#ffd98a']]) { c.strokeStyle = z; c.lineWidth = S * w; c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); c.stroke(); } }
      } else { ring(-far * an, .1, INK); ring(-far * an, .055, '#ef4b55'); } c.restore();
    },
    pond(e) { // a round little puddle with gentle waves
      const { c, S, R, t, k } = e, x = R.O[0] * S, w = S * 1.08 * bounce(k), h = w * .4, y = S * .0; c.save(); if (e.rearward) { c.globalAlpha = Math.min(1, k * 1.5); for (const [q, z] of [[.075, HALO], [.03, '#1b6f8f'], [0, '#5cc4e4']]) { c.fillStyle = z; c.beginPath(); c.ellipse(x, y, w + S * q, h + S * q, 0, 0, TAU); c.fill(); } c.fillStyle = '#8fdcf2'; c.beginPath(); c.ellipse(x - w * .12, y - h * .12, w * .78, h * .72, 0, 0, TAU); c.fill(); for (let i = 0; i < 3; i++) { const q = (t * .3 + i / 3) % 1; c.globalAlpha = k * .8 * (1 - q); c.strokeStyle = '#f2fdff'; c.lineWidth = S * .025; c.beginPath(); c.ellipse(x, y - S * .06, w * (.45 + .5 * q), h * (.42 + .52 * q), 0, 0, TAU); c.stroke(); } }
      else { c.globalAlpha = k; c.strokeStyle = '#f2fdff'; c.lineWidth = S * .05; c.beginPath(); c.ellipse(x, y - S * .05 + S * .008 * sin(t * 2), w * .62, h * .5, 0, .25, PI - .25); c.stroke(); } c.restore();
    },
    branch(e) { // what it hangs from: runs right under the claws
      const { c, S, X, Y, R, k, t } = e; if (e.rearward || R.paws.length < 4) return; const n = [0, 1, 2, 3].map(i => R.paws[i].b), m = n.reduce((a, q) => addScaled(a, q, .25), [0, 0, 0]), al = clamp((m[2] - .3) / .35, 0, 1) * k; if (al < .02) return; const x = X(m), y = Y(m) - S * .05, w = S * 1.02 * al; c.save(); c.globalAlpha = al; void t;
      const f = () => { c.beginPath(); c.moveTo(x - w, y + S * .05); c.quadraticCurveTo(x - w * .3, y - S * .05, x + w, y - S * .015); c.stroke(); }; for (const [q, z] of [[.25, HALO], [.17, INK], [.11, '#a9713f']]) { c.strokeStyle = z; c.lineWidth = S * q; f(); } c.strokeStyle = '#cf9a60'; c.lineWidth = S * .03; c.beginPath(); c.moveTo(x - w * .9, y + S * .02); c.quadraticCurveTo(x - w * .3, y - S * .075, x + w * .9, y - S * .04); c.stroke();
      for (const [a, b, g] of [[-.82, -.02, -.9], [.78, -.06, .7], [.93, .02, 1.5]]) { c.save(); c.translate(x + w * a, y + S * b); c.rotate(g); c.scale(S, S); sticker(c, .03, [[c => { c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(.09, -.1, 0, -.23); c.quadraticCurveTo(-.09, -.1, 0, 0); c.closePath(); }, '#5fae4d']], c => ruleLine(c, '#a5dd8a', .014, [0, -.04], [0, -.18])); c.restore(); } c.restore();
      // the claws pass in front of the branch again
      for (const p of R.paws) if (p.id === 'a') { c.save(); c.globalAlpha = al; for (const [q, z] of [[1, INK], [0, p.c]]) { c.strokeStyle = z; for (const k2 of p.k) { const y2 = k2[0][2] > .3 ? 1 : 0; if (!y2) continue; c.lineWidth = S * (k2[1] * 1.8 + q * .035); c.beginPath(); c.moveTo(X(k2[0]), Y(k2[0])); c.lineTo(X(k2[2]), Y(k2[2])); c.stroke(); } } c.restore(); }
    },
    vine(e) {
      const { c, S, X, Y, R, k } = e; if (e.rearward || !R.tail) return; const q = R.tail.k, p = q[Math.floor(q.length * .72)][2], al = clamp((R.P.hangAmt - .3) / .4, 0, 1) * k; if (al < .02) return; const x = X(p), y = Y(p) + S * .03, w = S * .82; c.save(); c.globalAlpha = al; for (const [a, z] of [[.25, HALO], [.17, INK], [.11, '#a9713f']]) { c.strokeStyle = z; c.lineWidth = S * a; c.beginPath(); c.moveTo(x - w, y + S * .03); c.quadraticCurveTo(x, y - S * .03, x + w, y + S * .04); c.stroke(); } c.strokeStyle = '#cf9a60'; c.lineWidth = S * .028; c.beginPath(); c.moveTo(x - w * .9, y + S * .005); c.quadraticCurveTo(x, y - S * .055, x + w * .9, y + S * .012); c.stroke();
      for (const [a, g] of [[-.7, -.8], [.72, .9]]) { c.save(); c.translate(x + w * a, y); c.rotate(g); c.scale(S, S); sticker(c, .03, [[c => { c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(.09, -.1, 0, -.23); c.quadraticCurveTo(-.09, -.1, 0, 0); c.closePath(); }, '#5fae4d']]); c.restore(); }
      // the curl of the tail passes in front
      c.strokeStyle = INK; c.lineWidth = S * .13; const l = q.slice(Math.floor(q.length * .72)), r = () => { c.beginPath(); c.moveTo(X(l[0][0]), Y(l[0][0])); for (const z of l) c.lineTo(X(z[2]), Y(z[2])); c.stroke(); }; r(); c.strokeStyle = R.col.c; c.lineWidth = S * .085; r(); c.restore();
    },
    ants(e) { // they march in a line and vanish at the tip of the tongue
      const { c, S, X, Y, R, t, u, k } = e; if (e.rearward) return; const f0 = en(R.mouth, R.H, R.D.rs + .22, 0, 0), d = R.root.f[0] < 0 ? -1 : 1; for (let i = 0; i < 7; i++) { const v = (u - .06 - i * .085) / .34; if (v <= 0 || v >= 1) continue; const a = en([f0[0], f0[1], 0], R.root, 1.15 * (1 - v), .09 * sin(i * 2 + v * 7) * (1 - v), .04 + .015 * abs(sin(t * 20 + i))), s = 1 - step01(.93, 1, v); c.save(); c.globalAlpha = k * Math.min(1, v * 6); c.translate(X(a), Y(a)); c.scale(-d * S * .62 * s, S * .62 * s); SHAPES.antFx(c, .03); c.restore(); }
    },
    pins(e) {
      const { c, S, X, Y, R, u, k } = e; if (e.rearward) return; const O = [0, 0, 0], g = clamp((u - .42) / .28, 0, 1), al = k * (1 - step01(.72, .82, u)) * step01(.02, .1, u); if (al < .02) return; for (const [i, f, s] of [[0, 1.42, -.17], [1, 1.36, .02], [2, 1.42, .2]]) { const a = en(O, R.root, f + g * (.32 + .12 * i), s + (i - 1) * .5 * g, 0), h = 4 * g * (1 - g) * (.42 + .16 * i); c.save(); c.globalAlpha = al * (1 - step01(.8, 1, g)); c.translate(X(a), Y(a) - h * S); c.rotate(g * (i - .6) * 5.5); c.scale(S, S); sticker(c, .03, [[c => { c.beginPath(); c.moveTo(-.06, 0); c.bezierCurveTo(-.13, -.12, -.09, -.2, -.045, -.27); c.bezierCurveTo(-.075, -.4, .075, -.4, .045, -.27); c.bezierCurveTo(.09, -.2, .13, -.12, .06, 0); c.closePath(); }, '#fffaf0']], c => { ruleLine(c, '#ef4b55', .024, [-.05, -.255], [.05, -.255]); ruleLine(c, '#ef4b55', .024, [-.052, -.225], [.052, -.225]); }); c.restore(); }
      const b = plateau(u, .42, .45, .47, .56) * k; if (b > .02) { const a = en(O, R.root, 1.4, 0, .25); for (let i = 0; i < 5; i++) { const q = i / 5 * TAU; star4(c, X(a) + cos(q) * S * .4 * b, Y(a) + sin(q) * S * .32 * b, .1 * b, i % 2 ? '#fff3b0' : '#ffffff', S); } }
    },
    ink(e) {
      const { c, S, R, t, u, k } = e; if (e.rearward) return; const q = step01(.02, .3, u), al = k * (1 - step01(.55, .95, u)); if (q < .02 || al < .02) return; const x0 = R.root.f[0] * S * .42, y0 = S * .02; c.save(); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = S * (.1 + .12 * ((i * 7) % 5) / 5) * (.4 + .9 * q), x = x0 + cos(a) * S * (.1 + .42 * q) * (.5 + (i % 3) * .3), y = y0 - S * .16 * q * (i % 4) * .5 + sin(a) * S * .18 * q; c.globalAlpha = al * .85; c.fillStyle = i % 2 ? '#4a4468' : '#352f52'; c.beginPath(); c.arc(x + sin(t * 3 + i) * S * .015, y, r, 0, TAU); c.fill(); } c.restore();
    }
  };
  const BEHIND8 = new Set(['wheel', 'pond']);
  const OB8 = {
    clam(e) { const { c, S, X, Y, R, u, k, put, hands } = e, a = plateau(u, .58, .62, .84, .9), q = addScaled(hands, R.root.f, -.13); q[2] += .02; put(q, z => SHAPES.clam(z, e.l, { a }), k * (1 - step01(.9, .97, u)) * step01(.12, .2, u) * 1.15, 0, 0, -.06); if (u < .6) put(R.paws[1] ? addScaled(R.paws[1].b, R.root.f, -.13) : q, z => SHAPES.stone(z, e.l), k * step01(.18, .26, u) * (1 - step01(.55, .6, u)), 0, 0, -.1); if (a > .02) for (let i = 0; i < 3; i++) star4(c, X(q) + (i - 1) * S * .2, Y(q) - S * (.2 + .07 * (i % 2)), .08 * a * abs(sin(e.t * 6 + i)), '#fffdf0', S); },
    mouthful(e) { // pulls down a leaf, folds it and stashes it
      const { u, R, hands, put, l, t } = e, v = clamp(u / .34, 0, 1), m = [...hands], g = step01(.42, .64, u); m[2] += .13; const falls = [...m]; falls[2] = lerp(2.2, m[2], v); falls[0] += sin(v * 8) * .22 * (1 - v); const q = g > 0 ? mix3(m, addScaled(R.mouth, R.H.f, .06), g) : falls; if (g < .99) put(q, z => SHAPES.leaf(z, l), (1 - g) * (1 + .1 * sin(t * 30) * g) * step01(0, .04, u), sin(v * 8 + 1) * .3 * (1 - v)); },
    toPouch(e) { const { u, R, hands, put, l, S, X, Y, c, t } = e, b = R.A.pouch; if (!b) return; const v = step01(.4, .56, u), q = mix3(addScaled(hands, R.root.f, .1), addScaled(b.c, [0, 0, 1], .02), v), g = clamp((u - .02) / .1, 0, 1); if (v < .98) { c.save(); if (v > .3) { const y = Y(b.c) + S * .03; c.beginPath(); c.rect(X(b.c) - S, y - S * 2, S * 2, S * 2); c.clip(); } put(v > .3 ? addScaled(q, [0, 0, 1], .12 - .3 * v) : addScaled(q, [0, 0, 1], .1), z => SHAPES.leaf(z, l, { c: '#e3f1ff' }), bounce(g) * lerp(.95, .7, v), .05 * sin(t * 8)); c.restore(); } const f = plateau(u, .66, .72, .8, .92); if (f > .02) for (const i of [-1, 0, 1]) star4(c, X(b.c) + i * S * .24, Y(b.c) - S * (.1 + .06 * (1 - abs(i))), .075 * f, '#fff3b0', S); },
    littleFruit(e) { // from the floor to the beak, up in the air and in
      const { c, S, X, Y, R, u, put, l, ahead } = e, pp = R.A.beakTip || R.mouth, v = clamp((u - .28) / .29, 0, 1); let q = u < .12 ? ahead(R.D.L + .62, 0, .07) : [...pp]; if (u > .28) { const b = addScaled(R.mouth, R.H.f, .12); q = mix3(q, b, v ** 2); q[2] += 4 * v * (1 - v) * .85; } if (v < 1) put(q, z => SHAPES.berry(z, l), 1.1 * step01(0, .05, u), v * 7); const f = plateau(u, .56, .59, .6, .68); if (f > .02) for (const i of [-1, 0, 1]) star4(c, X(R.mouth) + i * S * .2, Y(R.mouth) - S * .26, .08 * f, '#fff3b0', S); },
    delivery(e) { const { c, S, X, Y, R, u, put, l, ahead, ground } = e, pp = R.A.beakTip || R.mouth, s = clamp((u - .53) / .09, 0, 1), a = addScaled(pp, [0, 0, 1], -.3), f = ahead(R.D.L + .75, 0, .17), q = mix3(a, [f[0], f[1], lerp(a[2], f[2], s * s)], s); if (s > .5) ground(ahead(R.D.L + .75), .24); if (s < .3) for (const [w, z] of [[.075, HALO], [.035, INK], [.016, '#f3d6a4']]) { c.strokeStyle = z; c.lineWidth = S * w; c.beginPath(); c.moveTo(X(q) - S * .12, Y(q) - S * .14); c.lineTo(X(pp), Y(pp)); c.lineTo(X(q) + S * .12, Y(q) - S * .14); c.stroke(); } put(q, z => SHAPES.box(z, l), .85 * (1 - step01(.95, 1, u)), 0, 0, 0, 1 + .12 * plateau(u, .62, .64, .65, .7)); const b = plateau(u, .64, .7, .86, .95); if (b > .02) for (const i of [-1, 0, 1]) star4(c, X(q) + i * S * .32, Y(q) - S * (.26 + .08 * (1 - abs(i))), .08 * b, '#fff3b0', S); },
    vacuumed(e) { // sheets and paper balls that spin in through the trunk, and the bulge that travels up
      const { S, X, Y, R, u, put, l, c } = e, p = addScaled(R.mouth, R.H.f, R.D.rs); for (let i = 0; i < 4; i++) { const v = clamp((u - .08 - i * .1) / .26, 0, 1); if (v <= 0 || v >= 1) continue; const g = v * v, a = [p[0], p[1], p[2]], w = i * 1.7 + v * 8, r = (1 - g) * .95; const q = [a[0] + R.root.f[0] * r + .16 * (1 - g) * cos(w), a[1] + R.root.f[1] * r, max(.1, a[2] + .24 * (1 - g) * sin(w) + .15 * (1 - g))]; put(q, z => (i % 2 ? SHAPES.orb : SHAPES.leaf)(z, l), lerp(.95, .12, g) * step01(0, .15, v), w); }
      for (let i = 0; i < 4; i++) { const v = clamp((u - .34 - i * .1) / .12, 0, 1); if (v <= 0 || v >= 1) continue; const q = mix3(R.mouth, R.hc, v), r = S * .085 * sin(v * PI); c.fillStyle = INK; c.beginPath(); c.arc(X(q), Y(q) - S * .02, r + S * .02, 0, TAU); c.fill(); c.fillStyle = R.col.c; c.beginPath(); c.arc(X(q), Y(q) - S * .02, r, 0, TAU); c.fill(); }
      const f = plateau(u, .76, .8, .9, .97); if (f > .02) { const q = addScaled(R.mouth, R.H.f, .2); c.save(); c.globalAlpha = f * .8; c.fillStyle = '#e9dfcb'; for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(X(q) + (R.root.f[0] < 0 ? -1 : 1) * S * (.05 + .13 * i), Y(q) - S * .05 * i, S * (.05 + .025 * i) * f, 0, TAU); c.fill(); } c.restore(); } },
    glyphs(e) { const { R, t, put, l } = e, p = addScaled(R.mouth, R.H.f, R.D.rs), Q = 'aeosnrtl'; for (let i = 0; i < 4; i++) { const v = (t * 1.6 + i / 4) % 1, g = v * v, n = Math.floor(t * 1.6 + i / 4) + i * 3, r = (1 - g) * .85, q = [p[0] + R.root.f[0] * r, p[1] + R.root.f[1] * r, max(.1, p[2] + .1 * (1 - g) * sin(v * 9 + i * 2) + .06 * (1 - g))]; put(q, z => SHAPES.glyph(z, l, { q: Q[n % 8] }), lerp(1, .15, g) * step01(0, .15, v), sin(v * 8 + i) * .5); } },
    eight(e) { // something different in each arm
      const { R, u, t, put, l } = e, F = ['mug', 'magnifier', 'note', 'floppyDisk', 'folder', 'camera', 'bulb', 'scissors']; R.paws.slice(0, 8).forEach((p, i) => { const k = bounce(clamp((u - .08 - i * .022) / .12, 0, 1)) * (1 - step01(.86, .93, u)); if (k > .02) put(addScaled(p.b, [0, 0, 1], .13), z => SHAPES[F[i]](z, l, F[i] === 'scissors' ? { a: abs(sin(t * 7)) } : F[i] === 'camera' ? { lamp: t * 3 % 1 < .3 } : {}), k * (F[i] === 'camera' ? .66 : .78), .12 * sin(t * 5 + i * 1.3)); }); },
    far(e) { const { R, u, put, l, ahead, ground, M, c, S, X, Y } = e, q = ahead(R.D.L + .98, 0, .3), k = bounce(clamp(u / .1, 0, 1)) * (1 - step01(.775, .79, u)); ground(ahead(R.D.L + .98), .2 * k); if (k > .02) put(q, z => SHAPES[M.food || 'cookie'](z, l), 1.25 * k, .05 * sin(e.t * 4)); const f = plateau(u, .77, .79, .8, .86); if (f > .02) for (const i of [-1, 0, 1]) star4(c, X(q) + i * S * .22, Y(q) - S * .14, .09 * f, '#fff3b0', S); }
  };
  /* Places the objects in the scene. o: { id, u, t, k (fade-in), datum } */
  function object(ctx, o, R, Q, S, M, again) {
    const { X, Y } = Q, { id, u, t } = o, k = clamp(o.k ?? 1, 0, 1), l = max(.026, 1.1 / S); if (k < .02) return;
    const ahead = (f, s = 0, z = 0) => en([0, 0, 0], R.root, f, s, z), d = R.root.f[0] < 0 ? -1 : 1, P0 = R.paws[0], P1 = R.paws[1], hands = P1 ? mix3(P0.b, P1.b, .5) : ahead(.5, 0, .4), hand = P1 ? P1.b : hands;
    const put = (p, f, e = 1, g = 0, dx = 0, dy = 0, esp = 1) => { if (e < .02) return; ctx.save(); ctx.globalAlpha = min(1, k * 1.6); ctx.translate(X(p) + dx * S, Y(p) + dy * S); ctx.rotate(g); ctx.scale(S * e * esp, S * e); f(ctx); ctx.restore(); };
    const ground = (p, w = .2, a = .2) => { if (w < .01) return; ctx.save(); ctx.globalAlpha = a * k; ctx.fillStyle = '#26160a'; ctx.beginPath(); ctx.ellipse(X(p), Y(p) + S * .02, S * w, S * w * .32, 0, 0, TAU); ctx.fill(); ctx.restore(); };
    const quadPath = (a, col) => c => { c.beginPath(); a.forEach((p, i) => i ? c.lineTo(X(p) / S, Y(p) / S) : c.moveTo(X(p) / S, Y(p) / S)); c.closePath(); }, shine = (x, y, r, c = '#fff3b0') => star4(ctx, x, y, r, c, S), fits = bounce(k);
    if (OB8[id]) { ctx.save(); ctx.lineJoin = ctx.lineCap = 'round'; OB8[id]({ c: ctx, S, X, Y, R, M, u, t, k, l, ahead, hands, put, ground, datum: o.datum }); ctx.restore(); return; }
    if (id === 'laptop') {
      const e = lerp(.4, 1, fits), z = .05, B = [ahead(.54, -.27 * e, z), ahead(.54, .27 * e, z), ahead(.92, .27 * e, z), ahead(.92, -.27 * e, z)], T = [ahead(.92, -.27 * e, z), ahead(.92, .27 * e, z), ahead(1.03, .27 * e, z + .37 * e), ahead(1.03, -.27 * e, z + .37 * e)], me = (a, b, q) => mix3(a, b, q);
      ground(ahead(.76), .4, .16); ctx.save(); ctx.globalAlpha = min(1, k * 1.6); ctx.scale(S, S); sticker(ctx, l, [[quadPath(B), '#aebccb'], [quadPath(T), '#dfe7ef']], c => { c.fillStyle = '#5d6d80'; quadPath([me(B[0], B[2], .14), me(B[1], B[3], .14), me(B[2], B[0], .22), me(B[3], B[1], .22)])(c); c.fill(); quadPath(T)(c); c.lineWidth = l * .8; c.strokeStyle = INK; c.stroke(); const m = mix3(T[0], T[2], .5); c.fillStyle = ORANGE; c.beginPath(); c.ellipse(X(m) / S, Y(m) / S, .03 + .03 * abs(R.root.f[1]), .055, 0, 0, TAU); c.fill(); }); ctx.restore();
      if (o.datum && o.datum.hurry > .3) for (let i = 0; i < 3; i++) { const q = (t * 2.2 + i / 3) % 1, p = ahead(.7, (i - 1) * .2, .2 + q * .5); shine(X(p), Y(p), .1 * (1 - q * .7) * o.datum.hurry); }
    }
    if (id === 'eraser') {
      const p = ahead(.86), s = u * TAU, q = [.2, .2, .2].map((n, i) => n * (i ? 1 : max(0, 1 - (t * .8 % 1)))); ground(p, .26, .14); ctx.save(); ctx.globalAlpha = min(1, k * 1.6); const e = lerp(.4, 1, fits); ctx.translate(X(p), Y(p)); ctx.scale(S * e * 1.25, S * e * .72); ctx.rotate(-.12 * d); SHAPES.leaf(ctx, l, { r: q }); ctx.restore();
      put(addScaled(hands, R.root.f, .1), c => SHAPES.eraser(c, l), fits, -.5 * d + .12 * sin(s), 0, .04); for (let i = 0; i < 5; i++) { const q = (t * 2.6 + i / 5) % 1, m = addScaled(hands, R.root.f, .16); ctx.save(); ctx.globalAlpha = k * (1 - q); ctx.fillStyle = '#f58aa0'; ctx.beginPath(); ctx.arc(X(m) + d * S * (.05 + q * (.18 + .1 * (i % 3))), Y(m) + S * (.06 - .22 * q + .34 * q * q), S * .022, 0, TAU); ctx.fill(); ctx.restore(); }
    }
    if (id === 'food' || id === 'mug') {
      const baby = id === 'mug', b = baby ? max(plateau(u, .2, .27, .34, .4), plateau(u, .54, .61, .68, .74)) : 0, n = baby ? 0 : (u > .2) + (u > .42) + (u > .64), q = addScaled(addScaled(hands, R.root.f, .13), [0, 0, 1], .1), e = (baby ? 1.5 : [1.62, 1.34, 1.02, 0][n] * (M.body.z < .42 ? .8 : 1) * (1 + .12 * plateau(u, .2, .22, .23, .28))) * fits * (baby ? 1 - smooth((u - .92) / .08) : 1); if (e > .03) put(q, c => SHAPES[baby ? 'mug' : M.food || 'cookie'](c, l), e, baby ? -.5 * d * b : .06 * sin(t * 5), 0, 0, baby ? d : 1);
      if (baby) for (let i = 0; i < 3; i++) { const w = (t * .5 + i / 3) % 1; ctx.save(); ctx.globalAlpha = k * .7 * sin(w * PI) * (1 - b); ctx.strokeStyle = '#fffaf0'; ctx.lineWidth = S * .035; ctx.lineCap = 'round'; const x = X(q) + (i - 1) * S * .07, y = Y(q) - S * (.2 + w * .22); ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + S * .04 * sin(w * 9 + i), y - S * .05, x, y - S * .1); ctx.stroke(); ctx.restore(); }
      else for (const s of [.2, .42, .64]) { const w = (u - s) / .13; if (w > 0 && w < 1) for (let i = 0; i < 4; i++) { ctx.save(); ctx.globalAlpha = k * (1 - w); ctx.fillStyle = i % 2 ? '#fff0c9' : '#e8b66b'; ctx.beginPath(); ctx.arc(X(q) + S * (i - 1.5) * .09 * (1 + w), Y(q) - S * (.12 + .14 * w - .5 * w * w), S * .02, 0, TAU); ctx.fill(); ctx.restore(); } }
    }
    if (id === 'toss') {
      const b = ahead(1.3), kb = bounce(clamp(u / .16, 0, 1)) * (1 - smooth((u - .93) / .07)), mouth = addScaled(b, [0, 0, 1], .5), v = clamp((u - .5) / .25, 0, 1), falls = plateau(u, .76, .79, .8, .9); ground(b, .22 * kb); let q, e = 1;
      if (v < 1) { q = u < .44 ? hands : hand; if (v > 0) { q = mix3(hand, mouth, v); q[2] += 4 * v * (1 - v) * .62; e = lerp(1, .72, v); } }
      const curlUp = () => { if (q) put(v > 0 ? q : addScaled(q, R.root.f, .13), c => (u < .16 ? SHAPES.leaf(c, l) : SHAPES.orb(c, l * 1.1)), u < .16 ? .8 * fits : e * (1.15 - .15 * step01(.16, .34, u)), v * 9 * d + (u < .4 ? sin(t * 27) * .12 : 0)); };
      put(b, c => SHAPES.bin(c, l, { lid: plateau(u, .28, .38, .755, .8) }), kb, 0, 0, 0, 1 + .08 * falls); if (v < .96) curlUp(); if (falls > .05) for (const i of [-1, 0, 1]) shine(X(mouth) + i * S * .22, Y(mouth) - S * (.12 + .1 * falls - abs(i) * .06), .07 * falls);
    }
    if (id === 'emptyTrash') {
      const g = plateau(u, .2, .32, .7, .8), q = addScaled(hands, R.root.f, .16); q[2] += .08; const a = d * 2.3 * g + .16 * sin(t * 24) * plateau(u, .28, .34, .66, .72), kb = fits * (1 - smooth((u - .9) / .1));
      for (let i = 0; i < 6; i++) { const w = clamp((u - .3 - i * .055) / .16, 0, 1); if (w <= 0 || w >= 1) continue; const x = X(q) + d * S * (.26 + .06 * (i % 3) * w), y = lerp(Y(q) + S * .1, S * .2, w * w); ctx.save(); ctx.globalAlpha = k * min(1, (1 - w) * 4); ctx.translate(x, y); ctx.rotate(w * 6 + i); ctx.scale(S * .62, S * .62); (i % 2 ? SHAPES.orb : SHAPES.leaf)(ctx, l * 1.4); ctx.restore(); }
      const pf = plateau(u, .4, .5, .72, .9); if (pf > .02) for (let i = 0; i < 5; i++) { ctx.save(); ctx.globalAlpha = .55 * pf * k; ctx.fillStyle = '#e9dfcb'; ctx.beginPath(); ctx.arc(X(q) + d * S * (.12 + i * .1), S * (.2 - .05 * (i % 2)), S * (.07 + .06 * sin(i * 2 + t * 5)) * pf + .1, 0, TAU); ctx.fill(); ctx.restore(); } put(q, c => { c.translate(0, .2); SHAPES.bin(c, l, { lid: .95 * g }); }, kb, a);
    }
    if (id === 'create') { const q = [...hands], a = bounce(clamp((u - .1) / .16, 0, 1)) * (1 - smooth((u - .9) / .1)), f = SHAPES[o.datum && o.datum.shownItem] || SHAPES.leaf; const sb = smooth((u - .16) / .2); q[2] += .05; { const ar = addScaled(R.hc, [0, 0, 1], R.D.rb + (M.ears === 'long' ? .5 : .34)); for (let i = 0; i < 3; i++) q[i] = lerp(q[i], ar[i], sb * (1 - smooth((u - .84) / .12))); } put(q, c => f(c, l), a * 1.2, .08 * sin(t * 9)); const b = plateau(u, .28, .4, .74, .92); if (b > .02) for (let i = 0; i < 6; i++) { const g = i / 6 * TAU + t * .8; shine(X(q) + cos(g) * S * .42, Y(q) + sin(g) * S * .36, (.05 + .05 * abs(sin(t * 7 + i * 2))) * b, i % 2 ? '#fff3b0' : '#ffffff'); } }
    if (id === 'parcel') {
      const v = clamp(u / .54, 0, 1), f = [...hands]; f[2] += .16; f[0] += R.root.f[0] * .12; f[1] += R.root.f[1] * .12; const falls = [...f]; falls[2] = lerp(2.35, f[2], v); falls[0] += sin(v * 7) * .14 * (1 - v) + R.root.f[0] * .42 * (1 - v); falls[1] += R.root.f[1] * .42 * (1 - v); const g = sin(v * 7 + 1) * .16 * (1 - v), pa = 1 - smooth((u - .5) / .1); ground(ahead(.5), .1 + .14 * v, .18 * v);
      if (pa > .02) { ctx.save(); ctx.globalAlpha = k * pa; ctx.translate(X(falls), Y(falls)); ctx.rotate(g); ctx.scale(S, S * lerp(.3, 1, pa)); for (const x of [-.36, -.12, .12, .36]) ruleLine(ctx, INK, .02, [x * .55, -.18], [x, -.52]); sticker(ctx, l, [[c => { c.beginPath(); c.moveTo(-.42, -.5); c.bezierCurveTo(-.4, -.98, .4, -.98, .42, -.5); for (let i = 3; i > 0; i--) { const x = -.42 + i * .28; c.quadraticCurveTo(x - .0, -.56, x - .28 * .0 - .14, -.52); c.quadraticCurveTo(x - .2, -.56, x - .28, -.5); } c.closePath(); }, RED_TONE]], c => { c.save(); c.beginPath(); c.moveTo(-.14, -.52); c.quadraticCurveTo(-.17, -.8, 0, -.86); c.quadraticCurveTo(.17, -.8, .14, -.52); c.closePath(); c.fillStyle = HALO; c.fill(); c.restore(); }); ctx.restore(); }
      put(falls, c => SHAPES.box(c, l), (1 - smooth((u - .94) / .06)) * (1 + .1 * plateau(u, .54, .57, .58, .66)), g + .05 * sin(t * 7) * step01(.64, .7, u)); const b = plateau(u, .6, .7, .84, .95); if (b > .02) for (const [i, x, y] of [[0, -.34, -.3], [1, .34, -.34], [2, .4, .02]]) shine(X(falls) + x * S, Y(falls) + y * S, .085 * b * (.7 + .3 * sin(t * 9 + i * 2)));
    }
    if (id === 'copyOf' || id === 'scissors') {
      const p = ahead(1.02, 0, .3), a = 1.15 * bounce(clamp(u / .16, 0, 1)) * (1 - smooth((u - .92) / .08)); ground(ahead(.98), .22 * a);
      if (id === 'copyOf') { const b = bounce(clamp((u - .3) / .2, 0, 1)); if (b > .02) put(p, c => SHAPES.leaf(c, l, { c: '#e3f1ff' }), a, .16 * b * d, .2 * b * d, -.14 * b); put(p, c => SHAPES.leaf(c, l), a, -.05 * d * b); const q = plateau(u, .3, .36, .42, .6); if (q > .02) for (const i of [0, 1, 2]) shine(X(p) + (i - .4) * S * .26 * d, Y(p) - S * (.34 + .06 * i), .08 * q); }
      else { const v = clamp((u - .12) / .6, 0, 1), s = smooth((u - .74) / .14); put(p, c => { c.save(); c.beginPath(); c.rect(-.4, -.5, .4, 1); c.clip(); SHAPES.leaf(c, l); c.restore(); }, a, -.2 * s, -.09 * s); put(p, c => { c.save(); c.beginPath(); c.rect(0, -.5, .4, 1); c.clip(); SHAPES.leaf(c, l); c.restore(); }, a, .2 * s, .09 * s); put(p, c => { c.translate(0, .34 - .42 * v); SHAPES.scissors(c, l, { a: abs(sin(v * PI * 3)) }); }, a * (1 - smooth((u - .76) / .1))); }
    }
    if (id === 'note') { const v = smooth((u - .34) / .1), a = bounce(clamp(u / .14, 0, 1)) * (1 - smooth((u - .9) / .1)), q = [...hands]; q[2] += .2; const f = ahead(.86, 0, .03), p = mix3(q, f, v), im = plateau(u, .42, .46, .5, .66); if (v > .5) ground(f, .24, .16 * a); ctx.save(); ctx.globalAlpha = min(1, k * 1.6); ctx.translate(X(p), Y(p)); ctx.rotate(-.1 * d); ctx.scale(S * a * lerp(1, 1.3, v), S * a * lerp(1, .66, v)); SHAPES.note(ctx, l); if (v >= 1) { ctx.globalAlpha *= .75; tint(ctx, oval(0, .04, .06, .05), '#8a5a10'); for (const [x, y] of [[-.075, -.03], [-.028, -.07], [.028, -.07], [.075, -.03]]) tint(ctx, circ(x, y, .024), '#8a5a10'); } ctx.restore(); if (im > .02) for (let i = 0; i < 6; i++) { const g = PI + i / 5 * PI, r1 = S * (.3 + .1 * im), r2 = S * (.36 + .16 * im); for (const [w, c] of [[.1, HALO], [.045, INK]]) { ctx.strokeStyle = c; ctx.lineWidth = S * w * im; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(X(f) + cos(g) * r1, Y(f) + sin(g) * r1 * .7); ctx.lineTo(X(f) + cos(g) * r2, Y(f) + sin(g) * r2 * .7); ctx.stroke(); } } }
    if (id === 'floppyDisk') { const q = addScaled(hands, R.root.f, .1), a = bounce(clamp(u / .16, 0, 1)) * (1 - smooth((u - .92) / .08)), b = bounce(clamp((u - .4) / .16, 0, 1)) * (1 - smooth((u - .88) / .1)); q[2] += .05; put(q, c => SHAPES.floppyDisk(c, l), a * 1.05, .06 * sin(t * 6)); put(R.hc, c => SHAPES.tilde(c, l), b * 1.15, 0, .46 * d, -.5); }
    if (id === 'camera') { const p = ahead(1.32, .1, .5), a = bounce(clamp(u / .16, 0, 1)) * (1 - smooth((u - .92) / .08)), f = plateau(u, .49, .51, .54, .66); ground(ahead(1.32, .1), .2 * a); put(p, c => SHAPES.camera(c, l, { lamp: u > .3 && u < .5 && t * 8 % 1 < .5 }), a, 0, 0, 0, d * -1); if (f > .02) { const x = X(p), y = Y(p) - S * .16; ctx.save(); ctx.globalAlpha = f; const g = ctx.createRadialGradient(x, y, 0, x, y, S * .86); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(.35, 'rgba(255,253,235,.5)'); g.addColorStop(1, 'rgba(255,253,235,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, S * .86, 0, TAU); ctx.fill(); ctx.restore(); star4(ctx, x, y, .4 * f, '#ffffff', S); } }
    if (id === 'plug') { const v = smooth((u - .1) / .16), p = mix3(ahead(1.15, 0, .3), addScaled(hands, R.root.f, .2), v), a = bounce(clamp(u / .12, 0, 1)) * (1 - smooth((u - .9) / .1)); put(p, c => { c.scale(d, 1); SHAPES.plug(c, l); }, a, .03 * sin(t * 90) * plateau(u, .26, .32, .66, .78)); }
    if (id === 'usb') { const p = ahead(1.02, 0, .24), a = bounce(clamp(u / .14, 0, 1)) * (1 - smooth((u - .92) / .08)), w = plateau(u, .6, .66, .9, .96); ground(ahead(1.02), .22 * a); put(p, c => { c.scale(d, 1); SHAPES.usb(c, l); }, a, -.3 * d, 0, -.16 * abs(sin(t * 9)) * w); }
    if (id === 'battery') put(R.hc, c => SHAPES.battery(c, l, { ve: t * 1.6 % 1 < .6 ? 1 : 0 }), fits * 1.15, .04 * sin(t * 3), .12 * d, -(R.D.rb + .42));
    if (id === 'speaker') put(R.hc, c => { c.scale(1, 1); SHAPES.speaker(c, l); }, fits * 1.15, 0, .5 * d, -.52);
    if (id === 'sand') put(ahead(.98, .02, .3), c => SHAPES.sand(c, l, { k: clamp(u / .9, 0, 1), g: PI * smooth((u - .92) / .08) }), fits * 1.1);
    if (id === 'magnifier') { const p = addScaled(hand, R.root.f, .1); p[2] += .24; put(p, c => { SHAPES.magnifier(c, l); const m = dot(R.H.f, SEE); if (m > -.1) { tint(c, oval(.0, .01, .085, .1), '#1d0f0a'); tint(c, circ(-.03, -.035, .03), '#fff'); } ruleLine(c, 'rgba(255,255,255,.9)', .024, [-.09, -.05], [-.05, -.095]); }, fits * 1.15, .12 * sin(t * 5)); }
    if (id === 'nose') { // the ball: goes up, sits on the tip of the nose and finally hops to the paw
      const q = addScaled(R.mouth, R.H.f, R.D.rs * .95 + .02), sale = clamp((u - .08) / .14, 0, 1), falls = clamp((u - .86) / .12, 0, 1), y0 = lerp(-1.1, 0, smooth(sale)) ; const x = X(q) + S * (.03 * sin(t * 3.4) + d * .5 * falls), y = Y(q) - S * RP - S * (sale < 1 ? .9 * 4 * sale * (1 - sale) * .5 : 0) - S * .5 * 4 * falls * (1 - falls) + S * .9 * falls * falls - y0 * S * .0 ; ctx.save(); ctx.globalAlpha = min(1, k * 1.6) * (1 - step01(.8, 1, falls)); sphere(ctx, x + (1 - sale) * d * S * .7, y + (1 - sale) * S * .9, S * RP * fits, t * 3.4 + u * 9, S); ctx.restore();
    }
    if (id === 'earphones') {
      const r = R.D.rb, H = R.H, a = fits, pts = []; for (let i = 0; i <= 14; i++) { const g = i / 14 * PI; pts.push(en(R.hc, H, -.03, cos(g) * r * 1.07 * a, .02 + sin(g) * r * 1.12)); } ctx.save(); ctx.globalAlpha = min(1, k * 1.6); ctx.lineCap = ctx.lineJoin = 'round'; for (const [w, c] of [[.18, HALO], [.115, INK], [.06, RED_TONE]]) { ctx.strokeStyle = c; ctx.lineWidth = S * w; Q.polygon(pts.map(p => [X(p), Y(p)])); ctx.stroke(); }
      for (const s of [-1, 1]) { const ve = step01(-.25, .1, s * dot(H.s, SEE) + .12); if (ve < .02) continue; const p = en(R.hc, H, -.03, s * r * 1.07 * a, .0); ctx.globalAlpha = min(1, k * 1.6) * ve; const w = .055 + .06 * abs(dot(H.s, SEE)); for (const [e, c] of [[.085, HALO], [.045, INK], [0, '#e8434f']]) { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(X(p), Y(p), S * (w + e), S * (.115 + e), 0, 0, TAU); ctx.fill(); } ctx.fillStyle = '#ff8c93'; ctx.beginPath(); ctx.ellipse(X(p) - S * .015, Y(p) - S * .03, S * w * .45, S * .045, 0, 0, TAU); ctx.fill(); } ctx.restore();
    }
  }
  const RP = .17;
  function sphere(c, x, y, r, ang, S) {
      const disc = (e, q) => { c.fillStyle = q; c.beginPath(); c.arc(x, y, r + e, 0, TAU); c.fill(); }; if (r < .6) return; disc(S * .085, HALO); disc(S * .034, INK); disc(0, '#fff4dc');
      c.save(); c.beginPath(); c.arc(x, y, r, 0, TAU); c.clip(); c.translate(x, y); c.rotate(ang); ['#ef4b55', '#fff4dc', '#ffc93c', '#fff4dc', '#3f9be0', '#fff4dc'].forEach((q, i) => { c.fillStyle = q; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, r * 1.1, i * TAU / 6, (i + 1.04) * TAU / 6); c.closePath(); c.fill(); }); c.fillStyle = '#fff4dc'; c.beginPath(); c.arc(0, 0, r * .3, 0, TAU); c.fill(); c.restore();
      c.save(); c.beginPath(); c.arc(x, y, r, 0, TAU); c.clip(); { const g = c.createLinearGradient(x - r * .7, y - r * .8, x + r * .7, y + r * .8); g.addColorStop(.42, 'rgba(90,20,30,0)'); g.addColorStop(1, 'rgba(90,20,30,.42)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); } c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.arc(x - r * .36, y - r * .42, r * .17, 0, TAU); c.fill(); c.restore();
    }
  const WITH_HANDS = { food: 1, mug: 1, eraser: 1, laptop: 1, toss: 1, emptyTrash: 1, create: 1, parcel: 1, floppyDisk: 1, plug: 1, scissors: 1, copyOf: 1, magnifier: 1 }; // the paws go in front of the object
  function star4(ctx, x, y, r, c, S) { if (r < .03) return; r *= S; ctx.save(); ctx.translate(x, y); const f = () => { ctx.beginPath(); ctx.moveTo(0, -r); ctx.quadraticCurveTo(r * .16, -r * .16, r, 0); ctx.quadraticCurveTo(r * .16, r * .16, 0, r); ctx.quadraticCurveTo(-r * .16, r * .16, -r, 0); ctx.quadraticCurveTo(-r * .16, -r * .16, 0, -r); ctx.closePath(); }; ctx.lineJoin = 'round'; f(); ctx.strokeStyle = INK; ctx.lineWidth = max(1, S * .045); ctx.stroke(); ctx.fillStyle = c; ctx.fill(); ctx.restore(); }
  const leaves = []; // helper canvases, reused
  function leaf2(i, w, h) { let c = leaves[i]; if (!c) { c = leaves[i] = document.createElement('canvas').getContext('2d'); } if (c.canvas.width < w || c.canvas.height < h) { c.canvas.width = max(w, c.canvas.width); c.canvas.height = max(h, c.canvas.height); } return c; }
  /* ───────────── Growing up ─────────────
   * age goes from 0 (just arrived) to 1 (adult). As a baby it is smaller, big-headed, short in the legs and snout;
   * the proportions change gradually, so it looks a tiny bit bigger every day. */
  const BABIES = {};
  function babyOf(name, age) {
    const M = PETS[name] || PETS.capybara; if (age == null || age >= .995) return M; const q = Math.round(clamp(age, 0, 1) * 48), id = (PETS[name] ? name : 'capybara') + q; if (BABIES[id]) return BABIES[id];
    const k = (1 - q / 48), D = M.body, L = D.L * (1 - .2 * k), C = { ...D, L, ff: D.foot ? D.ff : L + .02, z: D.z * (1 - .13 * k), rh: D.rh * (1 - .04 * k), rb: D.rb * (1 + .17 * k), paw: D.paw * (1 + .06 * k), hu: D.hu * (1 - (M.neck ? .3 : .02) * k), hz: D.hz * (1 - .1 * k), sl: D.sl * (1 - (M.face === 'broad' ? .1 : .2) * k), rs: D.rs * (1 + .04 * k) };
    return BABIES[id] = { ...M, body: C, scaleOf: lerp(1, .64, k ** .9), eyeR: (M.eyeR || 1) * (1 + .1 * k), ear: (M.ear || 1) * (1 - .12 * k), tailK: 1 - .28 * k, pitchUp: 1 + .45 * k };
  }
  /* Each pet's journal: the day it arrived, how many different days you used it and which was the last.
   * The days do not have to be in a row: if you skip some, it waits and loses nothing. */
  const STAGES = [[1, 'Baby'], [4, 'Kid'], [10, 'Teen'], [21, 'Grown-up']], TRICKS = [['paw', 2], ['spin', 4], ['kiss', 7], ['balance', 12], ['backflip', 18]];
  const day = f => f.getFullYear() + '-' + String(f.getMonth() + 1).padStart(2, '0') + '-' + String(f.getDate()).padStart(2, '0');
  function growth(journal, pet, date) {
    const f = date || new Date(), today = day(f), d = { ...journal }, a = Array.isArray(d[pet]) ? d[pet] : [today, 0, ''], before = a[1] | 0, brandNew = a[2] !== today; const n = brandNew ? before + 1 : before; d[pet] = [a[0], n, today];
    const owns = q => TRICKS.filter(t => t[1] <= q).map(t => t[0]), clothes = q => Object.keys(GARMENTS).filter(p => GARMENTS[p].days && GARMENTS[p].days <= q), et = q => STAGES.filter(e => e[0] <= q).length - 1, prox = [...TRICKS.map(t => ({ days: t[1], trick: t[0], n: CLIPS[t[0]].n })), ...Object.keys(GARMENTS).filter(p => GARMENTS[p].days).map(p => ({ days: GARMENTS[p].days, garment: p, n: GARMENTS[p].n }))].filter(p => p.days > n).sort((x, y) => x.days - y.days)[0] || null;
    const vino = a[0].split('-').map(Number), birthday = f.getMonth() + 1 === vino[1] && f.getDate() === vino[2] && f.getFullYear() > vino[0];
    return { journal: d, brandNew, days: n, since: a[0], age: ageAtDay(n), before: brandNew && before ? ageAtDay(before) : ageAtDay(n), stage: et(n), stageName: STAGES[et(n)][1], leveledUp: brandNew && before > 0 && et(n) > et(before), tricks: owns(n), clothes: clothes(n), gained: brandNew && before ? [...owns(n).filter(t => !owns(before).includes(t)).map(t => ({ trick: t, n: CLIPS[t].n })), ...clothes(n).filter(p => !clothes(before).includes(p)).map(p => ({ garment: p, n: GARMENTS[p].n }))] : [], next: prox, birthday };
  }
  const ageAtDay = days => clamp((days - 1) / 20, 0, 1);

  /* ───────────── Clothes ─────────────
   * Each garment goes on the head, the face, the neck or the body. The ones with "days" are earned. */
  /* Torso garments. They share the cut and change the fabric: how far they reach, the sleeves and the pattern.
   * extent: where it ends at the back (in body lengths, with another measure for the ones that walk on two legs). */
  const TORSOS = {
    sweater: { c: '#2f9a8f', o: '#1c625d', s: '#23807a', cuff: '#37a89c', extent: [-.2, -.56], sleeve: 2 },
    tshirt: { c: '#fbf6ea', o: '#8d8371', s: '#dcd3c0', so: '#b9ae9a', cuff: '#fbf6ea', extent: [-.34, -.6], sleeve: 1 },
    puffer: { c: '#8a69d6', o: '#4a2f8c', s: '#6f4fbd', cuff: '#6f4fbd', extent: [-.3, -.6], sleeve: 0 },
    raincoat: { c: '#ffcf33', o: '#a87b0c', s: '#e8ac1c', cuff: '#ffdf74', extent: [-.86, -.95], sleeve: 2 },
    helmet: { c: '#f3f6fa', o: '#8593a6', s: '#cdd6e2', cuff: '#ff8b3d', extent: [-9, -9], sleeve: 2, suit: 1 }
  };
  const GARMENTS = {
    orange: { n: 'Orange', where: 'head' }, flower: { n: 'Flower', where: 'head' }, crown: { n: 'Crown', where: 'head' }, bowTop: { n: 'Bow', where: 'head' }, strawHat: { n: 'Straw hat', where: 'head' }, flowers: { n: 'Flower crown', where: 'head' }, leaves: { n: 'Autumn leaves', where: 'head' }, wool: { n: 'Wool hat', where: 'head' }, christmas: { n: 'Santa hat', where: 'head' }, party: { n: 'Party hat', where: 'head' }, ballCap: { n: 'Cap', where: 'head' }, beret: { n: 'Beret', where: 'head' }, cowboy: { n: 'Cowboy hat', where: 'head' }, chef: { n: 'Chef hat', where: 'head' }, headphones: { n: 'Headphones', where: 'head' },
    sunglasses: { n: 'Sunglasses', where: 'face' }, glasses: { n: 'Round glasses', where: 'face' }, scarf: { n: 'Scarf', where: 'neck' }, bowTie: { n: 'Bow tie', where: 'neck' }, collar: { n: 'Bell collar', where: 'neck' }, bandana: { n: 'Bandana', where: 'neck', days: 3 }, tshirt: { n: 'Striped T-shirt', where: 'body', days: 5 }, sweater: { n: 'Sweater', where: 'body', days: 8 }, puffer: { n: 'Puffer vest', where: 'body', days: 10 }, medal: { n: 'Medal', where: 'neck', days: 14 }, backpack: { n: 'Backpack', where: 'back', days: 16 }, cape: { n: 'Cape', where: 'back', days: 21 }, raincoat: { n: 'Raincoat', where: 'body', days: 26 }, helmet: { n: 'Astronaut suit', where: 'body', days: 40 }
  };
  const SHORTS = { strawHat: 'Straw', flowers: 'Flowers', leaves: 'Leaves', wool: 'Wool', christmas: 'Santa', party: 'Party', cowboy: 'Cowboy', chef: 'Chef', sunglasses: 'Shades', glasses: 'Glasses', collar: 'Bell', tshirt: 'T-shirt', puffer: 'Vest', raincoat: 'Rain', helmet: 'Astronaut' }; // names for the menus
  /* Put a garment on or take it off: there is one per place, and the astronaut suit goes alone. */
  const putOn = (clothes, k) => { let l = String(clothes || '').split(/\s+/).filter(q => GARMENTS[q]); if (!GARMENTS[k]) return 'none'; l = l.includes(k) ? l.filter(q => q !== k) : k === 'helmet' ? [k] : [...l.filter(q => q !== 'helmet' && GARMENTS[q].where !== GARMENTS[k].where), k]; return l.join(' ') || 'none'; };
  const SEASONS_OF = { spring: { n: 'Spring', head: 'flowers', clothes: '' }, summer: { n: 'Summer', head: 'strawHat', clothes: 'sunglasses' }, autumn: { n: 'Autumn', head: 'leaves', clothes: 'scarf' }, winter: { n: 'Winter', head: 'wool', clothes: 'scarf' }, christmas: { n: 'Christmas', head: 'christmas', clothes: 'scarf' } };
  const SOUTH = /^(America\/(Argentina|Araguaina|Asuncion|Bahia|Belem|Buenos_Aires|Campo_Grande|Cordoba|Cuiaba|Fortaleza|La_Paz|Lima|Maceio|Manaus|Mendoza|Montevideo|Noronha|Porto_Acre|Porto_Velho|Punta_Arenas|Recife|Rio_Branco|Santarem|Santiago|Sao_Paulo|Guayaquil)|Australia|Antarctica|Brazil|Chile|Africa\/(Johannesburg|Maputo|Harare|Lusaka|Luanda|Windhoek|Gaborone|Maseru|Mbabane|Blantyre|Lubumbashi)|Indian\/(Antananarivo|Mauritius|Reunion)|Pacific\/(Auckland|Fiji|Apia|Tongatapu|Noumea|Port_Moresby)|NZ)/;
  const inSouth = () => { let z = PetCursor.zone || ''; if (!z) try { z = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { } if (z === 'south' || z === 'north') return z === 'south'; if (z) return SOUTH.test(z); const y = new Date().getFullYear(); return new Date(y, 0, 1).getTimezoneOffset() < new Date(y, 6, 1).getTimezoneOffset(); };
  function seasonal(date, south) {
    const f = date || new Date(), md = (f.getMonth() + 1) * 100 + f.getDate(); if (md >= 1210 && md <= 1226) return 'christmas'; const s = south ?? inSouth(), n = md >= 1221 || md < 320 ? 0 : md < 621 ? 1 : md < 922 ? 2 : 3; return ['winter', 'spring', 'summer', 'autumn'][(n + (s ? 2 : 0)) % 4];
  }
  /* resolves what the person chose: 'seasonal' becomes whatever fits today */
  function dress({ pet, head, clothes, date, south, birthday } = {}) {
    const t = SEASONS_OF[SEASONS_OF[clothes] ? clothes : seasonal(date, south)], M = PETS[pet] || PETS.capybara, auto = clothes === 'seasonal' || !!SEASONS_OF[clothes];
    return { head: birthday && (!head || head === 'seasonal') ? 'party' : head === 'seasonal' || !head && auto ? t.head : head || M.head, clothes: auto ? t.clothes : clothes && clothes !== 'none' ? clothes : '' };
  }

  /* ───────────── Camouflage ─────────────
   * The chameleon is painted in parts: head, body and tail each take the color of whatever is
   * right under them, so when it crosses an edge the change travels from front to back. When it stays
   * still it really turns transparent: the content shows through it and only the eyes remain. */
  const aHex = p => '#' + p.map(v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join(''), mixHex = (a, b, k) => { const p = hex3(a), q = hex3(b); return aHex(p.map((v, i) => lerp(v, q[i], k))); }, lightness = h => { const [r, g, b] = hex3(h); return (r * .299 + g * .587 + b * .114) / 255; };
  const TONES = {}; function shiftHue(h, g) { // rotates the color around the wheel without changing its lightness
    const c = cos(g * TAU), s = sin(g * TAU), [r, v, b] = hex3(h), k = 1 / 3, q = Math.sqrt(k), m = [c + (1 - c) * k, (1 - c) * k - q * s, (1 - c) * k + q * s]; return aHex([r * m[0] + v * m[1] + b * m[2], r * m[2] + v * m[0] + b * m[1], r * m[1] + v * m[2] + b * m[0]]);
  }
  function skinTone(M, col, tone) { const g = Math.round(frac(tone) * 48) / 48; if (!g) return col; const id = M.name + col.n + g; if (TONES[id]) return TONES[id]; const o = { ...col }; for (const k of ['c', 'o', 't', 'l', 'b', 'bo', 'r']) if (col[k]) o[k] = shiftHue(col[k], g + (k === 'r' || k === 'b' ? .12 : 0)); return TONES[id] = o; }
  // skin: { c, d } = color underneath and color of the letters on it; k = how much it copies them
  function skinOf(col, skin, k) {
    if (!skin || k < .01) return col; const c = skin.c, d = skin.d || (lightness(c) > .5 ? mixHex(c, '#3a2a22', .45) : mixHex(c, '#ffffff', .5)), osc = lightness(c) > .16 ? mixHex(c, '#1a0f14', .26) : mixHex(c, '#ffffff', .16), m = (a, b) => mixHex(a, b, k);
    return { ...col, c: m(col.c, c), o: m(col.o, osc), t: m(col.t, mixHex(c, osc, .4)), l: m(col.l, mixHex(c, '#ffffff', .32)), r: m(col.r, mixHex(c, d, .55)), b: m(col.b, mixHex(c, d, .7)), bo: m(col.bo, osc), h: col.h };
  }
  function paintAll(ctx, op) {
    { const inv = clamp(op.pose.invis, 0, 1); if (inv > .01 && !op.only && !op.inside) { // disappears: it is painted separately, laid down almost transparent, and the eyes remain
      const m = ctx.getTransform(), e = m.a, w = Math.ceil(op.S * e * 5.4), h = Math.ceil(op.S * e * 5), ox = Math.round(w / 2), oy = Math.round(h * .74), L = leaf2(7, w, h); L.setTransform(1, 0, 0, 1, 0, 0); L.clearRect(0, 0, w, h); L.setTransform(e, 0, 0, m.d, ox, oy); L.globalAlpha = 1;
      const R = paintAll(L, { ...op, inside: 1 }); ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1 - .87 * inv; ctx.drawImage(L.canvas, 0, 0, w, h, m.e - ox, m.f - oy, w, h); ctx.restore(); ctx.save(); paintAll(ctx, { ...op, only: inv, inside: 1 }); ctx.restore(); return R; } }
    const M = babyOf(op.pet, op.age), keysOf = Object.keys(M.colors), col0 = M.colors[op.color] || M.colors[keysOf[0]]; let col = op.pose.tone ? skinTone(M, col0, op.pose.tone) : col0;
    const S = op.S, P = op.pose; P.lid = /^(wool|chef|christmas|ballCap|beret|cowboy|strawHat|eggshell)$/.test(op.head || '') ? clamp(P.hat, 0, 1) * (1 - clamp(P.letGo, 0, 1)) : 0; if (/helmet/.test(op.clothes || '')) P.lid = 1; P.helmet = /helmet/.test(op.clothes || '') ? 1 : 0; P.hatCrowns = op.head === 'headphones' ? clamp(P.hat, 0, 1) : 0; P.chin = M.chin && /scarf|bowTie|collar|bandana|medal|tshirt|sweater|puffer|raincoat|cape/.test(op.clothes || '') ? M.chin * (1 - clamp(P.orb, 0, 1)) * (1 - clamp(P.water || 0, 0, 1)) : 0; const R = build(M, col, P, op.yaw, op.sideOf || 1), D = R.D, Q = makeBrush(ctx, S), { X, Y } = Q;
    const wearing = new Set(String(op.clothes || '').split(/[\s,]+/).filter(q => GARMENTS[q])); if (wearing.has('helmet')) for (const q of [...wearing]) if (q !== 'helmet') wearing.delete(q); const hat = wearing.has('helmet') ? 'none' : op.head || M.head, ink = max(1.1, S * .034), halo = ink + max(1.6, S * .05), water = clamp(P.water, 0, 1);
    const alfa = k => { ctx.globalAlpha = op.only ? k * op.only : k; }; let level = 0;
    ctx.lineJoin = ctx.lineCap = 'round';
    // orange or flower: on the head, or on the floor when it falls
    if (op.skin && M.petting) { // each part in the color of what is under it
      const k = op.skin.k * (1 - clamp(abs(P.tone % 1) * 4, 0, 1)), q = ['cab', 'cue', 'col'].map(n => skinOf(col, op.skin[n], k)), put = (p, a) => { if (!p) return; p.c8 = a; p.c = a.c; p.o = a.o; if (p.t) p.t = a.t; }; put(R.head, q[0]); put(R.body, q[1]); put(R.tail, q[2]); R.paws.forEach((p, i) => put(p, q[i < 2 ? 0 : 1])); R.extras.forEach((p, i) => put(p, q[i < 3 ? 2 : 1]));
    }
    if (op.only) { alfa(1); const c = R.head; if (R.headFront > .5) { if (c.c8) col = c.c8; ctx.globalAlpha = 1; face(c); for (const [q, n] of [['sunglasses', 0], ['glasses', 1]]) if (wearing.has(q)) { const g = buildSpecs(n); for (const l of g.sideList) if (l.v > .1) paintGlass(g, l); } } ctx.globalAlpha = 1; return R; }
    let G = null;
    if (hat !== 'none' && hat !== 'headphones' && P.hat > .03) {
      const ma = R.head.ma, rk = ma ? R.head.k[3][1] : D.rb, tam = clamp(rk / .315, .7, 1.06), r = (hat === 'orange' ? .155 * max(.8, tam) : (hat === 'flower' ? .12 : .05) * tam) * clamp(P.hat, 0, 1.2), s = clamp(P.letGo, 0, 1), N = ma ? normalize(addScaled(R.H.u, normalize(addScaled(ma, R.hc, -1)), 1)) : M.eyes ? normalize(comb(R.H.u, 1, R.H.f, -(M.cap ? .5 : .34))) : R.H.u;
      let c = addScaled(addScaled(addScaled(ma || R.hc, N, rk + r * .72 + (M.hatZ || 0) + (hat === 'ballCap' ? .03 : 0)), R.H.f, (M.eyes ? 0 : -.03 * tam) + P.gf), R.H.s, P.gx * 2 + (op.sway || 0)); c[2] += P.gz;
      if (s > 0) { const ground = en([0, 0, 0], R.root, .5, 0, 0); c = mix3(c, [ground[0], ground[1] + .42, r], s); c[2] += sin(s * PI) * .5; }
      G = { id: hat, c: ORANGE, o: '#d96a0c', k: [[c, r, c, r]], p: c, r, s, N, e: clamp(P.hat, 0, 1.2) * tam, g: (1 - s) * Math.atan2(N[0], N[2] * CP - N[1] * SP) + (op.sway || 0) * 2 };
    }
    const every = [R.body, R.head, ...R.paws, ...R.apend, ...R.extras]; if (R.tail) every.push(R.tail); if (G && hat === 'orange') every.push(G); if (wearing.size || hat === 'headphones') R.headFront = R.headFront > .5 ? 1 : 0; const LE = [['sunglasses', 0], ['glasses', 1]].filter(q => wearing.has(q[0])).map(q => buildSpecs(q[1])); for (const g of LE) for (const l of g.sideList) every.push({ id: 'lens', k: [], bow: [l.edge(.02)] }); const vest = wardrobe(wearing); every.push(...vest.entire); if (vest.V) { every.splice(0, every.length, ...every.filter(p => p !== R.head && p.id !== 'lens' && !R.apend.includes(p)), { id: 'dome', k: [[vest.V.c, vest.V.r, vest.V.c, vest.V.r]] }); }
    R.strengthFx = op.strengthFx; if (op.fx) { effect(ctx, op.fx, op.t || 0, op.u || 0, R, Q, S, M, 1); ctx.globalAlpha = 1; ctx.lineJoin = ctx.lineCap = 'round'; }
    // shadow on the ground
    if (water < .98 && op.shadow !== false) {
      const al = abs(R.B.f[0]), h = clamp((P.z - D.z) * 1.1, 0, .5), sx = X(R.O) + S * .1, sy = R.O[1] * SP * S + S * .03, rx = S * lerp(.44, .78, al) * (1 - P.orb * .25) * (1 - h * .4), ry = S * lerp(.36, .25, al) * (1 - h * .4);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, 'rgba(38,22,8,.34)'); g.addColorStop(.55, 'rgba(38,22,8,.2)'); g.addColorStop(1, 'rgba(38,22,8,0)');
      ctx.save(); alfa((1 - water) * (1 - h) * (1 - clamp(P.air, 0, 1))); ctx.translate(sx, sy); ctx.scale(rx, ry); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 1, 0, TAU); ctx.fill(); ctx.restore();
    }
    if (water > .02) waves(ctx, S, op.t || 0, R, 0, water);
    ctx.save();
    if (water > .02) { // only what is above the waterline shows; as it gets in, the line rises gradually
      const q = abs(R.root.f[0]), e = (1 - water) * 1.4, w = S * (lerp(.42, .95, q) + e), h = S * (lerp(.22, .13, q) + e);
      ctx.beginPath(); ctx.rect(-S * 4, -S * 5, S * 8, S * 5); ctx.ellipse(X(R.O), 0, w, h, 0, 0, TAU); ctx.clip();
    }
    if (op.halo !== false) { ctx.fillStyle = op.colorHalo || HALO; for (const p of every) outline(p, halo, op.colorHalo || HALO); if (G && hat !== 'orange') accessory(G, halo, op.colorHalo || HALO); }
    ctx.fillStyle = INK; for (const p of every) outline(p, ink, INK); if (G && hat !== 'orange') accessory(G, ink, INK);
    /* Layers. Each part is painted whole behind the body and again in front of it, with the opacity
     * it gets from how much it faces the camera: as it turns, one fades into the other. */
    const wholeHead = () => { for (const g of LE) paintSpecs(g, 0); for (const p of R.apend) piece(p); piece(R.head); for (const g of LE) paintSpecs(g, 1); for (const p of R.apend) cape(p.front, () => piece(p, p.blend)); if (M.face === 'beak') for (const g of LE) paintSpecs(g, 2); };
    const cape = (k, f) => { // fades a whole group: it is painted separately and laid down with its opacity
      if (k < .012) return; if (k > .988) return f();
      const m = ctx.getTransform(), e = m.a, w = Math.ceil(S * e * 4.4), h = Math.ceil(S * e * 4.4), ox = w / 2, oy = Math.round(h * .74), L = leaf2(level++, w, h), before = ctx;
      L.setTransform(1, 0, 0, 1, 0, 0); L.clearRect(0, 0, w, h); L.setTransform(e, 0, 0, m.d, ox, oy); L.lineJoin = L.lineCap = 'round'; L.globalAlpha = 1;
      ctx = L; Q.usar(L); f(); ctx = before; Q.usar(before); level--;
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = k; ctx.drawImage(L.canvas, 0, 0, w, h, m.e - ox, m.f - oy, w, h); ctx.restore();
    }, order = [...R.paws].sort((a, b) => a.z - b.z);
    const V = vest.V, KH = V ? vest.KH : R.head.k, KC = R.body.k, T = vest.T, straps = vest.over.find(p => p.id === 'straps'), before = T && (T.suit || M.shell || M.spines || M.plates), capeR = vest.over.find(p => p.id === 'cape'), knit = vest.over.find(p => p.id === 'torso');
    const headAll = !V ? wholeHead : () => { glassBehind(V); ctx.save(); ctx.beginPath(); ctx.arc(X(V.c), Y(V.c), (V.r - .012) * S, 0, TAU); ctx.clip(); ctx.fillStyle = INK; for (const p of [R.head, ...R.apend]) outline(p, ink, INK); wholeHead(); ctx.restore(); glassFront(V); };
    for (const p of vest.behind) piece(p);
    for (const p of vest.c0) piece(p);
    if (R.headFront < .99) headAll();
    if (R.tail) piece(R.tail);
    for (const p of R.extras) if (p.front < .99) piece(p);
    for (const p of order) piece(p);
    piece(R.body); if (before) piece(knit); // with a shell or a suit, the fabric goes under everything else
    for (const p of R.extras) cape(p.front, () => piece(p));
    if (R.tail) cape(R.tail.front, () => piece(R.tail, 1));
    // the paws on the camera side; the sweater goes over the thighs and under the sleeves
    const near = p => { if (p.foot) { const k = p.k[p.k.length - 1]; if (peeksOut(KC, mix3(k[0], k[2], .5), max(k[1], k[3])) > -.02) piece({ ...p, k: p.k.slice(1) }, 1); } else cape(p.front, () => piece((M.shell || M.spines || M.plates) && !p.wing && !p.letGo ? { ...p, k: p.k.slice(2), whole: 1 } : p, 1)); };
    const media = knit || straps; for (const p of order) if (!media || p.afterThat || p.foot) near(p);
    if (media) { if (knit && !before) piece(knit); if (knit && knit.v === 'raincoat' && R.tail) cape(step01(.6, .95, R.tail.front), () => { ctx.fillStyle = INK; Q.traceTo(R.tail, ink); ctx.fill(); piece(R.tail); }); if (straps) paintStraps(straps); for (const p of order) if (!p.afterThat && !p.foot) near(p); }
    const putCape = z => { if (!capeR || capeR.flat !== z) return; piece(capeR); if (R.tail) cape(step01(.6, .95, R.tail.front) * (1 - step01(.34, .46, (op.cloth || { v: -P.ear * 1.7 - .12 }).v)), () => { ctx.fillStyle = INK; Q.traceTo(R.tail, ink); ctx.fill(); piece(R.tail); }); };
    putCape(1); for (const p of vest.c1) piece(p);
    const neckOf = R.head; if (T && !V && !M.neck) R.head = { ...neckOf, k: R.octopus ? neckOf.k : [...neckOf.k.slice(0, 3), ...neckOf.k.slice(4)] }; // with clothes on, the neck stays inside
    if (vest.edge) { ctx.save(); ctx.beginPath(); straight(vest.edge); ctx.clip(); } cape(R.headFront, headAll); if (vest.edge) ctx.restore(); R.head = neckOf;
    putCape(2); for (const p of vest.c2) piece(p);
    // arms: only the stretch that really passes in front of the head, the chest or the clothes is repainted
    for (const p of order) {
      if (p.foot || p.over < .01 && (!vest.fabrics.length || R.octopus)) continue; const n = p.k.length, bh = .02 + .26 * p.over, bc = .05 + .1 * p.over, v = j => { const [q, g] = p.k[j]; return [peeksOut(KH, q, g) + bh, vest.fabrics.length ? peeksOut(vest.fabrics, q, g) + .02 + .2 * p.over : 9, peeksOut(KC, q, g) + bc]; }; let ini = n, touches = 0, s0 = 0, s1 = 1;
      for (let j = n - 1; j >= 0; j--) { const [a, b, c] = v(j), s = min(a, b, c); if (s < 0) { s0 = s; break; } ini = j; s1 = min(s, .3); if (a < 8 || b < 8) touches = 1; }
      if (capeR) { if (ini < 2) { ini = 2; s0 = 0; } } if (!touches || ini >= n) continue;
      let k = p.k.slice(ini), a = p.a; if (ini) { if (s0 < 0) { const c = p.k[ini - 1], f = s0 / (s0 - s1), q = mix3(c[0], c[2], f); k = [[q, lerp(c[1], c[3], f), c[2], c[3]], ...k]; ini--; } a = k[0][0]; }
      piece({ ...p, k, a, k0: ini, mi: max(0, (p.mi || 0) - ini) }, ini ? 2 : 1);
    }
    if (R.octopus) for (const p of [...vest.c1, ...vest.c2]) if (p.id === 'bowTie' || p.id === 'jingleBell' || p.id === 'clasp' || p.hangs || p.id === 'tip') piece(p); else if (p.axis && p.id !== 'stripe' && p.id !== 'girth') { const k = p.k.filter(q => dot(q[4], SEE) > .12); if (k.length) piece({ ...p, k, marks: p.marks.filter(q => dot(q[1], SEE) > .12) }); }
    alfa(1); if (G) { if (hat === 'orange') piece(G); else { accessory(G, 0); overHat(G); } }
    if (op.ob && R.paws.length) { object(ctx, op.ob, R, Q, S, M); alfa(1); if (WITH_HANDS[op.ob.id]) for (const p of R.paws.slice(0, 2)) cape(step01(.15, .5, p.raises) * step01(0, .5, op.ob.k), () => { ctx.fillStyle = INK; if (p.a) { const q = { ...p, k: p.k.slice(3) }; Q.traceTo(q, ink); ctx.fill(); } piece({ ...p, k: p.k.slice(2) }, 0); }); }
    ctx.restore(); ctx.globalAlpha = 1;
    if (water > .02) waves(ctx, S, op.t || 0, R, 1, water);

    // blend = 1: the part starts transparent at the joint and turns solid toward the tip
    function piece(p, blend) {
      if (p.id === 'young') return paintYoung(p); if (p.id === 'lining') return paintLining(p); if (p.id === 'cape') return paintCape(p); if (p.id === 'torso') return paintTorso(p); if (p.id === 'clasp') return paintClasp(p); if (p.id === 'backpack') return paintBackpack(p); if (p.id === 'bowTie') return paintBowTie(p); if (p.id === 'jingleBell') return paintJingleBell(p); if (p.id === 'hatCrown') return paintCrown(p); if (p.strip) return paintStrip(p); if (p.axis) return paintRing(p); if (p.hangs) return pendant(p);
      if (vest.T && p.id === 'paw' && !p.isSleeve && !p.foot && !p.noSleeve) { const T = vest.T; if (T.sleeve === 2 && !p.wing && (!p.afterThat || T.suit)) p = { ...p, c: T.c, o: T.o, t: T.suit ? '#ff8b3d' : p.t || p.c, whole: 0, sleeve: T.suit ? '#dfe6ee' : T.cuff, boot: T.suit, noSleeve: 1 }; else if (T.sleeve && !p.afterThat) { piece({ ...p, noSleeve: 1 }, blend); return sleeve(p, T, blend); } }
      if (p.c8) col = p.c8; if (p.whole) { blend = 0; p = { ...p, a: null }; }
      let de = null, lamp = p.c, hatb = p.o, line = p.id === 'head' ? col.fo || col.o : ['paw', 'body', 'tail', 'mane', 'bangs', 'shell', 'spines', 'tuft', 'beak', 'mouth', 'board', 'wheel'].includes(p.id) || p.lin || M.ears === 'fluffy' && p.id === 'ear' || M.neck && p.id === 'wool' ? p.o : INK;
      if (p.a && p.b) {
        const x0 = X(p.a), y0 = Y(p.a); let dx = X(p.b) - x0, dy = Y(p.b) - y0; const l = Math.hypot(dx, dy), q = max(0, S * .2 - l); dy += q; // never degenerates, even when the paw points at the camera
        de = (poses) => { const g = ctx.createLinearGradient(x0, y0, x0 + dx, y0 + dy); for (const [k, c, o] of poses) g.addColorStop(k, withAlpha(c, o)); return g; };
        const t = p.t || p.c, snip = p.id === 'tail' ? 1 - step01(S * .3, S * .6, l) : 0, f = blend && blend !== 2 ? snip : 1, h = p.raises || 0, k0 = lerp(.12, .02, h), k1 = lerp(.36, .2, h), k2 = lerp(.6, .66, h); // a raised arm is drawn almost whole
        lamp = de([[0, p.c, f], [k0, p.c, f], [k1, p.c, 1], [k2, p.c, 1], [k2 + .2, p.id === 'paw' ? p.c : t, 1]]); hatb = de([[0, p.o, f], [k1, p.o, f], [k1 + .2, p.o, 1], [1, p.o, 1]]); if (blend === 2) line = de([[0, p.o, 0], [.12, p.o, 0], [.34, p.o, 1], [1, p.o, 1]]); else if (blend) line = de(p.afterThat ? [[0, p.o, 0], [.26, p.o, .12], [.5, p.o, 1]] : [[0, p.o, snip], [lerp(.34, .16, h), p.o, snip], [lerp(.66, .42, h), p.o, 1]]);
      }
      alfa(1); Q.traceTo(p, max(.6, S * .016)); ctx.fillStyle = line; ctx.fill();
      ctx.save(); Q.traceTo(p, 0); ctx.fillStyle = hatb; ctx.fill(); ctx.clip();
      ctx.save(); ctx.translate(-S * .035, -S * .055); Q.traceTo(p, 0); ctx.fillStyle = lamp; ctx.fill(); ctx.restore(); // plane of light
      if (p.id === 'paw' && p.t && p.cutLine) { // colored sock: the edge wraps around the paw, as on a cylinder
        const x = X(p.cutLine), y = Y(p.cutLine), dx = X(p.haste) - x, dy = Y(p.haste) - y, l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, w = S * .5, h = S * .034, edge = e => { ctx.beginPath(); ctx.moveTo(x - uy * w - ux * h + e, y + ux * w - uy * h + e); ctx.quadraticCurveTo(x + ux * h * 2 + e, y + uy * h * 2 + e, x + uy * w - ux * h + e, y - ux * w - uy * h + e); ctx.lineTo(x + uy * w + ux * w * 2, y - ux * w + uy * w * 2); ctx.lineTo(x - uy * w + ux * w * 2, y + ux * w + uy * w * 2); ctx.closePath(); };
        const far = step01(S * .02, S * .08, l); if (far > .01) { alfa(far); ctx.save(); edge(0); ctx.clip(); const goesDown = { ...p, k: p.k.slice(p.mi) }; Q.traceTo(goesDown, 0); ctx.fillStyle = lerpColor(p.t, '#140806', p.t > '#8' ? .2 : .34); ctx.fill(); ctx.clip(); ctx.translate(-S * .035, -S * .05); Q.traceTo(goesDown, 0); ctx.fillStyle = p.t; ctx.fill(); ctx.restore(); if (p.sleeve) { const f = e => { ctx.beginPath(); ctx.moveTo(x - uy * w - ux * (h + e), y + ux * w - uy * (h + e)); ctx.quadraticCurveTo(x + ux * (h * 2 - e), y + uy * (h * 2 - e), x + uy * w - ux * (h + e), y - ux * w - uy * (h + e)); }; ctx.lineCap = 'butt'; for (const [q, c] of [[.115, p.o], [.085, p.sleeve]]) { f(S * .03); ctx.strokeStyle = c; ctx.lineWidth = S * q; ctx.stroke(); } ctx.lineCap = 'round'; } alfa(1); } }
      if (p.stripes) for (const [i, j, c] of p.stripes) { ctx.beginPath(); for (const k of p.k.slice(i, j)) Q.capsule(k, S * .004); ctx.fillStyle = c; ctx.fill(); }
      if (p.rings) { ctx.save(); ctx.lineCap = 'butt'; for (const [i, c] of p.rings) { const k = p.k[Math.floor(i)], f = i % 1, q = mix3(k[0], k[2], f), dx = X(k[2]) - X(k[0]), dy = Y(k[2]) - Y(k[0]), l = Math.hypot(dx, dy) || 1, w = S * .22; ctx.strokeStyle = c; ctx.lineWidth = S * (p.an || .058); ctx.beginPath(); ctx.moveTo(X(q) - dy / l * w, Y(q) + dx / l * w); ctx.quadraticCurveTo(X(q) + dx / l * S * .05, Y(q) + dy / l * S * .05, X(q) + dy / l * w, Y(q) - dx / l * w); ctx.stroke(); } ctx.restore(); }
      if (p.int) { const k = step01(-.25, .2, dot(p.F, SEE)); if (k > .01) { alfa(k); ctx.beginPath(); for (const q of p.int) Q.capsule(q, 0); ctx.fillStyle = p.i; ctx.fill(); alfa(1); } }
      if (p.veins) { ctx.strokeStyle = p.o; ctx.lineWidth = max(.7, S * .016); for (const [a, b] of p.veins) { ctx.beginPath(); ctx.moveTo(X(a), Y(a)); ctx.lineTo(X(b), Y(b)); ctx.stroke(); } }
      if (p.id === 'body') body(p); else if (p.id === 'head') face(p); else if (p.id === 'orange') orange(p);
      else if (p.id === 'ear' && p.i && p.pu) { const k = step01(-.3, .15, dot(p.F, SEE)); if (k > .01) { alfa(k); ctx.fillStyle = p.i; ctx.beginPath(); ctx.arc(X(p.pu), Y(p.pu) + S * .015, S * (p.ir || .036), 0, TAU); ctx.fill(); } }
      detail8(p); if (p.id === 'shell') shell(p); else if (p.topline) spines(p); else if (p.nar) { ctx.fillStyle = p.o; const [q, s, a] = p.nar; for (const i of [-1, 1]) { const k = step01(-.2, .2, dot(R.H.f, SEE) + i * dot(s, SEE) * .6); if (k < .02) continue; alfa(k); const w = addScaled(q, s, i * a); ctx.beginPath(); ctx.ellipse(X(w), Y(w), S * .012, S * .009, 0, 0, TAU); ctx.fill(); } }
      else if (p.id === 'paw' && p.F && !M.hoof && S > 24 && !p.boot) toes(p); else if (p.id === 'paw' && M.hoof && !p.boot) hoof(p);
      if (p.id === 'body' || p.id === 'head' || p.id === 'shell' || p.id === 'armor') volume(p);
      ctx.restore();
      if (p.id === 'orange') leaf(p); if (p.id === 'head' && M.whiskers) whiskers(p);
    }
    /* Light: a soft shine on top and a shadow rising from the floor. It is what makes it look round. */
    function volume(p) {
      const c = p.id === 'head' ? p.hc : p.C || p.med, q = (p.id === 'head' ? p.k[0][1] : p.r || p.rm) * S, w = p.id === 'head' ? 1 : 1.35, x = X(c), y = Y(c); alfa(1);
      let g = ctx.createRadialGradient(x - q * .3 * w, y - q * .52, 0, x - q * .3 * w, y - q * .52, q * 1.05); g.addColorStop(0, 'rgba(255,255,255,.3)'); g.addColorStop(.45, 'rgba(255,255,255,.1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fillRect(x - q * 2.6, y - q * 2.2, q * 5.2, q * 4.4);
      g = ctx.createLinearGradient(0, y + q * .1, 0, y + q * 1.02); g.addColorStop(0, 'rgba(58,20,14,0)'); g.addColorStop(1, 'rgba(58,20,14,.2)'); ctx.fillStyle = g; ctx.fillRect(x - q * 2.6, y, q * 5.2, q * 1.6);
    }
    /* Who covers whom. Returns how far point q (of thickness g) sticks out in front of the pieces K that cross it on
     * screen: negative if it is covered and 9 if they do not touch. This tells each stretch of fabric or arm whether it goes in front or behind. */
    function peeksOut(K, q, g) {
      peeksOut.covers = false; // whether the point is completely covered
      const x = q[0], y = q[1] * SP - q[2] * CP, d = q[1] * CP + q[2] * SP + g; let worst = 9;
      for (let n = 0; n < K.length; n++) {
        const k = K[n], c = k.pr || (k.pr = [k[0][0], k[0][1] * SP - k[0][2] * CP, k[0][1] * CP + k[0][2] * SP, k[2][0] - k[0][0], (k[2][1] - k[0][1]) * SP - (k[2][2] - k[0][2]) * CP, (k[2][1] - k[0][1]) * CP + (k[2][2] - k[0][2]) * SP]), ex = x - c[0], ey = y - c[1], dx = c[3], dy = c[4], l = dx * dx + dy * dy, r0 = k[1], r1 = k[3], rm = (r0 > r1 ? r0 : r1) + g; let m = 0; if (l > 1e-6) { m = (ex * dx + ey * dy) / l; m = m < 0 ? 0 : m > 1 ? 1 : m; }
        let ax = ex - dx * m, ay = ey - dy * m, h = ax * ax + ay * ay; if (h >= rm * rm) continue; let lid = -9, w = r0 + (r1 - r0) * m; if (h < (w + g) * (w + g)) lid = c[2] + c[5] * m + (w * w > h ? Math.sqrt(w * w - h) : 0);
        if (m > 0) { h = ex * ex + ey * ey; if (h < (r0 + g) * (r0 + g)) { const s = c[2] + (r0 * r0 > h ? Math.sqrt(r0 * r0 - h) : 0); if (s > lid) lid = s; } } if (m < 1 && l > 0) { ax = ex - dx; ay = ey - dy; h = ax * ax + ay * ay; if (h < (r1 + g) * (r1 + g)) { const s = c[2] + c[5] + (r1 * r1 > h ? Math.sqrt(r1 * r1 - h) : 0); if (s > lid) lid = s; } }
        if (lid > -9 && d - lid < worst) { worst = d - lid; const e = w - g * 1.7; ax = ex - dx * m; ay = ey - dy * m; peeksOut.covers = worst < 0 && e > 0 && ax * ax + ay * ay < e * e; }
      }
      return worst;
    }
    /* Neck and body clothes: 3D fabrics that follow the skeleton. Returns the ones over the body, the ones on the neck and the ones that show from behind. */
    function wardrobe(wearing) {
      const { body: cu, hc, B } = R, { chestPt, cad, med, rc, rh, rm } = cu, over = [], neck = [], behind = [], fabrics = [], KC = cu.k; let KH = [...R.head.k.slice(0, 3), ...R.apend.filter(p => p.id === 'beak' || p.id === 'mouth').flatMap(p => p.k)]; const none = { over, behind, fabrics, c0: [], c1: [], c2: [], entire: [] }; if (!wearing.size && hat !== 'headphones') return none;
      const wool = M.fur === 'wool', hard = M.shell || M.spines || M.plates, curlUp = 1 - step01(.15, .5, P.orb) * 1; if (curlUp < .05 || P.seashell > .5) return none;
      const axis = normalize(addScaled(hc, chestPt, -1)), far = Math.hypot(hc[0] - chestPt[0], hc[1] - chestPt[1], hc[2] - chestPt[2]), CN = R.octopus ? addScaled(addScaled(R.O, B.u, -.005), R.H.f, .03) : addScaled(chestPt, axis, far * (M.neck ? .5 : R.bi ? .3 : .37)), r0 = R.octopus ? .315 : M.neck ? .185 : R.bi ? lerp(rc, D.rb, .3) * .99 : lerp(rc, D.rb, .46) * .9, u1 = normalize(comb(B.s, 1, axis, -dot(B.s, axis))), u2 = [axis[1] * u1[2] - axis[2] * u1[1], axis[2] * u1[0] - axis[0] * u1[2], axis[0] * u1[1] - axis[1] * u1[0]], F0 = R.bi ? comb(B.f, cos(D.foot), B.u, -sin(D.foot)) : B.f, fr = normalize(comb(F0, 1, axis, -dot(F0, axis))), dir = a => comb(u1, cos(a), u2, sin(a)), t = op.t || 0;
      // wind: how much the run lifts it, how far it swings sideways on turns and where the wave is
      const te = op.cloth || { v: clamp(-P.ear * 1.7 - .12, 0, 1), l: 0, f: t * (1.6 + 5 * clamp(-P.ear * 1.7 - .12, 0, 1)) }, sideOf = dot(B.s, SEE) >= 0 ? 1 : -1;
      const which = ['helmet', 'raincoat', 'puffer', 'sweater', 'tshirt'].find(q => wearing.has(q)), T = which && TORSOS[which], V = which === 'helmet' ? dome() : null, lar = which === 'helmet' || which === 'raincoat'; if (V) KH = [[V.c, V.r, V.c, V.r]];
      // layer each thing goes in: 0 behind the body, 1 between body and head, 2 in front of the head
      const hun = T && !M.chin || R.octopus ? 0 : .6 * step01(-.64, -.5, dot(R.H.f, SEE)), flat = (q, g, tol = .1, lim = .07) => { if (peeksOut(KC, q, g) < -tol) return peeksOut.covers ? 3 : 0; const h = peeksOut(KH, q, g); if (peeksOut.covers && R.headFront) return 3; return h < lim + hun ? R.headFront ? 1 : h < 0 || V ? V ? 0 : 3 : 2 : h < 9 ? 2 : 1; };
      const ring = (g, id, c, o, rises = 0, width = 1, n = 16, esp) => { // each stretch of the ring goes in its own plane; the cut falls right where it crosses the head or the body
        const C = esp ? esp.C : addScaled(CN, axis, rises), rr = esp ? esp.rr : r0 * width, en1 = a => addScaled(C, dir(a), rr), pl = a => flat(en1(a), g, .1, esp ? .045 : g * .8), parts = [0, 1, 2].map(() => []), P0 = []; for (let i = 0; i <= n; i++) P0.push(i < n ? pl(i / n * TAU) : P0[0]);
        for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU, put = (u, v, z) => { if (z < 3) { const da = dir(u); parts[z].push([addScaled(C, da, rr), g, en1(v), g, da, 0, u]); } }; if (P0[i] === P0[i + 1]) put(a, b, P0[i]); else { let u = a, v = b; for (let z = 0; z < 5; z++) { const m = (u + v) / 2; if (pl(m) === P0[i]) u = m; else v = m; } put(a, u + .05, P0[i]); put(v - .05, b, P0[i + 1]); } }
        const marks = [0, 1, 2].map(() => []); for (let i = 0; i < n; i++) for (const e of [0, .5]) { const a = (i + e) / n * TAU, z = !e || P0[i] === P0[i + 1] ? P0[i] : pl(a); if (z < 3) marks[z].push([en1(a), dir(a), i, e]); }
        return parts.map((k, z) => k.length && { id, c, o, k, axis, g, flat: z, marks: marks[z], C, rr, dir, n }).filter(Boolean); };
      const tones = hat === 'leaves' ? ['#e2a233', '#a96f14', '#8a4326'] : hat === 'wool' ? ['#3f86cc', '#245b96', '#fff3dc'] : R.octopus ? ['#3f86cc', '#245b96', '#fff3dc'] : ['#e0434e', '#a42733', '#fff3dc'];
      // hanging strip of fabric: a = where it starts, d0 = where it faces, l = length, w = width
      const strip = (a, d0, l, w, extra) => { const n = 5, base = normalize(comb(d0, 1, axis, -dot(d0, axis))), an = normalize([base[1], -base[0], 0]), pts = []; let q = a, v = te.v; for (let i = 0; i <= n; i++) { const e = i / n, on = (.1 + .5 * v) * sin(te.f * 1.3 - e * 3.4 + (extra.phase || 0)) * e; pts.push([q, w * (1 + .12 * e)]); const g = normalize([B.f[0] * -(v * 1.5 * e) + base[0] * (.34 * (1 - e) + .06) + B.s[0] * (te.l * .7 * e + on * .4), B.f[1] * -(v * 1.5 * e) + base[1] * (.34 * (1 - e) + .06) + B.s[1] * (te.l * .7 * e + on * .4), -1 + v * .75 * e + on * v]); q = addScaled(q, g, l / n); if (q[2] < .05) q = [q[0], q[1], .05]; } const L = pts.map(([p, w]) => addScaled(p, an, -w)), Z = pts.map(([p, w]) => addScaled(p, an, w)), two = p => [X(p), Y(p)]; return { ...extra, k: [], strip: pts, an, L, Z, bow: [[...L.map(two), ...Z.map(two).reverse()]] }; };

      const loose = (p, q, g) => { const h = q.map(a => peeksOut(KH, a, g)), b = Math.min(...q.map(a => peeksOut(KC, a, g))); p.flat = peeksOut(KC, q[q.length >> 1], g) < -.12 ? 0 : Math.min(...h) < .08 || Math.min(...h) > 8 ? 1 : 2; void b; return p; };
      const gr = (M.neck ? .335 / rm : wool ? .39 / rm : M.shell ? 1.02 : 1.055) * (which === 'puffer' ? 1.07 : lar ? 1.03 : 1);
      if (T) { const e = gr, ini = lar ? cad : mix3(cad, med, .5), k = [[ini, (lar ? rh : lerp(rh, rm, .5)) * e, med, rm * e], [med, rm * e, addScaled(chestPt, B.f, .01), rc * e * (wool ? .95 : 1)]]; over.push({ id: 'torso', v: which, c: T.c, o: T.o, k, e });
        const al = M.neck && which !== 'helmet', d = al ? -.1 : 0, a = al ? 1.16 : 1; neck.push(...(which === 'sweater' ? ring(.053, 'turtleneck', T.cuff, T.o, -.02 + d, .99 * a) : which === 'tshirt' ? ring(.03, 'trimming', '#2f62ad', '#1b3c70', -.05 + d, .98 * a) : which === 'puffer' ? ring(.064, 'padded', T.c, T.o, -.02 + d, .98 * a) : which === 'raincoat' ? ring(.084, 'hood', T.c, T.o, -.05 + d, 1.02 * a) : ring(.062, 'metal', '#dfe6ee', '#66758a', 0, 1, 22, { C: addScaled(V.c, axis, -V.r * .82), rr: V.r * .575 + .02 }))); }
      if (wearing.has('backpack') || V) { // goes along the back, or upright on it if the pet walks on two legs
        const Fr = R.bi ? comb(B.f, cos(D.foot), B.u, -sin(D.foot)) : null, n = R.bi ? normalize(addScaled(comb(Fr, -1, Fr, 0), B.f, dot(Fr, B.f))) : B.u, arr = R.bi ? B.f : normalize(comb(B.f, 1, B.u, .18)), height = (M.shell ? rm * 1.2 : M.spines ? rm * 1.12 : rm * (T ? gr : wool ? .36 / rm : 1)) + .055, q = addScaled(addScaled(med, n, height), arr, R.bi ? .05 : -D.L * .16), l = B.s, n2 = R.bi ? n : normalize(comb(B.u, .78, B.f, -.62)); if (R.octopus && !V) { const H = R.H, z = comb(H.f, -1, H.f, 0), a = R.head.ma, rr = R.head.k[3][1], w = addScaled(a, z, rr + .02); neck.push(...ring(.028, 'girth', '#4f86e0', '#27478a', 0, 1, 18, { C: addScaled(a, H.u, .1), rr: Math.sqrt(rr * rr - .01) + .012 })); neck.push(loose({ id: 'backpack', c: '#4f86e0', o: '#27478a', q: w, n: z, l: H.s, arr: H.u, k: [[addScaled(addScaled(w, H.s, -.1), H.u, .03), .13, addScaled(addScaled(w, H.s, .1), H.u, .03), .13], [addScaled(addScaled(w, H.s, -.1), H.u, -.06), .13, addScaled(addScaled(w, H.s, .1), H.u, -.06), .13]] }, [addScaled(w, z, .03)], .11)); } else { if (!hard) over.push({ id: 'straps', c: V ? '#c9d3df' : '#3f6fc0', o: V ? '#8593a6' : '#27478a', k: [], e: T ? gr * 1.01 : wool ? .37 / rm : 1.02 });
        neck.push(loose({ id: 'backpack', suit: V ? 1 : 0, c: '#4f86e0', o: '#27478a', q, n: n2, l, arr: R.bi ? arr : normalize(comb(B.f, .78, B.u, .62)), k: [[addScaled(addScaled(q, l, -.1), arr, .03), .13, addScaled(addScaled(q, l, .1), arr, .03), .13], [addScaled(addScaled(q, l, -.1), arr, -.06), .13, addScaled(addScaled(q, l, .1), arr, -.06), .13]] }, [addScaled(q, n, .03)], .11)); } }
      if (wearing.has('bowTie')) { const q = addScaled(CN, fr, r0 * 1.07); neck.push(...ring(.026, 'ribbon', '#b8398f', '#6d1450', -.02, 1.0)); const nb = normalize([fr[0], fr[1], fr[2] * .25]), ab = normalize(addScaled([0, 0, 1], nb, -nb[2])); if (dot(nb, SEE) > -.25) neck.push(loose({ id: 'bowTie', c: '#c6449c', o: '#6d1450', q, l: u1, arr: ab, n: nb, k: [], bow: bowsBowTop(q, u1, ab, nb) }, [q], .06)); }
      if (wearing.has('collar')) { const q = addScaled(addScaled(addScaled(CN, fr, r0 * 1.06), [0, 0, 1], -.075), B.s, te.l * .06); neck.push(...ring(.036, 'collar', '#38a5a0', '#175e5b', -.02, 1.0)); if (dot(fr, SEE) > -.3) neck.push(loose({ id: 'jingleBell', c: '#ffc93c', o: '#7d4c08', p: q, k: [[q, .07, q, .07]] }, [q], .07)); }
      if (hat === 'headphones' && !V) { const H = R.H, tam = clamp(D.rb / .32, .72, 1.05), C = addScaled(hc, H.f, M.eyes ? -.36 * D.rb : -.02), esf = R.head.k.filter((k, i) => i !== 3 || R.octopus).flatMap(k => [[k[0], k[1]], [k[2], k[3]]]), upTo = d => { let m = D.rb * (M.fur === 'wool' ? 1.12 : .9); for (const [q, r] of esf) { const w = addScaled(q, C, -1), b = dot(w, d), h = b * b - dot(w, w) + r * r; if (h > 0) m = max(m, b + Math.sqrt(h)); } return m; }, parts = [[], []], n = 14, en1 = a => { const d = comb(H.s, cos(a), H.u, sin(a)); return addScaled(C, d, upTo(d) + .012); }, z = a => peeksOut(R.head.k, en1(a), .03) >= -.03 ? 1 : 0; for (let i = 0; i < n; i++) { const a = i / n * PI, b = (i + 1) / n * PI, k = z((a + b) / 2), d = comb(H.s, cos(a), H.u, sin(a)); if (k || R.headFront) parts[k].push([en1(a), .034, en1(b), .034, d, 0]); }
        parts.forEach((k, i) => k.length && neck.push({ id: 'stripe', c: '#ff6f91', o: '#8f2545', k, axis: H.f, g: .034, flat: i + 1, marks: [] })); for (const s of [-1, 1]) { const m = comb(H.s, s, H.s, 0), q = addScaled(addScaled(C, m, upTo(m) - .005), H.u, -.03), d = dot(m, SEE) > -.12; if (d || R.headFront) neck.push({ id: 'hatCrown', c: '#4b5266', o: '#1d2130', q, n: m, k: [], tam, bow: [disc(addScaled(q, m, -.03), m, .148 * tam, .11 * tam)], flat: d ? 2 : 1 }); } }
      const ribbon = (...a) => { const p = strip(...a); return loose(p, p.strip.map(q => q[0]), .03); };
      if (wearing.has('cape')) { const c = buildCape(CN, axis, r0, u1, te, wool, T ? gr * 1.045 : 0); if (c.front) over.push(c.front); behind.push(...c.behind); neck.push(...ring(.05, 'capeNeck', '#c22a37', '#7d1525')); if (dot(fr, SEE) > -.15) neck.push(loose({ id: 'clasp', c: '#ffc93c', o: '#b9791a', p: addScaled(CN, fr, r0 * 1.06), k: [[addScaled(CN, fr, r0 * 1.06), .072, addScaled(CN, fr, r0 * 1.06), .072]] }, [addScaled(CN, fr, r0 * 1.06)], .072)); }
      if (wearing.has('bandana') || wearing.has('medal')) { const me = wearing.has('medal'), blue = ['fox', 'tiger', 'axolotl', 'dragon', 'octopus'].includes(op.pet), c = me || blue ? ['#3f86cc', '#245b96'] : ['#e0434e', '#a42733'];
        if (!me) { const at = comb(fr, -1, fr, 0); if (dot(at, SEE) > -.3) for (const s of [-1, 1]) neck.push(ribbon(addScaled(CN, normalize(comb(at, 1, u1, s * .16)), r0 * 1.04), normalize(comb(at, 1, u1, s * .9)), .15, .05, { id: 'knot', c: c[0], o: c[1], phase: s })); }
        neck.push(...ring(me ? .034 : .05, me ? 'ribbon' : 'bandana', c[0], c[1]), loose({ id: 'pendant', hangs: me ? 'medal' : 'bandana', c: c[0], o: c[1], k: [] }, [addScaled(addScaled(chestPt, B.f, rc * 1.02), [0, 0, 1], -.06)], .05)); fabrics.push([addScaled(chestPt, B.f, rc * .9), .16, addScaled(addScaled(chestPt, B.f, rc * .86), [0, 0, 1], -.14), .1]); }
      if (wearing.has('scarf')) { // two loops of wool and the fringed ends, on the side that shows
        const withStripes = l => { for (const p of l) { p.bands = tones[2]; p.clickDot = 1; } return l; }, height = clamp((CN[2] - r0) * .62, .16, .34), tips = [[1.2, 1, 0], [.5, .72, 1.4]].map(([s, l, phase]) => { const d0 = normalize(comb(fr, .8, u1, s * sideOf)); return dot(d0, SEE) < -.2 ? null : ribbon(addScaled(addScaled(CN, d0, r0 * 1.03), axis, -.03), d0, height * l, .066, { id: 'tip', c: tones[0], o: tones[1], ruleLine: tones[2], phase }); }).filter(Boolean);
        neck.push(...withStripes(ring(.07, 'scarf', tones[0], tones[1], -.045, 1.04)), ...tips, ...withStripes(ring(.064, 'scarf', tones[0], tones[1], .034, .98)));
      }
      for (const p of neck) if (p.strip) for (let i = 0; i < p.strip.length - 1; i++) fabrics.push([p.strip[i][0], .05, p.strip[i + 1][0], .05]);
      const cp = over.find(p => p.id === 'cape'); if (cp) { let s = 0, m = 0; for (const j of [1, 2, 3, 5]) { const F = cp.rows[j]; if (F.exists) for (const e of [.15, .5, .85]) { const h = peeksOut(KH, cp.enRow(lerp(F.ua, F.ub, e), j, 0), .02); if (h < 9) { s += h; m++; } } } cp.flat = m && s / m > 0 ? 2 : 1; for (const u of [-.96, -.6, .6, .96]) for (let j = 2; j < cp.n; j += 2) fabrics.push([cp.enRow(u, j, 0), .07, cp.enRow(u, j + 2, 0), .07]); } // the cape goes in front of the head only if it really is closer
      { let u = null; for (const p of neck) if (p.axis && p.flat && (!u || u === p.id)) { u = p.id; for (let i = 0; i < p.k.length; i += 2) { const a = p.k[i], b = p.k[min(p.k.length - 1, i + 1)]; fabrics.push([a[0], p.g, b[2], p.g]); } } }
      const de = z => neck.filter(p => p.flat === z); // with the head down, whatever is behind the garment's collar is hidden: it is clipped along that edge
      let edge = null; const peek = dot(axis, SEE); if (T && !V && peek < .34 && !M.chin) { const a0 = Math.atan2(dot(u2, SEE), dot(u1, SEE)), l = []; for (let i = 0; i <= 12; i++) { const q = addScaled(CN, dir(a0 - PI / 2 + PI * i / 12), r0 * 1.02); l.push([X(q), Y(q)]); } const ex = axis[0], ey = axis[1] * SP - axis[2] * CP, h = Math.hypot(ex, ey) || 1, nx = -ey / h * S, ny = ex / h * S, p = l[0], q = l[12], w = (p[0] - q[0]) * nx + (p[1] - q[1]) * ny > 0 ? 1 : -1; edge = [[p[0] + nx * w + ex / h * S * 3, p[1] + ny * w + ey / h * S * 3], [p[0] + nx * w, p[1] + ny * w], ...l, [q[0] - nx * w, q[1] - ny * w], [q[0] - nx * w + ex / h * S * 3, q[1] - ny * w + ey / h * S * 3]]; }
      return { T, V, KH, edge, over, behind, fabrics, c0: de(0), c1: de(1), c2: de(2), entire: [...behind, ...de(0), ...over.filter(p => p.id !== 'straps'), ...de(1), ...de(2)] };
    }
    /* The cape is a sheet of fabric: u crosses it from side to side and v runs from neck to hem. At rest, it lies on the back, wraps
     * around the tail and falls at the sides; in the wind it lifts off and ripples. The folds fan out from the neck like rays. */
    function buildCape(CN, axis, r0, u1, te, wool, overClothes) {
      const pu = R.octopus, up = pu && R.H.u, { chestPt, cad, med, rc, rm, rh } = pu ? { chestPt: addScaled(CN, up, -.02), med: addScaled(CN, up, -.12), cad: addScaled(CN, up, -.2), rc: .3, rm: .38, rh: .46 } : R.body, B = pu ? { f: up, s: R.H.s, u: comb(R.H.f, -1, R.H.f, 0) } : R.B, A = comb(B.f, -1, B.f, 0), N = B.u, s = B.s, bi = R.bi || pu, n = 8, g = [0, 0, -1], fat = overClothes ? overClothes : wool ? .37 / rm : M.shell ? 1.14 : M.spines ? 1.1 : 1.045, Lb = Math.hypot(cad[0] - chestPt[0], cad[1] - chestPt[1], cad[2] - chestPt[2]), Lo = bi ? .27 : rh * .95 + .15, v0 = clamp(te.v, 0, 1), f = te.f, flies = bi ? 1 : step01(.04, .5, v0);
      const x0 = -rc * .3, dx = (Lb + Lo - x0) / n, xl = Lb * lerp(1, .3, v0), moveAway = clamp(-dot(B.f, SEE) / CP, 0, 1), wv = normalize([-B.f[0] * .96, -B.f[1] * .96, lerp(.3, -.2, moveAway)]), tg = Math.atan2(-dot(g, N), dot(g, A)) - (bi ? .3 : .16), tt = lerp(tg, Math.atan2(-dot(wv, N), dot(wv, A)), v0), dN = normalize(comb(N, 1, axis, -dot(N, axis))), VS = dot(s, SEE), VA = dot(A, SEE), rows = []; let T = null;
      const row = (v, C, N1, r, d, th) => { // th: how far it has already bent over the tail, as on a sphere
        const gp = comb(g, 1, d, -dot(g, d)), gl = Math.hypot(gp[0], gp[1], gp[2]), W = r * 1.5 + ((r / max(.3, cos(th)) - r) * .4 + lerp(.02, bi ? .03 : .17, v)) * (1 - .62 * step01(.72, 1, v)) - (bi ? r * .1 * step01(.8, 1, v) : 0), VN = dot(N1, SEE), a0 = Math.atan2(VS, VN), am = min(1.5, W / r), kp = th > .01 ? -Math.tan(th) * VA / max(.05, Math.hypot(VN, VS)) : 0, h = kp >= 1 ? 0 : kp <= -1 ? PI : Math.acos(kp), a = max(-am, a0 - h), b = min(am, a0 + h), exists = b - a > .03, aU = q => abs(q) >= am * .999 ? Math.sign(q) : q * r / W;
        return { C, N1, r, gp, gl, W, exists, ua: exists ? aU(a) : a0 > 0 ? 1 : -1, ub: exists ? aU(b) : a0 > 0 ? 1 : -1 };
      };
      for (let j = 0; j <= n; j++) {
        const v = j / n, x = x0 + dx * j, q = clamp(x / Lb, 0, 1), c = x < 0 ? addScaled(chestPt, A, x) : q < .5 ? mix3(chestPt, med, q * 2) : mix3(med, cad, q * 2 - 1), r = (q < .5 ? lerp(rc, rm, q * 2) : lerp(rm, rh, q * 2 - 1)) * fat + .008; let still = null, letGo = null;
        if (flies < 1) { const th = min(1.12, max(0, x - Lb) / r), goesDown = max(0, x - Lb - 1.12 * r), C = th > 0 ? addScaled(c, A, r * sin(th) + .012) : c; still = row(v, C, N, r * cos(th), A, th); still.goesDown = goesDown; }
        if (flies > 0) { let C = c, d = A, N1 = N, rr = r; if (x > xl) { const k = x - xl; let th = tt * step01(0, rh * 1.05, k) + v0 * lerp(.42, .12, moveAway) * sin(f - k * 7.5) * min(1, k * 3); if (x < Lb && !bi) th = min(th, 0); if (moveAway > .25) { const vn = dot(N, SEE), z = .2 * step01(.25, .6, moveAway); for (let i = 0; i < 12 && vn * cos(th) + VA * sin(th) < z; i++) th += .1; } if (!T) T = addScaled(c, N, r); else T = addScaled(T, comb(A, cos(th), N, -sin(th)), dx); d = comb(A, cos(th), N, -sin(th)); N1 = comb(N, cos(th), A, sin(th)); rr = r * (1 + (bi ? .3 : .1) * min(1, k * 2.4)); const al = dot(addScaled(T, c, -1), N); if (x < Lb && al < r) T = addScaled(T, N, r - al); C = addScaled(T, N1, -rr); } letGo = row(v, C, N1, rr, d, 0); }
        const z = flies >= 1 ? letGo : flies <= 0 ? still : { exists: still.exists || letGo.exists, ua: lerp(still.ua, letGo.ua, flies), ub: lerp(still.ub, letGo.ub, flies) }; if (z.ub - z.ua < .02) z.exists = false;
        rows.push({ v, still, letGo, exists: z.exists, ua: z.ua, ub: z.ub, w: 1 - step01(0, .34, v) });
      }
      const leaf = (F, u, m, e2) => { const l = abs(u) * F.W, sg = u < 0 ? -1 : 1, a = min(l / F.r, 1.5), e = max(0, l - F.r * a) + (l > F.r * 1.2 ? m * .55 : 0), ca = cos(a), sa = sin(a) * sg, o = [0, 0, 0]; for (let i = 0; i < 3; i++) o[i] = F.C[i] + (F.r + m) * (F.N1[i] * ca + s[i] * sa) + e * (F.gp[i] + (1 - F.gl) * (-F.N1[i] * .997 + s[i] * sg * .07) + s[i] * sg * e2); if (F.goesDown) o[2] -= F.goesDown * (1 - step01(.3, 1, abs(u))); return o; };
      const bolt = (u, v) => Math.atan2(u * 1.02, v * (bi ? 1.5 : .95) + .16), wave = (u, v) => 1.62 * bolt(u, v) + .16 + .035 * sin(f * .8 + u * 2);
      const enRow = (u, j, pl) => { const F = rows[j], v = F.v; let m = 0; if (pl) { const reachAmt = min(1, Math.hypot(u, v)), am = (.006 + .086 * reachAmt ** 2.2) * (1 + .2 * v0) * (1 - .8 * step01(.72, 1, abs(u)) * step01(.7, 1, v)); m = am * (.5 + .5 * cos(TAU * wave(u, v))) + v0 * .035 * v * sin(f * 1.4 - v * 6 + u * 2.4); } let p = !F.still ? leaf(F.letGo, u, m, .16) : !F.letGo ? leaf(F.still, u, m, .1) : mix3(leaf(F.still, u, m, .1), leaf(F.letGo, u, m, .16), flies); p = addScaled(p, s, te.l * .3 * v * v);
        if (F.w > 0) { const an = u * 1.95, z = [0, 1, 2].map(i => CN[i] + r0 * (dN[i] * cos(an) + u1[i] * sin(an))); p = mix3(p, z, F.w); } if (p[2] < .025) p[2] = .025; return p; };
      const finishedOnes = new Map(), edge = (u, j) => { const c = j * 4e3 + Math.round(u * 1e3); let q = finishedOnes.get(c); if (!q) finishedOnes.set(c, q = enRow(u, j, 1)); return q; };
      const pos = (u, v) => { const q = clamp(v, 0, 1) * n, j = min(n - 1, Math.floor(q)), e = q - j; return e < .001 ? edge(u, j) : e > .999 ? edge(u, j + 1) : mix3(edge(u, j), edge(u, j + 1), e); }, two = p => [X(p), Y(p)];
      const bow = (a, b, ok) => { // edge of the zone that runs from u = a(row) to u = b(row)
        let i0 = 0; while (i0 <= n && !ok(rows[i0])) i0++; if (i0 >= n) return null; let i1 = i0; while (i1 < n && ok(rows[i1 + 1])) i1++; if (i1 - i0 < 1) return null; const o = [], shore = [], sideOf = (q, j, i) => { const u0 = q(rows[j]), u1 = q(rows[i]); if (abs(u0) > .97 && abs(u1) > .97) { for (const e of [0, .5]) { const p = two(pos(u0, lerp(rows[j].v, rows[i].v, e))); o.push(p); shore.push(p); } } else o.push(two(edge(u0, j))); };
        const hem = i1 === n; for (let j = i0; j < i1; j++) sideOf(a, j, j + 1); const limit = hem && !bi ? .9 : 1, ua = clamp(a(rows[i1]), -limit, limit), ub = clamp(b(rows[i1]), -limit, limit), nh = hem ? Math.max(4, Math.ceil(abs(ub - ua) * 11)) : 3; for (let i = 0; i <= nh; i++) { const p = two(edge(lerp(ua, ub, i / nh), i1)); o.push(p); if (hem) shore.push(p); } for (let j = i1; j > i0; j--) sideOf(b, j, j - 1); for (let i = 0; i < 5; i++) o.push(two(enRow(lerp(b(rows[i0]), a(rows[i0]), i / 5), i0, 0))); return { o, shore, i0, i1 }; };
      const F = bow(q => q.ua, q => q.ub, q => q.exists), behind = [];
      for (const [a, b, ok] of [[() => -1, q => q.ua, q => q.ua > -.97], [q => q.ub, () => 1, q => q.ub < .97]]) { const z = bow(a, b, ok); if (z) behind.push({ id: 'lining', c: '#8f1b2b', o: '#5e0f1d', k: [], bow: [z.o] }); }
      return { front: F && { id: 'cape', c: '#d8323c', o: '#8a1626', k: [], bow: [F.o], F, rows, enRow, bolt, wave, n, bi }, behind };
    }
    function closed(l) { const n = l.length, m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], z = m(l[n - 1], l[0]); ctx.moveTo(z[0], z[1]); for (let i = 0; i < n; i++) { const q = m(l[i], l[(i + 1) % n]); ctx.quadraticCurveTo(l[i][0], l[i][1], q[0], q[1]); } ctx.closePath(); }
    function opened(l) { ctx.moveTo(l[0][0], l[0][1]); for (let i = 1; i < l.length - 1; i++) ctx.quadraticCurveTo(l[i][0], l[i][1], (l[i][0] + l[i + 1][0]) / 2, (l[i][1] + l[i + 1][1]) / 2); const u = l[l.length - 1]; ctx.lineTo(u[0], u[1]); }
    function outline(p, e, c) { if (p.hangs) return; if (p.axis && p.k.length) { spin(p); ctx.strokeStyle = c; ctx.lineWidth = p.g * S * 2 + e * 2; ctx.lineCap = p.id === 'stripe' ? 'round' : 'butt'; ctx.lineJoin = 'round'; ctx.stroke(); return; } if (p.id === 'torso') { ctx.save(); const m = p.m || (p.m = measures(p)); if (!m.T.suit) { m.zone(m.f0 + .012, 1.02, S * .3); ctx.clip(); } Q.traceTo(p, e); ctx.fill(); ctx.restore(); return; } if (!p.bow) { Q.traceTo(p, e); ctx.fill(); return; } ctx.strokeStyle = c; ctx.lineWidth = e * 2; ctx.lineJoin = 'round'; ctx.beginPath(); for (const l of p.bow) p.strip || e > S * .06 ? straight(l) : closed(l); ctx.stroke(); }
    function spin(p, d, q) { ctx.beginPath(); let u = null; const ox = q ? q[0] : 0, oy = q ? q[1] : 0; for (const k of p.k) { const a = d ? addScaled(k[0], p.axis, d) : k[0], b = d ? addScaled(k[2], p.axis, d) : k[2], ax = X(a) + ox, ay = Y(a) + oy; if (!u || abs(u[0] - ax) + abs(u[1] - ay) > S * .02) ctx.moveTo(ax, ay); u = [X(b) + ox, Y(b) + oy]; ctx.lineTo(u[0], u[1]); } }
    function paintRing(p) { const w = p.g * S * 2, t = (d, l, c, q) => { spin(p, d, q); ctx.lineWidth = l; ctx.strokeStyle = c; ctx.stroke(); }; if (!p.k.length) return; alfa(1); ctx.lineCap = p.id === 'stripe' ? 'round' : 'butt'; ctx.lineJoin = 'round'; t(0, w + max(.6, S * .016) * 2, p.o); t(0, w, p.o); t(p.g * .2, w * .82, p.c); if (p.bands || p.id === 'turtleneck') ribbing(p); t(-p.g * .72, w * .42, withAlpha(p.o, .4)); t(p.g * .5, w * .16, p.id === 'metal' ? 'rgba(255,255,255,.9)' : 'rgba(255,255,255,.2)'); if (p.id === 'metal') { for (const [q, d, i, e] of p.marks) if (!e && i % 2) { const a = addScaled(q, d, p.g * .9); ctx.fillStyle = '#66758a'; ctx.beginPath(); ctx.arc(X(a), Y(a), S * .014, 0, TAU); ctx.fill(); } } else if (p.id === 'hood' || p.id === 'padded') { ctx.strokeStyle = withAlpha(p.o, .4); ctx.lineWidth = max(.6, S * .016); ctx.beginPath(); for (const [q, d, i, e] of p.marks) if (!e && (p.id === 'hood' ? i % 3 === 0 : i % 2)) { const a = addScaled(q, p.axis, p.g * .7), b = addScaled(addScaled(q, p.axis, -p.g * .5), d, p.g * .4); ctx.moveTo(X(a), Y(a)); ctx.lineTo(X(b), Y(b)); } ctx.stroke(); } }
    function straight(l) { l.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.closePath(); }
    function paintLining(p) { alfa(1); ctx.beginPath(); for (const l of p.bow) closed(l); ctx.fillStyle = p.c; ctx.fill(); ctx.strokeStyle = p.o; ctx.lineWidth = max(.6, S * .016) * 2; ctx.stroke(); }
    function paintCape(p) {
      const { F, rows, n, bi } = p, o = p.bow[0], NU = 9; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of o) { x0 = min(x0, x); x1 = max(x1, x); y0 = min(y0, y); y1 = max(y1, y); }
      alfa(1); ctx.save(); Q.traceTo(R.body, 0); ctx.clip(); ctx.beginPath(); closed(o.map(([x, y]) => [x + S * .012, y + S * .055])); ctx.fillStyle = 'rgba(52,14,12,.3)'; ctx.fill(); ctx.restore(); // the shadow it leaves on the fur
      ctx.beginPath(); closed(o); ctx.strokeStyle = p.o; ctx.lineWidth = max(.6, S * .016) * 2; ctx.stroke(); let g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, '#f05253'); g.addColorStop(.4, '#dc3640'); g.addColorStop(1, '#b52233'); ctx.fillStyle = g; ctx.fill(); ctx.save(); ctx.beginPath(); closed(o); ctx.clip();
      // the smooth fabric on an already projected grid: the folds are drawn on top by reading from it
      const an = NU + 1, rx = [], ry = [], sale = [0, 0, 0]; for (let j = 0; j <= n; j++) for (let i = 0; i <= NU; i++) { const q = p.enRow(i / NU * 2 - 1, j, 0); rx.push(X(q)); ry.push(Y(q)); }
      const en2 = (u, v) => { const a = (v < 0 ? 0 : v > 1 ? 1 : v) * n, j = a >= n ? n - 1 : a | 0, e = a - j, F0 = rows[j], F1 = rows[j + 1], ua = F0.ua + (F1.ua - F0.ua) * e, ub = F0.ub + (F1.ub - F0.ub) * e, w = u < ua ? ua : u > ub ? max(ua, ub) : u, b = (w + 1) / 2 * NU, i = b >= NU ? NU - 1 : b | 0, h = b - i, c = j * an + i, d = c + an, h1 = 1 - h, e1 = 1 - e, p0 = h1 * e1, p1 = h * e1, p2 = h1 * e, p3 = h * e; return [rx[c] * p0 + rx[c + 1] * p1 + rx[d] * p2 + rx[d + 1] * p3, ry[c] * p0 + ry[c + 1] * p1 + ry[d] * p2 + ry[d + 1] * p3, abs(w - u) > .03 || ua > -.97 && u - ua < .1 || ub < .97 && ub - u < .1 ? 1 : 0]; };
      // a fold: a ray that leaves the neck at angle a and opens toward the hem
      const rgt = dot(R.B.s, [1, 0, 0]) >= 0 ? 1 : -1, kv = bi ? 1.5 : .95, upTo = a => { const sa = abs(sin(a)) / 1.02, ca = cos(a) / kv; let q = 9; if (sa > .001) q = min(q, 1.08 / sa); if (ca > .001) q = min(q, (1.06 + .16 / kv) / ca); return q; }, tip = (a, q) => en2(q * sin(a) / 1.02, (q * cos(a) - .16) / kv);
      const fold = (a, lft, rgtEdge, since, layers) => { // it is cut where the fabric wraps around and goes out of sight
        const m = upTo(a), I = [], C = [], Z = []; let N1 = 6; for (let i = 0; i <= N1; i++) { const q = tip(a, m * (since + (1 - since) * i / 6)); if (q[2] && i > 0) { N1 = i; if (i < 3) return; } C.push(q); } for (let i = 0; i <= N1; i++) { const e = since + (1 - since) * i / 6, k = step01(since * .6, 1, e); I.push(tip(a - lft * k, m * e)); Z.push(tip(a + rgtEdge * k, m * e)); }
        const n1 = N1; for (const [w, col] of layers) { const g = L => (i) => [C[i][0] + (L[i][0] - C[i][0]) * w, C[i][1] + (L[i][1] - C[i][1]) * w], a = g(I), b = g(Z); let q = a(0); ctx.beginPath(); ctx.moveTo(q[0], q[1]); for (let i = 1; i < n1; i++) { q = a(i); const z = a(i + 1); ctx.quadraticCurveTo(q[0], q[1], (q[0] + z[0]) / 2, (q[1] + z[1]) / 2); } q = a(n1); ctx.lineTo(q[0], q[1]); q = b(n1); ctx.lineTo(q[0], q[1]); for (let i = n1 - 1; i > 0; i--) { q = b(i); const z = b(i - 1); ctx.quadraticCurveTo(q[0], q[1], (q[0] + z[0]) / 2, (q[1] + z[1]) / 2); } q = b(0); ctx.lineTo(q[0], q[1]); ctx.closePath(); ctx.fillStyle = col; ctx.fill(); }
      };
      const ofWave = z => (z - .16) / 1.62; for (let z = -3; z <= 3; z++) { const a = ofWave(z + .5), e = (z * 37 % 5 + 5) % 5 / 5; if (abs(a) < 1.5) fold(a, .16, .14, .2 + .14 * e, S < 84 ? [[.92, 'rgba(106,9,31,.3)'], [.42, 'rgba(82,6,25,.42)']] : [[1, 'rgba(112,10,32,.2)'], [.66, 'rgba(100,8,30,.26)'], [.32, 'rgba(78,6,24,.36)']]); }
      for (let z = -3; z <= 3; z++) { const a = ofWave(z) - .035 * rgt, e = (z * 53 % 7 + 7) % 7 / 7; if (abs(a) < 1.5) fold(a, .1, .08, .22 + .16 * e, S < 84 ? [[.9, 'rgba(255,150,132,.26)'], [.3, 'rgba(255,212,194,.38)']] : [[1, 'rgba(255,140,124,.18)'], [.6, 'rgba(255,160,142,.22)'], [.24, 'rgba(255,218,200,.34)']]); }
      if (F.shore.length > 2) { ctx.lineCap = 'butt'; for (const [w, c] of [[.112, 'rgba(84,8,24,.42)'], [.084, '#dd962a'], [.058, '#ffd564']]) { ctx.strokeStyle = c; ctx.lineWidth = S * w; ctx.beginPath(); opened(F.shore); ctx.stroke(); } ctx.lineCap = 'round'; } // golden trim, just inside the edge
      const cx = X(R.hc), cy = Y(R.hc) + S * .1; g = ctx.createRadialGradient(cx, cy, S * .1, cx, cy, S * (D.rb + .24)); g.addColorStop(0, 'rgba(60,6,20,.5)'); g.addColorStop(.7, 'rgba(60,6,20,.26)'); g.addColorStop(1, 'rgba(60,6,20,0)'); ctx.fillStyle = g; { const q = S * (D.rb + .24), a = max(x0, cx - q), b = max(y0, cy - q); ctx.fillRect(a, b, max(0, min(x1, cx + q) - a), max(0, min(y1, cy + q) - b)); } ctx.restore(); // shadow of the head
    }
    function paintStrip(p) { // tip of a scarf or bandana: flat fabric, with stripes and fringe
      const { L, Z, strip } = p, n = strip.length - 1, two = q => [X(q), Y(q)], line = (k, c, w) => { const i = min(n - 1, Math.floor(k * n)), e = k * n - i, a = two(mix3(L[i], L[i + 1], e)), b = two(mix3(Z[i], Z[i + 1], e)); ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); };
      alfa(1); ctx.beginPath(); straight(p.bow[0]); ctx.strokeStyle = p.o; ctx.lineWidth = max(.6, S * .016) * 2; ctx.stroke(); ctx.fillStyle = p.c; ctx.fill(); ctx.save(); ctx.beginPath(); straight(p.bow[0]); ctx.clip(); ctx.lineCap = 'butt';
      if (p.ruleLine) { line(.36, p.ruleLine, S * .05); line(.64, p.ruleLine, S * .05); } ctx.beginPath(); for (let i = 0; i <= n; i++) { const a = two(mix3(L[i], Z[i], .68)); i ? ctx.lineTo(a[0], a[1]) : ctx.moveTo(a[0], a[1]); } for (let i = n; i >= 0; i--) { const a = two(addScaled(Z[i], p.an, .03)); ctx.lineTo(a[0], a[1]); } ctx.closePath(); ctx.fillStyle = 'rgba(50,10,20,.22)'; ctx.fill();
      if (p.ruleLine) { ctx.beginPath(); for (const w of [.25, .5, .75]) for (let i = 0; i <= n; i++) { const a = two(mix3(L[i], Z[i], w)); i ? ctx.lineTo(a[0], a[1]) : ctx.moveTo(a[0], a[1]); } ctx.strokeStyle = 'rgba(60,14,24,.16)'; ctx.lineWidth = max(.5, S * .012); ctx.stroke(); /* fringe */ for (let i = 0; i <= 5; i++) { const a = two(mix3(mix3(L[n - 1], L[n], .3), mix3(Z[n - 1], Z[n], .3), i / 5)), b = two(mix3(L[n], Z[n], i / 5)); ctx.strokeStyle = p.o; ctx.lineWidth = max(.6, S * .013); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0] + (b[0] - a[0]) * .3, b[1] + (b[1] - a[1]) * .3); ctx.stroke(); } line(1 - .7 / n, p.o, max(.6, S * .016)); }
      ctx.lineCap = 'round'; ctx.restore();
    }
    function ribbing(p) { // the ribbed knit: little lines around the neck
      const g = p.g; if (p.bands) { ctx.fillStyle = p.bands; ctx.beginPath(); for (const [q, d, i, e] of p.marks) if (e && i % 3 === 1) { const a0 = (i + .1) / p.n * TAU, a1 = (i + .9) / p.n * TAU, z = [[a0, 1], [a1, 1], [a1, -1], [a0, -1]].map(([a, s]) => addScaled(addScaled(p.C, p.dir(a), p.rr), p.axis, s * g * 1.1)); z.forEach((w, n) => n ? ctx.lineTo(X(w), Y(w)) : ctx.moveTo(X(w), Y(w))); ctx.closePath(); void q; void d; } ctx.fill(); }
      ctx.strokeStyle = withAlpha(p.o, p.bands ? .42 : .55); ctx.lineWidth = max(.6, S * .014); ctx.beginPath(); for (const [c, d] of p.marks) { const a = addScaled(c, p.axis, g * .86), b = addScaled(c, p.axis, -g * .86), m = addScaled(c, d, g * .9); ctx.moveTo(X(a), Y(a)); ctx.quadraticCurveTo(X(m), Y(m), X(b), Y(b)); } ctx.stroke();
    }
    function paintClasp(p) { const x = X(p.p), y = Y(p.p), r = S * .066, k = step01(-.15, .1, 1); alfa(k); for (const [e, c] of [[S * .018, p.o], [0, '#ffc93c'], [-r * .26, '#e59a1c'], [-r * .36, '#ffdf80']]) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r + e, 0, TAU); ctx.fill(); } ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.arc(x - r * .3, y - r * .34, r * .17, 0, TAU); ctx.fill(); }
    function pendant(p) { // what falls over the chest
      const { Bd, chestPt, rc } = R.body, me = p.hangs === 'medal', m = frameBoxDecal(Bd, (dot(R.B.s, SEE) >= 0 ? 1 : -1) * (me ? .12 : .34) * step01(1, .55, dot(R.B.f, SEE)), R.bi ? -D.foot * (me ? 1.12 : .86) : me ? -.5 : -.2), q = Q.decal(R.octopus ? addScaled(addScaled(R.O, Bd.u, -.055), Bd.f, .06) : M.neck ? addScaled(chestPt, Bd.u, .08) : R.bi ? mix3(chestPt, R.body.med, .45) : chestPt, R.octopus ? .33 : rc * 1.05, m.n, m.rgt, m.arr), k = step01(-.25, .1, q.vis); if (k < .02) return; alfa(k);
      if (!me) { // bandana: a triangle of fabric, with a hem and folds that start at the knot
        const w = .03 * sin((op.t || 0) * 1.7), P1 = [[-1.12, .72], [-.6, .84], [0, .88], [.6, .84], [1.12, .72], [.78, .28], [.44, -.18], [.2 + w, -.6], [.04 + w, -.8], [-.04 + w, -.8], [-.2 + w, -.6], [-.44, -.18], [-.78, .28]], o = P1.map(a => q.p(a[0], a[1])), traced = l => { ctx.beginPath(); closed(l); };
        ctx.save(); ctx.translate(S * .008, S * .035); traced(o); ctx.fillStyle = 'rgba(50,16,12,.22)'; ctx.fill(); ctx.restore(); traced(o); ctx.strokeStyle = p.o; ctx.lineWidth = max(.7, S * .02) * 2; ctx.stroke(); ctx.fillStyle = p.c; ctx.fill(); ctx.save(); traced(o); ctx.clip();
        const segment = (l, c) => { ctx.beginPath(); l.map(a => q.p(a[0], a[1])).forEach((z, i) => i ? ctx.lineTo(z[0], z[1]) : ctx.moveTo(z[0], z[1])); ctx.closePath(); ctx.fillStyle = c; ctx.fill(); }; ctx.fillStyle = '#fff6e6'; for (let j = -3; j < 5; j++) for (let i = -4; i < 5; i++) { const c = q.p(i * .27 + (j % 2 ? .135 : 0) + w * .5, j * .22); ctx.beginPath(); ctx.arc(c[0], c[1], S * .0165, 0, TAU); ctx.fill(); }
        const os = withAlpha(p.o, .42); segment([[-1.05, .74], [-.3, .3], [-.12, -.3], [-.26, -.34], [-.52, .1]], os); segment([[1.05, .74], [.34, .34], [.18, -.4], [.3, -.36], [.56, .1]], os); segment([[-.9, .8], [0, .56], [.9, .8], [0, .7]], os); segment([[-.5, .62], [-.08, .22], [.02, -.46], [.08, -.4], [.06, .24]], 'rgba(255,255,255,.2)');
        ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = max(.6, S * .013); const h = P1.slice(4).concat([P1[0]]).map(([x, y]) => q.p(x * .9, y * .9 + .05)); ctx.beginPath(); opened(h); ctx.stroke(); ctx.restore(); }
      else { const a = q.p(-.42, .7), b = q.p(.42, .7), c = q.p(0, .06), r = S * .098, ribbon = (z, s) => { const nx = c[1] - z[1], ny = z[0] - c[0], l = Math.hypot(nx, ny) || 1, w = S * .036; ctx.beginPath(); ctx.moveTo(z[0] + nx / l * w, z[1] + ny / l * w); ctx.lineTo(c[0] + nx / l * w * .8, c[1] + ny / l * w * .8); ctx.lineTo(c[0] - nx / l * w * .8, c[1] - ny / l * w * .8); ctx.lineTo(z[0] - nx / l * w, z[1] - ny / l * w); ctx.closePath(); ctx.strokeStyle = p.o; ctx.lineWidth = max(.6, S * .014) * 2; ctx.stroke(); ctx.fillStyle = s ? '#3578ba' : p.c; ctx.fill(); ctx.strokeStyle = '#fff3dc'; ctx.lineWidth = S * .018; ctx.beginPath(); ctx.moveTo(z[0], z[1]); ctx.lineTo(c[0], c[1]); ctx.stroke(); }; ribbon(a, 1); ribbon(b, 0);
        const cy = c[1] + r * .62, disc = (e, f) => { ctx.fillStyle = f; ctx.beginPath(); ctx.arc(c[0], cy, r + e, 0, TAU); ctx.fill(); }; disc(S * .03, INK); let g = ctx.createLinearGradient(c[0] - r, cy - r, c[0] + r, cy + r); g.addColorStop(0, '#ffe9a3'); g.addColorStop(.5, '#ffc12e'); g.addColorStop(1, '#c97d12'); disc(0, g); g = ctx.createLinearGradient(c[0] - r, cy - r, c[0] + r, cy + r); g.addColorStop(0, '#d18a1b'); g.addColorStop(1, '#ffe08a'); disc(-r * .2, g); disc(-r * .28, '#f7b42c');
        const est = (dx, c2) => { ctx.fillStyle = c2; ctx.beginPath(); for (let i = 0; i < 10; i++) { const g = -PI / 2 + i / 10 * TAU, e = r * (i % 2 ? .24 : .54); ctx.lineTo(c[0] + dx + cos(g) * e, cy + dx + sin(g) * e); } ctx.closePath(); ctx.fill(); }; est(r * .06, '#a9640c'); est(0, '#ffe9a6'); ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = S * .014; ctx.beginPath(); ctx.arc(c[0], cy, r * .88, PI * 1.08, PI * 1.42); ctx.stroke(); }
      alfa(1);
    }
    /* Glasses. First it finds where each pet has its eyes (on top for the frog, on the turret for the chameleon, at the sides of the beak)
     * and builds each lens there, flat and in 3D. The head hides whatever is on the far side; the bridge and the temples go around it. */
    function buildSpecs(lights) {
      const { H, hc, eye, k } = R.head, RB = k[0][1], br = M.face === 'smile', ys = M.eyeS || (M.face === 'snout' ? .62 : br ? .88 : .8), el = eye ? M.eyeE || 0 : br ? .12 : .22, mu = M.eyeR || 1, pt = (C, r, y, e) => { const n = frameBoxDecal(H, y, e).n; return { q: addScaled(C, n, r), v: dot(n, SEE) }; };
      const sideList = [-1, 1].map(s => {
        const [C, r] = eye ? eye[s > 0 ? 1 : 0] : [hc, RB], n = frameBoxDecal(H, s * ys, el).n, N = normalize(comb(n, eye ? .84 : .58, H.f, eye ? .16 : .42)), U = normalize(addScaled(H.u, N, -dot(H.u, N))); let W = [U[1] * N[2] - U[2] * N[1], U[2] * N[0] - U[0] * N[2], U[0] * N[1] - U[1] * N[0]]; if (dot(W, H.s) * dot(n, H.s) < 0) W = comb(W, -1, W, 0);
        const ex = (br ? .18 : .21) * mu * RB, ey = (br ? .21 : .26) * mu * RB; let a = ex * 1.32 + .028, b = ey * .92 + .026; if (lights) a = b = max(ex, ey) * 1.16 + .03; if (eye) { a = max(a, r * .98); b = max(b, r * (lights ? .98 : .86)); }
        const c = addScaled(addScaled(C, n, r * 1.03), N, .02), en2 = (x, y) => addScaled(addScaled(c, W, x), U, y), l = { v: dot(n, SEE), a, b, en2, edge: e => Array.from({ length: 24 }, (_, i) => { const t = i / 24 * TAU, f = lights ? 1 : .74, x = Math.sign(cos(t)) * abs(cos(t)) ** f, y = Math.sign(sin(t)) * abs(sin(t)) ** f, q = en2(x * (a + e), y * (b + e) - (lights ? 0 : .1 * b * (1 - x))); return [X(q), Y(q)]; }) };
        const dy = s * Math.asin(min(.9, a * .9 / RB)), p0 = en2(a * .97, b * .34); l.paw = [{ q: p0, v: dot(addScaled(p0, C, -1), SEE) / r }, ...(eye ? [pt(C, r * 1.07, s * (ys + .85), (M.eyeE || 0) + .1), ...[1.5, 1.72, 1.94].map((y, j) => pt(hc, RB * 1.045, s * y, .36 - j * .07))] : [0, .25, .5, .75, 1].map(f => pt(hc, RB * 1.045, lerp(s * ys + dy, s * 1.72, f), el + .14 * (1 - f * .3))))];
        return l;
      });
      const [i, d] = sideList, p = i.en2(-i.a * .97, i.b * .3), q = d.en2(-d.a * .97, d.b * .3), m = mix3(p, q, .5), g = addScaled(m, hc, -1), h = Math.hypot(g[0], g[1], g[2]), n = normalize(g), c = addScaled(hc, n, max(h + .035, RB * 1.09)); // the bridge rests on the nose
      return { lights, sideList, bridge: { p, q, c: addScaled(addScaled(c, c, 1), m, -1), v: dot(n, SEE) } };
    }
    function strokeSpecs(G, draws) { for (const [w, c] of G.lights ? [[.054, INK], [.026, '#d9a441']] : [[.074, INK], [.03, '#4a5266']]) { ctx.strokeStyle = c; ctx.lineWidth = S * w; ctx.lineCap = ctx.lineJoin = 'round'; ctx.beginPath(); draws(); ctx.stroke(); } }
    function paintBridge(G) { const { p, q, c } = G.bridge, m = [X(c), Y(c)]; strokeSpecs(G, () => { ctx.moveTo(X(p), Y(p)); ctx.quadraticCurveTo(m[0], m[1], X(q), Y(q)); }); }
    function paintGlass(G, l) {
      const P2 = (x, y) => { const q = l.en2(x * l.a, y * l.b); return [X(q), Y(q)]; }; alfa(1); ctx.lineJoin = ctx.lineCap = 'round';
      if (G.lights) {
        const o = l.edge(0); Q.polygon(o, 1); ctx.fillStyle = 'rgba(214,236,250,.22)'; ctx.fill(); for (const [w, f] of [[.064, INK], [.036, '#d9a441']]) { ctx.strokeStyle = f; ctx.lineWidth = S * w; ctx.stroke(); } Q.polygon(l.edge(.005), 1); ctx.strokeStyle = '#fff0bf'; ctx.lineWidth = S * .01; ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = S * .022; Q.polygon([P2(-.62, .2), P2(-.36, .56)]); ctx.stroke(); return;
      }
      Q.polygon(l.edge(.004), 1); ctx.fillStyle = ctx.strokeStyle = INK; ctx.lineWidth = S * .062; ctx.fill(); ctx.stroke(); ctx.fillStyle = ctx.strokeStyle = '#2c3346'; ctx.lineWidth = S * .018; ctx.fill(); ctx.stroke();
      const a = P2(0, 1), b = P2(0, -1), g = ctx.createLinearGradient(a[0], a[1], b[0], b[1]); g.addColorStop(0, '#22304f'); g.addColorStop(.55, '#3c6296'); g.addColorStop(1, '#8fb4d6'); Q.polygon(l.edge(-.016), 1); ctx.fillStyle = g; ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = S * .024; Q.polygon([P2(-.5, .06), P2(-.12, .56)]); ctx.stroke(); Q.polygon([P2(-.1, -.1), P2(.12, .2)]); ctx.stroke();
    }
    // stage 0: what shows from behind the head. 1: temples, bridge and lenses. 2: the lens on this side, on top of the beak
    function paintSpecs(G, stage) {
      const { sideList, bridge: u } = G, order = sideList[0].v < sideList[1].v ? sideList : [sideList[1], sideList[0]];
      if (!stage) { if (u.v < .2) paintBridge(G); for (const l of order) if (l.v < .2) paintGlass(G, l); return; }
      if (stage === 2) return cape(step01(.35, .7, order[1].v - order[0].v), () => paintGlass(G, order[1]));
      strokeSpecs(G, () => { for (const l of sideList) { let ab = 0; for (const a of l.paw) { if (a.v < -.02) { ab = 0; continue; } ab ? ctx.lineTo(X(a.q), Y(a.q)) : ctx.moveTo(X(a.q), Y(a.q)); ab = 1; } } });
      cape(step01(-.05, .12, u.v), () => paintBridge(G)); for (const l of order) cape(step01(.02, .16, l.v), () => paintGlass(G, l));
    }
    function measures(p) { // f goes from the tail (−L) to the chest (+L) and on along the curve of the chest; a goes around
      const { B } = R, { med, cad, chestPt, rm, rh, rc } = R.body, T = TORSOS[p.v] || TORSOS.sweater, L = D.L, e = p.e, limit = rc * e * 1.5, an = f => clamp((f - L) / (rc * e), 0, 1.5), rad = f => f > L ? rc * e * cos(an(f)) : (f < 0 ? lerp(rm, rh, clamp(-f / L, 0, 1)) : lerp(rm, rc, clamp(f / L, 0, 1))) * e, centerCol = f => f < 0 ? mix3(med, cad, clamp(-f / L, 0, 1)) : f > L ? addScaled(chestPt, B.f, rc * e * sin(an(f))) : mix3(med, chestPt, clamp(f / L, 0, 1)), a0 = Math.atan2(dot(B.u, SEE), dot(B.s, SEE)), f0 = L * T.extent[R.bi ? 1 : 0];
      const en3 = (f, a, k = 1) => addScaled(centerCol(f), comb(B.s, cos(a), B.u, sin(a)), rad(f) * k), clickDot = (f, a, k = 1) => { const q = en3(f, a, k); return [X(q), Y(q)]; }, arch = (f, k = 1, n = 16) => Array.from({ length: n + 1 }, (_, i) => clickDot(f, a0 - PI / 2 + PI * i / n, k)), ve = (f, a) => { const t = an(f); return dot(comb(comb(B.s, cos(a), B.u, sin(a)), cos(t), B.f, sin(t)), SEE); };
      const zone = (f, g = 1.06, outside = 0) => { const l = arch(f, g), dx = B.f[0] * 3 * S, y0 = B.f[1] * SP - B.f[2] * CP, dy = y0 * 3 * S; if (outside) { const h = Math.hypot(B.f[0], y0) || 1, nx = -y0 / h * outside, ny = B.f[0] / h * outside, p = l[0], q = l[l.length - 1], w = (p[0] - q[0]) * nx + (p[1] - q[1]) * ny > 0 ? 1 : -1; l.unshift([p[0] + nx * w, p[1] + ny * w]); l.push([q[0] - nx * w, q[1] - ny * w]); } const a = l[0], b = l[l.length - 1]; ctx.beginPath(); l.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.lineTo(b[0] + dx, b[1] + dy); ctx.lineTo(a[0] + dx, a[1] + dy); ctx.closePath(); };
      // full loops: only what faces the camera is drawn, so the stripe also continues over the chest
      const NV = 40, turn = [], fv = dot(B.f, SEE); for (let i = 0; i < NV; i++) { const d = comb(B.s, cos(i / NV * TAU), B.u, sin(i / NV * TAU)); turn.push([X(d), Y(d), dot(d, SEE)]); }
      const lap = (f, am, step) => { const t = an(f), ct = cos(t), st = fv * sin(t), n = NV / step, F = am ? [f - am, f + am] : [f], C = F.map(v => { const c = centerCol(v), r = rad(v) * .99; return [X(c), Y(c), r]; }), vis = i => turn[i * step][2] * ct + st > -.06; ctx.beginPath(); let i0 = 0; while (i0 < n && vis(i0)) i0++; let ab = 0; for (let j = 0; j <= n; j++) { const i = (i0 + j) % n; if (!vis(i)) { ab = 0; continue; } const c = C[am ? i % 2 : 0], g = turn[i * step], x = c[0] + g[0] * c[2], y = c[1] + g[1] * c[2]; ab ? ctx.lineTo(x, y) : ctx.moveTo(x, y); ab = 1; } };
      const band = (f, w, c) => { ctx.strokeStyle = c; ctx.lineWidth = S * w; ctx.lineCap = 'butt'; ctx.lineJoin = 'round'; lap(f, 0, 2); ctx.stroke(); }, store = (f, am, w, c) => { ctx.strokeStyle = c; ctx.lineWidth = S * w; ctx.lineCap = 'butt'; ctx.lineJoin = 'miter'; lap(f, am, 1); ctx.stroke(); ctx.lineJoin = ctx.lineCap = 'round'; };
      // front line: where the zipper and the buttons go
      const fr = R.bi ? comb(B.f, cos(D.foot), B.u, -sin(D.foot)) : B.f, front = t => { if (R.bi) { const f = lerp(L * .75, f0, t), n = normalize(addScaled(fr, B.f, -dot(fr, B.f))); return { q: addScaled(centerCol(f), n, rad(f)), n }; } const g = lerp(.35, -1.5, min(1, t * 1.25)), n = comb(B.f, cos(g), B.u, sin(g)); return { q: addScaled(addScaled(chestPt, n, rc * e), B.f, -max(0, t - .8) * L * 2), n }; };
      return { T, L, a0, clickDot, en3, arch, ve, zone, band, store, front, f0, f1: f0 + .1, med, rm, B, rad, centerCol };
    }
    function paintTorso(p) {
      const m = p.m || (p.m = measures(p)), { T, L, a0, clickDot, arch, zone, band, store, front, f0, f1, med, rm, B } = m, line = (l, c, w) => { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); let ab = 0; for (const a of l) { if (dot(a.n, SEE) < -.05) { ab = 0; continue; } ab ? ctx.lineTo(X(a.q), Y(a.q)) : ctx.moveTo(X(a.q), Y(a.q)); ab = 1; } ctx.stroke(); }, closing = Array.from({ length: 13 }, (_, i) => front(i / 12)), thin = max(.6, S * .014), near = S * ctx.getTransform().a > 88;
      alfa(1); ctx.save(); if (!T.suit) { zone(f0); ctx.clip(); } Q.traceTo(p, max(.6, S * .016)); ctx.fillStyle = T.o; ctx.fill(); Q.traceTo(p, 0); ctx.clip(); ctx.fillStyle = T.s; ctx.fill(); ctx.save(); ctx.translate(-S * .03, -S * .05); Q.traceTo(p, 0); ctx.fillStyle = T.c; ctx.fill(); ctx.restore();
      const wrinkles = c => { ctx.strokeStyle = c; ctx.lineWidth = S * .03; for (const [f, a, h] of [[L * .52, .1, .5], [L * .36, .02, .36]]) { const d = dot(B.s, SEE) >= 0, b = d ? a : PI - a, w = d ? 1 : -1; ctx.beginPath(); opened([0, .5, 1].map(k => clickDot(f - k * .1, b + w * h * k))); ctx.stroke(); } };
      const chest = !R.bi && dot(B.f, SEE) > 0; if (p.v === 'sweater') { const z1 = R.bi ? L * .08 : f1 + .17, z2 = L + (R.bi ? .02 : .13); band(z1 - .12, .034, '#ffc94d'); band(z1, .15, '#fff3dc'); band(z1 + .12, .034, '#ffc94d'); if (chest) band(L * .86, .034, '#ffc94d'); store(z1, .034, .034, '#d9485a'); if (chest) { band(z2 + .02, .09, '#fff3dc'); store(z2 + .02, .022, .026, '#d9485a', 26); }
        if (near) { ctx.strokeStyle = 'rgba(8,46,44,.2)'; ctx.lineWidth = max(.5, S * .011); ctx.beginPath(); for (let f = f1 + .03; f < L * 1.05; f += .062) for (let i = 1; i < 19; i++) { const a = a0 - PI / 2 + PI * i / 19, b = clickDot(f - .018, a - .062), c = clickDot(f + .02, a), d = clickDot(f - .018, a + .062); ctx.moveTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); } ctx.stroke(); } wrinkles('rgba(8,52,50,.34)'); }
      else if (p.v === 'tshirt') { for (let f = f0 + .1; f < L + .34; f += .115) band(f, .05, '#2f62ad', 26); wrinkles('rgba(60,50,40,.2)'); }
      else if (p.v === 'puffer') { for (let f = f0 + .15; f < L + .4; f += .15) { band(f - .1, .07, 'rgba(226,214,255,.34)', 24); band(f - .025, .05, 'rgba(46,26,96,.3)', 24); band(f, .018, T.o, 24); } line(closing, '#38236e', S * .05); line(closing, '#d9dee6', S * .026); const t = front(.16); if (dot(t.n, SEE) > .05) { ctx.fillStyle = '#eef2f7'; ctx.strokeStyle = '#6b7686'; ctx.lineWidth = thin; ctx.beginPath(); ctx.roundRect(X(t.q) - S * .022, Y(t.q), S * .044, S * .075, S * .018); ctx.fill(); ctx.stroke(); } }
      else if (p.v === 'raincoat') { for (const f of [-L * .5, L * .02]) band(f, .016, 'rgba(168,123,12,.4)', 24); line(closing, 'rgba(168,123,12,.75)', S * .016); wrinkles('rgba(150,98,6,.28)'); ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = S * .026; for (const [f, a, h] of [[-L * .34, .95, .3], [L * .3, .9, .24]]) { const d = dot(B.s, SEE) >= 0; ctx.beginPath(); opened([0, .5, 1].map(k => clickDot(f + k * .12, d ? a - h * k : PI - a + h * k, .97))); ctx.stroke(); }
        for (const t of R.bi ? [.12, .36, .6, .84] : [.42, .56, .7]) { const b = front(t), k = step01(-.02, .2, dot(b.n, SEE)); if (k < .05) continue; alfa(k); const x = X(b.q) + S * .012, y = Y(b.q); for (const [r, c] of [[.04, '#7a5706'], [.03, '#fff0c0'], [.02, '#f1c752']]) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, S * r, 0, TAU); ctx.fill(); } alfa(1); } }
      else if (T.suit) { for (const [f, w, c] of [[-L * .5, .075, '#ff8b3d'], [-L * .5 - .05, .014, T.o], [-L * .5 + .05, .014, T.o], [L * .1, .016, 'rgba(120,136,156,.6)'], [L * .16, .03, 'rgba(255,255,255,.9)'], [L * .72, .016, 'rgba(120,136,156,.6)'], [-L * .9, .016, 'rgba(120,136,156,.5)']]) band(f, w, c, 28); wrinkles('rgba(90,106,130,.3)');
        for (const s of [-1, 1]) { const n = normalize(comb(B.s, s, B.u, .35)), k = step01(.05, .35, dot(n, SEE)); if (k < .02) continue; alfa(k); const c = Q.decal(med, rm * p.e, n, comb(B.f, 1, B.f, 0), normalize(comb(B.u, 1, B.s, -.35 * s))), o = c.p(0, .05); ctx.fillStyle = '#3f6fc0'; ctx.strokeStyle = '#27478a'; ctx.lineWidth = thin; ctx.beginPath(); ctx.arc(o[0], o[1], S * .07, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#ffd75e'; ctx.beginPath(); for (let i = 0; i < 10; i++) { const g = -PI / 2 + i / 10 * TAU, r = S * (i % 2 ? .019 : .045); ctx.lineTo(o[0] + cos(g) * r, o[1] + sin(g) * r); } ctx.closePath(); ctx.fill(); alfa(1); }
        const t = front(R.bi ? .3 : .52), k = step01(-.05, .25, dot(t.n, SEE)); if (k > .02) { alfa(k); const x = X(t.q), y = Y(t.q), w = S * .13 * (.5 + .5 * abs(dot(B.s, [1, 0, 0]))), h = S * .075; ctx.beginPath(); ctx.roundRect(x - w, y - h, w * 2, h * 2, S * .03); ctx.fillStyle = '#5c6c82'; ctx.fill(); ctx.beginPath(); ctx.roundRect(x - w + S * .014, y - h + S * .012, w * 2 - S * .028, h * 2 - S * .032, S * .022); ctx.fillStyle = '#8596ae'; ctx.fill(); const on = .6 + .4 * sin((op.t || 0) * 4); for (const [i, c] of ['#ff5d5d', '#ffd75e', '#63d68b'].entries()) { ctx.fillStyle = i ? c : `rgba(255,93,93,${on.toFixed(2)})`; ctx.beginPath(); ctx.arc(x + (i - 1) * w * .52, y - h * .3, S * .018, 0, TAU); ctx.fill(); } ctx.fillStyle = '#e8eef6'; ctx.fillRect(x - w * .6, y + h * .2, w * 1.2, S * .016); alfa(1); } }
      volume({ ...p, C: med, r: rm }); ctx.restore(); if (T.suit) return;
      // the bottom edge
      const g = p.v === 'tshirt' ? .045 : p.v === 'raincoat' ? .04 : p.v === 'puffer' ? .07 : .1, a = arch(f0, 1.03), b = arch(f0 + g, 1.03); ctx.lineJoin = 'round'; ctx.beginPath(); a.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); for (let i = b.length - 1; i >= 0; i--) ctx.lineTo(b[i][0], b[i][1]); ctx.closePath(); ctx.strokeStyle = T.o; ctx.lineWidth = max(.6, S * .016) * 2; ctx.stroke(); ctx.fillStyle = T.cuff; ctx.fill();
      if (p.v === 'sweater' || p.v === 'puffer') { ctx.strokeStyle = withAlpha(T.o, .6); ctx.lineWidth = thin; ctx.beginPath(); for (let i = 1; i < a.length - 1; i++) { ctx.moveTo(a[i][0], a[i][1]); ctx.lineTo(b[i][0], b[i][1]); } ctx.stroke(); }
    }
    /* Sleeves that cover part of the paw or the wing: k0 is the stretch where painting starts. */
    function sleeve(p, T, blend) {
      const k0 = p.k0 || 0, upTo = (p.wing ? .62 * (p.k.length + k0) : p.tentacle ? .5 * (p.k.length + k0) : 2.5) - k0; if (upTo < .15) return; const n = Math.ceil(upTo), f = upTo - n + 1, k = p.k.slice(0, n).map(c => [c[0], c[1] * 1.08 + .008, c[2], c[3] * 1.08 + .012]), u = k[n - 1]; u[2] = mix3(u[0], u[2], f); u[3] = lerp(u[1], u[3], f);
      piece({ id: 'paw', isSleeve: 1, wing: 1, c: T.c, o: T.so || T.o, k, a: k[0][0], b: u[2] }, blend ? 2 : 0);
      const x = X(u[2]), y = Y(u[2]), dx = x - X(u[0]), dy = y - Y(u[0]), l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, w = u[3] * S; ctx.lineCap = 'butt'; for (const [q, c, r] of [[.075, T.o, 1.02], [.045, T.sleeve === 1 ? '#2f62ad' : T.cuff, .96]]) { ctx.strokeStyle = c; ctx.lineWidth = S * q; ctx.beginPath(); ctx.moveTo(x - uy * w * r, y + ux * w * r); ctx.quadraticCurveTo(x + ux * w * .5, y + uy * w * .5, x + uy * w * r, y - ux * w * r); ctx.stroke(); } ctx.lineCap = 'round';
    }
    // backpack straps: two loops around the torso
    function paintStraps(p) { const m = measures({ v: 'sweater', e: p.e }), f = R.bi ? D.L * .5 : D.L * .55; alfa(1); m.band(f, .07, p.o, 28); m.band(f, .044, p.c, 28); m.band(f + .008, .01, 'rgba(255,255,255,.5)', 28); }
    function paintBackpack(p) {
      const { q, n, l, arr } = p, e = max(.6, S * .016), whiteOne = p.suit, K = (d, a, b, h, r) => [[addScaled(addScaled(addScaled(q, n, d), l, -b), arr, h), r, addScaled(addScaled(addScaled(q, n, d), l, b), arr, h), r]], bulge = (k, c, o, s) => { const z = { k }; Q.traceTo(z, e); ctx.fillStyle = o; ctx.fill(); ctx.save(); Q.traceTo(z, 0); ctx.fillStyle = s; ctx.fill(); ctx.clip(); ctx.translate(-S * .025, -S * .04); Q.traceTo(z, 0); ctx.fillStyle = c; ctx.fill(); ctx.restore(); }, C = whiteOne ? ['#eef2f7', '#8593a6', '#c5cfdc', '#ff8b3d'] : [p.c, p.o, '#345fa8', '#ffb43d'];
      alfa(1); bulge(p.k, C[0], C[1], C[2]); const ve = dot(n, SEE), inFront = ve > -.1;
      const bol = K(.085, 0, .05, -.045, .072), lid = K(.035, 0, .1, .055, .098); if (inFront) { bulge(lid, whiteOne ? '#ffffff' : '#6fa0ee', C[1], C[0]); bulge(bol, C[3], whiteOne ? '#a34c12' : '#a8690c', whiteOne ? '#e2702a' : '#e8952a'); }
      const lin = (a, b, c, w) => { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(X(a), Y(a)); ctx.lineTo(X(b), Y(b)); ctx.stroke(); }; if (inFront) { const a = addScaled(addScaled(q, n, .155), arr, -.025); lin(addScaled(a, l, -.055), addScaled(a, l, .055), whiteOne ? '#7e3a0c' : '#7a4a06', S * .014); const b = addScaled(addScaled(q, n, .13), arr, .055); lin(addScaled(b, arr, .03), addScaled(b, arr, -.03), whiteOne ? '#8593a6' : '#27478a', S * .03); ctx.fillStyle = '#f4f7fb'; ctx.beginPath(); ctx.arc(X(addScaled(b, arr, -.03)), Y(addScaled(b, arr, -.03)), S * .017, 0, TAU); ctx.fill(); }
    }
    function bowsBowTop(q, l, arr, n) { const P2 = ([x, y, z]) => { const a = addScaled(addScaled(addScaled(q, l, x * 1.3), arr, y * 1.25), n, z); return [X(a), Y(a)]; }; return [...[-1, 1].map(s => [[.02, .03], [.11, .085], [.175, .075], [.165, 0], [.175, -.075], [.11, -.085], [.02, -.03]].map(([x, y]) => P2([x * s, y, -.12 * x]))), [[-.034, .04, .02], [.034, .04, .02], [.038, -.04, .02], [-.038, -.04, .02]].map(P2)]; }
    function paintBowTie(p) { // two satin loops and a knot, over the neck
      const { q, l, arr, n } = p, P2 = (x, y, z = 0) => { const a = addScaled(addScaled(addScaled(q, l, x * 1.3), arr, y * 1.25), n, z); return [X(a), Y(a)]; }, e = max(.6, S * .018); alfa(1); ctx.lineJoin = 'round';
      for (const s of [-1, 1]) { const o = [[.02, .03], [.11, .085], [.175, .075], [.165, 0], [.175, -.075], [.11, -.085], [.02, -.03]].map(([x, y]) => P2(x * s, y, -.12 * x)); ctx.beginPath(); closed(o); ctx.strokeStyle = p.o; ctx.lineWidth = e * 2; ctx.stroke(); const g0 = P2(.02 * s, .07), g1 = P2(.17 * s, -.07), g = ctx.createLinearGradient(g0[0], g0[1], g1[0], g1[1]); g.addColorStop(0, '#a52f86'); g.addColorStop(.4, p.c); g.addColorStop(1, '#8c2370'); ctx.fillStyle = g; ctx.fill(); ctx.save(); ctx.clip(); ctx.fillStyle = 'rgba(255,240,250,.85)'; for (const [x, y] of [[.07, .035], [.07, -.035], [.115, 0], [.15, .045], [.15, -.045]]) { const a = P2(x * s, y, -.12 * x); ctx.beginPath(); ctx.arc(a[0], a[1], S * .0115, 0, TAU); ctx.fill(); } ctx.strokeStyle = 'rgba(80,10,60,.45)'; ctx.lineWidth = S * .014; for (const y of [.026, -.026]) { const a = P2(.03 * s, y * .5), b = P2(.115 * s, y * 1.6, -.014); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); } ctx.restore(); }
      const c = [[-.034, .04], [.034, .04], [.038, -.04], [-.038, -.04]].map(([x, y]) => P2(x, y, .02)); ctx.beginPath(); closed(c); ctx.strokeStyle = p.o; ctx.lineWidth = e * 2; ctx.stroke(); ctx.fillStyle = '#d458ae'; ctx.fill(); const a = P2(-.012, .02, .02), b = P2(-.012, -.012, .02); ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = S * .012; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    }
    function paintJingleBell(p) { const x = X(p.p), y = Y(p.p), r = S * .068; alfa(1); const d = (e, f, dx = 0, dy = 0) => { ctx.fillStyle = f; ctx.beginPath(); ctx.arc(x + dx, y + dy, r + e, 0, TAU); ctx.fill(); }; d(max(.6, S * .02), '#7d4c08'); const g = ctx.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r * 1.05); g.addColorStop(0, '#fff3c0'); g.addColorStop(.35, '#ffcf3e'); g.addColorStop(1, '#c47d10'); d(0, g); ctx.strokeStyle = 'rgba(125,76,8,.6)'; ctx.lineWidth = S * .012; ctx.beginPath(); ctx.moveTo(x - r * .95, y - r * .06); ctx.quadraticCurveTo(x, y + r * .2, x + r * .95, y - r * .06); ctx.stroke(); ctx.fillStyle = '#6b3f05'; ctx.beginPath(); ctx.arc(x, y + r * .38, r * .17, 0, TAU); ctx.fill(); ctx.fillRect(x - r * .06, y + r * .4, r * .12, r * .5); }
    // disc with thickness: the outline of two equal circles, one shifted along n
    function disc(c, n, r, g) { const a = [X(c), Y(c)], d = addScaled(c, n, g), b = [X(d), Y(d)], nx = n[0], ny = n[1] * SP - n[2] * CP, h = Math.hypot(nx, ny), ux = h > .01 ? nx / h : 1, uy = h > .01 ? ny / h : 0, m = r * S * abs(dot(n, SEE)), o = []; for (let i = 0; i <= 10; i++) { const t = i / 10 * PI; o.push([b[0] - uy * r * S * cos(t) + ux * m * sin(t), b[1] + ux * r * S * cos(t) + uy * m * sin(t)]); } for (let i = 10; i <= 20; i++) { const t = i / 10 * PI; o.push([a[0] - uy * r * S * cos(t) + ux * m * sin(t), a[1] + ux * r * S * cos(t) + uy * m * sin(t)]); } return o; }
    function paintCrown(p) { // each side of the headphones: cushion, cap and a light ring
      const { q, n } = p, e = max(.6, S * .018), f = (o, c, l, s) => { ctx.beginPath(); straight(o); ctx.strokeStyle = l; ctx.lineWidth = e * 2; ctx.lineJoin = 'round'; ctx.stroke(); ctx.fillStyle = s; ctx.fill(); ctx.save(); ctx.clip(); ctx.translate(-S * .018, -S * .028); ctx.beginPath(); straight(o); ctx.fillStyle = c; ctx.fill(); ctx.restore(); }; alfa(1); const z = p.tam || 1; f(disc(addScaled(q, n, -.03), n, .148 * z, .06), '#4b5266', '#1d2130', '#343a4c'); f(disc(addScaled(q, n, .03), n, .122 * z, .055), '#ff7d9c', '#8f2545', '#d9466d');
      if (dot(n, SEE) > .06) { for (const [r, c] of [[.088, '#ffd9e2'], [.066, '#ff6f91'], [.03, '#fff3f6']]) { ctx.beginPath(); straight(disc(addScaled(q, n, .085), n, r * z, 0)); ctx.fillStyle = c; ctx.fill(); } }
    }
    /* Helmet: a glass bubble that wraps the whole head, snout and ears included. */
    function dome() {
      const K = R.head.k, a = R.hc, pu = R.A && R.A.beakTip, b = pu || mix3(K[0][2], K[1][2], .5), ra = D.rb, rb = pu ? .05 : K[0][3] + .02, d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), r = max(ra, (d + ra + rb) / 2), c = d > .001 && r > ra ? addScaled(a, normalize(addScaled(b, a, -1)), r - ra) : a, height = { tailless: .03, floppy: .02, droopy: .05, rounded: .05, tiny: .05, long: .11, gills: .12, tufts: .12, tips: .1 }[M.ears] ?? .075; if (R.octopus) return { c: mix3(a, R.head.ma, .5), r: D.rb + .13 }; if (M.eyes) return { c: addScaled(c, R.H.u, .06), r: r + .12 }; return { c: addScaled(c, R.H.u, height * .55), r: r + .06 + height * .62 };
    }
    function glassBehind(V) { const x = X(V.c), y = Y(V.c), r = V.r * S, g = ctx.createLinearGradient(0, y - r, 0, y + r); g.addColorStop(0, '#f4fbff'); g.addColorStop(.5, '#d8ebf6'); g.addColorStop(1, '#a9c9de'); alfa(1); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
    function glassFront(V) {
      const x = X(V.c), y = Y(V.c), r = V.r * S, moon = (a0, a1, r0, w, c) => { ctx.beginPath(); const n = 12; for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n); ctx.lineTo(x + cos(a) * r0 * r, y + sin(a) * r0 * r); } for (let i = n; i >= 0; i--) { const a = lerp(a0, a1, i / n), q = r0 - w * sin(PI * i / n) ** .7; ctx.lineTo(x + cos(a) * q * r, y + sin(a) * q * r); } ctx.closePath(); ctx.fillStyle = c; ctx.fill(); };
      alfa(1); let g = ctx.createRadialGradient(x - r * .12, y - r * .16, r * .5, x, y, r); g.addColorStop(0, 'rgba(170,210,235,0)'); g.addColorStop(.72, 'rgba(150,198,228,.12)'); g.addColorStop(1, 'rgba(84,138,178,.5)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = S * .02; ctx.beginPath(); ctx.arc(x, y, r - S * .018, PI * .92, PI * 1.72); ctx.stroke(); moon(PI * 1.06, PI * 1.42, .88, .15, 'rgba(255,255,255,.82)'); moon(PI * 1.47, PI * 1.55, .86, .08, 'rgba(255,255,255,.8)'); moon(PI * .08, PI * .36, .9, .06, 'rgba(255,255,255,.42)');
    }
    /* ───────────── Details added in version 8 ───────────── */
    // point on the body: f along the back, a around it (0 at the side, π/2 on top) and on which side
    function skin8(p, f, a, s, e = .97) { const L = D.L * 1.02, t = clamp(f / L, -1, 1), n = normalize(comb(p.B.s, s * cos(a), p.B.u, sin(a))), r = t < 0 ? lerp(p.rm, p.rh, -t) : lerp(p.rm, p.rc, t), M2 = f > 0 ? p.Bd : R.octopus ? p.B : p.Bd && R.root ? p.Bt || p.B : p.B; return [addScaled(en(p.O, M2, f * (1 - P.orb * .6), 0, 0), n, r * e), n]; }
    function face8(p, leather) {
      const { hc, H } = p; if (M.eyes && !M.petting) leather(0, -.7, 1.05, .46, col.l);
      if (M.mask === 'sloth') { leather(0, -.04, .92, .74, col.l); for (const s of [-1, 1]) leather(s * .86, .03, .46, .19, col.t, s * -.5); }
      if (M.mask === 'marmoset') { leather(0, .0, .8, .7, col.ca); leather(0, .66, .3, .2, col.l); }
      if (M.beak === 'toucan') { for (const s of [-1, 1]) { leather(s * .84, .06, .5, .52, col.b3); leather(s * .84, .08, .36, .38, col.m); } leather(0, -.72, .8, .5, col.l); for (const s of [-1, 1]) leather(s * .75, -.62, .5, .36, col.l); }
      if (M.cheekPuffs && col.lo) leather(0, .95, .11, .5, col.lo);
      if (M.plates) { leather(0, .86, .66, .46, col.b); leather(0, 1.0, .4, .2, col.bl); }
      if (M.trunk) for (const s of [-1, 1]) leather(s * 1.15, -.35, .5, .3, col.l, s * .4);
      if (M.rosettes) { const m = frameBoxDecal(H, 0, .8), q = Q.decal(hc, D.rb * 1.01, m.n, m.rgt, m.arr), k = step01(-.4, 0, q.vis); if (k > .01) { alfa(k); ctx.fillStyle = col.rs; ctx.beginPath(); for (const [x, y, r] of [[-.12, -.12, .02], [.12, -.12, .02], [-.26, .06, .022], [.26, .06, .022], [0, .08, .024], [-.13, .26, .022], [.13, .26, .022], [-.36, -.16, .017], [.36, -.16, .017], [-.4, .22, .02], [.4, .22, .02]]) { const a = q.p(x, y); ctx.moveTo(a[0] + r * S, a[1]); ctx.arc(a[0], a[1], r * S, 0, TAU); } ctx.fill(); alfa(1); } }
      if (M.petting) for (const s of [-1, 1]) leather(s * .72, -.34, .62, .09, col.b, s * .12);
      if (M.eight) { const m = frameBoxDecal(H, .2, .9), q = Q.decal(p.ma, D.rb * .95, m.n, m.rgt, m.arr); ctx.fillStyle = col.b; for (const [x, y, r] of [[-.35, .3, .16], [.05, .52, .11], [.42, .22, .09], [-.02, .12, .07]]) { Q.polygon(Q.ellipseAt(q, x, y, r, r * .8), 1); alfa(.75); ctx.fill(); } alfa(1); }
      if (p.eye) for (const [c, r] of p.eye) { const k = step01(-.06, .04, dot(addScaled(c, hc, -1), SEE)); if (k < .01) continue; alfa(k * .6); ctx.strokeStyle = col.o; ctx.lineWidth = max(.8, S * .02); ctx.beginPath(); ctx.arc(X(c), Y(c), r * S, 0, TAU); ctx.stroke(); if (M.petting) { alfa(k * .85); ctx.beginPath(); ctx.arc(X(c), Y(c), r * S * .97, 0, TAU); ctx.fillStyle = lerpColor(col.c, col.r || col.l || col.o, .5); ctx.fill(); alfa(k * .5); ctx.beginPath(); ctx.arc(X(c), Y(c), r * S * .76, 0, TAU); ctx.stroke(); } alfa(1); }
    }
    // where each eye goes: on the head or, if they bulge, on its own little ball (and the chameleon moves them separately)
    function eye8(p, s, mx, my) {
      if (!p.eye) return null; const [C, r] = p.eye[s > 0 ? 1 : 0], q = M.eyes; let eyeAng = s * M.eyeS, el = M.eyeE || 0; if (q.loco) { const t = op.t || 0, n = Math.floor(t * .7 + (s > 0 ? .43 : 0)), z = i => frac(sin((n + i) * 12.9898 + s * 4.1) * 43758.5453) - .5, f = smooth(frac(t * .7 + (s > 0 ? .43 : 0)) * 5), k = 1 - clamp(P.alert || op.alert || 0, 0, 1); eyeAng += k * lerp(z(0), z(1), f) * .75 + mx * 4; el += k * lerp(z(20), z(21), f) * .6 + my * 4; }
      const m = frameBoxDecal(p.H, eyeAng, el), c = Q.decal(C, r * 1.02, m.n, m.rgt, m.arr), e = D.rb / r; return { vis: c.vis, p: (x, y) => c.p(x * e, y * e) };
    }
    function drawings8(p) {
      if (M.topline && col.lo && !R.bi) { const l = [], d = []; for (let i = 0; i <= 8; i++) { const f = lerp(.3, -.36, i / 8), w = .13 * (1 - (i / 8) ** 3); l.push(skin8(p, f, PI / 2 - w, 1)[0]); d.unshift(skin8(p, f, PI / 2 + w, 1)[0]); } Q.polygon([...l, ...d].map(q => [X(q), Y(q)]), 1); ctx.fillStyle = col.lo; ctx.fill(); }
      if (M.tummy) { const l = [], d = []; for (let i = 0; i <= 8; i++) { const f = lerp(.34, -.3, i / 8), w = 1.3 * (1 - (i / 8) ** 4 * .45) * (1 - .35 * (1 - i / 8) ** 4); l.push(skin8(p, f, -PI / 2 - w, 1)); d.unshift(skin8(p, f, -PI / 2 + w, 1)); } const k = step01(-.55, -.1, -dot(p.B.u, SEE)); if (k > .01) { alfa(k); Q.polygon([...l, ...d].map(([q, n]) => { const v = dot(n, SEE); return v < 0 ? addScaled(q, SEE, -v * D.rm) : q; }).map(q => [X(q), Y(q)]), 1); ctx.fillStyle = col.l; ctx.fill(); alfa(1); } }
      if (M.stripe) for (const s of [-1, 1]) { // black stripe with a light edge: from the chest to the middle of the back
        if (s * dot(p.B.s, SEE) < -.35) continue; for (const [e, c] of [[.045, col.bl], [0, col.b]]) { const u = [], d = []; for (let i = 0; i <= 10; i++) { const t = i / 10, f = lerp(.36, -.2, t), a = lerp(-.55, 1.05, t ** .9), w = .15 * (1 - t) ** .7 + e * (1 - t * .3); u.push(skin8(p, f + w * .4, a + w * 1.5, s)[0]); d.unshift(skin8(p, f - w * .4, a - w * 1.5, s)[0]); } Q.polygon([...u, ...d].map(q => [X(q), Y(q)]), 1); ctx.fillStyle = c; ctx.fill(); } }
      if (M.rosettes) { // each rosette: a darker center and four fat spots around it
        const o = [], ro = (f, a, s) => { const [q, n] = skin8(p, f, a, s); if (dot(n, SEE) > .08) o.push([q, n, s, a, f]); }; for (const [f, a] of [[-.31, .62], [-.17, .18], [-.13, 1.02], [.02, .56], [.17, .14], [.17, .98], [.3, .58]]) for (const s of [-1, 1]) ro(f, a, s); ro(-.27, PI / 2, 1); ro(.03, PI / 2, 1); ro(.3, PI / 2, 1);
        ctx.fillStyle = col.r2; ctx.beginPath(); for (const [q, n] of o) { const r = S * .062; ctx.moveTo(X(q) + r, Y(q)); ctx.ellipse(X(q), Y(q), r, r * clamp(dot(n, SEE) + .35, .55, 1), 0, 0, TAU); } ctx.fill();
        ctx.fillStyle = col.rs; ctx.beginPath(); for (const [, , s, a, f] of o) for (let i = 0; i < 4; i++) { const g = i / 4 * TAU + f * 11 + .4, v = skin8(p, f + cos(g) * .066, a + sin(g) * .22, s)[0], w = skin8(p, f + cos(g + .5) * .066, a + sin(g + .5) * .22, s)[0]; Q.capsule([v, .021, w, .021], 0); } ctx.fill(); }
      if (M.pouch && P.orb < .4) { const f = dot(R.RR.f, SEE), k = step01(-.05, .22, f), b = R.A.pouch; if (k > .01) { const w = S * .15, x = X(b.c), y = Y(b.c); alfa(k); ctx.fillStyle = lerpColor(col.l, col.c, .35); ctx.beginPath(); ctx.moveTo(x - w, y - S * .015); ctx.quadraticCurveTo(x, y + S * .07, x + w, y - S * .015); ctx.quadraticCurveTo(x + w * .9, y + S * .2, x, y + S * .21); ctx.quadraticCurveTo(x - w * .9, y + S * .2, x - w, y - S * .015); ctx.fill(); lip8(b.c, 1); alfa(1); } }
    }
    function lip8(c, k) { const w = S * .15, x = X(c), y = Y(c); for (const [q, l] of [[col.o, .034], [lerpColor(col.l, '#ffffff', .3), .014]]) { ctx.strokeStyle = q; ctx.lineWidth = S * l; ctx.beginPath(); ctx.moveTo(x - w, y - S * .015); ctx.quadraticCurveTo(x, y + S * .07, x + w, y - S * .015); ctx.stroke(); } void k; }
    function paintYoung(p) { // peeks over the edge of the pouch
      const x = X(p.bo), y = Y(p.bo), w = S * .15; ctx.save(); ctx.beginPath(); ctx.moveTo(x - w * 2, y - S); ctx.lineTo(x + w * 2, y - S); ctx.lineTo(x + w * 2, y - S * .015); ctx.lineTo(x + w, y - S * .015); ctx.quadraticCurveTo(x, y + S * .07, x - w, y - S * .015); ctx.lineTo(x - w * 2, y - S * .015); ctx.closePath(); ctx.clip();
      ctx.fillStyle = INK; Q.traceTo(p, ink * .8); ctx.fill(); Q.traceTo(p, 0); ctx.fillStyle = p.c; ctx.fill(); const g = f => en(p.cc, p.F, f[0], f[1], f[2]), d = (f, r, c) => { const q = g(f); ctx.fillStyle = c; ctx.beginPath(); ctx.arc(X(q), Y(q), S * r, 0, TAU); ctx.fill(); };
      const h = g([.108, 0, -.046]); ctx.fillStyle = col.l; ctx.beginPath(); ctx.ellipse(X(h), Y(h), S * .07, S * .053, 0, 0, TAU); ctx.fill(); d([.155, 0, -.01], .024, col.h); for (const s of [-1, 1]) { d([.1, s * .076, .046], .032, HALO); d([.104, s * .076, .046], .026, INK); d([.108, s * .076 - .01, .057], .0095, '#fff'); d([-.022, s * .094, .17], .019, col.i || col.l); }
      ctx.restore(); lip8(p.bo, 1);
    }
    function detail8(p) { // inside each part's clip
      if (p.vent) { const { pts, ra, d, li, up } = p.vent, n = []; for (let i = 3; i < pts.length - 1; i++) { const t = normalize(addScaled(pts[i + 1], pts[i - 1], -1)); let u = up > .3 ? normalize(comb(addScaled(R.root.f, d, -1.2), 1, [0, 0, 1], -.4)) : [-d[0] * .5, -d[1] * .5, -.8]; u = normalize(addScaled(u, t, -dot(u, t))); const k = dot(u, SEE); if (k < -.1) continue; const q = addScaled(pts[i], u, ra[i] * .62); n.push([X(q), Y(q), ra[i] * S * .36]); } void li; ctx.fillStyle = col.l; ctx.beginPath(); for (const [x, y, r] of n) { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU); } ctx.fill(); }
      if (p.toucan) { const q = p.toucan.map(a => [X(a), Y(a)]), tr = (a, b, w, c, o = 0) => { ctx.strokeStyle = c; ctx.lineWidth = S * w; ctx.lineCap = 'butt'; ctx.beginPath(); ctx.moveTo(q[a][0], q[a][1] + o * S); for (let i = a + 1; i <= b; i++) ctx.lineTo(q[i][0], q[i][1] + o * S * (1 - i * .16)); ctx.stroke(); }; tr(0, 3, .05, col.b3, -.075); ctx.fillStyle = col.b2; ctx.beginPath(); ctx.arc(q[3][0], q[3][1], S * .055, 0, TAU); ctx.fill(); const dx = q[1][0] - q[0][0], dy = q[1][1] - q[0][1], l = Math.hypot(dx, dy) || 1, w = S * .16; if (l > S * .03) { ctx.strokeStyle = col.b2; ctx.lineWidth = S * .03; const x = q[0][0] + dx * .32, y = q[0][1] + dy * .32; ctx.beginPath(); ctx.moveTo(x + dy / l * w, y - dx / l * w); ctx.quadraticCurveTo(x + dx / l * S * .04, y + dy / l * S * .04, x - dy / l * w, y + dx / l * w); ctx.stroke(); } ctx.lineCap = 'round'; }
      if (p.id === 'armor') armor8(p);
      if (p.id === 'tail' && M.rosettes) { ctx.fillStyle = col.rs; ctx.beginPath(); for (let i = 1; i < p.k.length; i += 1) { const a = p.k[i][0], r = S * .02, j = i % 2 ? .4 : -.4, dx = X(p.k[i][2]) - X(a), dy = Y(p.k[i][2]) - Y(a), l = Math.hypot(dx, dy) || 1, x = X(a) - dy / l * j * p.k[i][1] * S, y = Y(a) + dx / l * j * p.k[i][1] * S; ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU); } ctx.fill(); }
      if (p.id === 'tail' && M.plates) { ctx.strokeStyle = col.bo; ctx.lineWidth = max(.7, S * .018); ctx.beginPath(); for (let i = 1; i < p.k.length; i++) { const k = p.k[i], dx = X(k[2]) - X(k[0]), dy = Y(k[2]) - Y(k[0]), l = Math.hypot(dx, dy) || 1, w = k[1] * S * 1.1; ctx.moveTo(X(k[0]) - dy / l * w, Y(k[0]) + dx / l * w); ctx.quadraticCurveTo(X(k[0]) + dx / l * S * .03, Y(k[0]) + dy / l * S * .03, X(k[0]) + dy / l * w, Y(k[0]) - dx / l * w); } ctx.stroke(); }
      if (p.id === 'paw' && M.rosettes && !p.sleeve && !p.boot) { ctx.fillStyle = col.rs; ctx.beginPath(); const lj = p.k0 ? 1 : 0; for (let i = lj; i < Math.min(4, p.k.length - 3); i++) { const k = p.k[i], a = mix3(k[0], k[2], .4), r = S * .018, dx = X(k[2]) - X(k[0]), dy = Y(k[2]) - Y(k[0]), l = Math.hypot(dx, dy) || 1; for (const j of i % 2 ? [-.45, .45] : [0]) { const x = X(a) - dy / l * j * k[1] * S, y = Y(a) + dx / l * j * k[1] * S; ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU); } } ctx.fill(); }
    }
    function armor8(p) {
      const { B } = R, bo = p.orb, a0 = lerp(-.05, -PI / 2 + .02, bo), L = D.L, C = f => { const t = clamp(f / L, -1, 1), r = t < 0 ? lerp(p.k[0][3], p.k[0][1], -t) : lerp(p.k[1][1], p.k[1][3], t); return [mix3(mix3(p.k[0][0], p.k[0][2], 1 + min(0, t)), p.k[1][2], max(0, t)), r]; };
      const arch = (f, w, c) => { let on = false; ctx.beginPath(); const [q, r] = C(f), h = bo > .5 ? f / L * 1.25 : 0; for (let i = 0; i <= 18; i++) { const a = lerp(a0, PI - a0, i / 18), n0 = comb(B.s, cos(a), B.u, sin(a)), n = bo > .5 ? comb(n0, cos(h), B.f, sin(h)) : n0, v = addScaled(q, n, r * .985); if (dot(n, SEE) < .02) { on = false; continue; } on ? ctx.lineTo(X(v), Y(v)) : ctx.moveTo(X(v), Y(v)); on = true; } ctx.strokeStyle = c; ctx.lineWidth = S * w; ctx.stroke(); };
      ctx.lineCap = 'butt'; for (const f of [-.08, -.02, .04, .1]) { arch(f + .014, .026, col.bl); arch(f, .018, p.o); } arch(-.15, .018, p.o); arch(.165, .018, p.o); ctx.lineCap = 'round';
      ctx.fillStyle = col.bl; ctx.beginPath(); for (const [f, l] of [[-.2, [.35, .85, 1.35]], [-.26, [.1, .6, 1.1, 1.57]], [.21, [.35, .85, 1.35]], [.26, [.1, .6, 1.1, 1.57]]]) for (const a of l) for (const s of a > 1.5 ? [1] : [-1, 1]) { const [q, r] = C(f * (L / .24)), n = normalize(comb(comb(B.s, s * cos(a), B.u, sin(a)), 1, B.f, f * 1.2)), v = addScaled(q, n, r * .97); if (dot(n, SEE) < .15) continue; ctx.moveTo(X(v) + S * .017, Y(v)); ctx.arc(X(v), Y(v), S * .017, 0, TAU); } ctx.fill();
    }
    function toes(p) { // two little lines on the tip: they show when the paw faces this way
      const { F, pc, lat, r } = p; if (!pc) return; const k = step01(-.3, .3, dot(F, SEE)); if (k < .03) return; alfa(k * .9); ctx.strokeStyle = p.t ? lerpColor(p.t, p.t > '#8' ? '#5a3a28' : '#f3dcc0', .3) : p.o; ctx.lineWidth = max(.7, S * .02);
      for (const j of [-.34, .34]) { const a = addScaled(addScaled(pc, lat, j * r), F, r * .42), b = addScaled(addScaled(pc, lat, j * 1.1 * r), F, r * .7); a[2] += r * .42; b[2] -= r * .06; ctx.beginPath(); ctx.moveTo(X(a), Y(a)); ctx.lineTo(X(b), Y(b)); ctx.stroke(); } alfa(1);
    }
    function hoof(p) { const n = p.k.length - 2; ctx.beginPath(); for (const k of p.k.slice(n)) Q.capsule([k[0], k[1] * 1.02, k[2], k[3] * 1.06], S * .006); ctx.fillStyle = p.t || col.t; ctx.fill(); }
    function spines(p) { // light strokes that follow the back
      const { B, O } = R; ctx.strokeStyle = col.bl; ctx.lineWidth = max(.7, S * .017);
      for (const [f, a] of [[-.26, .5], [-.26, 1.05], [-.12, .28], [-.12, .78], [-.12, 1.3], [.04, .5], [.04, 1.02], [.16, .3], [.16, .8], [.16, 1.32], [-.02, -.3 * P.orb]]) for (const s of [-1, 1]) { const n = normalize(comb(comb(B.s, s * cos(a), B.u, sin(a)), 1, B.f, f - .1)), k = step01(.12, .5, dot(n, SEE)); if (k < .02) continue; alfa(k * .9); const q = addScaled(en(O, B, f * (1 - P.orb * .5), 0, .05), n, D.rm * 1.02), w = addScaled(addScaled(q, B.f, -.085), n, .03); ctx.beginPath(); ctx.moveTo(X(q), Y(q)); ctx.lineTo(X(w), Y(w)); ctx.stroke(); } alfa(1);
    }
    function shell(p) { // plates stuck to the sphere: one on top, a ring around it and the light edge
      const { B } = R, plate = (a, e, rx, ry, c) => { const n = normalize(comb(comb(B.f, cos(a) * cos(e), B.s, sin(a) * cos(e)), 1, B.u, sin(e))), k = step01(-.08, .28, dot(n, SEE)); if (k < .02) return; const rgt = normalize(comb(B.f, -sin(a), B.s, cos(a))), arr = [rgt[1] * n[2] - rgt[2] * n[1], rgt[2] * n[0] - rgt[0] * n[2], rgt[0] * n[1] - rgt[1] * n[0]], q = Q.decal(p.C, p.r * .99, n, rgt, arr), o = []; for (let i = 0; i < 6; i++) { const g = i / 6 * TAU + PI / 6; o.push(q.p(cos(g) * rx, sin(g) * ry)); } alfa(k); Q.polygon(o, 1); ctx.fillStyle = c; ctx.fill(); ctx.strokeStyle = p.o; ctx.lineWidth = max(.7, S * .02); ctx.stroke(); };
      plate(0, PI / 2, .36, .36, col.bl); for (let i = 0; i < 6; i++) plate(i / 6 * TAU + PI / 6, .72, .36, .36, i % 2 ? col.b : col.bl); for (let i = 0; i < 10; i++) plate(i / 10 * TAU, .04, .3, .24, i % 2 ? col.bl : col.b); alfa(1);
    }
    function body(p) {
      if (R.bi) { // light bib, from the throat to the legs
        const { B } = R, a = D.foot, n = comb(B.f, cos(a), B.u, -sin(a)), arr = comb(B.f, sin(a), B.u, cos(a)), an = M.frac ? 1 : M.legs ? .68 : .8, k = M.bib === 'tall' ? 0 : step01(-.55, -.1, dot(n, SEE)); if (M.bib === 'tall') { const v = Q.decal(p.chestPt, p.rc * .995, n, B.s, arr), q = step01(-.6, -.2, v.vis); if (q > .01) { alfa(q); ctx.fillStyle = col.l; Q.polygon(Q.ellipseAt(v, 0, .12, .98, .92), 1); ctx.fill(); ctx.strokeStyle = col.b; ctx.lineWidth = S * .035; ctx.stroke(); alfa(1); } } if (k > .01) { alfa(k * (1 - R.belly)); ctx.fillStyle = col.l; for (const [c, r, rx, ry, y] of [[p.cad, p.rh, .98 * an, .95 * an, .05], [p.med, p.rm, .94 * an, .9 * an, 0], [p.chestPt, p.rc, .86 * an, .95 * an, .05]]) { Q.polygon(Q.ellipseAt(Q.decal(c, r * .995, n, B.s, arr), 0, y, rx, ry), 1); ctx.fill(); } alfa(1); } drawings8(p); return;
      }
      if (M.eight) return;
      if (M.fur === 'wool') { // drawn curls
        ctx.strokeStyle = col.o; ctx.lineWidth = max(.7, S * .02);
        for (const [q, n] of p.curls) { const k = step01(.15, .6, dot(n, SEE)); if (k < .02) continue; alfa(k); ctx.beginPath(); ctx.arc(X(q), Y(q), S * .062, .4, 3.9); ctx.stroke(); } alfa(1); return;
      }
      if (M.fur === 'forelocks') {
        ctx.strokeStyle = col.o; ctx.lineWidth = max(.7, S * .018);
        for (const [f, a] of [[-.3, .5], [-.12, .95], [.08, .55], [.02, 1.35], [-.34, 1.2], [.2, 1.05], [-.2, .1], [.12, .15]]) for (const s of [-1, 1]) {
          const n = normalize(comb(p.B.s, s * cos(a), p.B.u, sin(a))); const k = step01(.12, .5, dot(n, SEE)); if (k < .02) continue; alfa(k);
          const q = addScaled(en(p.O, p.B, f * (1 - P.orb * .6), 0, 0), n, p.rm * .97), w = addScaled(q, p.B.f, -.075); w[2] -= .012;
          ctx.beginPath(); ctx.moveTo(X(q), Y(q)); ctx.lineTo(X(w), Y(w)); ctx.stroke();
        }
        alfa(1);
      } else { // light belly
        const c = Q.decal(p.chestPt, p.rc, frameBoxDecal(p.Bd, 0, -.62).n, p.Bd.s, frameBoxDecal(p.Bd, 0, -.62).arr); ctx.fillStyle = col.l; alfa(step01(-.75, -.35, c.vis));
        if (c.vis > -.75) { Q.polygon(Q.ellipseAt(c, 0, 0, .72, .85), 1); ctx.fill(); } alfa(1);
        if (M.patches === 'freckles' || M.spikes || M.shell) { ctx.fillStyle = col.o; for (const [f, a] of [[-.22, .7], [.05, 1.1], [-.05, .45], [.2, .7], [-.3, 1.3]]) for (const s of [-1, 1]) { const n = normalize(comb(p.B.s, s * cos(a), p.B.u, sin(a))); const k = step01(.1, .5, dot(n, SEE)); if (k < .02) continue; alfa(k * .55); const q = addScaled(en(p.O, p.B, f, 0, 0), n, p.rm * .9); ctx.beginPath(); ctx.arc(X(q), Y(q), S * .02, 0, TAU); ctx.fill(); } alfa(1); }
      }
      if (col.m1) for (const [f, l, u, rx, ry, c, cc] of [[-.5, .75, .7, .62, .5, 'm1', 'cad'], [-.3, -.8, .6, .55, .6, 'm2', 'cad'], [.1, .5, 1, .5, .42, 'm2', 'med'], [.3, -.7, .8, .5, .5, 'm1', 'med']]) patch(cc === 'cad' ? en(p.O, p.B, -.2, 0, 0) : p.med, p.rm * 1.01, comb(comb(p.B.f, f, p.B.s, l), 1, p.B.u, u), p.B.f, rx, ry, col[c]);
      if (col.r) { ctx.strokeStyle = col.r; ctx.lineWidth = S * .05; for (const f of [-.3, -.12, .06, .22]) for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const n = a => comb(p.B.s, s * cos(a), p.B.u, sin(a)), a0 = .35 + i * .15, m = n(a0 + .07), k = step01(.05, .45, dot(m, SEE)); if (k < .02) continue; alfa(k); const q = a => addScaled(en(p.O, p.B, f * (1 - P.orb * .7), 0, 0), n(a), p.rm * .98), g = q(a0), w = q(a0 + .17); ctx.beginPath(); ctx.moveTo(X(g), Y(g)); ctx.lineTo(X(w), Y(w)); ctx.stroke(); } alfa(1); }
      if (M.spikes) { const c = Q.decal(p.chestPt, p.rc, frameBoxDecal(p.Bd, 0, -.62).n, p.Bd.s, frameBoxDecal(p.Bd, 0, -.62).arr), k = step01(-.4, .1, c.vis); if (k > .01) { alfa(k * .7); ctx.strokeStyle = col.b; ctx.lineWidth = max(.7, S * .022); for (const y of [-.4, -.1, .2, .5]) { Q.polygon([c.p(-.5, y), c.p(0, y - .07), c.p(.5, y)]); ctx.stroke(); } alfa(1); } } drawings8(p);
    }
    function patch(C, r, dir, ref, rx, ry, c) { // spot stuck to a sphere, slightly irregular in shape
      const n = normalize(dir), rgt = normalize([n[1] * ref[2] - n[2] * ref[1], n[2] * ref[0] - n[0] * ref[2], n[0] * ref[1] - n[1] * ref[0]]), arr = [rgt[1] * n[2] - rgt[2] * n[1], rgt[2] * n[0] - rgt[0] * n[2], rgt[0] * n[1] - rgt[1] * n[0]], q = Q.decal(C, r, n, rgt, arr), k = step01(-.6, -.2, q.vis); if (k < .01) return;
      const o = []; for (let i = 0; i < 30; i++) { const a = i / 30 * TAU, w = 1 + .13 * sin(a * 3 + rx * 9) + .07 * sin(a * 5); o.push(q.p(cos(a) * rx * w, sin(a) * ry * w)); } alfa(k); ctx.fillStyle = c; Q.polygon(o, 1); ctx.fill(); alfa(1);
    }
    function whiskers(p) {
      ctx.strokeStyle = INK; ctx.lineWidth = max(.6, S * .013);
      for (const s of [-1, 1]) { const k = step01(-.25, .2, s * dot(p.H.s, SEE) + dot(p.H.f, SEE) * .5); if (k < .02) continue; alfa(k * .75); for (const [u, v] of [[.01, .06], [-.04, -.03]]) { const a = en(p.mouth, p.H, .03, s * D.rs * .82, u), b = en(p.mouth, p.H, -.02, s * (D.rs + .2), u + v + P.ear * .03), q = en(p.mouth, p.H, .03, s * (D.rs + .1), u + v * .3); ctx.beginPath(); ctx.moveTo(X(a), Y(a)); ctx.quadraticCurveTo(X(q), Y(q), X(b), Y(b)); ctx.stroke(); } }
      alfa(1);
    }
    function face(p) {
      const { hc, H, mouth } = p, RB = p.k[0][1], RS = p.k[0][3], mx = clamp(P.mx, -1, 1) * .055, my = clamp(P.my, -1, 1) * .05, joyful = clamp(P.joyful, 0, 1), dizzy = clamp(P.dizzy, 0, 1), kind = M.face, mult = M.eyeR || 1;
      const hm = frameBoxDecal(H, 0, kind === 'broad' ? .16 : 0), h = Q.decal(mouth, RS * 1.02, hm.n, hm.rgt, hm.arr);
      // face patches, under everything else
      const leather = (yaw, el, rx, ry, c, turn = 0) => { const m = frameBoxDecal(H, yaw, el), q = Q.decal(hc, RB * 1.01, m.n, m.rgt, m.arr), k = abs(yaw) > .3 ? step01(-.12, .14, q.vis) : step01(-.55, -.15, q.vis); if (k < .01) return; const g = cos(turn), n = sin(turn), o = []; for (let i = 0; i < 28; i++) { const a = i / 28 * TAU, x = cos(a) * rx, y = sin(a) * ry; o.push(q.p(x * g - y * n, x * n + y * g)); } alfa(k); ctx.fillStyle = c; Q.polygon(o, 1); ctx.fill(); alfa(1); };
      if (op.only && p.eye) for (const [c, r] of p.eye) { const k = step01(-.06, .04, dot(addScaled(c, hc, -1), SEE)); if (k > .01) { alfa(k * .5); ctx.fillStyle = lerpColor(col.c, col.r || col.l || col.o, .5); ctx.beginPath(); ctx.arc(X(c), Y(c), r * S * .8, 0, TAU); ctx.fill(); alfa(1); } }
      if (!op.only) {
      if (M.cheeks) for (const s of [-1, 1]) leather(s * .82, -.42, .62, .44, col.l, s * .35);
      if (M.frac) { for (const s of [-1, 1]) leather(s * .58, -.02, .5, .52, col.l, s * -.3); leather(0, -.5, .8, .42, col.l); if (col.m) for (const s of [-1, 1]) leather(s * 1.12, -.34, .2, .34, col.m, s * .3); }
      if (M.spines) for (const s of [-1, 1]) leather(s * .62, -.3, .5, .42, col.l, s * .3);
      if (M.striped) for (const s of [-1, 1]) { leather(s * 1.22, .12, .2, .05, col.r, s * -.2); leather(s * 1.25, -.12, .19, .05, col.r, s * .1); leather(s * .52, .68, .15, .09, col.l, s * -.2); }
      if (M.mask === 'eyePatches') for (const s of [-1, 1]) leather(s * .74, .13, .34, .44, col.t, s * -.5);
      if (M.mask === 'stripe') { for (const s of [-1, 1]) { leather(s * .8, .52, .5, .2, col.l, s * -.2); leather(s * .84, -.38, .5, .3, col.l, s * .3); leather(s * .74, .12, .52, .3, col.t, s * -.28); } leather(0, .75, .12, .5, col.o); }
      if (col.m1) { leather(.62, .75, .6, .55, col.m1, .4); leather(-.75, .8, .55, .5, col.m2, -.4); }
      if (col.r) for (const x of [-.26, 0, .26]) leather(x, .92, .06, .24, col.r, x * 1.2);
      if (col.f && col.e) leather(0, -.1, .8, .78, col.l); face8(p, leather);
      // snout
      if (kind === 'broad') {
        const k = step01(-.78, -.45, h.vis); if (k > .01) { alfa(k); ctx.fillStyle = col.t; ctx.beginPath(); capsuleDecal(mouth, RS * 1.03, hm, .92, .74, D.sw); ctx.fill(); }
        for (const s of [-1, 1]) { const q = step01(0, .3, dot(frameBoxDecal(H, s * .35, .4).n, SEE)); if (q > .01) { alfa(q); ctx.fillStyle = col.h; Q.polygon(Q.ellipseAt(Q.decal(en(mouth, H, 0, s * D.sw, 0), RS * 1.02, hm.n, hm.rgt, hm.arr), s * .22, .3, .17, .12), 1); ctx.fill(); } }
      } else if (kind === 'snout') {
        const takeOut = clamp((Math.hypot(D.sl, D.su) + RS - RB) / .09, 0, 1), k = step01(lerp(-.26, -.34, takeOut), lerp(-.06, -.2, takeOut), h.vis); if (k > .01) { alfa(k); ctx.fillStyle = col.l; Q.polygon(Q.ellipseAt(Q.decal(mouth, RS * 1.04, H.f, H.s, H.u), 0, -.15, 1.25, 1.15), 1); ctx.fill(); }
        const nm = frameBoxDecal(H, 0, .35), nz = Q.decal(mouth, RS * 1.05, nm.n, H.s, nm.arr), q = step01(-.45, -.1, nz.vis);
        if (q > .01) { alfa(q); ctx.fillStyle = col.h; { const e = M.nose ?? 1; ctx.fillStyle = col.na || col.h; if (e > .05) { M.bigNose ? Q.polygon(Q.ellipseAt(nz, 0, .22, .5, .74), 1) : Q.polygon(Q.ellipseAt(nz, 0, .08, .5 * e, .36 * e), 1); ctx.fill(); } } const b = (M.nose === 0 ? 0 : 1) * step01(.05, .4, nz.vis); if (b > .01) { alfa(b * .7); ctx.fillStyle = '#fff'; Q.polygon(Q.ellipseAt(nz, -.12 * (M.nose || 1), .08 + .14 * (M.nose || 1) + (M.bigNose ? .3 : 0), .12 * (M.nose || 1), .07 * (M.nose || 1)), 1); ctx.fill(); } }
      }
      if (M.nostrils) for (const s of [-1, 1]) { const m = frameBoxDecal(H, s * .3, .5), c = Q.decal(mouth, RS * 1.02, m.n, m.rgt, m.arr), k = step01(0, .3, c.vis); if (k > .01) { alfa(k); ctx.fillStyle = col.o; Q.polygon(Q.ellipseAt(c, 0, 0, .1, .07), 1); ctx.fill(); } }
      // mouth: opens from the closed line
      const bm = frameBoxDecal(H, 0, kind === 'smile' ? .02 : -.2), bo = Q.decal(mouth, RS * 1.03, bm.n, bm.rgt, bm.arr), kb = kind === 'beak' ? 0 : step01(0, .28, bo.vis);
      if (kb > .01) {
        const q = clamp(P.mouth, 0, 1), ab = step01(.02, .22, q); ctx.strokeStyle = kind === 'broad' ? '#24110b' : col.h; ctx.lineWidth = max(.8, S * .02);
        if (ab < .99) {
          alfa(kb * (1 - ab)); const br = kind === 'smile', w = br ? .62 : .27, o = [];
          for (let i = -8; i <= 8; i++) { const k = i / 8; o.push(br ? bo.p(k * w, .16 * k * k - .05) : bo.p(k * w, -.1 - .09 * abs(sin(k * PI)) + abs(k) * .1)); }
          const ge = clamp(P.gesture + (M.smiles || 0) * (1 - clamp(-P.gesture * 1.6, 0, 1)), -1, 1), fg = abs(ge); if (fg > .02) for (let i = -8; i <= 8; i++) { const k = i / 8, wg = br ? .5 : .34, q = bo.p(k * wg, ge > 0 ? -.17 + .17 * k * k : -.02 - .19 * k * k); o[i + 8] = [lerp(o[i + 8][0], q[0], fg), lerp(o[i + 8][1], q[1], fg)]; }
          Q.polygon(o); ctx.stroke(); if (!br) { Q.polygon([bo.p(0, -.08 - .06 * fg), bo.p(0, .12)]); ctx.stroke(); }
        }
        if (ab > .01) {
          alfa(kb * ab); const w = (kind === 'smile' ? .34 : .3) * lerp(.7, 1, ab); ctx.fillStyle = '#7c1f24'; Q.polygon(Q.ellipseAt(bo, 0, -.06, w, .05 + .35 * q), 1); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#f0787c'; Q.polygon(Q.ellipseAt(bo, 0, -.14 - .14 * q, w * .62, .02 + .15 * q), 1); ctx.fill();
          if (kind === 'broad') { ctx.fillStyle = '#fffaf0'; Q.polygon([bo.p(-.12, .06 + .14 * q), bo.p(.12, .06 + .14 * q), bo.p(.1, -.08 + .1 * q), bo.p(-.1, -.08 + .1 * q)], 1); ctx.fill(); }
        }
      }
      if (kb > .01 && P.tongue > .02) { const e = clamp(P.tongue, 0, 1), x = kind === 'smile' ? .2 : .12, y = kind === 'smile' ? -.12 : -.2, o = Q.ellipseAt(bo, x, y - .07 * e, .1 * e, .12 * e); alfa(kb); ctx.fillStyle = '#f0787c'; Q.polygon(o, 1); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = max(.8, S * .02); ctx.stroke(); Q.polygon([bo.p(x, y + .02), bo.p(x, y - .08 * e)]); ctx.strokeStyle = '#b8474f'; ctx.lineWidth = max(.6, S * .014); ctx.stroke(); }
      // cheeks
      for (const s of [-1, 1]) { const m = frameBoxDecal(H, s * .97, -.32), c = Q.decal(hc, RB * 1.01, m.n, m.rgt, m.arr), k = step01(.02, .3, c.vis); if (k > .01) { const rb = clamp(P.blush, 0, 1); alfa(k * lerp(lerp(.42, .75, joyful), .95, rb)); ctx.fillStyle = '#f0705c'; Q.polygon(Q.ellipseAt(c, 0, 0, .2 + .06 * rb, .13 + .04 * rb), 1); ctx.fill(); } }
      }
      // eyes
      for (const s of [-1, 1]) {
        const br = kind === 'smile', m = frameBoxDecal(H, s * (M.eyeS || (kind === 'snout' ? .62 : br ? .88 : .8)), br ? .12 : .22), c = eye8(p, s, mx, my) || Q.decal(hc, RB * 1.02, m.n, m.rgt, m.arr), kv = step01(p.eye ? 0 : .2, p.eye ? .25 : .4, c.vis); if (kv < .01) continue;
        const fright = clamp(P.fright, 0, 1), fe = max(joyful, s > 0 ? clamp(P.wink, 0, 1) : 0), rx = (br ? .18 : .21) * mult * (1 + .16 * fright), ry = (br ? .21 : .26) * mult * (1 + .14 * fright), opens = clamp(P.eye + (op.alert || 0) * .15, 0, 1) * (1 - fe) * lerp(M.eyelid, 1, max(op.alert || 0, fright, P.star)), arch = 1 - step01(.03, .1, opens), odd = clamp(max(P.love, P.star), 0, 1);
        if (arch > .01 && dizzy < .99 && odd < .99) { // closed or smiling: the same line, changing its curve
          alfa(kv * arch * (1 - dizzy) * (1 - odd)); const o = [], cu = lerp(-1, 1, max(fe, P.gesture > .5 && P.eye < .05 ? .0 : 0)); for (let i = -6; i <= 6; i++) o.push(c.p(i / 6 * .24, cu * (.1 - .2 * (i / 6) ** 2))); ctx.strokeStyle = M.mask || col.f && !col.e && col.f < '#8' ? HALO : INK; ctx.lineWidth = max(1, S * .03); Q.polygon(o); ctx.stroke();
        }
        if (arch < .99 && dizzy < .99 && odd < .99) { // the eyelid is cut in screen space: a calm look from any angle
          alfa(kv * (1 - arch) * (1 - dizzy) * (1 - odd)); const e0 = Q.ellipseAt(c, 0, 0, rx, ry), ys = e0.map(q => q[1]), y0 = min(...ys), height = max(...ys) - y0, cx = c.p(0, 0)[0], y = y0 + height * (1 - opens);
          const falls = clamp(H.s[0] * s * 1.6, -1, 1) * step01(1, .8, opens) * (M.eyelid < .9 ? .3 : 0), snip = m => q => [q[0], max(q[1], y + (q[0] - cx) * falls - m)];
          ctx.fillStyle = HALO; Q.polygon(Q.ellipseAt(c, 0, 0, rx + .06 + .03 * fright, ry + .06 + .03 * fright).map(snip(S * .012)), 1); ctx.fill();
          ctx.fillStyle = col.e || lerpColor('#1d0f0a', '#fffdf6', fright); Q.polygon(e0.map(snip(0)), 1); ctx.fill(); if (!col.e && fright < .5) { ctx.fillStyle = 'rgba(158,92,50,.6)'; Q.polygon(Q.ellipseAt(c, mx * .5, -ry * .42 + my * .4, rx * .64, ry * .4).map(snip(0)), 1); ctx.fill(); } if (!col.e && fright > .02) { ctx.strokeStyle = '#1d0f0a'; ctx.lineWidth = max(.8, S * .022) * fright; ctx.stroke(); ctx.fillStyle = '#1d0f0a'; Q.polygon(Q.ellipseAt(c, mx * fright, my * fright, rx * lerp(1, .42, fright), ry * lerp(1, .42, fright)).map(snip(0)), 1); ctx.fill(); } if (col.e) { ctx.fillStyle = '#1d0f0a'; Q.polygon(Q.ellipseAt(c, mx, my, rx * lerp(lerp(.52, .74, op.alert || 0), .3, fright), ry * lerp(.84, .5, fright)).map(snip(0)), 1); ctx.fill(); }
          const q = c.p(-.05 * clamp(H.s[0] * 4, -1, 1) + mx * .9, .06 + my * .9), rr = S * RB * .082 * min(1, c.vis + .35) * step01(.2, .55, opens) * (1 - .45 * fright); if (rr > .2) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(q[0], max(q[1], y + rr * 1.4), rr, 0, TAU); ctx.fill(); const q2 = c.p(.06 * clamp(H.s[0] * 4, -1, 1) + mx * .6, -.1 + my * .5); if (q2[1] > y + rr && opens > .6) { ctx.globalAlpha *= .8; ctx.beginPath(); ctx.arc(q2[0], q2[1], rr * .46, 0, TAU); ctx.fill(); ctx.globalAlpha /= .8; } }
          if (opens < .995) { const k = Math.sqrt(max(0, 1 - (2 * opens - 1) ** 2)), xs = e0.map(q => q[0]), w = (max(...xs) - min(...xs)) / 2 * k + S * .014 * min(1, k * 3); ctx.strokeStyle = INK; ctx.lineWidth = max(1, S * .027) * min(1, k * 3); ctx.beginPath(); ctx.moveTo(cx - w, y - w * falls); ctx.quadraticCurveTo(cx, y - S * .012, cx + w, y + w * falls); ctx.stroke(); }
        }
        const light = M.mask || col.f && !col.e && col.f < '#8' ? HALO : INK;
        if (odd > .01) { // hearts or stars instead of eyes
          alfa(kv * (1 - dizzy)); const e = odd * (1 + .08 * sin((op.t || 0) * 9)), am = P.love >= P.star, o = []; if (am) for (let i = 0; i < 30; i++) { const a = i / 30 * TAU; o.push(c.p(.0185 * 16 * sin(a) ** 3 * e, (.0185 * (13 * cos(a) - 5 * cos(2 * a) - 2 * cos(3 * a) - cos(4 * a)) + .03) * e)); } else for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + PI / 2, r = (i % 2 ? .155 : .33) * e; o.push(c.p(cos(a) * r, sin(a) * r)); }
          ctx.lineJoin = 'round'; Q.polygon(o, 1); ctx.strokeStyle = HALO; ctx.lineWidth = S * .07 * odd; ctx.stroke(); ctx.strokeStyle = INK; ctx.lineWidth = max(1, S * .032) * odd; ctx.stroke(); ctx.fillStyle = am ? '#ef3f56' : '#ffd24a'; ctx.fill(); const q = c.p(-.07 * e, .09 * e); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(q[0], q[1], S * .017 * odd, 0, TAU); ctx.fill();
        }
        { const ce = clamp(P.brow, -1, 1), cz = clamp(P.browZ, 0, 1), k = clamp(abs(ce) * 1.6 + cz * 1.4, 0, 1) * (1 - dizzy); // eyebrows: + anger or effort, − sadness
          if (k > .02) { alfa(kv * k); const o = [], y0 = (M.fur === 'wool' ? .3 : .37) * (mult > 1 ? 1.08 : 1) + .09 * cz - .05 * max(0, ce); for (let i = -4; i <= 4; i++) { const x = i / 4, den = -x * s; o.push(c.p(x * .19, y0 - den * ce * .12 + .035 * (1 - x * x) * (1 - max(0, ce)))); } for (const [w, q] of [[.075, light === INK ? HALO : INK], [.044, light]]) { if (w > .05) alfa(kv * k * .55); else alfa(kv * k); ctx.strokeStyle = q; ctx.lineWidth = max(1.1, S * w); Q.polygon(o); ctx.stroke(); } } }
        if (P.cries > .02) { const k = ((op.t || 0) * .75 + (s > 0 ? .45 : 0)) % 1, q = c.p(s * .1, -.26 - .42 * k), e = S * .06 * clamp(P.cries, 0, 1) * min(1, k * 5) * (1 - k ** 5); if (e > .2) { alfa(kv * min(1, (1 - k) * 4)); drop(q[0], q[1], e); } }
        if (dizzy > .01) { alfa(kv * dizzy); const e = lerp(.5, 1, dizzy); ctx.fillStyle = HALO; Q.polygon(Q.ellipseAt(c, 0, 0, .27 * e, .29 * e), 1); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = max(.8, S * .02); const o = []; for (let i = 0; i <= 26; i++) { const a = i / 26 * TAU * 2 + (op.t || 0) * 7, r = i / 26 * .22 * e; o.push(c.p(cos(a) * r, sin(a) * r)); } Q.polygon(o); ctx.stroke(); }
      }
      alfa(1);
    }
    function drop(x, y, r) { ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(x, y - r * 1.5); ctx.bezierCurveTo(x + r * .4, y - r * .7, x + r, y - r * .2, x + r, y + r * .3); ctx.arc(x, y + r * .3, r, 0, PI); ctx.bezierCurveTo(x - r, y - r * .2, x - r * .4, y - r * .7, x, y - r * 1.5); ctx.closePath(); ctx.strokeStyle = HALO; ctx.lineWidth = S * .06; ctx.stroke(); ctx.strokeStyle = '#2b6fae'; ctx.lineWidth = max(.8, S * .024); ctx.stroke(); ctx.fillStyle = '#7cc4f2'; ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x - r * .3, y + r * .1, r * .26, 0, TAU); ctx.fill(); }
    function capsuleDecal(C, r, m, rx, ry, sw) { // muzzle patch, stretched sideways
      const pts = []; for (const s of [-1, 1]) pts.push(...Q.ellipseAt(Q.decal(en(C, R.H, 0, s * sw, 0), r, m.n, m.rgt, m.arr), 0, 0, rx, ry));
      const h = helmet(pts); h.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath();
    }
    function orange(p) {
      const x = X(p.p), y = Y(p.p), r = p.r * S; ctx.fillStyle = '#ffb04d'; ctx.beginPath(); ctx.ellipse(x - r * .34, y - r * .36, r * .34, r * .24, -.6, 0, TAU); ctx.fill();
      ctx.fillStyle = '#d96a0c'; for (const [a, b] of [[.35, .1], [.05, .45], [-.45, .3], [.5, -.25]]) { ctx.beginPath(); ctx.arc(x + a * r, y + b * r, max(.4, r * .055), 0, TAU); ctx.fill(); }
    }
    function leaf(p) {
      const x = X(p.p), y = Y(p.p) - p.r * S * .88, r = p.r * S; ctx.save(); ctx.translate(x, y); ctx.rotate(-.35 + (op.sway || 0) * 3);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(r * .35, -r * .95, r * 1.25, -r * .55); ctx.quadraticCurveTo(r * .95, r * .2, 0, 0); ctx.closePath();
      ctx.lineWidth = max(1, S * .034) * 2; ctx.strokeStyle = INK; ctx.stroke(); ctx.fillStyle = '#4c9a3f'; ctx.fill(); ctx.lineWidth = max(.5, S * .012); ctx.strokeStyle = '#2f6b2a'; ctx.beginPath(); ctx.moveTo(r * .1, -r * .08); ctx.lineTo(r * .85, -r * .42); ctx.stroke(); ctx.restore();
    }
    /* What comes out in front of the hat: the unicorn's horn, the dragon's horns and bulging eyes. */
    function overHat(G) {
      if (G.s > .4) return; const base = addScaled(G.p, G.N, -.07 * G.e);
      for (const p of R.apend) if (p.id === 'horn') cape(step01(.4, .7, p.front), () => { ctx.fillStyle = INK; Q.traceTo(p, ink * .7); ctx.fill(); piece(p); });
      const oj = (R.head.eye || []).map(([C, r]) => [C, r, step01(0, .025, dot(addScaled(C, base, -1), SEE))]).filter(q => q[2] > .01), E = ACCESSORIES[G.id]; if (!oj.length || !E) return;
      const peek = lookHat(G), v = clamp((op.sway || 0) * 3 - P.gz * .3, -.3, .3), z = S * G.e;
      const filled = oj.filter(q => q[2] > .98), paintOn = l => { // first the outline, only where there is a hat; then the whole eye
        for (const f of E.shape(v, peek)) { ctx.save(); ctx.translate(X(G.p), Y(G.p)); ctx.rotate(G.g); ctx.scale(z, z); f(ctx); ctx.clip(); ctx.scale(1 / z, 1 / z); ctx.rotate(-G.g); ctx.translate(-X(G.p), -Y(G.p)); ctx.fillStyle = INK; for (const [C, r] of l) { ctx.beginPath(); ctx.arc(X(C), Y(C), r * S + ink * .75, 0, TAU); ctx.fill(); } ctx.restore(); }
        ctx.save(); ctx.beginPath(); for (const [C, r] of l) { ctx.moveTo(X(C) + r * S, Y(C)); ctx.arc(X(C), Y(C), r * S, 0, TAU); } ctx.clip(); piece(R.head); ctx.restore(); };
      if (filled.length) paintOn(filled); for (const q of oj) if (q[2] <= .98) cape(q[2], () => paintOn([q]));
      for (const g of LE) paintSpecs(g, 1);
    }
    function lookHat(p) { const gi = q => { const x = q[0], y = q[1] * SP - q[2] * CP, a = cos(p.g), b = sin(p.g); return [x * a + y * b, y * a - x * b, dot(q, SEE)]; }; return { f: gi(R.H.f), s: gi(R.H.s) }; }
    /* Flat accessories. With edge > 0 they paint only the enlarged silhouette (halo and outline). */
    function accessory(p, edge, color) {
      const E = ACCESSORIES[p.id]; if (!E) return; ctx.save(); ctx.translate(X(p.p), Y(p.p)); ctx.rotate(p.g); ctx.scale(S * p.e, S * p.e); const v = clamp((op.sway || 0) * 3 - P.gz * .3, -.3, .3), gi = q => { const x = q[0], y = q[1] * SP - q[2] * CP, a = cos(p.g), b = sin(p.g); return [x * a + y * b, y * a - x * b, dot(q, SEE)]; }, peek = { f: gi(R.H.f), s: gi(R.H.s) }; // where the head is looking, seen from the hat
      if (edge) { ctx.fillStyle = ctx.strokeStyle = color; ctx.lineWidth = edge * 2 / (S * max(.05, p.e)); for (const f of E.shape(v, peek)) { f(ctx); ctx.fill(); ctx.stroke(); } } else E.paintOn(ctx, v, max(.012, 1 / S), peek); ctx.restore();
    }
    // effects
    if (P.sweat > .03) for (const i of [0, 1]) { const k = ((op.t || 0) * .8 + i * .5) % 1, l = R.root.f[0] < 0 ? 1 : -1; alfa(min(1, (1 - k) * 4) * min(1, k * 6) * clamp(P.sweat * 1.5, 0, 1)); drop(X(R.hc) + l * S * (D.rb * .86 + .12 * k + i * .05), Y(R.hc) - S * (.26 - .3 * k + i * .07), S * .055 * clamp(P.sweat * 1.4, 0, 1)); } alfa(1);
    R.strengthFx = op.strengthFx; if (op.fx) effect(ctx, op.fx, op.t || 0, op.u || 0, R, Q, S, M);
    if (op.bones) for (const h of R.bones) {
      const q = h.p.map(p => [X(p), Y(p)]); ctx.strokeStyle = '#fff'; ctx.lineWidth = max(2.4, S * .034); Q.polygon(q); ctx.stroke(); ctx.strokeStyle = h.c; ctx.lineWidth = max(1.3, S * .019); Q.polygon(q); ctx.stroke();
      for (const [x, y] of q) { ctx.beginPath(); ctx.arc(x, y, max(1.6, S * .024), 0, TAU); ctx.fillStyle = '#fff'; ctx.fill(); ctx.stroke(); }
    }
    return R;
  }
  const hex3 = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), lerpColor = (a, b, k) => { if (k <= 0) return a; const p = hex3(a), q = hex3(b); return 'rgb(' + p.map((v, i) => Math.round(lerp(v, q[i], min(1, k)))).join(',') + ')'; };
  const withAlpha = (h, a) => `rgba(${parseInt(h.slice(1, 3), 16)},${parseInt(h.slice(3, 5), 16)},${parseInt(h.slice(5, 7), 16)},${a})`;
  function helmet(p) {
    p.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const c = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), l = [], u = [];
    for (const q of p) { while (l.length > 1 && c(l[l.length - 2], l[l.length - 1], q) <= 0) l.pop(); l.push(q); }
    for (const q of p.reverse()) { while (u.length > 1 && c(u[u.length - 2], u[u.length - 1], q) <= 0) u.pop(); u.push(q); }
    l.pop(); u.pop(); return l.concat(u);
  }
  function waves(ctx, S, t, R, front, fza) {
    ctx.save(); ctx.lineCap = 'round'; ctx.globalAlpha = fza;
    if (front) { const q = abs(R.root.f[0]); ctx.strokeStyle = '#f2fffc'; ctx.lineWidth = max(1.4, S * .055); ctx.beginPath(); ctx.ellipse(R.O[0] * S, 0, S * lerp(.42, .72, q), S * lerp(.22, .13, q), 0, .12, PI - .12); ctx.stroke(); }
    for (let i = 0; i < 3; i++) {
      const k = ((t * .55 + i / 3) % 1), w = S * (.55 + k * .75), h = w * .42; ctx.globalAlpha = (1 - k) * smooth(k * 6) * .75 * fza; ctx.strokeStyle = '#eafffb'; ctx.lineWidth = max(1, S * .03 * (1 - k * .5));
      ctx.beginPath(); ctx.ellipse(R.O[0] * S, S * .03, w, h, 0, front ? .15 : PI + .15, front ? PI - .15 : TAU - .15); ctx.stroke();
    }
    ctx.restore();
  }
  function effect(ctx, fx, t, u, R, Q, S, M, rearward) { // rearward: what goes in the background, before the pet
    if (rearward && fx !== 'puddle' && fx !== 'rainbow' && !BEHIND8.has(fx)) return; if (FX8[fx]) { ctx.save(); ctx.lineJoin = ctx.lineCap = 'round'; FX8[fx]({ c: ctx, S, X: Q.X, Y: Q.Y, R, M, t, u, k: R.strengthFx ?? 1, rearward }); ctx.restore(); return; }
    const { X, Y } = Q, hx = X(R.hc), hy = Y(R.hc), withWidth = (w, f) => { ctx.lineWidth = w; f(); };
    ctx.save(); ctx.lineJoin = ctx.lineCap = 'round'; const fz = R.strengthFx ?? 1; ctx.globalAlpha = fz;
    if (fx === 'zzz') for (let i = 0; i < 3; i++) {
      const k = ((t / 2.7 + i / 3) % 1), s = S * (.07 + .1 * k), x = hx + S * (.32 + .3 * k + .05 * sin(k * 9)), y = hy - S * (.52 + .75 * k); ctx.globalAlpha = fz * min(1, k * 5) * (1 - k ** 3);
      const z = () => { ctx.beginPath(); ctx.moveTo(x - s, y - s); ctx.lineTo(x + s, y - s); ctx.lineTo(x - s, y + s); ctx.lineTo(x + s, y + s); ctx.stroke(); };
      ctx.strokeStyle = HALO; withWidth(S * .12, z); ctx.strokeStyle = INK; withWidth(max(1.2, S * .045), z);
    }
    if (fx === 'hearts') for (let i = 0; i < 3; i++) {
      const k = ((t / 1.95 + i / 3) % 1), s = S * .13 * bounce(k * 4), x = hx + S * ([-.42, .1, .46][i] + .06 * sin(k * 8 + i)), y = hy - S * (.35 + .8 * k); ctx.globalAlpha = fz * min(1, k * 8) * (1 - k ** 4);
      ctx.beginPath(); ctx.moveTo(x, y + s * .85); ctx.bezierCurveTo(x - s * 1.5, y - s * .1, x - s * .75, y - s * 1.15, x, y - s * .35); ctx.bezierCurveTo(x + s * .75, y - s * 1.15, x + s * 1.5, y - s * .1, x, y + s * .85); ctx.closePath();
      ctx.strokeStyle = HALO; withWidth(S * .09, () => ctx.stroke()); ctx.fillStyle = '#ef3f56'; ctx.fill();
    }
    if (fx === 'kiss') { const v = clamp((u - .4) / .5, 0, 1), P1 = R.paws[1]; if (v > 0 && v < 1 && P1) { const d = R.root.f[0] < 0 ? -1 : 1; for (let i = 0; i < 3; i++) { const w = clamp(v * 1.3 - i * .14, 0, 1); if (w <= 0 || w >= 1) continue; const s = S * (.15 - .03 * i) * bounce(min(1, w * 3)), x = hx + d * S * (.42 + .75 * w), y = hy - S * (-.05 + .75 * w - .08 * sin(w * 9 + i)); ctx.globalAlpha = fz * (1 - w ** 4); ctx.beginPath(); ctx.moveTo(x, y + s * .85); ctx.bezierCurveTo(x - s * 1.5, y - s * .1, x - s * .75, y - s * 1.15, x, y - s * .35); ctx.bezierCurveTo(x + s * .75, y - s * 1.15, x + s * 1.5, y - s * .1, x, y + s * .85); ctx.closePath(); ctx.strokeStyle = HALO; withWidth(S * .09, () => ctx.stroke()); ctx.strokeStyle = INK; withWidth(S * .035, () => ctx.stroke()); ctx.fillStyle = '#ef3f56'; ctx.fill(); } } ctx.globalAlpha = fz; }
    if (fx === 'stars') ctx.globalAlpha = fz * plateau(u, .28, .36, .8, .9);
    if (fx === 'stars' && u > .28 && u < .9) for (let i = 0; i < 5; i++) {
      const a = t * 4.2 + i / 5 * TAU, x = hx + cos(a) * S * .46, y = hy - S * .38 + sin(a) * S * .15, r = S * (.085 + .025 * sin(a)); ctx.beginPath();
      for (let j = 0; j < 10; j++) { const q = r * (j % 2 ? .45 : 1), b = j / 10 * TAU - PI / 2 + a * .5; ctx.lineTo(x + cos(b) * q, y + sin(b) * q); } ctx.closePath();
      ctx.strokeStyle = INK; withWidth(max(1.4, S * .05), () => ctx.stroke()); ctx.fillStyle = i % 2 ? '#ffd24a' : ORANGE; ctx.fill();
    }
    if (fx === 'blowBubbles') for (let i = 0; i < 5; i++) {
      const k = (t / 1.7 + i / 5) % 1, x = X(R.mouth) + X(R.H.f) * .22 + S * (.1 * sin(k * 7 + i * 2) + (i - 2) * .05), y = Y(R.mouth) - S * (.05 + 1.05 * k), q = S * (.045 + .02 * (i % 3)) * smooth(k * 5); ctx.globalAlpha = fz * (1 - k ** 5);
      ctx.beginPath(); ctx.arc(x, y, max(.1, q), 0, TAU); ctx.fillStyle = 'rgba(190,240,255,.55)'; ctx.fill(); ctx.strokeStyle = HALO; ctx.lineWidth = max(2, S * .05); ctx.stroke(); ctx.strokeStyle = '#2f8fb3'; ctx.lineWidth = max(1, S * .022); ctx.stroke(); ctx.beginPath(); ctx.arc(x - q * .35, y - q * .35, q * .22, 0, TAU); ctx.fillStyle = '#fff'; ctx.fill();
    }
    if (fx === 'fire') {
      const k = plateau(u, .36, .5, .76, .92); if (k > .02) {
        const a = Math.atan2(Y(R.H.f), X(R.H.f)), pl = max(.45, Math.hypot(X(R.H.f), Y(R.H.f)) / S), x = X(R.mouth) + X(R.H.f) * R.D.rs * .85, y = Y(R.mouth) + Y(R.H.f) * R.D.rs * .85 + S * .05; ctx.translate(x, y); ctx.rotate(a);
        const flame = (L, w, g) => { ctx.beginPath(); ctx.moveTo(0, -w * .3); ctx.bezierCurveTo(L * .3, -w * 1.1, L * .6, -w * .9, L, g); ctx.bezierCurveTo(L * .66, w * .75, L * .3, w * 1.15, 0, w * .3); ctx.closePath(); }, L = S * .72 * k * pl * (1 + .09 * sin(t * 47)), w = S * .17 * k, g = w * .5 * sin(t * 31);
        ctx.strokeStyle = HALO; ctx.lineWidth = S * .1; flame(L, w, g); ctx.stroke(); ctx.strokeStyle = INK; ctx.lineWidth = S * .05; ctx.stroke(); ctx.fillStyle = '#ff6a1f'; ctx.fill(); ctx.fillStyle = '#ffb22e'; flame(L * .72, w * .68, -g * .6); ctx.fill(); ctx.fillStyle = '#fff2b0'; flame(L * .42, w * .4, g * .4); ctx.fill();
      }
    }
    if (fx === 'segments') { // slice of orange that fills up
      const r = S * .27, x = hx, y = hy - S * (R.D.rb + .42) + sin(t * 3) * S * .02, n = 8, filled = (t / 1.6) % 2;
      ctx.translate(x, y); { const e = lerp(.3, 1, bounce(fz)); ctx.scale(e, e); } ctx.fillStyle = HALO; ctx.beginPath(); ctx.arc(0, 0, r + S * .085, 0, TAU); ctx.fill(); ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(0, 0, r + S * .034, 0, TAU); ctx.fill();
      ctx.fillStyle = ORANGE; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill(); ctx.fillStyle = '#ffe9c4'; ctx.beginPath(); ctx.arc(0, 0, r * .86, 0, TAU); ctx.fill();
      for (let i = 0; i < n; i++) { const k = clamp((filled < 1 ? filled : filled - 1) * n - i, 0, 1), a = i / n * TAU - PI / 2, v = filled < 1 ? k : 1 - k; if (v < .02) continue; ctx.fillStyle = '#ff9d2e'; ctx.beginPath(); const m = .1, rr = r * .76 * bounce(v); ctx.moveTo(cos(a + PI / n) * r * .12, sin(a + PI / n) * r * .12); ctx.arc(0, 0, max(.1, rr), a + m, a + TAU / n - m); ctx.closePath(); ctx.fill(); }
    }
    // symbols and weather around the head
    const sideOf = R.root.f[0] < 0 ? -1 : 1, height = hy - S * (R.D.rb + .3), late = 1 + .06 * sin(t * 8), signOf = (tx, x, y, e, g = 0, c = RED_TONE) => { // drawn by hand, no typeface
      ctx.save(); ctx.translate(x, y); ctx.rotate(g); ctx.scale(S * e, S * e); const f = () => { ctx.beginPath(); if (tx === '!') { ctx.moveTo(0, -.2); ctx.lineTo(0, .06); ctx.moveTo(0, .2); ctx.lineTo(0, .2); } else { ctx.moveTo(-.1, -.11); ctx.bezierCurveTo(-.09, -.24, .12, -.24, .11, -.1); ctx.bezierCurveTo(.1, .0, 0, -.01, 0, .08); ctx.moveTo(0, .2); ctx.lineTo(0, .2); } }; for (const [w, k] of [[.24, HALO], [.165, INK], [.1, c]]) { f(); ctx.lineWidth = w; ctx.strokeStyle = k; ctx.stroke(); } ctx.restore(); };
    if (fx === 'puddle') { const w = clamp((u - .08) / .8, 0, 1) * 3, f = w % 1, k = plateau(u, .02, .12, .88, 1), x = X(R.O);
      if (rearward) { const rx = S * .8 * bounce(k), ry = rx * .36; if (rx > 1) for (const [q, c] of [[S * .09, HALO], [S * .035, '#2f7fa8'], [0, '#7cc9e8'], [-S * .16, '#a5dff3']]) { ctx.globalAlpha = fz * min(1, k * 2); ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x, S * .05, max(1, rx + q), max(1, ry + q * .7), 0, 0, TAU); ctx.fill(); } ctx.globalAlpha = 1; }
      else for (let i = 0; i < 12; i++) { const n = Math.floor(w), e = f, on = w > .02 && w < 3 && n >= (i % 2 ? 0 : 0) ? 1 : 0, a = -PI * (.08 + .84 * ((i * 5 % 12) / 11)), v = .75 + .3 * (i % 3), px = x + cos(a) * S * v * e * .95, py = S * .02 + S * (sin(a) * v * 1.5 * e + 1.7 * e * e), g = S * (.05 + .015 * (i % 3)) * (1 - e * .5); if (!on || e > .8 || n < 1 && w < .5 && false) continue; ctx.globalAlpha = fz * k * min(1, (.8 - e) * 5); for (const [q, c] of [[g + S * .02, '#2b6fae'], [g, '#a8e0f5']]) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(px, py, q, 0, TAU); ctx.fill(); } } ctx.globalAlpha = fz; }
    if (fx === 'housefly') { const q = fly(u || 0), k = plateau(u, .02, .08, .84, .92) * fz, x = hx + q[0] * S * .62, y = hy + (q[1] - .55) * S * .62, al = sin(t * 90); if (k > .02) { ctx.save(); ctx.globalAlpha = k; ctx.translate(x, y); ctx.rotate(cos(u * 15) * .3); ctx.scale(S * .8, S * .8); for (const [w, c] of [[.075, HALO], [.03, INK]]) { ctx.strokeStyle = c; ctx.lineWidth = w; for (const s of [-1, 1]) { oval(s * .055, -.045, .05, .024 + .014 * al * s, s * -.6)(ctx); ctx.stroke(); } circ(0, 0, .036)(ctx); ctx.stroke(); } for (const s of [-1, 1]) tint(ctx, oval(s * .055, -.045, .05, .024 + .014 * al * s, s * -.6), '#dff2fb'); tint(ctx, circ(0, 0, .036), '#3b3440'); ctx.restore(); } }
    if (fx === 'spitFx') { const w = (u - .6) / .24; if (w > 0 && w < 1) { const a = X(R.mouth) + X(R.H.f) * .16, b = Y(R.mouth) + Y(R.H.f) * .16; for (let i = 0; i < 4; i++) { const v = w - i * .06; if (v <= 0) continue; const px = a + sideOf * S * (1.35 * v), py = b + S * (.1 - .5 * v + 1.1 * v * v), g = S * (.055 - .01 * i); ctx.globalAlpha = fz * (1 - v ** 6); for (const [q, c] of [[g + S * .04, HALO], [g + S * .018, '#2b6fae'], [g, '#b9e6f7']]) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(px, py, q, 0, TAU); ctx.fill(); } } ctx.globalAlpha = fz; } }
    if (fx === 'roar') { const k = plateau(u, .22, .28, .54, .6) * fz; if (k > .02) for (let i = 0; i < 3; i++) { const w = (t * 2.6 + i / 3) % 1, a = Math.atan2(Y(R.H.f), X(R.H.f)), rr2 = S * (.34 + .62 * w), x = X(R.mouth), y = Y(R.mouth); ctx.globalAlpha = k * (1 - w) * min(1, w * 6); for (const [q, c] of [[.12, HALO], [.055, INK]]) { ctx.strokeStyle = c; ctx.lineWidth = S * q; ctx.beginPath(); for (let j = 0; j <= 14; j++) { const g = a + (j / 14 - .5) * 1.35, m = rr2 * (1 + (j % 2 ? .07 : -.03)); j ? ctx.lineTo(x + cos(g) * m, y + sin(g) * m) : ctx.moveTo(x + cos(g) * m, y + sin(g) * m); } ctx.stroke(); } } ctx.globalAlpha = fz; }
    if (fx === 'rainbow') { const k = plateau(u, .16, .42, .76, .96), x = X(R.O) + sideOf * S * .1, y = S * .02; if (k > .01) { ctx.save(); ctx.globalAlpha = fz * (1 - smooth((u - .8) / .18)); ctx.lineCap = 'butt'; const a0 = sideOf > 0 ? PI * 1.02 : -PI * .02, gi = PI * .96 * smooth(k) * (sideOf > 0 ? 1 : -1); if (rearward) { ctx.strokeStyle = HALO; ctx.lineWidth = S * .6; ctx.beginPath(); ctx.arc(x, y, S * 1.175, a0, a0 + gi, sideOf < 0); ctx.stroke(); ['#ef5b6b', '#ff9d42', '#ffd84d', '#6cc36a', '#4fa8e8', '#9a7be0'].forEach((c, i) => { ctx.strokeStyle = c; ctx.lineWidth = S * .08; ctx.beginPath(); ctx.arc(x, y, S * (1.36 - i * .074), a0, a0 + gi, sideOf < 0); ctx.stroke(); }); } ctx.restore(); if (!rearward) for (let i = 0; i < 4; i++) { const a = PI + (i + .5) / 4 * PI; star4(ctx, x + cos(a) * S * 1.05, y + sin(a) * S * 1.1, .11 * k * max(0, sin(t * 6 + i * 1.9)), i % 2 ? '#fff7cf' : '#ffd84d', S); } } }
    if (fx === 'sneezeFx') { const w = (u - .48) / .26; if (w > 0 && w < 1) { const a = X(R.mouth) + X(R.H.f) * .18, b = Y(R.mouth) + Y(R.H.f) * .18; for (let i = 0; i < 7; i++) { const g = (i / 6 - .5) * 1, v = 1 - (1 - w) ** 2.4, px = a + sideOf * cos(g) * S * (.08 + (.3 + .22 * (i % 3)) * v), py = b + sin(g) * S * .55 * v + S * .05, q = S * (.05 + .09 * w) * (1 - .4 * (i % 2)); ctx.globalAlpha = fz * .85 * (1 - w) ** 1.2; ctx.fillStyle = '#fffaf0'; ctx.beginPath(); ctx.arc(px, py, q, 0, TAU); ctx.fill(); } ctx.globalAlpha = fz; } }
    if (fx === 'exclaim') signOf('!', hx + sideOf * S * .36, height - S * .04, 1.1 * bounce(fz) * late, sideOf * .16);
    if (fx === 'question') { const k = 1 - step01(.52, .6, u || 0); if (k > .02) signOf('?', hx + sideOf * S * .34, height - S * .04, 1.05 * bounce(fz) * k * late, sideOf * .12, BLUE); }
    if (fx === 'dots' || fx === 'idea') { const i = fx === 'idea' ? step01(.64, .7, u) : 0, k = bounce(fz) * (1 - i); if (k > .03) { const x = hx + sideOf * S * .42, y = height; ctx.save(); ctx.translate(x, y); ctx.scale(S * k, S * k); sticker(ctx, max(.026, 1.1 / S), [[c => { c.beginPath(); c.ellipse(0, -.04, .27, .16, 0, 0, TAU); }, HALO], [circ(-sideOf * .19, .17, .045), HALO], [circ(-sideOf * .27, .27, .026), HALO]], c => { for (let j = 0; j < 3; j++) tint(c, circ((j - 1) * .12, -.04 - .035 * max(0, sin(t * 6 - j * .9)), .033), INK); }); ctx.restore(); }
      if (i > .02) { const x = hx + sideOf * S * .3, y = height - S * .08, e = bounce(i) * (1 - smooth((u - .95) / .05)); ctx.save(); ctx.translate(x, y); ctx.scale(S * e * 1.3, S * e * 1.3); SHAPES.bulb(ctx, max(.024, 1 / S)); ctx.restore(); for (let j = 0; j < 5; j++) { const a = -PI + (j + .5) / 5 * PI - .0, r = S * (.32 + .03 * sin(t * 10)) * e; for (const [w, c] of [[.1, HALO], [.045, '#f2a900']]) { ctx.strokeStyle = c; ctx.lineWidth = S * w; ctx.beginPath(); ctx.moveTo(x + cos(a) * r, y - S * .06 + sin(a) * r); ctx.lineTo(x + cos(a) * r * 1.3, y - S * .06 + sin(a) * r * 1.3); ctx.stroke(); } } } }
    if (fx === 'anger') { const e = S * .15 * bounce(fz) * (1 + .12 * sin(t * 11)), x = hx + sideOf * S * .3, y = height + S * .06; for (const [w, c] of [[.15, HALO], [.09, INK], [.05, RED_TONE]]) { ctx.strokeStyle = c; ctx.lineWidth = S * w; for (let i = 0; i < 4; i++) { const a = i * PI / 2 + .3; ctx.beginPath(); ctx.moveTo(x + cos(a - .5) * e, y + sin(a - .5) * e); ctx.quadraticCurveTo(x + cos(a) * e * .28, y + sin(a) * e * .28, x + cos(a + .5) * e, y + sin(a + .5) * e); ctx.stroke(); } } }
    if (fx === 'sparkles') for (let i = 0; i < 5; i++) { const a = -PI + (i + .5) / 5 * PI, k = max(0, sin(t * 4.4 + i * 1.7)); star4(ctx, hx + cos(a) * S * (.62 + .05 * (i % 2)), hy + sin(a) * S * .62 - S * .08, .1 * k * fz, i % 2 ? '#ffd84d' : '#fff7cf', S); }
    if (fx === 'cloud') { const x = hx - sideOf * S * .02, y = height - S * .06 + sin(t * 1.6) * S * .015; for (let i = 0; i < 6; i++) { const k = (t * 1.5 + i * .37) % 1, gx = x + ((i * 7 % 6) - 2.5) * S * .1, gy = y + S * (.12 + .5 * k); ctx.globalAlpha = fz * (1 - k) * min(1, k * 6); for (const [w, c] of [[.075, HALO], [.04, BLUE]]) { ctx.strokeStyle = c; ctx.lineWidth = S * w; ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx - S * .012, gy + S * .075); ctx.stroke(); } } ctx.globalAlpha = fz; ctx.save(); ctx.translate(x, y); const e = S * bounce(fz); ctx.scale(e, e); sticker(ctx, max(.026, 1.1 / S), [[circ(-.2, .02, .12), '#aab8c9'], [circ(0, -.07, .17), '#aab8c9'], [circ(.2, .01, .13), '#aab8c9'], [rr(-.28, 0, .56, .13, .06), '#aab8c9']], c => { tint(c, circ(-.04, -.11, .07), '#c9d4e0'); }); ctx.restore(); }
    if (fx === 'bolts') { const k = plateau(u, .24, .3, .7, .8) * fz; if (k > .02) for (let i = 0; i < 5; i++) { if ((t * 11 + i * 1.3) % 2 > 1.3) continue; const a = -PI * 1.1 + i / 4 * PI * 1.2, r = S * .66, x = X(R.O) * .5 + hx * .5 + cos(a) * r, y = hy * .7 + sin(a) * r * .9; ctx.save(); ctx.translate(x, y); ctx.rotate(a + PI / 2); ctx.scale(S * k * 1.1, S * k * 1.1); sticker(ctx, .026, [[drawStroke([[.03, -.17], [-.08, .02], [-.01, .02], [-.04, .16], [.08, -.03], [.01, -.03]]), '#ffe066']]); ctx.restore(); } }
    if (fx === 'notes') for (let i = 0; i < 3; i++) { const k = (t / 2.1 + i / 3) % 1, x = hx + S * ([-.5, .44, -.2][i] + .08 * sin(k * 9 + i)), y = hy - S * (.2 + .85 * k), e = S * .95 * bounce(k * 4), g = .2 * sin(k * 8 + i); ctx.save(); ctx.globalAlpha = fz * min(1, k * 7) * (1 - k ** 3); ctx.translate(x, y); ctx.rotate(g); ctx.scale(e, e); const f = i === 1 ? [[oval(-.07, .09, .055, .042, -.3), 0], [oval(.09, .06, .055, .042, -.3), 0]] : [[oval(0, .09, .06, .045, -.3), 0]], pal = i === 1 ? [[-.022, .08], [-.022, -.13], [.138, -.16], [.138, .05]] : [[.052, .08], [.052, -.15], [.12, -.07]]; for (const [w, c] of [[.12, HALO], [.045, ['#7a63c9', RED_TONE, BLUE][i]]]) { ctx.strokeStyle = ctx.fillStyle = c; ctx.lineWidth = w; for (const [q] of f) { q(ctx); ctx.fill(); if (w > .1) ctx.stroke(); } drawStroke(pal, 0)(ctx); ctx.stroke(); } ctx.restore(); }
    if (fx === 'confetti') for (let i = 0; i < 22; i++) { const k = clamp((u - .05 - (i % 5) * .02) / .8, 0, 1); if (k <= 0 || k >= 1) continue; const a = -PI / 2 + ((i * 37 % 22) / 22 - .5) * 2.5, v = 1 + (i % 4) * .22, x = hx + cos(a) * S * v * (1 - (1 - k) ** 2.4) * 1.05, y = hy + S * (sin(a) * v * 1.15 * (1 - (1 - k) ** 2.2) + 1.35 * k * k + .1); ctx.save(); ctx.globalAlpha = fz * min(1, (1 - k) * 4); ctx.translate(x, y); ctx.rotate(k * 9 + i); ctx.scale(1, .35 + .65 * abs(cos(k * 14 + i))); ctx.fillStyle = [RED_TONE, '#ffd84d', BLUE, GREEN, '#7a63c9', ORANGE][i % 6]; const e = S * .055; ctx.strokeStyle = HALO; ctx.lineWidth = S * .025; if (i % 3) { ctx.beginPath(); ctx.rect(-e, -e * .6, e * 2, e * 1.2); } else { ctx.beginPath(); ctx.arc(0, 0, e * .8, 0, TAU); } ctx.stroke(); ctx.fill(); ctx.restore(); }
    if (fx === 'spin') { const k = bounce(fz) * (1 - smooth(((u || 0) - .86) / .14)), r = S * .2, x = hx, y = height - S * .1, g = -t * 7; if (k > .02) { ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.rotate(g); for (const [w, c] of [[.17, HALO], [.11, INK], [.065, BLUE]]) { ctx.strokeStyle = c; ctx.lineWidth = S * w; ctx.beginPath(); ctx.arc(0, 0, r, .5, PI * 1.75); ctx.stroke(); ctx.beginPath(); const a = .5, px = cos(a) * r, py = sin(a) * r; ctx.moveTo(px - S * .11, py - S * .015); ctx.lineTo(px, py); ctx.lineTo(px + S * .1, py + S * .05); ctx.stroke(); } ctx.restore(); } }
    if (fx === 'speech') {
      const k = bounce(u / .16) * (1 - smooth((u - .82) / .18)); if (k > .02) {
        const tx = M.shout, f = S * .24; ctx.font = `800 ${f}px "Baloo 2",ui-rounded,"Trebuchet MS",system-ui,sans-serif`; const w = ctx.measureText(tx).width + S * .26, h = S * .38, s = R.H.f[0] < 0 ? -1 : 1;
        ctx.translate(hx + s * S * .62, hy - S * .46); ctx.scale(k, k); ctx.rotate(s * -.05);
        const shape = () => { const x = -w / 2, y = -h, r = h / 2; ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.lineTo(S * .06, 0); ctx.lineTo(-s * S * .1, S * .15); ctx.lineTo(-S * .08, 0); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); };
        shape(); ctx.lineWidth = S * .09; ctx.strokeStyle = INK; ctx.stroke(); ctx.fillStyle = HALO; ctx.fill(); ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(tx, 0, -h / 2 + f * .05);
      }
    }
    ctx.restore();
  }
  // draws a single frame (for previews, sprite sheets, etc.)
  function draw(ctx, o) {
    if (o.head === 'seasonal' || o.clothes === 'seasonal' || SEASONS_OF[o.clothes]) o = { ...o, ...dress(o) }; const M = babyOf(o.pet, o.age), c = CLIPS[o.clip] || CLIPS.idle, t = o.t || 0, u = c.loop ? (t / c.d) % 1 : clamp(t / c.d, 0, 1);
    const k = o.clip in CLIPS ? o.clip : 'idle'; let po = poseFor(M.body, k, t, M, o.datum); if (c.hand && cos(o.yaw) > 0) po = otherHand(po); if (o.de) { const a = poseFor(M.body, o.de.clip, o.de.t, M), e = o.de.k; for (const q in po) if (typeof po[q] === 'number' && typeof a[q] === 'number') po[q] = lerp(a[q], po[q], e); } // o.de: comes from another animation and blends with this one
    po.phase8 = t; if (o.addScaled) for (const q in o.addScaled) po[q] += o.addScaled[q]; // o.addScaled: an adjustment on top of the pose, for example to look at a point
    return paintAll(ctx, { ...o, S: o.S * (M.scaleOf || 1), pose: po, t, u, fx: o.effects === false ? null : c.fx, ob: c.ob && o.effects !== false ? { id: c.ob, u, t, k: 1, datum: o.datum } : null, sideOf: k === 'dizzy' && cos(o.yaw) > 0 ? -1 : 1 });
  }

  // portrait: the pet framed in a box. de = 'head' (close up, for hats and glasses) or 'body' (all of it)
  function portrait(ctx, o, x, y, w, h, de) {
    o = { clip: 'sit', t: .2, yaw: de !== 'head' ? 1.12 : o.pet === 'anteater' ? .55 : o.pet === 'toucan' ? .95 : 1.3, shadow: false, ...o }; const M = babyOf(o.pet, o.age), D = M.body, ec = M.scaleOf || 1, c = CLIPS[o.clip], R = build(M, Object.values(M.colors)[0], poseFor(D, o.clip, o.t, M), o.yaw, 1), px = p => p[0], py = p => p[1] * SP - p[2] * CP, near = de === 'head'; void c;
    let S, dx, dy; if (near) { const tall = /chef|wool|christmas|party|cowboy/.test(o.head || ''), withWidth = o.head && o.head !== 'none' && o.head !== 'headphones'; S = min(w * .29 / D.rb, h * .3 / D.rb, w * .98) * (tall ? .88 : 1) * (M.trunk ? .58 : M.beak === 'toucan' ? .84 : M.eight ? (withWidth ? .74 : .84) : M.petting && /sunglasses|glasses|headphones/.test((o.clothes || '') + (o.head || '')) ? .86 : M.eyes && !M.petting ? .92 : 1); dx = x + w * (M.trunk ? .3 : M.beak === 'toucan' ? .42 : .5) - px(R.hc) * S; dy = y + h * (o.height ?? (M.eight ? (withWidth ? .74 : .64) : tall ? .72 : .66)) * (M.trunk ? .84 : M.eight ? 1.04 : 1) - py(R.hc) * S; } else { const ar = py(R.hc) - D.rb * (M.ears === 'long' ? 1.9 : 1.35), ab = .2, iz = min(px(R.hc) - D.rb, px(R.root ? [0, 0, 0] : [0, 0, 0]) - D.L), de2 = max(px(R.hc) + D.rb, D.L); S = min(w * .92 / (de2 - iz), h * .92 / (ab - ar)) * (/helmet/.test(o.clothes || '') ? .84 : 1); if (o.S) S = min(S, o.S); dx = x + w * .5 - (iz + de2) / 2 * S; dy = y + h * .96 - ab * S; }
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); ctx.translate(dx, dy); draw(ctx, { ...o, S: S / ec }); ctx.restore();
  }

  /* ───────────── Video to share ─────────────
   * videoScene draws instant t; video records it live and returns an mp4 Blob (or webm if the browser cannot). */
  const SECONDS = 8;
  function videoScene(x, L, t, o = {}) {
    const M = PETS[o.pet] || PETS.capybara, two = o.friend && PETS[o.friend], N = PETS[o.friend] || M, F = o.glyph || '"Baloo 2",ui-rounded,"Trebuchet MS",sans-serif', dark = lerpColor(M.background, INK, .16), light = lerpColor(M.background, '#fffaf0', .34), ground = L * .79, hopY = u => u <= 0 ? 0 : u >= 1 ? 1 : 1 - Math.pow(1 - u, 3) * cos(u * 5.2);
    x.save(); x.globalAlpha = 1; x.fillStyle = M.background; x.fillRect(0, 0, L, L); x.fillStyle = light; x.beginPath(); x.arc(L * .5, L * .57, L * .37 * (.9 + .1 * hopY(t / .8)), 0, TAU); x.fill(); x.fillStyle = dark; x.beginPath(); x.ellipse(L * .5, L * 1.42, L * 1.1, L * .74, 0, 0, TAU); x.fill();
    const actor = (m, extra, S, X, behind, plan) => { // plan: [clip, start, turn]
      const v = 4.86 * S, D = X + S * .7, t1 = D / v, tt = t - behind; if (tt < 0) return; let i = 0; const l = [['trot', 0, .1], ...plan.map(p => [p[0], t1 + p[1], p[2]])]; while (i < l.length - 1 && tt >= l[i + 1][1]) i++;
      const [c, a, g] = l[i], pr = l[max(0, i - 1)], k = i ? step01(0, .24, tt - a) : 1, px = X - max(0, t1 - tt) * v, yaw = lerp(pr[2], g, i ? step01(0, .4, tt - a) : 1), K = CLIPS[c]; if (i === 0) for (let h = 1; h < 7; h++) { /* little footprints it leaves behind */ const hx = px - h * S * .62; if (hx < 0) break; x.globalAlpha = .22 * (1 - h / 7); x.fillStyle = INK; x.beginPath(); x.ellipse(hx, ground + (h % 2 ? 1 : -1) * S * .05, S * .085, S * .05, 0, 0, TAU); x.fill(); x.globalAlpha = 1; }
      x.save(); x.translate(px, ground); draw(x, { ...extra, pet: m, clip: c, t: K.loop ? tt - a : min(tt - a, K.d - .001), yaw: yaw * PI, S, de: k < 1 ? { clip: pr[0], t: a - pr[1], k } : null }); x.restore();
    };
    const man = M.quirk, dm = min(CLIPS[man].d, 2.7), tall = q => q === 'alpaca' || q === 'unicorn' ? .84 : 1, clothes = { head: o.head, clothes: o.clothes, age: o.age, date: o.date };
    if (two) actor(o.friend, { head: o.head === 'seasonal' ? 'seasonal' : null, clothes: o.clothes === 'seasonal' ? 'seasonal' : 'none', age: o.friendAge }, L * .212 * tall(o.friend), L * .3, .55, [['sit', 0, .34], ['greet', 1.1, .34], ['sit', 2.7, .3], [N.quirk === man ? 'happy' : 'celebrate', 1.9 + dm, .34], ['sit', 3.9 + dm, .3]]);
    actor(M === PETS.capybara && !PETS[o.pet] ? 'capybara' : o.pet, { color: o.color, ...clothes }, L * (two ? .222 : .275) * tall(o.pet), L * (two ? .67 : .48), 0, [['sit', 0, .36], ['greet', .45, .34], [man, 2.05, CLIPS[man].viewOf || .3], ['sit', 2.05 + dm, .34], ['kiss', 2.45 + dm, .38], ['happy', 4.85 + dm, .34]]);
    const nom = o.name || M.name, txt = (s, y, z, weight, c, k, max) => { if (k <= .001) return; let p = z; x.font = `${weight} ${p}px ${F}`; while (x.measureText(s).width > max && p > 20) { p -= 2; x.font = `${weight} ${p}px ${F}`; } x.save(); x.translate(L / 2, y); x.scale(k, k); x.fillStyle = c; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(s, 0, 0); x.restore(); };
    txt(nom, L * .135, L * .125, 800, INK, hopY((t - 1.15) / .6), L * .86); const k2 = hopY((t - 3) / .5); if (k2 > .001) { const s = tr('Quirk: ') + CLIPS[man].n.toLowerCase(), z = L * .042; x.font = `700 ${z}px ${F}`; const w = x.measureText(s).width + L * .07, y = L * .925; x.save(); x.translate(L / 2, y); x.scale(k2, k2); x.fillStyle = INK; x.beginPath(); x.roundRect(-w / 2, -L * .038, w, L * .076, L * .038); x.fill(); x.restore(); txt(s, y + L * .003, z, 700, '#fffaf0', k2, w); }
    x.restore();
  }
  const typeVideo = () => typeof MediaRecorder !== 'undefined' && typeof HTMLCanvasElement !== 'undefined' && 'captureStream' in HTMLCanvasElement.prototype && ['video/mp4;codecs=avc1.640028', 'video/mp4;codecs=avc1.42E028', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t)) || '';
  async function video(o = {}) {
    const L = o.sideOf || 1080, seg = o.seconds || SECONDS, c = document.createElement('canvas'); c.width = c.height = L; const x = c.getContext('2d', { alpha: false });
    const kind = typeVideo(); if (!kind) throw new Error(tr('This browser cannot record video.')); videoScene(x, L, 0, o);
    const s = c.captureStream(30), g = new MediaRecorder(s, { mimeType: kind, videoBitsPerSecond: 7e6 }), parts = []; g.ondataavailable = e => { if (e.data && e.data.size) parts.push(e.data); };
    return new Promise((si, no) => {
      let finish = false; const done = () => { s.getTracks().forEach(q => q.stop()); if (o.snip && o.snip()) return no(new Error('cancelled')); const b = new Blob(parts, { type: kind.split(';')[0] }); b.extension = kind.includes('mp4') ? 'mp4' : 'webm'; b.size > 2000 ? si(b) : no(new Error(tr('The video did not come out.'))); }; g.onstop = done; g.onerror = e => no(e.error || new Error(tr('The video did not come out.')));
      g.start(500); const t0 = performance.now(); let ult = -1; const step = ms => { if (finish) return; const t = (ms - t0) / 1000; if (t >= seg || o.snip && o.snip()) { finish = true; setTimeout(() => g.state !== 'inactive' && g.stop(), 120); return; } const n = Math.floor(max(0, t) * 30); if (n !== ult) { ult = n; videoScene(x, L, n / 30, o); if (o.progress) o.progress(t / seg, c); } requestAnimationFrame(step); }; requestAnimationFrame(step);
    });
  }

  /* ───────────── Sound (synthesized) ───────────── */
  function makeSound(op) {
    let ac = null;
    const note = (f0, f1, dur, vol, kind = 'sine', en = 0) => {
      const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + en; o.type = kind; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(max(.0002, vol * 1.4 * op.volume), t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur + .02);
    };
    return (q, m) => {
      try {
        ac = ac || new (global.AudioContext || global.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume();
        if (q === 'bounceSnd') note(230, 95, .09, .16 * clamp(+m || .5, .15, 1), 'triangle');
        if (q === 'throw') note(260, 720, .2, .08);
        if (q === 'tac') note(520, 210, .07, .12, 'triangle');
        if (q === 'yell') for (const [a, b, d, w, en] of (PETS[m] || PETS.capybara).voice) note(a * (op.pitchUp || 1), b * (op.pitchUp || 1), d, w === 'sine' ? .15 : .1, w, en);
        if (q === 'blowBubbles') for (let i = 0; i < 5; i++) note(260 + i * 60, 640 + i * 80, .09, .09, 'sine', .3 + i * .36);
        if (q === 'littleFlame') note(240, 70, .7, .12, 'sawtooth', .65);
        if (q === 'jump') note(420, 880, .16, .12);
        if (q === 'shakeNo') { note(330, 300, .1, .12, 'triangle'); note(270, 230, .14, .12, 'triangle', .13); }
        if (q === 'dizzy') { note(980, 180, .9, .1); }
        if (q === 'cuddles') for (let i = 0; i < 6; i++) note(95, 78, .16, .16, 'triangle', i * .19);
        if (q === 'toss') { for (let i = 0; i < 5; i++) note(1500 + i * 130, 700, .04, .035, 'triangle', .1 + i * .11); note(300, 760, .24, .07, 'sine', 1.02); note(190, 80, .12, .2, 'triangle', 1.58); }
        if (q === 'emptyTrash') for (let i = 0; i < 7; i++) note(420 - i * 22, 130, .06, .1, 'triangle', .6 + i * .12);
        if (q === 'create') [523, 659, 784, 1047].forEach((f, i) => note(f, f, .16, .1, 'sine', .28 + i * .08));
        if (q === 'receive') { note(1100, 420, 1.1, .05, 'sine', .15); note(170, 80, .14, .2, 'triangle', 1.34); note(784, 784, .14, .09, 'sine', 1.6); note(1047, 1047, .2, .09, 'sine', 1.72); }
        if (q === 'copy') { note(700, 700, .06, .1, 'triangle', .38); note(1050, 1050, .1, .1, 'triangle', .48); }
        if (q === 'cut') for (let i = 0; i < 3; i++) note(2300, 1500, .05, .045, 'triangle', .3 + i * .27);
        if (q === 'paste') { note(240, 80, .12, .22, 'triangle', .52); note(880, 880, .1, .07, 'sine', .72); }
        if (q === 'undo') [880, 740, 587].forEach((f, i) => note(f, f * .9, .13, .09, 'triangle', .1 + i * .13));
        if (q === 'save') { note(587, 587, .12, .1, 'sine', .55); note(880, 880, .22, .1, 'sine', .68); }
        if (q === 'photo') { note(1800, 900, .03, .12, 'triangle', .83); note(1200, 600, .05, .1, 'triangle', .9); }
        if (q === 'plugIn') { note(120, 940, .5, .09, 'sawtooth', .46); note(988, 988, .1, .09, 'sine', 1.34); note(1318, 1318, .2, .09, 'sine', 1.45); }
        if (q === 'tired') { note(330, 294, .22, .1, 'triangle', .3); note(262, 196, .5, .1, 'triangle', .6); }
        if (q === 'celebrate') [523, 659, 784, 1047, 784, 1047].forEach((f, i) => note(f, f, .13, .1, 'triangle', .08 + i * .12));
        if (q === 'getScared') note(380, 1500, .16, .14, 'triangle', .04);
        if (q === 'think') note(1175, 1568, .22, .1, 'sine', 2.15);
        if (q === 'usb') { note(740, 740, .1, .08, 'sine', 1.26); note(988, 988, .16, .08, 'sine', 1.38); }
        if (q === 'greet') { note(660, 880, .12, .08, 'sine', .2); note(880, 1100, .14, .08, 'sine', .36); }
        if (q === 'eat') for (let i = 0; i < 9; i++) note(260 + (i * 37 % 90), 120, .045, .08, 'triangle', .55 + i * .22);
        if (q === 'roarOut') { note(95, 150, .4, .1, 'sawtooth', .1); note(210, 70, .95, .16, 'sawtooth', .58); note(140, 60, .9, .12, 'square', .6); }
        if (q === 'spit') { note(900, 200, .07, .12, 'triangle', 1.52); note(300, 120, .08, .08, 'sine', 1.56); }
        if (q === 'puddle') for (let i = 0; i < 3; i++) note(420, 110, .14, .12, 'sine', .2 + i * .61);
        if (q === 'sneeze') { note(320, 620, .34, .05, 'triangle', .5); note(1500, 260, .16, .14, 'sawtooth', .95); }
        if (q === 'rainbow') [659, 784, 988, 1175, 1318].forEach((f, i) => note(f, f, .22, .07, 'sine', .3 + i * .13));
        if (q === 'flap') for (let i = 0; i < 9; i++) note(210, 120, .05, .07, 'triangle', .4 + i * .15);
        if (q === 'coffee') { note(330, 250, .3, .06, 'sine', 1.2); note(523, 659, .3, .07, 'sine', 2.3); }
        if (q === 'water') { note(340, 90, .16, .12); note(700, 260, .1, .06, 'sine', .06); }
      } catch (e) { /* no audio */ }
    };
  }

  /* ───────────── Movement ───────────── */
  const ANG = { pitch: 1, yaw: 1, roll: 1 };
  /* Changing animation does not blend with a snapshot of the previous one: the difference is stored
   * (with its velocity) and left to die out. The new one is already running and there is never a jerk. */
  function makeInertia() {
    let ult = null, ant = null, dtA = 1 / 60; const off = {}, vel = {};
    return {
      leap(meta, turn) { // turn: which way it was rolling, to finish the roll instead of undoing it
        if (!ult) return; for (const k in meta) { let d = ult[k] - meta[k], v = ant ? ult[k] - ant[k] : 0; if (ANG[k]) { d = angle(d); v = angle(v); if (k === 'pitch' && turn && d * turn > .5) d -= turn * TAU; } off[k] = d; vel[k] = clamp(v / dtA, -7, 7); } },
      step(meta, dt, w) { const o = {}, e = Math.exp(-w * dt); for (const k in meta) { const x = off[k] || 0, v = vel[k] || 0, n = v + w * x; off[k] = (x + n * dt) * e; vel[k] = (v - n * w * dt) * e; o[k] = meta[k] + off[k]; } ant = ult; ult = o; dtA = dt || dtA; return o; }
    };
  }
  // spring: am = 1 lands exactly, am < 1 overshoots and comes back
  const springTo = (x, v, meta, w, am, dt) => { const n = max(1, Math.ceil(dt * w / .35)), h = dt / n; for (let i = 0; i < n; i++) { v += ((meta - x) * w * w - 2 * am * w * v) * h; x += v * h; } return [x, v]; };

  /* ───────────── Cursor ───────────── */
  const DEF = { dust: true, pet: 'capybara', color: null, head: null, clothes: '', age: null, grow: false, friend: null, tricks: null, birthday: false, size: 88, speed: 1, colorAt: null, sound: false, volume: .7, breaks: 0, clickDot: true, rest: true, reaction: true, events: true, footprints: true, water: null, touchToo: false, hidePointer: true, onChange: null, onTouch: null, external: false };
  const CLICK = 'a[href],button,summary,label,select,[role=button],[role=link],[role=tab],[onclick],input[type=button],input[type=submit],input[type=reset],input[type=checkbox],input[type=radio],input[type=range],input[type=color],[data-pet-click]';
  const TEXT = 'textarea,[contenteditable=""],[contenteditable=true],input:not([type]),input[type=text],input[type=search],input[type=email],input[type=url],input[type=tel],input[type=password],input[type=number]';
  const FOOTPRINT = '<svg width="26" height="26" viewBox="-13 -13 26 26"><g fill="#2b1912" stroke="#fff8ea" stroke-width="2.4" paint-order="stroke"><ellipse cy="4" rx="5.6" ry="4.8"/><circle cx="-6.6" cy="-2" r="2.3"/><circle cx="-2.4" cy="-5.8" r="2.4"/><circle cx="2.4" cy="-5.8" r="2.4"/><circle cx="6.6" cy="-2" r="2.3"/></g></svg>';

  function PetCursor(options) {
    if (PetCursor.current && !(options && options.child)) PetCursor.current.destroy();
    const op = { ...DEF, ...options }, doc = document, root = doc.documentElement, thin = global.matchMedia('(hover:hover) and (pointer:fine)').matches;
    const calm = global.matchMedia('(prefers-reduced-motion: reduce)');
    if (!thin && !op.touchToo && !op.external) return PetCursor.current = { active: false, play() { }, loading() { }, event() { }, ball() { }, update() { }, ir() { }, holdUp() { }, rollOver() { }, release() { }, destroy() { }, options: op };
    const box = doc.createElement('div'), canvasEl = doc.createElement('canvas'), clickDot = doc.createElement('div'), est = doc.createElement('style');
    box.setAttribute('aria-hidden', 'true'); box.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483647;overflow:hidden;contain:strict';
    canvasEl.style.cssText = 'position:absolute;left:0;top:0;will-change:transform;z-index:1'; clickDot.className = 'mc-clickDot';
    est.textContent = `.mc-on,.mc-on *{cursor:none!important}.mc-clickDot{position:absolute;z-index:3;left:0;top:0;width:0;height:0;will-change:transform;opacity:0;transition:opacity .2s}.mc-clickDot::before{content:"";position:absolute;box-sizing:border-box;width:12px;height:12px;margin:-6px;border-radius:50%;background:${INK};border:2.5px solid ${HALO};box-shadow:0 1px 4px rgba(0,0,0,.35);transition:width .16s,height .16s,margin .16s,background .16s,border-radius .16s,scale .12s}.mc-clickDot[data-m=click]::before{width:20px;height:20px;margin:-10px;background:${ORANGE}}.mc-clickDot[data-m=text]::before{width:7px;height:26px;margin:-13px -3.5px;border-radius:4px}.mc-clickDot[data-a]::before{scale:.7}.mc-footprint{position:absolute;width:26px;height:26px;margin:-13px}`;
    doc.head.append(est); box.append(canvasEl, clickDot); doc.body.append(box);
    const ctx = canvasEl.getContext('2d'), playSound = makeSound(op), inertia = makeInertia(), feet = makeFeet();
    let S, S0, W, A, B0, dpr;
    const E = {
      x: innerWidth / 2, y: innerHeight / 2, vx: 0, vy: 0, pvx: 0, pvy: 0, gvx: 0, gvy: 0, mv: 0, panting: 0, skid: 0, mx: innerWidth / 2, my: innerHeight / 2, seen: false, yaw: 2.6, wy: 0, clip: 'idle', t: 0, single: null, forced: null, script: null, idleSince: performance.now(),
      phase: 0, a: 0, r: 0, gi: 0, ang: 0, vr: 0, wheel: false, charge: 0, pointerDown: false, dragging: false, water: false, ag: 0, wet: false, al: 0, alert: false, sideOf: 1, flank: 1, anchor: false, walks: false,
      curve: 0, inc: 0, cab: 0, or: 0, orv: 0, co: 0, cov: 0, sway: 0, vv: 0, cloth: { v: 0, vv: 0, l: 0, lv: 0, f: 0 }, gf: 0, gfv: 0, mhy: 0, mhyv: 0, mhp: 0, mhpv: 0, fx: null, fxk: 0,
      claw: [{ w: 0, v: 0, p: [0, 0, 0], upTo: 0, obj: null, gave: true }, { w: 0, v: 0, p: [0, 0, 0], upTo: 0, obj: null, gave: true }], drops: [], bulb: null, keypress: 0, peek: null, hold: null,
      tecN: 0, tecF: 0, tecU: 0, tecD: 0, tecV: 0, borU: 0, music: false, waiting: false, tail: [], seen5: {}, since: performance.now(), clicks: [], slideAmt: 0, orb: null, ownPet: false, agb: 0, pe: 0, pev: 0, cabv: 0, am: null, seeA: null, jg: null, tJ: 0, age: null, cr: null, viewOf: null, tView: 0, datum: null, ob: null, obk: 0, obu: 0, obt: 0, obd: null
    };
    let ult = performance.now(), raf = 0, livePet = true, hist = [], ultSac = 0, sac = 0, pressed = null, byKeyboard = false;

    /* grow: true keeps the journal in this browser. The apps keep their own and pass age and tricks. */
    function journal() { if (op.grow) try { const c = growth(JSON.parse(localStorage.getItem('pet-journal') || '{}'), op.pet); localStorage.setItem('pet-journal', JSON.stringify(c.journal)); op.age = c.age; op.tricks = c.tricks; op.birthday = c.birthday; if (c.before < c.age && !E.cr) { E.age = c.before; setTimeout(() => livePet && growUp(c.age), 2600); return; } } catch (e) { } E.age = op.age; }
    function growUp(a) { E.cr = { de: E.age ?? 1, a: a ?? 1 }; op.age = a; wakes(); single('growUp'); }
    function dressUp() { E.viewOf = dress(op); E.tView = performance.now() + 6e5; op.pitchUp = yo().pitchUp || 1; }
    function measureSize() {
      dpr = min(3, global.devicePixelRatio || 1); S0 = op.size / 1.55; S = S0 * (yo().scaleOf || 1); W = Math.ceil(S0 * 4.4); A = Math.ceil(S0 * 4.2); B0 = Math.ceil(S0 * 3.05); // the canvas does not change size while it grows
      canvasEl.width = W * dpr; canvasEl.height = A * dpr; canvasEl.style.width = W + 'px'; canvasEl.style.height = A + 'px';
    }
    const yo = () => babyOf(op.pet, E.age); journal(); dressUp(); measureSize(); if (thin && op.hidePointer && !op.external) root.classList.add('mc-on');
    const D = () => yo().body, nowMs = () => performance.now();
    const wakes = () => { const T = nowMs(); if (T - E.idleSince > 240000) E.since = T; E.idleSince = T; };
    /* At rest: it breathes according to how much it ran, blinks, looks away, moves an ear, shifts its weight
     * to another paw. All at random times, so it never repeats. */
    const V = { p: 0, p0: -9e9, o: 0, o0: -9e9, m: 0, hy: 0, hr: 0, hp: 0, c: 0, amp: .3, rit: 3, re: 0, w: 0, wx: 0, wy: 0, X: 0, Y: 0, HY: 0, HR: 0, HP: 0, fc: 0, A: .3 }, rand = Math.random;
    function life(dt, T) {
      if (T > V.p) { V.p0 = T; V.p = T + (rand() < .16 ? 270 : 1500 + rand() * 4200); } if (T > V.o) { V.o0 = T; V.o = T + (rand() < .25 ? 300 : 1100 + rand() * 5200); V.sideOf = rand() < .5 ? 1 : -1; }
      if (T > V.m) { const q = rand(); V.m = T + 600 + rand() * 2800; if (q < .45) V.hy = V.hr = V.hp = 0; else { V.hy = (rand() - .5) * .85; V.hp = (rand() - .5) * .2; V.hr = q > .86 ? (rand() - .5) * .5 : 0; } }
      if (T > V.c) { V.c = T + 1500 + rand() * 4000; V.amp = rand() < .3 ? .75 : .12 + rand() * .3; V.rit = 1.6 + rand() * 4 + (V.amp > .6 ? 4 : 0); } if (T > V.w) { V.w = T + 2400 + rand() * 5600; V.wy = (rand() - .5) * .07; V.wx = (rand() - .5) * .035; }
      const a = (x, m, w) => lerp(x, m, 1 - Math.exp(-dt * w)); V.HY = a(V.HY, V.hy, 9); V.HR = a(V.HR, V.hr, 7); V.HP = a(V.HP, V.hp, 9); V.X = a(V.X, V.wx, 2.6); V.Y = a(V.Y, V.wy, 2.6); V.A = a(V.A, V.amp, 2.5); V.fc += dt * V.rit; V.re += dt * TAU * lerp(.36, 1.5, E.panting);
      const b = sin(V.re) * .5 + .5, o = (T - V.o0) / 1000; return { resp: b * (.9 + E.panting), hz: sin(V.re - .6) * .009, hy: V.HY, hr: V.HR, hp: V.HP, x: V.X, y: V.Y, roll: V.Y * .5, eye: 1 - plateau((T - V.p0) / 1000, 0, .06, .09, .19), flick: V.sideOf * (plateau(o, 0, .06, .08, .18) + .6 * plateau(o, .2, .26, .28, .4)), tail: sin(V.fc) * V.A + .12 * sin(V.fc * .37), mx: V.hy * 1.1, my: V.hp * 2 };
    }

    function single(c, datum) { // animation that plays once
      E.datum = datum || null; { const pr = yo().own; if (pr && pr[c]) c = pr[c]; }
      if (c === 'dizzy') E.sideOf = cos(E.yaw) > 0 ? -1 : 1;
      E.single = c; E.t = 0; E.isNew = true; if (op.sound) playSound(c, op.pet);
    }
    /* Something happened on the computer. 'keypress' and 'erases' do not say which key it was: only that there was one. */
    function event(q, x) {
      if (!op.events) return; const T = nowMs();
      if (q === 'keypress' || q === 'erases') { const n = min(4, (x && x.n) || 1); if (T - E.tecU > 4000) E.tecS = 0; E.tecS = (E.tecS || 0) + (q === 'keypress' ? n : 0); if (T - E.tecU > 1600) { E.tecD = T; E.tecV = 0; } const dt = max(30, T - E.tecU); E.tecV = lerp(E.tecV, min(16, 1000 * n / dt), .25); E.tecU = T; E.tecN = min(E.tecN + n * .5, E.tecF + 1.6); if (q === 'erases') { E.borU = T; E.borN = (E.borN || 0) + n; } else E.borN = 0; if (E.single && E.single !== 'wakeUp' && (!CLIPS[E.single].rea || IDLES.has(E.single))) { E.single = null; E.isNew = true; } wakes(); return; }
      if (q === 'music') { E.music = !!(x === undefined || x); if (E.am) E.am.event(q, x); return; } if (q === 'waiting') { E.waiting = !!(x === undefined || x); return; }
      const r = EVENTS[q] || (CLIPS[q] ? [q] : null); if (!r) return; if (T - (E.seen5[q] || -1e9) < 1300) return; E.seen5[q] = T; const it = [r[0], { ...r[1], ...x }];
      if (E.single && CLIPS[E.single] && CLIPS[E.single].rea && !IDLES.has(E.single) && E.t < CLIPS[E.single].d * .7) { if (E.tail.length < 2) E.tail.push(it); return; } starts(it);
    }
    function starts([c, x]) { shares(c); wakes(); E.gx = E.mx; E.gy = E.my; if (!E.seen) E.seen = true; single(c, x); }
    const quirkOf = () => yo().quirk;
    /* The hands are a separate layer: they tap, hold or type while the rest of the body
     * keeps walking, sitting or swimming. */
    function bump(paws, x, y, ms = 150) {
      for (const i of paws) { const g = E.claw[i]; g.obj = x == null ? null : [x, y]; g.asks = nowMs() + 900; g.ms = ms; g.gave = false; g.upTo = 0; }
    }

    /* — page elements — */
    const move2 = (el, frames, o) => { try { return el.animate(frames, o); } catch (e) { return null; } };
    function cede(el) { // the element sinks under the paw…
      if (!op.reaction || calm.matches || !el || el.matches('input[type=range],label')) return; const w = el.getBoundingClientRect().width || 100, k = 1 - min(.08, 7 / w);
      pressed = { el, k, an: move2(el, { scale: ['1', String(k)] }, { duration: 90, fill: 'forwards', easing: 'ease-out' }) };
    }
    function returns() { // …and bounces back when released
      if (!pressed) return; const { el, k, an } = pressed; pressed = null; if (an) an.cancel(); move2(el, { scale: [String(k), String(1 + (1 - k) * .6), String(1 - (1 - k) * .2), '1'] }, { duration: 420, easing: 'ease-out' });
    }
    function footprint(x, y) {
      if (!op.footprints || calm.matches) return; const h = doc.createElement('div'); h.className = 'mc-footprint'; h.innerHTML = FOOTPRINT; box.prepend(h); h.style.left = x + 'px'; h.style.top = y + 'px';
      const g = -25 + Math.random() * 50, an = move2(h, [{ transform: `rotate(${g}deg) scale(.3)`, opacity: 0 }, { transform: `rotate(${g}deg) scale(1.12)`, opacity: .9, offset: .16 }, { transform: `rotate(${g}deg) scale(1)`, opacity: .8, offset: .45 }, { transform: `rotate(${g}deg) scale(1)`, opacity: 0 }], { duration: 850, easing: 'ease-out' });
      if (an) an.onfinish = () => h.remove(); else h.remove();
    }
    const warn = (el, n, detailOf) => { if (el) el.dispatchEvent(new CustomEvent('pet:' + n, { bubbles: true, detail: detailOf })); };

    /* — input — */
    function move(e) {
      if (e.pointerType === 'touch' && !op.touchToo) return;
      const x = e.clientX, y = e.clientY, t = nowMs(), wasAsleep = E.clip === 'sleep' || (E.clip === 'lieDown' && E.t > .8);
      if (!E.seen) { E.seen = true; E.x = x + op.size * 1.4; E.y = y + op.size; }
      const mov = Math.hypot(x - E.mx, y - E.my); E.mx = x; E.my = y; clickDot.style.opacity = op.clickDot && (thin || op.external) ? 1 : 0; clickDot.style.transform = `translate3d(${x}px,${y}px,0)`;
      if (mov > 1.5) {
        wakes(); if ((E.script || E.forced) && Math.hypot(x - E.gx, y - E.gy) > 90) { E.script = null; E.forced = null; E.peek = null; E.hold = null; }
        if (E.bulb && Math.hypot(x - E.gx, y - E.gy) > 30) E.bulb = null;
        if (wasAsleep && !E.single && !E.script && !E.forced) single('wakeUp'); if (E.pointerDown && Math.hypot(x - E.ax, y - E.ay) > 6) E.dragging = true;
      }
      // shakes: changes of direction in a row
      const h = hist[hist.length - 1]; if (!h || t - h.t > 8) { hist.push({ x, y, t }); hist = hist.filter(q => t - q.t < 650); }
      if (t > ultSac && !E.pointerDown && !op.child && hist.length > 6) for (const axis of ['x', 'y']) {
        let v = 0, dir = 0, ext = hist[0][axis], tot = 0;
        for (const q of hist) { const d = q[axis] - ext; if (dir >= 0 && d < -14) { if (dir) v++; dir = -1; tot += abs(d); ext = q[axis]; } else if (dir <= 0 && d > 14) { if (dir) v++; dir = 1; tot += abs(d); ext = q[axis]; } else if (d * dir > 0) { tot += abs(d); ext = q[axis]; } }
        if (v >= 4) { const vel = tot / ((t - hist[0].t) / 1000); ultSac = t + 900; hist = []; if (vel > 1700) single('dizzy'); else if (E.single !== 'dizzy') { E.endCuddles = t + 1900; if (E.single !== 'cuddles') single('cuddles'); } break; }
      }
      const el = e.target && e.target.closest ? e.target : null, tx = el && el.closest(TEXT), cl = !tx && el ? el.closest(CLICK) : null, mode = op.external ? E.mode || '' : tx ? 'text' : cl ? 'click' : '';
      if (clickDot.dataset.m !== mode) clickDot.dataset.m = mode; E.alert = mode === 'click'; if (cl !== E.over) { warn(E.over, 'leaves'); E.over = cl; warn(cl, 'arrives'); } E.busy = !!(el && el.closest('[aria-busy=true]'));
    }
    function pointerDown(e) {
      byKeyboard = false; if (e.pointerType === 'touch') { if (!op.touchToo) return; move(e); }
      E.pointerDown = true; E.dragging = false; E.ax = e.clientX; E.ay = e.clientY; E.script = E.forced = E.bulb = E.peek = E.hold = null; E.btn = e.button; wakes(); clickDot.dataset.a = 1; { const T = nowMs(); E.clicks = E.clicks.filter(q => T - q < 2600); E.clicks.push(T); }
      if (E.single && !(E.single === 'dizzy' && E.t < 2.6)) { E.single = null; E.isNew = true; }
      bump(e.button === 2 ? [1] : e.button === 1 ? [0, 1] : [0]); const el = e.target && e.target.closest ? e.target.closest(CLICK) : null; cede(el); if (!(e.target && e.target.closest && e.target.closest(TEXT))) footprint(e.clientX, e.clientY);
    }
    function pointerUp() { E.pointerDown = false; E.dragging = false; delete clickDot.dataset.a; returns(); }
    function wheel(e) { const d = abs(e.deltaY) > abs(e.deltaX) ? e.deltaY : e.deltaX; if (abs(d) < 1) return; E.vr = clamp(E.vr + (d > 0 ? 1 : -1) * min(8, abs(d) * .07), -15, 15); wakes(); }
    function volume(e) { const m = e && e.target; if (m && m.muted) return event('silence'); if (nowMs() - sac > 700) { sac = nowMs(); single('yell'); } }
    const sale = () => { clickDot.style.opacity = 0; };
    // typing: it gets under the field and taps the edge with one hand and then the other, once per key
    let meter = null;
    function cursorText(el) {
      const r = el.getBoundingClientRect(), cs = getComputedStyle(el); let w = 0; try { meter = meter || doc.createElement('canvas').getContext('2d'); meter.font = cs.font; w = meter.measureText(String(el.value || '').slice(0, el.selectionStart ?? 1e4).split('\n').pop()).width; } catch (e) { }
      return [clamp(r.left + parseFloat(cs.paddingLeft || 0) + w - (el.scrollLeft || 0), r.left, r.right), r];
    }
    function isTyping(e) {
      const el = e.target; if (!el || !el.matches || !el.matches(TEXT)) return; if (el.closest('[data-pet-ignore]')) return typed(e); wakes(); if (E.bulb !== el) { E.bulb = el; E.gx = E.mx; E.gy = E.my; } E.types = nowMs() + 1600; clickDot.style.opacity = 0; // as in the system: the pointer hides while you type
      if (['lieDown', 'sleep', 'sit'].includes(E.clip)) E.isNew = true; if (!(E.single && CLIPS[E.single].rea)) E.single = null; typed(e); if (/^delete/.test(e.inputType || '')) return;
      E.tn = (E.tn || 0) + 1; const i = E.keypress ^= 1; bump([i], 0, 0, 80); E.claw[i].obj = 'keypress';
    }
    /* — what happens on the page, without anyone having to report it — */
    function typed(e) { const q = e.inputType || ''; if (/^delete/.test(q) && q !== 'deleteByCut') event('erases'); else if (q === 'historyUndo') event('undo'); else if (!E.bulb) event('keypress'); else E.borN = 0; }
    const clipboardAct = e => event({ copy: 'copy', cut: 'cut', paste: 'paste' }[e.type]);
    function shortcut(e) { if (!(e.ctrlKey || e.metaKey) || e.altKey) return; const k = (e.key || '').toLowerCase(); if (k === 's') event('save'); else if (k === 'f') event('search'); else if (k === 'z' && !(e.target && e.target.matches && e.target.matches(TEXT))) event('undo'); }
    function marked(e) { const el = e.target && e.target.closest ? e.target.closest('[data-pet-event]') : null; if (el) setTimeout(() => livePet && event(el.dataset.petEvent), 160); } // <button data-pet-event="delete">
    const mediaEls = e => { const exists = [...doc.querySelectorAll('audio,video')].some(m => !m.paused && !m.muted && m.volume > 0); event('music', exists); };
    function bulb(e) { const el = e.target; if (!byKeyboard || !el || !el.matches || !el.matches(CLICK + ',' + TEXT) || el.closest('[data-pet-ignore]')) return; E.bulb = el; E.gx = E.mx; E.gy = E.my; E.seen = true; wakes(); }
    function keypress(e) { if (e.key === 'Tab') byKeyboard = true; if ((e.key === 'Enter' || e.key === ' ') && E.bulb && !E.bulb.matches(TEXT)) { const r = E.bulb.getBoundingClientRect(); bump([0], r.left + min(r.width * .7, 60), r.top + r.height / 2); cede(E.bulb); setTimeout(returns, 130); } }
    function changed(e) { const el = e.target; if (el && el.matches && el.matches('input[type=checkbox],input[type=radio]') && el.checked) setTimeout(() => { if (livePet && !E.single) single('jump'); }, 170); }
    function invalidMark() { E.script = null; single('shakeNo'); }
    const oy = [['pointermove', move, global], ['pointerdown', pointerDown, global], ['pointerup', pointerUp, global], ['pointercancel', pointerUp, global], ['dragend', pointerUp, global], ['wheel', wheel, global], ['volumechange', volume, doc], ['mouseleave', sale, root], ['resize', measureSize, global], ['dragover', move, global], ['input', isTyping, doc], ['focusin', bulb, doc], ['keydown', keypress, doc], ['change', changed, doc], ['invalid', invalidMark, doc], ['copy', clipboardAct, doc], ['cut', clipboardAct, doc], ['paste', clipboardAct, doc], ['keydown', shortcut, doc], ['click', marked, doc], ['play', mediaEls, doc], ['pause', mediaEls, doc], ['ended', mediaEls, doc]];
    const mineEls = op.external ? oy.filter(q => q[0] === 'resize') : oy; for (const [n, f, d] of mineEls) d.addEventListener(n, f, { capture: true, passive: true });

    function splash(n, fza) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = (.5 + Math.random()) * fza; E.drops.push({ x: E.x + cos(a) * S * .4, y: E.y + sin(a) * S * .15 - (fza < 1.6 ? S * .5 : 0), vx: cos(a) * v * S * 1.5, vy: -(1.4 + Math.random() * 1.6) * S * (.6 + fza * .5), t: 0, r: S * (.03 + Math.random() * .04) }); } }

    /* Ball: it is thrown, bounces off the edges, and the pet runs to fetch it and brings it back in its mouth.
     * You can also kick it by passing the pointer over it. It has its own canvas while it is loose. */
    let ballL = null, ballX = null;
    function ball(o) {
      const x = o && o.x != null ? o.x : E.mx, y = o && o.y != null ? o.y : E.my, a = Math.random(), sideOf = x < innerWidth * (.3 + .4 * a) ? 1 : -1; if (!E.seen) { E.seen = true; E.x = x - sideOf * op.size; E.y = y + op.size * .4; }
      if (!ballL) { ballL = doc.createElement('canvas'); ballL.style.cssText = canvasEl.style.cssText; ballX = ballL.getContext('2d'); box.insertBefore ? box.insertBefore(ballL, canvasEl) : box.append(ballL); }
      E.orb = { canvasEl: ballL, x: clamp(x, 20, innerWidth - 20), y: clamp(y + S * .5, S, innerHeight - S * .3), z: S * .5, vx: sideOf * (9 + a * 8) * S, vy: (Math.random() - .5) * 6 * S, vz: (6.2 + Math.random() * 2) * S, ang: 0, est: 'free', va: true, t: 0, calm: 0, k: 1, finish: 0, px: 0, py: 0, ve: true, toc: 0 };
      if (o && o.vx != null) { E.orb.vx = o.vx; E.orb.vy = o.vy || 0; } if (E.single && IDLES.has(E.single)) { E.single = null; E.isNew = true; } E.forced = null; wakes(); if (op.sound) playSound('throw'); return E.orb;
    }
    const paintBall = (c, x, y, k, ang) => sphere(c, x, y, S0 * RP * k, ang, S0);
    const inMouth = R => { const q = R.A && R.A.beakTip ? addScaled(R.A.beakTip, [0, 0, 1], -.06) : addScaled(addScaled(R.mouth, R.H.f, R.D.rs * .62 + .06), R.H.u, -.07); return { q, x: q[0] * S, y: (q[1] * SP - q[2] * CP) * S, behind: dot(R.H.f, SEE) < -.22 }; };
    function dropBall(fza) { const B = E.orb, b = inMouth(E.G); B.est = 'free'; B.va = false; B.t = B.calm = 0; B.x = E.x + b.q[0] * S; B.y = E.y + b.q[1] * S * SP; B.z = max(0, b.q[2] * S - S0 * RP); B.vx = cos(E.yaw) * fza * S; B.vy = sin(E.yaw) * fza * S * SP; B.vz = .8 * S; B.toc = nowMs(); }
    function kickAround(dt, T, free) { // free: it is not doing anything else
      const B = E.orb, r = S0 * RP; let goesDown = 0; B.t += dt;
      if (B.est === 'free') {
        B.vz -= 24 * S * dt; B.z += B.vz * dt; if (B.z <= 0) { const v = -B.vz; B.z = 0; if (v > 1.9 * S) { B.vz = v * .6; B.vx *= .9; B.vy *= .9; if (op.sound && v > 3 * S) playSound('bounceSnd', v / S / 12); } else B.vz = 0; }
        const v = Math.hypot(B.vx, B.vy / SP), w = v > 0 ? max(0, v - (B.z > 0 ? .5 : 4.6) * S * dt) * Math.exp(-(B.z > 0 ? .1 : .55) * dt) / v : 0; B.vx *= w; B.vy *= w; B.x += B.vx * dt; B.y += B.vy * dt; B.ang += B.vx * dt / r + (B.z > 0 ? 0 : B.vy * dt / r * .3);
        const x0 = r + 6, x1 = innerWidth - r - 6, y0 = S * .9, y1 = innerHeight - r - 4; if (B.x < x0 || B.x > x1) { B.x = clamp(B.x, x0, x1); B.vx *= -.72; if (op.sound && abs(B.vx) > 3 * S) playSound('bounceSnd', .5); } if (B.y < y0 || B.y > y1) { B.y = clamp(B.y, y0, y1); B.vy *= -.72; }
        // kick with the pointer
        let ux = E.pvx, uy = E.pvy; if (B.pm) { const a = (E.mx - B.pm[0]) / dt, b = (E.my - B.pm[1]) / dt; if (E.ownPet || E.script || Math.hypot(a, b) > Math.hypot(ux, uy)) { ux = a; uy = b; } } B.pm = [E.mx, E.my]; const pv = Math.hypot(ux, uy); if (T - B.toc > 260 && B.t > .3 && pv > 2.6 * S && Math.hypot(E.mx - B.x, E.my - (B.y - B.z - r)) < r + 11) { const f = min(1, 20 * S / pv) * .85; B.vx = ux * f; B.vy = uy * f; B.vz = clamp(pv * .22, 1.5 * S, 7 * S); B.toc = T; B.calm = 0; B.finish = 0; if (pv > 4.5 * S) { B.va = true; B.t = .3; } if (op.sound) playSound('bounceSnd', .8); }
        const dx = (B.x - E.x) / S, dy = (B.y - E.y) / S / SP, l = Math.hypot(dx, dy) || 1;
        if (B.va && free && B.t > .26) {
          if (E.single && IDLES.has(E.single)) { E.single = null; E.isNew = true; } const q = E.G ? E.G.mouth : [0, 0, 0], ad = clamp(l / 22, 0, .4), al = Math.hypot(q[0], q[1]) + .16;
          const tx = B.x + B.vx * ad - dx / l * al * S, ty = B.y + B.vy * ad - dy / l * al * S * SP; E.script = () => [tx, ty]; E.peek = [B.x, B.y - B.z - r]; E.gx = E.mx; E.gy = E.my; E.ownPet = true; wakes();
          const near = Math.hypot(dx - q[0], dy - q[1]); if (l < 2 && B.z < S * .5) goesDown = 1 - step01(.55, 1.5, near); if (B.z < S * .6 && (near < .42 || B.t > .7 && (l < al + .12 && E.a < .3 || near < .72 && l < 1.25))) { B.est = 'mouth'; B.va = false; B.rises = 0; B.de = [B.x - E.x, B.y - B.z - r - E.y]; E.script = E.peek = null; E.ownPet = false; if (op.sound) playSound('tac'); }
          if (B.t > 12) B.va = false;
        } else if (E.ownPet) { E.script = E.peek = null; E.ownPet = false; }
        B.calm = v < .3 * S && B.z === 0 && !B.va ? B.calm + dt : 0; if (B.calm > 9) B.finish += dt * 4; if (B.finish >= 1) { ballL.style.visibility = 'hidden'; E.orb = null; return 0; }
      } else {
        B.rises = min(1, B.rises + dt * 6); goesDown = 1 - B.rises; if (yo().thief && free && !calm.matches && (B.theft ?? (B.theft = 2.6 + rand() * 2)) > 0) {
          B.theft -= dt; if (!B.a) B.a = Math.atan2((E.y - E.my) / SP, E.x - E.mx) || .1; B.a += dt * 1.5 * (B.gi || (B.gi = rand() < .5 ? 1 : -1)); const t = op.size, tx = clamp(E.mx + cos(B.a) * t * 3, t * .6, innerWidth - t * .6), ty = clamp(E.my + sin(B.a) * t * 1.7, t, innerHeight - t * .2); E.script = () => [tx, ty]; E.peek = [E.mx, E.my]; E.gx = E.mx; E.gy = E.my; E.ownPet = true; if (B.theft <= 0) { E.script = E.peek = null; E.ownPet = false; } return goesDown;
        } E.ownPet = false; const near = Math.hypot(E.mx - E.x, E.my - E.y) < op.size * 1.5; B.arrives = B.rises === 1 && near && Math.hypot(E.vx, E.vy) < S && Math.hypot(E.pvx, E.pvy) < 2 * S ? (B.arrives || 0) + dt : 0;
        if (B.arrives > .22 || !free) { dropBall(free ? 2.2 : .6); B.arrives = 0; if (free) { single('happy'); E.tGesture = T + 5000; } }
      }
      return goesDown;
    }
    function drawBall() { // loose: on its own canvas, with its shadow
      const B = E.orb; B.ve = B.est === 'free'; ballL.style.visibility = B.ve ? 'visible' : 'hidden'; if (!B.ve) return; const w = Math.ceil(S * 1.2), h = Math.ceil(S * 3.2), y0 = h - Math.ceil(S * .4), W2 = Math.round(w * dpr), H2 = Math.round(h * dpr), k = 1 - B.finish, r = S0 * RP;
      if (ballL.width !== W2 || ballL.height !== H2) { ballL.width = W2; ballL.height = H2; ballL.style.width = w + 'px'; ballL.style.height = h + 'px'; } const c = ballX, f = 1 / (1 + B.z / S * .8); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h);
      c.fillStyle = `rgba(30,14,8,${(.3 * f * k).toFixed(3)})`; c.beginPath(); c.ellipse(w / 2 + r * .3, y0 + r * .15, r * (1.25 + .5 * (1 - f)), r * .62, 0, 0, TAU); c.fill(); paintBall(c, w / 2, y0 - r - min(B.z, S * 2.4), k, B.ang);
      B.px = B.x - w / 2; B.py = B.y - y0; ballL.style.zIndex = B.y > E.y ? 2 : 0; ballL.style.transform = `translate3d(${B.px.toFixed(2)}px,${B.py.toFixed(2)}px,0)`;
    }
    function ballInMouth(behind) { const B = E.orb; if (!B || B.est !== 'mouth' || !E.G) return; const b = inMouth(E.G); if (b.behind !== behind) return; const s = B.rises; paintBall(ctx, lerp(B.de[0], b.x, s), lerp(B.de[1], b.y, s), 1, B.ang); }

    /* Friend: another pet with a life of its own. It follows the first one, waits beside it and, if you leave the mouse still,
     * they play: they chase, greet and copy each other. Each one has its own canvas. */
    function flame() {
      const q = typeof op.friend === 'string' ? { pet: op.friend } : op.friend; if (op.child) return; if (!q || !PETS[q.pet]) { if (E.am) { E.am.destroy(); E.am = null; } return; }
      const o = { color: null, head: null, clothes: op.clothes, age: null, tricks: op.tricks, grow: op.grow, ...q, size: op.size, speed: op.speed * 1.06, rest: op.rest, events: op.events, volume: op.volume, colorAt: op.colorAt || (op.external ? null : drops3) };
      if (E.am) { E.am.update(o); return; } E.am = PetCursor({ ...o, child: true, external: true, clickDot: false, footprints: false, sound: false }); E.jg = null; E.tJ = nowMs() + 5000; const A = E.am.state, l = E.x < innerWidth / 2 ? -1 : 1; E.am.feed.move(E.mx, E.my); A.x = E.x + l * op.size * 5; A.y = E.y; A.yaw = l < 0 ? 0 : PI; A.greets = nowMs() + 1600;
    }
    function escorts(dt, T, calmS, idling) {
      const m = E.am, A = m.state, en2 = m.feed, t = op.size, w = innerWidth, h = innerHeight; if (!E.seen) return; const va = (x, y) => { const e = A.age == null ? 1 : lerp(.64, 1, A.age); en2.move(clamp(x - A.flank * t * e * .66, 4, w - 4), clamp(y - t * e * .42, 4, h - 4)); };
      m.box.style.zIndex = A.y > E.y ? 2147483647 : 2147483646; if (A.greets && T > A.greets && A.a < .2) { A.greets = 0; m.play('greet'); }
      const idle = calmS > 1 && !E.bulb && !E.orb && !(T < (E.types || 0)) && T - E.tecU > 1500; if (E.jg && (!idle || E.dragging || E.single && CLIPS[E.single].rea && !E.jg.free)) ends();
      if (E.orb && E.orb.est === 'free' && E.orb.va) { A.seeA = null; va(E.orb.x + t * .7 * (E.orb.x < E.x ? 1 : -1), E.orb.y - t * .1); return; } // goes to look at the ball, but leaves it to the other one
      if (!E.jg && op.rest && idle && idling && !E.single && !A.single && calmS > 3 && calmS < 25 && T > E.tJ && !calm.matches && !E.music && !E.waiting) {
        const l = (E.asksJ ? [E.asksJ] : ['runs', 'greets', 'mimics', 'kiss']).filter(q => E.asksJ || q !== E.ultJ); E.asksJ = null; E.ultJ = l[Math.floor(Math.random() * l.length)]; E.jg = { k: E.ultJ, t0: T, a0: Math.atan2((E.y - E.my) / .5, E.x - E.mx), s: Math.random() < .5 ? 1 : -1, cx: clamp(E.mx, t * 2.4, w - t * 2.4), cy: clamp(E.my, t * 1.6, h - t * .9), free: true };
      }
      { const face = E.jg && E.jg.k !== 'runs'; E.seeA = face ? [A.x, A.y - t * .55] : null; A.seeA = face || !A.walks && !E.walks && !E.jg ? [E.x, E.y - t * .55] : null; }
      const J = E.jg, s = J ? (T - J.t0) / 1000 : 0; if (J) {
        if (J.k === 'runs') { // one runs away in circles around the pointer and the other chases it; halfway through they swap
          const v = 3.1, a = J.a0 + J.s * v * min(s, 6), p = (q, k) => [clamp(J.cx + cos(q) * t * 2.3 * k, t * .5, w - t * .5), clamp(J.cy + t * .35 + sin(q) * t * 1.05 * k, t, h - t * .1)], two = s > 2.7; if (s > 5.4) ends(1);
          else { const flees = p(a, 1), followsOn = p(a - J.s * .85, .96); if (!E.script) { E.script = () => E.jg === J ? (J.yo || [E.x, E.y]) : null; } J.yo = two ? followsOn : flees; E.peek = two ? [A.x, A.y - t * .5] : null; const o = two ? flees : followsOn; va(o[0], o[1]); if (!J.g && s > 2.75) { J.g = 1; } }
        } else if (J.k === 'greets') { if (!J.p) { J.p = 1; single('greet'); } if (J.p === 1 && s > .7) { J.p = 2; m.play('greet'); } if (J.p === 2 && s > 2.5) { J.p = 3; m.play('jump'); single('happy'); } if (s > 4) ends(1); }
        else if (J.k === 'kiss') { if (!J.p) { J.p = 1; m.play('kiss'); } if (J.p === 1 && s > 1.5) { J.p = 2; single('inLove'); } if (s > 3.8) ends(1); }
        else { const c = J.c || (J.c = ['spin', 'stretch', 'scratch', 'yawn', 'backflip'][Math.floor(Math.random() * 5)]); if (!J.p) { J.p = 1; single(c); } if (J.p === 1 && s > .34) { J.p = 2; m.play(c); } if (s > CLIPS[c].d + .8) ends(1); }
      }
      if (!J || J.k !== 'runs') { // stays on the far side of the first one, slightly behind
        let x = E.mx + E.flank * t * 1.72, y = E.my + t * .36; if (E.bulb || E.script) { x = E.x + E.flank * t * 1.15; y = E.y - t * .06; } if (x < t * .45 || x > w - t * .45) { x = E.bulb || E.script ? E.x - E.flank * t * 1.15 : E.mx - E.flank * t * .85; }
        const k = 1 - Math.exp(-dt * 5); E.ax2 = E.ax2 == null ? x : lerp(E.ax2, x, k); E.ay2 = E.ay2 == null ? y : lerp(E.ay2, y, k); const missing = Math.hypot(E.ax2 - (E.ux2 ?? 1e9), E.ay2 - (E.uy2 ?? 1e9)); if (missing > t * (A.a > .2 || E.a > .2 ? .06 : .3)) { E.ux2 = E.ax2; E.uy2 = E.ay2; va(E.ax2, E.ay2); }
      } else E.ux2 = null;
      function ends(fine) { if (E.jg && E.jg.k === 'runs') { E.script = null; E.peek = null; } E.jg = null; E.tJ = T + (fine ? 5000 : 7000) + Math.random() * 7000; E.tGesture = max(E.tGesture || 0, T + 2500); }
    }
    function shares(c) { // notices what happens to the other one
      if (!E.am || Math.random() < .35) return; const q = { create: 'celebrate', receive: 'happy', celebrate: 'celebrate', getScared: 'scared', toss: 'happy', photo: 'greet', greet: 'greet', goodbye: 'goodbye', plugIn: 'excited', tired: 'sad' }[c]; if (q) setTimeout(() => livePet && E.am && E.am.play(q, 1500), 420);
    }

    /* ───────────── What the newer pets do on their own ───────────── */
    // what color the page is at a point: the background of whatever is there and the color of its text
    let dropper = null; const OPAQUE = /rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)(?:[ ,/]+([\d.]+%?))?\s*\)/;
    const readColor = s => { const m = OPAQUE.exec(s || ''); if (!m) return null; const a = m[4] == null ? 1 : m[4].endsWith('%') ? parseFloat(m[4]) / 100 : +m[4]; return a < .02 ? null : [+m[1], +m[2], +m[3], a]; };
    function deImage(el, x, y) { // a point in a photo, a video or a canvas; if it comes from another site it cannot be read
      try { const r = el.getBoundingClientRect(), W2 = el.naturalWidth || el.videoWidth || el.width, H2 = el.naturalHeight || el.videoHeight || el.height; if (!W2 || !r.width) return null; dropper = dropper || doc.createElement('canvas').getContext('2d', { willReadFrequently: true }); dropper.canvas.width = dropper.canvas.height = 1; dropper.drawImage(el, clamp((x - r.left) / r.width, 0, .98) * W2, clamp((y - r.top) / r.height, 0, .98) * H2, max(1, W2 * .06), max(1, H2 * .06), 0, 0, 1, 1); const d = dropper.getImageData(0, 0, 1, 1).data; return d[3] > 100 ? [d[0], d[1], d[2], 1] : null; } catch (e) { dropper = null; return null; }
    }
    function colorUnder(x, y) {
      x = clamp(x, 1, innerWidth - 2); y = clamp(y, 1, innerHeight - 2); let el = doc.elementFromPoint(x, y); if (!el) return null; const cs0 = getComputedStyle(el), glyph = el.textContent && el.textContent.trim() && el.children.length < 6 ? readColor(cs0.color) : null; let accum = null, remainder = 1;
      for (let i = 0; el && i < 30 && remainder > .05; i++, el = el.parentElement || (el.getRootNode && el.getRootNode().host)) {
        const cs = i ? getComputedStyle(el) : cs0; let q = /^(IMG|VIDEO|CANVAS)$/i.test(el.tagName) ? deImage(el, x, y) : null; if (!q && el.namespaceURI && el.namespaceURI.endsWith('svg') && el.tagName !== 'svg') q = readColor(cs.fill);
        if (!q && cs.backgroundImage.includes('gradient')) { const l = cs.backgroundImage.match(/rgba?\([^)]+\)/g); if (l) { const r = el.getBoundingClientRect(), v = clamp((y - r.top) / max(1, r.height), 0, 1) * (l.length - 1), a = readColor(l[Math.floor(v)]), b = readColor(l[Math.ceil(v)]); q = a && b ? a.map((n, j) => lerp(n, b[j], v % 1)) : a || b; } }
        if (!q) q = readColor(cs.backgroundColor); if (q) { const k = remainder * q[3]; accum = accum ? accum.map((n, j) => n + q[j] * k) : [q[0] * k, q[1] * k, q[2] * k]; remainder *= 1 - q[3]; }
      }
      if (remainder > .02) { const n = /dark/.test(getComputedStyle(root).colorScheme) ? 18 : 255; accum = (accum || [0, 0, 0]).map(v => v + n * remainder); } return { c: aHex(accum.slice(0, 3)), d: glyph ? aHex(glyph.slice(0, 3)) : null };
    }
    const drops3 = l => l.map(p => colorUnder(p[0], p[1]));
    const skinRGB = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
    function camouflages(dt, T, idling, calmS) { // copies colors as it walks and, if left still, disappears for a while
      const reads = op.colorAt || (op.external ? null : drops3), G = E.G, zoomIn = (x, m, w) => lerp(x, m, 1 - Math.exp(-dt * w)), oc = idling && !E.single && !E.forced && !E.bulb && !E.music && !calm.matches && E.clip !== 'sleep' && E.clip !== 'lieDown', cycle2 = calmS % 17; E.inv = zoomIn(E.inv || 0, op.rest && oc && calmS > 1.5 && cycle2 > 1.5 && cycle2 < 8.5 ? 1 : 0, oc ? 2.6 : 9); if (E.inv < .004) E.inv = 0;
      if (!reads || !G) { E.skin = null; return; } const L = E.skinL || (E.skinL = { t: 0, x: -1e9, y: 0, k: 0, v: {} });
      if (T > L.t && (Math.hypot(E.x - L.x, E.y - L.y) > 5 || T > L.t + 420)) { L.t = T + 90; L.x = E.x; L.y = E.y; const pt = q => [E.x + q[0] * S, E.y + (q[1] * SP - q[2] * CP) * S], finish = G.tail ? G.tail.k[Math.min(7, G.tail.k.length - 1)][2] : G.O, P3 = [pt(G.hc), pt(G.O), pt(finish)]; if (op.external) { P3[0][1] -= S * .8; P3[1][1] += S * .9; P3[2][0] += S * (P3[2][0] < E.x ? -.12 : .12); P3[2][1] -= S * .62; L.t = T + 260; } const R3 = reads(P3.map(p => [clamp(p[0], 4, innerWidth - 5), clamp(p[1], 4, innerHeight - 5)])) || []; for (let i = 0; i < 3; i++) { const n = ['cab', 'cue', 'col'][i], c = R3[i]; if (!c) continue; const v = L.v[n] || (L.v[n] = { c: skinRGB(c.c), d: null }); v.a = skinRGB(c.c); v.b = c.d ? skinRGB(c.d) : null; } }
      const N = ['cab', 'cue', 'col']; if (N.some(n => !L.v[n])) return; L.k = zoomIn(L.k, .88, 3); const o = { k: L.k }; for (const n of N) { const v = L.v[n]; v.c = v.c.map((x, i) => zoomIn(x, v.a[i], 7.5)); if (v.b) v.d = v.d ? v.d.map((x, i) => zoomIn(x, v.b[i], 7.5)) : v.b; else v.d = null; o[n] = { c: aHex(v.c), d: v.d && aHex(v.d) }; } E.skin = o;
    }
    /* The sloth hangs from the bottom edge of the button; if there is none, from the pointer itself. */
    function hangsOn(t, can) {
      const c = E.cu; if (c && (!can || Math.hypot(E.mx - c.mx, E.my - c.my) > 34 || c.el && !c.el.isConnected)) { E.cu = null; E.isNew = true; return null; } if (!c && !can) return null;
      const q = c || (E.cu = { mx: E.mx, my: E.my, el: !op.external && E.over && E.over.isConnected ? E.over : null, on: false }); if (q.el) { const r = q.el.getBoundingClientRect(), m = min(r.width / 2, t * .42); q.x = clamp(q.mx, r.left + m, r.right - m); q.y = r.bottom; } else { q.x = E.mx; q.y = E.my + 5; }
      let ox = 0, oy = -.78 * CP; const G = E.G; if (q.on && G && G.paws.length >= 4 && E.t > .5) { ox = oy = 0; for (let i = 0; i < 4; i++) { const b = G.paws[i].b; ox += b[0] / 4; oy += (b[1] * SP - b[2] * CP) / 4; } q.oy = lerp(q.oy ?? oy, oy, .2); q.ox = lerp(q.ox ?? ox, ox, .2); oy = q.oy; ox = q.ox; } return [q.x - ox * S, q.y - (oy - .03) * S];
    }
    /* The octopus's other six arms: they hug the button, hold the field you type in or help drag. */
    function arms(dt, keyboard) {
      const B8 = E.br || (E.br = [0, 1, 2, 3, 4, 5, 6, 7].map(() => ({ w: 0, v: 0, p: [0, 0, 0] }))), r = E.over && !op.external && E.over.isConnected && E.a < .35 ? E.over.getBoundingClientRect() : null, D8 = D(); let something = 0;
      E.tnf = lerp(E.tnf || 0, E.tn || 0, 1 - Math.exp(-dt * 16)); const lm = E.mx < E.x ? -1 : 1, who = {}; // which arms are on the button's side: the back one goes to the top edge and the front ones to the bottom
      if (r && r.width < 620) { const l = [2, 3, 4, 5, 6, 7].map(i => [i, cos(ANG8[i] + E.yaw) * lm, sin(ANG8[i] + E.yaw)]).filter(q => q[1] > .2).sort((p, q) => q[1] - p[1]).slice(0, 3).sort((p, q) => p[2] - q[2]); l.forEach(([i], j) => { const x = E.x + lm * S * [.98, .72, 1.02][j]; who[i] = j === 0 && l.length > 1 ? [clamp(x, r.left + 3, r.right - 3), r.top + 2] : [clamp(x, r.left + 3, r.right - 3), r.bottom - 2]; }); }
      for (let i = 2; i < 8; i++) {
        const g = B8[i]; let q = null, w = 0;
        if (keyboard && i < 6 && E.a < .5) { const j = i - 2, rises = max(0, sin((E.tnf * .5 + j * .27) * TAU)); q = [keyboard[0] - E.flank * op.size * (.3 + .15 * j - .5) - E.flank * op.size * .2, keyboard[1] - 1 - rises * op.size * .13]; w = 1; }
        else if ((E.dragging || E.hold) && i < 4) { const m = E.hold || [E.mx, E.my]; q = [m[0] + (i % 2 ? 13 : -13), m[1] + 9]; w = 1; }
        else if (who[i]) { q = who[i]; w = Math.hypot(q[0] - E.x, q[1] - E.y) > S * .5 ? 1 : 0; }
        let z = 0, y = 0, X = 0; if (q) { X = (q[0] - E.x) / S; const Y = (q[1] - E.y) / S; w *= 1 - step01(1.35, 1.8, Math.hypot(X, Y)); y = .26; z = (y * SP - Y) / CP; if (z < .06) { z = .06; y = (Y + .06 * CP) / SP; } }
        [g.w, g.v] = springTo(g.w, g.v, w, 13, .8, dt); g.w = clamp(g.w, 0, 1); if (q && w > .01) g.p = g.w < .1 ? [X, y, z] : mix3(g.p, [X, y, z], 1 - Math.exp(-dt * 16)); something = max(something, g.w);
      } return something > .004 ? B8 : null;
    }
    /* — one frame — */
    function dust(x, y, k) { if (E.drops.length < 40) E.drops.push({ x, y, vx: E.vx * .12 + (Math.random() - .5) * S * .8, vy: -S * (.15 + Math.random() * .3), r: S * (.05 + Math.random() * .05) * k, t: .2, p: 1 }); }
    function frame(tms) {
      if (!livePet) return; raf = requestAnimationFrame(frame); if (op.external && E.clip === 'sleep' && E.t > 2 && (E.jumps = (E.jumps || 0) + 1) % 3) return; // asleep it uses a third
      const dt = clamp((tms - ult) / 1000, .001, .05); ult = tms; if (tms > E.tView) dressUp(); if (E.cr) { const k = E.single === 'growUp' ? clamp((E.t - .95) / .75, 0, 1) : 1; E.age = lerp(E.cr.de, E.cr.a, k * k * (3 - 2 * k)); if (k >= 1) { E.cr = null; E.age = op.age; dressUp(); } } const esc = yo().scaleOf || 1; S = S0 * esc; canvasEl.style.visibility = E.seen || E.script ? 'visible' : 'hidden'; if (!E.seen && !E.script) return;
      const t = op.size * esc, d = D(), T = nowMs(), zoomIn = (x, m, w) => lerp(x, m, 1 - Math.exp(-dt * w));
      // destination: beside the pointer, so it does not cover what you are about to click
      let px = E.mx, py = E.my, tx, ty, peek = E.seeA || [E.mx, E.my], keyboard = null, st = (E.water ? .36 : .19) / op.speed;
      if (E.orb) { const l = !E.dragging && !E.bulb && !E.charge && T - E.tecU > 700 && !(E.single && CLIPS[E.single].rea && !IDLES.has(E.single)) && E.single !== 'dizzy' && E.single !== 'cuddles' && !(E.script && !E.ownPet); const b = kickAround(dt, T, l); E.agb = zoomIn(E.agb, b, 18); if (E.orb && E.orb.est === 'free' && !E.ownPet && !E.script && E.orb.calm < 5) peek = [E.orb.x, E.orb.y - E.orb.z]; } else E.agb = zoomIn(E.agb, 0, 12);
      if (E.script) { const g = E.script(tms); if (g) { tx = g[0]; ty = g[1]; st = .13; peek = E.peek; } else { E.script = null; E.peek = null; } }
      if (!E.script && E.bulb && !E.bulb.isConnected) E.bulb = null;
      if (!E.script && E.bulb) {
        if (E.bulb.matches(TEXT)) { // next to the text cursor, on the side where there are no letters yet
          const [cx, r] = cursorText(E.bulb); E.flank = cx > innerWidth - t * 1.3 ? -1 : 1; keyboard = [cx, r.bottom - 3]; peek = [cx, r.top + r.height / 2]; tx = cx + E.flank * t * .72; ty = r.bottom + t * (r.bottom > innerHeight - t * .5 ? 0 : .4);
        }
        else { const r = E.bulb.getBoundingClientRect(); px = r.left + min(r.width * .7, 60); py = r.top + r.height / 2; peek = [px, py]; }
      }
      const gu = E.script && tx !== undefined, dtx = max(dt, .004);
      { const w = 1 - Math.exp(-dt * 16), q = gu ? [tx, ty] : [E.mx, E.my], a = E.ultO; if (a && a[2] === gu) { E.pvx += ((q[0] - a[0]) / dtx - E.pvx) * w; E.pvy += ((q[1] - a[1]) / dtx - E.pvy) * w; } else E.pvx = E.pvy = 0; E.ultO = [q[0], q[1], gu]; } // speed of what it is chasing
      if (tx === undefined) { // it stays on the side it comes from: it does not overshoot and then come back
        const dx = E.x - px, m = t * 1.05; if (dx > t * .5) E.flank = 1; else if (dx < -t * .5) E.flank = -1; if (px > innerWidth - m) E.flank = -1; else if (px < m) E.flank = 1;
        tx = px + E.flank * t * .66; ty = py + (py > innerHeight - t * .5 ? -t * .06 : t * .42);
      } else if (gu && peek) { const dx = E.x - peek[0]; if (abs(dx) > t * .2) E.flank = dx > 0 ? 1 : -1; }
      const brakes = !E.script && ((E.single && CLIPS[E.single].rea && E.t < CLIPS[E.single].d * .9 && Math.hypot(E.mx - E.x, E.my - E.y) < op.size * 7) || (E.single === 'dizzy' && E.t < 2.5) || E.single === 'cuddles' || E.single === 'stretch' || (E.single === 'wakeUp' && E.t < .4) || (IDLES.has(E.single) && E.t < CLIPS[E.single].d * .85 && Math.hypot(E.mx - E.x, E.my - E.y) < op.size * 2.4));
      const comes = !gu && !E.bulb && !E.dragging && (E.x - px) * E.pvx > 0 && Math.hypot(E.pvx, E.pvy) > 1.6 * S && Math.hypot(E.x - px, E.y - py) < t * 1.25 && Math.hypot(E.vx, E.vy) < 3 * S; // the pointer is coming toward it: it waits instead of backing away
      if (brakes || comes) { tx = E.x; ty = E.y; } if (E.dragging) st = .07; const hangAmt = yo().hangs ? hangsOn(t, op.rest && !op.child && !E.seeA && !E.am && E.canC && !E.pointerDown && !E.single && !E.forced && !E.script && !E.bulb && T - E.idleSince > 1300 && T - E.tecU > 1500 && !calm.matches) : null; if (hangAmt) { tx = hangAmt[0]; ty = hangAmt[1]; st = .12; if (!E.cu.on && Math.hypot(tx - E.x, ty - E.y) < t * .3) { E.cu.on = true; E.isNew = true; } } const stuck = E.dragging || E.hold || hangAmt && E.cu.on;
      // calm zone: it does not move for a tremor of the mouse, it just looks
      let dist = Math.hypot(tx - E.x, ty - E.y); if (E.anchor && dist > t * (keyboard ? .75 : .17)) E.anchor = false; else if (!E.anchor && dist < 2 && Math.hypot(E.vx, E.vy) < 8) E.anchor = true; if (E.script || E.dragging || hangAmt) E.anchor = false; if (E.anchor) { tx = E.x; ty = E.y; dist = 0; }
      const ovx = E.vx, ovy = E.vy;
      const ku = Math.sqrt(d.z / .46), fast = op.speed * (E.water ? .42 : 1) * esc ** -.5 * (yo().hurry || 1) * (E.sig > 0 ? .2 : E.sigB > 0 ? 1.3 : 1); // small ones move their legs faster
      if (calm.matches) { E.x = tx; E.y = ty; E.vx = E.vy = 0; }
      else if (stuck) { // holding on to something: follows it closely, damped
        const vmax = 1700 * op.speed * Math.sqrt(t / 88), w = 2 / st, k = w * dt, e = 1 / (1 + k + .48 * k * k + .235 * k * k * k); let cx = E.x - tx, cy = E.y - ty; const l = Math.hypot(cx, cy), limit = vmax * st; if (l > limit) { cx *= limit / l; cy *= limit / l; }
        const mx = (E.vx + w * cx) * dt, my = (E.vy + w * cy) * dt, bx = E.x - cx, by = E.y - cy; E.vx = (E.vx - w * mx) * e; E.vy = (E.vy - w * my) * e; E.x = bx + (cx + mx) * e; E.y = by + (cy + my) * e;
      } else { /* it runs like an animal: the body moves toward where it looks, pushes off with the back legs,
        * swings wide on curves depending on speed, and if the destination falls behind it brakes, turns and sets off again */
        let X = (tx - E.x) / S, Y = (ty - E.y) / S / SP, vx = E.vx / S, vy = E.vy / S / SP; const v0 = Math.hypot(vx, vy), still = brakes || comes || E.anchor;
        const ovx = still || E.bulb ? 0 : E.pvx / S, ovy = still || E.bulb ? 0 : E.pvy / S / SP; let D2 = Math.hypot(X, Y);
        if (D2 > 2) { const ad = clamp(D2 / 26, 0, .16); X += ovx * ad; Y += ovy * ad; D2 = Math.hypot(X, Y); } // anticipates a little where it is going
        const ux = D2 > 1e-4 ? X / D2 : 0, uy = D2 > 1e-4 ? Y / D2 : 0, kd = fast * ku * lerp(1, 1.5, abs(uy)), ac = 62 * kd, fr = 84 * kd * (1 - .4 * E.slideAmt), vmax = lerp(16, 30, step01(5, 22, D2)) * kd, vt = min(30, Math.hypot(ovx, ovy));
        // goes at the speed of what it is chasing, plus whatever it needs to catch up and still brake in time
        const against = min(0, ovx * ux + ovy * uy) * .8, near2 = min(8.5 * D2, Math.sqrt(2 * fr * .8 * D2)); let nx = ovx - against * ux + ux * near2, ny = ovy - against * uy + uy * near2, v = Math.hypot(nx, ny); if (v > 1e-4) { nx /= v; ny /= v; }
        if (E.walks ? D2 < .5 && v0 < 3.2 && vt < 1.2 : D2 > 1.15 || vt > 2.5 && D2 > .95) E.walks = !E.walks;
        const err = E.walks && v > .3 ? angle(Math.atan2(ny, nx) - E.yaw) : 0, ae = abs(err), lat = 120 * ku * (1 - .45 * E.slideAmt);
        v = min(v, vmax); if (ae > .12) v = min(v, max(vt * .8, Math.sqrt(lat * D2 / (2 * max(.12, sin(min(ae, PI / 2))))))); // so the curve is enough to get there
        const side2 = E.walks ? (1 - step01(.8, 1.7, D2)) * (1 - step01(1.5, 4, vt)) : 1, door = clamp((cos(err) + .3) / 1.15, 0, 1), f = v * door * (1 - side2), l = min(v, 3.4 * fast) * side2;
        let ax = cos(E.yaw) * f + nx * l - vx, ay = sin(E.yaw) * f + ny * l - vy; const fx = cos(E.yaw), fy = sin(E.yaw), af = ax * fx + ay * fy, al = -ax * fy + ay * fx, la = (af < 0 ? fr : ac) * dt, ll = lat * dt, a2 = clamp(af, -la, la), b2 = clamp(al, -ll, ll);
        vx += a2 * fx - b2 * fy; vy += a2 * fy + b2 * fx; E.skid = zoomIn(E.skid, v0 > 7 && af < -fr * dt * .9 ? 1 : 0, af < 0 ? 16 : 7);
        E.vx = vx * S; E.vy = vy * S * SP; E.x += E.vx * dt; E.y += E.vy * dt;
        // the slower it goes, the tighter it turns
        const kv = CLIPS[E.single || E.forced || E.clip], vis = E.visQ = kv && (kv.rea || kv.face || kv.viewOf) || E.front ? kv && kv.viewOf || .3 : E.walks || E.a > .5 ? .18 : E.visQ || .18, // after a gesture it stays as it was, it does not settle again
          resting = PI * ((E.seeA ? E.seeA[0] < E.x : E.flank > 0) ? 1 - vis : vis), e2 = E.single === 'dizzy' ? 0 : E.walks ? err : angle(resting - E.yaw), wm = min(E.walks ? 12.5 : 7.5, lat / max(1, v0)), wo = clamp(e2 * (E.walks ? 12 : 7), -wm, wm); E.wy += clamp(wo - E.wy, -dt * 130, dt * 130); E.yaw += E.wy * dt;
      }
      const vel = Math.hypot(E.vx, E.vy), gvx = E.vx / S, gvy = E.vy / S / SP, vu = Math.hypot(gvx, gvy);
      if (stuck || calm.matches) {
        if (E.walks ? vu < .55 : vu > 1.1 && dist > t * .28) E.walks = !E.walks;
        const heading = E.single === 'dizzy' ? E.yaw : E.walks && !E.dragging ? Math.atan2(gvy, gvx) : E.flank > 0 ? PI * .82 : PI * .18, dy = angle(heading - E.yaw), [q, v] = springTo(0, E.wy, dy, E.walks ? 12 : 8.5, 1, dt); E.yaw += calm.matches ? dy : q; E.wy = clamp(v, -13, 13); E.skid = 0;
      }
      // is it stepping in water?
      if (op.water && (E.ta = (E.ta || 0) + dt) > .07) { E.ta = 0; const w = E.x >= 0 && E.y >= 0 && E.x < innerWidth && E.y < innerHeight && doc.elementsFromPoint(E.x, E.y).some(q => q.matches(op.water)); if (w !== E.water) { E.water = w; splash(w ? 12 : 6, w ? 1.8 : 1.6); if (w) E.wet = true; if (op.sound) playSound('water'); } }
      E.ag = zoomIn(E.ag, E.water ? 1 : 0, 9);
      // gait: the rhythm comes from the real speed; turning on the spot is walking too
      const step = march(Math.hypot(vu, .3 * min(9, abs(E.wy))), d, yo()); E.mv = zoomIn(E.mv, step.v, 14);
      const body = march(E.mv, d, yo()); E.a = zoomIn(E.a, step01(.12, 1.1, step.v), 15); E.r = zoomIn(E.r, step.wt * .5 + step01(6, 9.5, vu) * .5, 9);
      if (step.v < .3) E.started = 0; else { if (!E.started) { E.started = 1; E.phase = Math.round(E.phase); } E.phase += step.fr * dt * (!stuck || gvx * cos(E.yaw) + gvy * sin(E.yaw) > -.3 * vu ? 1 : -1); } // it always sets off by pushing with the back legs
      E.panting = clamp(E.panting + dt * (vu > 11 ? .55 : E.a < .3 ? -.3 : -.08), 0, 1);
      // ball: turns as much as the wheel turns and slows down by itself
      E.vr *= Math.exp(-dt * 2.3); E.ang -= E.vr * dt; E.wheel = abs(E.vr) > (E.wheel ? 1.5 : 3);
      { const Mr = yo(); { const u0 = E.sigk || 0; if (E.sig > 0) E.sig -= dt; else if (E.sigB > 0) E.sigB -= dt; E.sigk = zoomIn(u0, E.sig > 0 ? 1 : 0, E.sig > 0 ? 12 : 16); if (Mr.stalks) { if (E.walks && !E.wasWalking && dist > t * 3 && T - (E.tSig || 0) > 3500 && !E.script && !E.single) { E.sig = .55; E.sigB = 1.4; E.tSig = T; } E.wasWalking = E.walks; } } E.ds = !!Mr.quick && !E.single && !E.forced && !stuck && !E.water && !calm.matches && !E.pointerDown && vu > (E.ds ? Mr.quick === 'flies' ? 2.6 : 3.6 : Mr.quick === 'belly' || Mr.quick === 'skateboard' ? 8.2 : 6.6); if (E.ds && Mr.quick === 'orb') { E.ang -= vu * dt / (d.rm * 1.13); E.slideAmt = 0; } else E.slideAmt = zoomIn(E.slideAmt, E.ds && Mr.quick !== 'orb' ? 1 : 0, Mr.quick === 'flies' ? E.ds ? 7 : 5 : E.ds ? 12 : 9); if (E.slideAmt < .003) E.slideAmt = 0; }
      // what it is doing
      E.t += dt;
      if (E.single) { const c = CLIPS[E.single], far = Math.hypot(E.mx - E.x, E.my - E.y) > t * 2.1; if (E.single === 'cuddles' ? T > (E.endCuddles || 0) || (far && !E.script) : E.t >= c.d || (E.single === 'wakeUp' && E.t > .45 && dist > t * .8) || (IDLES.has(E.single) && far && !E.script && E.t > .2) || (c.rea && !E.script && Math.hypot(E.mx - E.x, E.my - E.y) > t * 7)) { E.single = null; E.isNew = true; if (E.tail.length) starts(E.tail.shift()); } }
      E.tecF = zoomIn(E.tecF, E.tecN, 20); const tecQ = T - E.tecU, erases = T - E.borU < 420 && (E.borN || 0) > 0, types = tecQ < 1000 && E.tecU > 0; E.hurry = zoomIn(E.hurry || 0, types ? step01(6, 11, E.tecV) : 0, 4);
      if (op.events && !types && E.tecU && tecQ > 1500 && tecQ < 4000 && E.tecU - E.tecD > 7000 && !E.single && T > (E.tThinks || 0) && E.a < .1 && !E.bulb) { E.tThinks = T + 45000; if (E.tecS > 240 && T > (E.tStreak || 0)) { E.tStreak = T + 300000; starts(['celebrate']); } else starts(['think']); }
      const calmS = (T - E.idleSince) / 1000, idling = E.a < .12 && !E.pointerDown && !E.script && !E.bulb && T > (E.types || 0) && E.claw[0].w + E.claw[1].w < .05;
      if (op.events && idling && !E.single && !E.forced && !types && !E.music && calmS > 1.4 && calmS < 2.2 && T > (E.tNight || 0)) { E.tNight = T + 60000; if (new Date().getHours() < 5) { E.tNight = T + 1500000; starts(['yawn']); } } // late at night it gets sleepy
      const freeG = op.rest && idling && !E.single && !E.forced && !E.water && !E.wheel && !E.charge && !E.busy && !E.alert && !E.music && !E.waiting && !types && !calm.matches;
      if (E.am) escorts(dt, T, calmS, idling);
      if (E.clicks.length > 8 && !E.pointerDown && !E.single && T - E.clicks[E.clicks.length - 1] > 340 && E.a < .4) { E.clicks = []; starts(['shakeOff']); } // that much clicking tires the paw
      if (op.breaks && freeG && calmS > 1.2 && T - E.since > op.breaks * 60000) { E.since = T; starts(['coffee']); }
      if (freeG && calmS > 2.2 && calmS < 26 && T > (E.tGesture || 0)) { // a gesture every so often, and its quirk once in a while
        const s = calmS > 5.6, av = d.foot; let c; if (!s && T > (E.tQuirk || 0)) { E.tQuirk = T + 30000; c = quirkOf(); }
        else { const l = (s ? [...(op.tricks || TRICK_NAMES).slice(-2), 'tiltHead', av ? 'preen' : 'lick', av ? 'tiltHead' : 'scratch', 'housefly', 'eat', calmS > 14 ? 'yawn' : 'sneeze'] : ['tiltHead', 'sniff', 'housefly', av ? 'preen' : 'stretch', av || yo().shell || yo().neck || yo().plates ? 'sneeze' : 'wallow']).concat(yo().gestures ? yo().gestures.map(q => '+' + q) : []).filter((q, i, l0) => yo().gestures ? q[0] === '+' : true).map(q => q.replace('+', '')).filter(q => q !== E.ultG); c = l[Math.floor(rand() * l.length)]; }
        E.ultG = c; single(c, { s }); E.tGesture = T + CLIPS[c].d * 1000 + 2600 + rand() * 4200;
      }
      if (!E.single && E.wet && !E.water && E.a < .25 && E.ag < .05) { E.wet = false; single('dryOff'); }
      E.front = op.events && (erases || types && !E.bulb || E.waiting || E.music && calmS > 1.6); const lim = E.front && ['erase', 'typeOn', 'wait', 'dance', 'slurp', 'typeKeys8', 'hamsterWheel'].includes(E.pc) ? 1.1 : .55;
      let c = E.single || E.forced || (E.wheel ? 'rollOver' : E.charge || E.busy ? 'loading' : erases && E.a < lim && !E.pointerDown && !E.water ? 'erase' : types && !E.bulb && E.a < lim && !E.pointerDown && !E.water ? 'typeOn' : E.waiting && E.a < lim && !E.pointerDown && !E.water ? 'wait' : E.music && (idling || E.pc === 'dance' && E.a < lim && !E.pointerDown) && calmS > 1.6 && !E.water ? 'dance' : !op.rest || calm.matches || !idling || calmS < 5.4 ? 'march' : calmS < 28 ? 'sit' : calmS < 29.8 ? 'lieDown' : 'sleep');
      if (c === 'leftPaw' || c === 'rightPaw' || c === 'both') c = 'march';
      const c0 = c; { const M8 = yo(), pr = M8.own; if (E.cu && E.cu.on && !E.single && !E.forced) c = 'hanging'; else if (E.ds && M8.quick === 'orb' && c === 'march') c = 'rollOver'; else if (pr && pr[c] && !E.single) c = pr[c]; if (M8.hangs) { E.canC = !['loading', 'erase', 'typeOn', 'wait', 'dance', 'rollOver'].includes(c0) && !E.water; E.sleepAt = E.a > .3 ? (E.sleepAt || 0) + dt : max(0, (E.sleepAt || 0) - dt * .5); if (E.sleepAt > (E.sleepAt0 || (E.sleepAt0 = 4 + rand() * 5)) && !E.single && !E.script && !E.bulb && !E.pointerDown && !E.orb && T > (E.tNap || 0) && dist > t * 1.5 && dist < t * 6) { E.sleepAt = E.sleepAt0 = 0; E.tNap = T + 26000; single('nap'); c = 'nap'; } } } const esc8 = c === 'typeOn' || c === 'typeKeys8';
      if (c !== E.pc) { E.pc = c; if (!E.single) E.t = 0; E.isNew = true; }
      let meta;
      const MM = yo(), vv = life(dt, T); if (c === 'march') { const q = vv, qs = (1 - E.a) * (E.alert || E.pointerDown ? .15 : 1); for (const k of ['resp', 'hz', 'tail']) q[k] *= 1 - E.a; for (const k of ['hy', 'hr', 'hp', 'x', 'y', 'roll', 'mx', 'my']) q[k] *= qs; meta = addTo(d, q, bodyMarch(d, body, E.phase, E.a)); if (E.dragging) { meta.z -= .04; meta.pitch -= .08; } if (E.slideAmt > .004) meta = slide(d, MM, meta, E.slideAmt, E.phase * .34); }
      else if (c === 'rollOver' && !E.forced) meta = rolling(d, E.ang); else { const K = CLIPS[c], q = esc8 && !E.forced ? E.tecF % 1 * K.d : E.t; meta = { ...K.p(K.loop ? q % K.d : min(q, K.d), K.loop ? q / K.d % 1 : clamp(q / K.d, 0, 1), d, yo(), esc8 ? { hurry: E.forced ? .2 : E.hurry } : E.datum) }; if (c === 'sit') { for (const k of ['resp', 'hy', 'hr', 'eye', 'flick', 'mx', 'my']) meta[k] = vv[k]; meta.hp = (meta.hp || 0) + vv.hp; meta.tail = vv.tail * 1.3; } }
      if (calm.matches) meta = { ...CLIPS.idle.p(.2, 0, d) }; meta = complete(d, meta); if (CLIPS[c] && CLIPS[c].hand && (E.seeA ? E.seeA[0] > E.x : E.flank < 0)) meta = otherHand(meta);
      if (E.ag > .001) { const n = complete(d, CLIPS.swim.p(0, E.phase, d)), q = c === 'march' ? E.ag : 0; for (const k in meta) meta[k] = lerp(meta[k], n[k], q); if (!q) meta.z = lerp(meta.z, d.z * .34 + (meta.z - d.z) * .35, E.ag); meta.water = E.ag; }
      if (E.isNew) { inertia.leap(meta, E.before === 'rollOver' ? -(Math.sign(abs(E.vr) > .4 ? E.vr : 1)) : 0); E.isNew = false; } E.before = c;
      const name = c0 === 'sleep' ? 'sleep' : c !== 'march' ? c : E.dragging ? 'shove' : E.water ? 'swim' : E.a > .2 ? (E.r > .7 ? 'run' : E.r > .25 ? 'trot' : 'walk') : 'idle'; if (name !== E.clip) { E.clip = name; if (op.onChange) op.onChange(name); }
      const P = inertia.step(meta, dt, c === 'rollOver' ? 17 : c === 'jump' || c === 'shakeNo' ? 16 : 10.5), free = clamp(1 - P.pl * 1.5 - P.orb, 0, 1);

      P.phase8 = tms / 1000 % 1e4; if (E.mof > 0) { E.mof -= dt / 18; P.cheekPuff = max(P.cheekPuff, smooth(E.mof * 3)); } if (c === 'cheekStuff' && E.t > 1.9) E.mof = 1; if (E.sigk > .01) { const k = E.sigk; P.z -= .15 * k; P.hp += .12 * k; P.hz -= .05 * k; P.brow = max(P.brow, .7 * k); P.tailZ -= .5 * k; P.ear -= .3 * k; P.tail += .5 * k * sin(T * .012); }
      if (yo().petting) { camouflages(dt, T, idling, calmS); P.invis = max(P.invis, E.inv); } else E.skin = null;
      if (E.agb > .003) { const k = E.agb * free, bi = d.foot ? .7 : 1; P.pitch -= .2 * k * bi; P.hp -= .42 * k; P.z -= .07 * k; } if (E.orb && E.orb.est === 'mouth') P.mouth = max(P.mouth, .5);
      // physical layers: it leans, bends, and the loose parts arrive later
      const ax = (E.vx - ovx) / dt / S, ay = (E.vy - ovy) / dt / S / SP, loose = c === 'march' ? 1 - E.ag : 0, af = clamp(ax * cos(E.yaw) + ay * sin(E.yaw), -90, 90), as = clamp(-ax * sin(E.yaw) + ay * cos(E.yaw), -90, 90);
      E.curve = zoomIn(E.curve, clamp(E.wy * .05, -.36, .36), 12); E.inc = zoomIn(E.inc, clamp(E.wy * vu * .0034, -.26, .26), 10); [E.cab, E.cabv] = springTo(E.cab, E.cabv, clamp(af * .0036, -.18, .15), 15, .42, dt); [E.pe, E.pev] = springTo(E.pe, E.pev, loose * (-.055 * E.skid - .042 * clamp(abs(af) / 46, 0, 1) * step01(0, 3, vu)), 17, .34, dt);
      [E.or, E.orv] = springTo(E.or, E.orv, clamp(-vu * .02 - af * .003, -.45, .3) + E.al * .45, 19, .3, dt);[E.co, E.cov] = springTo(E.co, E.cov, clamp(-E.wy * .22, -1.1, 1.1), 11, .35, dt);
      { // the fabric: lifts with speed, carries on when it brakes and swings sideways on turns
        const w = E.cloth, falls = clamp(-(P.z - (w.pz ?? P.z)) / max(dt, .004) * .16, -.3, .55); w.pz = P.z; const m = calm.matches ? 0 : clamp(max((vu / 12) ** .85, -P.ear * 1.1 - .3) + falls * free, 0, 1.05); [w.v, w.vv] = springTo(w.v, w.vv, m, 8.5, .42, dt); w.v = clamp(w.v, 0, 1.15); [w.l, w.lv] = springTo(w.l, w.lv, clamp(E.wy * .075 - as * .0022, -.85, .85), 8, .34, dt); w.f = (w.f + dt * (calm.matches ? 0 : 1.7 + 9 * w.v)) % (TAU * 40);
      }
      [E.sway, E.vv] = springTo(E.sway, E.vv, clamp(-as * .0016, -.07, .07), 15, .28, dt);[E.gf, E.gfv] = springTo(E.gf, E.gfv, clamp(-af * .0014, -.06, .06), 15, .3, dt);
      P.curve = E.curve * free; P.inc = E.inc * free; P.pitch += E.cab * free * (1 - E.ag); P.z += clamp(E.pe, -.11, .05) * free * (1 - E.slideAmt); P.hz -= clamp(E.pe, -.1, .05) * .45 * free; P.x -= loose * .09 * E.skid;
      { const j = E.panting * step01(.25, .5, E.panting) * (1 - E.a) * free * (E.single ? 0 : 1); if (j > .01) { P.mouth = max(P.mouth, j * (.42 + .12 * sin(T * .024))); P.resp += j * (1 + sin(T * .024)); P.hz += j * .008 * sin(T * .024); } } P.ear += E.or; P.tail += E.co; P.gf += E.gf; E.al = zoomIn(E.al, E.alert && !E.single ? 1 : 0, 12);
      // the head follows the pointer (or whatever is being typed)
      { let ty2 = 0, tp = 0; const pm = peek && !calm.matches && ['march', 'sit', 'loading', 'yell', 'jump'].includes(c) ? lerp(1, .8, E.a) : 0;
        if (pm && E.G) { const h = E.G.hc, dx = (peek[0] - E.x) / S - h[0], dY = (peek[1] - E.y) / S - (h[1] * SP - h[2] * CP), y = .8, z = (y * SP - dY) / CP; ty2 = clamp(angle(Math.atan2(y, dx) - E.yaw), -1, 1) * pm; tp = clamp(Math.atan2(z, Math.hypot(dx, y)), -.5, .5) * pm * .8; }
        [E.mhy, E.mhyv] = springTo(E.mhy, E.mhyv, ty2, 11, .9, dt);[E.mhp, E.mhpv] = springTo(E.mhp, E.mhpv, tp, 11, .9, dt); P.hy += E.mhy * free; P.hp += E.mhp * free; if (pm) { E.ox = zoomIn(E.ox || 0, clamp((ty2 - E.mhy) * 2.4 + ty2 * .35, -1, 1), 20); E.oy = zoomIn(E.oy || 0, clamp((tp - E.mhp) * 2.4 + tp * .5, -1, 1), 20); P.mx += E.ox; P.my += E.oy; } }
      // hands: they go to the exact point being touched
      let wm = 0, zm = 0; const near = E.flank > 0 ? 0 : 1, H0 = E.G && E.G.paws;
      E.claw.forEach((g, i) => {
        let q = null; if (g.obj === 'keypress') { if (keyboard) q = [E.x - E.flank * t * (.6 + (i ? .09 : -.05)), keyboard[1]]; } else q = E.hold || g.obj || [E.mx, E.my]; if (!q) q = [E.mx, E.my];
        let X = 0, Y = 0, y = 0, z = 0; const aims = () => { X = (q[0] - E.x) / S + (E.dragging || E.hold || (E.btn === 1 && E.pointerDown) ? (i ? .1 : -.1) : 0), Y = (q[1] - E.y) / S; y = (H0 && H0[i] ? H0[i].a[1] : .1) + .14; z = (y * SP - Y) / CP; if (z < .1) { z = .1; y = (Y + .1 * CP) / SP; } }; aims(); const reach = 1 - step01(MM.touches === 'tongue' ? 1.8 : 1.45, MM.touches === 'tongue' ? 2.4 : 2.1, Math.hypot(X, Y));
        if (g.asks > T && !g.upTo && reach > .6) { g.upTo = T + g.ms; g.asks = 0; } g.touches = g.obj !== 'keypress' && !keyboard && !E.dragging && !E.hold;
        const mine = E.btn === 2 ? i === 1 : E.btn === 1 || E.dragging ? true : i === 0, holds = E.pointerDown && mine && !g.obj, w = T < g.upTo || holds || E.hold ? 1 : E.alert && !E.script && !E.single && i === near && E.a < .4 && !E.bulb && (c === 'march' || c === 'sit') ? .36 : keyboard && T < E.types && E.a < .4 ? .58 : 0; if (keyboard && T < E.types && T >= g.upTo) q = [E.x - E.flank * t * (.54 + (i ? .09 : -.05)), keyboard[1] - t * .13], aims();
        [g.w, g.v] = springTo(g.w, g.v, calm.matches ? 0 : w * reach * free * (1 - E.ag * .15), w > g.w ? (g.obj === 'keypress' ? 26 : 34) : 15, 1, dt); g.w = clamp(g.w, 0, 1); const k = 1 - Math.exp(-dt * (g.w < .15 ? 60 : g.obj === 'keypress' ? 24 : 34)); g.p = mix3(g.p, [X, y, z], k);
        if (g.w > .8 && !g.gave) { g.gave = true; const f = q; if (op.sound) playSound('tac'); if (op.onTouch) op.onTouch({ x: f[0], y: f[1], paw: i, double: E.claw[1 - i].w > .5 }); if (g.obj !== 'keypress' && !op.external) warn(doc.elementFromPoint(clamp(f[0], 0, innerWidth - 1), clamp(f[1], 0, innerHeight - 1)), 'tap', { x: f[0], y: f[1], paw: i }); }
        if (g.w > wm) { wm = g.w; zm = z; }
      });
      if (wm > .001) { const tq = MM.touches && E.claw.some(g => g.touches && g.w > .01), two = min(E.claw[0].w, E.claw[1].w), p = (tq ? .22 : MM.eight ? .12 : 1) * wm * (.1 + .3 * clamp((zm - .3) / .7, 0, 1)) * (1 + two * .35) * (1 - E.ag * .6); P.pitch += p; P.x += -d.L * (1 - cos(p)) + .05 * wm; P.z += d.L * sin(p) * .8; P.claw = E.claw; if (tq && MM.touches === 'tongue') P.mouth = max(P.mouth, .9 * step01(.3, .6, wm)); } if (MM.eight) P.arms = arms(dt, keyboard && T < E.types ? keyboard : null);
      // paws pinned to the ground while planted
      { const M = yo(), ev = feet.step({ gx: E.x / S, gy: E.y / S / SP, vx: gvx, vy: gvy, yaw: E.yaw, wy: E.wy, g: step, phase: E.phase, D: d, dt, active: c === 'march' && E.ag < .4 && E.slideAmt < .45, paws: E.G && E.G.paws, fixed: calm.matches || E.justNow !== op.pet }); E.justNow = op.pet; E.feet = feet.F; P.feet = feet.sale(E.x / S, E.y / S / SP, d);
        if (op.dust && !E.water) for (const i of ev) if (vu > 11 && Math.random() < .35 || E.skid > .4) dust(feet.F[i].x * S, feet.F[i].y * S * SP, E.skid > .4 ? 1.2 : .8); }
      E.pose = P;

      if (E.bulb && T < (E.types || 0) && c === 'march') { P.brow = max(P.brow, .4); P.tongue = max(P.tongue, .9); }
      // the object it is using: it appears and leaves gradually, even if the reaction is cut short
      { const K = CLIPS[c], id = K && K.ob || null; if (id && (id !== E.ob ? E.obk < .25 || !E.ob : true)) { if (id !== E.ob) E.obk = 0; E.ob = id; E.obt = E.t; E.obu = K.loop ? (esc8 ? E.tecF : E.t / K.d) % 1 : clamp(E.t / K.d, 0, 1); E.obd = esc8 ? { hurry: E.hurry } : E.datum; } const si = id && id === E.ob; E.obk = clamp(E.obk + dt * (si ? 6 : -7), 0, 1); if (!si) E.obt += dt; if (E.obk <= 0 && !si) E.ob = null; }
      // effects that come and go softly
      const fx = CLIPS[c] && CLIPS[c].fx || null; if (fx && fx !== E.fx) { if (E.fxk < .1 || !E.fx) { E.fx = fx; E.fxt = 0; } } E.fxt = (E.fxt || 0) + dt; E.fxk = zoomIn(E.fxk, fx && fx === E.fx ? 1 : 0, fx ? 9 : 12); if (E.fxk < .02 && !fx) E.fx = null;
      if (E.single === 'dryOff' && E.t > .15 && E.t < .8 && Math.random() < dt * 40) splash(1, 1.2);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, A); ctx.translate(W / 2, B0);
      const du = E.single && CLIPS[E.single] ? clamp(E.t / CLIPS[E.single].d, 0, 1) : E.forced && CLIPS[E.forced].loop ? E.t / CLIPS[E.forced].d % 1 : E.fx === 'speech' || E.fx === 'stars' ? 1 : 0;
      for (const g of E.drops) if (g.p) { g.x += g.vx * dt; g.y += g.vy * dt; g.r += S * .22 * dt; ctx.globalAlpha = .5 * max(0, 1 - (g.t - .2) / .42); ctx.fillStyle = '#d9c7a5'; ctx.beginPath(); ctx.ellipse(g.x - E.x, g.y - E.y, g.r * 1.3, g.r, 0, 0, TAU); ctx.fill(); } ctx.globalAlpha = 1;
      ballInMouth(true);
      E.G = paintAll(ctx, { pet: op.pet, age: E.age, color: op.color, head: E.viewOf.head, clothes: E.viewOf.clothes, S, pose: P, yaw: E.yaw, t: tms / 1000 % 1e4, u: du, fx: E.fxk > .02 ? E.fx : null, strengthFx: E.fxk, ob: E.ob && E.obk > .02 ? { id: E.ob, u: E.obu, t: E.obt, k: E.obk, datum: E.obd } : null, sideOf: E.sideOf, cloth: E.cloth, sway: E.sway, alert: E.al, skin: E.skin });
      if (E.drops.length) { E.drops = E.drops.filter(g => (g.t += dt) < .62); for (const g of E.drops) { if (g.p) continue; g.vy += 9.5 * S * dt; g.x += g.vx * dt; g.y += g.vy * dt; ctx.globalAlpha = 1 - (g.t / .62) ** 3; ctx.fillStyle = '#1c7f86'; ctx.beginPath(); ctx.arc(g.x - E.x, g.y - E.y, g.r + 1.4, 0, TAU); ctx.fill(); ctx.fillStyle = '#e2fffb'; ctx.beginPath(); ctx.arc(g.x - E.x, g.y - E.y, g.r, 0, TAU); ctx.fill(); } ctx.globalAlpha = 1; }
      ballInMouth(false); if (E.orb) drawBall();
      canvasEl.style.transform = `translate3d(${(E.x - W / 2).toFixed(2)}px,${(E.y - B0).toFixed(2)}px,0)`;
    }
    const hiddenDoc = () => { cancelAnimationFrame(raf); if (!doc.hidden) { ult = performance.now(); raf = requestAnimationFrame(frame); } };
    doc.addEventListener('visibilitychange', hiddenDoc); raf = requestAnimationFrame(frame);

    const api = {
      active: true, options: op, state: E, box, canvasEl, get friend() { return E.am; }, cape() { return { canvasEl, ve: E.seen, px: E.x - W / 2, py: E.y - B0 }; },
      feed: { // for whoever drives the mouse from outside
        move(x, y) { move({ clientX: x, clientY: y, pointerType: 'mouse', target: null }); }, pointerDown(b) { pointerDown({ clientX: E.mx, clientY: E.my, pointerType: 'mouse', button: b, target: null }); }, pointerUp, wheel(d) { wheel({ deltaX: 0, deltaY: d }); }, volume, event,
        mode(m) { if (E.mode === m) return; E.mode = m; clickDot.dataset.m = m; E.alert = m === 'click'; },
        scroll(dx, dy) { hist = []; E.mx += dx; E.my += dy; E.x = clamp(E.x + dx, -op.size, innerWidth + op.size); E.y = clamp(E.y + dy, -op.size, innerHeight + op.size); if (E.orb) { E.orb.x += dx; E.orb.y += dy; } if (E.am) E.am.feed.scroll(dx, dy); E.ax2 = E.ux2 = null; E.anchor = false; }
      },
      // play('cuddles'), play('sleep', 5000) or play('leftPaw', { x, y }) to tap a point
      play(c, o) {
        if (c === 'ball') { ball(o); return; } if (c === 'quirk') c = quirkOf(); if (c === 'trick') { const l = (op.tricks || TRICK_NAMES).filter(q => q !== E.ultT); c = E.ultT = l.length ? l[Math.floor(Math.random() * l.length)] : (op.tricks || [])[0] || 'tiltHead'; }
        if (!(c in CLIPS)) return; const ms = typeof o === 'number' ? o : o && o.ms; E.seen = true; E.gx = E.mx; E.gy = E.my; wakes();
        if (c === 'leftPaw' || c === 'rightPaw' || c === 'both') { const x = o && o.x != null ? o.x : E.x + cos(E.yaw) * op.size * .62, y = o && o.y != null ? o.y : E.y - op.size * .3; bump(c === 'both' ? [0, 1] : c === 'rightPaw' ? [1] : [0], x, y, ms || 170); return; }
        if (CLIPS[c].loop) { E.single = null; E.forced = c; clearTimeout(E.tf); E.tf = setTimeout(() => { E.forced = null; wakes(); }, ms || 2600); if (op.sound) playSound(c, op.pet); } else single(c);
      },
      ball, // ball() throws it from the pointer; ball({ x, y, vx, vy }) from wherever you like
      event, // event('delete'), event('create'), event('keypress'), event('music', true)…
      loading(si) { E.charge = si ? 1 : 0; wakes(); },
      ir(fn, peek) { E.seen = true; E.script = fn; E.peek = peek || null; E.bulb = null; E.gx = E.mx; E.gy = E.my; wakes(); },
      holdUp(x, y) { E.hold = x == null ? null : [x, y]; }, // holds a point with both hands; with no arguments it lets go
      rollOver(fza) { E.vr = clamp(E.vr + fza, -15, 15); wakes(); },
      release() { E.hold = null; E.forced = null; E.script = null; E.single = null; E.peek = null; E.ownPet = false; clearTimeout(E.tf); },
      growUp, // growUp(age): the growth spurt animation
      update(n) { const other = n.pet && n.pet !== op.pet; Object.assign(op, n); if (other || 'grow' in n) { E.cr = null; if (!op.grow && !('age' in n) && other) op.age = null; journal(); } else if ('age' in n && !E.cr) E.age = op.age; dressUp(); measureSize(); if (E.am || op.friend) flame(); if (thin && !op.external) root.classList.toggle('mc-on', !!op.hidePointer); },
      destroy() { livePet = false; returns(); cancelAnimationFrame(raf); clearTimeout(E.tf); for (const [n, f, d] of mineEls) d.removeEventListener(n, f, { capture: true }); doc.removeEventListener('visibilitychange', hiddenDoc); root.classList.remove('mc-on'); box.remove(); est.remove(); if (E.am) { E.am.destroy(); E.am = null; } if (!op.child) PetCursor.current = null; }
    };
    if (!op.child) PetCursor.current = api; flame(); return api;
  }
  // swaps every visible text for its translation, in place. Keys: the English text, plus 'a:Otter' (article) and 's:Anteater' (short name)
  PetCursor.translate = dict => {
    Object.assign(WORDS, dict); const label = x => { x.n = tr(x.n); };
    for (const M of Object.values(PETS)) { M.un = WORDS['a:' + M.name] || M.un; if (M.short) M.short = WORDS['s:' + M.name] || M.short; for (const k of ['name', 'motto', 'shout']) M[k] = tr(M[k]); Object.values(M.colors).forEach(label); }
    for (const t of [CLIPS, GARMENTS, SEASONS_OF]) Object.values(t).forEach(label);
    for (const k in SHORTS) SHORTS[k] = tr(SHORTS[k]); for (const e of STAGES) e[1] = tr(e[1]); for (const k in BABIES) delete BABIES[k];
  };
  PetCursor.current = null; PetCursor.PETS = PETS; PetCursor.CLIPS = CLIPS; PetCursor.EVENTS = EVENTS; PetCursor.GESTURES = GESTURES; PetCursor.TRICKS = TRICKS; PetCursor.STAGES = STAGES; PetCursor.GARMENTS = GARMENTS; PetCursor.SHORTS = SHORTS; PetCursor.putOn = putOn; PetCursor.SEASONS_OF = SEASONS_OF; PetCursor.seasonal = seasonal; PetCursor.dress = dress; PetCursor.growth = growth; PetCursor.ageAtDay = ageAtDay; PetCursor.babyOf = babyOf; PetCursor.EXPRESSIONS = Object.keys(CLIPS).filter(k => CLIPS[k].face); PetCursor.draw = draw; PetCursor.portrait = portrait; PetCursor.video = video; PetCursor.canVideo = () => !!typeVideo(); PetCursor.videoScene = videoScene; PetCursor.TILT = CAM; PetCursor.floorY = (clip, pet) => { const c = CLIPS[clip]; if (!c || !c.v) return 0; const M = PETS[pet] || PETS.capybara; return c.v / march(c.v, M.body, M).fr / c.d; }; // units per second at which the ground moves under a gait clip
  global.PetCursor = PetCursor;

  // automatic start from the attributes of the <script>
  const yo = typeof document !== 'undefined' && document.currentScript;
  if (yo && yo.dataset.pet) {
    const d = yo.dataset, ini = () => PetCursor({ pet: d.pet, ...(d.color && { color: d.color }), ...(d.head && { head: d.head }), ...(d.clothes && { clothes: d.clothes }), grow: d.grow === 'yes', ...(d.friend && { friend: d.friend }), ...(d.size && { size: +d.size }), ...(d.speed && { speed: +d.speed }), ...(d.volume && { volume: +d.volume }), touchToo: d.touchToo === 'yes', ...(d.water && { water: d.water }), sound: d.sound === 'yes', rest: d.rest !== 'no', reaction: d.reaction !== 'no', events: d.events !== 'no', footprints: d.footprints !== 'no' });
    document.body ? ini() : addEventListener('DOMContentLoaded', ini);
  }
})(typeof window !== 'undefined' ? window : globalThis);
