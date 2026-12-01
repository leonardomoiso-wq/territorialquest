-- Territorial Quest — tipo di campagna: «gioco» (punti, squadre, conferme) oppure «passeggiata»
-- (camminare con calma, soste con domande, nessun punteggio). Nelle campagne di gioco la passeggiata resta disponibile dallo Zaino.
alter table public.campaigns add column if not exists style text not null default 'gioco';
alter table public.campaigns drop constraint if exists campaigns_style_check;
alter table public.campaigns add constraint campaigns_style_check check (style in ('gioco', 'passeggiata'));
