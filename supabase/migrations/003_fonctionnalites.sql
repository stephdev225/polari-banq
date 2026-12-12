-- =========================================================
-- Polari Banq — v3 : budgets, objectifs d'épargne, demandes Interac,
-- dépôt de chèque mobile, compte démo, espace employé
-- =========================================================

-- ---------- Tables ----------
create table if not exists public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  categorie text not null check (length(categorie) between 2 and 40),
  limite numeric(12,2) not null check (limite > 0 and limite <= 100000),
  created_at timestamptz not null default now(),
  unique (user_id, categorie)
);

create table if not exists public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  nom text not null,
  icone text not null default 'etoile',
  cible numeric(12,2) not null check (cible > 0),
  montant numeric(12,2) not null default 0 check (montant >= 0),
  account_id uuid not null references public.accounts(id) on delete cascade,
  echeance date,
  auto_montant numeric(12,2) not null default 0 check (auto_montant >= 0),
  auto_frequence text not null default 'aucune' check (auto_frequence in ('aucune','hebdo','aux2sem','mensuelle')),
  auto_source uuid references public.accounts(id) on delete set null,
  prochaine date,
  statut text not null default 'actif' check (statut in ('actif','atteint')),
  created_at timestamptz not null default now()
);
create index if not exists goals_user on public.goals(user_id);

create table if not exists public.interac_requests (
  id uuid primary key default gen_random_uuid(),
  demandeur_id uuid not null references auth.users(id) on delete cascade,
  demandeur_nom text not null,
  demandeur_courriel text,
  compte_depot uuid references public.accounts(id) on delete set null,
  destinataire_courriel text not null,
  destinataire_nom text not null,
  destinataire_id uuid references auth.users(id) on delete set null,
  montant numeric(12,2) not null check (montant > 0),
  message text,
  statut text not null default 'en_attente' check (statut in ('en_attente','payee','refusee','annulee')),
  created_at timestamptz not null default now(),
  traite_at timestamptz
);
create index if not exists ireq_dem on public.interac_requests(demandeur_id);
create index if not exists ireq_dest on public.interac_requests(lower(destinataire_courriel));

create table if not exists public.cheque_deposits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  account_id uuid not null references public.accounts(id) on delete cascade,
  montant numeric(12,2) not null check (montant > 0),
  emetteur text not null,
  numero text not null,
  statut text not null default 'en_traitement' check (statut in ('en_traitement','depose','rejete')),
  motif text,
  disponible_at timestamptz not null,
  created_at timestamptz not null default now(),
  traite_at timestamptz
);
create index if not exists cheques_user on public.cheque_deposits(user_id, created_at desc);

create table if not exists public.staff (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'conseiller' check (role in ('conseiller','admin')),
  created_at timestamptz not null default now()
);

create table if not exists public.admin_actions (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid references auth.users(id) on delete set null,
  client_id uuid references auth.users(id) on delete set null,
  action text not null,
  details text,
  created_at timestamptz not null default now()
);

-- ---------- RLS ----------
alter table public.budgets enable row level security;
alter table public.goals enable row level security;
alter table public.interac_requests enable row level security;
alter table public.cheque_deposits enable row level security;
alter table public.staff enable row level security;
alter table public.admin_actions enable row level security;

create policy "budgets: tout" on public.budgets for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "objectifs: lecture" on public.goals for select to authenticated using (user_id = (select auth.uid()));
create policy "objectifs: supprimer" on public.goals for delete to authenticated using (user_id = (select auth.uid()));
create policy "demandes: lecture" on public.interac_requests for select to authenticated
  using (demandeur_id = (select auth.uid()) or destinataire_id = (select auth.uid()));
create policy "cheques: lecture" on public.cheque_deposits for select to authenticated using (user_id = (select auth.uid()));
create policy "staff: soi" on public.staff for select to authenticated using (user_id = (select auth.uid()));
-- admin_actions : aucun accès direct (lecture via fonction réservée au personnel)

revoke all on public.budgets, public.goals, public.interac_requests, public.cheque_deposits, public.staff, public.admin_actions from anon;
revoke insert, update on public.goals from authenticated;
revoke insert, update, delete on public.interac_requests, public.cheque_deposits, public.staff, public.admin_actions from authenticated;
revoke update (user_id) on public.budgets from authenticated;

-- ---------- Alertes de budget ----------
create or replace function public._debut_mois() returns timestamptz
language sql stable set search_path = '' as $$
  select (date_trunc('month', now() at time zone 'America/Toronto')) at time zone 'America/Toronto';
$$;

create or replace function public._verifier_budget(p_user uuid, p_categorie text, p_montant numeric)
returns void language plpgsql security definer set search_path = '' as $$
declare b public.budgets; total numeric; avant numeric;
begin
  select * into b from public.budgets where user_id = p_user and categorie = p_categorie;
  if not found then return; end if;
  select coalesce(sum(-montant), 0) into total from public.transactions
   where user_id = p_user and categorie = p_categorie and montant < 0
     and type in ('achat','facture','retrait','interac_envoye') and created_at >= public._debut_mois();
  avant := total - abs(p_montant);
  if avant < b.limite and total >= b.limite then
    perform public._notifier(p_user, 'Budget dépassé : ' || p_categorie,
      'Vous avez dépensé ' || public._fmt(total) || ' sur un budget de ' || public._fmt(b.limite) || ' ce mois-ci.', '/budget');
  elsif avant < b.limite * 0.8 and total >= b.limite * 0.8 then
    perform public._notifier(p_user, '80 % du budget ' || p_categorie,
      'Il vous reste ' || public._fmt(b.limite - total) || ' pour ' || lower(p_categorie) || ' ce mois-ci.', '/budget');
  end if;
