"""Ouvre Pave-GPS.html comme un double-clic (adresse file://), fait un trajet simule, prend une capture."""
import os, sys
from pathlib import Path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from vues import navigateur, RACINE
from playwright.sync_api import sync_playwright
f = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(RACINE, 'Pave-GPS.html'))
with sync_playwright() as p:
    n = navigateur(p); pg = n.new_page(viewport=dict(width=1280, height=800)); m = []; pg.on('console', lambda x: 'GL Driver' in x.text or m.append(x.text)); pg.on('pageerror', lambda e: m.append('ERREUR ' + str(e))); pg.on('requestfailed', lambda r: m.append('ECHEC ' + r.url[:90]))
    pg.goto(Path(f).as_uri() + '?essai'); pg.wait_for_function('window.pret||window.erreur', timeout=90000); print('erreur :', pg.evaluate('window.erreur')); pg.evaluate('pave.manuel()'); pg.fill('#champ', 'gare du parc'); pg.press('#champ', 'Enter'); pg.click('#aller'); pg.wait_for_selector('#resultats li[data-i="2"]'); pg.click('#resultats li[data-i="2"]'); pg.click('#simuler'); pg.evaluate("for(let i=0;i<3000&&pave.E.nav;i++)pave.tic(.2)"); print('vue finale :', pg.evaluate('pave.E.vue'), '| contexte securise :', pg.evaluate('isSecureContext'), '| messages :', m); pg.wait_for_timeout(2500); pg.screenshot(path=os.path.join(RACINE, 'rendus', 'fichier_unique.png')); n.close()
