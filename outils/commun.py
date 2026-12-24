"""Outils communs : lecture des donnees brutes et repere local.

Repere local : metres, axes est/nord, lineaire en projection Web Mercator
(donc exactement superposable a la carte MapLibre)."""
import json, math, os
ICI = os.path.dirname(os.path.abspath(__file__))
BRUT = os.path.join(ICI, 'brut')
SORTIE = os.path.join(ICI, '..', 'site', 'data')
LON0, LAT0 = 2.492, 48.800
C = 40075016.68557849                      # circonference terrestre (m)
def merc(lon, lat):
    return (lon + 180) / 360, 0.5 - math.log(math.tan(math.pi / 4 + math.radians(lat) / 2)) / (2 * math.pi)
MX0, MY0 = merc(LON0, LAT0)
S = 1 / (C * math.cos(math.radians(LAT0)))  # unites Mercator par metre
def local(lon, lat):
    mx, my = merc(lon, lat)
    return (mx - MX0) / S, (MY0 - my) / S
def lonlat(x, y):
    mx, my = MX0 + x * S, MY0 - y * S
    return mx * 360 - 180, math.degrees(2 * math.atan(math.exp((0.5 - my) * 2 * math.pi)) - math.pi / 2)
def _ligne(d):
    x = y = 0; o = []
    for i in range(0, len(d), 2):
        x += d[i]; y += d[i + 1]; o.append(local(2.44 + x * 1e-6, 48.77 + y * 1e-6))
    return o
def couche(nom):
    """Renvoie une liste de dictionnaires, avec 'geom' = (type, coordonnees locales)."""
    j = json.load(open(os.path.join(BRUT, nom + '.json'))); f = j['fields']; out = []
    for r in j['rows']:
        d = dict(zip(f, r[:-1])); g = r[-1]
        if g is None: d['geom'] = None
        elif g[0] in ('P', 'MP'): d['geom'] = ('P', _ligne(g[1]))
        elif g[0] == 'L': d['geom'] = ('L', [_ligne(l) for l in g[1]])
        elif g[0] == 'A': d['geom'] = ('A', [[_ligne(a) for a in p] for p in g[1]])
        else: d['geom'] = (g[0], None)
        out.append(d)
    return out
EMPRISE = (*local(2.447, 48.775), *local(2.537, 48.825))