end $$;

-- _ecrire : identique + alerte de budget sur les dépenses récentes
create or replace function public._ecrire(
  p_account uuid, p_montant numeric, p_type text, p_categorie text, p_description text,
  p_contrepartie text default null, p_date timestamptz default now()
) returns numeric
language plpgsql security definer set search_path = '' as $$
declare a public.accounts; nouveau numeric; prof public.profiles;
begin
  select * into a from public.accounts where id = p_account for update;
  if not found then raise exception 'Compte introuvable'; end if;
  if not a.ouvert then raise exception 'Ce compte est fermé'; end if;
  nouveau := a.solde + p_montant;
  if p_montant < 0 and nouveau < -a.limite_credit then
    if a.type = 'credit' then raise exception 'Limite de crédit dépassée';
    else raise exception 'Fonds insuffisants dans %', a.nom; end if;
  end if;
  update public.accounts set solde = nouveau where id = p_account;
  insert into public.transactions(user_id, account_id, montant, solde_apres, type, categorie, description, contrepartie, created_at)
  values (a.user_id, p_account, p_montant, nouveau, p_type, p_categorie, p_description, p_contrepartie, p_date);

  if p_date >= now() - interval '1 minute' and p_montant < 0 then
    select * into prof from public.profiles where id = a.user_id;
    if prof.notif_achats and abs(p_montant) >= prof.seuil_alerte then
      perform public._notifier(a.user_id, 'Transaction importante',
        p_description || ' : ' || public._fmt(abs(p_montant)) || ' depuis ' || a.nom, '/comptes/' || a.id);
    end if;
    if p_type in ('achat','facture','retrait','interac_envoye') then
      perform public._verifier_budget(a.user_id, p_categorie, p_montant);
    end if;
  end if;
  return nouveau;
end $$;

-- ---------- Objectifs d'épargne ----------
create or replace function public._prochaine(p_freq text, p_depuis date) returns date
language sql immutable set search_path = '' as $$
  select case p_freq when 'hebdo' then p_depuis + 7 when 'aux2sem' then p_depuis + 14
    when 'mensuelle' then (p_depuis + interval '1 month')::date else null end;
$$;

create or replace function public.creer_objectif(
  p_nom text, p_icone text, p_cible numeric, p_compte uuid, p_echeance date default null,
  p_auto_montant numeric default 0, p_auto_frequence text default 'aucune', p_auto_source uuid default null,
  p_depot numeric default 0, p_depot_de uuid default null
) returns json language plpgsql security definer set search_path = '' as $$
declare c public.accounts; s public.accounts; gid uuid; nb int;
begin
  c := public._mon_compte(p_compte);
  if c.type = 'credit' then raise exception 'Choisissez un compte d''épargne ou chèques'; end if;
  if coalesce(length(trim(p_nom)), 0) < 2 then raise exception 'Donnez un nom à votre objectif'; end if;
  if p_cible is null or p_cible < 10 or p_cible > 1000000 then raise exception 'Montant cible invalide (10 $ à 1 000 000 $)'; end if;
  if p_echeance is not null and p_echeance <= current_date then raise exception 'L''échéance doit être dans le futur'; end if;
  if p_auto_frequence not in ('aucune','hebdo','aux2sem','mensuelle') then raise exception 'Fréquence invalide'; end if;
  select count(*) into nb from public.goals where user_id = auth.uid();
  if nb >= 12 then raise exception 'Maximum 12 objectifs'; end if;
  if p_auto_frequence <> 'aucune' then
    if coalesce(p_auto_montant, 0) < 1 then raise exception 'Indiquez le montant de l''épargne automatique'; end if;
    s := public._mon_compte(p_auto_source);
    if s.type = 'credit' then raise exception 'L''épargne automatique se fait depuis un compte bancaire'; end if;
  end if;
  insert into public.goals(user_id, nom, icone, cible, account_id, echeance, auto_montant, auto_frequence, auto_source, prochaine)
  values (auth.uid(), trim(p_nom), coalesce(nullif(p_icone, ''), 'etoile'), round(p_cible, 2), c.id, p_echeance,
          case when p_auto_frequence = 'aucune' then 0 else round(p_auto_montant, 2) end, p_auto_frequence,
          case when p_auto_frequence = 'aucune' then null else s.id end,
          public._prochaine(p_auto_frequence, current_date))
  returning id into gid;
  if coalesce(p_depot, 0) > 0 then
    perform public.contribuer_objectif(gid, coalesce(p_depot_de, c.id), p_depot);
  end if;
  return json_build_object('id', gid);
end $$;

