"""UW Tacoma and UW Bothell: streets, paths, bridges, stairs, buildings, trees and furniture from OpenStreetMap, set on lidar ground.
Building heights, roof steps, bridge decks, water and tree crowns are all read from the lidar; open ground the map leaves blank is read from the aerial photograph.
Writes the same kind of 128 m chunks as the rest of the map, each campus in a far corner of the world that nothing else uses.

usage: python tools/make_campus.py <dir> tacoma|bothell   after tools/fetch_campus.py; needs <dir>/<name>/osm.json (Overpass, "out geom")"""
import sys, json, math, os, re, struct
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
from shapely.geometry import Polygon, LineString, Point, box
from shapely.ops import unary_union, polygonize
from shapely.prepared import prep
from shapely.strtree import STRtree
from shapely import contains_xy, make_valid

NAME = sys.argv[2]; D = os.path.join(sys.argv[1], NAME); OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'data'); LAKE = 4.98
# where it is, the chunk its middle sits on, what is taken off the surveyed heights, and the first building number
LAT, LON, CX, CZ, BASE, ID = dict(tacoma=(47.24475, -122.4375, 235, 235, 1.0 - LAKE, 300000), bothell=(47.7600, -122.1908, -235, 235, 0., 320000))[NAME]
# Buildings that src/world/sites names, in this order: the first gets number ID + 1. New ones go on the end.
KEY = dict(tacoma=[48755967, 30679649, 30679648, 30679650, 30679662, 30679652, 30679653, 30679760, 425975155, 425975151, 425975152, 425975149, 425975154, 30679643, 1462897012, 221674583, 221674585, 221674584, 489642207, 1110425715, 32506353, 30679761, 32506396, 836918183, 48754907, 24656605, 24656596, 24656997, 30679724, 30679729, 32487966, 1031726606, 32487766],
           bothell=[651890350, 651889801, 651889805, 1200738159, 256669460, 41656214, 55565074, 14632177, 1098430373, 651890195, 651889827, 629114820, 651889815, 169520366, 172100108, 1387103922, 1387103923, 1298764122, 653704139, 651890094, 651890088, 1097411961, 651890193, 651890196, 1236760418])[NAME]
# what else people call them, and places without a roof, in metres from the middle
ALIAS = dict(tacoma={1: ['Tioga', 'TLB', 'Library'], 3: ['Library', 'SNO'], 4: ['Science Building'], 10: ['WCG', 'Bookstore'], 13: ['GWP', 'Admissions'], 20: ['Business', 'Engineering'], 21: ['UWY', 'Gym', 'Student Center'], 25: ['The Swiss']}, bothell={1: ['UW1', 'UWB1'], 2: ['UW2', 'Commons'], 3: ['DISC'], 4: ['INV', 'STEM4'], 5: ['Library', 'LB1'], 6: ['LB2'], 11: ['ARC', 'Gym'], 12: ['NCEC'], 13: ['Greenhouse', 'Conservatory']})[NAME]
SPOTS = dict(tacoma=[('Grand Staircase', -36, -26), ('Prairie Line Trail', -20, 60), ('Pacific Avenue', 52, -40), ('Tollefson Plaza', 70, -250), ('Bridge of Glass', 185, -150), ('Thea Foss Waterway', 300, -160)], bothell=[('Promenade', -60, -50), ('Crescent Path', -35, 85), ('North Creek Wetlands', 170, 40), ('Sports Field', 110, -40), ('Campus Way', -170, 60)])[NAME]
CH, N = 128, 5; X0 = Z0 = -N; X1 = Z1 = N; HALF = 704
KY = 111190.; KX = KY * math.cos(math.radians(LAT)); OX, OZ = CX * CH, CZ * CH
loc = lambda la, lo: ((lo - LON) * KX, -(la - LAT) * KY)
hsh = lambda i: (int(i) * 2654435761 >> 7) & 0xffff
num = lambda v, d=None: float(re.match(r'[\d.]+', str(v)).group()) if v and re.match(r'[\d.]+', str(v)) else d
R1 = lambda v: round(float(v), 1); R2 = lambda v: round(float(v), 2)


class Tiles:
    """A mosaic of web map tiles that can be read at any local position."""
    def __init__(s, kind, z):
        L = [tuple(map(int, re.findall(r'\d+', f))) for f in os.listdir(f'{D}/t') if f.startswith(f'{kind}_{z}_')]; xs, ys = [l[1] for l in L], [l[2] for l in L]; s.x, s.y, s.n = min(xs), min(ys), 2 ** z
        a = np.zeros(((max(ys) - s.y + 1) * 256, (max(xs) - s.x + 1) * 256, 3), np.uint8)
        for _, x, y in L: a[(y - s.y) * 256:(y - s.y + 1) * 256, (x - s.x) * 256:(x - s.x + 1) * 256] = np.array(Image.open(f'{D}/t/{kind}_{z}_{x}_{y}.' + ('jpg' if kind == 'i' else 'png')).convert('RGB'))
        s.a = a.astype(np.float64); s.c = s.a if kind == 'i' else (s.a[:, :, 0] * 256 + s.a[:, :, 1] + s.a[:, :, 2] / 256 - 32768)[:, :, None]

    def at(s, x, z, order=1):
        la, lo = LAT - z / KY, LON + x / KX; u = ((lo + 180) / 360 * s.n - s.x) * 256 - .5; v = ((1 - np.arcsinh(np.tan(np.radians(la))) / math.pi) / 2 * s.n - s.y) * 256 - .5
        return np.stack([ndi.map_coordinates(s.c[:, :, k], [v, u], order=order, mode='nearest') for k in range(s.c.shape[2])], -1)


def grid(x0, z0, w, h, c): return np.meshgrid(x0 + (np.arange(w) + .5) * c, z0 + (np.arange(h) + .5) * c)


