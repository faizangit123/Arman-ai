import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import type { State } from "../lib/types";

const motion: Record<State, number> = {
  IDLE: 0.12,
  LISTENING: 0.34,
  THINKING: 0.43,
  EXECUTING: 0.58,
  AWAITING_APPROVAL: 0.06,
  COMPLETED: 0.15,
  ERROR: 0.04,
};
// Each filament follows the same folded shell at a different latitude.
function point(u: number, v: number, t: number) {
  // A pleated ribbon curls around a tilted, asymmetric opening.
  const pleat = Math.cos(23 * u + 0.85 * Math.sin(v));
  const brim = (0.32 + 0.2 * Math.cos(u)) * Math.cos(v);
  const radius = 1.06 + brim + 0.14 * pleat + 0.17 * Math.cos(2 * u - 0.6);
  return [
    radius * Math.cos(u),
    radius * Math.sin(u),
    0.58 * Math.sin(v) + 0.38 * Math.sin(2 * u + t) + 0.12 * pleat,
  ];
}
export default function ArmanCore3D({ state }: { state: State }) {
  const host = useRef<HTMLDivElement>(null),
    current = useRef(state);
  const [fallback, setFallback] = useState(true);
  useEffect(() => {
    current.current = state;
  }, [state]);
  useEffect(() => {
    const node = host.current!;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: "low-power",
      });
    } catch {
      return;
    }
    node.appendChild(renderer.domElement);
    setFallback(false);
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
    const scene = new THREE.Scene(),
      camera = new THREE.PerspectiveCamera(32, 1, 0.1, 30);
    camera.position.z = 6.7;
    const sculpture = new THREE.Group();
    sculpture.rotation.set(0.83, -0.41, -0.42);
    scene.add(sculpture);
    // Batch all filaments into one GPU draw call; only transforms change per frame.
    const segments: number[] = [],
      colors: number[] = [];
    for (let n = 0; n < 118; n++) {
      const v = (n / 118) * Math.PI * 2;
      const color = new THREE.Color().setHSL(
        0.043 + (0.028 * n) / 118,
        0.54,
        0.25 + 0.43 * (0.5 + 0.5 * Math.cos(v - 0.5)),
      );
      let previous = point(0, v, 0);
      for (let i = 1; i <= 280; i++) {
        const next = point((i / 280) * Math.PI * 2, v, 0);
        segments.push(...previous, ...next);
        colors.push(color.r, color.g, color.b, color.r, color.g, color.b);
        previous = next;
      }
    }
    const shellGeometry = new THREE.BufferGeometry();
    shellGeometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(segments, 3),
    );
    shellGeometry.setAttribute(
      "color",
      new THREE.Float32BufferAttribute(colors, 3),
    );
    const shellMaterial = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.81,
    });
    sculpture.add(new THREE.LineSegments(shellGeometry, shellMaterial));
    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.54, 1),
      new THREE.MeshBasicMaterial({
        color: 0xa2633d,
        wireframe: true,
        transparent: true,
        opacity: 0.23,
      }),
    );
    sculpture.add(core);
    const dots = new Float32Array(58 * 3);
    for (let i = 0; i < 58; i++) {
      const a = i * 2.39996,
        r = 1.6 + 0.5 * Math.sin(i * 12.9);
      dots.set([r * Math.cos(a), r * Math.sin(a), 0.4 * Math.sin(i)], i * 3);
    }
    const field = new THREE.BufferGeometry();
    field.setAttribute("position", new THREE.BufferAttribute(dots, 3));
    const dust = new THREE.Points(
      field,
      new THREE.PointsMaterial({
        color: 0xd09b76,
        size: 0.016,
        transparent: true,
        opacity: 0.58,
      }),
    );
    scene.add(dust);
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0,
      visible = true,
      last = 0,
      phase = 0,
      speed = 0.12;
    function draw(now: number) {
      frame = 0;
      if (!visible || document.hidden) return;
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      speed += (motion[current.current] - speed) * 0.06;
      if (!reduce.matches) {
        phase += dt * speed;
        sculpture.rotation.z = -0.42 + phase * 0.23;
        sculpture.rotation.y = -0.41 + 0.27 * Math.sin(phase);
        dust.rotation.z = phase * 0.26;
      }
      sculpture.scale.set(
        1 + speed * 0.08 * Math.sin(phase * 3),
        1 - speed * 0.06 * Math.sin(phase * 3),
        1 + speed * 0.16 * Math.cos(phase * 2),
      );
      core.material.opacity = 0.14 + speed * 0.5;
      renderer.render(scene, camera);
      if (!reduce.matches) frame = requestAnimationFrame(draw);
    }
    function restart() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(draw);
    }
    const resize = new ResizeObserver(() => {
      const { width, height } = node.getBoundingClientRect();
      if (!height) return;
      renderer.setSize(width, height);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      restart();
    });
    resize.observe(node);
    const observer = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      restart();
    });
    observer.observe(node);
    const lost = (e: Event) => {
      e.preventDefault();
      visible = false;
      cancelAnimationFrame(frame);
      setFallback(true);
    };
    renderer.domElement.addEventListener("webglcontextlost", lost);
    document.addEventListener("visibilitychange", restart);
    reduce.addEventListener("change", restart);
    return () => {
      resize.disconnect();
      observer.disconnect();
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", restart);
      reduce.removeEventListener("change", restart);
      renderer.domElement.removeEventListener("webglcontextlost", lost);
      shellGeometry.dispose();
      shellMaterial.dispose();
      core.geometry.dispose();
      core.material.dispose();
      field.dispose();
      dust.material.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);
  return (
    <div
      className="core-art"
      ref={host}
      aria-label={"Arman core, " + state.toLowerCase()}
    >
      {fallback && (
        <svg viewBox="-190 -115 380 230" aria-hidden="true">
          {Array.from({ length: 76 }, (_, n) => {
            const path = Array.from({ length: 121 }, (_, i) => {
              const [x, y, z] = point(
                (i / 120) * Math.PI * 2,
                (n / 76) * 6.283,
                0,
              );
              return (
                (i ? "L" : "M") +
                (x * 60 + y * 15).toFixed(1) +
                " " +
                (y * 39 - z * 45 - x * 12).toFixed(1)
              );
            }).join(" ");
            return (
              <path
                key={n}
                d={path}
                stroke={n % 4 ? "#ba815b" : "#e6bc97"}
                fill="none"
                strokeWidth=".52"
              />
            );
          })}
        </svg>
      )}
    </div>
  );
}
