import { useFrame } from '@react-three/fiber';
import { DepthOfField, EffectComposer } from '@react-three/postprocessing';
import type { DepthOfFieldEffect } from 'postprocessing';
import { useRef } from 'react';
import * as THREE from 'three';
import { HEADS, ramp, type SceneProps } from './config';
import { anodizedCover, machinedAluminium, Part, Stage, useBeatPosition } from './stage';

/**
 * Variant 2, orbit gallery: three empty head covers float above their three loose inserts (gentle bob and drift
 * only). The camera sweeps steadily around the group in one direction, easing between beat keys and holding each
 * key while its copy is pinned. From fitment into the CTA every insert flies up into its own cover and seats at
 * HEADS[...].seat, so the final pull-back shows three complete heads.
 */

type Assembly = { head: keyof typeof HEADS; position: [number, number, number]; yaw: number; phase: number };

const ASSEMBLIES: Assembly[] = [
    { head: 'tm', position: [0, 95, 0], yaw: 0.3, phase: 0 },
    { head: 'yz', position: [-150, 110, 60], yaw: 0.6, phase: 1.7 },
    { head: 'hsq', position: [150, 95, -110], yaw: -0.4, phase: 3.4 },
];

/** Where a loose insert hovers, in its head's local frame: below and in front, so it rises straight into the pocket. */
const FLOAT = { y: -125, z: 50 };

const looseInsert = (a: Assembly) =>
    new THREE.Vector3(a.position[0] + FLOAT.z * Math.sin(a.yaw), a.position[1] + FLOAT.y, a.position[2] + FLOAT.z * Math.cos(a.yaw));
const TM_INSERT = looseInsert(ASSEMBLIES[0]);
const BETWEEN_INSERTS = looseInsert(ASSEMBLIES[0]).add(looseInsert(ASSEMBLIES[1])).multiplyScalar(0.5);

/** Camera keys in orbit form around a target: [desktop, mobile] radius, azimuth from +Z, elevation (radians). */
type Key = { target: THREE.Vector3; radius: [number, number]; azimuth: number; elevation: number };

// azimuth only ever decreases, so the whole scroll is one steady sweep around the group
const KEYS: Key[] = [
    { target: new THREE.Vector3(0, 45, -60), radius: [620, 900], azimuth: 1.4, elevation: 0.3 }, // hero
    { target: TM_INSERT, radius: [230, 270], azimuth: 0.45, elevation: 0.08 }, // chamber, facing the TM insert's chamber
    { target: BETWEEN_INSERTS, radius: [430, 560], azimuth: 0.2, elevation: 0.1 }, // compression: TM + YZ inserts side by side
    { target: new THREE.Vector3(0, 75, -70), radius: [560, 950], azimuth: -2.6, elevation: 0.35 }, // fitment, from behind
    { target: new THREE.Vector3(0, 75, -70), radius: [760, 1080], azimuth: 0.35 - Math.PI * 2, elevation: 0.35 }, // cta
];

function Constellation({ progress, quality }: SceneProps) {
    const beat = useBeatPosition(progress);
    const heads = useRef<(THREE.Group | null)[]>([]);
    const inserts = useRef<(THREE.Group | null)[]>([]);
    const dof = useRef<DepthOfFieldEffect>(null);
    const look = useRef(new THREE.Vector3());
    const radiusIndex = quality.mobile ? 1 : 0;

    useFrame(({ camera, clock }) => {
        const b = beat.current;
        const segment = Math.min(3, Math.floor(b));
        const f = ramp(b - segment, 0, 1);
        const from = KEYS[segment];
        const to = KEYS[segment + 1];
        const radius = THREE.MathUtils.lerp(from.radius[radiusIndex], to.radius[radiusIndex], f);
        const azimuth = THREE.MathUtils.lerp(from.azimuth, to.azimuth, f);
        const elevation = THREE.MathUtils.lerp(from.elevation, to.elevation, f);
        look.current.lerpVectors(from.target, to.target, f);
        camera.position.set(
            look.current.x + radius * Math.cos(elevation) * Math.sin(azimuth),
            look.current.y + radius * Math.sin(elevation),
            look.current.z + radius * Math.cos(elevation) * Math.cos(azimuth),
        );
        camera.lookAt(look.current);
        dof.current?.target?.copy(look.current);

        const time = quality.reducedMotion ? 0 : clock.elapsedTime;
        const seated = ramp(b, 3.05, 3.85); // fitment into CTA: inserts fly home

        ASSEMBLIES.forEach((a, i) => {
            heads.current[i]!.position.y = a.position[1] + Math.sin(time * 0.6 + a.phase) * 4;
            heads.current[i]!.rotation.y = a.yaw + Math.sin(time * 0.25 + a.phase) * 0.08 * (1 - seated);

            const upright = ramp(seated, 0, 0.55); // stands the insert up and slides it under the pocket first
            const rise = ramp(seated, 0.45, 1); // then pushes it straight up into its seat
            const insert = inserts.current[i]!;
            insert.position.set(
                0,
                THREE.MathUtils.lerp(FLOAT.y + Math.sin(time * 0.9 + a.phase) * 5 * (1 - seated), HEADS[a.head].seat, rise),
                THREE.MathUtils.lerp(FLOAT.z, 0, upright),
            );
            // chamber (-Y) faces the head's +Z while loose, with a slow drift; upright before it rises into the pocket
            insert.rotation.set((-Math.PI / 2) * (1 - upright), Math.sin(time * 0.3 + a.phase) * 0.12 * (1 - upright), 0);
        });
    });

    return (
        <>
            {ASSEMBLIES.map((a, i) => (
                <group key={a.head} ref={(g) => void (heads.current[i] = g)} position={a.position} rotation-y={a.yaw}>
                    <Part model={HEADS[a.head].cover} material={anodizedCover} />
                    <group ref={(g) => void (inserts.current[i] = g)} position={[0, FLOAT.y, FLOAT.z]} rotation-x={-Math.PI / 2}>
                        <Part model={HEADS[a.head].dome} material={machinedAluminium} />
                    </group>
                </group>
            ))}
            {!quality.mobile && (
                <EffectComposer multisampling={4}>
                    <DepthOfField ref={dof} target={[0, 0, 0]} worldFocusRange={90} bokehScale={3} />
                </EffectComposer>
            )}
        </>
    );
}

export default function SceneOrbit({ progress, quality }: SceneProps) {
    return (
        <Stage quality={quality} camera={{ position: [0, 200, 700], fov: 30 }}>
            <Constellation progress={progress} quality={quality} />
        </Stage>
    );
}