create or replace function public.modifier_objectif(
  p_id uuid, p_nom text, p_icone text, p_cible numeric, p_echeance date default null,
  p_auto_montant numeric default 0, p_auto_frequence text default 'aucune', p_auto_source uuid default null
) returns json language plpgsql security definer set search_path = '' as $$
declare g public.goals; s public.accounts;
begin
  select * into g from public.goals where id = p_id and user_id = auth.uid() for update;
  if not found then raise exception 'Objectif introuvable'; end if;
  if coalesce(length(trim(p_nom)), 0) < 2 then raise exception 'Donnez un nom à votre objectif'; end if;
  if p_cible is null or p_cible < 10 or p_cible > 1000000 then raise exception 'Montant cible invalide'; end if;
  if p_auto_frequence not in ('aucune','hebdo','aux2sem','mensuelle') then raise exception 'Fréquence invalide'; end if;
  if p_auto_frequence <> 'aucune' then
    if coalesce(p_auto_montant, 0) < 1 then raise exception 'Indiquez le montant de l''épargne automatique'; end if;
    s := public._mon_compte(p_auto_source);
    if s.type = 'credit' then raise exception 'L''épargne automatique se fait depuis un compte bancaire'; end if;
  end if;
  update public.goals set nom = trim(p_nom), icone = coalesce(nullif(p_icone, ''), icone), cible = round(p_cible, 2),
    echeance = p_echeance,
    auto_montant = case when p_auto_frequence = 'aucune' then 0 else round(p_auto_montant, 2) end,
    auto_frequence = p_auto_frequence,
    auto_source = case when p_auto_frequence = 'aucune' then null else s.id end,
    prochaine = case when p_auto_frequence = 'aucune' then null
                     when p_auto_frequence = g.auto_frequence and g.prochaine is not null then g.prochaine
                     else public._prochaine(p_auto_frequence, current_date) end,
    statut = case when g.montant >= round(p_cible, 2) then 'atteint' else 'actif' end
  where id = p_id;
  return json_build_object('ok', true);
end $$;

create or replace function public.contribuer_objectif(p_id uuid, p_de uuid, p_montant numeric)
returns json language plpgsql security definer set search_path = '' as $$
declare g public.goals; a public.accounts; c public.accounts; m numeric := round(p_montant, 2); alloue numeric;
begin
  select * into g from public.goals where id = p_id and user_id = auth.uid() for update;
  if not found then raise exception 'Objectif introuvable'; end if;
  if m is null or m < 0.01 then raise exception 'Montant invalide'; end if;
  if m > 50000 then raise exception 'Maximum 50 000 $ par opération'; end if;
  a := public._mon_compte(p_de);
  if a.type = 'credit' then raise exception 'Choisissez un compte bancaire'; end if;
  select * into c from public.accounts where id = g.account_id;
  if a.id = c.id then
    -- On réserve une partie du solde existant du compte de l'objectif
    select coalesce(sum(montant), 0) into alloue from public.goals where account_id = c.id and id <> g.id;
    if alloue + g.montant + m > c.solde then
      raise exception 'Solde non réservé insuffisant dans % (disponible : %)', c.nom, public._fmt(greatest(c.solde - alloue - g.montant, 0));
    end if;
  else
    perform public._ecrire(a.id, -m, 'virement', 'Épargne', 'Objectif : ' || g.nom, c.nom);
    perform public._ecrire(c.id, m, 'virement', 'Épargne', 'Objectif : ' || g.nom, a.nom);
  end if;
  update public.goals set montant = montant + m, statut = case when montant + m >= cible then 'atteint' else 'actif' end where id = g.id;
  if g.montant < g.cible and g.montant + m >= g.cible then
    perform public._notifier(auth.uid(), 'Objectif atteint : ' || g.nom, 'Bravo ! Vous avez atteint ' || public._fmt(g.cible) || '.', '/objectifs');
  end if;
  return json_build_object('montant', g.montant + m);
end $$;

create or replace function public.retirer_objectif(p_id uuid, p_vers uuid, p_montant numeric)
returns json language plpgsql security definer set search_path = '' as $$
declare g public.goals; b public.accounts; c public.accounts; m numeric := round(p_montant, 2);
begin
  select * into g from public.goals where id = p_id and user_id = auth.uid() for update;
  if not found then raise exception 'Objectif introuvable'; end if;
  if m is null or m < 0.01 then raise exception 'Montant invalide'; end if;
  if m > g.montant then raise exception 'Vous ne pouvez retirer que % de cet objectif', public._fmt(g.montant); end if;
  b := public._mon_compte(p_vers);
  if b.type = 'credit' then raise exception 'Choisissez un compte bancaire'; end if;
  select * into c from public.accounts where id = g.account_id;
  if b.id <> c.id then
    perform public._ecrire(c.id, -m, 'virement', 'Épargne', 'Retrait objectif : ' || g.nom, b.nom);
    perform public._ecrire(b.id, m, 'virement', 'Épargne', 'Retrait objectif : ' || g.nom, c.nom);
  end if;
  update public.goals set montant = montant - m, statut = case when montant - m >= cible then 'atteint' else 'actif' end where id = g.id;
  return json_build_object('montant', g.montant - m);
end $$;

-- Épargne automatique (pg_cron, chaque matin)
create or replace function public.executer_objectifs_auto() returns int
language plpgsql security definer set search_path = '' as $$
declare g record; c public.accounts; s public.accounts; nb int := 0;
begin
  for g in select * from public.goals
    where auto_frequence <> 'aucune' and auto_montant > 0 and prochaine <= current_date and statut = 'actif'
    for update skip locked
  loop
    begin
      select * into c from public.accounts where id = g.account_id;
      select * into s from public.accounts where id = g.auto_source;
      if s.id is null then raise exception 'Compte source introuvable'; end if;
      if s.id <> c.id then
        perform public._ecrire(s.id, -g.auto_montant, 'virement', 'Épargne', 'Épargne auto : ' || g.nom, c.nom);
        perform public._ecrire(c.id, g.auto_montant, 'virement', 'Épargne', 'Épargne auto : ' || g.nom, s.nom);
      end if;
      update public.goals set montant = montant + g.auto_montant,
        statut = case when montant + g.auto_montant >= cible then 'atteint' else 'actif' end,
        prochaine = public._prochaine(g.auto_frequence, g.prochaine) where id = g.id;
      nb := nb + 1;
    exception when others then
      update public.goals set prochaine = public._prochaine(g.auto_frequence, g.prochaine) where id = g.id;
      perform public._notifier(g.user_id, 'Épargne automatique refusée', g.nom || ' : ' || sqlerrm, '/objectifs');
    end;
  end loop;
  return nb;
