-- =========================================================
-- Polari Banq — logique bancaire (fonctions sécurisées)
-- =========================================================

-- ---------- Helpers internes ----------
create or replace function public._numero_compte() returns text
language plpgsql security definer set search_path = '' as $$
declare n text;
begin
  loop
    n := lpad((floor(random() * 9000000) + 1000000)::int::text, 7, '0');
    exit when not exists (select 1 from public.accounts where numero = n);
  end loop;
  return n;
end $$;

create or replace function public._notifier(p_user uuid, p_titre text, p_message text, p_lien text default null)
returns void language sql security definer set search_path = '' as $$
  insert into public.notifications(user_id, titre, message, lien) values (p_user, p_titre, p_message, p_lien);
$$;

create or replace function public._fmt(p numeric) returns text
language sql immutable set search_path = '' as $$
  select replace(replace(to_char(p, 'FM999G999G990D00'), ',', ' '), '.', ',') || ' $';
$$;

-- Écriture comptable atomique : verrouille le compte, contrôle les fonds, inscrit l'opération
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
  end if;
  return nouveau;
end $$;

create or replace function public._mon_compte(p_account uuid) returns public.accounts
language plpgsql security definer set search_path = '' as $$
declare a public.accounts;
begin
  select * into a from public.accounts where id = p_account and user_id = auth.uid();
  if not found then raise exception 'Compte introuvable'; end if;
  return a;
end $$;

-- ---------- Création du client ----------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  ch uuid; ep uuid; cr uuid;
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  d timestamptz := now();
begin
  insert into public.profiles(id, prenom, nom, courriel, telephone, date_naissance)
  values (new.id, coalesce(meta->>'prenom', ''), coalesce(meta->>'nom', ''), new.email,
          nullif(meta->>'telephone', ''), nullif(meta->>'date_naissance', '')::date);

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
  perform public._ecrire(ch,   -72.10, 'achat',   'Épicerie',    'Super C',                      null, d - interval '5 days');
  perform public._ecrire(cr,   -55.30, 'achat',   'Transport',   'Ultramar — essence',           null, d - interval '4 days');
  perform public._ecrire(ch,   -23.45, 'achat',   'Santé',       'Pharmaprix',                   null, d - interval '2 days');

  -- Virements Interac déjà en attente pour ce courriel
  update public.interac_transfers set destinataire_id = new.id
  where lower(destinataire_courriel) = lower(new.email) and statut = 'en_attente' and destinataire_id is null;

  perform public._notifier(new.id, 'Bienvenue chez Polari Banq',
    'Vos comptes chèques, épargne et votre Visa Infinite sont prêts. Activez Face ID dans Sécurité.', '/securite');
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.sync_email() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set courriel = new.email, updated_at = now() where id = new.id;
  return new;
end $$;
drop trigger if exists on_auth_user_email on auth.users;
create trigger on_auth_user_email after update of email on auth.users
  for each row execute function public.sync_email();

-- ---------- Virement entre comptes ----------
create or replace function public.virement_interne(p_de uuid, p_vers uuid, p_montant numeric, p_note text default null)
returns json language plpgsql security definer set search_path = '' as $$
declare a public.accounts; b public.accounts; m numeric := round(p_montant, 2);
begin
  if m is null or m <= 0 then raise exception 'Montant invalide'; end if;
  if m > 100000 then raise exception 'Montant maximal : 100 000 $'; end if;
  if p_de = p_vers then raise exception 'Choisissez deux comptes différents'; end if;
  a := public._mon_compte(p_de); b := public._mon_compte(p_vers);
  if b.type = 'credit' then
    perform public._ecrire(a.id, -m, 'virement', 'Virements', 'Paiement ' || b.nom, b.nom);
    perform public._ecrire(b.id,  m, 'paiement', 'Paiements', 'Paiement reçu — merci', a.nom);
  else
    perform public._ecrire(a.id, -m, 'virement', 'Virements', coalesce(nullif(p_note,''), 'Virement vers ' || b.nom), b.nom);
    perform public._ecrire(b.id,  m, 'virement', 'Virements', coalesce(nullif(p_note,''), 'Virement de ' || a.nom), a.nom);
  end if;
  return json_build_object('ok', true, 'montant', m);
