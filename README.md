# Entreprise Gatti — site vitrine (démo V8 « Devis »)

Site de démonstration réalisé par **Vitrine & Co** : maçonnerie, terrassement et toiture à Verfeil (31).
Coordonnées, équipe et avis fictifs ; photos de démonstration Unsplash, hébergées dans `img/` ; polices dans `fonts/`.

## Pages
`index.html`, `savoir-faire.html`, `realisations.html`, `entreprise.html`, `contact.html`, `mentions-legales.html`, `404.html`, `sitemap.xml`, `robots.txt`
`refonte/` : versions précédentes (V1 à V6) pour comparaison.

## Style
Blanc et vert profond, Zilla Slab et Public Sans, grandes photos, aucun dessin. La demande de rappel (travaux, commune, téléphone) est dans le premier écran de l'accueil.

## Avant une mise en ligne réelle
- Formulaire en mode démonstration : retirer `data-demo` et remplacer `YOUR_FORM_ID` dans `index.html` et `contact.html` par l'identifiant Formspree.
- Remplacer les mentions légales, prix, avis, téléphone (tranche réservée à la fiction) et e-mail d'exemple.
- Remplacer les photos Unsplash par les vrais chantiers.
- Si le site change d'adresse : mettre à jour `<base href>` dans `404.html`, les canonical et `sitemap.xml`.

## Mise en ligne
GitHub Pages : Settings → Pages → branche `main`, dossier racine. Soumettre `sitemap.xml` dans Google Search Console.
