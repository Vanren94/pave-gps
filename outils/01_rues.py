"""Reseau de rues : noms propres, classes d'affichage, droits d'acces, graphe de calcul d'itineraire."""
import sys, json, math, re, struct, collections, gzip
sys.path.insert(0, __file__.rsplit('/', 1)[0])
from commun import *
from noms import Noms

ABR = dict(R='Rue', RUE='Rue', AV='Avenue', BD='Boulevard', BLD='Boulevard', ALL='Allée', PL='Place', SEN='Sentier', CCAL='Centre commercial', PROM='Promenade',
           RPT='Rond-point', RTE='Route', PAS='Passage', PASS='Passage', CHE='Chemin', CHEM='Chemin', IMP='Impasse', VLA='Villa', PLE='Passerelle', CARR='Carrefour',
           CRS='Cours', QU='Quai', QUAI='Quai', RES='Résidence', RESIDENCE='Résidence', SQ='Square', ESP='Esplanade', PONT='Pont', MAIL='Mail', HAM='Hameau', CITE='Cité',
           COUR='Cour', PTE='Porte', RLE='Ruelle', ZI='Zone industrielle', ZA="Zone d'activités", LOT='Lotissement', SENT='Sentier', PRV='Parvis', PARV='Parvis', VOIE='Voie',
           PKG='Parking', DOM='Domaine', CLOS='Clos', GAL='Galerie', PAT='Patio', ILE='Île', PORT='Port', BRE='Bretelle', ECH='Échangeur', AUT='Autoroute', VC='Voie', CTRE='Centre')
MIN = {'de', 'du', 'des', 'la', 'le', 'les', 'et', 'à', 'a', 'au', 'aux', 'sur', 'sous', 'en', 'dit', 'ou'}
def casse(s):
    out = []
    for i, m in enumerate(re.split(r'(\s+|-)', s.strip())):
        if not m or re.fullmatch(r'\s+|-', m): out.append(m); continue
        b = m.lower()
        if out and b in MIN: out.append('à' if b == 'a' else b); continue
        a = re.match(r"^(d|l|qu)['’](.+)$", b)
        if a: out.append((a[1] if out else a[1].upper()) + "'" + a[2].capitalize()); continue
        out.append(m if re.fullmatch(r'[IVX]+|\d+[A-Z]?', m) else b.capitalize())
    return ''.join(out)
def developpe(s):
    if not s: return None
    s = re.sub(r'\s+', ' ', s.replace('(S)', '').replace('’', "'")).strip()
    m = s.split(' ')
    if m[0].upper() in ABR and len(m) > 1: m[0] = ABR[m[0].upper()]
    elif m[0].upper() in ABR: return None
    t = casse(' '.join(m)); return t.replace('Centre Commercial', 'Centre commercial')
def accents(s): return sum(ord(c) > 127 for c in s)
ACC = {'Allee': 'Allée', 'Cite': 'Cité', 'Residence': 'Résidence', 'Belvedere': 'Belvédère', 'Av': 'Avenue', 'Esc': 'Escalier', 'Chaussee': 'Chaussée', 'Eglise': 'Église'}
def nom_de(r):
    n = _nom(r)
    if n:
        m = n.split(' '); m[0] = ACC.get(m[0], m[0]); n = ' '.join(m)
    return n
def _nom(r):
    c = [n for n in (r['nom_voie_ban_gauche'], r['nom_voie_ban_droite']) if n]
    if c:
        c = [re.sub(r'\s+', ' ', n.replace('’', "'")).strip() for n in c]
        n = max(c, key=lambda n: (accents(n), len(n)))
        return casse(n) if n.isupper() or n.islower() else n[0].upper() + n[1:]
    return developpe(r['nom_collaboratif_gauche']) or developpe(r['nom_collaboratif_droite'])

R = couche('route'); NC = couche('nc'); EQ = couche('eqt')
def centre(g):
    P = g[1] if g[0] == 'P' else g[1][0] if g[0] == 'L' else g[1][0][0]
    return sum(p[0] for p in P) / len(P), sum(p[1] for p in P) / len(P)
CAR = [(centre(e['geom']), re.sub(r'\s+', ' ', e['toponyme'])) for e in EQ if e['nature'] == 'Carrefour' and e['toponyme']]

def classe(r):
    n = r['nature']; rr = r['nature_de_la_restriction']
    if n == 'Escalier': return 'esc'
    if rr in ('Piste cyclable', 'Voie verte', 'Aménagement mixte hors voie verte') and n in ('Sentier', 'Chemin', 'Route empierrée', 'Route à 1 chaussée') and r['acces_vehicule_leger'] != 'Libre': return 'cyc'
    if n in ('Sentier', 'Chemin') or (n == 'Route empierrée' and r['acces_vehicule_leger'] == 'Physiquement impossible'): return 'pied'
    if r['acces_vehicule_leger'] == 'Physiquement impossible': return 'pied'
    if n == 'Type autoroutier' or r['importance'] == '1': return 'auto'
    if n == 'Bretelle' and int(r['importance']) <= 2: return 'bret'
    if r['acces_vehicule_leger'] == 'Restreint aux ayants droit' or r['prive']: return 'priv'
    return {'2': 'prim', '3': 'sec', '4': 'ter'}.get(r['importance'], 'loc')