end $$;

-- ---------- Demandes d'argent Interac ----------
create or replace function public.demander_argent(p_vers uuid, p_courriel text, p_nom text, p_montant numeric, p_message text default null)
returns json language plpgsql security definer set search_path = '' as $$
declare a public.accounts; m numeric := round(p_montant, 2); v_email text := lower(trim(p_courriel));
  dest uuid; moi public.profiles; nom_dem text; rid uuid; nb int;
begin
  a := public._mon_compte(p_vers);
  if a.type = 'credit' then raise exception 'Choisissez un compte bancaire pour recevoir l''argent'; end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Adresse courriel invalide'; end if;
  if coalesce(trim(p_nom), '') = '' then raise exception 'Indiquez le nom de la personne'; end if;
  if m is null or m < 0.01 then raise exception 'Montant invalide'; end if;
  if m > 3000 then raise exception 'Maximum 3 000 $ par demande'; end if;
  select count(*) into nb from public.interac_requests where demandeur_id = auth.uid() and statut = 'en_attente';
  if nb >= 20 then raise exception 'Trop de demandes en attente (max. 20)'; end if;
  select u.id into dest from auth.users u where lower(u.email) = v_email limit 1;
  if dest = auth.uid() then raise exception 'Vous ne pouvez pas vous envoyer une demande'; end if;
  select * into moi from public.profiles where id = auth.uid();
  nom_dem := nullif(trim(coalesce(moi.prenom,'') || ' ' || coalesce(moi.nom,'')), '');
  insert into public.interac_requests(demandeur_id, demandeur_nom, demandeur_courriel, compte_depot, destinataire_courriel, destinataire_nom, destinataire_id, montant, message)
  values (auth.uid(), coalesce(nom_dem, 'Un client Polari'), moi.courriel, a.id, v_email, trim(p_nom), dest, m, nullif(trim(p_message), ''))
  returning id into rid;
  insert into public.contacts(user_id, nom, courriel) values (auth.uid(), trim(p_nom), v_email)
    on conflict (user_id, courriel) do update set nom = excluded.nom;
  if dest is not null then
    perform public._notifier(dest, 'Demande d''argent Interac', coalesce(nom_dem, 'Un client Polari') || ' vous demande ' || public._fmt(m) || '.', '/interac?onglet=demandes');
  end if;
  return json_build_object('id', rid, 'polari', dest is not null);
end $$;

create or replace function public.payer_demande(p_id uuid, p_de uuid)
returns json language plpgsql security definer set search_path = '' as $$
declare r public.interac_requests; a public.accounts; moi public.profiles; nom_moi text; dest_ch uuid;
begin
  select * into r from public.interac_requests where id = p_id and destinataire_id = auth.uid() for update;
  if not found then raise exception 'Demande introuvable'; end if;
  if r.statut <> 'en_attente' then raise exception 'Cette demande a déjà été traitée'; end if;
  a := public._mon_compte(p_de);
  if a.type = 'credit' then raise exception 'Payez depuis un compte bancaire'; end if;
  select * into moi from public.profiles where id = auth.uid();
  nom_moi := coalesce(nullif(trim(coalesce(moi.prenom,'') || ' ' || coalesce(moi.nom,'')), ''), 'Un client Polari');
  perform public._ecrire(a.id, -r.montant, 'interac_envoye', 'Virements', 'Demande Interac payée à ' || r.demandeur_nom, r.demandeur_courriel);
  dest_ch := r.compte_depot;
  if dest_ch is null or not exists (select 1 from public.accounts where id = dest_ch and ouvert) then
    select id into dest_ch from public.accounts where user_id = r.demandeur_id and type = 'cheques' and ouvert order by created_at limit 1;
  end if;
  perform public._ecrire(dest_ch, r.montant, 'interac_recu', 'Virements', 'Demande Interac payée par ' || nom_moi, nom_moi);
  update public.interac_requests set statut = 'payee', traite_at = now() where id = r.id;
  perform public._notifier(r.demandeur_id, 'Demande Interac payée', nom_moi || ' a payé votre demande de ' || public._fmt(r.montant) || '.', '/interac?onglet=demandes');
  return json_build_object('ok', true);
end $$;

create or replace function public.refuser_demande(p_id uuid) returns json
language plpgsql security definer set search_path = '' as $$
declare r public.interac_requests;
begin
  update public.interac_requests set statut = 'refusee', traite_at = now()
   where id = p_id and destinataire_id = auth.uid() and statut = 'en_attente' returning * into r;
  if not found then raise exception 'Demande introuvable ou déjà traitée'; end if;
  perform public._notifier(r.demandeur_id, 'Demande Interac refusée', r.destinataire_nom || ' a refusé votre demande de ' || public._fmt(r.montant) || '.', '/interac?onglet=demandes');
  return json_build_object('ok', true);
end $$;

create or replace function public.annuler_demande(p_id uuid) returns json
language plpgsql security definer set search_path = '' as $$
begin
  update public.interac_requests set statut = 'annulee', traite_at = now()
   where id = p_id and demandeur_id = auth.uid() and statut = 'en_attente';
  if not found then raise exception 'Demande introuvable ou déjà traitée'; end if;
  return json_build_object('ok', true);
end $$;

