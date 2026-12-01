"use client";

import { MercatorCoordinate, type CustomLayerInterface, type Map as MLMap } from "maplibre-gl";
import type * as T3 from "three";
import { categoryOf } from "@/domain/types";
import { BASE } from "@/domain/palette";
import { buildMarker, buildPawn, buildToken, mixHex } from "@/paper3d/build";
import { loadLib, makeCtx, type Lib } from "@/paper3d/runtime";

export interface MapPlace { id: string; lng: number; lat: number; category: string; reached: boolean; done: boolean }
export interface MapPerson { id: string; lng: number; lat: number; color: string; me: boolean; avatar?: string | null }
/**
 * Oggetto qualunque della mappa in 3D: un luogo (gettone esagonale), un rilievo (gettone della forma)
 * o un punto dei dati (spillo colorato). `lit`: è nello sguardo di chi cammina, quindi si alza e gira.
 */
export interface MapThing { key: string; lng: number; lat: number; kind: "luogo" | "forma" | "punto"; id: string; color: string; lit: boolean }
export interface Map3DState { places: MapPlace[]; people: MapPerson[]; reach: number; motion: boolean; things?: MapThing[] }

/** Larghezza sullo schermo, in pixel: piccoli e costanti, per leggere la mappa d'insieme. */
const SIGN_PX = 24, FIGURE_PX = 20, THING_PX = 22;
const MAX_SIGNS = 40, MAX_THINGS = 70;

/** Spillo di carta per un punto dei dati: gambo a inchiostro e testa colorata. Largo circa 1 unità. */
function buildPin(c: ReturnType<typeof makeCtx>["ctx"], color: string): T3.Group {
  const g = new c.T.Group();
  const stem = new c.T.Mesh(new c.T.CylinderGeometry(0.05, 0.05, 0.9, 8), c.mat(BASE.ink)); stem.position.y = 0.45; g.add(stem);
  const head = new c.T.Mesh(new c.T.SphereGeometry(0.42, 18, 14), c.mat(color)); head.position.y = 1.15; head.castShadow = true; g.add(head);
  const shine = new c.T.Mesh(new c.T.SphereGeometry(0.12, 10, 8), c.mat(mixHex(color, BASE.edge, 0.7))); shine.position.set(-0.14, 1.3, 0.3); g.add(shine);
  return g;
}

/**
 * Livello 3D della mappa: gettoni dei luoghi, oggetti dei rilievi e pedine, disegnati con three.js dentro MapLibre.
 * Restano della stessa grandezza a ogni zoom. In Campo i luoghi nel raggio d'arrivo si sollevano e girano;
 * nella mappa pubblica in cammino si alza tutto ciò che sta nello sguardo.
 */
