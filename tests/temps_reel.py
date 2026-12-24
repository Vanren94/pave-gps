"""Boucle d'animation reelle (sans pas a pas) : le vehicule avance, la camera suit, les gestes rendent la main, aucun message d'erreur."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from vues import serveur, navigateur, RACINE
from playwright.sync_api import sync_playwright
port = 8600 + os.getpid() % 100; serveur(port)
with sync_playwright() as p:
    n = navigateur(p); pg = n.new_page(viewport=dict(width=900, height=640)); m = []; pg.on('console', lambda x: 'GL Driver' in x.text or m.append(x.text)); pg.on('pageerror', lambda e: m.append('ERREUR ' + str(e)))
    pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function('window.pret||window.erreur', timeout=90000); pg.click('#champ'); pg.keyboard.type('mairie de joinville', delay=15); pg.keyboard.press('Enter'); pg.wait_for_timeout(1500); pg.click('#aller'); pg.wait_for_timeout(1200); pg.click('#resultats li[data-i="1"]'); pg.wait_for_timeout(1200); pg.click('#simuler'); e = lambda: pg.evaluate("({d:Math.round(pave.E.nav.d),libre:pave.E.nav.libre,z:+pave.map.getZoom().toFixed(2),cap:Math.round(pave.map.getBearing()),n:pave.cubes.images,q:pave.cubes.qualite,ms:Math.round(pave.cubes.cadence||0)})")
    for _ in range(4): pg.wait_for_timeout(2500); print(e())
    pg.mouse.move(600, 300); pg.mouse.down(); pg.mouse.move(520, 340, steps=4); pg.mouse.up(); pg.wait_for_timeout(600); print('apres un glisser :', e(), '| recentrer visible :', pg.is_visible('#recentrer')); pg.click('#recentrer'); pg.wait_for_timeout(900); print('recentre :', e()); pg.click('[data-f="8"]'); pg.wait_for_timeout(2500); print(e()); z = e()['z']; [pg.click('#plus') for _ in range(2)]; pg.wait_for_timeout(1500); print('zoom + tenu :', z, '->', e()['z'], 'libre', e()['libre']); pg.go_back(); pg.wait_for_timeout(300); print('retour navigateur :', pg.evaluate('pave.E.vue'), '|', pg.inner_text('#message')); pg.click('#son'); pg.click('#relief'); pg.wait_for_timeout(800); print('2D :', e()); pg.click('#quitter'); pg.wait_for_timeout(1500); print('vue', pg.evaluate('pave.E.vue'), '| messages', m); n.close()
