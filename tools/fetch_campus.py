"""Ground, canopy and roof heights (USGS 3DEP lidar), aerial photographs and far elevation for the Tacoma and Bothell campuses. Everything here is public domain.

usage: python tools/fetch_campus.py <dir> tacoma|bothell    writes <dir>/<name>/lidar.npz and <dir>/<name>/t/ for make_campus.py"""
import sys, os, json, math, concurrent.futures as cf
import numpy as np, requests, laspy

LIDAR = {'tacoma': ('WA_PierceCounty_1_2020', 47.24475, -122.4375), 'bothell': ('WA_KingCo_1_2021', 47.7600, -122.1908)}
D, NAME = sys.argv[1], sys.argv[2]; SET, LAT, LON = LIDAR[NAME]; HALF = 704; OUT = f'{D}/{NAME}'; os.makedirs(OUT + '/t', exist_ok=True); os.makedirs(OUT + '/laz', exist_ok=True)
R = 6378137.; KY = 111190.; KX = KY * math.cos(math.radians(LAT)); s = requests.Session(); s.headers['User-Agent'] = 'campus-map-builder/1.0'
merc = lambda la, lo: (math.radians(lo) * R, math.log(math.tan(math.pi / 4 + math.radians(la) / 2)) * R)


def get(u, n=5):
    for i in range(n):
        try:
            r = s.get(u, timeout=60)
            if r.ok and int(r.headers.get('Content-Length', 0) or 0) <= len(r.content): return r.content
        except Exception: pass
    print('failed', u); return None


# ---------------- aerial and elevation tiles
def tiles(kind, z, half):
    n = 2 ** z; q = lambda la, lo: ((lo + 180) / 360 * n, (1 - math.asinh(math.tan(math.radians(la))) / math.pi) / 2 * n); a, b = q(LAT + half / KY, LON - half / KX), q(LAT - half / KY, LON + half / KX)
    return [(kind, z, x, y) for x in range(int(a[0]), int(b[0]) + 1) for y in range(int(a[1]), int(b[1]) + 1)]


def tile(t):
    k, z, x, y = t; f = f'{OUT}/t/{k}_{z}_{x}_{y}.' + ('jpg' if k == 'i' else 'png')
    if os.path.exists(f): return
    c = get(f'https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}' if k == 'i' else f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png')
    if c: open(f, 'wb').write(c)


L = tiles('i', 16, HALF + 40) + tiles('i', 13, 10100) + tiles('d', 14, HALF + 60) + tiles('d', 12, 10100)
with cf.ThreadPoolExecutor(10) as p: list(p.map(tile, L))
print('tiles', len(L), flush=True)

# ---------------- lidar, read at about 0.6 m spacing into 1 m squares: lowest ground, highest canopy, median roof
B = f'https://s3-us-west-2.amazonaws.com/usgs-lidar-public/{SET}/'; e = json.loads(get(B + 'ept.json')); b = e['bounds']; size, span = b[3] - b[0], e['span']
(mx0, my0), (mx1, my1) = merc(LAT - HALF / KY, LON - HALF / KX), merc(LAT + HALF / KY, LON + HALF / KX); dep = 0
while size / span / 2 ** dep > .95: dep += 1


def hit(k): d, x, y, _ = map(int, k.split('-')); w = size / 2 ** d; return b[0] + x * w < mx1 and b[0] + (x + 1) * w > mx0 and b[1] + y * w < my1 and b[1] + (y + 1) * w > my0


nodes = []


def walk(k):
    for n, c in json.loads(get(B + f'ept-hierarchy/{k}.json')).items():
        if not hit(n) or int(n.split('-')[0]) > dep: continue
        if c == -1: walk(n)
        elif c > 0: nodes.append(n)


walk('0-0-0-0'); print('nodes', len(nodes), flush=True); W = 2 * HALF
g = np.full((W, W), 9e9, np.float32); veg = np.full((W, W), -9e9, np.float32); roof = np.full((W, W), -9e9, np.float32); top = np.full((W, W), -9e9, np.float32); wet = np.zeros((W, W), np.uint16); hist = np.zeros(256, int)


def load(n):
    f = f'{OUT}/laz/{n}.laz'                                                   # kept, so a broken download only costs that one piece
    for _ in range(4):
        if not os.path.exists(f):
            c = get(B + f'ept-data/{n}.laz')
            if not c: continue
            open(f, 'wb').write(c)
        try: l = laspy.read(f); return tuple(np.asarray(v) for v in (l.x, l.y, l.z, l.classification))
        except Exception: os.remove(f)
    print('lost', n); return None


with cf.ThreadPoolExecutor(24) as p:
    for q in p.map(load, nodes):
        if q is None: continue
        X, Y, Z, C = q; hist += np.bincount(C, minlength=256); lo = np.degrees(X / R); la = np.degrees(2 * np.arctan(np.exp(Y / R)) - math.pi / 2); i = np.floor((lo - LON) * KX + HALF).astype(int); j = np.floor(HALF - (la - LAT) * KY).astype(int)
        m = (i >= 0) & (i < W) & (j >= 0) & (j < W) & (C != 7) & (C != 18); i, j, Z, C = i[m], j[m], Z[m].astype(np.float32), C[m]; f = lambda *k: np.isin(C, k)
        k = f(2, 9); np.minimum.at(g, (j[k], i[k]), Z[k]); k = f(3, 4, 5); np.maximum.at(veg, (j[k], i[k]), Z[k]); k = f(6); np.maximum.at(roof, (j[k], i[k]), Z[k]); np.maximum.at(top, (j, i), Z); k = f(9); np.add.at(wet, (j[k], i[k]), 1)
np.savez_compressed(f'{OUT}/lidar.npz', g=g, veg=veg, roof=roof, top=top, wet=wet); print({i: int(v) for i, v in enumerate(hist) if v}, 'ground cover', (g < 9e8).mean(), g[g < 9e8].min(), g[g < 9e8].max())
