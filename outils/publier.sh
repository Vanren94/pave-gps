#!/bin/sh
# Met en ligne le dossier site/ : la branche gh-pages en est la copie exacte, servie par GitHub Pages.
# A faire avant : npm test, node outils/09_assembler.mjs, puis un commit.
set -e; cd "$(dirname "$0")/.."
[ -z "$(git status --porcelain)" ] || { echo "Des changements ne sont pas enregistres : faire d'abord un commit."; exit 1; }
git push origin main "$(git subtree split --prefix site):refs/heads/gh-pages"
echo "En ligne dans une minute ou deux : https://vanren94.github.io/pave-gps/"
