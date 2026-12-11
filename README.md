# La box du lundi

Un plat secret par semaine, commandé en ligne avant le lundi 12h30 et livré chaud le soir.

## Démarrer

Node 24 (voir `.nvmrc`).

```bash
nvm use
npm ci
cp .env.example .env.local   # puis renseigner DATABASE_URL
npm run db:migrate
npm run db:seed              # semaine de démonstration, jamais en production
npm run dev
```

| Commande | Rôle |
|---|---|
| `npm run lint` | Analyse du code |
| `npm run typecheck` | Vérification des types |
| `npm test` | Tests. Ceux de la base demandent `TEST_DATABASE_URL`, une base **jetable** (elle est vidée) |
| `npm run build` | Build de production |

## Choix techniques

- Next.js (App Router), TypeScript, Tailwind CSS.
- CSP stricte avec un nonce par requête (`src/proxy.ts`). Les pages sont donc rendues à chaque requête.
- Les règles de temps sont calculées côté serveur (`src/lib/schedule.ts`).

## Commandes et paiement

- Le formulaire est en deux étapes : allergies et horaire, puis informations et paiement.
- Une réservation verrouille la semaine le temps de compter les places : pas de survente.
- La place est gardée 10 minutes. Elle est libérée en cas de refus ou à l'expiration.
- Seul `recordPaymentResult` confirme une commande. Un webhook reçu deux fois ne change rien.
- Un paiement arrivé trop tard, sans place restante, laisse la commande `annule` avec un paiement
  `reussi` : il est **à rembourser**.
- Une seule commande en attente par numéro de contact, dix par adresse IP.
- Sans base ou sans prestataire de paiement, la commande est fermée. `PAYMENT_PROVIDER=simulation`
  sert au développement et est ignoré sur l'environnement de production Vercel.

### FeexPay

- `PAYMENT_PROVIDER=feexpay` avec les variables `FEEXPAY_*` de `.env.example`.
- Bac à sable : seuls les numéros de test passent (fin `00` accepté, `01` refusé, `05` accepté
  après 20 s). Il est refusé sur l'environnement de production Vercel.
- Le statut est toujours relu chez FeexPay : pendant que le client attend, et à la réception du
  webhook `/api/feexpay/webhook` (à déclarer dans leur tableau de bord).
- Les remboursements se font à la main depuis FeexPay ; la liste est dans `/equipe`.

## Design

- Terracotta, brun et crème ; le « ? » est un simple caractère, pour éviter l'aspect jeu.
- La marmite (accueil) et la box (formulaire, paiement) sont des rendus 3D : `blender -b -P scripts/render-3d.py -- <dossier>`,
  puis conversion en WebP dans `public/3d/`.
  La vapeur vient de `python3 scripts/steam.py public/3d/steam.webp`.
- Les images utilisent `<img>` et non `next/image`, qui pose un attribut `style` refusé par la CSP.
- La commande s’ouvre en fenêtre sur ordinateur et en plein écran sur téléphone.
- L’indice 2 n’est envoyé qu’aux commandes payées, avec une animation d’ouverture de la box.
- La photo de la cheffe est provisoire (une autre personne, droits non acquis) : la remplacer par celle de la
  vraie cheffe avant la mise en ligne. Les logos des opérateurs restent la propriété de leurs marques.

## Comptes

- Créé à la première commande, sans mot de passe. L'accueil montre alors l'avatar du client.
- Saisir l'e-mail d'un autre n'ouvre pas son compte : la session automatique ne vaut que pour un
  e-mail nouveau. Sinon il faut le code à 6 chiffres envoyé par e-mail (10 minutes, 5 essais,
  5 envois par heure).
- La photo est réduite dans le navigateur (256 px, JPEG) et rangée en base.
- En production, définir `RESEND_API_KEY` et `EMAIL_FROM` (domaine vérifié chez Resend) ; sinon la
  récupération est indisponible. Un reçu part aussi à chaque paiement confirmé.
- Après une mise à jour du schéma : `npm run db:migrate`.

## Plusieurs box

Une commande compte de 1 à 5 box (`box.maxPerOrder`) : même créneau, même adresse, un seul code livreur. Le stock et les créneaux se comptent en box.

## IA (Groq)

`LLM_PROVIDER=groq` et `GROQ_API_KEY` activent :

- dans « La semaine », un bouton « Générer » par indice, écrit à partir de la description et des ingrédients. La proposition se relit avant d'enregistrer ; un indice qui reprend un mot du nom du plat ou d'un ingrédient est écarté.
- sur l'accueil, un chat pour les questions pratiques. Il ne reçoit que des informations publiques, jamais le plat, sa description ni ses ingrédients. Limites : 20 questions par heure et par visiteur, 600 par jour au total.

Le plat, sa description, ses ingrédients et les questions des visiteurs sont envoyés à Groq : à mentionner dans les mentions légales.

## Espace équipe

- `/equipe` : régler le jour de livraison, les heures et la fermeture des réservations (verrouillés dès qu'une box est réservée, sauf la fermeture) ; l'indice 3 va aux clients qui ont payé, 30 minutes avant leur créneau ; nommer et décrire le plat, lister ses ingrédients (visibles par l'équipe seulement), publier les indices et les allergènes, changer le prix, le stock (150 par défaut) et les places par
  créneau (150 box par lundi, fixe),
  voir les commandes par créneau, valider chaque livraison avec le code du client, suivre les
  remboursements.
- Le nom et la photo de la cheffe se changent dans la rubrique « La cheffe » (photo en base, réduite
  dans le navigateur).
- Accès : les e-mails de `ADMIN_EMAILS`, avec un code à usage unique ; session de 12 heures,
  distincte des comptes clients. Retirer un e-mail de la liste ferme l'accès aussitôt.
- Un créneau ne peut pas descendre sous les box déjà prises, ni le total sous 150 places. Si les allergènes changent après une
  commande, celle-ci est signalée.

### Pas encore fait

- Le prestataire réel (FeexPay ou KkiaPay) et son webhook.
- L'e-mail de reçu.
- La suppression de compte par le client (à prévoir avec les mentions légales).
- « Ma box » et l'espace équipe.
- La purge des données personnelles et les mentions légales.

## Valeurs provisoires, à confirmer avec le client

Elles sont regroupées dans `src/config/box.ts`.

| Sujet | Valeur actuelle |
|---|---|
| Lieu et fuseau | Cotonou, UTC+1 |
| Prix | 5 000 XOF, livraison comprise |
| Stock | 150 box par lundi |
| Compte client | Commande sans compte |
| Nom de la cheffe | Afi Adjovi (maquettes) |