end $$;

-- ---------- Virements Interac ----------
create or replace function public.envoyer_interac(
  p_de uuid, p_courriel text, p_nom text, p_montant numeric, p_message text default null,
  p_question text default null, p_reponse text default null
) returns json language plpgsql security definer set search_path = '' as $$
declare
  a public.accounts; m numeric := round(p_montant, 2); v_email text := lower(trim(p_courriel));
  dest uuid; dest_prof public.profiles; dest_ch uuid; moi public.profiles; total_jour numeric; tid uuid;
  nom_exp text;
begin
  a := public._mon_compte(p_de);
  if a.type = 'credit' then raise exception 'Les virements Interac se font depuis un compte bancaire'; end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Adresse courriel invalide'; end if;
  if coalesce(trim(p_nom), '') = '' then raise exception 'Indiquez le nom du destinataire'; end if;
  if m is null or m < 0.01 then raise exception 'Montant invalide'; end if;
  if m > 3000 then raise exception 'Maximum 3 000 $ par virement Interac'; end if;
  select coalesce(sum(montant), 0) into total_jour from public.interac_transfers
    where expediteur_id = auth.uid() and statut <> 'annule' and created_at >= date_trunc('day', now());
  if total_jour + m > 3000 then raise exception 'Limite quotidienne Interac de 3 000 $ atteinte (déjà % aujourd''hui)', public._fmt(total_jour); end if;

  select u.id into dest from auth.users u where lower(u.email) = v_email limit 1;
  if dest = auth.uid() then raise exception 'Vous ne pouvez pas vous envoyer un virement Interac'; end if;
  select * into moi from public.profiles where id = auth.uid();
  nom_exp := trim(coalesce(moi.prenom,'') || ' ' || coalesce(moi.nom,''));
  if nom_exp = '' then nom_exp := 'Un client Polari'; end if;

  if dest is not null then select * into dest_prof from public.profiles where id = dest; end if;

  if dest is null or not dest_prof.interac_depot_auto then
    if coalesce(length(trim(p_question)), 0) < 5 or coalesce(length(trim(p_reponse)), 0) < 3 then
      raise exception 'Ce destinataire n''a pas le dépôt automatique : ajoutez une question et une réponse de sécurité';
    end if;
  end if;

  perform public._ecrire(a.id, -m, 'interac_envoye', 'Virements', 'Virement Interac à ' || trim(p_nom), v_email);

  insert into public.contacts(user_id, nom, courriel) values (auth.uid(), trim(p_nom), v_email)
    on conflict (user_id, courriel) do update set nom = excluded.nom;

  if dest is not null and dest_prof.interac_depot_auto then
    select id into dest_ch from public.accounts where user_id = dest and type = 'cheques' and ouvert order by created_at limit 1;
    perform public._ecrire(dest_ch, m, 'interac_recu', 'Virements', 'Virement Interac de ' || nom_exp, nom_exp);
    insert into public.interac_transfers(expediteur_id, expediteur_nom, compte_source, destinataire_courriel, destinataire_nom, destinataire_id, montant, message, statut, traite_at)
      values (auth.uid(), nom_exp, a.id, v_email, trim(p_nom), dest, m, nullif(trim(p_message),''), 'depose', now()) returning id into tid;
    perform public._notifier(dest, 'Virement Interac reçu', nom_exp || ' vous a envoyé ' || public._fmt(m) || ' (déposé automatiquement).', '/interac');
    return json_build_object('statut', 'depose', 'id', tid);
  else
    insert into public.interac_transfers(expediteur_id, expediteur_nom, compte_source, destinataire_courriel, destinataire_nom, destinataire_id, montant, message, question, reponse_hash)
      values (auth.uid(), nom_exp, a.id, v_email, trim(p_nom), dest, m, nullif(trim(p_message),''), trim(p_question),
              extensions.crypt(lower(trim(p_reponse)), extensions.gen_salt('bf'))) returning id into tid;
    if dest is not null then
      perform public._notifier(dest, 'Virement Interac en attente', nom_exp || ' vous a envoyé ' || public._fmt(m) || '. Répondez à la question de sécurité pour le déposer.', '/interac');
    end if;
    return json_build_object('statut', 'en_attente', 'id', tid);
  end if;