-- ---------- Dépôt de chèque mobile ----------
create or replace function public.deposer_cheque(p_vers uuid, p_montant numeric, p_emetteur text, p_numero text)
returns json language plpgsql security definer set search_path = '' as $$
declare a public.accounts; m numeric := round(p_montant, 2); nb int; total numeric; cid uuid; dispo timestamptz := now() + interval '2 minutes';
begin
  a := public._mon_compte(p_vers);
  if a.type = 'credit' then raise exception 'Déposez dans un compte bancaire'; end if;
  if m is null or m < 1 then raise exception 'Montant invalide'; end if;
  if m > 5000 then raise exception 'Maximum 5 000 $ par chèque en dépôt mobile'; end if;
  if coalesce(length(trim(p_emetteur)), 0) < 2 then raise exception 'Indiquez le nom de l''émetteur du chèque'; end if;
  if trim(p_numero) !~ '^\d{3,8}$' then raise exception 'Le numéro du chèque contient de 3 à 8 chiffres'; end if;
  select count(*), coalesce(sum(montant), 0) into nb, total from public.cheque_deposits
   where user_id = auth.uid() and statut <> 'rejete' and created_at >= date_trunc('day', now());
  if nb >= 3 then raise exception 'Maximum 3 dépôts mobiles par jour'; end if;
  if total + m > 10000 then raise exception 'Limite quotidienne de dépôt mobile : 10 000 $'; end if;
  if exists (select 1 from public.cheque_deposits where user_id = auth.uid() and statut <> 'rejete'
             and lower(trim(emetteur)) = lower(trim(p_emetteur)) and numero = trim(p_numero)) then
    raise exception 'Ce chèque a déjà été déposé';
  end if;
  insert into public.cheque_deposits(user_id, account_id, montant, emetteur, numero, disponible_at)
  values (auth.uid(), a.id, m, trim(p_emetteur), trim(p_numero), dispo) returning id into cid;
  perform public._notifier(auth.uid(), 'Dépôt de chèque reçu', public._fmt(m) || ' de ' || trim(p_emetteur) || ' est en traitement.', '/depot');
  return json_build_object('id', cid, 'disponible_at', dispo);
end $$;

create or replace function public.liberer_cheques() returns int
language plpgsql security definer set search_path = '' as $$
declare c record; nb int := 0;
begin
  for c in select * from public.cheque_deposits where statut = 'en_traitement' and disponible_at <= now() for update skip locked loop
    perform public._ecrire(c.account_id, c.montant, 'depot', 'Dépôts', 'Dépôt de chèque mobile — ' || c.emetteur, 'Chèque no ' || c.numero);
    update public.cheque_deposits set statut = 'depose', traite_at = now() where id = c.id;
    perform public._notifier(c.user_id, 'Fonds disponibles', 'Votre chèque de ' || public._fmt(c.montant) || ' (' || c.emetteur || ') est déposé.', '/depot');
    nb := nb + 1;
  end loop;
  return nb;
end $$;

-- ---------- Création du client (v3) : profil démo + budgets + objectifs ----------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  ch uuid; ep uuid; cr uuid;
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  demo boolean := coalesce(new.is_anonymous, false);
  d timestamptz := now();
