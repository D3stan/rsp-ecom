import { type RefObject } from 'react';

/**
 * Three-free constants and scroll math for the cylinder-heads page. Kept apart from stage.tsx so the page chunk
 * can import them without pulling three.js in: the 3D code only loads with the lazy variant scene.
 */

export const MODELS = {
    domeRsp: '/models/cylinder-heads/001-cupola-cilindro-rsp.glb',
    domeTm: '/models/cylinder-heads/010-cupola-tm-inc-4_5-rdc-15.glb',
    domeYz: '/models/cylinder-heads/cupola-yz-inc1_1rdc15.glb',
    coverTm: '/models/cylinder-heads/copritesta-tm.glb',
    coverYz: '/models/cylinder-heads/copritesta-yz.glb',
    coverHsq: '/models/cylinder-heads/copritesta-hsq.glb',
} as const;

export type ModelKey = keyof typeof MODELS;

/**
 * Head assemblies. Both GLBs of a pair are centred on their own bounding box, so the insert must drop by `seat` mm
 * to sit in its pocket: its flange then lands flush with the cover's underside. Measured by rasterising the cover
 * and testing insert overlap per 0.25 mm step (TM is a sharp fit; HSQ pairs the generic RSP insert and keeps ~2%
 * contact noise). Use `seat` as the insert's y whenever it is shown assembled.
 */
export const HEADS = {
    tm: { cover: 'coverTm', dome: 'domeTm', seat: -16.5 },
    yz: { cover: 'coverYz', dome: 'domeYz', seat: -19.5 },
    hsq: { cover: 'coverHsq', dome: 'domeRsp', seat: -24 },
} as const satisfies Record<string, { cover: ModelKey; dome: ModelKey; seat: number }>;

/** Spec values encoded in the CAD file names (`rdc` = compression ratio, `inc` = squish angle in degrees). */
export const SPECS = {
    tm: { compression: 15, squish: 4.5 },
    yz: { compression: 15, squish: 1.1 },
} as const;

export const ACCENT = '#e5262b';
export const BACKGROUND = '#07080a';

export type Quality = { mobile: boolean; reducedMotion: boolean };

/** `progress` is 0..1 over the whole scroll track, written by the page's ScrollTrigger. */
export type SceneProps = { progress: RefObject<number>; quality: Quality };

export function detectQuality(): Quality {
    const query = (q: string) => window.matchMedia(q).matches;
    return {
        mobile: query('(max-width: 767px), (pointer: coarse)'),
        reducedMotion: query('(prefers-reduced-motion: reduce)'),
    };
}

/** Copy beats in scroll order: hero, chamber, compression, fitment, cta. */
export const BEAT_COUNT = 5;
/** Each beat section is BEAT_HEIGHT svh tall; its copy stays pinned for the first BEAT_HOLD svh of it. */
export const BEAT_HEIGHT = 150;
export const BEAT_HOLD = 50;

/**
 * Maps track progress to a beat position: an integer while a beat's copy is pinned (0 = hero ... 4 = cta) and a
 * fraction while scrolling between two beats. Scenes key every animation off this, so 3D and copy stay in sync.
 */
export function beatPosition(progress: number): number {
    const scrolled = progress * (BEAT_COUNT * BEAT_HEIGHT - 100);
    const index = Math.min(BEAT_COUNT - 1, Math.floor(scrolled / BEAT_HEIGHT));
    const local = scrolled - index * BEAT_HEIGHT;
    return Math.min(BEAT_COUNT - 1, index + Math.max(0, local - BEAT_HOLD) / (BEAT_HEIGHT - BEAT_HOLD));
}

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** 0 before `a`, 1 after `b`, smoothstep-eased in between. */
export const ramp = (p: number, a: number, b: number) => {
    const t = clamp01((p - a) / (b - a));
    return t * t * (3 - 2 * t);
};