end $$;

create or replace function public.accepter_interac(p_id uuid, p_vers uuid, p_reponse text)
returns json language plpgsql security definer set search_path = '' as $$
declare t public.interac_transfers; b public.accounts;
begin
  select * into t from public.interac_transfers where id = p_id for update;
  if not found or t.destinataire_id is distinct from auth.uid() then raise exception 'Virement introuvable'; end if;
  if t.statut <> 'en_attente' then raise exception 'Ce virement a déjà été traité'; end if;
  if t.reponse_hash is not null and extensions.crypt(lower(trim(coalesce(p_reponse,''))), t.reponse_hash) <> t.reponse_hash then
    raise exception 'Réponse de sécurité incorrecte';
  end if;
  b := public._mon_compte(p_vers);
  if b.type = 'credit' then raise exception 'Choisissez un compte bancaire'; end if;
  perform public._ecrire(b.id, t.montant, 'interac_recu', 'Virements', 'Virement Interac de ' || t.expediteur_nom, t.expediteur_nom);
  update public.interac_transfers set statut = 'depose', traite_at = now() where id = p_id;
  perform public._notifier(t.expediteur_id, 'Virement Interac déposé', t.destinataire_nom || ' a accepté votre virement de ' || public._fmt(t.montant) || '.', '/interac');
  return json_build_object('ok', true);
end $$;

create or replace function public._rembourser_interac(t public.interac_transfers, p_statut text)
returns void language plpgsql security definer set search_path = '' as $$
declare src uuid;
begin
  src := t.compte_source;
  if src is null or not exists (select 1 from public.accounts where id = src and ouvert) then
    select id into src from public.accounts where user_id = t.expediteur_id and type = 'cheques' and ouvert order by created_at limit 1;
  end if;
  perform public._ecrire(src, t.montant, 'interac_annule', 'Virements',
    case when p_statut = 'annule' then 'Annulation — virement Interac à ' else 'Refusé — virement Interac à ' end || t.destinataire_nom, t.destinataire_courriel);
  update public.interac_transfers set statut = p_statut, traite_at = now() where id = t.id;
end $$;

create or replace function public.annuler_interac(p_id uuid) returns json
language plpgsql security definer set search_path = '' as $$
declare t public.interac_transfers;
begin
  select * into t from public.interac_transfers where id = p_id and expediteur_id = auth.uid() for update;
  if not found then raise exception 'Virement introuvable'; end if;
  if t.statut <> 'en_attente' then raise exception 'Seuls les virements en attente peuvent être annulés'; end if;
  perform public._rembourser_interac(t, 'annule');
  if t.destinataire_id is not null then
    perform public._notifier(t.destinataire_id, 'Virement Interac annulé', t.expediteur_nom || ' a annulé son virement de ' || public._fmt(t.montant) || '.', '/interac');
  end if;
  return json_build_object('ok', true);
end $$;

create or replace function public.refuser_interac(p_id uuid) returns json
language plpgsql security definer set search_path = '' as $$
declare t public.interac_transfers;
begin
  select * into t from public.interac_transfers where id = p_id and destinataire_id = auth.uid() for update;
  if not found then raise exception 'Virement introuvable'; end if;
  if t.statut <> 'en_attente' then raise exception 'Ce virement a déjà été traité'; end if;
  perform public._rembourser_interac(t, 'refuse');
  perform public._notifier(t.expediteur_id, 'Virement Interac refusé', t.destinataire_nom || ' a refusé votre virement. ' || public._fmt(t.montant) || ' vous ont été remboursés.', '/interac');
  return json_build_object('ok', true);
end $$;

-- ---------- Paiement de factures ----------
create or replace function public.payer_facture(p_de uuid, p_payee uuid, p_montant numeric,
  p_date date default current_date, p_frequence text default 'unique')
