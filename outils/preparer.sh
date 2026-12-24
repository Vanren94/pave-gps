#!/bin/sh
# Reconstruit toutes les donnees de site/data a partir de outils/brut, dans l'ordre. Environ 3 minutes.
set -e; cd "$(dirname "$0")"
gcc -O3 -march=native -shared -fPIC bati.c -o bati.so -lm
python3 01_rues.py; python3 02_graphe.py; python3 04_vegetation.py; python3 05_lieux.py; python3 03_batiments.py; python3 11_adresses.py; python3 10_mobilier.py; python3 06_couches.py; node 07_tuiles.mjs; python3 08_modeles.py
