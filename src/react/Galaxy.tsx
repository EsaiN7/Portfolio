import { Canvas, useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

const STAR_COUNT = 3000;
const FIELD_WIDTH = 20;
const FIELD_HEIGHT = 11;

function generateStars() {
    const positions = new Float32Array(STAR_COUNT * 3);
    const colors = new Float32Array(STAR_COUNT * 3);
    const scales = new Float32Array(STAR_COUNT);
    const phases = new Float32Array(STAR_COUNT);

    const white = new THREE.Color("#f8fafc");
    const blue = new THREE.Color("#60a5fa");
    const tmp = new THREE.Color();

    for (let i = 0; i < STAR_COUNT; i++) {
        const i3 = i * 3;

        positions[i3] = (Math.random() - 0.5) * FIELD_WIDTH;
        positions[i3 + 1] = (Math.random() - 0.5) * FIELD_HEIGHT;
        positions[i3 + 2] = (Math.random() - 0.5) * 4;

        tmp.copy(white).lerp(blue, Math.pow(Math.random(), 2));
        colors[i3] = tmp.r;
        colors[i3 + 1] = tmp.g;
        colors[i3 + 2] = tmp.b;

        scales[i] =
            Math.random() < 0.85
                ? Math.random() * 0.5 + 0.2
                : Math.random() * 1.1 + 0.8;
        phases[i] = Math.random() * Math.PI * 2;
    }

    return { positions, colors, scales, phases };
}

const vertexShader = /* glsl */ `
uniform float uTime;
uniform float uSize;
attribute float aScale;
attribute float aPhase;
attribute vec3 aColor;
varying vec3 vColor;
varying float vTwinkle;

void main() {
    vec4 modelPosition = modelMatrix * vec4(position, 1.0);

    float angle = uTime * 0.02;
    float c = cos(angle);
    float s = sin(angle);
    modelPosition.xy = mat2(c, -s, s, c) * modelPosition.xy;

    vTwinkle = 0.65 + 0.35 * sin(uTime * 1.2 + aPhase);

    vec4 viewPosition = viewMatrix * modelPosition;
    gl_Position = projectionMatrix * viewPosition;

    gl_PointSize = uSize * aScale * vTwinkle;
    gl_PointSize *= 6.0 / -viewPosition.z;

    vColor = aColor;
}
`;

const fragmentShader = /* glsl */ `
varying vec3 vColor;
varying float vTwinkle;

void main() {
    float d = distance(gl_PointCoord, vec2(0.5));
    float alpha = 1.0 - smoothstep(0.15, 0.5, d);
    gl_FragColor = vec4(vColor, alpha * vTwinkle * 0.85);
}
`;

const MAX_DELTA = 0.05;

/* Parallax: how far (in world units) the camera may lean toward the cursor,
   and what fraction of the remaining distance it closes each frame. */
const PARALLAX_RANGE_X = 0.35;
const PARALLAX_RANGE_Y = 0.25;
const PARALLAX_EASE = 0.04;

function StarField({ parallax }: { parallax: boolean }) {
    const { positions, colors, scales, phases } = useMemo(generateStars, []);
    const materialRef = useRef<THREE.ShaderMaterial>(null);
    const pointerTarget = useRef({ x: 0, y: 0 });

    useEffect(() => {
        const onPointerMove = (event: PointerEvent) => {
            // Normalize screen pixels (-1..1 both axes); Y flips because
            // screen coordinates grow downward but world coordinates grow up.
            pointerTarget.current.x =
                (event.clientX / window.innerWidth) * 2 - 1;
            pointerTarget.current.y =
                -(event.clientY / window.innerHeight) * 2 + 1;
        };

        window.addEventListener("pointermove", onPointerMove);
        return () => window.removeEventListener("pointermove", onPointerMove);
    }, []);

    useFrame((state, delta) => {
        if (materialRef.current) {
            materialRef.current.uniforms.uTime.value += Math.min(delta, MAX_DELTA);
        }

        // Lazy chase: close a fixed fraction of the remaining gap each frame.
        // When parallax is off, the target is home (0,0), so a live toggle
        // makes the camera glide back instead of snapping.
        const goalX = parallax ? pointerTarget.current.x * PARALLAX_RANGE_X : 0;
        const goalY = parallax ? pointerTarget.current.y * PARALLAX_RANGE_Y : 0;
        state.camera.position.x += (goalX - state.camera.position.x) * PARALLAX_EASE;
        state.camera.position.y += (goalY - state.camera.position.y) * PARALLAX_EASE;
    });

    return (
        <points frustumCulled={false}>
            <bufferGeometry>
                <bufferAttribute attach="attributes-position" args={[positions, 3]} />
                <bufferAttribute attach="attributes-aColor" args={[colors, 3]} />
                <bufferAttribute attach="attributes-aScale" args={[scales, 1]} />
                <bufferAttribute attach="attributes-aPhase" args={[phases, 1]} />
            </bufferGeometry>

            <shaderMaterial
                ref={materialRef}
                vertexShader={vertexShader}
                fragmentShader={fragmentShader}
                uniforms={{
                    uTime: { value: 0 },
                    uSize: { value: 14 },
                }}
                transparent
                depthWrite={false}
                blending={THREE.AdditiveBlending}
                vertexColors
            />
        </points>
    );
}

export default function Galaxy() {
    const [pageVisible, setPageVisible] = useState(true);
    const [reducedMotion, setReducedMotion] = useState(false);

    useEffect(() => {
        const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
        setReducedMotion(motionQuery.matches);

        const onVisibilityChange = () => setPageVisible(!document.hidden);
        const onMotionPreferenceChange = (event: MediaQueryListEvent) =>
            setReducedMotion(event.matches);

        document.addEventListener("visibilitychange", onVisibilityChange);
        motionQuery.addEventListener("change", onMotionPreferenceChange);

        return () => {
            document.removeEventListener("visibilitychange", onVisibilityChange);
            motionQuery.removeEventListener("change", onMotionPreferenceChange);
        };
    }, []);

    const frameloop: "always" | "demand" | "never" = reducedMotion
        ? "demand"
        : pageVisible
          ? "always"
          : "never";

    return (
        <Canvas
            camera={{ position: [0, 0, 6], fov: 55 }}
            dpr={[1, 2]}
            frameloop={frameloop}
            className="!absolute !inset-0 motion-safe:animate-[fade-in_0.8s_ease-out]"
            gl={{ antialias: false, powerPreference: "high-performance" }}
        >
            <StarField parallax={!reducedMotion} />
        </Canvas>
    );
}
