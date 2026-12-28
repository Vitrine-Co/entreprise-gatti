# Entreprise Gatti — site vitrine (démo V7 « Le cordeau »)

Site de démonstration réalisé par **Vitrine & Co** : maçonnerie, terrassement et toiture à Verfeil (31).
Coordonnées, équipe et avis fictifs ; photos de démonstration Unsplash, hébergées dans `img/` ; polices dans `fonts/`.

Réalisé avec une équipe d'agents : rédaction, direction artistique (3 pistes), juridique, développement, SEO local, contrôle qualité et revue design (6,5 → 7,5 → 8/10).

## Pages
`index.html`, `savoir-faire.html`, `realisations.html`, `entreprise.html`, `contact.html`, `mentions-legales.html`, `404.html`, `sitemap.xml`, `robots.txt`
`refonte/` : versions précédentes (V1 à V6) pour comparaison.

## Animations
Coupées par `prefers-reduced-motion` : ouverture des photos (accueil) ; avant/après à glisser (chantiers), deux images rendues une fois pour toutes avec `js/mur.js`, qui n'est plus chargé ; frise en strates qui se tassent.

## Avant une mise en ligne réelle
- Formulaire en mode démonstration : retirer `data-demo` et remplacer `YOUR_FORM_ID` dans `contact.html` par l'identifiant Formspree.
- Remplacer les mentions légales, prix, avis, téléphone (tranche réservée à la fiction) et e-mail d'exemple.
- Remplacer les photos Unsplash par les vrais chantiers.
- Si le site change d'adresse : mettre à jour `<base href>` dans `404.html`, les canonical et `sitemap.xml`.

## Mise en ligne
GitHub Pages : Settings → Pages → branche `main`, dossier racine. Soumettre `sitemap.xml` dans Google Search Console.
