import HomeHero from "./HomeHero";
import { FORMS, SURVEY_FORM } from "@/domain/forms";
import { Paper3DThumb } from "@/paper3d/Paper3D";
import { ArrowIcon, Dock, LinkButton, Tag } from "@/ui/kit";
import { InstallButton } from "@/ui/Install";

/* Testi essenziali: un titolo e una riga per sezione. Lessico in docs/LESSICO.md. */

const FORMS_ALL = [...FORMS, SURVEY_FORM];

const STEPS = [
  { title: "Parti", subject: { kind: "luogo", id: "altro" } as const, body: "La mappa è spenta. Scegli dove andare." },
  { title: "Cammina", subject: { kind: "ambiente", id: "verde" } as const, body: "Ogni zona che attraversi si accende." },
  { title: "Raccogli", subject: { kind: "forma", id: "immagine" } as const, body: "Foto, numeri, storie, sensazioni." },
  { title: "Conferma", subject: { kind: "forma", id: "indagine" } as const, body: "Un'altra squadra verifica. Poi vale punti." },
];

const SPACES = [
  { name: "Campo", subject: { kind: "ambiente", id: "urbano" } as const, body: "Per chi cammina, sul telefono." },
  { name: "Regia", subject: { kind: "luogo", id: "paesaggio" } as const, body: "Per chi organizza: tempi, luoghi, squadre." },
  { name: "Mappa pubblica", subject: { kind: "ambiente", id: "acqua" } as const, body: "Per tutti: i risultati, in sala o in tasca." },
];

const H2 = "display text-[clamp(2.25rem,6vw,4rem)]";

export default function Home() {
  return (
    <main>
      <HomeHero />

      {/* --------------------------------------------------------- quattro gesti */}
      <section className="on-ink px-6 py-24">
        <div className="mx-auto max-w-6xl">
          <h2 className={H2}>Quattro gesti.</h2>
          <ol className="mt-12 grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-4">
            {STEPS.map((s) => (
              <li key={s.title} className="text-center">
                <Paper3DThumb subject={s.subject} className="mx-auto aspect-square w-full max-w-60 transition duration-500 hover:-translate-y-2" />
                <h3 className="serif mt-2 text-[clamp(1.75rem,5vw,2.25rem)]">{s.title}</h3>
                <p className="soft mx-auto mt-1 max-w-[15rem] text-[15px] leading-snug">{s.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* --------------------------------------------------------- tre spazi */}
      <section className="on-paper px-6 py-24">
        <div className="mx-auto max-w-6xl">
          <h2 className={H2}>Gli stessi dati, tre spazi.</h2>
          <div className="mt-12 grid gap-4 md:grid-cols-3">
            {SPACES.map((s) => (
              <article key={s.name} className="ritaglio group p-6 text-center">
                <Paper3DThumb subject={s.subject} className="mx-auto aspect-square w-full max-w-64 transition duration-500 group-hover:-translate-y-2" />
                <h3 className="display mt-1 text-[28px]">{s.name}</h3>
                <p className="soft mt-1 text-[15px] leading-snug">{s.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------- di tutti */}
      <section className="on-ink px-6 py-24">
        <div className="mx-auto max-w-6xl">
          <h2 className={H2}>Un solo punteggio. <span className="text-glow">Di tutti.</span></h2>
          <p className="soft mt-4 max-w-xl text-lg leading-snug">Nessuna classifica: vince il gruppo quando il luogo è conosciuto.</p>
          <ul className="mt-12 grid grid-cols-4 gap-x-2 gap-y-6 sm:grid-cols-7">
            {FORMS_ALL.map((f) => (
              <li key={f.id} className="text-center">
                <Paper3DThumb subject={{ kind: "forma", id: f.id }} alt={f.label} className="mx-auto aspect-square w-full max-w-32 transition duration-500 hover:-translate-y-1" />
                <span className="soft text-[13px]">{f.label}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ------------------------------------------------------------ dati */}
      <section className="on-paper px-6 py-24">
        <div className="mx-auto max-w-6xl">
          <h2 className={H2}>I dati restano vostri.</h2>
          <div className="mt-6 flex flex-wrap gap-2">
            {["GeoJSON", "CSV", "QGIS", "Foto originali", "Tempo reale"].map((t) => <Tag key={t}>{t}</Tag>)}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------- via */}
      <section className="on-ink grid min-h-[70dvh] place-items-center px-6 pb-40 text-center">
        <div>
          <h2 className="serif text-[clamp(4rem,12vw,9rem)]">Si parte?</h2>
          <p className="soft mt-3 text-lg">Ti serve il codice della campagna.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <LinkButton href="/entra" size="lg">Entra con un codice</LinkButton>
            <LinkButton href="/regia" size="lg" variant="outline">Accesso regia</LinkButton>
          </div>
          <InstallButton variant="ghost" className="mt-4" />
        </div>
      </section>

      {/* barra compatta: su telefono un solo pulsante pieno e un link */}
      <Dock className="px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <LinkButton href="/entra" size="sm" className="!h-10 !px-4">Entra <span className="hidden sm:inline">con un codice</span><ArrowIcon /></LinkButton>
        <LinkButton href="/accedi" size="sm" variant="ghost" className="!h-10 !px-3">Accedi</LinkButton>
        <LinkButton href="/regia" size="sm" variant="ghost" className="!h-10 !px-3">Regia</LinkButton>
      </Dock>
    </main>
  );
}
