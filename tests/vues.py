"""Outils communs aux essais dans Chrome : petit serveur local et lancement du navigateur (Playwright)."""
import sys, os, threading, http.server, functools
RACINE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); os.makedirs(os.path.join(RACINE, 'rendus'), exist_ok=True)
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript', '.bin': 'application/octet-stream'}
    def log_message(s, *a): pass
def serveur(port=8765):
    s = http.server.ThreadingHTTPServer(('127.0.0.1', port), functools.partial(H, directory=os.path.join(RACINE, 'site'))); threading.Thread(target=s.serve_forever, daemon=True).start(); return s
ARGS = ['--disable-background-networking', '--disable-component-update', '--disable-sync', '--no-first-run'] + ([] if sys.platform in ('win32', 'darwin') else ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']) # sans carte graphique sous Linux
def navigateur(p): # Chrome installe sur la machine ; la variable CHROME permet d'en designer un autre
    chemin = os.environ.get('CHROME') or next((c for c in ('/usr/bin/google-chrome', '/usr/bin/chromium') if os.path.exists(c)), None)
    return p.chromium.launch(executable_path=chemin, args=ARGS) if chemin else p.chromium.launch(channel='chrome', args=ARGS)