LARG = dict(auto=10, bret=5, prim=9, sec=7.5, ter=6.5, loc=5, priv=3.5, pied=2, cyc=2.5, esc=2)
VIT = dict(auto=85, bret=40, prim=32, sec=28, ter=25, loc=20, priv=10)

BRUTS = [nom_de(r) for r in R]; BAN = [b['nom_voie'] for b in couche('ban')]; NOM = Noms([*BRUTS, *BAN, *[e['toponyme'] for e in EQ]]).unique([*BRUTS, *BAN])
import pickle; pickle.dump((NOM.mots, NOM.un), open(os.path.join(ICI, 'brut', '_noms.pkl'), 'wb'))
rues = []
for r in R:
    if r['etat_de_l_objet'] != 'En service' or r['fictif'] or not r['geom']: continue
    k = classe(r); nom = NOM(nom_de(r))
    if not nom and r['nature'] == 'Rond-point':
        x, y = centre(r['geom']); d = sorted((math.hypot(x - c[0][0], y - c[0][1]), c[1]) for c in CAR)
        if d and d[0][0] < 45: nom = NOM(d[0][1][0].upper() + d[0][1][1:])
    for L in r['geom'][1]:
        P = [L[0]]
        for p in L[1:]:
            if math.hypot(p[0] - P[-1][0], p[1] - P[-1][1]) > .05: P.append(p)
        if len(P) < 2: continue
        sens = r['sens_de_circulation']; su = {'Sens direct': 1, 'Sens inverse': -1}.get(sens, 0)
        larg = r['largeur_de_chaussee'] or LARG[k]
        if k in ('pied', 'esc', 'cyc'): larg = LARG[k]
        v = r['vitesse_moyenne_vl'] or 0
        if v < 5: v = VIT.get(k, 0)
        libre = r['acces_vehicule_leger'] == 'Libre'; restr = r['acces_vehicule_leger'] == 'Restreint aux ayants droit'
        bus = r['reserve_aux_bus']
        vF = (libre or restr) and su >= 0 and bus not in ('Sens direct', 'Double sens')
        vB = (libre or restr) and su <= 0 and bus not in ('Sens inverse', 'Double sens')
        # velo
        am = [(r['amenagement_cyclable_droit'], r['sens_amenagement_cyclable_droit']), (r['amenagement_cyclable_gauche'], r['sens_amenagement_cyclable_gauche'])]
        cy = {s for a, s in am if a}
        if k in ('auto', 'bret', 'esc'): bF = bB = False
        elif k in ('pied', 'cyc'): bF = su >= 0 or k == 'pied'; bB = su <= 0 or k == 'pied'
        else:
            bF = su >= 0 or bool(cy & {'Sens direct', 'Double sens'}); bB = su <= 0 or bool(cy & {'Sens inverse', 'Double sens'})
        pied = k not in ('auto', 'bret')
        niv = int(r['position_par_rapport_au_sol']) if str(r['position_par_rapport_au_sol']).lstrip('-').isdigit() else 0
        rues.append(dict(id=r['cleabs'], k=k, nom=nom, ref=r['cpx_numero'], P=P, su=su, larg=float(larg), voies=r['nombre_de_voies'] or 0, v=v, vF=vF, vB=vB, restr=restr or bool(r['prive']),
                         bF=bF, bB=bB, pied=pied, prestr=r['acces_pieton'] == 'Restreint aux ayants droit', rp=r['nature'] == 'Rond-point', niv=niv, cyc=1 if k == 'cyc' else 2 if cy else 0, bus=bus,
                         imp=int(r['importance']), deux=r['nature'] == 'Route à 2 chaussées', com=r['insee_commune_gauche'] or r['insee_commune_droite'],
                         L=sum(math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(P, P[1:]))))
print(len(rues), 'troncons', collections.Counter(r['k'] for r in rues))
print('sans nom (carrossables libres):', sum(not r['nom'] and r['k'] in ('prim', 'sec', 'ter', 'loc') for r in rues), '/', sum(r['k'] in ('prim', 'sec', 'ter', 'loc') for r in rues))
# interdictions de tourner : troncon d'entree -> liste de sorties interdites
idx = {r['id']: i for i, r in enumerate(rues)}
nt = []
for n in NC:
    a = idx.get(n['lien_vers_troncon_entree'])
    for s in re.split(r'[/;,|]', n['liens_vers_troncon_sortie'] or ''):
        b = idx.get(s.strip())
        if a is not None and b is not None: nt.append((a, b))
print('interdictions de tourner', len(nt))
json.dump(dict(rues=rues, nt=nt), open(os.path.join(ICI, 'brut', '_rues.json'), 'w'))
noms = collections.Counter(r['nom'] for r in rues if r['nom'])
print(len(noms), 'noms');
print(sorted({n.split()[0] for n in noms}))
print([n for n in noms if re.search(r'[A-Z]{3,}', n)][:30])
