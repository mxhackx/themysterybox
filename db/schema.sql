create table if not exists weeks (
  id serial primary key,
  date_livraison date not null unique,
  plat_secret text not null,
  cloture_a timestamptz not null,
  capacite_totale integer not null check (capacite_totale > 0),
  prix integer not null check (prix > 0),
  allergenes text[] not null default '{}',
  indice_1 text not null default '',
  indice_2 text not null default '',
  indice_3 text not null default ''
);

create table if not exists slots (
  id serial primary key,
  week_id integer not null references weeks (id) on delete cascade,
  heure time not null,
  capacite integer not null check (capacite >= 0),
  unique (week_id, heure)
);

-- Une fiche par commande : sans code de vérification, on ne fusionne pas par téléphone
-- (n'importe qui pourrait réécrire la fiche d'un autre).
create table if not exists customers (
  id serial primary key,
  prenom text not null,
  nom text not null,
  email text not null,
  telephone text not null
);

create table if not exists orders (
  id uuid primary key default gen_random_uuid(),
  week_id integer not null references weeks (id),
  slot_id integer not null references slots (id),
  customer_id integer not null references customers (id),
  statut text not null default 'en_attente'
    check (statut in ('en_attente', 'paye', 'echoue', 'annule', 'livre')),
  allergies text[] not null,
  allergie_autre text not null default '',
  adresse text not null,
  latitude double precision,
  longitude double precision,
  numero_paiement text not null,
  operateur text not null,
  montant integer not null,
  code_livraison text,
  ip_hash text not null,
  expire_a timestamptz not null,
  cree_le timestamptz not null default now(),
  paye_le timestamptz
);

create index if not exists orders_week_idx on orders (week_id, statut);

-- statut « reussi » sur une commande « annule » : paiement à rembourser.
create table if not exists payments (
  id serial primary key,
  order_id uuid not null references orders (id),
  prestataire text not null,
  reference text not null,
  statut text not null default 'en_attente'
    check (statut in ('en_attente', 'reussi', 'echoue')),
  payload_webhook jsonb,
  unique (prestataire, reference)
);

-- Compte sans mot de passe. `verifie_le` : le titulaire a prouvé qu'il lit cet e-mail.
create table if not exists accounts (
  id serial primary key,
  email text not null unique,
  prenom text not null,
  nom text not null,
  telephone text not null,
  photo bytea,
  verifie_le timestamptz,
  cree_le timestamptz not null default now()
);

-- Livraison et paiement repris à la commande suivante. Seul le titulaire connecté les écrit.
alter table accounts add column if not exists adresse text not null default '';
alter table accounts add column if not exists latitude double precision;
alter table accounts add column if not exists longitude double precision;
alter table accounts add column if not exists operateur text not null default 'MTN';
alter table accounts add column if not exists numero_paiement text;

alter table orders add column if not exists account_id integer references accounts (id);
create index if not exists orders_account_idx on orders (account_id);

-- Seule l'empreinte du jeton est gardée.
create table if not exists sessions (
  jeton_hash text primary key,
  account_id integer not null references accounts (id) on delete cascade,
  expire_a timestamptz not null
);

create table if not exists login_codes (
  email text primary key,
  code_hash text not null,
  expire_a timestamptz not null,
  essais integer not null default 0,
  envois integer not null default 1,
  fenetre_debut timestamptz not null,
  envoye_le timestamptz not null,
  ip_hash text not null
);

-- Accès équipe : séparé des comptes clients, ouvert uniquement par un code e-mail.
create table if not exists team_sessions (
  jeton_hash text primary key,
  email text not null,
  expire_a timestamptz not null
);

-- Chef présenté sur l'accueil : une seule ligne.
create table if not exists chef (
  id boolean primary key default true check (id),
  nom text not null,
  photo bytea,
  version integer not null default 1
);

-- Description du plat, pour l'équipe : secrète comme son nom.
alter table weeks add column if not exists description text not null default '';
alter table weeks add column if not exists ingredients text not null default '';

-- Nombre de questions posées au chat, par visiteur et par heure, et au total par jour.
create table if not exists chat_quota (
  cle text not null,
  fenetre timestamptz not null,
  total integer not null default 1,
  primary key (cle, fenetre)
);

-- Heures de livraison modifiables : un créneau abandonné est fermé, car d'anciennes commandes le citent.
alter table slots add column if not exists ouvert boolean not null default true;

-- Plusieurs box par commande : même créneau, même adresse, un seul code.
alter table orders add column if not exists quantite integer not null default 1 check (quantite > 0);

-- L'équipe laisse (ou non) l'IA chercher les allergènes à l'enregistrement.
alter table weeks add column if not exists allergenes_ia boolean not null default false;

-- Suivi par l'équipe d'une commande payée : 0 à préparer, 1 prête, 2 en route. « livre » reste un statut.
alter table orders add column if not exists etape smallint not null default 0 check (etape between 0 and 2);

-- Photo du plat, montrée au public après la livraison.
alter table weeks add column if not exists photo bytea;
alter table weeks add column if not exists photo_version integer not null default 0;

-- Présentation du chef ; vide, l'accueil affiche le texte par défaut.
alter table chef add column if not exists presentation text not null default '';

-- Numéro de facture, donné au paiement, dans l'ordre.
create sequence if not exists factures;
alter table orders add column if not exists facture integer unique;
update orders set facture = nextval('factures') where facture is null and statut in ('paye', 'livre');
