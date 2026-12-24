"""Mobilier et regles de la rue tires d'OpenStreetMap, rattaches aux troncons IGN les plus proches."""
import json, math, os, collections
import numpy as np
from shapely.geometry import LineString, Point
from shapely.strtree import STRtree
from commun import BRUT, local
class Voirie:
    def __init__(s, rues, garder=lambda r: r['vF'] or r['vB']):
        s.r = rues; s.i = [i for i, r in enumerate(rues) if garder(r)]; s.g = [LineString(rues[i]['P']) for i in s.i]; s.t = STRtree(s.g)
    def proche(s, x, y, dmax=9):
        """troncon le plus proche : (indice, abscisse, distance signee (+ a gauche), cap de la rue en radians, point projete)"""
        p = Point(x, y); m = None
        for j in s.t.query(p.buffer(dmax)):
            d = s.g[j].distance(p)
            if d <= dmax and (m is None or d < m[1]): m = (j, d)
        if m is None: return None
        g = s.g[m[0]]; a = g.project(p); q = g.interpolate(a); u = g.interpolate(max(0, a - 1.5)); v = g.interpolate(min(g.length, a + 1.5)); t = math.atan2(v.y - u.y, v.x - u.x)
        return s.i[m[0]], a, m[1] * (1 if math.cos(t) * (y - q.y) - math.sin(t) * (x - q.x) > 0 else -1), t, (q.x, q.y), g.length
def objets():
    j = json.load(open(os.path.join(BRUT, 'osm_rue.json'))); o = collections.defaultdict(list)
    for k, lo, la, x in j['A']: o[k].append((*local(lo, la), x))
    return o, [(h, [local(*p) for p in l]) for h, l in j['W']]
def limitations(rues):
    """limitation de vitesse par troncon, quand une voie OSM voisine et parallele la donne"""
    V = json.load(open(os.path.join(BRUT, 'osm_vitesse.json'))); seg, val = [], []
    for v, _, k, *_, l in V:
        if not str(v).isdigit() or int(v) < 10: continue
        P = [local(*p) for p in l]
        for a, b in zip(P, P[1:]):
            if a != b: seg.append(LineString([a, b])); val.append((int(v), math.atan2(b[1] - a[1], b[0] - a[0]), k))
    t = STRtree(seg); out = []
    for r in rues:
        if not (r['vF'] or r['vB']) or r['k'] in ('pied', 'esc', 'cyc'): out.append(0); continue
        g = LineString(r['P']); c = collections.Counter()
        for f in (.2, .4, .6, .8):
            q = g.interpolate(f, normalized=True); u, w = g.interpolate(max(0, f - .05), normalized=True), g.interpolate(min(1, f + .05), normalized=True); a = math.atan2(w.y - u.y, w.x - u.x); m = None
            for j in t.query(q.buffer(13)):
                d = seg[j].distance(q); e = abs(math.sin(val[j][1] - a))
                if d < 13 and e < .42 and (m is None or d + e * 12 < m[0]): m = (d + e * 12, val[j][0])
            if m: c[m[1]] += 1
        out.append(c.most_common(1)[0][0] if c and c.most_common(1)[0][1] >= 2 else 0)
    return out