returns json language plpgsql security definer set search_path = '' as $$
declare a public.accounts; p public.payees; m numeric := round(p_montant, 2); sid uuid;
begin
  a := public._mon_compte(p_de);
  select * into p from public.payees where id = p_payee and user_id = auth.uid();
  if not found then raise exception 'Fournisseur introuvable'; end if;
  if m is null or m <= 0 then raise exception 'Montant invalide'; end if;
  if m > 25000 then raise exception 'Montant maximal : 25 000 $'; end if;
  if p_date < current_date then raise exception 'La date ne peut pas être dans le passé'; end if;
  if p_date > current_date + 365 then raise exception 'Date trop éloignée (max. 1 an)'; end if;
  if p_frequence not in ('unique','mensuelle') then raise exception 'Fréquence invalide'; end if;

  if p_date > current_date or p_frequence = 'mensuelle' then
    insert into public.scheduled_payments(user_id, account_id, payee_id, montant, date_paiement, frequence)
      values (auth.uid(), a.id, p.id, m, p_date, p_frequence) returning id into sid;
    if p_date = current_date then perform public.executer_paiements_programmes(sid); end if;
    return json_build_object('statut', 'programme', 'id', sid);
  end if;

  perform public._ecrire(a.id, -m, 'facture', p.categorie, p.nom, 'No client ' || p.numero_client);
  perform public._notifier(auth.uid(), 'Facture payée', p.nom || ' : ' || public._fmt(m) || ' depuis ' || a.nom || '.', '/factures');
  return json_build_object('statut', 'paye');
end $$;

create or replace function public.annuler_paiement_programme(p_id uuid) returns json
language plpgsql security definer set search_path = '' as $$
begin
  update public.scheduled_payments set statut = 'annule'
   where id = p_id and user_id = auth.uid() and statut = 'programme';
  if not found then raise exception 'Paiement introuvable ou déjà traité'; end if;
  return json_build_object('ok', true);
end $$;

-- Exécutée chaque matin par pg_cron (et immédiatement pour un paiement daté d'aujourd'hui)
create or replace function public.executer_paiements_programmes(p_seul uuid default null) returns int
language plpgsql security definer set search_path = '' as $$
declare s record; nb int := 0;
begin
  for s in
    select sp.*, py.nom as payee_nom, py.categorie, py.numero_client
    from public.scheduled_payments sp join public.payees py on py.id = sp.payee_id
    where sp.statut = 'programme' and sp.date_paiement <= current_date and (p_seul is null or sp.id = p_seul)
    for update of sp skip locked
  loop
    begin
      perform public._ecrire(s.account_id, -s.montant, 'facture', s.categorie, s.payee_nom, 'No client ' || s.numero_client);
      update public.scheduled_payments set statut = 'execute' where id = s.id;
      perform public._notifier(s.user_id, 'Paiement programmé effectué', s.payee_nom || ' : ' || public._fmt(s.montant) || '.', '/factures');
      if s.frequence = 'mensuelle' then
        insert into public.scheduled_payments(user_id, account_id, payee_id, montant, date_paiement, frequence)
        values (s.user_id, s.account_id, s.payee_id, s.montant, (s.date_paiement + interval '1 month')::date, 'mensuelle');
      end if;
      nb := nb + 1;
    exception when others then
      update public.scheduled_payments set statut = 'echoue' where id = s.id;
      perform public._notifier(s.user_id, 'Paiement programmé refusé', s.payee_nom || ' : ' || sqlerrm, '/factures');
    end;
  end loop;
  return nb;
end $$;

-- ---------- Cartes ----------
create or replace function public.remplacer_carte(p_card uuid) returns json
language plpgsql security definer set search_path = '' as $$
declare c public.cards; nouveau text := lpad((floor(random()*9000)+1000)::int::text,4,'0');
begin
  select * into c from public.cards where id = p_card and user_id = auth.uid() for update;
  if not found then raise exception 'Carte introuvable'; end if;
  update public.cards set last4 = nouveau, expiration = to_char(now() + interval '4 years', 'MM/YY'),
    gelee = false, statut = 'active', nip_hash = null where id = p_card;
  perform public._notifier(auth.uid(), 'Carte remplacée',
    'Votre ' || c.nom || ' se terminant par ' || c.last4 || ' est désactivée. Nouvelle carte : •••• ' || nouveau || '. Choisissez un nouveau NIP.', '/cartes');
  return json_build_object('last4', nouveau);
