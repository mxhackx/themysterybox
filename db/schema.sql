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
