import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import type * as THREE from 'three';
import { ACCENT, HEADS, ramp, type SceneProps } from './config';
import { anodizedCover, machinedAluminium, Part, Stage, useBeatPosition } from './stage';

/**
 * Variant 1, exploded assembly: one TM head. Beats: assembled hero, parts separate along the cylinder axis and the
 * head tips over to show the chamber, a side profile for compression/squish, reassembly for fitment, settle for CTA.
 */
function ExplodedHead({ progress }: Pick<SceneProps, 'progress'>) {
    const beat = useBeatPosition(progress);
    const rig = useRef<THREE.Group>(null);
    const cover = useRef<THREE.Group>(null);
    const dome = useRef<THREE.Group>(null);
    const axis = useRef<THREE.Mesh>(null);

    useFrame(() => {
        const b = beat.current;
        const apart = ramp(b, 0, 1) - ramp(b, 2.2, 3);
        const tip = ramp(b, 0.2, 1) - ramp(b, 1.4, 2.2);
        const profile = ramp(b, 1.2, 2) - ramp(b, 2.4, 3);
        const settle = ramp(b, 3, 4);

        rig.current!.rotation.set(0.45 - tip * 2.1 - profile * 0.45, -0.6 + tip * 0.4 + b * 0.5 + settle * 0.3, 0);
        // lift by half the seat drop so the assembled pair, not the cover alone, is centred on the axis
        rig.current!.position.y = -HEADS.tm.seat / 2 + apart * 6 - settle * 6;
        cover.current!.position.y = apart * 36;
        dome.current!.position.y = HEADS.tm.seat - apart * 22;
        axis.current!.scale.y = Math.max(0.001, apart);
        (axis.current!.material as THREE.MeshBasicMaterial).opacity = apart * 0.8;
    });

    return (
        <group ref={rig}>
            <group ref={cover}>
                <Part model="coverTm" material={anodizedCover} />
            </group>
            <group ref={dome}>
                <Part model="domeTm" material={machinedAluminium} />
            </group>
            <mesh ref={axis}>
                <cylinderGeometry args={[0.25, 0.25, 130, 6]} />
                <meshBasicMaterial color={ACCENT} transparent opacity={0} depthWrite={false} />
            </mesh>
        </group>
    );
}

export default function SceneExploded({ progress, quality }: SceneProps) {
    return (
        <Stage quality={quality} camera={{ position: [0, 30, 340], fov: 30 }}>
            <ExplodedHead progress={progress} />
        </Stage>
    );
}
