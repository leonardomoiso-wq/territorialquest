"use client";
import { ENV_IDS, PLACE_IDS } from "@/paper3d/build";
import { Paper3DThumb } from "@/paper3d/Paper3D";
import Island from "@/paper3d/Island";
import { FORMS, SURVEY_FORM } from "@/domain/forms";
export default function P() {
  const subs = [...ENV_IDS.map((id) => ({ kind: "ambiente" as const, id })), ...PLACE_IDS.map((id) => ({ kind: "luogo" as const, id })), ...[...FORMS, SURVEY_FORM].map((f) => ({ kind: "forma" as const, id: f.id }))];
  const p = typeof window !== "undefined" ? Number(new URLSearchParams(location.search).get("p") ?? "0.6") : 0.6;
  return (
    <main className="on-paper p-3">
      <Island progress={() => p} className="h-[420px] w-full" />
      <div className="grid grid-cols-7 gap-1">
        {subs.map((s) => <div key={s.kind + s.id} className="ritaglio p-0.5"><Paper3DThumb subject={s} className="aspect-square w-full" /><p className="text-[9px]">{s.id}</p></div>)}
        {subs.slice(0, 7).map((s) => <div key={"m" + s.id} className="ritaglio p-0.5"><Paper3DThumb subject={s} muted className="aspect-square w-full" /></div>)}
      </div>
    </main>
  );
}
