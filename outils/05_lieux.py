"""Lieux utiles : fusion des lieux officiels (IGN) et des commerces et services OpenStreetMap ; index de recherche des adresses."""
import sys, re, collections, unicodedata
sys.path.insert(0, __file__.rsplit('/', 1)[0])
from commun import *
from paquet import ecrire
from noms import Noms, lieu as beau
import pickle
NOM = Noms([]); NOM.mots, NOM.un = pickle.load(open(os.path.join(BRUT, '_noms.pkl'), 'rb'))
import numpy as np
from shapely.geometry import Polygon, Point
from shapely.strtree import STRtree
# type OSM -> (icone, libelle, groupe, rang) ; rang 1 = visible de loin
O = dict(
 bakery=('pain', 'Boulangerie', 'manger', 5), pastry=('pain', 'Pâtisserie', 'manger', 5), restaurant=('couverts', 'Restaurant', 'manger', 5), fast_food=('couverts', 'Restauration rapide', 'manger', 6), cafe=('tasse', 'Café', 'manger', 6), bar=('tasse', 'Bar', 'manger', 6), pub=('tasse', 'Pub', 'manger', 6), ice_cream=('tasse', 'Glacier', 'manger', 6),
 supermarket=('caddie', 'Supermarché', 'achat', 3), convenience=('caddie', 'Épicerie', 'achat', 6), greengrocer=('caddie', 'Primeur', 'achat', 6), butcher=('caddie', 'Boucherie', 'achat', 6), cheese=('caddie', 'Fromagerie', 'achat', 6), seafood=('caddie', 'Poissonnerie', 'achat', 6), alcohol=('caddie', 'Caviste', 'achat', 6), wine=('caddie', 'Caviste', 'achat', 6), chocolate=('caddie', 'Chocolaterie', 'achat', 6), confectionery=('caddie', 'Confiserie', 'achat', 6), frozen_food=('caddie', 'Surgelés', 'achat', 6), deli=('caddie', 'Traiteur', 'achat', 6), caterer=('caddie', 'Traiteur', 'achat', 7), health_food=('caddie', 'Produits bio', 'achat', 6), mall=('sac', 'Centre commercial', 'achat', 3), department_store=('sac', 'Grand magasin', 'achat', 4), marketplace=('etal', 'Marché', 'achat', 3), variety_store=('sac', 'Bazar', 'achat', 7),
 pharmacy=('mortier', 'Pharmacie', 'soin', 4), doctors=('coeur', 'Cabinet médical', 'soin', 6), dentist=('coeur', 'Dentiste', 'soin', 7), hospital=('hopital', 'Hôpital', 'soin', 2), clinic=('hopital', 'Clinique', 'soin', 3), laboratory=('coeur', "Laboratoire d'analyses", 'soin', 6), veterinary=('coeur', 'Vétérinaire', 'soin', 6), optician=('lunettes', 'Opticien', 'soin', 7), hearing_aids=('coeur', 'Audioprothésiste', 'soin', 8), medical_supply=('coeur', 'Matériel médical', 'soin', 8), physiotherapist=('coeur', 'Kinésithérapeute', 'soin', 8), nursing_home=('coeur', 'Maison de retraite', 'soin', 6),
 bank=('billet', 'Banque', 'service', 6), atm=('billet', 'Distributeur de billets', 'service', 8), post_office=('lettre', 'Bureau de poste', 'service', 4), police=('blason', 'Police', 'service', 3), fire_station=('blason', 'Pompiers', 'service', 3), townhall=('mairie', 'Mairie', 'service', 1), courthouse=('blason', 'Tribunal', 'service', 4), government=('blason', 'Administration', 'service', 6), community_centre=('blason', 'Maison de quartier', 'service', 6), social_facility=('blason', 'Action sociale', 'service', 8),
 hairdresser=('ciseaux', 'Coiffeur', 'boutique', 7), beauty=('ciseaux', 'Institut de beauté', 'boutique', 7), massage=('ciseaux', 'Massage', 'boutique', 8), cosmetics=('sac', 'Cosmétiques', 'boutique', 7), perfumery=('sac', 'Parfumerie', 'boutique', 7), clothes=('sac', 'Vêtements', 'boutique', 7), shoes=('sac', 'Chaussures', 'boutique', 7), jewelry=('sac', 'Bijouterie', 'boutique', 7), florist=('fleur', 'Fleuriste', 'boutique', 6), books=('livre', 'Librairie', 'boutique', 6), newsagent=('livre', 'Presse', 'boutique', 7), stationery=('livre', 'Papeterie', 'boutique', 7), toys=('sac', 'Jouets', 'boutique', 7), gift=('sac', 'Cadeaux', 'boutique', 7), sports=('sac', 'Articles de sport', 'boutique', 7), furniture=('sac', 'Meubles', 'boutique', 7), interior_decoration=('sac', 'Décoration', 'boutique', 7), hardware=('outil', 'Quincaillerie', 'boutique', 7), doityourself=('outil', 'Bricolage', 'boutique', 5), garden_centre=('fleur', 'Jardinerie', 'boutique', 6), kitchen=('sac', 'Cuisines', 'boutique', 8), electronics=('sac', 'Électronique', 'boutique', 7), computer=('sac', 'Informatique', 'boutique', 7), mobile_phone=('sac', 'Téléphonie', 'boutique', 7), pet=('sac', 'Animalerie', 'boutique', 7), tobacco=('sac', 'Tabac', 'boutique', 7), laundry=('ciseaux', 'Laverie', 'boutique', 7), dry_cleaning=('ciseaux', 'Pressing', 'boutique', 7), tailor=('ciseaux', 'Retouches', 'boutique', 8), shoemaker=('outil', 'Cordonnerie', 'boutique', 8), locksmith=('outil', 'Serrurerie', 'boutique', 8), photo=('sac', 'Photo', 'boutique', 8), music=('sac', 'Musique', 'boutique', 8), second_hand=('sac', "Dépôt-vente", 'boutique', 8), 
 estate_agent=('bureau', 'Agence immobilière', 'bureau', 8), insurance=('bureau', 'Assurances', 'bureau', 8), travel_agency=('bureau', 'Agence de voyages', 'bureau', 8), lawyer=('bureau', 'Avocat', 'bureau', 8), notary=('bureau', 'Notaire', 'bureau', 8), funeral_directors=('bureau', 'Pompes funèbres', 'bureau', 8), driving_school=('volant', 'Auto-école', 'bureau', 8), coworking=('bureau', 'Espace de travail', 'bureau', 7),
 fuel=('pompe', 'Station-service', 'mobilite', 3), car_repair=('outil', 'Garage automobile', 'mobilite', 7), car=('volant', 'Concession automobile', 'mobilite', 7), motorcycle=('volant', 'Motos', 'mobilite', 8), car_parts=('outil', 'Pièces auto', 'mobilite', 8), tyres=('outil', 'Pneus', 'mobilite', 8), car_wash=('pompe', 'Lavage auto', 'mobilite', 7), car_rental=('volant', 'Location de voitures', 'mobilite', 7), bicycle=('velo', 'Magasin de vélos', 'mobilite', 6),
 library=('livre', 'Bibliothèque', 'culture', 4), public_bookcase=('livre', 'Boîte à livres', 'culture', 8), cinema=('ecran', 'Cinéma', 'culture', 3), theatre=('ecran', 'Théâtre', 'culture', 3), museum=('ecran', 'Musée', 'culture', 3), arts_centre=('ecran', 'Centre culturel', 'culture', 4), fountain=('eau', 'Fontaine', 'culture', 8), memorial=('monument', 'Mémorial', 'culture', 7), monument=('monument', 'Monument', 'culture', 6), castle=('monument', 'Château', 'culture', 4),
 sports_centre=('sport', 'Centre sportif', 'loisir', 5), swimming_pool=('eau', 'Piscine', 'loisir', 4), stadium=('sport', 'Stade', 'loisir', 4), fitness_station=('sport', 'Parcours sportif', 'loisir', 8), fitness_centre=('sport', 'Salle de sport', 'loisir', 6), playground=('jeu', 'Aire de jeux', 'loisir', 7), hotel=('lit', 'Hôtel', 'service', 4), guest_house=('lit', "Chambres d'hôtes", 'service', 6), hostel=('lit', 'Auberge', 'service', 6), camp_site=('lit', 'Camping', 'service', 4))