def shapes(m, x0, z0, c, least, soft):
    """Turns a mask into polygons with softened edges."""
    out = []
    for j in range(m.shape[0]):
        r = np.flatnonzero(np.diff(np.concatenate([[0], m[j].astype(np.int8), [0]])))
        out += [box(x0 + a * c, z0 + j * c - .01, x0 + b * c, z0 + (j + 1) * c + .01) for a, b in zip(r[::2], r[1::2])]
    u = unary_union(out).buffer(c * soft).buffer(-c * soft * 2).buffer(c * soft).simplify(c * .55)
    return [Polygon(q.exterior, [h for h in q.interiors if Polygon(h).area > least]) for q in polys(u) if q.area > least]


polys = lambda g: [] if g is None or g.is_empty else [g] if g.geom_type == 'Polygon' else [q for q in getattr(g, 'geoms', []) if q.geom_type == 'Polygon']
bx0, bz0, bx1, bz1 = X0 * CH, Z0 * CH, X1 * CH, Z1 * CH; AREA = box(bx0, bz0, bx1, bz1)

# ---------------- map data
E = json.load(open(f'{D}/osm.json', encoding='utf8'))['elements']
line = lambda e: [loc(p['lat'], p['lon']) for p in e['geometry'] if p]


def poly(e):
    if e['type'] == 'way': g = line(e); return make_valid(Polygon(g)).buffer(0) if len(g) > 3 and g[0] == g[-1] else None
    o, i = [[LineString(line(m)) for m in e.get('members', []) if m.get('geometry') and len(m['geometry']) > 1 and m.get('role') == r] for r in ('outer', 'inner')]
    if not o: return None
    P = unary_union(list(polygonize(unary_union(o)))); H = unary_union(list(polygonize(unary_union(i)))) if i else None
    return P.difference(H).buffer(0) if H is not None and not H.is_empty else P.buffer(0)


W_ = {'motorway': 11, 'motorway_link': 6, 'trunk': 11, 'trunk_link': 6, 'primary': 14, 'primary_link': 6, 'secondary': 12, 'secondary_link': 6, 'tertiary': 10.5, 'tertiary_link': 6, 'residential': 8.6, 'unclassified': 7.5, 'service': 5, 'footway': 2.4, 'cycleway': 3.4, 'path': 1.6, 'track': 3, 'pedestrian': 4.5, 'steps': 2.6}; FOOT = ('footway', 'path', 'steps', 'pedestrian', 'cycleway')
CLS = lambda h: {'motorway': 'mot', 'motorway_link': 'mot', 'trunk': 'pri', 'trunk_link': 'pri'}.get(h, h[:3])


def surf(t, d):
    s = t.get('surface', ''); return 'A' if s == 'asphalt' else 'B' if s in ('paving_stones', 'bricks', 'brick', 'sett', 'unhewn_cobblestone', 'cobblestone') else 'G' if s in ('gravel', 'fine_gravel', 'compacted') else 'D' if s in ('dirt', 'ground', 'unpaved') else 'C' if s in ('wood', 'metal', 'concrete', 'paved', 'concrete:plates') else d


def akind(t):
    s, l, u, n, a = (t.get(k) for k in ('surface', 'leisure', 'landuse', 'natural', 'amenity'))
    if a == 'parking' and t.get('parking') not in ('multi-storey', 'underground', 'rooftop', 'street_side'): return 'P'
    if l == 'pitch': return {'artificial_turf': 'T', 'grass': 'L', 'tartan': 'R', 'clay': 'D'}.get(s) or {'tennis': 'N', 'basketball': 'N', 'american_football': 'T', 'soccer': 'T', 'baseball': 'T'}.get(t.get('sport', '').split(';')[0], 'N')
    if l == 'track': return 'R'
    if l == 'outdoor_seating' or t.get('railway') == 'platform': return 'C'
    if l == 'playground' or n in ('sand', 'beach'): return 'D'
    if u in ('forest',) or n in ('wood', 'wetland'): return 'W'
    if u == 'grass' or l in ('park', 'garden'): return 'L'
    if u == 'flowerbed' or n in ('scrub',) or t.get('man_made') == 'planter': return 'S'


B, roads, areas, rails, walls, piers, roofs, pts_, rows = [], [], [], [], [], [], [], [], []
for e in E:
    t = e.get('tags', {}); hw = t.get('highway')
    if e['type'] == 'node':
        if 'lat' in e: pts_.append((*loc(e['lat'], e['lon']), t))
        continue
    if 'geometry' not in e and 'members' not in e: continue
    if t.get('building', 'no') != 'no':
        for P in polys(poly(e)):
            P = P.simplify(.12)
            if P.geom_type != 'Polygon' or P.area < 12 or not AREA.buffer(-3).contains(P): continue
            if t['building'] in ('roof', 'canopy') or 'kybridge' in t.get('name', '') or t['building'] == 'bridge': roofs.append((P, t)); continue
            B.append(dict(P=P, t=t, n=t.get('name', ''), id=e['id']))
    elif hw in W_ and e['type'] == 'way' and t.get('tunnel') != 'yes' and not (hw == 'service' and t.get('layer', '0')[0] == '-'):
        g = line(e)
        if len(g) < 2: continue
        if (t.get('area') == 'yes' or hw == 'pedestrian') and g[0] == g[-1] and len(g) > 3: areas.append((surf(t, 'B' if hw == 'pedestrian' else 'C'), Polygon(g).buffer(0), t)); continue
        la = num(t.get('lanes'), 0); wd = num(t.get('width')) or (max(la * 3.4 + (2.4 if hw in ('residential', 'tertiary', 'secondary') else 1), W_[hw] * .62) if la else W_[hw]); sv = t.get('service'); foot = hw in FOOT
        wd = 6 if sv == 'parking_aisle' else 3.6 if sv == 'driveway' else 3 if t.get('footway') == 'crossing' else wd
        if t.get('name') == 'Promenade' and hw == 'footway': wd = max(wd, 5.5)
        roads.append(dict(g=g, k=surf(t, 'C' if foot and hw != 'cycleway' else 'A'), c=CLS(hw), w=round(min(wd, 22), 1), o=t.get('oneway') == 'yes' or hw in ('motorway', 'motorway_link'), la=int(la or (1 if t.get('oneway') == 'yes' else 2)), x=t.get('footway') == 'crossing', sv=sv and sv[:3], foot=foot, up=t.get('bridge', 'no') not in ('no', 'boardwalk'), board=t.get('bridge') == 'boardwalk', n=t.get('name', ''), t=t))
    elif t.get('railway') in ('rail', 'tram', 'disused', 'abandoned', 'light_rail') and e['type'] == 'way': rails.append((t['railway'], line(e), t.get('bridge') == 'yes'))
    elif t.get('barrier') in ('fence', 'wall', 'retaining_wall', 'hedge') and e['type'] == 'way': walls.append(('wall' if 'wall' in t['barrier'] else t['barrier'], num(t.get('height'), 1.1 if 'wall' in t['barrier'] else 1.3), line(e)))
    elif t.get('man_made') == 'pier' and e['type'] == 'way': piers.append((line(e), num(t.get('width'), 2.4)))
    elif t.get('natural') == 'tree_row': rows.append(line(e))
    else:
        k = akind(t); P = poly(e) if k else None
        if P is not None and not P.is_empty: areas.append((k, P, t))
