-- =========================================================
-- Polari Banq — schéma principal
-- =========================================================
create extension if not exists pgcrypto with schema extensions;

-- ---------- Tables ----------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  prenom text not null default '',
  nom text not null default '',
  courriel text,
  telephone text,
  date_naissance date,
  adresse text,
  ville text,
  province text default 'QC',
  code_postal text,
  langue text not null default 'fr',
  notif_courriel boolean not null default true,
  notif_achats boolean not null default true,
  seuil_alerte numeric(12,2) not null default 100,
  interac_depot_auto boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in ('cheques','epargne','celi','credit')),
  nom text not null,
  numero text not null unique,
  transit text not null default '00142',
  solde numeric(14,2) not null default 0,
  limite_credit numeric(14,2) not null default 0,
  taux numeric(5,2) not null default 0,
  ouvert boolean not null default true,
  created_at timestamptz not null default now()
);
create index on public.accounts(user_id);

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  account_id uuid not null references public.accounts(id) on delete cascade,
  montant numeric(14,2) not null,
  solde_apres numeric(14,2),
  type text not null,
  categorie text not null default 'Autre',
  description text not null,
  contrepartie text,
  reference text not null default upper(substr(md5(random()::text), 1, 10)),
  statut text not null default 'complete',
  created_at timestamptz not null default now()
);
create index on public.transactions(account_id, created_at desc);
create index on public.transactions(user_id, created_at desc);

create table public.cards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  account_id uuid not null references public.accounts(id) on delete cascade,
  type text not null check (type in ('debit','credit')),
  nom text not null,
  last4 text not null,
  expiration text not null,
  gelee boolean not null default false,
  sans_contact boolean not null default true,
  achats_en_ligne boolean not null default true,
  retraits_etranger boolean not null default false,
  limite_quotidienne numeric(12,2) not null default 1000,
  nip_hash text,
  statut text not null default 'active',
  created_at timestamptz not null default now()
);
create index on public.cards(user_id);

create table public.contacts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  nom text not null,
  courriel text not null,
  created_at timestamptz not null default now(),
  unique (user_id, courriel)
);

create table public.payees (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  nom text not null,
  categorie text not null default 'Factures',
  numero_client text not null,
  created_at timestamptz not null default now()
);

create table public.interac_transfers (
  id uuid primary key default gen_random_uuid(),
  expediteur_id uuid not null references auth.users(id) on delete cascade,
  expediteur_nom text not null,
  compte_source uuid references public.accounts(id) on delete set null,
  destinataire_courriel text not null,
  destinataire_nom text not null,
  destinataire_id uuid references auth.users(id) on delete set null,
  montant numeric(12,2) not null check (montant > 0),
  message text,
  question text,
  reponse_hash text,
  statut text not null default 'en_attente' check (statut in ('depose','en_attente','annule','refuse')),
  created_at timestamptz not null default now(),
  traite_at timestamptz
);
create index on public.interac_transfers(expediteur_id);
create index on public.interac_transfers(lower(destinataire_courriel));

create table public.scheduled_payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  account_id uuid not null references public.accounts(id) on delete cascade,
  payee_id uuid not null references public.payees(id) on delete cascade,
  montant numeric(12,2) not null check (montant > 0),
  date_paiement date not null,
  frequence text not null default 'unique' check (frequence in ('unique','mensuelle')),
  statut text not null default 'programme' check (statut in ('programme','execute','echoue','annule')),
  created_at timestamptz not null default now()
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  titre text not null,
  message text not null,
  lien text,
  lu boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.notifications(user_id, created_at desc);

-- ---------- RLS ----------
alter table public.profiles enable row level security;
alter table public.accounts enable row level security;
alter table public.transactions enable row level security;
alter table public.cards enable row level security;
alter table public.contacts enable row level security;
alter table public.payees enable row level security;
alter table public.interac_transfers enable row level security;
alter table public.scheduled_payments enable row level security;
alter table public.notifications enable row level security;

create policy "profil: lecture" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "profil: maj" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "comptes: lecture" on public.accounts for select to authenticated using (user_id = (select auth.uid()));
create policy "comptes: renommer" on public.accounts for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "transactions: lecture" on public.transactions for select to authenticated using (user_id = (select auth.uid()));

create policy "cartes: lecture" on public.cards for select to authenticated using (user_id = (select auth.uid()));
create policy "cartes: reglages" on public.cards for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "contacts: tout" on public.contacts for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "beneficiaires: tout" on public.payees for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "interac: lecture" on public.interac_transfers for select to authenticated
  using (expediteur_id = (select auth.uid()) or destinataire_id = (select auth.uid()));

create policy "programmes: lecture" on public.scheduled_payments for select to authenticated using (user_id = (select auth.uid()));

create policy "notifs: lecture" on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy "notifs: marquer lu" on public.notifications for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "notifs: supprimer" on public.notifications for delete to authenticated using (user_id = (select auth.uid()));

-- Column-level protection: only safe columns can be changed by clients
revoke update on public.accounts from authenticated, anon;
grant update (nom) on public.accounts to authenticated;
revoke update on public.cards from authenticated, anon;
grant update (sans_contact, achats_en_ligne, retraits_etranger, limite_quotidienne, gelee) on public.cards to authenticated;
revoke update on public.profiles from authenticated, anon;
grant update (prenom, nom, telephone, date_naissance, adresse, ville, province, code_postal, langue,
  notif_courriel, notif_achats, seuil_alerte, interac_depot_auto) on public.profiles to authenticated;
revoke update on public.notifications from authenticated, anon;
grant update (lu) on public.notifications to authenticated;
revoke insert, delete on public.accounts, public.transactions, public.cards, public.profiles, public.interac_transfers, public.scheduled_payments from authenticated, anon;
revoke all on all tables in schema public from anon;
