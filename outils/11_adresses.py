"""Batiment qui correspond a chaque adresse, d'apres le parcellaire : le numero est pose au bord de la rue, on entre dans la parcelle et on y prend le batiment principal.
Ajoute a recherche.bin les tableaux bx, by : ecart en demi-metres entre le numero et le centre de son batiment (0, 0 si aucun)."""
import sys, collections
sys.path.insert(0, __file__.rsplit('/', 1)[0])
from commun import *
from paquet import ecrire, lire
import numpy as np, shapely
from shapely.geometry import Polygon, Point, LineString
from shapely.strtree import STRtree
E, A = lire(os.path.join(SORTIE, 'recherche.bin')); F, B = lire(os.path.join(SORTIE, 'batiments.bin'))
# --- parcelles, batiments (rectangles) et axes de rue
PAR = []
for c, g in json.load(open(os.path.join(BRUT, 'par.json'))):
    for p in (g[1] if g else []):
        x = y = 0; Q = []
        for i in range(0, len(p[0]), 2): x += p[0][i]; y += p[0][i + 1]; Q.append(local(2.44 + x * 1e-6, 48.77 + y * 1e-6))
        if len(Q) > 3: q = Polygon(Q).buffer(0); q.area > 15 and PAR.append(q)
TP = STRtree(PAR); C = np.zeros((len(B['x']), 2))
for i, c in enumerate(F['carreaux']): C[F['debut'][i]:F['debut'][i + 1]] = F['x0'] + (c % 64 + .5) * F['cote'], F['y0'] + (c // 64 + .5) * F['cote']
cx, cy = C[:, 0] + B['x'] * .02, C[:, 1] + B['y'] * .02; a = B['a'] / 65535 * math.pi / 2 - math.pi / 4; w, d = B['w'] * .02, B['d'] * .02; co, si = np.cos(a), np.sin(a)
R = shapely.polygons(np.stack([np.stack([cx + u * w / 2 * co - v * d / 2 * si, cy + u * w / 2 * si + v * d / 2 * co], 1) for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))], 1)); bon = (B['t'] > 0) & (w * d > 36); TB = STRtree(R)
AXE = collections.defaultdict(list)
for r in json.load(open(os.path.join(BRUT, '_rues.json')))['rues']: r['nom'] and AXE[r['nom']].append(LineString(r['P']))
AXE = {n: shapely.STRtree(l) for n, l in AXE.items()}
def pied(nom, p): # point de l'axe de la rue le plus proche
    t = AXE.get(nom); return None if t is None else shapely.get_coordinates(shapely.line_interpolate_point(t.geometries[i := t.nearest(p)], shapely.line_locate_point(t.geometries[i], p)))[0]
bx = np.zeros(len(A['num']), np.int8); by = bx.copy(); st = collections.Counter()
for nom, _, _, d0, n in E['voies']:
    P = np.stack([A['vx'][d0:d0 + n], A['vy'][d0:d0 + n]], 1) / 10; S = [pied(nom, Point(p)) for p in P]; D = [None if s is None or np.hypot(*(s - p)) > 90 else p - s for s, p in zip(S, P)]
    for k in range(n):
        p, dr = P[k], D[k]
        if dr is not None and np.hypot(*dr) < 2: # numero pose sur l'axe : ses voisins pairs ou impairs donnent le cote
            v = [D[j] / np.hypot(*D[j]) for j in range(n) if D[j] is not None and 2 < np.hypot(*D[j]) < 40 and (int(A['num'][d0 + j]) - int(A['num'][d0 + k])) % 2 == 0 and np.hypot(*(P[j] - p)) < 160]; dr = np.sum(v, 0) if v else None
        dr = None if dr is None or np.hypot(*dr) < .3 else dr / np.hypot(*dr); par = None
        for t in (0, .7, 1.5, 2.5, 4, 6, 9) if dr is not None else (0,):
            i = TP.query(Point(*(p + (0 if dr is None else dr * t))), predicate='within')
            if len(i): par = min((PAR[j] for j in i), key=lambda q: q.area); break
        if par is None: i = TP.nearest(Point(*p)); par = PAR[i] if PAR[i].distance(Point(*p)) < 6 else None
        def note(j): # distance au numero, en preferant ce qui est droit devant, les vrais batiments aux annexes, et jamais l'autre cote de la rue sans raison
            s = w[j] * d[j]; c = 16 if dr is not None and S[k] is not None and (cx[j] - S[k][0]) * dr[0] + (cy[j] - S[k][1]) * dr[1] < 1 else 0; lat = 0 if dr is None else max(0, abs((cy[j] - p[1]) * dr[0] - (cx[j] - p[0]) * dr[1]) - min(w[j], d[j]) / 2); return R[j].distance(Point(*p)) + .6 * lat + (14 if s < 36 else 7 if s < 50 else 0) - .05 * min(s, 160) + c
        m = None
        if par is not None:
            L = [j for j in TB.query(par, predicate='intersects') if B['t'][j] and w[j] * d[j] > 20]; q = [R[j].intersection(par).area for j in L]; L = [j for j, s in zip(L, q) if s > 15 and (s > .5 * w[j] * d[j] or s > 35)]
            if L: m = min(L, key=note); st['parcelle'] += 1
        if m is None:
            L = [j for j in TB.query(Point(*p).buffer(45)) if bon[j] and (dr is None or S[k] is None or (cx[j] - S[k][0]) * dr[0] + (cy[j] - S[k][1]) * dr[1] > 1)]
            if L and note(m := min(L, key=note)) > 30: m = None
            if L and m is not None: st['a cote'] += 1
            else: m = None; st['aucun'] += 1
        if m is None: continue
        e = np.array([cx[m], cy[m]]) - p
        if max(abs(e)) > 63: # batiment tres long : un point de son interieur, du cote du numero
            r = R[m].buffer(-min(w[m], d[m]) * .3); g = shapely.get_coordinates(shapely.shortest_line(r, Point(*p)))[0]; e = g - p
            if max(abs(e)) > 63: st['trop loin'] += 1; continue
        bx[d0 + k], by[d0 + k] = (int(v) or 1 for v in np.round(e * 2)) if not np.round(e * 2).any() else map(int, np.round(e * 2))
print(len(bx), 'adresses :', dict(st)); E.pop('tableaux'); ecrire(os.path.join(SORTIE, 'recherche.bin'), E, {**A, 'bx': bx, 'by': by})