seen = STRtree([b['P'] for b in B]); drop = set()                              # parts drawn on top of a whole building
for i, b in enumerate(B):
    for j in seen.query(b['P']):
        if j != i and j not in drop and i not in drop and b['P'].intersection(B[j]['P']).area > .6 * min(b['P'].area, B[j]['P'].area): drop.add(i if (b['P'].area < B[j]['P'].area and b['id'] not in KEY) or B[j]['id'] in KEY else int(j))
B = [b for i, b in enumerate(B) if i not in drop]; print('buildings', len(B), 'roads', len(roads), 'areas', len(areas))

# ---------------- ground: 2 m from the lidar, 64 m over the hills around it
Q = np.load(f'{D}/lidar.npz'); g1, top1 = Q['g'].astype(np.float64), Q['top'].astype(np.float64); W = 2 * HALF; lx, lz = grid(-HALF, -HALF, W, W, 1)
inB = np.zeros((W, W), bool)
for b in B:
    a, c, d, f = b['P'].bounds; i0, i1, j0, j1 = int(a) + HALF - 1, int(d) + HALF + 2, int(c) + HALF - 1, int(f) + HALF + 2; b['cells'] = (slice(max(j0, 0), j1), slice(max(i0, 0), i1)); inB[b['cells']] |= contains_xy(b['P'], lx[b['cells']], lz[b['cells']])
bad = (g1 > 8e8) | inB; idx = ndi.distance_transform_edt(bad, return_distances=False, return_indices=True); g1 = g1[tuple(idx)]; sm = ndi.gaussian_filter(g1, 3); g1 = np.where(ndi.binary_dilation(bad, iterations=2), ndi.gaussian_filter(g1, 2.2), g1); top1 = np.where(top1 < -8e8, g1, top1)
water = []
if NAME == 'tacoma':                                                            # the Thea Foss Waterway, tidal: everything below the high tide line that joins up
    m = ndi.binary_opening(sm < .55, iterations=3); lab, n = ndi.label(m); big = [i for i in range(1, n + 1) if (lab == i).sum() > 4000]; m = np.isin(lab, big); d = ndi.distance_transform_edt(m); g1 = np.where(m, 1.0 - np.minimum(.5 + d * .45, 5.5), g1); water = [(LAKE, p) for p in shapes(m[::2, ::2], -HALF, -HALF, 2, 400, 1)]
else:                                                                           # North Creek and its ponds
    m = ndi.binary_closing(Q['wet'] > 0, iterations=3); lab, n = ndi.label(m)
    for i in range(1, n + 1):
        q = lab == i
        if q.sum() < 90: continue
        y = float(np.percentile(g1[q], 40)); d = ndi.distance_transform_edt(q); g1 = np.where(q, y - np.minimum(.25 + d * .2, 1.6), g1); water += [(y + .02 - BASE, p) for p in shapes(q, -HALF, -HALF, 1, 60, 1)]
print('water', [(round(y, 2), round(p.area)) for y, p in water][:12])
FC, WC = 2, 64; fw = fh = W // FC; fx0 = fz0 = -HALF; fine = ndi.gaussian_filter(g1, .8).reshape(fh, FC, fw, FC).mean((1, 3)) - BASE; WW = 312; wx0 = wz0 = -WW * WC // 2
wide = np.maximum(Tiles('d', 12).at(*grid(wx0, wz0, WW, WW, WC))[:, :, 0], -2) - BASE  # the tiles have deep holes in the sound
print('ground', fine.min(), fine.max(), 'hills', wide.min(), wide.max())


def ground(x, z): return float(ndi.map_coordinates(fine, [[(z - fz0) / FC - .5], [(x - fx0) / FC - .5]], order=1, mode='nearest')[0])


deckmap = ndi.percentile_filter(top1, 35, 5)                                    # the road surface of a bridge, without the cars and lamps on it


def deck(L):
    """Heights along a bridge: the lidar surface, smoothed, brought down to the ground at the ends that meet it."""
    n = max(1, round(L.length / 5)); P = [L.interpolate(i / n, normalized=True) for i in range(n + 1)]; y = np.array([deckmap[min(W - 1, max(0, int(p.y + HALF))), min(W - 1, max(0, int(p.x + HALF)))] for p in P]) - BASE; y = ndi.gaussian_filter1d(ndi.median_filter(y, 5, mode='nearest'), 1, mode='nearest') if n > 3 else y
    for a, b in ((0, 1), (-1, -1)):
        s = ground(P[a].x, P[a].y)
        if abs(y[a] - s) < 2.2:
            for k in range(min(4, n + 1)): i = a + b * k; y[i] += (s + .04 - y[a if k == 0 else i]) * (1 - k / 4) if k == 0 or abs(y[i] - s) < 2.5 else 0
    return P, y


fl = [LineString(r['g']) for r in roads]; foot = STRtree(fl); bt = STRtree([b['P'] for b in B]); names = []

