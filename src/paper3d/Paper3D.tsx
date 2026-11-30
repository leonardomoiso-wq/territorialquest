"use client";

import { useEffect, useRef } from "react";
import type * as T3 from "three";
import { buildSubject, frame, mutedHex, stage, type Subject } from "@/paper3d/build";
import { loadLib, makeCtx, useThumb } from "@/paper3d/runtime";

/** Miniatura statica in carta 3D: leggera, se ne possono mettere quante si vuole. */
export function Paper3DThumb({ subject, accent, muted, className, alt = "" }: { subject: Subject; accent?: string; muted?: boolean; className?: string; alt?: string }) {
  const url = useThumb(subject, { accent, muted });
  return url
    ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={url} alt={alt} className={className} draggable={false} />
    : <span className={className} aria-hidden />;
}

/**
 * Soggetto vivo in carta 3D: all'apertura cade al suo posto e i pezzi crescono uno dopo l'altro,
 * oscilla piano, si gira trascinando. Una sola scena viva per pagina.
 */
export default function Paper3D({ subject, accent, muted, className, play = true }: { subject: Subject; accent?: string; muted?: boolean; className?: string; play?: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const key = `${subject.kind}-${subject.id}-${accent ?? ""}-${muted ? 1 : 0}`;

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let stop = false, cleanup = () => {};
    loadLib().then((L) => {
      if (stop || !host.current) return;
      const T = L.T;
      const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
      const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
      renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
      renderer.outputColorSpace = T.SRGBColorSpace;
      renderer.domElement.style.cssText = "width:100%;height:100%;touch-action:pan-y";
      el.appendChild(renderer.domElement);
      const { ctx, dispose } = makeCtx(L, muted ? mutedHex : undefined);
      const { scene, ground } = stage(T);
      const obj = buildSubject(ctx, subject, accent);
      const pivot = new T.Group(); pivot.add(obj); scene.add(pivot);
      const camera = new T.PerspectiveCamera(28, 1, 0.1, 60);
      frame(T, camera, obj, subject.kind === "luogo" ? 1.0 : 1.02);
      const growing: { o: T3.Object3D; d: number }[] = [];
      obj.traverse((o) => { if (typeof o.userData.grow === "number") growing.push({ o, d: o.userData.grow }); });

      const resize = () => { const w = el.clientWidth || 300, h = el.clientHeight || w; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
      resize();
      const ro = new ResizeObserver(resize); ro.observe(el);

      let yaw = -0.3, spin = 0, drag = false, lastX = 0, visible = true, raf = 0;
      const t0 = performance.now();
      const ease = (k: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, k)), 3);
      const back = (k: number) => { k = Math.min(1, Math.max(0, k)); return 1 + 2.6 * Math.pow(k - 1, 3) + 1.6 * Math.pow(k - 1, 2); };
      const draw = (now: number) => {
        raf = 0;
        const t = (now - t0) / 1000, intro = play && !reduce;
        pivot.position.y = intro ? (1 - ease(t / 0.55)) * 0.8 : 0;
        for (const { o, d } of growing) o.scale.y = intro ? Math.max(0.001, back((t - d) / 0.45)) : 1;
        if (!drag && !reduce) { spin *= 0.94; yaw += spin; }
        pivot.rotation.y = yaw + (reduce ? 0 : Math.sin(t * 0.5) * 0.2);
        renderer.render(scene, camera);
        if (visible && !reduce) raf = requestAnimationFrame(draw);
      };
      const kick = () => { if (!raf) raf = requestAnimationFrame(draw); };
      const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) kick(); }); io.observe(el);
      const down = (e: PointerEvent) => { drag = true; lastX = e.clientX; spin = 0; };
      const move = (e: PointerEvent) => { if (!drag) return; const dx = (e.clientX - lastX) * 0.012; lastX = e.clientX; yaw += dx; spin = dx; kick(); };
      const up = () => { drag = false; };
      renderer.domElement.addEventListener("pointerdown", down);
      addEventListener("pointermove", move); addEventListener("pointerup", up);
      kick();
      cleanup = () => {
        cancelAnimationFrame(raf); io.disconnect(); ro.disconnect();
        removeEventListener("pointermove", move); removeEventListener("pointerup", up);
        ground.geometry.dispose(); (ground.material as T3.Material).dispose(); dispose();
        renderer.dispose(); renderer.domElement.remove();
      };
    });
    return () => { stop = true; cleanup(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, play]);

  return <div ref={host} className={className} role="img" aria-label="Oggetto 3D, si gira trascinando" />;
}
