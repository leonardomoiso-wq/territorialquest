"use client";

import { useEffect, useRef } from "react";
import { BASE, ENV_COLOR } from "@/domain/palette";

/** Ambienti che hanno già una tessera 3D. */
export const HAS_3D: ReadonlySet<string> = new Set(["urbano"]);

/**
 * Tessera dell'Atlante in carta ritagliata 3D: strati di carta con spessore, bordo a inchiostro,
 * edifici in rilievo. I colori vengono dalla palette (accento = colore dell'ambiente o della squadra).
 *
 * - play: all'apertura la tessera cade al suo posto e gli edifici «crescono» uno dopo l'altro;
 * - si gira trascinando col dito; da sola oscilla piano;
 * - si ferma fuori schermo e con «riduci movimento» resta immobile.
 */
export default function PaperTile3D({ kind = "urbano", accent, className, play = true }: {
  kind?: "urbano"; accent?: string; className?: string; play?: boolean;
}) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let disposed = false;
    let cleanup = () => {};

    import("three").then((THREE) => {
      if (disposed || !host.current) return;
      const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
      const ink = new THREE.Color(BASE.ink), paper = new THREE.Color(BASE.card), edge = new THREE.Color(BASE.edge);
      const acc = new THREE.Color(accent ?? ENV_COLOR[kind].color);
      // curve di livello: l'accento schiarito sulla carta
      const tint = paper.clone().lerp(acc, 0.28);

      /* ------------------------------------------------------------ scena */
      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      el.appendChild(renderer.domElement);
      renderer.domElement.style.touchAction = "pan-y";

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 50);
      camera.position.set(2.55, 2.2, 2.55);
      camera.lookAt(0, 0.22, 0);
      scene.add(new THREE.HemisphereLight(0xffffff, 0xd9d9d4, 1.9));
      const sun = new THREE.DirectionalLight(0xffffff, 1.6);
      sun.position.set(2.5, 5, 1.5);
      sun.castShadow = true;
      sun.shadow.mapSize.set(1024, 1024);
      sun.shadow.radius = 4;
      Object.assign(sun.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: 0.5, far: 12 });
      scene.add(sun);
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.ShadowMaterial({ opacity: 0.16 }));
      ground.rotation.x = -Math.PI / 2;
      ground.position.y = -0.002;
      ground.receiveShadow = true;
      scene.add(ground);

      /* -------------------------------------------------------- strumenti */
      const geoms: { dispose: () => void }[] = [];
      const mats = new Map<string, InstanceType<typeof THREE.MeshLambertMaterial>>();
      const mat = (c: InstanceType<typeof THREE.Color>) => {
        const k = c.getHexString();
        if (!mats.has(k)) mats.set(k, new THREE.MeshLambertMaterial({ color: c }));
        return mats.get(k)!;
      };
      const line = new THREE.LineBasicMaterial({ color: ink });
      /** Pezzo di carta: mesh con ombra e bordo a inchiostro. */
      const piece = (g: import("three").BufferGeometry, c: InstanceType<typeof THREE.Color>, outline = true) => {
        geoms.push(g);
        const m = new THREE.Mesh(g, mat(c));
        m.castShadow = true; m.receiveShadow = true;
        if (outline) { const eg = new THREE.EdgesGeometry(g, 35); geoms.push(eg); m.add(new THREE.LineSegments(eg, line)); }
        return m;
      };
      const hexShape = (r: number, hole?: number) => {
        const s = new THREE.Shape();
        for (let i = 0; i < 6; i++) { const a = (Math.PI / 3) * i; const p: [number, number] = [r * Math.cos(a), r * Math.sin(a)]; if (i) s.lineTo(...p); else s.moveTo(...p); }
        s.closePath();
        if (hole) { const h = new THREE.Path(); for (let i = 0; i < 6; i++) { const a = (Math.PI / 3) * i; const p: [number, number] = [hole * Math.cos(a), hole * Math.sin(a)]; if (i) h.lineTo(...p); else h.moveTo(...p); } h.closePath(); s.holes.push(h); }
        return s;
      };
      /** Strato orizzontale di carta: forma 2D estrusa verso l'alto di `depth`, appoggiata a quota y. */
      const slab = (shape: InstanceType<typeof THREE.Shape>, depth: number, y: number, c: InstanceType<typeof THREE.Color>, outline = true) => {
        const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 18 });
        g.rotateX(-Math.PI / 2);
        const m = piece(g, c, outline);
        m.position.y = y;
        return m;
      };
      let seed = 7;
      const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

      /* ----------------------------------------------------------- tessera */
      const tile = new THREE.Group();
      scene.add(tile);
      tile.add(slab(hexShape(1.0), 0.05, 0, ink, false)); // fondo a inchiostro
      tile.add(slab(hexShape(0.975), 0.17, 0.05, acc)); // fianco colorato
      tile.add(slab(hexShape(0.96), 0.035, 0.22, paper)); // faccia di carta
      // curve di livello: anelli di carta irregolari sovrapposti vicino al bordo
      for (const [r, y] of [[0.9, 0.255], [0.8, 0.265]] as const) {
        const s = new THREE.Shape(), steps = 48;
        for (let i = 0; i <= steps; i++) {
          const a = (i / steps) * Math.PI * 2, rr = r * (0.93 + 0.07 * Math.sin(a * 3 + r * 9) * Math.cos(a * 2));
          if (i) s.lineTo(rr * Math.cos(a), rr * Math.sin(a)); else s.moveTo(rr * Math.cos(a), rr * Math.sin(a));
        }
        const h = new THREE.Path();
        for (let i = 0; i <= steps; i++) {
          const a = (i / steps) * Math.PI * 2, rr = (r - 0.05) * (0.93 + 0.07 * Math.sin(a * 3 + r * 9) * Math.cos(a * 2));
          if (i) h.lineTo(rr * Math.cos(a), rr * Math.sin(a)); else h.moveTo(rr * Math.cos(a), rr * Math.sin(a));
        }
        s.holes.push(h);
        tile.add(slab(s, 0.01, y, tint, false));
      }
      // sentiero a puntini che attraversa la tessera
      const dotG = new THREE.CylinderGeometry(0.018, 0.018, 0.012, 10); geoms.push(dotG);
      // lungo il bordo, tra le curve di livello e la faccia: non lo coprono gli edifici
      for (let i = 0; i < 26; i++) {
        const a = -0.6 + (i / 25) * Math.PI * 1.25, rr = 0.86;
        const d = new THREE.Mesh(dotG, mat(ink)); d.position.set(rr * Math.cos(a), 0.262, rr * Math.sin(a)); tile.add(d);
      }

      // edifici: corpo bianco, tetto a falde nel colore d'accento, finestre a inchiostro
      const houses: { g: InstanceType<typeof THREE.Group>; delay: number }[] = [];
      const spots: [number, number][] = [];
      for (let tries = 0; spots.length < 12 && tries < 400; tries++) {
        const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd()) * 0.56;
        const p: [number, number] = [rr * Math.cos(a), rr * Math.sin(a)];
        if (spots.every((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) > 0.24)) spots.push(p);
      }
      spots.sort((a, b) => a[0] + a[1] - (b[0] + b[1]));
      spots.forEach(([x, z], i) => {
        const w = 0.13 + rnd() * 0.06, dpt = 0.13 + rnd() * 0.06;
        const tall = i === 5; // una torre
        const h = tall ? 0.62 : 0.14 + rnd() * 0.22;
        const g = new THREE.Group();
        g.position.set(x, 0.255, z);
        g.rotation.y = Math.round(rnd() * 3) * (Math.PI / 2) + (rnd() - 0.5) * 0.25;
        const body = piece(new THREE.BoxGeometry(w, h, dpt), edge); body.position.y = h / 2; g.add(body);
        if (tall) {
          const top = piece(new THREE.BoxGeometry(w * 1.25, 0.05, dpt * 1.25), acc); top.position.y = h + 0.025; g.add(top);
        } else {
          // tetto a falde: prisma triangolare estruso lungo la profondità
          const rs = new THREE.Shape(); rs.moveTo(-w / 2 - 0.012, 0); rs.lineTo(w / 2 + 0.012, 0); rs.lineTo(0, w * 0.55); rs.closePath();
          const rg = new THREE.ExtrudeGeometry(rs, { depth: dpt + 0.02, bevelEnabled: false }); rg.translate(0, 0, -(dpt + 0.02) / 2);
          const roof = piece(rg, acc); roof.position.y = h; g.add(roof);
        }
        // finestre sulla facciata in vista
        const rows = Math.max(1, Math.floor(h / 0.11));
        const winG = new THREE.BoxGeometry(0.026, 0.036, 0.006); geoms.push(winG);
        for (let r = 0; r < rows; r++) for (const sx of [-w / 4, w / 4]) {
          const wdw = new THREE.Mesh(winG, mat(ink)); wdw.position.set(sx, 0.07 + r * 0.1, dpt / 2 + 0.003); g.add(wdw);
        }
        tile.add(g);
        houses.push({ g, delay: 0.35 + i * 0.07 });
      });

      /* ----------------------------------------------------- dimensioni */
      const resize = () => {
        const w = el.clientWidth || 300, h = el.clientHeight || w;
        renderer.setSize(w, h, false);
        renderer.domElement.style.width = "100%"; renderer.domElement.style.height = "100%";
        camera.aspect = w / h; camera.updateProjectionMatrix();
      };
      resize();
      const ro = new ResizeObserver(resize); ro.observe(el);

      /* ------------------------------------------------------- movimento */
      let yaw = -0.35, spin = 0, dragging = false, lastX = 0, visible = true, raf = 0;
      const t0 = performance.now();
      const ease = (k: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, k)), 3);
      const back = (k: number) => { const c = 1.6; k = Math.min(1, Math.max(0, k)); return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };
      const pose = (t: number) => {
        const intro = play && !reduce;
        tile.position.y = intro ? (1 - ease(t / 0.55)) * 0.9 : 0;
        for (const { g, delay } of houses) g.scale.y = intro ? Math.max(0.001, back((t - delay) / 0.45)) : 1;
        if (!dragging && !reduce) { spin *= 0.94; yaw += spin; }
        tile.rotation.y = yaw + (reduce ? 0 : Math.sin(t * 0.5) * 0.18);
      };
      const frame = (now: number) => {
        raf = 0;
        pose((now - t0) / 1000);
        renderer.render(scene, camera);
        if (visible && !reduce) raf = requestAnimationFrame(frame);
      };
      const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
      const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) kick(); });
      io.observe(el);

      const down = (e: PointerEvent) => { dragging = true; lastX = e.clientX; spin = 0; };
      const move = (e: PointerEvent) => { if (!dragging) return; const dx = (e.clientX - lastX) * 0.012; lastX = e.clientX; yaw += dx; spin = dx; kick(); };
      const up = () => { dragging = false; };
      renderer.domElement.addEventListener("pointerdown", down);
      addEventListener("pointermove", move);
      addEventListener("pointerup", up);
      kick();

      cleanup = () => {
        cancelAnimationFrame(raf); io.disconnect(); ro.disconnect();
        removeEventListener("pointermove", move); removeEventListener("pointerup", up);
        for (const g of geoms) g.dispose();
        for (const m of mats.values()) m.dispose();
        line.dispose(); ground.geometry.dispose(); (ground.material as { dispose: () => void }).dispose();
        renderer.dispose(); renderer.domElement.remove();
      };
    });

    return () => { disposed = true; cleanup(); };
  }, [kind, accent, play]);

  return <div ref={host} className={className} aria-label="Tessera 3D, si gira trascinando" role="img" />;
}
