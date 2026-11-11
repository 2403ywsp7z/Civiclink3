import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { useTheme } from '../../context/ThemeContext';
import { tokenColor } from '../../utils/theme';

interface AntigravityBackgroundProps {
  interactive?: boolean;
  /** Number of particles; capped at MAX_PARTICLES. */
  density?: number;
  className?: string;
}

const MAX_PARTICLES = 45;
const MAX_LINES = 80;
const FRAME_MS = 1000 / 30; // ~30 fps is plenty for a slow ambient drift

/** Static fallback: used for reduced motion, no WebGL, or before the canvas starts. */
const StaticBackdrop: React.FC<{ className: string }> = ({ className }) => (
  <div aria-hidden="true" className={`pointer-events-none absolute inset-0 overflow-hidden bg-page ${className}`}>
    <div className="absolute left-1/4 top-1/4 h-96 w-96 rounded-full bg-primary/10 blur-3xl" />
    <div className="absolute bottom-1/4 right-1/4 h-96 w-96 rounded-full bg-info/10 blur-3xl" />
  </div>
);

/**
 * Decorative particle network for the landing page. Lightweight by design:
 * few particles and lines, no antialiasing, 1x pixel ratio, ~30 fps, paused
 * while the tab is hidden or the canvas is off-screen. Disabled entirely when
 * the user prefers reduced motion. Colours come from the theme tokens.
 */
export const AntigravityBackground: React.FC<AntigravityBackgroundProps> = ({
  interactive = true,
  density = 40,
  className = '',
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const { theme } = useTheme();
  const [reducedMotion, setReducedMotion] = useState(
    () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
  );
  const [webGlFailed, setWebGlFailed] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return;
    const onChange = () => setReducedMotion(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (reducedMotion || !container) return;

    const count = Math.min(Math.max(density, 10), MAX_PARTICLES);
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: false, powerPreference: 'low-power' });
    } catch {
      setWebGlFailed(true);
      return;
    }
    renderer.setPixelRatio(1);
    renderer.setSize(width, height);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 1000);
    camera.position.z = 85;

    // Theme-aware colours (re-read when the theme changes: this effect depends on `theme`).
    const palette = [tokenColor('primary'), tokenColor('info'), tokenColor('success')].map((c) => new THREE.Color(c));
    const blending = theme === 'dark' ? THREE.AdditiveBlending : THREE.NormalBlending;

    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const velocities = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 160;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 100;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 60;
      velocities[i * 3] = (Math.random() - 0.5) * 0.12;
      velocities[i * 3 + 1] = (Math.random() - 0.5) * 0.12;
      velocities[i * 3 + 2] = (Math.random() - 0.5) * 0.08;
      const c = palette[i % palette.length];
      colors.set([c.r, c.g, c.b], i * 3);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const pointMaterial = new THREE.PointsMaterial({
      size: 2.4, vertexColors: true, transparent: true, opacity: theme === 'dark' ? 0.85 : 0.6, blending,
    });
    const points = new THREE.Points(geometry, pointMaterial);
    scene.add(points);

    const linePositions = new Float32Array(MAX_LINES * 6);
    const lineGeometry = new THREE.BufferGeometry();
    lineGeometry.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));
    const lineMaterial = new THREE.LineBasicMaterial({
      color: palette[0], transparent: true, opacity: theme === 'dark' ? 0.18 : 0.25, blending,
    });
    const lines = new THREE.LineSegments(lineGeometry, lineMaterial);
    scene.add(lines);

    let targetX = 0;
    let targetY = 0;
    const onMouseMove = (e: MouseEvent) => {
      targetX = ((e.clientX / window.innerWidth) * 2 - 1) * 12;
      targetY = (-(e.clientY / window.innerHeight) * 2 + 1) * 8;
    };
    if (interactive) window.addEventListener('mousemove', onMouseMove, { passive: true });

    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // Run only while visible.
    let onScreen = true;
    const io = new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; });
    io.observe(container);

    let frame = 0;
    let last = 0;
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      if (document.hidden || !onScreen || now - last < FRAME_MS) return;
      last = now;

      for (let i = 0; i < count * 3; i += 3) {
        positions[i] += velocities[i];
        positions[i + 1] += velocities[i + 1];
        positions[i + 2] += velocities[i + 2];
        if (Math.abs(positions[i]) > 80) velocities[i] *= -1;
        if (Math.abs(positions[i + 1]) > 50) velocities[i + 1] *= -1;
        if (Math.abs(positions[i + 2]) > 30) velocities[i + 2] *= -1;
      }
      geometry.attributes.position.needsUpdate = true;

      let n = 0;
      for (let i = 0; i < count && n < MAX_LINES; i++) {
        for (let j = i + 1; j < count && n < MAX_LINES; j++) {
          const dx = positions[i * 3] - positions[j * 3];
          const dy = positions[i * 3 + 1] - positions[j * 3 + 1];
          const dz = positions[i * 3 + 2] - positions[j * 3 + 2];
          if (dx * dx + dy * dy + dz * dz < 480) {
            linePositions.set([positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2],
              positions[j * 3], positions[j * 3 + 1], positions[j * 3 + 2]], n * 6);
            n++;
          }
        }
      }
      lineGeometry.setDrawRange(0, n * 2);
      lineGeometry.attributes.position.needsUpdate = true;

      camera.position.x += (targetX - camera.position.x) * 0.04;
      camera.position.y += (targetY - camera.position.y) * 0.04;
      camera.lookAt(0, 0, 0);
      points.rotation.y += 0.0012;
      lines.rotation.y += 0.0012;
      renderer.render(scene, camera);
    };
    frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      io.disconnect();
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('resize', onResize);
      container.removeChild(renderer.domElement);
      geometry.dispose();
      pointMaterial.dispose();
      lineGeometry.dispose();
      lineMaterial.dispose();
      renderer.dispose();
    };
  }, [interactive, density, reducedMotion, theme]);

  if (reducedMotion || webGlFailed) return <StaticBackdrop className={className} />;

  return (
    <div
      ref={mountRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 z-0 overflow-hidden ${className}`}
    />
  );
};

export default AntigravityBackground;
