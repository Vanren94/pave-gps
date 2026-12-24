"""Pilote l'application dans Chrome : ouvre la page, joue une suite d'actions, prend des captures.
Usage : python3 tests/scene.py '{"l":1280,"h":800,"etapes":[["js","..."],["photo","nom"],["attendre",300],["clic","#id"],["taper","#champ","texte"],["rouler",45]]}'"""
import sys, json, time, os, functools
print = functools.partial(print, flush=True)
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from vues import serveur, navigateur, RACINE
from playwright.sync_api import sync_playwright
CALME = """async()=>{const {map,cubes}=pave;cubes.budget=1e9;await new Promise(ok=>{let k=0;const f=()=>{if(map.areTilesLoaded()&&!cubes.enAttente&&cubes.relief===cubes.reliefVoulu&&cubes.coupe===cubes.coupeVoulue&&++k>2)return ok();map.once('render',()=>setTimeout(f,20));map.triggerRepaint()};map.once('render',f);map.triggerRepaint()})}"""
def jouer(sc, p, port):
    n = navigateur(p); tactile = sc.get('l', 1280) < 760
    cx = n.new_context(viewport=dict(width=sc.get('l', 1280), height=sc.get('h', 800)), device_scale_factor=sc.get('dpr', 1), has_touch=tactile, is_mobile=tactile, locale='fr-FR', timezone_id='Europe/Paris', **({'geolocation': sc['geo'], 'permissions': ['geolocation']} if sc.get('geo') else {})); pg = cx.new_page(); msgs = []
    pg.on('console', lambda m: 'GL Driver' in m.text or msgs.append(m.type + ' ' + m.text)); pg.on('pageerror', lambda e: msgs.append('ERREUR ' + str(e)))
    pg.goto(f'http://127.0.0.1:{port}/{sc.get("page", "index.html")}?essai'); pg.wait_for_function('window.pret||window.erreur', timeout=90000); e = pg.evaluate('window.erreur')
    if e: print('ERREUR', e, msgs); n.close(); return
    pg.evaluate('pave.manuel()'); pg.wait_for_timeout(600)
    for et in sc['etapes']:
        k, a = et[0], et[1:]
        if k == 'js': r = pg.evaluate('(()=>{const r=eval(%s);try{return JSON.stringify(r)}catch{return null}})()' % json.dumps(a[0])); r in (None, 'null') or len(r) > 2500 or print('  js ->', r)
        elif k == 'clic': pg.click(a[0])
        elif k == 'taper': pg.fill(a[0], a[1])
        elif k == 'touche': pg.keyboard.press(a[0])
        elif k == 'attendre': pg.wait_for_timeout(a[0])
        elif k == 'rouler': pg.evaluate("(s)=>{const N=pave.E.nav;if(!N)return;const f=N.facteur;for(let i=0;i<s*5&&pave.E.nav;i++)pave.tic(0.2/f)}", a[0])  # secondes simulees
        elif k == 'photo':
            pg.evaluate(CALME); pg.wait_for_timeout(250); pg.screenshot(path=os.path.join(RACINE, 'rendus', a[0] + '.png')); print('  photo', a[0])
    if msgs: print('  messages :', msgs[:8])
    n.close()
if __name__ == '__main__':
    port = 8770 + os.getpid() % 100; serveur(port)
    with sync_playwright() as p:
        for sc in ([json.loads(x) for x in sys.argv[1:]]): t = time.time(); jouer(sc, p, port); print('  ', round(time.time() - t, 1), 's')
