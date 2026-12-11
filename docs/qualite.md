# Qualité avant mise en ligne

Mesures du 11 décembre 2026 sur une version de production lancée en local, thème terracotta.
Elles sont **à refaire sur l'adresse Vercel** : réseau et serveur n'y sont pas les mêmes.

## Lighthouse 12

| Page | Écran | Performance | Accessibilité | Bonnes pratiques | SEO |
| --- | --- | --- | --- | --- | --- |
| Accueil | mobile | 91 | 100 | 100 | 100 |
| Accueil | ordinateur | 100 | 100 | 100 | 100 |
| Commande | mobile | 95 | 100 | 100 | 100 |
| Commande | ordinateur | 100 | 100 | 100 | 100 |

- Accueil sur mobile : le plus grand élément s'affiche en 3,3 à 3,4 s (objectif Google : 2,5 s), surtout
  à cause du délai d'affichage de l'image de la marmite, qui est animée. Décalage de mise en page : 0.
- « Mon compte » obtient 66 en SEO, volontairement : la page est exclue des moteurs.

Pour relancer : `npx lighthouse https://<site>/ --view` (ajouter `--preset=desktop` pour l'ordinateur).

## Sécurité

### Contrôles automatiques

`node scripts/security-check.mjs https://<site>` : en-têtes, CSP, accès sans session, paramètres
hostiles, webhook sans signature, fichiers sensibles. Tous passent, et la CI les rejoue à chaque envoi
sur `main`. `npm audit` : aucune vulnérabilité connue.

### Essais manuels

Une action réelle de l'espace équipe (modifier le chef) a été capturée puis rejouée :

| Rejeu | Base modifiée |
| --- | --- |
| Avec la session (témoin) | oui |
| Sans session | non |
| Avec un cookie inventé | non |
| Depuis une autre origine, avec la session | non (refusé par Next.js) |

### Protections en place

- CSP stricte avec un nonce par requête, HSTS, aucune intégration en `iframe` possible.
- Toutes les requêtes SQL sont paramétrées ; chaque saisie est revérifiée côté serveur.
- Connexion par code à usage unique : 10 minutes, 5 essais, envois limités. Seules les empreintes des
  codes et des sessions sont en base. Cookies `HttpOnly`, `Secure`, `SameSite`.
- Paiement : le statut est toujours relu chez FeexPay, le montant est vérifié, un résultat ne compte
  qu'une fois. La simulation et le bac à sable sont refusés en production.
- Réservations sous verrou (pas de survente), une seule demande de paiement en attente par numéro.

### Corrigé pendant cette vérification

- La page de commande envoyait au navigateur environ 460 Ko de code serveur (un import mal placé), ce
  qui déclenchait aussi une violation de la CSP.
- Des demandes de paiement répétées pouvaient viser le téléphone d'un tiers en changeant le numéro de
  contact : le numéro débité est maintenant compté.
- Pas de page d'erreur : ajoutée.

### Risques connus

- Une même adresse IP peut bloquer jusqu'à 50 box pendant 10 minutes (10 commandes en attente de 5 box).
  À surveiller ; baisser `MAX_PENDING_PER_IP` si cela arrive.
- Reçu et facture s'ouvrent avec le seul lien : qui le reçoit voit les coordonnées et le code livreur.
- Commander avec l'e-mail d'un compte déjà vérifié ajoute la commande à ce compte, sans y donner accès.
- Les limites par visiteur reposent sur `x-forwarded-for`, fiable sur Vercel seulement.
- Aucun audit externe ni scanner (OWASP ZAP) n'a été passé.

## SEO

Titre et description par page, adresse canonique, données structurées `Product` (prix, disponibilité),
`sitemap.xml`, `robots.txt`, image de partage, `lang="fr"`. Les pages privées ne sont pas indexées.

À faire en ligne : définir `NEXT_PUBLIC_SITE_URL`, déclarer le site dans Google Search Console.

## Code

TypeScript strict, ESLint, 96 tests (dont ceux de la base sur un vrai Postgres), le tout rejoué par la CI
avec la compilation et `npm audit`. La couverture de tests n'est pas mesurée.

## Reste à faire avant d'ouvrir aux clients

- Faire relire par le client les mentions légales et la politique de confidentialité, et compléter
  `box.seller` (raison sociale, adresse, IFU, RCCM).
- Remplacer les données de démonstration : semaine à venir et plats passés fictifs.
- Un paiement réel de bout en bout, webhook compris.