# ---------------- buildings
RED = ['#8f4a3a', '#96503d', '#7d4234', '#9c5b45', '#8a4a3c']; HOUSE = ['#8fa0a6', '#c9c3b2', '#6d7f72', '#b9a488', '#7a5f52', '#dcd8cc', '#556573', '#a77b5d', '#e3dccb', '#b0b7b5']
# Finished after the lidar was flown, so the survey saw the ground they stand on: metres from ground to roof.
NEW = {1110425715: 13.2, 1462897012: 0, 1200738159: 17.4, 1097411961: 15.5, 1387103922: 20, 1387103923: 20, 1298764122: 20, 653704139: 9}


def style(n, t, A, f, h):
    k = t.get('building', 'yes'); l = n.lower(); g = lambda *q: any(a in l for a in q)
    if k in ('parking', 'garage', 'garages') and A > 500 or 'garage' in l: return 'garage', '#b3aea4'
    if k in ('house', 'detached', 'semidetached_house') or (k == 'yes' and A < 300): return 'house', HOUSE[h % 10]
    if k == 'greenhouse': return 'glass', '#c6d2d0'
    if k == 'church': return 'stone', '#b7a68a'
    if k in ('university', 'college', 'university;college'): return 'brickmod', RED[h % 5]
    if k in ('apartments', 'residential', 'hotel', 'dormitory'): return ('panel', HOUSE[h % 10]) if h % 3 else ('brick', RED[h % 5])
    if k in ('retail', 'commercial') or 'shop' in t or t.get('amenity') in ('restaurant', 'cafe', 'bank', 'fast_food', 'pub', 'bar'): return 'store', RED[h % 5]
    if k in ('industrial', 'warehouse', 'shed'): return ('industrial', '#9b9a92') if A > 160 else ('shed', '#8d8f8a')
    if NAME == 'tacoma' and A > 300: return ('brickold', RED[h % 5]) if h % 3 else ('store', '#a99c8a')
    return ('brick', RED[h % 5]) if h % 2 else ('brickmod', '#a87d66')


def axes(P):
    r = P.minimum_rotated_rectangle; q = list(r.exterior.coords); w, l = math.dist(q[0], q[1]), math.dist(q[1], q[2]); a = math.atan2(q[1][1] - q[0][1], q[1][0] - q[0][0])
    if l > w: w, l, a = l, w, math.atan2(q[2][1] - q[1][1], q[2][0] - q[1][0])
    return r, w, l, a


ring = lambda r, ox=OX, oz=OZ: [R2(v + o) for p in list(r.coords)[:-1] for v, o in zip(p, (ox, oz))]
B.sort(key=lambda b: (KEY.index(b['id']) if b['id'] in KEY else 999, b['id'])); nid = 1000; lost = set(KEY) - {b['id'] for b in B}; print('not in the map:', lost or 'none')
for b in B:
    P, t, n = b['P'], b['t'], b['n']; A = P.area; h = hsh(b['id']); k = t.get('building', 'yes'); gs = [ground(x, z) for x, z in P.exterior.segmentize(6).coords]; lo, hi = min(gs), max(gs)
    if b['id'] in KEY: no = ID + 1 + KEY.index(b['id'])
    else: nid += 1; no = ID + nid
    c = b['cells']; m = contains_xy(P.buffer(-1.4), lx[c], lz[c]); H = top1[c][m] - BASE - lo; lev = num(t.get('building:levels')); R = None
    if NEW.get(b['id']): ht = NEW[b['id']] + (hi - lo) * .5
    elif len(H) > 8 and np.median(H) > 2.2: R = H; ht = float(np.median(H))
    else: ht = (lev or (2 if A < 330 else 1)) * 3.4 + .8
    small = A < 330 and ht < 13; f = int(lev or max(1, round((ht - (hi - lo) * .5) / (2.9 if small or k in ('apartments', 'residential', 'hotel') else 4.1)))); s, col = style(n, t, A, f, h); r, w, l, a = axes(P); roof = {'t': 'f', 'u': []}; e = top = ht
    pit = R is not None and l < 26 and A / r.area > .72 and np.percentile(R, 97) - np.percentile(R, 12) > max(1.3, l * .13) and s not in ('garage', 'store', 'industrial')
    if s == 'house' and R is None: pit = True
    if pit and b['id'] not in KEY:
        top = float(np.percentile(R, 97)) if R is not None else ht + l * .3; e = max(2.4, top - max(1.2, min(l * .42, (top - (np.percentile(R, 10) if R is not None else ht)) * 1.15))); roof = {'t': 'g', 'r': [[round(v, 3) for v in (r.centroid.x + OX, r.centroid.y + OZ, w, l, a, top)] + [int(t.get('roof:shape') == 'hipped' or h % 4 == 0)]]}
    elif R is not None and A > 180:                                             # flat roof: the most common level, then whatever stands above it
        hst, ed = np.histogram(R, np.arange(R.min(), R.max() + .8, .7)); lv = ed[:-1] + .35
        if len(hst) > 2: big = [v for v, q in zip(lv, ndi.uniform_filter1d(hst.astype(float), 2)) if q > .1 * len(R)]; e = float(big[int(np.argmax([hst[int((v - ed[0]) / .7)] for v in big]))]) if big else ht; e = max(2.6, e)
        up = np.zeros(m.shape, bool); up[m] = R > e + 1.7; up = ndi.binary_opening(up, iterations=1); lab, q = ndi.label(up); ca, sa = math.cos(a), math.sin(a)
        for i in range(1, q + 1):
            u = lab == i
            if u.sum() < 16: continue
            x, z = lx[c][u], lz[c][u]; U, V = x * ca + z * sa, -x * sa + z * ca; u0, u1, v0, v1 = np.percentile(U, 2) - .5, np.percentile(U, 98) + .5, np.percentile(V, 2) - .5, np.percentile(V, 98) + .5; hh = float(np.percentile((top1[c] - BASE - lo)[u], 60))
            if hh - e > 14: continue
            C = Polygon([(p * ca - v * sa, p * sa + v * ca) for p, v in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))]).intersection(P.buffer(-.05))
            for C in polys(C):
                if C.area > 12: roof['u'].append(dict(p=ring(C.simplify(.2).exterior), y0=R2(e), y1=R2(hh)))
        top = max([e] + [u['y1'] for u in roof['u']])
    best = None; cs = list(P.exterior.coords); doors = []
    for u, v in zip(cs, cs[1:]):
        L = math.dist(u, v)
        if L < 2.4: continue
        mid = ((u[0] + v[0]) / 2, (u[1] + v[1]) / 2); Nn = ((v[1] - u[1]) / L, -(v[0] - u[0]) / L)
        if P.contains(Point(mid[0] + Nn[0] * .2, mid[1] + Nn[1] * .2)): Nn = (-Nn[0], -Nn[1])
        o = Point(mid[0] + Nn[0] * 2, mid[1] + Nn[1] * 2)
        if any(B[j]['P'].contains(o) for j in bt.query(o)): continue
        for x, z, q in pts_:                                                     # entrances the map knows
            if 'entrance' in q or 'door' in q:
                s_ = ((x - u[0]) * (v[0] - u[0]) + (z - u[1]) * (v[1] - u[1])) / L
                if -.2 < s_ < L + .2 and abs((x - u[0]) * Nn[0] + (z - u[1]) * Nn[1]) < .5: doors.append((int(q.get('entrance') == 'main'), x, z, *Nn))
        d = fl[foot.nearest(o)].distance(o) - min(L, 30) * .35 + abs(ground(*mid) - lo) * 1.1
        if best is None or d < best[0]: best = (d, mid[0], mid[1], *Nn)
    doors = sorted(doors, reverse=True)[:5] or ([(1, *best[1:])] if best else [])
    o = dict(i=no, p=ring(P.exterior), g=R2(lo), gm=R2(hi), e=R2(e), tp=R2(top), r=roof, s=s, c=col, rc='#4a504f' if roof['t'] == 'g' else '#b9bab6' if h % 3 else '#8c8a84', f=max(1, f))
    if P.interiors: o['h'] = [ring(q) for q in P.interiors if Polygon(q).area > 6]
    if doors: o['en'] = [[R2(d[1] + OX), R2(d[2] + OZ), round(d[3], 3), round(d[4], 3), int(i == 0)] for i, d in enumerate(doors)]
    if b['id'] in KEY: o['uw'] = 1
    if n: o['n'] = n
    b['o'] = o
    if n and not re.search(r'^Building [A-Z]|Apart', n): c_ = P.representative_point(); names.append(dict(n=re.sub(r'\s*\(.*\)$', '', n), x=R1(c_.x + OX), z=R1(c_.y + OZ), h=R1(lo + e), i=no, a=round(A), f=max(1, f), **(dict(en=o['en'][0][:2]) if doors else {}), **(dict(k=ALIAS[no - ID]) if no - ID in ALIAS else {})))

