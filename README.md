# La box du lundi

Un plat secret par semaine, commandé en ligne avant le lundi 12h30 et livré chaud le soir.

## Démarrer

Node 24 (voir `.nvmrc`).

```bash
nvm use
npm ci
npm run dev
```

| Commande | Rôle |
|---|---|
| `npm run lint` | Analyse du code |
| `npm run typecheck` | Vérification des types |
| `npm test` | Tests unitaires |
| `npm run build` | Build de production |

## Choix techniques

- Next.js (App Router), TypeScript, Tailwind CSS.
- CSP stricte avec un nonce par requête (`src/proxy.ts`). Les pages sont donc rendues à chaque requête.
- Les règles de temps sont calculées côté serveur (`src/lib/schedule.ts`).

## Valeurs provisoires, à confirmer avec le client

Elles sont regroupées dans `src/config/box.ts`.

| Sujet | Valeur actuelle |
|---|---|
| Lieu et fuseau | Cotonou, UTC+1 |
| Prix | 5 000 XOF, livraison comprise |
| Stock | 150 box par lundi |
| Compte client | Commande sans compte |
| Nom de la cheffe | Afi Adjovi (maquettes) |
