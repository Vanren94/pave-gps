"""Filme un trajet simule, image par image.

python3 tests/filmer.py sortie.mp4 "destination" secondes facteur [largeur hauteur dpr] [avance initiale en s] [depart] [jour|nuit]
"""
import sys, os, subprocess, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from vues import serveur, navigateur, RACINE
from scene import CALME
from playwright.sync_api import sync_playwright
sortie, dest, duree, facteur = sys.argv[1], sys.argv[2], float(sys.argv[3]), float(sys.argv[4]); L, H, D = (int(v) for v in (sys.argv[5:8] or (1280, 720, 1))); avance = float(sys.argv[8]) if len(sys.argv) > 8 else 0; depart = sys.argv[9] if len(sys.argv) > 9 else 'gare de saint-maur'; nuit = len(sys.argv) > 10 and sys.argv[10] == 'nuit'; IPS = 30
port = 8700 + os.getpid() % 100; serveur(port)
with sync_playwright() as p:
    n = navigateur(p); cx = n.new_context(viewport=dict(width=L, height=H), device_scale_factor=D, locale='fr-FR', timezone_id='Europe/Paris', has_touch=L < 760, is_mobile=L < 760); pg = cx.new_page(); pg.goto(f'http://127.0.0.1:{port}/index.html?essai'); pg.wait_for_function('window.pret||window.erreur', timeout=90000); pg.evaluate('pave.manuel()'); pg.wait_for_timeout(700)
    nuit and pg.evaluate("pave.theme(true)"); pg.evaluate("(a)=>{pave.E.depart=pave.rech.chercher(a[1])[0];pave.ouvrir(pave.rech.chercher(a[0])[0])}", [dest, depart]); pg.click('#aller'); pg.click('#simuler'); pg.evaluate("(a)=>{const N=pave.E.nav;N.facteur=a[1];for(let i=0;i<a[0]*10;i++)pave.tic(.1/a[1]);document.querySelectorAll('#simu [data-f]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.f===a[1])))}", [avance, facteur]); pg.evaluate(CALME)
    ff = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', str(IPS), '-i', '-', '-c:v', 'libx264', '-crf', '20', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', sortie], stdin=subprocess.PIPE); t = time.time(); total = int(duree * IPS)
    for i in range(total):
        pg.evaluate("()=>new Promise(ok=>{pave.map.once('render',()=>requestAnimationFrame(ok));pave.tic(1/30);pave.map.triggerRepaint()})"); ff.stdin.write(pg.screenshot(type='jpeg', quality=93))
        if i % 60 == 0: print(i, '/', total, round((time.time() - t) / (i + 1), 2), 's/image', flush=True)
    ff.stdin.close(); ff.wait(); n.close()