begin
  insert into public.profiles(id, prenom, nom, courriel, telephone, date_naissance, ville)
  values (new.id,
          coalesce(nullif(meta->>'prenom', ''), case when demo then 'Alex' else '' end),
          coalesce(nullif(meta->>'nom', ''), case when demo then 'Tremblay' else '' end),
          new.email, nullif(meta->>'telephone', ''), nullif(meta->>'date_naissance', '')::date,
          case when demo then 'Québec' else null end);

  insert into public.accounts(user_id, type, nom, numero) values (new.id, 'cheques', 'Compte chèques', public._numero_compte()) returning id into ch;
  insert into public.accounts(user_id, type, nom, numero, taux) values (new.id, 'epargne', 'Épargne Objectif', public._numero_compte(), 3.10) returning id into ep;
  insert into public.accounts(user_id, type, nom, numero, limite_credit, taux) values (new.id, 'credit', 'Visa Infinite Polari', public._numero_compte(), 5000, 20.99) returning id into cr;

  insert into public.cards(user_id, account_id, type, nom, last4, expiration)
  values (new.id, ch, 'debit', 'Carte de débit Polari', lpad((floor(random()*9000)+1000)::int::text,4,'0'), to_char(now() + interval '4 years', 'MM/YY')),
         (new.id, cr, 'credit', 'Visa Infinite Polari', lpad((floor(random()*9000)+1000)::int::text,4,'0'), to_char(now() + interval '4 years', 'MM/YY'));

  -- Historique d'ouverture (fonds fictifs)
  perform public._ecrire(ch,  2500.00, 'depot',   'Dépôts',      'Dépôt d''ouverture de compte', null, d - interval '45 days');
  perform public._ecrire(ep,  1500.00, 'depot',   'Dépôts',      'Dépôt d''ouverture de compte', null, d - interval '45 days');
  perform public._ecrire(ch,  1850.00, 'depot',   'Revenus',     'Paie — dépôt direct',          null, d - interval '42 days');
  perform public._ecrire(ch, -1150.00, 'facture', 'Logement',    'Loyer — Gestion Laurier',      null, d - interval '40 days');
  perform public._ecrire(ch,   -96.15, 'facture', 'Factures',    'Hydro-Québec',                 null, d - interval '38 days');
  perform public._ecrire(ch,   -84.32, 'achat',   'Épicerie',    'IGA Extra',                    null, d - interval '35 days');
  perform public._ecrire(cr,   -64.99, 'achat',   'Magasinage',  'Amazon.ca',                    null, d - interval '33 days');
  perform public._ecrire(ch,  -100.00, 'retrait', 'Retraits',    'Retrait au guichet',           null, d - interval '30 days');
  perform public._ecrire(ch,  1850.00, 'depot',   'Revenus',     'Paie — dépôt direct',          null, d - interval '28 days');
  perform public._ecrire(ch,   -85.00, 'facture', 'Factures',    'Vidéotron — Internet',         null, d - interval '26 days');
  perform public._ecrire(ch,   -61.47, 'achat',   'Épicerie',    'Metro Plus',                   null, d - interval '21 days');
  perform public._ecrire(cr,   -20.99, 'achat',   'Abonnements', 'Netflix',                      null, d - interval '20 days');
  perform public._ecrire(cr,   -48.60, 'achat',   'Restaurants', 'Chez Ashton',                  null, d - interval '18 days');
  perform public._ecrire(ch,  1850.00, 'depot',   'Revenus',     'Paie — dépôt direct',          null, d - interval '14 days');
  perform public._ecrire(ep,     3.81, 'interet', 'Intérêts',    'Intérêts créditeurs',          null, d - interval '11 days');
  perform public._ecrire(ch, -1150.00, 'facture', 'Logement',    'Loyer — Gestion Laurier',      null, d - interval '10 days');
  perform public._ecrire(cr,   -11.99, 'achat',   'Abonnements', 'Spotify',                      null, d - interval '9 days');
  perform public._ecrire(ch,   -96.00, 'achat',   'Transport',   'RTC — Laissez-passer',         null, d - interval '8 days');
  perform public._ecrire(cr,   -42.75, 'achat',   'Restaurants', 'Paillard',                     null, d - interval '6 days');
  perform public._ecrire(ch,   -72.10, 'achat',   'Épicerie',    'Super C',                      null, d - interval '5 days');
  perform public._ecrire(cr,   -55.30, 'achat',   'Transport',   'Ultramar — essence',           null, d - interval '4 days');
  perform public._ecrire(cr,   -38.20, 'achat',   'Restaurants', 'Café Krieghoff',               null, d - interval '3 days');
  perform public._ecrire(ch,   -23.45, 'achat',   'Santé',       'Pharmaprix',                   null, d - interval '2 days');

  -- Budgets mensuels de départ (modifiables)
  insert into public.budgets(user_id, categorie, limite) values
    (new.id, 'Épicerie', 450), (new.id, 'Restaurants', 150), (new.id, 'Transport', 200),
    (new.id, 'Abonnements', 50), (new.id, 'Magasinage', 200);

  -- Objectifs de départ (une partie de l'épargne existante est réservée)
  insert into public.goals(user_id, nom, icone, cible, montant, account_id) values (new.id, 'Fonds d''urgence', 'bouclier', 3000, 900, ep);
  insert into public.goals(user_id, nom, icone, cible, montant, account_id, echeance, auto_montant, auto_frequence, auto_source, prochaine)
    values (new.id, 'Voyage', 'avion', 2500, 350, ep, (current_date + interval '8 months')::date, 25, 'hebdo', ch, current_date + 7);

  -- Virements et demandes Interac déjà en attente pour ce courriel
  if new.email is not null then
    update public.interac_transfers set destinataire_id = new.id
     where lower(destinataire_courriel) = lower(new.email) and statut = 'en_attente' and destinataire_id is null;
    update public.interac_requests set destinataire_id = new.id
     where lower(destinataire_courriel) = lower(new.email) and statut = 'en_attente' and destinataire_id is null;
  end if;

  if demo then
    perform public._notifier(new.id, 'Bienvenue dans la démo Polari Banq',
      'Ce compte de démonstration est effacé après 24 heures. Tout est fonctionnel : virements, Interac, factures, budget, objectifs.', '/');
  else
    perform public._notifier(new.id, 'Bienvenue chez Polari Banq',
      'Vos comptes chèques, épargne et votre Visa Infinite sont prêts. Activez Face ID dans Sécurité.', '/securite');
  end if;
  return new;
end $$;

-- Lier les demandes Interac quand un courriel est confirmé ou changé
create or replace function public.sync_email() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set courriel = new.email, updated_at = now() where id = new.id;
  if new.email is not null then
    update public.interac_transfers set destinataire_id = new.id
     where lower(destinataire_courriel) = lower(new.email) and statut = 'en_attente' and destinataire_id is null;
    update public.interac_requests set destinataire_id = new.id
     where lower(destinataire_courriel) = lower(new.email) and statut = 'en_attente' and destinataire_id is null;
  end if;
  return new;
end $$;

-- Nettoyage des comptes démo (anonymes) après 24 h
create or replace function public.purger_demos() returns int
language plpgsql security definer set search_path = '' as $$
declare nb int;
begin
  delete from auth.users where is_anonymous and created_at < now() - interval '24 hours';
  get diagnostics nb = row_count;
  return nb;
end $$;

-- ---------- Espace employé (back-office) ----------
create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.staff where user_id = auth.uid());
$$;

create or replace function public._exiger_staff() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.staff where user_id = auth.uid()) then
    raise exception 'Accès réservé au personnel Polari';
  end if;
end $$;

create or replace function public._journal(p_client uuid, p_action text, p_details text)
returns void language sql security definer set search_path = '' as $$
  insert into public.admin_actions(staff_id, client_id, action, details) values (auth.uid(), p_client, p_action, p_details);
$$;

