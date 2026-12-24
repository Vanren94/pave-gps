"""Guidage reel : Chrome recoit de fausses positions GPS (1 par seconde, bruit de 6 m) le long d'un trajet ; on verifie l'arrivee et l'absence de recalcul injustifie."""
import os, sys, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from vues import serveur, navigateur, RACINE
from scene import CALME
from playwright.sync_api import sync_playwright
random.seed(5); port = 8890 + os.getpid() % 100; serveur(port); D = dict(longitude=2.4853, latitude=48.8029)
with sync_playwright() as p:
    n = navigateur(p); cx = n.new_context(viewport=dict(width=390, height=844), geolocation={**D, 'accuracy': 8}, permissions=['geolocation'], locale='fr-FR', timezone_id='Europe/Paris'); pg = cx.new_page(); err = []
    pg.on('pageerror', lambda e: err.append(str(e))); pg.goto(f'http://127.0.0.1:{port}/index.html?essai'); pg.wait_for_function('window.pret||window.erreur', timeout=90000); pg.evaluate('pave.manuel()')
    pg.click('#position'); pg.wait_for_function('pave.E.position'); print('position reelle', pg.evaluate('[Math.round(pave.E.position.x),Math.round(pave.E.position.y),pave.E.position.precision]'))
    pg.evaluate("pave.ouvrir(pave.rech.chercher('marché couvert').find(l=>l.x>1500)||pave.rech.chercher('musee de saint-maur')[0])"); pg.click('#aller'); pg.wait_for_selector('#demarrer'); print('depart :', pg.inner_text('[data-e=depart]'), '| duree', pg.inner_text('.choix .t')); pg.click('#demarrer'); pg.wait_for_function("pave.E.vue==='guidage'")
    P = pg.evaluate("(async()=>{const {versLonLat}=await import('./js/geo.js');const it=pave.E.nav.it;return {pts:it.points.map(([x,y])=>versLonLat(x,y)),S:it.cumul,L:it.distance}})()"); d = 0; t = 0; mpl = 111320
    while pg.evaluate("pave.E.vue==='guidage'") and t < 900:
        d = min(P['L'], d + 9); i = max(k for k in range(len(P['S'])) if P['S'][k] <= d); j = min(i + 1, len(P['S']) - 1); f = 0 if j == i else (d - P['S'][i]) / (P['S'][j] - P['S'][i]); lo, la = [P['pts'][i][q] + (P['pts'][j][q] - P['pts'][i][q]) * f for q in (0, 1)]
        cx.set_geolocation(dict(longitude=lo + random.gauss(0, 3.5) / (mpl * .6587), latitude=la + random.gauss(0, 3.5) / mpl, accuracy=9)); pg.wait_for_timeout(25); pg.evaluate("for(let i=0;i<4;i++)pave.tic(.25)"); t += 1
        if t == 60: pg.evaluate(CALME); pg.screenshot(path=os.path.join(RACINE, 'rendus', 'gps_reel.png'))
    print('fin :', pg.evaluate("pave.E.vue"), 'apres', t, 's ; trajet', round(P['L']), 'm ;', pg.inner_text('#panneau').replace('\n', ' | ')); print('erreurs', err); n.close()