# ---------------- what the aerial photograph shows where the map says nothing: paving and hard ground against grass
PX = 1.6; pw, ph = int((bx1 - bx0) / PX), int((bz1 - bz0) / PX); im = Tiles('i', 16).at(*grid(bx0, bz0, pw, ph, PX)); im3 = Tiles('i', 16).at(*grid(bx0, bz0, 640, 640, 2)); r, g, b_ = (ndi.gaussian_filter(im3[:, :, k], 1) for k in range(3)); lum = r * .3 + g * .59 + b_ * .11
hard = (np.abs(r - b_) < 26) & (g - (r + b_) / 2 < 5) & (lum > 78) if NAME == 'tacoma' else (np.abs(r - b_) < 15) & (g - (r + b_) / 2 < 3) & (lum > 100); hard = ndi.binary_opening(hard, iterations=2); paved = shapes(hard, bx0, bz0, 2, 90, 1)
taken = unary_union([P.buffer(0) for k, P, t in areas if k in 'PTNRW' or t.get('leisure') == 'pitch'] + [p for _, p in water]); paved = [q for p in paved for q in polys(p.difference(taken)) if q.area > 60]; print('paved patches', len(paved))

# ---------------- trees: every crown the lidar saw that is not a building, bridge or wire
nd = ndi.gaussian_filter(np.where(inB, 0, top1 - g1), .9); solid = unary_union([b['P'].buffer(1.6) for b in B] + [P.buffer(2) for P, _ in roofs] + [l.buffer(r['w'] / 2 + (.8 if r['foot'] else 1.1)) for r, l in zip(roads, fl)] + [l.buffer(r['w'] / 2 + 5) for r, l in zip(roads, fl) if r['up']] + [LineString(l).buffer(3) for _, l, _ in rails] + [P for k, P, t in areas if k in 'TNR'] + [p.buffer(-1) for _, p in water]); sp = prep(solid)
photo = Tiles('i', 16).at(lx, lz); pl = ndi.gaussian_filter(photo @ [.3, .59, .11], 1.5); green = ndi.gaussian_filter(photo[:, :, 1] - photo[:, :, 0], 1.5); mx = (ndi.maximum_filter(nd, 5) == nd) & (nd > 2.6) & (nd < 52) & (green > -2); zz, xx = np.where(mx); T, cell = [], {}
for i in np.argsort(-nd[zz, xx]):
    x, z, h = lx[zz[i], xx[i]], lz[zz[i], xx[i]], float(nd[zz[i], xx[i]]) + .4
    if not (bx0 < x < bx1 and bz0 < z < bz1) or sp.contains(Point(x, z)): continue
    con = h > 13 and pl[zz[i], xx[i]] < 74 or h > 27; gap = max(3.6, h * (.2 if con else .3)) if NAME == 'tacoma' else max(5.2, h * (.27 if con else .4)); c = (int(x // 8), int(z // 8)); R = int(gap // 8) + 1
    if any(math.hypot(x - q[0], z - q[1]) < (gap + q[5]) / 2 for a in range(-R, R + 1) for d in range(-R, R + 1) for q in cell.get((c[0] + a, c[1] + d), ())): continue
    q = (x, z, h, int(con), min(8, max(1.2, h * (.17 if con else .3))), gap); T.append(q); cell.setdefault(c, []).append(q)
print('trees', len(T), 'conifers', sum(q[3] for q in T))

# ---------------- street furniture: what is mapped, then lamps, racks and benches where a campus has them
F = []; busy = lambda x, z, m=.9: any(B[j]['P'].buffer(.5).contains(Point(x, z)) for j in bt.query(Point(x, z).buffer(1))) or any(fl[j].distance(Point(x, z)) < roads[j]['w'] / 2 + m and not roads[j]['foot'] for j in foot.query(Point(x, z).buffer(12)))


def face(x, z):                                                                # turned towards the nearest path
    l = fl[foot.nearest(Point(x, z))]; p = l.interpolate(l.project(Point(x, z))); return math.atan2(p.x - x, p.y - z) if p.distance(Point(x, z)) > .05 else 0


for x, z, t in pts_:
    k = {'bench': 'bench', 'waste_basket': 'bin', 'bicycle_parking': 'bikerack', 'post_box': 'postbox', 'recycling': 'recycle'}.get(t.get('amenity')) or {'street_lamp': 'streetlamp', 'bus_stop': 'busstop'}.get(t.get('highway')) or {'fire_hydrant': 'hydrant'}.get(t.get('emergency')) or {'bollard': 'bollard'}.get(t.get('barrier')) or {'picnic_table': 'picnic'}.get(t.get('leisure'))
    if k and abs(x) < N * CH - 1 and abs(z) < N * CH - 1 and not (k != 'bollard' and busy(x, z, .3)): F.append((k, x, z, math.radians(180 - num(t.get('direction'))) if num(t.get('direction')) is not None else face(x, z)))
for e in E:                                                                    # racks drawn as outlines
    if e['type'] == 'way' and e.get('tags', {}).get('amenity') == 'bicycle_parking' and e.get('geometry'): p = LineString(line(e)).centroid; F.append(('bikerack', p.x, p.y, face(p.x, p.y)))
clear = lambda k, x, z, d: not any(q[0] == k and math.hypot(x - q[1], z - q[2]) < d for q in F)
for b in B:                                                                    # every university building has a rack by its door
    if b['id'] not in KEY or 'en' not in b['o']: continue
    x, z, nx, nz, _ = b['o']['en'][0]; x -= OX; z -= OZ
    for s, o in ((5, 3.4), (-5, 3.4), (7, 4.6), (-7, 4.6), (9, 3), (-9, 3)):
        X, Z = x + nx * o - nz * s, z + nz * o + nx * s
        if not busy(X, Z, .8) and clear('bikerack', X, Z, 14): F.append(('bikerack', X, Z, math.atan2(nx, nz))); break
campus = unary_union([b['P'].buffer(38) for b in B if b['id'] in KEY[:25]])
for rd, L in zip(roads, fl):
    if rd['up'] or rd['x'] or rd['sv'] in ('dri', 'par', 'all') or rd['c'] in ('mot', 'pat', 'ste'): continue
    ped = rd['foot']
    if ped and (not campus.intersects(L) or rd['t'].get('footway') == 'sidewalk'): continue
    n = int(L.length // (20 if ped else 32))
    for k in range(n):
        s = (k + .5) * L.length / n; p, q = L.interpolate(s), L.interpolate(min(s + .5, L.length)); d = math.hypot(q.x - p.x, q.y - p.y) or 1; sd = 1 if k % 2 else -1; o = rd['w'] / 2 + (.6 if ped else .9); x, z = p.x - (q.y - p.y) / d * sd * o, p.y + (q.x - p.x) / d * sd * o
        if not clear('lamp', x, z, 13) or not clear('streetlamp', x, z, 13) or busy(x, z, .3) or not AREA.contains(Point(x, z)) or (ped and not campus.contains(Point(x, z))): continue
        F.append(('lamp' if ped else 'streetlamp', x, z, math.atan2(p.x - x, p.y - z)))
        if ped and k % 3 == 1:
            x, z = p.x + (q.y - p.y) / d * sd * (o + .3), p.y - (q.x - p.x) / d * sd * (o + .3)
            if not busy(x, z) and clear('bench', x, z, 16): F.append(('bench', x, z, math.atan2(p.x - x, p.y - z)))

# ---------------- parked cars: marked stalls along the aisles of car parks, and the kerbs of ordinary streets
V, M = [], []; lots = unary_union([P for k, P, t in areas if k == 'P']); lp = prep(lots)
near = lambda x, z, me, m: any(j != me and not roads[j]['foot'] and fl[j].distance(Point(x, z)) < roads[j]['w'] / 2 + m for j in foot.query(Point(x, z).buffer(10)))
for i, (rd, L) in enumerate(zip(roads, fl)):
    if rd['foot'] or rd['up'] or L.length < 9: continue
    if rd['sv'] == 'par':
        n = int(L.length // 2.7)
        for sd in (1, -1):
            was = False
            for k in range(n):
                s = (k + .5) * L.length / n; p, q = L.interpolate(s), L.interpolate(min(s + .4, L.length)); p0 = L.interpolate(max(0, s - .4)); d = math.hypot(q.x - p0.x, q.y - p0.y) or 1; ux, uz = (q.x - p0.x) / d, (q.y - p0.y) / d; X = lambda a, o: (p.x + ux * a - uz * sd * o, p.y + uz * a + ux * sd * o); c = X(0, 5.7); e = X(0, 7.6)
                if not lp.contains(Point(*e)) or near(*c, i, 1.6) or any(B[j]['P'].distance(Point(*c)) < 2.6 for j in bt.query(Point(*c).buffer(3))): was = False; continue
                for a in ((1.35,) if was else (-1.35, 1.35)): M.append((*X(a, 3.2), *X(a, 8.1)))
                was = True; V.append((*c, math.atan2(-uz * sd, ux * sd)))
    elif rd['c'] in ('res', 'ter', 'sec', 'unc') and rd['w'] > 8 and not rd['sv']:
        for sd in (1, -1):
            for k in range(int((L.length - 24) // 6.6)):
                s = 14 + k * 6.6; p, q = L.interpolate(s), L.interpolate(s + .5); d = math.hypot(q.x - p.x, q.y - p.y) or 1; ux, uz = (q.x - p.x) / d, (q.y - p.y) / d; o = rd['w'] / 2 - 1.05; x, z = p.x - uz * sd * o, p.y + ux * sd * o
                if hsh(int(x * 9) * 31 + int(z * 9)) % 10 < 6 and not near(x, z, i, 1.5): V.append((x, z, math.atan2(ux, uz) + (0 if sd > 0 else math.pi)))
print('cars', len(V), 'furniture', {k: sum(q[0] == k for q in F) for k in {q[0] for q in F}})

# ---------------- bridges and boardwalks
decks = []
for rd, L in zip(roads, fl):
    if not rd['up'] and not rd['board']: continue
    q = L.intersection(AREA)
    for L in [q] if q.geom_type == 'LineString' else [a for a in getattr(q, 'geoms', []) if a.geom_type == 'LineString']:
        if L.length < 3: continue
        P, y = deck(L)
        if rd['board']: y = np.array([ground(p.x, p.y) + .45 for p in P])
        decks.append(dict(L=L, p=[v for p, h in zip(P, y) for v in (R1(p.x + OX), R2(h), R1(p.y + OZ))], w=rd['w'], c=rd['c'], k='D' if rd['board'] else rd['k'])); rd['y'] = (P, y)
for l, w in piers:
    L = LineString(l).simplify(.2)
    if L.is_ring and Polygon(L).area > 20: _, w, d, a = axes(Polygon(L)); c = Polygon(L).centroid; L = LineString([(c.x - math.cos(a) * w / 2, c.y - math.sin(a) * w / 2), (c.x + math.cos(a) * w / 2, c.y + math.sin(a) * w / 2)]); w = d
    q = L.intersection(AREA)
    if q.geom_type == 'LineString' and q.length > 2: q = LineString([q.interpolate(i / max(1, round(q.length / 8)), normalized=True) for i in range(max(1, round(q.length / 8)) + 1)]); decks.append(dict(L=q, p=[v for x, z in q.coords for v in (R1(x + OX), R2(LAKE + .55), R1(z + OZ))], w=min(w, 5), c='pat', k='D'))

# ---------------- the files
out = os.path.join(OUT, 'c'); total = 0; ch = []; flat = lambda g: [R2(v + o) for p in g for v, o in zip(p[:2], (OX, OZ))]; LV = [LineString(l) for _, _, l in walls]
for cx in range(X0, X1):
    for cz in range(Z0, Z1):
        C = box(cx * CH, cz * CH, (cx + 1) * CH, (cz + 1) * CH); K = C.buffer(12, join_style=2); d = {}; inside = lambda x, z: cx * CH <= x < (cx + 1) * CH and cz * CH <= z < (cz + 1) * CH
        own = [b['o'] for b in B if inside(b['P'].representative_point().x, b['P'].representative_point().y)]
        if own: d['b'] = own
        rr, ss = [], []
        for rd, l in zip(roads, fl):
            if rd['up'] or rd['board'] or not l.intersects(K): continue
            if rd['c'] == 'ste':
                m = l.interpolate(.5, normalized=True)
                up = NAME == 'tacoma' and -95 < m.x < 45 and -48 < m.y < -1            # the grand staircase, painted
                if inside(m.x, m.y): ss.append(dict(p=flat(rd['g']), w=(6.4 if m.y < -15 else 3.6) if up else max(2.4, rd['w']), **(dict(k=1) if up else {})))
            if rd['x']: parts = [l] if C.buffer(6).intersects(l) else []
            else: q = l.intersection(K); parts = [q] if q.geom_type == 'LineString' else [a for a in getattr(q, 'geoms', []) if a.geom_type == 'LineString']
            for q in parts:
                if q.length < .3: continue
                o = dict(k=rd['k'], c=rd['c'], w=rd['w'], p=flat(q.coords))
                if rd['x']: o['x'] = 1
                if rd['o']: o['o'] = 1
                if not rd['foot']: o['la'] = rd['la']
                if rd['sv']: o['sv'] = rd['sv']
                rr.append(o)
        if rr: d['r'] = rr
        if ss: d['s'] = ss
        aa = [dict(k='L', p=ring(K.exterior))]
        for k, P, t in [('C' if NAME == 'tacoma' else 'A', P, {}) for P in paved] + sorted(areas, key=lambda a: -a[1].area):
            if not P.intersects(K): continue
            for q in polys(P.intersection(K)):
                if q.area < 2: continue
                o = dict(k=k, p=[R1(v) for v in ring(q.exterior)])
                if q.interiors: o['h'] = [[R1(v) for v in ring(i)] for i in q.interiors]
                if t.get('leisure') == 'pitch' and k in 'TLN': o['sp'] = t.get('sport', '').split(';')[0]; o['fr'] = flat(list(P.minimum_rotated_rectangle.exterior.coords)[:4])
                aa.append(o)
        d['a'] = aa
        for key, v in dict(t=[v for q in T if inside(q[0], q[1]) for v in (R1(q[0] + OX), R1(q[1] + OZ), R1(q[2]), q[3], R1(q[4]))], p=[[k, R2(x + OX), R2(z + OZ), R2(a)] for k, x, z, a in F if inside(x, z)], v=[[R2(x + OX), R2(z + OZ), R2(a)] for x, z, a in V if inside(x, z)], l=[[.1] + [R2(v) for v in (a + OX, b + OZ, c + OX, e + OZ)] for a, b, c, e in M if C.buffer(4).contains(Point((a + c) / 2, (b + e) / 2))],
                           d=[{k: v for k, v in q.items() if k != 'L'} for q in decks if inside(*q['L'].interpolate(.5, normalized=True).coords[0])], w=[dict(k=k, h=R1(h), p=flat(q.coords)) for (k, h, _), L in zip(walls, LV) if L.intersects(C) for q in ([L.intersection(C)] if L.intersection(C).geom_type == 'LineString' else [a for a in getattr(L.intersection(C), 'geoms', []) if a.geom_type == 'LineString']) if q.length > .5]).items():
            if v: d[key] = v
        s = json.dumps(d, separators=(',', ':')); total += len(s); ch.append([CX + cx, CZ + cz]); open(os.path.join(out, f'{CX + cx}_{CZ + cz}.json'), 'w', newline='\n').write(s)

# ---------------- where people walk and where cars drive


def net(L, extra):
    """Splits ways at every point that two of them share, or where one ends."""
    key = lambda p: (round(p[0], 2), round(p[1], 2)); cnt = {}
    for rd in L:
        for i, p in enumerate(rd['g']): cnt[key(p)] = cnt.get(key(p), 0) + (2 if i in (0, len(rd['g']) - 1) else 1)
    ids, ns, es = {}, [], []

    def node(p):
        k = key(p)
        if k not in ids: ids[k] = len(ids); ns.extend((R2(p[0] + OX), R2(p[1] + OZ)))
        return ids[k]
    for rd in L:
        g, s = rd['g'], 0
        for i in range(1, len(g)):
            if i < len(g) - 1 and cnt[key(g[i])] < 2: continue
            q = g[s:i + 1]; s = i; l = LineString(q)
            if l.length < .4 or not AREA.buffer(20).contains(l): continue
            e = dict(a=node(q[0]), b=node(q[-1]), l=R1(l.length), w=rd['w'], c=rd['c'], **extra(rd))
            if 'y' in rd: P, y = rd['y']; full = LineString(rd['g']); m = max(1, round(l.length / 6)); q = [l.interpolate(k / m, normalized=True).coords[0] for k in range(m + 1)]; e['y'] = [R2(np.interp(full.project(Point(*v)), [full.project(p) for p in P], y)) for v in q]
            e['p'] = flat(q)
            if rd['n']: e['n'] = rd['n']
            es.append(e)
    comp = list(range(len(ns) // 2))                                             # scraps nobody can reach are left out

    def find(i):
        while comp[i] != i: comp[i] = comp[comp[i]]; i = comp[i]
        return i
    for e in es: comp[find(e['a'])] = find(e['b'])
    size = {}
    for e in es: size[find(e['a'])] = size.get(find(e['a']), 0) + e['l']
    return dict(n=ns, e=[e for e in es if size[find(e['a'])] > 260])


def drive(rd):
    o = {}
    if rd['o']: o['o'] = 1
    if rd['la'] != 2: o['la'] = rd['la']
    return o


nav = dict(car=net([r for r in roads if not r['foot'] and r['sv'] not in ('par', 'dri', 'all')], drive), ped=net([r for r in roads if r['foot'] and r['c'] != 'pat' or r['c'] == 'pat' and NAME == 'bothell'], lambda r: {}))
json.dump(nav, open(os.path.join(OUT, f'{NAME}_nav.json'), 'w', newline='\n'), separators=(',', ':'))


def pack(a, w):
    """The packed grid of server/grid.js."""
    a = a.astype(np.int64).reshape(-1, w); p = np.pad(a, ((1, 0), (1, 0))); r = ((a - (p[1:, :-1] + p[:-1, 1:] - p[:-1, :-1])) & 0xffff).ravel(); return struct.pack('<III', 0x31505755, w, r.size) + (r & 255).astype(np.uint8).tobytes() + (r >> 8).astype(np.uint8).tobytes()


hs = .02; mn = float(min(fine.min(), wide.min())); q = lambda a: np.round((a - mn) / hs).clip(0, 65535)
open(os.path.join(OUT, f'{NAME}.bin'), 'wb').write(pack(q(fine), fw)); open(os.path.join(OUT, f'{NAME}_hills.bin'), 'wb').write(pack(q(wide), WW))
part = lambda L: [flat(a.coords) for a in ([L] if L.geom_type == 'LineString' else getattr(L, 'geoms', [])) if a.geom_type == 'LineString' and a.length > 2]
json.dump(dict(x=OX, z=OZ, fine=dict(x0=fx0 + OX, z0=fz0 + OZ, w=fw, h=fh, cell=FC, hmin=mn, hs=hs), hills=dict(x0=wx0 + OX, z0=wz0 + OZ, w=WW, h=WW, cell=WC, hmin=mn, hs=hs), box=[bx0 + OX, bz0 + OZ, bx1 + OX, bz1 + OZ], chunks=ch, names=names, places=[dict(n=n, x=R1(x + OX), z=R1(z + OZ)) for n, x, z in SPOTS],
               water=[dict(y=R2(y), p=ring(s.exterior), h=[ring(i) for i in s.interiors]) for y, p in water for s in polys(p.intersection(AREA))], rails=[dict(k=k, p=q) for k, l, up in rails + [('trail', r['g'], r['up']) for r in roads if r['n'] == 'Prairie Line Trail'] if len(l) > 1 and not up for q in part(LineString(l).intersection(AREA))], roofs=[dict(n=t.get('name', ''), p=ring(P.exterior), y=R2(float(np.median(top1[np.clip((P.representative_point().y + HALF + np.arange(-1, 2)).astype(int), 0, W - 1), int(P.representative_point().x + HALF)])) - BASE)) for P, t in roofs],
               roads=[dict(w=r['w'], p=[R1(v) for v in flat(l.simplify(1.5).coords)], n=r['n']) for r, l in zip(roads, fl) if not r['foot'] and r['sv'] not in ('dri', 'par') and AREA.intersects(l)]), open(os.path.join(OUT, f'{NAME}.json'), 'w', newline='\n', encoding='utf8'), separators=(',', ':'), ensure_ascii=False)
Image.fromarray(im.clip(0, 255).astype(np.uint8)).save(os.path.join(OUT, f'{NAME}_near.jpg'), quality=82); n = 1600; Image.fromarray(Tiles('i', 13).at(*grid(wx0, wz0, n, n, WW * WC / n)).clip(0, 255).astype(np.uint8)).save(os.path.join(OUT, f'{NAME}_far.jpg'), quality=78)
print('chunks', len(ch), total // 1024, 'KB', 'names', len(names), 'decks', len(decks), {k: (len(v['n']) // 2, len(v['e'])) for k, v in nav.items()})
for b in B[:len(KEY)]: o = b['o']; q = b['P'].centroid; print(o['i'], b['n'][:26], [round(q.x), round(q.y)], round(b['P'].area), 'g', o['g'], o['gm'], 'e', o['e'], 'tp', o['tp'], 'f', o['f'], 'edges', len(o['p']) // 2, 'u', len(o['r'].get('u', [])))