create or replace function public.admin_stats() returns json
language plpgsql stable security definer set search_path = '' as $$
declare r json;
begin
  perform public._exiger_staff();
  select json_build_object(
    'clients', (select count(*) from auth.users where not coalesce(is_anonymous, false)),
    'demos', (select count(*) from auth.users where coalesce(is_anonymous, false)),
    'nouveaux_7j', (select count(*) from auth.users where not coalesce(is_anonymous, false) and created_at >= now() - interval '7 days'),
    'depots', (select coalesce(sum(solde), 0) from public.accounts where type <> 'credit' and ouvert),
    'credit_du', (select coalesce(sum(-least(solde, 0)), 0) from public.accounts where type = 'credit'),
    'tx_jour', (select count(*) from public.transactions where created_at >= date_trunc('day', now())),
    'volume_jour', (select coalesce(sum(abs(montant)), 0) from public.transactions where created_at >= date_trunc('day', now())),
    'interac_attente', (select count(*) from public.interac_transfers where statut = 'en_attente'),
    'cheques_traitement', (select count(*) from public.cheque_deposits where statut = 'en_traitement'),
    'cartes_gelees', (select count(*) from public.cards where gelee)
  ) into r;
  return r;
end $$;

create or replace function public.admin_clients(p_q text default null)
returns table(id uuid, prenom text, nom text, courriel text, demo boolean, created_at timestamptz,
              nb_comptes int, avoir numeric, derniere_activite timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public._exiger_staff();
  return query
  select u.id, p.prenom, p.nom, coalesce(u.email, p.courriel)::text, coalesce(u.is_anonymous, false), u.created_at,
    (select count(*)::int from public.accounts a where a.user_id = u.id and a.ouvert),
    (select coalesce(sum(a.solde), 0) from public.accounts a where a.user_id = u.id and a.type <> 'credit'),
    (select max(t.created_at) from public.transactions t where t.user_id = u.id)
  from auth.users u join public.profiles p on p.id = u.id
  where p_q is null or p_q = '' or (p.prenom || ' ' || p.nom || ' ' || coalesce(u.email, '')) ilike '%' || p_q || '%'
  order by u.created_at desc
  limit 200;
end $$;

create or replace function public.admin_client(p_id uuid) returns json
language plpgsql stable security definer set search_path = '' as $$
declare r json;
begin
  perform public._exiger_staff();
  select json_build_object(
    'profil', (select row_to_json(x) from (select p.*, u.email, coalesce(u.is_anonymous, false) as demo, u.last_sign_in_at
                from public.profiles p join auth.users u on u.id = p.id where p.id = p_id) x),
    'comptes', (select coalesce(json_agg(a order by a.created_at), '[]') from public.accounts a where a.user_id = p_id),
    'cartes', (select coalesce(json_agg(json_build_object('id', c.id, 'nom', c.nom, 'type', c.type, 'last4', c.last4,
                 'expiration', c.expiration, 'gelee', c.gelee, 'statut', c.statut) order by c.created_at), '[]')
               from public.cards c where c.user_id = p_id),
    'transactions', (select coalesce(json_agg(t), '[]') from (select t.*, a.nom as compte from public.transactions t
                      join public.accounts a on a.id = t.account_id where t.user_id = p_id order by t.created_at desc limit 60) t),
    'cheques', (select coalesce(json_agg(c order by c.created_at desc), '[]') from public.cheque_deposits c where c.user_id = p_id),
    'journal', (select coalesce(json_agg(j), '[]') from (select j.action, j.details, j.created_at from public.admin_actions j
                 where j.client_id = p_id order by j.created_at desc limit 30) j)
  ) into r;
  if r->'profil' is null or json_typeof(r->'profil') = 'null' then raise exception 'Client introuvable'; end if;
  return r;
end $$;

create or replace function public.admin_geler_carte(p_card uuid, p_gel boolean, p_motif text default null)
returns json language plpgsql security definer set search_path = '' as $$
declare c public.cards;
begin
  perform public._exiger_staff();
  update public.cards set gelee = p_gel where id = p_card returning * into c;
  if not found then raise exception 'Carte introuvable'; end if;
  perform public._journal(c.user_id, case when p_gel then 'Carte gelée' else 'Carte dégelée' end,
    c.nom || ' •••• ' || c.last4 || coalesce(' — ' || nullif(trim(p_motif), ''), ''));
  perform public._notifier(c.user_id, case when p_gel then 'Carte gelée par Polari' else 'Carte réactivée' end,
    'Votre ' || c.nom || ' •••• ' || c.last4 || case when p_gel then ' a été gelée par notre équipe de sécurité. Contactez-nous au besoin.' else ' est de nouveau active.' end, '/cartes');
  return json_build_object('ok', true);
end $$;

create or replace function public.admin_rembourser(p_tx uuid, p_motif text)
returns json language plpgsql security definer set search_path = '' as $$
declare t public.transactions;
begin
  perform public._exiger_staff();
  if coalesce(length(trim(p_motif)), 0) < 3 then raise exception 'Indiquez le motif du remboursement'; end if;
  select * into t from public.transactions where id = p_tx for update;
  if not found then raise exception 'Transaction introuvable'; end if;
  if t.montant >= 0 then raise exception 'Seules les dépenses peuvent être remboursées'; end if;
  if t.statut = 'rembourse' then raise exception 'Transaction déjà remboursée'; end if;
  perform public._ecrire(t.account_id, -t.montant, 'remboursement', 'Remboursements', 'Remboursement — ' || t.description, trim(p_motif));
  update public.transactions set statut = 'rembourse' where id = t.id;
  perform public._journal(t.user_id, 'Remboursement', t.description || ' : ' || public._fmt(-t.montant) || ' — ' || trim(p_motif));
  perform public._notifier(t.user_id, 'Transaction remboursée', t.description || ' : ' || public._fmt(-t.montant) || ' a été remboursé à la suite de votre contestation.', '/comptes/' || t.account_id);
  return json_build_object('ok', true);
end $$;

create or replace function public.admin_rejeter_cheque(p_id uuid, p_motif text)
returns json language plpgsql security definer set search_path = '' as $$
declare c public.cheque_deposits;
begin
  perform public._exiger_staff();
  if coalesce(length(trim(p_motif)), 0) < 3 then raise exception 'Indiquez le motif du rejet'; end if;
  update public.cheque_deposits set statut = 'rejete', motif = trim(p_motif), traite_at = now()
   where id = p_id and statut = 'en_traitement' returning * into c;
  if not found then raise exception 'Chèque introuvable ou déjà traité'; end if;
  perform public._journal(c.user_id, 'Chèque rejeté', c.emetteur || ' no ' || c.numero || ' : ' || public._fmt(c.montant) || ' — ' || trim(p_motif));
  perform public._notifier(c.user_id, 'Dépôt de chèque refusé', public._fmt(c.montant) || ' (' || c.emetteur || ') : ' || trim(p_motif), '/depot');
  return json_build_object('ok', true);
end $$;

create or replace function public.admin_message(p_client uuid, p_titre text, p_message text)
returns json language plpgsql security definer set search_path = '' as $$
begin
  perform public._exiger_staff();
  if coalesce(length(trim(p_titre)), 0) < 3 or coalesce(length(trim(p_message)), 0) < 3 then raise exception 'Titre et message requis'; end if;
  perform public._notifier(p_client, trim(p_titre), trim(p_message), '/notifications');
  perform public._journal(p_client, 'Message envoyé', trim(p_titre));
  return json_build_object('ok', true);
end $$;

-- ---------- Droits d'exécution ----------
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.virement_interne(uuid, uuid, numeric, text) to authenticated;
grant execute on function public.envoyer_interac(uuid, text, text, numeric, text, text, text) to authenticated;
grant execute on function public.accepter_interac(uuid, uuid, text) to authenticated;
grant execute on function public.annuler_interac(uuid) to authenticated;
grant execute on function public.refuser_interac(uuid) to authenticated;
grant execute on function public.payer_facture(uuid, uuid, numeric, date, text) to authenticated;
grant execute on function public.annuler_paiement_programme(uuid) to authenticated;
grant execute on function public.remplacer_carte(uuid) to authenticated;
grant execute on function public.changer_nip(uuid, text) to authenticated;
grant execute on function public.ouvrir_compte(text, text, numeric, uuid) to authenticated;
grant execute on function public.mes_sessions() to authenticated;
grant execute on function public.marquer_tout_lu() to authenticated;
grant execute on function public.creer_objectif(text, text, numeric, uuid, date, numeric, text, uuid, numeric, uuid) to authenticated;
grant execute on function public.modifier_objectif(uuid, text, text, numeric, date, numeric, text, uuid) to authenticated;
grant execute on function public.contribuer_objectif(uuid, uuid, numeric) to authenticated;
grant execute on function public.retirer_objectif(uuid, uuid, numeric) to authenticated;
grant execute on function public.demander_argent(uuid, text, text, numeric, text) to authenticated;
grant execute on function public.payer_demande(uuid, uuid) to authenticated;
grant execute on function public.refuser_demande(uuid) to authenticated;
grant execute on function public.annuler_demande(uuid) to authenticated;
grant execute on function public.deposer_cheque(uuid, numeric, text, text) to authenticated;
grant execute on function public.liberer_cheques() to authenticated;
grant execute on function public.is_staff() to authenticated;
grant execute on function public.admin_stats() to authenticated;
grant execute on function public.admin_clients(text) to authenticated;
grant execute on function public.admin_client(uuid) to authenticated;
grant execute on function public.admin_geler_carte(uuid, boolean, text) to authenticated;
grant execute on function public.admin_rembourser(uuid, text) to authenticated;
grant execute on function public.admin_rejeter_cheque(uuid, text) to authenticated;
grant execute on function public.admin_message(uuid, text, text) to authenticated;

-- ---------- Tâches planifiées ----------
select cron.schedule('polari-objectifs-auto', '30 10 * * *', $$select public.executer_objectifs_auto()$$);
select cron.schedule('polari-cheques', '* * * * *', $$select public.liberer_cheques()$$);
select cron.schedule('polari-purge-demos', '17 * * * *', $$select public.purger_demos()$$);

-- ---------- Rattrapage pour les clients existants ----------
insert into public.budgets(user_id, categorie, limite)
select u.id, b.cat, b.lim from auth.users u
cross join (values ('Épicerie', 450), ('Restaurants', 150), ('Transport', 200), ('Abonnements', 50), ('Magasinage', 200)) b(cat, lim)
where exists (select 1 from public.profiles p where p.id = u.id)
on conflict (user_id, categorie) do nothing;

insert into public.goals(user_id, nom, icone, cible, montant, account_id)
select a.user_id, 'Fonds d''urgence', 'bouclier', 3000, 0, a.id
from public.accounts a
where a.type = 'epargne' and a.ouvert
  and a.created_at = (select min(created_at) from public.accounts x where x.user_id = a.user_id and x.type = 'epargne')
  and not exists (select 1 from public.goals g where g.user_id = a.user_id);
