# Boussole : état du projet et plan

> Mis à jour le 2 décembre 2026. Le résumé des décisions et de la stratégie est dans `CLAUDE.md` à la racine.

## 1. D'où vient le projet

Boussole a d'abord été prototypé sur Lovable. Un audit de la page d'accueil Lovable avait relevé ces problèmes :

| Sujet | Constat de départ | Corrigé |
|---|---|---|
| Devise | « Dhs » écrit en dur | ✅ devise principale libre, montants gardés dans leur devise d'origine |
| Aperçu de la page d'accueil | Chiffres saisis à la main, sans lien avec la démo | ✅ la page de présentation n'affiche plus de faux chiffres ; elle renvoie vers l'application |
| « Après règlements » | 1 015 + 680 = 1 695, pas 1 575 : encaissements et paiements mélangés sans chronologie | ✅ trésorerie calculée jour par jour |
| Trésorerie | Un solde final, pas une prévision jour par jour | ✅ prévision chronologique, point le plus bas, premier jour négatif |
| Résultat | « Ce qui reste vraiment pour vous » sans prélèvements configurés | ✅ « Résultat estimé avant prélèvements » tant qu'ils ne sont pas configurés |
| « Mois que vous tenez sans vente » | Méthode cachée, mois vides comptés comme zéro | ✅ mois vides exclus, méthode affichée |
| Positionnement | Manquait ce que Boussole ne remplace pas | ✅ section « Ce que Boussole fait / ne remplace pas » |

Le projet a ensuite **quitté Lovable** : c'est maintenant une application indépendante (Vite + React + TypeScript + Tailwind), sans serveur.

## 2. Le moteur de calcul (`src/lib/finance/`)

Fonctions pures, sans interface, réutilisables telles quelles par une future version en ligne.

