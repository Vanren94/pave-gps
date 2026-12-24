"""Couches 2D de la carte -> GeoJSON, puis tuiles vectorielles (07_tuiles.mjs)."""
import sys, re
sys.path.insert(0, __file__.rsplit('/', 1)[0])
from commun import *
import numpy as np, shapely
from shapely.geometry import Polygon, LineString, Point, box, mapping, MultiPolygon
from shapely.ops import unary_union, linemerge
os.makedirs(os.path.join(BRUT, '_couches'), exist_ok=True)
LL = lambda p: [round(v, 7) for v in lonlat(*p)]
def g_poly(q): return dict(type='Polygon', coordinates=[[LL(p) for p in r.coords] for r in [q.exterior, *q.interiors]])
def g_line(P): return dict(type='LineString', coordinates=[LL(p) for p in P])
def g_pt(x, y): return dict(type='Point', coordinates=LL((x, y)))
def sortir(nom, L):
    json.dump(dict(type='FeatureCollection', features=[dict(type='Feature', properties={k: v for k, v in p.items() if v is not None and v != ''}, geometry=g) for g, p in L]), open(os.path.join(BRUT, '_couches', nom + '.geojson'), 'w'), ensure_ascii=False); print(nom, len(L))
def polys(g, m=4):
    o = []
    if g and g[0] == 'A':
        for p in g[1]:
            if len(p[0]) > 3:
                q = Polygon(p[0], [h for h in p[1:] if len(h) > 3]); q = q if q.is_valid else q.buffer(0)
                o += [q] if q.geom_type == 'Polygon' else list(getattr(q, 'geoms', []))
    return [q for q in o if q.geom_type == 'Polygon' and q.area > m]
propre = lambda s: re.sub(r'\s+', ' ', (s or '').replace('’', "'")).strip()
zai, eqt = couche('zai'), couche('eqt'); E = box(*EMPRISE)
# --- sols
K = {'Science et enseignement': 'ecole', 'Santé': 'sante', 'Sport': 'sport', 'Industriel et commercial': 'activite', 'Administratif ou militaire': 'public', 'Culture et loisirs': 'public', 'Religieux': 'public', 'Gestion des eaux': 'activite'}
S = []
for z in zai:
    k = K.get(z['categorie']); n = z['nature_detaillee']
    if n in ('Parc', 'Square'): k = 'parc'
    elif z['nature'] == 'Espace public': k = 'place'
    if z['nature'] == 'Marché': k = 'place'
    for q in polys(z['geom'], 60):
        if k: S.append((q.area, g_poly(q), dict(k=k)))
for z in couche('cim'): S += [(q.area, g_poly(q), dict(k='cimetiere')) for q in polys(z['geom'], 60)]
for e in eqt:
    if e['nature'] in ('Parking', 'Aire de triage', 'Port'): S += [(q.area, g_poly(q), dict(k='parking' if e['nature'] == 'Parking' else 'activite')) for q in polys(e['geom'], 60)]
for z in couche('csurf'):
    if z['nature'] == 'Dalle': S += [(q.area, g_poly(q), dict(k='place')) for q in polys(z['geom'], 60)]
S.sort(key=lambda s: -s[0]); sortir('sol', [(g, p) for _, g, p in S])
# --- terrains de sport et leurs lignes
J, T = [], []
def cadre(q):
    r = np.array(q.minimum_rotated_rectangle.exterior.coords)[:4]; a, b = r[1] - r[0], r[2] - r[1]
    if np.hypot(*a) < np.hypot(*b): a, b = b, -a; c = r.mean(0)
    c = r.mean(0); la, lb = np.hypot(*a), np.hypot(*b); u, v = a / la, b / lb; return c, u, v, la, lb
