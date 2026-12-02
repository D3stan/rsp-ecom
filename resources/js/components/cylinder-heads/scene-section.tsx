import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { HEADS, ramp, type SceneProps } from './config';
import { anodizedCover, machinedAluminium, Part, Stage, useBeatPosition } from './stage';

/** Plane constant with nothing cut: farther than the widest part (~68 mm radius) from the axis. */
const OPEN = 90;
const { cover: COVER, dome: DOME, seat: SEAT } = HEADS.tm;

/**
 * Variant 3, turntable + section cut: one assembled TM head turns with scroll while a world-fixed plane facing the
 * camera cuts away the front half, so the chamber reads in profile. Once cut, head and insert part along their shared
 * axis (head up, insert down) through the compression beat, then reseat. The cut face is faked by a second,
 * back-face-only copy of the parts in bright bare aluminium: cutting anodized metal exposes raw stock.
 */
function SectionHead({ progress }: Pick<SceneProps, 'progress'>) {
    const beat = useBeatPosition(progress);
    const gl = useThree((s) => s.gl);
    const camera = useThree((s) => s.camera);
    const rig = useRef<THREE.Group>(null);
    const head = useRef<THREE.Group>(null);
    const insert = useRef<THREE.Group>(null);

    // keeps z <= constant: everything nearer the camera than the plane is cut away
    const plane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 0, -1), OPEN), []);
    const materials = useMemo(() => {
        const clip = (m: THREE.Material) => Object.assign(m.clone(), { clippingPlanes: [plane] });
        return {
            cover: clip(anodizedCover),
            dome: clip(machinedAluminium),
            // bright flat section colour like a CAD cut face; unlit and not tone-mapped so it stays saturated
            cap: new THREE.MeshBasicMaterial({
                color: '#ffc400',
                toneMapped: false,
                side: THREE.BackSide,
                clippingPlanes: [plane],
            }),
        };
    }, [plane]);

    useEffect(() => {
        gl.localClippingEnabled = true;
        return () => {
            gl.localClippingEnabled = false;
            Object.values(materials).forEach((m) => m.dispose());
        };
    }, [gl, materials]);

    useFrame(() => {
        const b = beat.current;
        const cut = ramp(b, 0.15, 1) - ramp(b, 2.4, 3.1);
        const split = ramp(b, 0.9, 1.7) - ramp(b, 2.2, 2.9);

        plane.constant = OPEN - cut * OPEN;
        materials.cap.visible = cut > 0.01;
        rig.current!.rotation.set(0.38 - cut * 0.26, -0.7 + b * 0.75, 0);
        // asymmetric so the insert stays above the copy that covers the lower half on phones
        head.current!.position.y = split * 38;
        insert.current!.position.y = SEAT - split * 10;

        // crane up and push in while the parts separate, pitching down onto the pair's midpoint, with a slow lateral
        // orbit drift; the yaw keeps the subject where the straight-ahead camera had it
        const drift = Math.sin(b * 1.3) * 16;
        camera.position.set(drift, 30 + split * 36, 340 - split * 25);
        camera.rotation.set(-split * 0.2, drift / 340, 0);
    });

    return (
        <group ref={rig}>
            <group ref={head}>
                <Part model={COVER} material={materials.cover} />
                <Part model={COVER} material={materials.cap} />
            </group>
            <group ref={insert}>
                <Part model={DOME} material={materials.dome} />
                <Part model={DOME} material={materials.cap} />
            </group>
        </group>
    );
}

export default function SceneSection({ progress, quality }: SceneProps) {
    return (
        <Stage quality={quality} camera={{ position: [0, 30, 340], fov: 30 }}>
            <SectionHead progress={progress} />
        </Stage>
    );
}