export async function paperLayer(get: () => Map3DState): Promise<CustomLayerInterface> {
  const L: Lib = await loadLib();
  const { T } = L;
  const { ctx, dispose } = makeCtx(L);
  let map: MLMap, renderer: T3.WebGLRenderer;
  const scene = new T.Scene(), camera = new T.Camera(), root = new T.Group();
  scene.add(root);
  scene.add(new T.HemisphereLight(0xffffff, 0xcfd0cc, 2.1));
  const sun = new T.DirectionalLight(0xffffff, 1.4); sun.position.set(-1, -2, 4); scene.add(sun);

  const shadowMat = new T.MeshBasicMaterial({ color: new T.Color(BASE.ink), transparent: true, opacity: 0.18, depthWrite: false });
  const shadowDisc = (r: number) => {
    const geo = new T.CircleGeometry(r, 32); geo.rotateX(-Math.PI / 2); ctx.keep(geo);
    const m = new T.Mesh(geo, shadowMat); m.position.y = 0.01; m.renderOrder = -1; return m;
  };
  type Item = { key: string; obj: T3.Group; body?: T3.Group; shadow?: T3.Mesh; spin: number; seed: number; k: number; kind?: MapThing["kind"] };
  const items = new Map<string, Item>();
  const t0 = performance.now();

  const nearest = <X extends { lng: number; lat: number }>(list: X[], n: number) => {
    const c = map.getCenter(), k = Math.cos((c.lat * Math.PI) / 180);
    return list.map((p) => ({ p, d: Math.hypot((p.lng - c.lng) * k, p.lat - c.lat) })).sort((a, b) => a.d - b.d).slice(0, n).map((x) => x.p);
  };

  const sync = (s: Map3DState) => {
    const want = new Set<string>();
    if (s.things) {
      for (const t of nearest(s.things, MAX_THINGS)) {
        const id = `t:${t.key}`, key = `${t.kind}|${t.id}|${t.color}`;
        want.add(id);
        const cur = items.get(id);
        if (cur && cur.key === key) { cur.obj.userData.lit = t.lit; continue; }
        if (cur) root.remove(cur.obj);
        const obj = new T.Group(), body = new T.Group();
        if (t.kind === "luogo") body.add(buildMarker(ctx, categoryOf(t.id).id, "da"));
        else if (t.kind === "forma") { const tok = buildToken(ctx, t.id, t.color); tok.scale.setScalar(1.45); body.add(tok); }
        else body.add(buildPin(ctx, t.color));
        obj.add(body);
        const shadow = shadowDisc(t.kind === "punto" ? 0.5 : 0.95); obj.add(shadow);
        obj.userData = { lng: t.lng, lat: t.lat, h: 2, px: THING_PX, lit: t.lit };
        root.add(obj);
        items.set(id, { key, obj, body, shadow, spin: 0, seed: (t.lng * 1e4) % 7, k: t.lit ? 1 : 0, kind: t.kind });
      }
    } else {
      for (const p of nearest(s.places, MAX_SIGNS)) {
        const state = p.done ? "done" : p.reached ? "ok" : "da";
        const id = `p:${p.id}`, key = `${p.category}|${state}`;
        want.add(id);
        const cur = items.get(id);
        if (cur?.key === key) continue;
        if (cur) root.remove(cur.obj);
        const obj = new T.Group(), body = new T.Group();
        const marker = buildMarker(ctx, categoryOf(p.category).id, state); marker.position.y = 0.25; body.add(marker);
        obj.add(body); obj.add(shadowDisc(1.05));
        obj.userData = { lng: p.lng, lat: p.lat, h: 2, px: SIGN_PX };
        root.add(obj);
        items.set(id, { key, obj, body, spin: 0, seed: (p.lng * 1e4) % 7, k: 0 });
      }
    }
    for (const u of s.people) {
      const id = `u:${u.id}`, key = `${u.color}|${u.avatar ?? ""}`;
      want.add(id);
      const cur = items.get(id);
      if (cur && cur.key !== key) { root.remove(cur.obj); items.delete(id); }
      if (!items.has(id)) {
        const obj = new T.Group(); obj.add(buildPawn(ctx, u.color, u.avatar)); obj.add(shadowDisc(0.38));
        root.add(obj);
        items.set(id, { key, obj, spin: 0, seed: 0, k: 0 });
      }
      items.get(id)!.obj.userData = { lng: u.lng, lat: u.lat, h: 0.7, px: u.me ? FIGURE_PX : FIGURE_PX * 0.8, me: u.me };
    }
    for (const [id, it] of items) if (!want.has(id)) { root.remove(it.obj); items.delete(id); }
  };

  return {
    id: "tq-3d",
    type: "custom",
    renderingMode: "3d",
    onAdd(m, gl) {
      map = m;
      renderer = new T.WebGLRenderer({ canvas: m.getCanvas(), context: gl, antialias: true });
      renderer.autoClear = false;
    },
    render(_gl, args) {
      const s = get();
      sync(s);
      const c = map.getCenter();
      const origin = MercatorCoordinate.fromLngLat(c, 0);
      const unit = origin.meterInMercatorCoordinateUnits();
      const mpp = (156543.03 * Math.cos((c.lat * Math.PI) / 180)) / 2 ** map.getZoom();
      const me = s.people.find((u) => u.me);
      const t = (performance.now() - t0) / 1000;
      const kx = 111320 * Math.cos((c.lat * Math.PI) / 180);
      let moving = false;
      for (const it of items.values()) {
        const d = it.obj.userData as { lng: number; lat: number; h: number; px: number; me?: boolean; lit?: boolean };
        const base = (d.px * mpp) / d.h;
        it.obj.position.set((d.lng - c.lng) * kx, 0, -(d.lat - c.lat) * 110540);
        if (it.kind) {
          // nello sguardo: l'oggetto si alza in piedi, cresce e gira piano; fuori torna appoggiato e piccolo
          const target = d.lit ? 1 : 0;
          if (Math.abs(it.k - target) > 0.002) { it.k += (target - it.k) * (s.motion ? 0.12 : 1); moving = true; }
          const k = it.k;
          it.obj.scale.setScalar(base * (0.7 + k * 0.65));
          if (it.body) {
            if (k > 0.02) { it.spin += 0.012 * k; moving = true; }
            it.body.rotation.y = it.spin;
            if (it.kind === "punto") it.body.position.y = k * (0.25 + Math.sin(t * 2 + it.seed) * 0.08);
            else {
              it.body.position.y = 0.08 + k * (0.9 + Math.sin(t * 2 + it.seed) * 0.1);
              // il gettone da piatto si alza quasi in verticale, rivolto a chi guarda
              it.body.rotation.x = k * 1.15;
            }
          }
          if (it.shadow) it.shadow.scale.setScalar(1 - k * 0.3);
          continue;
        }
        it.obj.scale.setScalar(base);
        it.obj.rotation.y = 0;
        if (it.body) it.body.position.y = 0;
        if (s.motion && !d.me && me && it.body) {
          // Campo: i luoghi nel raggio d'arrivo si sollevano e girano piano, come da toccare
          const inReach = Math.hypot((d.lng - me.lng) * kx, (d.lat - me.lat) * 110540) <= s.reach;
          if (inReach) {
            it.spin += 0.02;
            it.body.rotation.y = it.spin;
            it.body.position.y = 0.3 + Math.sin(t * 2.2 + it.seed) * 0.12;
            moving = true;
          }
        }
      }
      const l = new T.Matrix4().makeTranslation(origin.x, origin.y, origin.z)
        .scale(new T.Vector3(unit, -unit, unit))
        .multiply(new T.Matrix4().makeRotationX(Math.PI / 2));
      camera.projectionMatrix = new T.Matrix4().fromArray(args.defaultProjectionData.mainMatrix as unknown as number[]).multiply(l);
      renderer.resetState();
      renderer.render(scene, camera);
      if (moving) map.triggerRepaint();
    },
    onRemove() { dispose(); shadowMat.dispose(); renderer?.dispose(); },
  };
}