for t in couche('sport'):
    nd = t['nature_detaillee'] or t['nature']; k = 'tennis' if 'tennis' in nd else 'foot' if 'football' in nd or 'rugby' in nd or t['nature'] == 'Grand terrain de sport' else 'piste' if 'Piste' in t['nature'] or 'athl' in nd else 'bassin' if 'natation' in nd else 'dur'
    for q in polys(t['geom'], 40):
        J.append((g_poly(q), dict(k=k))); c, u, v, la, lb = cadre(q); W = lambda x, y: tuple(c + u * x + v * y)
        def rect(x0, y0, x1, y1): T.append((g_line([W(x0, y0), W(x1, y0), W(x1, y1), W(x0, y1), W(x0, y0)]), dict(k='l')))
        def lig(*P): T.append((g_line([W(*p) for p in P]), dict(k='l')))
        if k == 'foot' and la > 45:
            a, b = la / 2 - 2, lb / 2 - 2; rect(-a, -b, a, b); lig((0, -b), (0, b)); r = min(9.15, b * .35); lig(*[(r * math.cos(i * math.pi / 12), r * math.sin(i * math.pi / 12)) for i in range(25)]); pb, pl = min(20, b * .62), min(16.5, a * .32)
            rect(-a, -pb, -a + pl, pb); rect(a - pl, -pb, a, pb); rect(-a, -pb * .45, -a + pl * .33, pb * .45); rect(a - pl * .33, -pb * .45, a, pb * .45)
        elif k == 'tennis':
            n = max(1, round(la / 18.5)) if lb > 28 else 1; inv = lb > 28 or la < 30
            for i in range(n if inv else max(1, round(la / 37))):
                if inv: o = -la / 2 + la * (i + .5) / n; f = lambda x, y, o=o: (o + y, x); H = min(11.9, lb / 2 - 2); L = min(5.5, la / n / 2 - 1)
                else: m = max(1, round(la / 37)); o = -la / 2 + la * (i + .5) / m; f = lambda x, y, o=o: (o + x, y); H = min(11.9, la / m / 2 - 2); L = min(5.5, lb / 2 - 1)
                if H < 5 or L < 2: continue
                lig(f(-H, -L), f(H, -L), f(H, L), f(-H, L), f(-H, -L)); lig(f(-H, -L * .75), f(H, -L * .75)); lig(f(-H, L * .75), f(H, L * .75)); lig(f(0, -L), f(0, L)); lig(f(-H * .54, -L * .75), f(-H * .54, L * .75)); lig(f(H * .54, -L * .75), f(H * .54, L * .75)); lig(f(-H * .54, 0), f(H * .54, 0))
        elif k == 'dur' and la > 14: a, b = la / 2 - 1, lb / 2 - 1; rect(-a, -b, a, b); lig((0, -b), (0, b)); lig(*[(1.8 * math.cos(i * math.pi / 6), 1.8 * math.sin(i * math.pi / 6)) for i in range(13)])
sortir('jeu', J); sortir('jeul', T)
# --- eau, vegetation
eau = [q for e in couche('eau') for q in polys(e['geom'], 20)]; sortir('eau', [(g_poly(q), dict(k='marne' if q.area > 20000 else 'bassin')) for q in eau])
L = [LineString(l) for e in couche('eaul') if 'Marne' in (e['cpx_toponyme_de_cours_d_eau'] or '') and str(e['position_par_rapport_au_sol']) in ('0', '1', 'None') for l in e['geom'][1] if len(l) > 1]; m = linemerge(L); m = list(getattr(m, 'geoms', [m])); m = [l.simplify(30) for l in m if l.length > 500]
def lisse(l, n=3):
    P = np.array(l.coords)
    for _ in range(n): Q = [P[0]]; [Q.extend([a * .75 + b * .25, a * .25 + b * .75]) for a, b in zip(P, P[1:])]; Q.append(P[-1]); P = np.array(Q)
    return P
cadre_eau = E.buffer(-120); m = [q for l in m for q in (lambda g: getattr(g, 'geoms', [g]))(LineString(lisse(l)).intersection(cadre_eau)) if q.geom_type == 'LineString' and q.length > 300]
sortir('eaul', [(g_line(l.coords), dict(nom='La Marne')) for l in m])
sortir('veg', [(g_poly(q.simplify(.6)), dict(k='haie' if v['nature'] == 'Haie' else 'bois')) for v in couche('veg') for q in polys(v['geom'], 12) if not q.simplify(.6).is_empty and q.simplify(.6).geom_type == 'Polygon'])
# --- batiments (vue 2D et zooms eloignes)
oter = None; B = []
for b in couche('bat'):
    if b['etat_de_l_objet'] != 'En service': continue
    for q in polys(b['geom'], 8): B.append((g_poly(q.simplify(.25)) if q.simplify(.25).geom_type == 'Polygon' and not q.simplify(.25).is_empty else g_poly(q), dict(k='l' if b['construction_legere'] else 'e' if b['nature'] in ('Eglise', 'Chapelle') else 'c' if b['usage_1'] in ('Commercial et services', 'Industriel') else 'r')))
