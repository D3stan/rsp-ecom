import { ContactShadows, Environment, Lightformer, useGLTF } from '@react-three/drei';
import { Canvas, type ThreeElements, useFrame, useThree } from '@react-three/fiber';
import { type ReactNode, type RefObject, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { ACCENT, BACKGROUND, beatPosition, type ModelKey, MODELS, type Quality } from './config';

/**
 * Shared studio for the cylinder-heads scroll scenes. Units are millimetres (the GLBs are exported in mm, Y-up,
 * centred on their own axis). Each variant scene is a child of <Stage> and reads scroll progress (0..1 over the
 * whole scroll track) from `progress.current` inside useFrame; the page writes it from a GSAP ScrollTrigger, so
 * scrolling stays native and nothing here hijacks touch momentum.
 */

/**
 * Beat position (see beatPosition) damped toward the scroll target every frame, so a flick on a phone glides
 * instead of snapping. Call it before the scene's own useFrame so the scene reads this frame's value.
 */
export function useBeatPosition(progress: RefObject<number>) {
    const position = useRef(beatPosition(progress.current ?? 0));
    useFrame((_, delta) => {
        position.current = THREE.MathUtils.damp(position.current, beatPosition(progress.current ?? 0), 4, Math.min(delta, 0.1));
    });
    return position;
}

export const machinedAluminium = new THREE.MeshPhysicalMaterial({
    color: '#d9dce1',
    metalness: 1,
    roughness: 0.24,
    clearcoat: 0.3,
    clearcoatRoughness: 0.4,
});

/** Red anodized aluminium: a dyed oxide layer reads as coloured metal with a hard, slightly glossy skin. */
export const anodizedCover = new THREE.MeshPhysicalMaterial({
    color: '#b5121b',
    metalness: 0.85,
    roughness: 0.3,
    clearcoat: 1,
    clearcoatRoughness: 0.18,
});

/** One CAD part with a shared material. Clones the cached scene so the same GLB can appear twice. */
export function Part({ model, material, ...props }: { model: ModelKey; material: THREE.Material } & Omit<ThreeElements['group'], 'children'>) {
    const { scene } = useGLTF(MODELS[model], false, true);
    const object = useMemo(() => {
        const clone = scene.clone(true);
        clone.traverse((child) => {
            if ((child as THREE.Mesh).isMesh) {
                (child as THREE.Mesh).material = material;
            }
        });
        return clone;
    }, [scene, material]);

    return (
        <group {...props}>
            <primitive object={object} />
        </group>
    );
}

/**
 * Frames the subject for the viewport: zooms out on portrait phones so the ~110 mm head fits the narrow width, and
 * on wide screens shifts the frame so the model sits right of the left-aligned copy, without moving the scene.
 */
function FrameFit() {
    const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
    const { width, height } = useThree((s) => s.size);
    useEffect(() => {
        const portrait = width < height;
        camera.zoom = Math.min(0.8, (width / height) * 1.15);
        // shift the rendered frame: model up into the top half on portrait phones, right of the copy on desktop
        camera.setViewOffset(width, height, width >= 1024 ? -width * 0.24 : 0, portrait ? height * 0.16 : 0, width, height);
        camera.updateProjectionMatrix();
    }, [camera, width, height]);
    return null;
}

export function Stage({
    quality,
    children,
    camera,
}: {
    quality: Quality;
    children: ReactNode;
    camera?: { position: [number, number, number]; fov?: number };
}) {
    const { mobile, reducedMotion } = quality;
    return (
        <Canvas
            dpr={mobile ? [1, 1.5] : [1, 2]}
            gl={{ antialias: !mobile, powerPreference: 'high-performance' }}
            camera={{ position: camera?.position ?? [0, 40, 320], fov: camera?.fov ?? 30, near: 1, far: 3000 }}
            frameloop={reducedMotion ? 'demand' : 'always'}
            className="!touch-auto"
        >
            <color attach="background" args={[BACKGROUND]} />
            <FrameFit />
            <Environment resolution={mobile ? 64 : 256} frames={1}>
                <color attach="background" args={['#15171b']} />
                <Lightformer form="rect" intensity={4} position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[12, 8, 1]} />
                <Lightformer form="rect" intensity={3} position={[-6, 1, 3]} rotation-y={Math.PI / 2} scale={[10, 3, 1]} />
                <Lightformer form="rect" intensity={2.5} position={[6, 1, -2]} rotation-y={-Math.PI / 2} scale={[10, 3, 1]} />
                <Lightformer form="rect" intensity={1.5} position={[0, 2, 8]} scale={[10, 2, 1]} />
                <Lightformer form="ring" color={ACCENT} intensity={1.2} position={[4, -2, -6]} scale={3} />
            </Environment>
            <ContactShadows
                position={[0, -70, 0]}
                opacity={0.45}
                scale={320}
                blur={2.6}
                far={160}
                resolution={mobile ? 256 : 512}
                frames={mobile || reducedMotion ? 1 : Infinity}
                color="#000000"
            />
            {children}
        </Canvas>
    );
}
