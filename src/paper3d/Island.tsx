"use client";

import { useEffect, useRef } from "react";
import type * as T3 from "three";
import { buildSign, buildTile, mutedHex, stage, type Ctx } from "@/paper3d/build";
import { BASE } from "@/domain/palette";
import { loadLib } from "@/paper3d/runtime";

/** Ambienti dell'isola: il centro e poi in giro, nell'ordine in cui si accendono. */
const TILES = ["urbano", "verde", "acqua", "rilievo", "rurale", "costa", "industriale"] as const;
/** Paline sopra alcune tessere: [tessera, tipo di luogo, spostamento]. */
const SIGNS: [number, string, [number, number]][] = [[0, "storico", [0.55, 0.45]], [1, "naturalistico", [-0.35, 0.4]], [3, "paesaggio", [0.1, -0.2]]];

/**
 * L'isola di carta: sette tessere ambiente che si accendono una alla volta.
 * `progress` restituisce un valore da 0 (tutto spento) a 1 (tutto acceso), letto a ogni fotogramma:
 * la pagina iniziale lo lega allo scorrimento, l'ingresso al codice digitato, il racconto ai passi.
 */
export default function Island({ progress, className, turn = 0.9 }: { progress: () => number; className?: string; turn?: number }) {
  const host = useRef<HTMLDivElement>(null);
  const get = useRef(progress);
  useEffect(() => { get.current = progress; }, [progress]);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let stop = false, cleanup = () => {};
    loadLib().then(({ T, SVG }) => {
      if (stop || !host.current) return;
      const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
      const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
      renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
      renderer.outputColorSpace = T.SRGBColorSpace;
      renderer.domElement.style.cssText = "width:100%;height:100%;display:block";
      el.appendChild(renderer.domElement);
      const { scene, ground, sun } = stage(T);
      sun.shadow.mapSize.set(1536, 1536);

      // ogni tessera ha i suoi materiali, che sfumano dal grigio spento al colore pieno
      const disposables: { dispose: () => void }[] = [ground.geometry, ground.material as T3.Material];
      type Paint = { m: T3.MeshLambertMaterial | T3.MeshBasicMaterial | T3.LineBasicMaterial; lit: T3.Color; dim: T3.Color };
      const makeCtx = (paints: Paint[]): Ctx => {
        const cache = new Map<string, T3.Material>();
        const add = <M extends Paint["m"]>(k: string, hex: string, mk: () => M) => {
          if (!cache.has(k)) {
            const m = mk(); const lit = new T.Color(hex), dim = new T.Color(mutedHex(hex));
            m.color.copy(dim); paints.push({ m, lit, dim }); cache.set(k, m); disposables.push(m);
          }
          return cache.get(k)!;
        };
        const line = add("l", BASE.ink, () => new T.LineBasicMaterial()) as T3.LineBasicMaterial;
        return {
          T, SVG, line,
          mat: (hex) => add("m" + hex, hex, () => new T.MeshLambertMaterial()),
          flat: (hex) => add("f" + hex, hex, () => new T.MeshBasicMaterial({ side: T.DoubleSide })),
          keep: (g) => { disposables.push(g); },
        };
      };

      const island = new T.Group(); scene.add(island);
      const D = Math.sqrt(3) * 1.04;
      const parts = TILES.map((id, i) => {
        const paints: Paint[] = [];
        const c = makeCtx(paints);
        const g = buildTile(c, id);
        const a = (Math.PI / 3) * (i - 1) + Math.PI / 6;
        if (i) g.position.set(D * Math.cos(a), 0, D * Math.sin(a));
        g.rotation.y = 0;
        const grow: { o: T3.Object3D; d: number }[] = [];
        for (const [ti, place, [dx, dz]] of SIGNS) if (ti === i) {
          const s = buildSign(c, place); s.scale.setScalar(0.42); s.position.set(dx, 0.255, dz); s.rotation.y = -0.5; g.add(s);
        }
        g.traverse((o) => { if (typeof o.userData.grow === "number") grow.push({ o, d: o.userData.grow }); });
        island.add(g);
        return { g, paints, grow, k: 0 };
      });

      const camera = new T.PerspectiveCamera(30, 1, 0.1, 80);
      const base = new T.Box3().setFromObject(island);
      const resize = () => {
        const w = el.clientWidth || 300, h = el.clientHeight || 300;
        renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
      };
      resize();
      const ro = new ResizeObserver(resize); ro.observe(el);
      const center = base.getCenter(new T.Vector3()), radius = base.getSize(new T.Vector3()).length() / 2;

      let visible = true, raf = 0, px = 0;
      const t0 = performance.now();
      const onPointer = (e: PointerEvent) => { px = (e.clientX / innerWidth - 0.5) * 2; };
      addEventListener("pointermove", onPointer, { passive: true });
      const draw = (now: number) => {
        raf = 0;
        const t = (now - t0) / 1000, p = Math.min(1, Math.max(0, get.current()));
        // camera: gira con l'avanzamento, respira piano, segue un poco il puntatore
        const fit = radius / Math.sin((camera.fov * Math.PI) / 360) * (camera.aspect < 1 ? 0.78 / Math.max(0.5, camera.aspect) : 0.62);
        const yaw = 0.55 + p * turn + (reduce ? 0 : Math.sin(t * 0.25) * 0.06 + px * 0.06);
        const pitch = 0.78 - p * 0.18;
        camera.position.set(center.x + fit * Math.cos(pitch) * Math.sin(yaw), center.y + fit * Math.sin(pitch), center.z + fit * Math.cos(pitch) * Math.cos(yaw));
        camera.lookAt(center.x, center.y - 0.1, center.z);
        parts.forEach((part, i) => {
          const target = Math.min(1, Math.max(0, p * (TILES.length + 0.6) - i));
          part.k += (target - part.k) * (reduce ? 1 : 0.09);
          const k = part.k;
          for (const pt of part.paints) pt.m.color.copy(pt.dim).lerp(pt.lit, k);
          part.g.position.y = (1 - k) * -0.12 + Math.sin(Math.min(1, k) * Math.PI) * 0.18;
          for (const { o, d } of part.grow) o.scale.y = Math.max(0.05, Math.min(1, k * 1.6 - d * 0.6));
        });
        renderer.render(scene, camera);
        if (visible && !reduce) raf = requestAnimationFrame(draw);
      };
      const kick = () => { if (!raf) raf = requestAnimationFrame(draw); };
      const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) kick(); }); io.observe(el);
      const onScroll = () => { if (reduce) kick(); };
      addEventListener("scroll", onScroll, { passive: true });
      kick();
      // con «riduci movimento» si ridisegna solo quando cambia l'avanzamento
      const poll = reduce ? setInterval(kick, 300) : 0;
      cleanup = () => {
        cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); clearInterval(poll);
        removeEventListener("pointermove", onPointer); removeEventListener("scroll", onScroll);
        disposables.forEach((d) => d.dispose()); renderer.dispose(); renderer.domElement.remove();
      };
    });
    return () => { stop = true; cleanup(); };
  }, [turn]);

  return <div ref={host} className={className} aria-hidden />;
}

