"use client";

import { useEffect, useState } from "react";
import { BASE } from "@/domain/palette";
import { Button, Sheet } from "@/ui/kit";

/** Link d'invito: entra nella campagna con il codice e, se indicata, direttamente nella squadra. */
export const inviteLink = (code: string, teamId?: string | null) =>
  `${typeof window !== "undefined" ? location.origin : ""}/entra?codice=${encodeURIComponent(code)}${teamId ? `&squadra=${teamId}` : ""}`;

/**
 * Invito di una squadra: codice QR da inquadrare con la fotocamera, link da copiare o da condividere
 * (WhatsApp, email…). Chi lo apre entra nella campagna e finisce nella squadra giusta.
 */
type TeamRef = { id: string; name: string; color: string };
export function InviteSheet({ open, onClose, code, team: given, teams, campaign }: {
  open: boolean; onClose: () => void; code: string; team?: TeamRef | null; campaign: string;
  /** Se indicate, si sceglie qui in quale squadra invitare (parte da `team`). */
  teams?: TeamRef[];
}) {
  const [picked, setPicked] = useState<string | null | undefined>(undefined);
  const team = picked === undefined ? given ?? null : (teams ?? []).find((t) => t.id === picked) ?? null;
  const link = inviteLink(code, team?.id);
  const [svg, setSvg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!open) return;
    let live = true;
    import("qrcode").then((Q) => Q.toString(link, { type: "svg", margin: 1, color: { dark: BASE.ink, light: "#0000" }, errorCorrectionLevel: "M" }))
      .then((s) => { if (live) setSvg(s); }, () => undefined);
    return () => { live = false; };
  }, [open, link]);

  const share = async () => {
    const text = team ? `Unisciti alla squadra ${team.name} in «${campaign}»` : `Unisciti a «${campaign}»`;
    const nav = navigator as Navigator & { share?: (d: { title: string; text: string; url: string }) => Promise<void> };
    if (nav.share) { try { await nav.share({ title: campaign, text, url: link }); return; } catch { /* annullato */ } }
    await navigator.clipboard?.writeText(link); setCopied(true);
  };
  const copy = async () => { await navigator.clipboard?.writeText(link); setCopied(true); };

  return (
    <Sheet open={open} onClose={() => { setCopied(false); setPicked(undefined); onClose(); }} kicker={campaign} title={team ? `Invita nella squadra ${team.name}` : "Invita nella campagna"}>
      <div className="space-y-5 text-center">
        {!!teams?.length && (
          <div className="flex flex-wrap justify-center gap-1.5">
            {[{ id: "", name: "Solo campagna", color: BASE.mute }, ...teams].map((t) => {
              const on = (team?.id ?? "") === t.id;
              return (
                <button key={t.id || "nessuna"} type="button" onClick={() => setPicked(t.id || null)}
                  className="inline-flex h-10 items-center gap-2 rounded-full border px-3.5 text-[14px] transition"
                  style={on ? { background: t.color, borderColor: t.color, color: BASE.white } : undefined}>
                  {t.id && <span className="size-2.5 rounded-full" style={{ background: on ? BASE.white : t.color }} />}{t.name}
                </button>
              );
            })}
          </div>
        )}
        <div className="ritaglio mx-auto w-full max-w-64 p-4" style={team ? { boxShadow: `0 0 0 5px ${team.color}` } : undefined}>
          {svg ? <div className="aspect-square w-full [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: svg }} /> : <div className="aspect-square w-full" />}
        </div>
        <p className="soft text-[15px] leading-snug">Inquadra con la fotocamera, oppure manda il link. Chi lo apre entra {team ? "direttamente in questa squadra" : "nella campagna"}.</p>
        <p className="num rounded-panel border hairline px-3 py-2 text-[13px] break-all">{link}</p>
        <div className="flex gap-2">
          <Button variant="outline" className="flex-1" onClick={copy}>{copied ? "Copiato" : "Copia"}</Button>
          <Button className="flex-1" onClick={share}>Condividi</Button>
        </div>
        <p className="soft text-xs">Codice della campagna: <b className="num tracking-[0.15em]">{code}</b></p>
      </div>
    </Sheet>
  );
}