sortir('bati', B)
# --- voies ferrees
sortir('rail', [(g_line(l), dict(k={'Métro': 'metro', 'Voie de service': 'serv'}.get(r['nature'], 'rer'), niv=int(r['position_par_rapport_au_sol'] or 0))) for r in couche('rail') if r['etat_de_l_objet'] == 'En service' for l in r['geom'][1] if len(l) > 1])
# --- rues
R = json.load(open(os.path.join(BRUT, '_rues.json')))['rues']; out = []
for r in R:
    P = r['P'][::-1] if r['su'] < 0 else r['P']; bus = 1 if r['bus'] else None
    out.append((g_line(P), dict(k=r['k'], su=1 if r['su'] else None, l=round(max(2, min(24, r['larg'])), 1), v=r['voies'] or None, niv=r['niv'] or None, cyc=r['cyc'] or None, bus=bus, rp=1 if r['rp'] else None, i={'auto': 1, 'bret': 2, 'prim': 2, 'sec': 3, 'ter': 4, 'loc': 5, 'priv': 6, 'cyc': 7, 'pied': 8, 'esc': 8}[r['k']])))
sortir('rue', out)
# --- noms de rue : une ligne propre par rue, sans repli ; une seule quand les deux chaussees sont separees
IMP = {'auto': 1, 'bret': 2, 'prim': 2, 'sec': 3, 'ter': 4, 'loc': 5, 'priv': 6, 'cyc': 7, 'pied': 8, 'esc': 8}
def bout(P, fin, r=12): # direction de la ligne vers l'exterieur, a l'un de ses bouts
    Q = P[::-1] if fin else P; a = Q[0]
    for b in Q[1:]:
        if math.dist(a, b) >= r: break
    return math.atan2(a[1] - b[1], a[0] - b[0])
tourne = lambda a, b: abs((b - a + math.pi) % (2 * math.pi) - math.pi)
def chemins(L):
    U = [[tuple(p) for p in l] for l in L]; cle = lambda p: (round(p[0], 1), round(p[1], 1)); N = {}
    for k, l in enumerate(U): N.setdefault(cle(l[0]), []).append(k); N.setdefault(cle(l[-1]), []).append(k)
    lg = [LineString(l).length for l in U]; libre = [True] * len(U); res = []
    for k in sorted(range(len(U)), key=lambda k: -lg[k]):
        if not libre[k]: continue
        libre[k] = False; P = U[k][:]
        for _ in range(2):
            while True:
                d = bout(P, True); m = None
                for j in N.get(cle(P[-1]), []):
                    if not libre[j]: continue
                    Q = U[j] if cle(U[j][0]) == cle(P[-1]) else U[j][::-1]; t = tourne(d, bout(Q, False) + math.pi)
                    if t < .75 and (m is None or t < m[0]): m = (t, j, Q)
                if not m: break
                libre[m[1]] = False; P += m[2][1:]
            P = P[::-1]
        res.append(P)
    return res
def morceaux(P): # coupe aux angles marques, puis arrondit : le texte suit une courbe douce
    P = list(LineString(P).simplify(1.4).coords); o, c = [], [P[0]]
    for a, b, d in zip(P, P[1:], P[2:]):
        c.append(b)
        if tourne(math.atan2(b[1] - a[1], b[0] - a[0]), math.atan2(d[1] - b[1], d[0] - b[0])) > .8: o.append(c); c = [b]
    o.append(c + [P[-1]]); return [lisse(LineString(q), 2) for q in o if len(q) > 1 and LineString(q).length > 14]
G = {}; ZN = E.buffer(-8)
for r in R:
    if r['nom'] and not r['rp'] and not (r['niv'] < 0 and IMP[r['k']] > 3): G.setdefault(r['nom'], []).append(r)
NR = []
for n, L in G.items():
    lg = {}
    for r in L: lg[IMP[r['k']]] = lg.get(IMP[r['k']], 0) + r['L']
    tot = sum(lg.values()); imp = min(i for i, v in lg.items() if v >= .25 * tot); garde = []
    for P in sorted(chemins([r['P'] for r in L]), key=lambda P: -LineString(P).length):
        g = LineString(P)
        if garde: g = g.difference(unary_union(garde).buffer(17))
        for q in getattr(g, 'geoms', [g]):
            if q.geom_type != 'LineString' or q.length < 14: continue
            garde.append(q); c = q.intersection(ZN)
            for z in getattr(c, 'geoms', [c]):
                if z.geom_type == 'LineString' and z.length > 14: NR += [(g_line(m), dict(nom=n, i=imp)) for m in morceaux(list(z.coords))]
sortir('nomrue', NR)
# --- ouvrages
O = []
for z in couche('clin'):
    k = {'Pont': 'pont', 'Mur': 'mur', 'Mur de soutènement': 'mur', 'Mur anti-bruit': 'mur', 'Quai': 'quai', 'Barrage': 'quai', 'Ruines': 'mur'}.get(z['nature'])
    if k and z['geom'][0] == 'L': O += [(g_line(l), dict(k=k)) for l in z['geom'][1] if len(l) > 1]