osm = json.load(open(os.path.join(BRUT, 'osm.json'))); zai, eqt = couche('zai'), couche('eqt')
def propre(s): return re.sub(r'\s+', ' ', (s or '').replace('’', "'")).strip()
def cle(s): return re.sub(r'[^a-z0-9]', '', unicodedata.normalize('NFD', s.lower()).encode('ascii', 'ignore').decode())
L, vus = [], {}
def ajoute(x, y, nom, ic, lib, gr, rang, **k):
    c = (cle(nom), ic); 
    for q in vus.get(c, []):
        if math.hypot(q['x'] - x, q['y'] - y) < (45 if nom else 14): 
            for a, b in k.items(): q.setdefault(a, b) if b else None
            return q
    d = dict(x=round(x, 1), y=round(y, 1), nom=nom, ic=ic, lib=lib, gr=gr, rang=rang, **{a: b for a, b in k.items() if b}); L.append(d); vus.setdefault(c, []).append(d); return d
def centre(g):
    if g[0] == 'A':
        q = max((Polygon(p[0]).buffer(0) for p in g[1]), key=lambda q: q.area); c = q.representative_point() if not q.contains(q.centroid) else q.centroid; return c.x, c.y
    P = g[1] if g[0] == 'P' else g[1][0]; return P[len(P) // 2]
EC = {'Lycée': ('ecole', 'Lycée', 'ecole', 3), 'Collège': ('ecole', 'Collège', 'ecole', 4), 'Enseignement primaire': ('ecole', 'École', 'ecole', 5), 'Université': ('ecole', 'Université', 'ecole', 3), 'Enseignement supérieur': ('ecole', 'Enseignement supérieur', 'ecole', 5), "Autre établissement d'enseignement": ('ecole', 'Formation', 'ecole', 7)}
CU = {'Eglise': 'Église', 'Chapelle': 'Chapelle', 'Temple protestant': 'Temple protestant'}
egl_osm = [(r, local(r[4], r[3])) for r in osm if r[0] == 'historic' and r[2] == 'place_of_worship' and r[1]]
for z in zai:
    if not z['geom']: continue
    n, nd = z['nature'], z['nature_detaillee']; nom = propre(z['toponyme'] or z['nom_commercial']); x, y = centre(z['geom']); t = None
    if n in EC: t = EC[n]
    elif n == 'Mairie': t = ('mairie', 'Mairie annexe', 'service', 5) if re.search('Relais|Annexe', nom, re.I) else ('mairie', 'Mairie', 'service', 1)
    elif n in ('Culte chrétien', 'Culte israélite', 'Culte musulman', 'Culte divers'):
        lib = CU.get(nd) or {'Culte israélite': 'Synagogue', 'Culte musulman': 'Mosquée'}.get(n, 'Lieu de culte'); t = ('culte', lib, 'culture', 3 if lib == 'Église' else 5)
        if not nom:
            p = sorted((math.hypot(q[0] - x, q[1] - y), r[1]) for r, q in egl_osm)
            nom = propre(p[0][1]) if p and p[0][0] < 60 else lib
    elif n == 'Hôpital' or n == 'Etablissement hospitalier': t = ('hopital', 'Hôpital' if n == 'Hôpital' else 'Établissement de santé', 'soin', 2 if n == 'Hôpital' else 5)
    elif n == 'Maison de retraite': t = ('coeur', 'Maison de retraite', 'soin', 7)
    elif n in ('Police', 'Gendarmerie'): t = ('blason', nd or 'Police', 'service', 3)
    elif n == 'Caserne de pompiers': t = ('blason', 'Pompiers', 'service', 3)
    elif n == 'Palais de justice': t = ('blason', 'Tribunal', 'service', 4)
    elif n == 'Poste': t = ('lettre', 'Bureau de poste', 'service', 4)
    elif n in ('Musée', 'Salle de spectacle ou conférence'): t = ('ecran', 'Musée' if n == 'Musée' else nd or 'Salle de spectacle', 'culture', 3)
    elif n == 'Centre de documentation': t = ('livre', nd or 'Bibliothèque', 'culture', 4)
    elif n == 'Monument' or nd == 'Ancienne abbaye': t = ('monument', nd or 'Monument', 'culture', 7)
    elif n in ('Stade',): t = ('sport', 'Stade', 'loisir', 3)
    elif n == 'Piscine': t = ('eau', 'Piscine', 'loisir', 4)
    elif n in ('Complexe sportif couvert', 'Autre équipement sportif', 'Sports nautiques', 'Sports en eaux vives', 'Centre équestre'): t = ('sport', nd or {'Complexe sportif couvert': 'Gymnase', 'Centre équestre': 'Centre équestre', 'Sports nautiques': 'Base nautique'}.get(n, 'Équipement sportif'), 'loisir', 5)
    elif n == 'Marché': t = ('etal', 'Marché', 'achat', 3)
    elif n == 'Divers commercial': t = ('sac', nd or 'Centre commercial', 'achat', 3)
    elif n == 'Espace public' and nd in ('Parc', 'Square'): t = ('arbre', nd, 'vert', 4 if nd == 'Parc' else 5)
    elif n == 'Aire de détente': continue
    elif n == 'Divers public ou administratif': t = ('blason', nd or 'Service public', 'service', 5)
    elif n == 'Science': t = ('monument', nd or 'Science', 'culture', 5)
    if not t: continue
    if not nom: nom = t[1]
    if n == 'Marché' and nom == 'Marché': nom = 'Marché couvert'
    ajoute(x, y, nom, *t, off=1)
for e in eqt:
    if not e['geom']: continue
    x, y = centre(e['geom']); nom = propre(e['toponyme'])
    if e['nature'] == 'Gare voyageurs uniquement' and e['etat_de_l_objet'] != 'En service': continue
    elif e['nature'] == 'Gare voyageurs uniquement': ajoute(x, y, nom, 'train', 'Gare RER', 'transport', 1, off=1)
    elif e['nature'] == 'Station de métro': ouvert = e['etat_de_l_objet'] == 'En service'; ajoute(x, y, nom, 'metro', 'Station de métro' if ouvert else 'Station de métro, pas encore ouverte', 'transport', 2 if ouvert else 6, off=1)
    elif e['nature'] == 'Port' and nom: ajoute(x, y, nom, 'bateau', e['nature_detaillee'] or 'Port', 'transport', 4, off=1)
    elif e['nature'] == 'Parking' and (nom or e['nature_detaillee']): ajoute(x, y, nom or e['nature_detaillee'], 'parking', e['nature_detaillee'] or 'Parking', 'mobilite', 5)
for c in couche('cim'):
    x, y = centre(c['geom']); ajoute(x, y, propre(c['toponyme']) or 'Cimetière', 'stele', 'Cimetière militaire' if 'ilitaire' in c['nature'] else 'Cimetière', 'culture', 4 if c['toponyme'] else 6, off=1)
nc = 0
for s, nom, typ, la, lo, hor, pmr, marque, com, plus, nb, grat in osm:
    x, y = local(lo, la); nom = propre(nom)
    if s == 'parking-area':
        n = int(float(nb)) if str(nb).replace('.', '').isdigit() else 0
        if n >= 25 or nom: ajoute(x, y, nom or 'Parking', 'parking', 'Parking', 'mobilite', 5 if n >= 60 else 7, nb=n)
        continue
    if s == 'bicycle-parking': ajoute(x, y, '', 'velo', 'Stationnement vélo', 'mobilite', 9, nb=int(float(nb)) if str(nb).replace('.', '').isdigit() else 0); continue
    if s == 'charging-station': ajoute(x, y, nom or 'Bornes de recharge', 'borne', 'Recharge électrique', 'mobilite', 7); continue
    if s == 'defibrillator': ajoute(x, y, '', 'coeur', 'Défibrillateur', 'soin', 9); continue
    if s == 'drinking-water': ajoute(x, y, '', 'eau', "Point d'eau potable", 'loisir', 9); continue
    if s == 'playground': ajoute(x, y, nom or 'Aire de jeux', 'jeu', 'Aire de jeux', 'loisir', 7); continue
    if s == 'cinema': typ = 'cinema'
    if s == 'library' and typ != 'public_bookcase': typ = 'library'
    if s in ('historic',) and typ in ('tomb', 'place_of_worship', 'yes', ''): continue
    if s == 'sport-facility' and typ in ('pitch', 'track', 'recreation_ground'): continue
    t = O.get(typ)
    if not t:
        if s != 'shop-craft-office' or not nom: continue
        t = ('sac', 'Commerce', 'boutique', 8); nc += 1
    if not nom and t[0] in ('blason', 'monument'): continue
    if typ == 'swimming_pool' and not nom: continue   # bassins prives
    if typ == 'car_wash': t = ('volant', 'Lavage auto', 'mobilite', 8)
    # meme lieu deja connu (nom semblable, ou etablissement unique de ce type tout pres) : on complete ses horaires, sinon on garde les deux
    k = cle(nom); d = next((q for q in L if q.get('off') and q['ic'] == t[0] and math.hypot(q['x'] - x, q['y'] - y) < 70 and ((k and (k in cle(q['nom']) or cle(q['nom']) in k)) or (t[0] in ('mairie', 'lettre') and math.hypot(q['x'] - x, q['y'] - y) < 40))), None)
    if d:
        if hor: d.setdefault('hor', hor)
        continue
    ajoute(x, y, nom or marque or t[1], *t, hor=hor, pmr={'yes': 1, 'limited': 2}.get(pmr), cui=plus if typ in ('restaurant', 'fast_food') else None)
ETAB = re.compile(r"\b(centre|contre|maison|p[ôo]le|clinique|h[ôo]pital|groupe|service|espace|point|p[ée]pini[èe]re|institut|cabinet (d'|de |des |du |infirmier|param[ée]dical|m[ée]dical$|dentaire d)|sami|pmi|cmp|santéa|relax|thaï|masseur)", re.I)
def anonyme(l): # un praticien installe seul est une personne : on garde son metier, pas son nom
    if l['nom'] and ((l['lib'] in ('Cabinet médical', 'Dentiste', 'Massage', 'Kinésithérapeute') and not ETAB.search(l['nom'])) or re.match(r'(Mme|Mr|Monsieur et Madame|Docteur|Dr) ', l['nom'])): l['nom'] = l['lib']
for l in L: # pictogrammes plus precis, noms plus clairs
    anonyme(l); l['nom'] = beau((l['nom'] or '').replace('Contre Médico', 'Centre Médico'))
    if l['ic'] == 'mairie' and not l.get('off'): # ces mairies d'OpenStreetMap doublent les vraies : annexes ou anciens batiments
        if 'ncienne' in l['nom']: l['ic'], l['lib'], l['gr'], l['rang'] = 'monument', 'Ancienne mairie', 'culture', 7
        else: l['nom'], l['lib'], l['rang'] = l['nom'] if l['nom'] != 'Mairie' else 'Mairie annexe', 'Mairie annexe', 6
    if l['ic'] == 'parking' and l['nom'] and not re.search('parking|parc relais', l['nom'], re.I): l['nom'] = 'Parking ' + l['nom']
    if l['ic'] == 'culte' and l['lib'] in ('Église', 'Chapelle', 'Cathédrale', 'Ancienne église'): l['ic'] = 'eglise'
    if l['ic'] == 'ecran' and l['gr'] == 'culture': l['ic'] = {'Cinéma': 'cine', 'Musée': 'musee'}.get(l['lib'], 'theatre')
    if l['ic'] == 'parking' and re.search('v[ée]lo', l['nom'] or '', re.I): l['ic'], l['lib'], l['rang'] = 'velo', 'Stationnement vélo', 8
    if l['ic'] == 'lettre' and (l['nom'] or '').startswith('Relais'): l['nom'], l['lib'], l['rang'] = 'Relais postal', 'Relais postal', 6
    if l['nom']: l['nom'] = re.sub(r'^Sep d', 'Section professionnelle d', l['nom'])
def doublon(a, b): # meme lieu releve deux fois a peu de distance
    d = math.hypot(a['x'] - b['x'], a['y'] - b['y']); return a['ic'] == b['ic'] and cle(a['nom']) == cle(b['nom']) and d < (150 if a['ic'] in ('eglise', 'parking', 'sac', 'ecole', 'billet', 'bureau') else 90) and not (a['nom'] == a['lib'] and d > 45)
G = collections.defaultdict(list)
for l in L:
    if l['nom']: G[cle(l['nom'])].append(l)
ote = set()
for v in G.values():
    v.sort(key=lambda l: (l['rang'], 0 if l.get('off') else 1, 0 if l.get('hor') else 1))
    for i, a in enumerate(v):
        if id(a) in ote: continue
        for b in v[i + 1:]:
            if doublon(a, b): ote.add(id(b)); [a.setdefault(k, x) for k, x in b.items()]
L = [l for l in L if id(l) not in ote and (l.get('hor') or '').strip(' "').lower() not in ('closed', 'off')]; print('doublons otes', len(ote)) # et les lieux fermes pour de bon
print(len(L), 'lieux |', collections.Counter(l['gr'] for l in L), '| types non traduits', nc)
stops = json.load(open(os.path.join(BRUT, 'stops.json'))); A = {}
for i, n, la, lo, mode, li in stops:
    if mode != 'Bus': continue
    x, y = local(lo, la); g = next((a for a in A.values() if a['nom'] == n and math.hypot(a['x'] - x, a['y'] - y) < 9), None)
    if g: g['li'] = sorted(set(g['li']) | set(li)); continue
    A[i] = dict(x=round(x, 1), y=round(y, 1), nom=propre(n), li=sorted(set(li)))
A = list(A.values())
for x in A:
    x['nom'] = x['nom'].replace(' de Le ', ' du ').replace(' de Les ', ' des ')
pass; print('arrets de bus', len(A))
json.dump(dict(lieux=L, arrets=A), open(os.path.join(BRUT, '_lieux.json'), 'w'), ensure_ascii=False)
# ---- Index de recherche ----
ban = couche('ban'); COM = sorted({b['nom_commune'] for b in ban}, key=lambda c: (c != 'Saint-Maur-des-Fossés', c)); V = {}
sys.path.insert(0, ICI)
for b in ban:
    n = NOM(propre(b['nom_voie']))
    V.setdefault((n, b['nom_commune'], b['code_postal']), []).append((int(b['numero'] or 0), re.sub(r'\s', '', (b['rep'] or '').lower()), *b['geom'][1][0], 1 if b['type_position'] == 'entrée' else 0))
reps = sorted({r[1] for v in V.values() for r in v}); voies, num, rep, vx, vy = [], [], [], [], []
for (n, c, cp), v in sorted(V.items(), key=lambda k: (COM.index(k[0][1]), k[0][0])):
    v = sorted(v, key=lambda r: (r[0], r[1])); voies.append([n, COM.index(c), cp, len(num), len(v)])
    for a, r, x, y, _ in v: num.append(min(a, 65535)); rep.append(reps.index(r)); vx.append(round(x * 10)); vy.append(round(y * 10))
# rues sans aucune adresse numerotee : trouvables quand meme, au milieu de leur plus long troncon
from noms import cle as clen
COMP = [(c['nom_officiel'] if 'nom_officiel' in c else c.get('toponyme') or c.get('nom'), Polygon(p[0]).buffer(0)) for c in couche('com') for p in c['geom'][1]]; ici = {(clen(v[0]), v[1]) for v in voies}; T = {}
from shapely.geometry import LineString
for r in json.load(open(os.path.join(BRUT, '_rues.json')))['rues']:
    if not r['nom']: continue
    g = LineString(r['P']); q = g.interpolate(.5, normalized=True); c = next((n for n, z in COMP if z.contains(q)), None)
    if c in COM and (clen(r['nom']), COM.index(c)) not in ici: a = T.setdefault((r['nom'], COM.index(c)), []); a.append((g.length, q.x, q.y))
sans = sorted([n, c, round(max(v)[1], 1), round(max(v)[2], 1)] for (n, c), v in T.items() if sum(x[0] for x in v) > 12); print('rues sans numero ajoutees', len(sans), sans[:4])
# quartiers et communes : sur la carte et dans la recherche
COMM, QU, CM = {c['nom_officiel'] for c in couche('com')}, [], []
from shapely.geometry import box; from shapely.ops import unary_union; import shapely; EMP = box(*EMPRISE)
for z in couche('hab'):
    if (z['nature'] == 'Quartier' and z['nature_detaillee'] != 'Résidence') or z['nature'] == 'Lieu-dit habité':
        n = propre(z['toponyme']); x, y = centre(z['geom'])
        if n and EMP.contains(Point(x, y)) and n not in COMM: n = n[0].upper() + n[1:]; QU.append([n, round(x, 1), round(y, 1), int(z['importance'] or 5), next((c for c, q in COMP if q.contains(Point(x, y))), '')])
SMP = unary_union([q for c, q in COMP if c == 'Saint-Maur-des-Fossés'])
for c in sorted(COMM):
    q = unary_union([p for n, p in COMP if n == c]).intersection(EMP.buffer(-150))
    if q.is_empty or q.area < 250000: continue
    if c == 'Saint-Maur-des-Fossés': p = local(2.4935, 48.7990)
    else: q = q.difference(SMP.buffer(150)); q = max(getattr(q, 'geoms', [q]), key=lambda g: g.area); p = shapely.maximum_inscribed_circle(q).coords[0]
    CM.append([c, round(p[0], 1), round(p[1], 1)])
json.dump(dict(quartiers=QU, communes=CM), open(os.path.join(BRUT, '_quartiers.json'), 'w'), ensure_ascii=False); print('quartiers', len(QU), 'communes', len(CM))
arr = [dict(a, ic='bus', lib='Arrêt de bus', gr='transport', rang=8) for a in A]
ct = lambda l: [l['nom'], l['ic'], l['lib'], l['gr'], l.get('hor', ''), l.get('pmr', 0), l.get('cui') or '', l.get('nb', 0), l.get('li', 0)]
tous = L + arr
ecrire(os.path.join(SORTIE, 'recherche.bin'), dict(communes=COM, reps=reps, voies=voies, sansnum=sans, quartiers=QU, centres=CM, lieux=[ct(l) for l in tous]), dict(num=np.array(num, np.uint16), rep=np.array(rep, np.uint8), vx=np.array(vx, np.int32), vy=np.array(vy, np.int32), lx=np.array([round(l['x'] * 10) for l in tous], np.int32), ly=np.array([round(l['y'] * 10) for l in tous], np.int32), rang=np.array([l['rang'] for l in tous], np.uint8)))
print('voies', len(voies), 'numeros', len(num))
