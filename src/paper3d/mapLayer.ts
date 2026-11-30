"use client";

import { MercatorCoordinate, type CustomLayerInterface, type Map as MLMap } from "maplibre-gl";
import type * as T3 from "three";
import { HUE } from "@/domain/palette";
import { categoryOf } from "@/domain/types";
import { buildFigure, buildSign, buildToken } from "@/paper3d/build";
import { loadLib, makeCtx } from "@/paper3d/runtime";

export interface MapPlace { id: string; lng: number; lat: number; category: string; reached: boolean; done: boolean }
export interface MapPerson { id: string; lng: number; lat: number; color: string; me: boolean }
export interface Map3DState { places: MapPlace[]; people: MapPerson[]; reach: number; motion: boolean }

/** Quanto appaiono alti gli oggetti sullo schermo, in pixel, a qualunque zoom (come nei giochi di realtà geolocalizzata). */
const SIGN_PX = 52, FIGURE_PX = 40;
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
      const id = `p:${p.id}`, key = `${p.category}|${p.done}`;
      want.add(id);
      const cur = items.get(id);
      if (cur?.key === key) continue;
      if (cur) root.remove(cur.obj);
      const obj = new T.Group();
      const sign = buildSign(ctx, categoryOf(p.category).id); obj.add(sign);
      let token: T3.Group | undefined;
      if (p.done) { token = buildToken(ctx, "indagine", HUE.glow); token.scale.setScalar(0.55); token.position.y = 1.75; obj.add(token); }
      obj.userData = { lng: p.lng, lat: p.lat, h: 1.45, px: SIGN_PX };
      root.add(obj);
      items.set(id, { key, obj, spin: 0, seed: (p.lng * 1e4) % 7, token });
    }
    for (const u of s.people) {
      const id = `u:${u.id}`, key = u.color;
      want.add(id);
      const cur = items.get(id);
      if (cur && cur.key !== key) { root.remove(cur.obj); items.delete(id); }
      if (!items.has(id)) {
        const obj = new T.Group(); obj.add(buildFigure(ctx, u.color));
        root.add(obj);
        items.set(id, { key, obj, spin: 0, seed: 0 });
      }
      items.get(id)!.obj.userData = { lng: u.lng, lat: u.lat, h: 1, px: u.me ? FIGURE_PX : FIGURE_PX * 0.8, me: u.me };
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
        if (s.motion) {
          // ondeggia; dentro il raggio d'arrivo gira come una tappa da toccare
          const inReach = me && !d.me && Math.hypot((d.lng - me.lng) * 111320 * Math.cos((c.lat * Math.PI) / 180), (d.lat - me.lat) * 110540) <= s.reach;
          it.spin += inReach ? 0.06 : 0.004;
          it.obj.rotation.y = d.me ? 0 : Math.sin(t * 0.6 + it.seed) * 0.25 + it.spin;
          it.obj.position.y = d.me ? Math.abs(Math.sin(t * 3)) * 0.04 * k : 0;
          if (it.token) { it.token.rotation.y = t * 1.6; it.token.position.y = 1.75 + Math.sin(t * 2 + it.seed) * 0.08; }
          moving = true;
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
    onRemove() { dispose(); renderer?.dispose(); },
  };
}
