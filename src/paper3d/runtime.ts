"use client";

import { useEffect, useState } from "react";
import type * as T3 from "three";
import { buildSubject, frame, mutedHex, stage, subjectKey, type Ctx, type Subject } from "@/paper3d/build";
import { BASE } from "@/domain/palette";

export type Lib = { T: typeof T3; SVG: Ctx["SVG"] };
let lib: Promise<Lib> | null = null;
/** three.js si scarica solo la prima volta che serve un oggetto 3D. */
export function loadLib(): Promise<Lib> {
  lib ??= Promise.all([import("three"), import("three/examples/jsm/loaders/SVGLoader.js")]).then(([T, S]) => ({ T, SVG: S.SVGLoader }));
  return lib;
}

/** Contesto con materiali in cache; `tone` trasforma i colori (es. spenti). Restituisce anche come liberare tutto. */
export function makeCtx({ T, SVG }: Lib, tone: (hex: string) => string = (h) => h) {
  const mats = new Map<string, T3.Material>(), geoms: { dispose: () => void }[] = [];
  const line = new T.LineBasicMaterial({ color: tone(BASE.ink) });
  const ctx: Ctx = {
    T, SVG, line,
    mat: (hex) => { const k = "m" + hex; if (!mats.has(k)) mats.set(k, new T.MeshLambertMaterial({ color: new T.Color(tone(hex)) })); return mats.get(k)!; },
    flat: (hex) => { const k = "f" + hex; if (!mats.has(k)) mats.set(k, new T.MeshBasicMaterial({ color: new T.Color(tone(hex)), side: T.DoubleSide })); return mats.get(k)!; },
    keep: (g) => { geoms.push(g); },
  };
  return { ctx, mats, dispose: () => { geoms.forEach((g) => g.dispose()); mats.forEach((m) => m.dispose()); line.dispose(); } };
}

/* -------------------------------------------------------- miniature */
const cache = new Map<string, string>();
const waiting = new Map<string, Set<(url: string) => void>>();
const queue: { key: string; s: Subject; accent?: string; muted?: boolean }[] = [];
let shot: { renderer: T3.WebGLRenderer; camera: T3.PerspectiveCamera } | null = null;
let busy = false;
const SIZE = 360;

async function pump() {
  if (busy) return;
  busy = true;
  const L = await loadLib();
  if (!shot) {
    const renderer = new L.T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: "low-power" });
    renderer.setSize(SIZE, SIZE, false);
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = L.T.PCFSoftShadowMap;
    renderer.outputColorSpace = L.T.SRGBColorSpace;
    shot = { renderer, camera: new L.T.PerspectiveCamera(28, 1, 0.1, 60) };
  }
  while (queue.length) {
    const job = queue.shift()!;
    await new Promise((r) => requestAnimationFrame(r)); // una miniatura per fotogramma: niente scatti
    const { ctx, dispose } = makeCtx(L, job.muted ? mutedHex : undefined);
    const { scene, ground } = stage(L.T);
    const obj = buildSubject(ctx, job.s, job.accent);
    scene.add(obj);
    frame(L.T, shot.camera, obj, job.s.kind === "luogo" ? 0.86 : 0.9);
    shot.renderer.render(scene, shot.camera);
    const url = shot.renderer.domElement.toDataURL("image/png");
    ground.geometry.dispose(); (ground.material as T3.Material).dispose(); dispose();
    cache.set(job.key, url);
    waiting.get(job.key)?.forEach((f) => f(url));
    waiting.delete(job.key);
  }
  busy = false;
}

/** Immagine (data URL) di un soggetto in carta 3D, generata una volta e riusata. */
export function useThumb(s: Subject | null, opts: { accent?: string; muted?: boolean } = {}): string | null {
  const key = s ? `${subjectKey(s)}|${opts.accent ?? ""}|${opts.muted ? 1 : 0}` : "";
  const [got, setGot] = useState<{ key: string; url: string } | null>(null);
  useEffect(() => {
    if (!s || !key) return;
    if (cache.has(key)) return;
    let live = true;
    const done = (u: string) => { if (live) setGot({ key, url: u }); };
    if (!waiting.has(key)) { waiting.set(key, new Set()); queue.push({ key, s, accent: opts.accent, muted: opts.muted }); }
    waiting.get(key)!.add(done);
    pump();
    return () => { live = false; waiting.get(key)?.delete(done); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  if (!key) return null;
  return cache.get(key) ?? (got?.key === key ? got.url : null);
}