| Exigence | Fichier |
|---|---|
| Trésorerie chronologique jour par jour, point le plus bas (partant du solde réel du matin), premier jour négatif, alerte rédigée | `forecast.ts` |
| Scénarios standard / prudent, retards simulés, dépense exceptionnelle, nouveau contrat, baisse des encaissements, taux de simulation | `forecast.ts` |
| Statut de règlement + statut d'échéance + libellé combiné ; paiements partiels, trop-perçus contrôlés, remboursements, doublons | `invoices.ts` |
| Solde de départ = solde **du matin** de sa date ; seuls les mouvements à partir de cette date s'ajoutent (pas de double comptage) | `cash.ts` |
| Flux réels : exploitation / investissement / financement ; transferts neutres | `cash.ts` |
| Rentabilité séparée de la trésorerie : prorata sur plusieurs mois, amortissements, intérêts d'emprunt, écarts de change | `profitability.ts` |
| Impôts et cotisations : seulement s'ils sont configurés (taux + source), payés mensuellement, trimestriellement ou annuellement | `levies.ts`, `profitability.ts` |
| Devise principale libre, taux jamais inventés, montant sans taux signalé | `money.ts`, `fx.ts` |
| Changement de devise principale : aperçu, confirmation, historique des taux | `base-currency.ts` |
| CA moyen sans mois vides, autonomie, CA minimum avec hypothèses ; actions prioritaires | `indicators.ts` |
| Récurrences : confirmation (« Oui, c'est fait »), modification d'une occurrence ou de toute la série | `recurrence.ts` |
| Catégories par défaut et personnalisées (obligatoires pour les dépenses) | `categories.ts` |
| Configuration initiale et migration des données enregistrées (champ `version`) | `setup.ts` |
| Exemple fictif cohérent (taux marqués « fictif ») | `demo-data.ts` |

### Tests : `npm test` → **61 / 61 réussis**

- `scenarios.test.ts` (37 tests) : l'exemple du cahier des charges, les **21 cas obligatoires**, des garde-fous complémentaires, la démo, le démarrage à vide, la saisie le jour de la configuration, la migration des anciennes données, les impôts périodiques.
- `shop.test.ts` (18 tests) : le mode e-commerce (vente seulement à la livraison, reversements frais déduits, écarts, retours, stock, pub, exemple fictif identique à la maquette).
- `cas-ecole.test.ts` (6 tests) : le **cas d'école « Studio Nour »**, 25 opérations en 8 étapes rejouées comme dans l'interface, avec les montants attendus (trésorerie, prévisions, scénario prudent, simulation, rentabilité, budgets, corrections, actions prioritaires). Ces montants doivent rester identiques à ceux du document « Studio Nour ».

## 3. L'application (livrée)

Deux pages : la **présentation** (`src/pages/Landing.tsx`) et l'**application** en plein écran (`src/pages/AppPage.tsx`, adresse `#app`).

L'application contient :
- **Configuration initiale** : devise principale, comptes avec un solde de départ daté (on peut partir du 1er du mois et tout ressaisir).
- **Accueil** : argent disponible (et ce qu'il restera après les charges prévues à 30 jours), ce qui m'attend, à faire en priorité, ce que l'activité gagne.
- **Trésorerie** : graphique jour par jour (7 / 30 / 90 jours / personnalisé), scénarios standard et prudent, simulations.
- **Factures et dépenses** : voir, modifier, supprimer ; paiements partiels, paiement modifiable, retour à « non payée » ; filtre par catégorie.
- **Rentabilité** mois par mois, avec les repères de dirigeant et l'échéancier des impôts et cotisations.
- **Budgets** (seuils réglables), **Récurrences** (confirmation, modification ponctuelle ou de la série), **Journal** (recherche, filtres par période, export CSV).
- Bouton « + Ajouter », catégories avec « Nouvelle catégorie… », navigation en barre du bas sur mobile, guide animé (`Tour.tsx`).
- **Sauvegarde** (`persist.ts`) : sur le compte Claude de la personne quand l'application est ouverte sur claude.ai, sinon dans le navigateur ; brouillons de formulaires conservés ; indicateur « Enregistré ».

La version en ligne est un artefact Claude privé (voir `CLAUDE.md` pour l'adresse et la façon de publier). **Les vraies données de la fondatrice y sont enregistrées : ne jamais les effacer.**

## 3 bis. Mode e-commerce (livré le 2 décembre 2026)

- Choix « Prestations / E-commerce » à la configuration et dans les Paramètres.
- **Accueil** : mon argent (comptes, chez les livreurs, en route), hier, à faire, gagné sur 30 jours, trésorerie 14 jours.
- **Commandes** : parcours (reçues → livrées), taux de livraison, traitement par lots (confirmer, expédier, livrées, retournées), livreurs et reversements.
- **Produits** : ce qu'il reste par vente livrée, limite de pub par produit.
- **Pub** : coût par commande livrée, semaine par semaine, par plateforme et par campagne, avec un conseil ; pubs en devise étrangère avec le taux saisi.
- **Stock** : argent immobilisé, rupture prévue, achats (sortie d'argent, pas une charge), simulation de réassort.

## 4. Reste à faire

### Avant le partage public (2 à 3 semaines, voir `CLAUDE.md`)

1. **Comptes Boussole** avec Supabase : connexion par e-mail ou Google, données synchronisées sur tous les appareils, chacun ne voit que ses données.
2. **Import des données actuelles** depuis la démo (artefact Claude) vers le compte Boussole.
3. **Hébergement** sur Cloudflare Pages ou Netlify, avec un nom de domaine.
4. Politique de confidentialité, **export des données** de l'utilisateur, déclaration CNDP (loi 09-08, à faire vérifier par un professionnel).

### Ensuite

- Offre gratuite limitée puis version payante (paiement : Paddle, Lemon Squeezy ou CMI ; Stripe à revérifier pour le Maroc).
- Taux de change du jour automatique, avec la source et la date affichées (impossible dans l'artefact, possible sur son propre site).
- Import de relevé bancaire CSV avec rapprochement des doublons.
- Justificatifs, rapports, historique des modifications.
