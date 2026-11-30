"use client";

import { MercatorCoordinate, type CustomLayerInterface, type Map as MLMap } from "maplibre-gl";
import type * as T3 from "three";
import { categoryOf } from "@/domain/types";
import { BASE } from "@/domain/palette";
import { buildMarker, buildPawn } from "@/paper3d/build";
import { loadLib, makeCtx } from "@/paper3d/runtime";

export interface MapPlace { id: string; lng: number; lat: number; category: string; reached: boolean; done: boolean }
export interface MapPerson { id: string; lng: number; lat: number; color: string; me: boolean; avatar?: string | null }
export interface Map3DState { places: MapPlace[]; people: MapPerson[]; reach: number; motion: boolean }

/** Quanto appaiono alti gli oggetti sullo schermo, in pixel, a qualunque zoom (come nei giochi di realtà geolocalizzata). */
/** Larghezza sullo schermo, in pixel: piccoli e costanti, per leggere la mappa d'insieme. */
const SIGN_PX = 24, FIGURE_PX = 20;
const MAX_SIGNS = 40;

/**
 * Livello 3D della mappa: paline dei luoghi e figure di carta disegnate con three.js dentro MapLibre.
 * Le paline ondeggiano; dentro il raggio d'arrivo girano; sopra i luoghi completati gira un gettone.
 */
export async function paperLayer(get: () => Map3DState): Promise<CustomLayerInterface> {
  const L = await loadLib();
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
  type Item = { key: string; obj: T3.Group; spin: number; seed: number; token?: T3.Group };
  const items = new Map<string, Item>();
  const t0 = performance.now();

  const sync = (s: Map3DState) => {
    const c = map.getCenter();
    const near = s.places
      .map((p) => ({ p, d: Math.hypot((p.lng - c.lng) * Math.cos((c.lat * Math.PI) / 180), p.lat - c.lat) }))
      .sort((a, b) => a.d - b.d).slice(0, MAX_SIGNS).map((x) => x.p);
    const want = new Set<string>();
    for (const p of near) {
      const state = p.done ? "done" : p.reached ? "ok" : "da";
      const id = `p:${p.id}`, key = `${p.category}|${state}`;
      want.add(id);
      const cur = items.get(id);
      if (cur?.key === key) continue;
      if (cur) root.remove(cur.obj);
      const obj = new T.Group();
      const marker = buildMarker(ctx, categoryOf(p.category).id, state); marker.position.y = 0.25; obj.add(marker);
      // ombra morbida sotto il gettone sospeso
      obj.add(shadowDisc(1.05));
      obj.userData = { lng: p.lng, lat: p.lat, h: 2, px: SIGN_PX };
      root.add(obj);
      items.set(id, { key, obj, spin: 0, seed: (p.lng * 1e4) % 7, token: marker });
    }
    for (const u of s.people) {
      const id = `u:${u.id}`, key = `${u.color}|${u.avatar ?? ""}`;
      want.add(id);
      const cur = items.get(id);
      if (cur && cur.key !== key) { root.remove(cur.obj); items.delete(id); }
      if (!items.has(id)) {
        const obj = new T.Group(); obj.add(buildPawn(ctx, u.color, u.avatar)); obj.add(shadowDisc(0.38));
        root.add(obj);
        items.set(id, { key, obj, spin: 0, seed: 0 });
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
      let moving = false;
      for (const it of items.values()) {
        const d = it.obj.userData as { lng: number; lat: number; h: number; px: number; me?: boolean };
        const x = (d.lng - c.lng) * 111320 * Math.cos((c.lat * Math.PI) / 180);
        const z = -(d.lat - c.lat) * 110540;
        const k = (d.px * mpp) / d.h;
        it.obj.scale.setScalar(k);
        it.obj.position.set(x, 0, z);
        it.obj.rotation.y = 0;
        if (it.token) it.token.position.y = 0.25;
        if (s.motion && !d.me) {
          // fermi; solo i luoghi nel raggio d'arrivo si sollevano e girano piano, come da toccare
          const inReach = me && Math.hypot((d.lng - me.lng) * 111320 * Math.cos((c.lat * Math.PI) / 180), (d.lat - me.lat) * 110540) <= s.reach;
          if (inReach && it.token) {
            it.spin += 0.02;
            it.token.rotation.y = it.spin;
            it.token.position.y = 0.55 + Math.sin(t * 2.2 + it.seed) * 0.12;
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
