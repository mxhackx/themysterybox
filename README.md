# La box du lundi

Un chef cuisine un seul plat par semaine, au contenu secret. On commande et on paie en ligne, la box
arrive chaude le jour de la livraison. Par défaut : commandes jusqu'au lundi 12h30, livraison le soir
de 18h à 20h à Cotonou, 150 box à 5 000 F CFA.

## Démarrer

Node 24 (voir `.nvmrc`) et Postgres 16.

```bash
nvm use
npm ci
cp .env.example .env.local   # puis renseigner DATABASE_URL
npm run db:migrate           # à relancer après chaque changement du schéma
npm run db:seed              # semaine de démonstration et plats passés fictifs
npm run db:demo              # seulement les trois plats passés fictifs, avec leurs photos
npm run dev
```

| Commande | Rôle |
|---|---|
| `npm run lint` | Analyse du code |
| `npm run typecheck` | Vérification des types |
| `npm test` | Tests. Ceux de la base demandent `TEST_DATABASE_URL`, une base **jetable** (elle est vidée) |
| `npm run build` | Build de production |

La CI (`.github/workflows/`) lance lint, types, tests, build et audit des dépendances.

## Variables d'environnement

Le détail est dans `.env.example`.

| Variable | Sans elle |
|---|---|
| `DATABASE_URL` | Pas de commande, accueil sans semaine |
| `PAYMENT_PROVIDER`, `FEEXPAY_*` | Commandes fermées |
| `EMAIL_PROVIDER`, `RESEND_API_KEY`, `EMAIL_FROM` | Ni code de connexion ni reçu |
| `ADMIN_EMAILS` | Personne n'entre dans `/equipe` |
| `LLM_PROVIDER`, `GROQ_API_KEY` | Pas d'indices générés, ni de recherche d'allergènes, ni de chat |
| `NEXT_PUBLIC_SITE_URL` | Adresse Vercel utilisée pour le SEO |

## Le parcours client

- Accueil : le chef, l'indice 1, le compte à rebours, le prix, et les plats déjà servis, un à la fois
  (photo, nom et indice 1, une fois la livraison terminée).
- Commande en deux étapes : allergies, nombre de box et horaire, puis informations et paiement.
- 1 à 5 box par commande (`box.maxPerOrder`) : même créneau, même adresse, un seul code livreur.
- Une box payée n'est pas remboursée ; c'est écrit avant le bouton de paiement.
- Indice 2 : dès le paiement. Indice 3 : 30 minutes avant le créneau du client. Le client connecté les voit
  sur l'accueil et dans « Mon compte ».
- Après paiement : un reçu (`/recu/…`) et une facture imprimable (`/facture/…`), liés depuis le ticket,
  « Mon compte », l'e-mail et l'espace équipe. Qui a le lien a le document. La facture n'est **pas** une
  facture normalisée (MECeF) ; les mentions du vendeur sont dans `box.seller`.
- Dans « Mon compte », chaque box montre la photo et le nom du plat après la livraison ; avant, un « ? ».
- Le client ne voit jamais le plat, sa description ni ses ingrédients, seulement les indices et les
  allergènes.

## Espace équipe (`/equipe`)

Accès réservé aux e-mails de `ADMIN_EMAILS`, avec un code à usage unique ; session de 12 heures,
distincte des comptes clients. Retirer un e-mail de la liste ferme l'accès aussitôt.

- **Commandes** : suivi en pipeline, « À préparer », « Prête », « En route », « Livrée ». Filtre par
  créneau. La livraison ne se valide qu'avec le code du client.
- **La semaine** : jour de livraison, heures, fermeture des réservations, plat, description,
  ingrédients, indices, allergènes, prix, stock, places par créneau et photo du plat (réservée à
  l'équipe jusqu'à la fin de la livraison). Une nouvelle semaine reprend le
  jour, les heures, la fermeture, le prix et le stock de la précédente.
- **Paiements sans box** : argent arrivé après la libération de la place. Le client n'a pas de box :
  à lui rendre depuis FeexPay.
- **Clients** : tous ceux qui ont payé, avec commandes, total dépensé et contacts ; recherche et tri.
- **Commandes** en colonnes ou en tableau, avec recherche par nom, numéro ou quartier.
- **Le chef** : nom, présentation et photo affichés sur l'accueil.

Garde-fous :

- Dès qu'une box est réservée, le jour et les heures de livraison ne changent plus.
- Le stock ne descend pas sous les box réservées, un créneau non plus.
- Si les allergènes changent après une commande, celle-ci est signalée.

## Allergies

- Le client coche parmi cinq allergènes ou en écrit un autre. La commande est bloquée si la box en
  contient ; en cas de doute, on bloque (« crevettes » face à « Crustacés »).
