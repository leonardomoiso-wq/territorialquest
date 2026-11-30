"use client";

import { atlasOf, filled, type AtlasEntry } from "@/domain/atlas";
import type { CampaignData } from "@/domain/types";
import { Icon, type IconName } from "@/ui/icons";
import { Button, cx, Label } from "@/ui/kit";
import { Tinted } from "@/ui/Tinted";
import Paper3D, { Paper3DThumb } from "@/paper3d/Paper3D";
import type { Subject } from "@/paper3d/build";
import { useState } from "react";
import { readable } from "@/domain/palette";

const day = (iso: string) => new Date(iso).toLocaleDateString("it-IT", { day: "numeric", month: "short" });

/** Casella: illustrazione ricolorata se trovata, sagoma tenue con l'invito se ancora vuota. */
function Box({ e, asset, icon, onOpen, subject }: { e: AtlasEntry; asset: string; icon: IconName; onOpen: () => void; subject: Subject | null }) {
  const found = e.count > 0;
  const fallback = (
    <span className={cx("mx-auto my-3 grid aspect-square w-3/5 place-items-center rounded-full", found ? "text-white" : "border-2 border-dashed border-line text-mute")}
      style={found ? { background: e.color } : undefined}>
      <Icon name={icon} className="!size-1/2" strokeWidth={1.4} />
    </span>
  );
  return (
    <li className="contents"><button type="button" onClick={onOpen} className={cx("ritaglio flex flex-col p-2 pb-2.5 text-left transition active:scale-95", !found && "opacity-90")}>
      <div className="grid aspect-square place-items-center">
        {subject ? <Paper3DThumb subject={subject} muted={!found} className="w-full" alt={found ? e.label : ""} />
          : <Tinted name={asset} accent={e.color} muted={!found} small className="w-full" fallback={fallback} alt={found ? e.label : ""} />}
      </div>
      <span className="mt-1 text-[13px] leading-tight font-medium" style={found ? { color: readable(e.color) } : undefined}>{e.label}</span>
      {found
        ? <span className="soft text-[11px] leading-snug">×{e.count} – dal {day(e.first!)}</span>
        : <span className="soft line-clamp-2 text-[11px] leading-snug">{e.hint}</span>}
    </button></li>
  );
}

/** Soggetto 3D di una casella: tessera per gli ambienti, palina per i luoghi, gettone per le forme. */
const subjectOf = (group: string, id: string): Subject | null =>
  group === "ambiente" ? { kind: "ambiente", id } : group === "luogo" ? { kind: "luogo", id } : group === "forma" ? { kind: "forma", id } : null;

type Open = { e: AtlasEntry; group: string; asset: string; icon: IconName };

function Section({ title, group, list, asset, icon, onOpen }: { title: string; group: string; list: AtlasEntry[]; asset: (id: string) => string; icon: (id: string) => IconName; onOpen: (o: Open) => void }) {
  return (
    <section>
      <div className="mb-2 flex items-baseline justify-between">
        <Label>{title}</Label>
        <span className="num soft text-sm">{filled(list)} di {list.length}</span>
      </div>
      <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4">
        {list.map((e) => <Box key={e.id} e={e} subject={subjectOf(group, e.id)} asset={asset(e.id)} icon={icon(e.id)} onOpen={() => onOpen({ e, group, asset: asset(e.id), icon: icon(e.id) })} />)}
      </ul>
    </section>
  );
}

/**
 * Atlante collettivo: forme di raccolta, tipi di luogo e ambienti trovati da tutti i team insieme.
 * Le caselle vuote sono un invito a cercare ciò che manca.
 */
export function Atlante({ data }: { data: Pick<CampaignData, "observations" | "visits" | "places" | "areas" | "walks"> }) {
  const a = atlasOf(data);
  const all = [...a.forms, ...a.places, ...a.environments];
  const [open, setOpen] = useState<Open | null>(null);
  if (open) return <Detail o={open} onBack={() => setOpen(null)} />;
  return (
    <div className="space-y-7">
      <p className="text-[15px] leading-snug">
        Il gruppo ha riempito <b className="num font-medium">{filled(all)}</b> caselle su <b className="num font-medium">{all.length}</b>.
        <span className="soft"> L&apos;atlante è di tutti: ogni squadra aggiunge le sue scoperte.</span>
      </p>
      <Section onOpen={setOpen} group="forma" title="Forme di raccolta" list={a.forms} asset={(id) => `atlante/forma-${id}`} icon={(id) => `forma-${id}`} />
      <Section onOpen={setOpen} group="luogo" title="Tipi di luogo" list={a.places} asset={(id) => `atlante/luogo-${id}`} icon={(id) => `luogo-${id}` as IconName} />
      <Section onOpen={setOpen} group="ambiente" title="Ambienti" list={a.environments} asset={(id) => `atlante/ambiente-${id}`} icon={(id) => `ambiente-${id}` as IconName} />
    </div>
  );
}

/** Scheda di una casella: la tessera grande (in 3D dove disponibile), quando è stata trovata e quante volte. */
function Detail({ o, onBack }: { o: Open; onBack: () => void }) {
  const { e } = o, found = e.count > 0;
  const subject = subjectOf(o.group, e.id);
  return (
    <div className="space-y-4">
      <button type="button" onClick={onBack} className="soft -ml-1 inline-flex h-10 items-center gap-1.5 text-sm">
        <Icon name="close" className="!size-4" /> Torna all&apos;atlante
      </button>
      <div className="ritaglio relative overflow-hidden">
        {subject
          ? <Paper3D subject={subject} muted={!found} className="aspect-square w-full" />
          : <div className="grid aspect-square place-items-center p-6"><Tinted name={o.asset} accent={e.color} muted={!found} className="w-full" alt={e.label} /></div>}
        {subject && <span className="label soft absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-card/80 px-2.5 py-1 whitespace-nowrap backdrop-blur">Trascina per girarla</span>}
      </div>
      <div>
        <h3 className="display text-[30px]" style={found ? { color: readable(e.color) } : undefined}>{e.label}</h3>
        <p className="soft mt-1 text-[15px] leading-snug">
          {found ? <>Trovato <b className="num font-medium">{e.count}</b> {e.count === 1 ? "volta" : "volte"} dal gruppo, la prima il {day(e.first!)}.</> : <>Ancora da trovare. {e.hint}.</>}
        </p>
      </div>
      <Button variant="outline" className="w-full" onClick={onBack}>Torna all&apos;atlante</Button>
    </div>
  );
}
