"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";

const VERTEX_SHADER = /* glsl */ `
  precision highp float;
  varying vec3 vNormal;
  varying vec3 vPosition;
  varying vec3 vViewDir;

  void main() {
    vNormal = normalize(normalMatrix * normal);
    vPosition = position;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    vViewDir = normalize(-mvPosition.xyz);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  precision highp float;
  uniform float uTime;
  varying vec3 vNormal;
  varying vec3 vPosition;
  varying vec3 vViewDir;

  // High-precision 3D value noise for smooth continents on mobile GPUs
  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(
        mix(hash(i + vec3(0.0, 0.0, 0.0)), hash(i + vec3(1.0, 0.0, 0.0)), f.x),
        mix(hash(i + vec3(0.0, 1.0, 0.0)), hash(i + vec3(1.0, 1.0, 0.0)), f.x),
        f.y
      ),
      mix(
        mix(hash(i + vec3(0.0, 0.0, 1.0)), hash(i + vec3(1.0, 0.0, 1.0)), f.x),
        mix(hash(i + vec3(0.0, 1.0, 1.0)), hash(i + vec3(1.0, 1.0, 1.0)), f.x),
        f.y
      ),
      f.z
    );
  }

  float fbm(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 5; i++) {
      v += a * noise(p);
      p = p * 2.04 + vec3(0.13, 0.27, 0.09);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 p = normalize(vPosition);
    float continent = fbm(p * 2.5 + vec3(0.0, uTime * 0.025, 0.0));
    float detail = fbm(p * 6.4 - vec3(uTime * 0.015, 0.0, 0.0));
    float h = continent * 0.78 + detail * 0.22;

    // Deep obsidian ocean
    vec3 ocean = vec3(0.042, 0.052, 0.048);

    // Thermal spectrum
    vec3 cyan = vec3(0.46, 0.84, 0.92);
    vec3 citron = vec3(0.87, 0.95, 0.47);
    vec3 coral = vec3(0.95, 0.49, 0.32);
    vec3 violet = vec3(0.75, 0.62, 0.98);

    float landMask = smoothstep(0.495, 0.522, h);
    float heat = clamp((h - 0.5) * 4.2, 0.0, 1.0);

    vec3 thermal = mix(cyan, violet, smoothstep(0.0, 0.35, heat));
    thermal = mix(thermal, coral, smoothstep(0.3, 0.7, heat));
    thermal = mix(thermal, citron, smoothstep(0.65, 1.0, heat));

    // Crisp coastline glow
    float coast = smoothstep(0.48, 0.505, h) * (1.0 - smoothstep(0.505, 0.53, h));
    vec3 color = mix(ocean, thermal, landMask);
    color += cyan * coast * 0.48;

    // Subtle pulsing city hotspots on land
    float pulse = 0.5 + 0.5 * sin(uTime * 2.2 + p.x * 12.0 + p.z * 9.0);
    float hotspot = smoothstep(0.72, 0.76, detail) * landMask * pulse;
    color += citron * hotspot * 0.45;

    // Smooth Fresnel atmospheric halo
    float fresnel = pow(1.0 - max(dot(vNormal, vViewDir), 0.0), 2.8);
    color += mix(citron, cyan, 0.5) * fresnel * 0.45;

    gl_FragColor = vec4(color, 1.0);
  }
`;

export function ThermalGlobe({ className = "" }: { className?: string }) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
    camera.position.z = 3.25;

    const geometry = new THREE.SphereGeometry(1, 64, 64);
    const uniforms = {
      uTime: { value: 0 },
    };

    const material = new THREE.ShaderMaterial({
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      uniforms,
    });

    const globe = new THREE.Mesh(geometry, material);
    globe.rotation.x = 0.25;
    scene.add(globe);

    const resize = () => {
      if (!container || !renderer) return;
      const width = container.clientWidth;
      const height = container.clientHeight;
      if (width === 0 || height === 0) return;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(container);

    let isDragging = false;
    let prevX = 0;
    let prevY = 0;
    let velocityX = 0.0022;
    let velocityY = 0;

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      prevX = e.clientX;
      prevY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging) return;
      const dx = e.clientX - prevX;
      const dy = e.clientY - prevY;
      prevX = e.clientX;
      prevY = e.clientY;
      velocityX = dx * 0.005;
      velocityY = dy * 0.004;
    };

    const onPointerUp = () => {
      isDragging = false;
    };

    const dom = renderer.domElement;
    dom.style.width = "100%";
    dom.style.height = "100%";
    dom.style.touchAction = "pan-y";
    dom.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);

    let rafId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      uniforms.uTime.value = clock.getElapsedTime();

      if (!isDragging) {
        velocityX = THREE.MathUtils.lerp(velocityX, 0.0022, 0.03);
        velocityY = THREE.MathUtils.lerp(velocityY, 0, 0.05);
      }
      globe.rotation.y += velocityX;
      globe.rotation.x = THREE.MathUtils.clamp(globe.rotation.x + velocityY, -0.8, 0.8);

      renderer?.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
      dom.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      geometry.dispose();
      material.dispose();
      renderer?.dispose();
      if (dom.parentNode === container) {
        container.removeChild(dom);
      }
    };
  }, []);

  return (
    <div className={`relative aspect-square w-full ${className}`}>
      <div
        className="pointer-events-none absolute inset-6 rounded-full opacity-40 blur-2xl"
        style={{
          background:
            "radial-gradient(circle, rgba(118,215,234,0.35), rgba(221,242,121,0.2) 55%, transparent 75%)",
        }}
      />
      <div
        ref={containerRef}
        className="relative h-full w-full cursor-grab active:cursor-grabbing"
        aria-label="Interactive 3D thermal globe"
      />
    </div>
  );
}
