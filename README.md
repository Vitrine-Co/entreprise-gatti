# Entreprise Gatti — site vitrine (démo V7 « Le cordeau »)

Site de démonstration réalisé par **Vitrine & Co** : maçonnerie, terrassement et toiture à Verfeil (31).
Coordonnées, équipe et avis fictifs ; photos de démonstration Unsplash.

Réalisé avec une équipe d'agents : rédaction, direction artistique (3 pistes), juridique, développement, SEO local, contrôle qualité et revue design (6,5 → 7,5 → 8/10).

## Pages
`index.html`, `savoir-faire.html`, `realisations.html`, `entreprise.html`, `contact.html`, `mentions-legales.html`, `404.html`, `sitemap.xml`, `robots.txt`
`refonte/` : versions précédentes (V1 à V6) pour comparaison.

## Animations
Une seule fois, coupées par `prefers-reduced-motion` : cordeau qui se tend et vibre, fer à joint qui lisse les joints, tuiles du chaperon qui se calent (accueil) ; avant/après avec fer à joint, joints ciment → joints à la chaux (chantiers) ; filet-cordeau entre sections ; frise en strates qui se tassent.

## Avant une mise en ligne réelle
- Remplacer `YOUR_FORM_ID` dans `contact.html` par l'identifiant Formspree.
- Compléter les `[À CONFIRMER]` (SIRET, forme juridique, assurance décennale, médiateur).
- Remplacer les photos Unsplash par les vrais chantiers.
- Si le site change d'adresse : mettre à jour `<base href>` dans `404.html`, les canonical et `sitemap.xml`.

## Mise en ligne
GitHub Pages : Settings → Pages → branche `main`, dossier racine. Soumettre `sitemap.xml` dans Google Search Console.