- L'équipe coche les cinq courants et ajoute les autres, séparés par des virgules.
- Option « Chercher les allergènes avec l'IA » : à l'enregistrement, ceux trouvés dans la description
  et les ingrédients sont ajoutés. L'IA n'en retire jamais, et peut en oublier : **l'équipe vérifie**.

## IA (Groq)

- Un bouton « Générer » par indice. La proposition se relit avant d'enregistrer ; un indice qui reprend
  un mot du nom du plat ou d'un ingrédient est écarté.
- Un chat sur l'accueil : la box, la cuisine, le chef, et un peu de conversation. Il ne reçoit que des informations publiques.
  Limites : 40 questions par heure et par visiteur, 600 par jour au total.

Le plat, sa description, ses ingrédients et les questions des visiteurs partent chez Groq.

## Commandes et paiement

- Une réservation verrouille la semaine le temps de compter les box : pas de survente.
- La place est gardée 10 minutes. Elle est libérée en cas de refus ou à l'expiration.
- Seul `recordPaymentResult` confirme une commande. Un webhook reçu deux fois ne change rien.
- Une seule commande en attente par numéro de contact, dix par adresse IP.
- La clôture et la publication des indices sont calculées à chaque visite : pas de tâche planifiée.

### FeexPay

- `PAYMENT_PROVIDER=feexpay` avec les variables `FEEXPAY_*`. Réseaux : MTN, Moov, Celtiis.
- Bac à sable : seuls les numéros de test passent (fin `00` accepté, `01` refusé, `05` accepté après
  20 s). Le bac à sable et `PAYMENT_PROVIDER=simulation` sont refusés en production sur Vercel.
- Le statut est toujours relu chez FeexPay : pendant que le client attend, et à la réception du
  webhook `/api/feexpay/webhook` (à déclarer dans leur tableau de bord).

## Comptes

- Créé à la première commande, sans mot de passe.
- Saisir l'e-mail d'un autre n'ouvre pas son compte : la session automatique ne vaut que pour un
  e-mail nouveau. Sinon il faut le code à 6 chiffres envoyé par e-mail (10 minutes, 5 essais, 5 envois
  par heure).
- La photo est réduite dans le navigateur et rangée en base.

## Technique

- Next.js (App Router), React, TypeScript, Tailwind CSS, Postgres.
- CSP stricte avec un nonce par requête (`src/proxy.ts`) et en-têtes de sécurité
  (`next.config.ts`). Les pages sont donc rendues à chaque requête.
- Les images utilisent `<img>` et non `next/image`, qui pose un attribut `style` refusé par la CSP.
- Heures du Bénin (UTC+1), calculées côté serveur (`src/lib/schedule.ts`).

## Design

- Fond blanc, texte noir, accents rouge, rose, violet et bleu. Titres en Great Vibes (manuscrite), texte
  en Manrope, tutoiement. Le formulaire de commande n'utilise que Manrope et Gasoek One.
- La marmite et la box sont des rendus 3D : `blender -b -P scripts/render-3d.py -- <dossier>`, puis
  conversion en WebP dans `public/3d/`. La vapeur vient de
  `python3 scripts/steam.py public/3d/steam.webp`.
- Photo du chef provisoire : [Timothy Barlin sur Unsplash](https://unsplash.com/photos/Iz22pp05S4w)
  (licence Unsplash). La personne n'est pas le chef : la remplacer dans « Le chef » avant la mise en
  ligne.
- Les logos des opérateurs restent la propriété de leurs marques.

## Avant la mise en ligne

Au déploiement en production, Vercel lance `vercel-build` : schéma mis à jour, puis données de
démonstration qui manquent (semaine à venir si la base est vide, trois derniers lundis servis s'il n'y a
aucun plat passé). La semaine à venir ainsi créée est fictive (plat, indices, allergènes) : la corriger
dans `/equipe` avant d'ouvrir le paiement réel.

Pied de page (contact, `/mentions-legales`, `/confidentialite`) : le numéro est `box.contact`.

Scores Lighthouse, contrôles de sécurité, SEO et risques connus : [docs/qualite.md](docs/qualite.md).

- Variables de production, `npm run db:migrate`, domaine vérifié chez Resend, boutique FeexPay et
  webhook.
- Mentions légales et confidentialité à faire relire par le client ; compléter `box.seller`.
- Suppression de compte et purge des données personnelles.
- Refaire les mesures de [docs/qualite.md](docs/qualite.md) sur l'adresse en ligne.

## À confirmer avec le client

| Sujet | Valeur actuelle |
|---|---|
| Lieu | Cotonou |
| Prix | 5 000 F CFA, livraison comprise |
| Stock | 150 box |
| Maximum par commande | 5 box |
| Nom du chef | Koffi Adjovi (fictif) |
| Coût de revient visé | Inconnu |
| Contact | +22959831293 (à vérifier : les numéros béninois ont dix chiffres, commençant par 01) |
