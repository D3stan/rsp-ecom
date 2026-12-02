import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { type ComponentType, lazy, type ReactNode, Suspense, useEffect, useRef, useState } from 'react';
import { BEAT_COUNT, BEAT_HEIGHT, detectQuality, type Quality, type SceneProps, SPECS } from './config';

export type Variant = 1 | 2 | 3;

// Each scene is its own chunk: three.js and the GLBs load only on this page, after the copy has painted.
const SCENES: Partial<Record<Variant, ComponentType<SceneProps>>> = {
    1: lazy(() => import('./scene-exploded')),
};

const FITMENT = ['TM', 'YZ', 'HSQ'];

function Poster({ label }: { label: string }) {
    return (
        <div className="absolute inset-0 grid place-items-center" role="status" aria-label={label}>
            <div className="size-56 animate-pulse rounded-full bg-[radial-gradient(circle,rgba(217,220,225,0.18),transparent_65%)] md:size-96" />
        </div>
    );
}

/** A spec number; in variant 3 it counts up from zero when its beat scrolls in. */
function SpecValue({ value, decimals = 0, suffix, countUp }: { value: number; decimals?: number; suffix: string; countUp: boolean }) {
    const ref = useRef<HTMLSpanElement>(null);
    useEffect(() => {
        const el = ref.current;
        if (!countUp || !el) {
            return;
        }
        const counter = { v: 0 };
        const tween = gsap.to(counter, {
            v: value,
            duration: 1.4,
            ease: 'power3.out',
            onUpdate: () => (el.textContent = counter.v.toFixed(decimals)),
            scrollTrigger: { trigger: el, start: 'top 85%', toggleActions: 'play none none reset' },
        });
        return () => {
            tween.scrollTrigger?.kill();
            tween.kill();
        };
    }, [value, decimals, countUp]);

    return (
        <span className="tabular-nums">
            <span ref={ref}>{value.toFixed(decimals)}</span>
            <span className="text-white/40">{suffix}</span>
        </span>
    );
}

function Beat({ eyebrow, children }: { eyebrow: string; children: ReactNode }) {
    return (
        <section data-beat style={{ height: `${BEAT_HEIGHT}svh` }} className="relative">
            <div className="sticky top-0 flex h-svh items-end px-6 pb-[max(2.5rem,calc(env(safe-area-inset-bottom)+1.5rem))] md:items-center md:px-12 md:pb-0 lg:px-20">
                <div data-reveal className="max-w-md md:max-w-lg">
                    <p className="mb-4 text-xs font-medium tracking-[0.24em] text-[#e5262b] uppercase">{eyebrow}</p>
                    {children}
                </div>
            </div>
        </section>
    );
}

/**
 * The whole scroll experience, free of Laravel and Inertia so the same component renders inside the shop page
 * (pages/cylinder-heads.tsx) and in the standalone static preview build (cylinder-heads-preview/).
 */