sortir('ouv', [o for o in O if o[1].get('k') != 'pont']); sortir('ouvs', [(g_poly(q), dict(k='pont' if z['nature'] == 'Pont' else 'ecluse')) for z in couche('csurf') if z['nature'] in ('Pont', 'Ecluse') for q in polys(z['geom'])])
# --- communes : limite, voile hors Saint-Maur, noms
C = couche('com'); SM = unary_union([q for c in C if c['code_insee'] == '94068' for q in polys(c['geom'])]); grand = box(EMPRISE[0] - 9000, EMPRISE[1] - 9000, EMPRISE[2] + 9000, EMPRISE[3] + 9000)
v = grand.difference(SM); sortir('voile', [(g_poly(q), {}) for q in getattr(v, 'geoms', [v])])
h = grand.difference(E); sortir('hors', [(g_poly(q), {}) for q in getattr(h, 'geoms', [h])])
sortir('lim', [(g_line(r.coords), dict(sm=1 if c['code_insee'] == '94068' else None)) for c in C for q in polys(c['geom']) for r in [q.exterior] if q.intersects(E)])
Q = json.load(open(os.path.join(BRUT, '_quartiers.json'))); N = [(g_pt(x, y), dict(k='commune', nom=n, r=0 if n == 'Saint-Maur-des-Fossés' else 1)) for n, x, y in Q['communes']] + [(g_pt(x, y), dict(k='quartier', nom=n, r=2 + i)) for n, x, y, i, _ in Q['quartiers']]
for z in zai:
    if z['nature'] == 'Espace public' and z['nature_detaillee'] == 'Place' and z['toponyme']:
        q = max(polys(z['geom'], 0) or [Point(z['geom'][1][0]).buffer(1)], key=lambda q: q.area); c = q.representative_point(); N.append((g_pt(c.x, c.y), dict(k='place', nom=propre(z['toponyme']), r=8)))
sortir('nom', N)
# --- lieux, arrets, numeros
D = json.load(open(os.path.join(BRUT, '_lieux.json')))
sortir('poi', [(g_pt(l['x'], l['y']), dict(i=n, nom=l['nom'] or None, ic=l['ic'], g=l['gr'], r=l['rang'], u=1 if not l['nom'] else None)) for n, l in enumerate(D['lieux'])])
sortir('bus', [(g_pt(a['x'], a['y']), dict(i=len(D['lieux']) + n, nom=a['nom'], li=' '.join(a['li'][:4]))) for n, a in enumerate(D['arrets'])])
sortir('num', [(g_pt(*b['geom'][1][0]), dict(n=str(int(b['numero'])) + (b['rep'] or '').lower().replace(' ', '') if b['numero'] else None)) for b in couche('ban') if b['numero'] and int(b['numero']) < 5000])
par = os.path.join(BRUT, 'par.json')
if os.path.exists(par):
    H = {}; ZP = SM.buffer(260); shapely.prepare(ZP)
    for c, g in json.load(open(par)):
        if not g: continue
        for p in g[1]:
            for a in p[:1]:
                x = y = 0; Q = []
                for i in range(0, len(a), 2): x += a[i]; y += a[i + 1]; Q.append((x, y))
                for s, t in zip(Q, Q[1:]):
                    if s != t: H[(min(s, t), max(s, t))] = H.get((min(s, t), max(s, t)), 0) + 1
    L = [LineString([local(2.44 + p[0] * 1e-6, 48.77 + p[1] * 1e-6) for p in k]) for k in H]; m = linemerge(L); m = getattr(m, 'geoms', [m]); m = [l.simplify(.3) for l in m]
    sortir('parcelle', [(g_line(l.coords), {}) for l in m if l.length > 1.5 and l.intersects(ZP)])
# --- details au sol : passages pietons, lignes de stop et de cedez-le-passage, ralentisseurs, feux ; tabliers de ponts
import pickle
DT = [d for d in pickle.load(open(os.path.join(BRUT, '_details.pkl'), 'rb')) if EMPRISE[0] < d[0] < EMPRISE[2] and EMPRISE[1] < d[1] < EMPRISE[3]]
grappes = unary_union([Point(d[0], d[1]).buffer(16) for d in DT if d[2] == 'feu']); feux = [(q.centroid.x, q.centroid.y, 'feu', 0, 0, 0) for q in getattr(grappes, 'geoms', [grappes])]; print('carrefours a feux', len(feux))
sortir('det', [(g_pt(x, y), dict(k=k, a=a or None, l=l or None, su=su or None)) for x, y, k, a, l, su in [d for d in DT if d[2] != 'feu'] + feux])
sortir('tablier', [(dict(type='Polygon', coordinates=[[LL(p) for p in t]]), {}) for t in pickle.load(open(os.path.join(BRUT, '_tabliers.pkl'), 'rb'))])