end $$;

create or replace function public.changer_nip(p_card uuid, p_nip text) returns json
language plpgsql security definer set search_path = '' as $$
begin
  if p_nip !~ '^\d{4}$' then raise exception 'Le NIP doit contenir 4 chiffres'; end if;
  if p_nip in ('0000','1111','1234','4321','9999') then raise exception 'NIP trop simple, choisissez-en un autre'; end if;
  update public.cards set nip_hash = extensions.crypt(p_nip, extensions.gen_salt('bf'))
   where id = p_card and user_id = auth.uid();
  if not found then raise exception 'Carte introuvable'; end if;
  perform public._notifier(auth.uid(), 'NIP modifié', 'Le NIP de votre carte a été changé.', '/cartes');
  return json_build_object('ok', true);
end $$;

-- ---------- Ouverture de compte ----------
create or replace function public.ouvrir_compte(p_type text, p_nom text, p_depot numeric default 0, p_de uuid default null)
returns json language plpgsql security definer set search_path = '' as $$
declare nid uuid; nb int;
begin
  if p_type not in ('cheques','epargne','celi') then raise exception 'Type de compte invalide'; end if;
  select count(*) into nb from public.accounts where user_id = auth.uid() and ouvert;
  if nb >= 8 then raise exception 'Nombre maximal de comptes atteint'; end if;
  insert into public.accounts(user_id, type, nom, numero, taux)
  values (auth.uid(), p_type, coalesce(nullif(trim(p_nom), ''),
    case p_type when 'cheques' then 'Compte chèques' when 'epargne' then 'Épargne' else 'CELI' end),
    public._numero_compte(), case p_type when 'cheques' then 0 when 'epargne' then 3.10 else 3.40 end)
  returning id into nid;
  if coalesce(p_depot, 0) > 0 then
    if p_de is null then raise exception 'Choisissez le compte de provenance du dépôt'; end if;
    perform public.virement_interne(p_de, nid, p_depot, 'Dépôt initial');
  end if;
  perform public._notifier(auth.uid(), 'Nouveau compte ouvert', 'Votre compte est prêt à être utilisé.', '/comptes/' || nid);
  return json_build_object('id', nid);
end $$;

-- ---------- Intérêts mensuels (pg_cron) ----------
create or replace function public.verser_interets() returns int
language plpgsql security definer set search_path = '' as $$
declare a record; i numeric; nb int := 0;
begin
  for a in select * from public.accounts where type in ('epargne','celi') and ouvert and solde > 0 and taux > 0 loop
    i := round(a.solde * a.taux / 100 / 12, 2);
    if i > 0 then
      perform public._ecrire(a.id, i, 'interet', 'Intérêts', 'Intérêts créditeurs');
      nb := nb + 1;
    end if;
  end loop;
  return nb;
end $$;

-- ---------- Sécurité : sessions ----------
create or replace function public.mes_sessions()
returns table(id uuid, created_at timestamptz, updated_at timestamptz, user_agent text, ip text)
language sql security definer set search_path = '' as $$
  select s.id, s.created_at, s.updated_at, s.user_agent, host(s.ip)
  from auth.sessions s where s.user_id = auth.uid() order by coalesce(s.updated_at, s.created_at) desc;
$$;

create or replace function public.marquer_tout_lu() returns void
language sql security definer set search_path = '' as $$
  update public.notifications set lu = true where user_id = auth.uid() and not lu;
$$;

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

-- ---------- Tâches planifiées ----------
create extension if not exists pg_cron;
select cron.schedule('polari-paiements-programmes', '15 10 * * *', $$select public.executer_paiements_programmes()$$);
select cron.schedule('polari-interets-mensuels', '0 11 1 * *', $$select public.verser_interets()$$);