export default function CylinderHeadsExperience({
    variant,
    t,
    productsHref,
}: {
    variant: Variant;
    t: (key: string) => string;
    productsHref: string;
}) {
    const trackRef = useRef<HTMLDivElement>(null);
    const progress = useRef(0);
    // null until mounted: SSR and the first paint show the poster, and quality is read once from the real device
    const [quality, setQuality] = useState<Quality | null>(null);
    const variants = Object.keys(SCENES).map(Number) as Variant[];
    const Scene = (SCENES[variant] ?? SCENES[variants[0]])!;

    useEffect(() => setQuality(detectQuality()), []);

    useEffect(() => {
        if (!quality || !trackRef.current) {
            return;
        }
        gsap.registerPlugin(ScrollTrigger);
        const ctx = gsap.context(() => {
            ScrollTrigger.create({
                trigger: trackRef.current,
                start: 'top top',
                end: 'bottom bottom',
                onUpdate: (self) => (progress.current = self.progress),
            });
            if (quality.reducedMotion) {
                return;
            }
            gsap.utils.toArray<HTMLElement>('[data-reveal]').forEach((el) => {
                gsap.from(el.children, {
                    autoAlpha: 0,
                    y: 28,
                    duration: 0.9,
                    ease: 'power3.out',
                    stagger: 0.08,
                    scrollTrigger: { trigger: el.closest('[data-beat]'), start: 'top 70%', toggleActions: 'play none none reverse' },
                });
            });
        }, trackRef);
        return () => ctx.revert();
    }, [quality, variant]);

    const h2 = 'text-[clamp(2.25rem,9vw,4.5rem)] leading-[0.95] font-semibold tracking-[-0.03em] text-balance';
    const body = 'mt-5 text-base leading-relaxed text-white/60 md:text-lg';

    return (
        <>
            <div className="bg-[#07080a] text-white">
                <div ref={trackRef} className="relative" style={{ height: `${BEAT_COUNT * BEAT_HEIGHT}svh` }}>
                    <div className="sticky top-0 h-svh w-full overflow-hidden">
                        {quality ? (
                            <Suspense fallback={<Poster label={t('cylinder_heads.loading')} />}>
                                <Scene key={variant} progress={progress} quality={quality} />
                            </Suspense>
                        ) : (
                            <Poster label={t('cylinder_heads.loading')} />
                        )}
                        {/* keeps copy legible over the model on phones, where they share the screen */}
                        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-[#07080a] via-[#07080a]/70 to-transparent md:hidden" />
                    </div>

                    <div className="absolute inset-0">
                        <Beat eyebrow={t('cylinder_heads.eyebrow')}>
                            <h1 className={h2}>{t('cylinder_heads.hero_title')}</h1>
                            <p className={body}>{t('cylinder_heads.hero_text')}</p>
                            <p className="mt-10 text-xs tracking-[0.2em] text-white/40 uppercase">{t('cylinder_heads.scroll_hint')}</p>
                        </Beat>
                        <Beat eyebrow={t('cylinder_heads.chamber_eyebrow')}>
                            <h2 className={h2}>{t('cylinder_heads.chamber_title')}</h2>
                            <p className={body}>{t('cylinder_heads.chamber_text')}</p>
                        </Beat>
                        <Beat eyebrow={t('cylinder_heads.compression_eyebrow')}>
                            <h2 className={h2}>{t('cylinder_heads.compression_title')}</h2>
                            <p className={body}>{t('cylinder_heads.compression_text')}</p>
                            <dl className="mt-8 grid grid-cols-2 gap-x-6 gap-y-6 border-t border-white/10 pt-6">
                                {(Object.keys(SPECS) as (keyof typeof SPECS)[]).map((model) => (
                                    <div key={model} className="space-y-3">
                                        <p className="text-xs font-medium tracking-[0.2em] text-white/40 uppercase">{model}</p>
                                        <div>
                                            <dt className="text-xs text-white/50">{t('cylinder_heads.compression_ratio')}</dt>
                                            <dd className="text-3xl font-semibold md:text-4xl">
                                                <SpecValue value={SPECS[model].compression} suffix=":1" countUp={variant === 3} />
                                            </dd>
                                        </div>
                                        <div>
                                            <dt className="text-xs text-white/50">{t('cylinder_heads.squish_angle')}</dt>
                                            <dd className="text-3xl font-semibold md:text-4xl">
                                                <SpecValue value={SPECS[model].squish} decimals={1} suffix="°" countUp={variant === 3} />
                                            </dd>
                                        </div>
                                    </div>
                                ))}
                            </dl>
                        </Beat>
                        <Beat eyebrow={t('cylinder_heads.fitment_eyebrow')}>
                            <h2 className={h2}>{t('cylinder_heads.fitment_title')}</h2>
                            <p className={body}>{t('cylinder_heads.fitment_text')}</p>
                            <ul className="mt-8 flex gap-6 text-4xl font-semibold tracking-tight text-white/90 md:text-5xl">
                                {FITMENT.map((name) => (
                                    <li key={name}>{name}</li>
                                ))}
                            </ul>
                        </Beat>
                        <Beat eyebrow={t('cylinder_heads.eyebrow')}>
                            <h2 className={h2}>{t('cylinder_heads.cta_title')}</h2>
                            <a
                                href={productsHref}
                                className="mt-8 inline-flex h-12 items-center rounded-full bg-[#e5262b] px-7 text-sm font-semibold text-black transition-colors hover:bg-white focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none"
                            >
                                {t('cylinder_heads.cta_button')}
                            </a>
                        </Beat>
                    </div>
                </div>
            </div>

            {variants.length > 1 && (
                <nav
                    aria-label={t('cylinder_heads.variant')}
                    className="fixed top-[calc(env(safe-area-inset-top)+5rem)] right-4 z-40 flex gap-1 rounded-full border border-white/10 bg-black/50 p-1 backdrop-blur"
                >
                    {variants.map((v) => (
                        <a
                            key={v}
                            href={`?v=${v}`}
                            aria-current={v === variant ? 'page' : undefined}
                            aria-label={`${t('cylinder_heads.variant')} ${v}`}
                            className={`grid size-8 place-items-center rounded-full text-xs font-semibold ${v === variant ? 'bg-white text-black' : 'text-white/60 hover:text-white'}`}
                        >
                            {v}
                        </a>
                    ))}
                </nav>
            )}
        </>
    );
}
