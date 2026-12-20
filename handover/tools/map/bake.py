"""Bake the Sylhet map.   python3 bake.py <raw data folder> <public/world folder>
Raw folder: wc_24_90.tif (ESA WorldCover 2021), gsw.tif (JRC occurrence), dem/12_x_y.png (terrain tiles), segment/water/land_use/division_area.parquet (Overture Maps).
Writes one gzip file per 1,024 m chunk: four planes of 130 x 130 bytes (one gutter cell on every side):
  0 dry   signed metres to the winter water edge, + 128. Above 128 is water.
  1 flood the same for the monsoon edge
  2 ground id, + 128 outside Bangladesh
  3 height above the water, 0.4 m steps"""
import sys, json, gzip, math, os
import numpy as np, cv2, rasterio, shapely, pyarrow.parquet as pq
from rasterio.windows import from_bounds
from scipy import ndimage as ndi
from lens import *
RAW, OUT = sys.argv[1], sys.argv[2]; CH = os.path.join(OUT, 'chunks'); os.makedirs(CH, exist_ok=True)
F = 4; fw, fh = W//F, H//F                     # fine grid, 4 m
gx = (np.arange(-8, fw+8)+.5)*F; gz = (np.arange(-8, fh+8)+.5)*F; PAD = 8
X, Z = np.meshgrid(gx, gz); LON, LAT = to_lonlat(X, Z); print('grid', X.shape)
box = [LON.min()-.02, LAT.min()-.02, LON.max()+.02, LAT.max()+.02]
def sample(path, interp):
    with rasterio.open(path) as r:
        w = from_bounds(*box, r.transform).round_offsets().round_lengths(); a = r.read(1, window=w); t = r.window_transform(w)
    px = ((LON-t.c)/t.a-.5).astype(np.float32); py = ((LAT-t.f)/t.e-.5).astype(np.float32)
    return cv2.remap(a, px, py, interp, borderMode=cv2.BORDER_REPLICATE)
wc = sample(f'{RAW}/wc_24_90.tif', cv2.INTER_NEAREST)
with rasterio.open(f'{RAW}/gsw.tif') as r:
    w = from_bounds(*box, r.transform).round_offsets().round_lengths(); a = r.read(1, window=w).astype(np.float32); a[a > 100] = 0; t = r.window_transform(w)
occ = cv2.remap(cv2.GaussianBlur(a, (0, 0), .7), ((LON-t.c)/t.a-.5).astype(np.float32), ((LAT-t.f)/t.e-.5).astype(np.float32), cv2.INTER_LINEAR)
# ---- height
z = 12; n = 2**z; fs = [f for f in os.listdir(f'{RAW}/dem') if f.startswith('12_')]; xs = sorted({int(f.split('_')[1]) for f in fs}); ys = sorted({int(f.split('_')[2][:-4]) for f in fs})
mos = np.zeros((len(ys)*256, len(xs)*256), np.float32)
for f in fs:
    i, j = int(f.split('_')[1])-xs[0], int(f.split('_')[2][:-4])-ys[0]; q = cv2.imread(f'{RAW}/dem/{f}').astype(np.float32); mos[j*256:j*256+256, i*256:i*256+256] = q[..., 2]*256+q[..., 1]+q[..., 0]/256-32768
small = cv2.resize(cv2.medianBlur(mos, 5), None, fx=.25, fy=.25, interpolation=cv2.INTER_AREA); base = cv2.GaussianBlur(cv2.erode(small, np.ones((61, 61), np.uint8)), (0, 0), 20); base = cv2.resize(np.minimum(base, 45), mos.shape[::-1])
rel = np.maximum(0, cv2.GaussianBlur(mos, (0, 0), 1.2)-base-8)
px = (((LON+180)/360*n-xs[0])*256-.5).astype(np.float32); py = (((1-np.arcsinh(np.tan(np.radians(LAT)))/math.pi)/2*n-ys[0])*256-.5).astype(np.float32)
hr = cv2.remap(rel, px, py, cv2.INTER_CUBIC); hgt = 62*(1-np.exp(-np.maximum(0, hr)/170)); print('height', hgt.max(), np.percentile(hgt, [50, 80, 95]))
# ---- vectors
def table(n, cols): q = pq.read_table(f'{RAW}/{n}.parquet', columns=cols+['geometry']); return shapely.from_wkb(q['geometry'].to_pylist()), {c: q[c].to_pylist() for c in cols}
def pts(line): c = np.asarray(line.coords); x, y = to_game(c[:, 0], c[:, 1], 40); return np.c_[x, y]
def pix(p): return np.round((p/F+PAD-.5)*16).astype(np.int32)
inside = shapely.box(*box)
def polys(g):
    g = g.intersection(inside) if not inside.contains(g) else g
    return [q for q in (g.geoms if hasattr(g, 'geoms') else [g]) if q.geom_type == 'Polygon' and not q.is_empty]
def lines(g):
    g = g.intersection(inside) if not inside.contains(g) else g
    return [q for q in (g.geoms if hasattr(g, 'geoms') else [g]) if q.geom_type == 'LineString' and len(q.coords) > 1]
blank = lambda: np.zeros(X.shape, np.uint8)
gw, aw = table('water', ['subtype', 'names']); wpoly, river, stream = blank(), blank(), blank(); named = {}
for g, s, nm in zip(gw, aw['subtype'], aw['names']):
    if not g.intersects(inside): continue
    if g.geom_type in ('Polygon', 'MultiPolygon'):
        if s in ('pond', 'human_made') : continue
        for q in polys(g): cv2.fillPoly(wpoly, [pix(pts(shapely.segmentize(q.exterior, .001)))], 255, shift=4)
    elif s in ('river', 'stream'):
        for q in lines(g):
            p = pts(shapely.segmentize(q, .001)); cv2.polylines(river if s == 'river' else stream, [pix(p)], False, 255, 1, shift=4)
            k = (nm or {}).get('primary')
            if k and s == 'river': named.setdefault(k, []).append(p)
gd, ad = table('division_area', ['subtype', 'country']); bd = blank()
land = [g for g, s, c in zip(gd, ad['subtype'], ad['country']) if s == 'country' and c == 'BD']; BD = max(land, key=lambda g: g.area)
for q in polys(BD.intersection(inside)): cv2.fillPoly(bd, [pix(pts(shapely.segmentize(q.exterior, .002)))], 255, shift=4)
gl, al = table('land_use', ['subtype', 'class', 'source_tags']); tea, quarry = blank(), blank(); nt = 0
for g, c, tg in zip(gl, al['class'], al['source_tags']):
    tagged = any(str(v).lower() in ('tea', 'tea_plants', 'tea_plantation', 'camellia sinensis') for _, v in (tg or []))
    if tagged or c == 'quarry':
        for q in polys(g): cv2.fillPoly(tea if tagged else quarry, [pix(pts(shapely.segmentize(q.exterior, .001)))], 255, shift=4); nt += tagged
print('tea polygons', nt, 'tea cells', int((tea > 0).sum()))
# ---- water at two levels. Rivers get a least width, so a boat can always pass
dist = lambda m: cv2.distanceTransform((m == 0).astype(np.uint8), cv2.DIST_L2, 5)*F
dr, ds = dist(river), dist(stream); near = np.full(X.shape, 1e9, np.float32); kind = np.zeros(X.shape, np.int16)
for i, (cx, cz) in enumerate(C): d = np.hypot(X-cx, Z-cz)/R[i]; m = d < near; near[m] = d[m]; kind[m] = i
lake = (wpoly > 0) & (dist(wpoly == 0) < 60)      # rivers and small lakes drawn as areas keep their shape; the wide haors shrink to what stays wet all winter
dry = (occ > 60) | ((wc == 80) & (occ > 25)) | (lake & ((occ > 25) | (dr < 70))); flood = (occ > 14) | dry | (wc == 90) | (wpoly > 0)
dry &= hgt < 5; flood &= hgt < 3.5
def clean(m, k): m = m.astype(np.uint8); m = ndi.binary_opening(m, iterations=1); lab, c = ndi.label(m); s = np.bincount(lab.ravel()); s[0] = 0; return (s > k)[lab]
dry = clean(dry, 220) | (dr < 11) | ((ds < 3) & (near < 1)); flood = clean(flood, 400) | dry | (dr < 16) | ((ds < 4.5) & (near < 1))
flood = ndi.binary_fill_holes(flood) if False else flood
sw = [i for i, p in enumerate(P) if p['kind'] == 'swamp'][0]; flood |= (np.hypot(X-C[sw, 0], Z-C[sw, 1]) + 40*np.sin(X/47)*np.cos(Z/39) < 300)      # Ratargul stands in water all monsoon
for i, p in enumerate(P):      # two lakes held in hills, which the height rule above would drain
    if p['key'] in ('madhabpur', 'niladri'): q = (wpoly > 0) & (np.hypot(X-C[i, 0], Z-C[i, 1]) < 300); dry |= q; flood |= q; print(p['key'], 'lake cells', int(q.sum()))
sd = lambda m: cv2.GaussianBlur((cv2.distanceTransform(m.astype(np.uint8), cv2.DIST_L2, 5)-cv2.distanceTransform((~m).astype(np.uint8), cv2.DIST_L2, 5)).astype(np.float32)*F, (0, 0), 1.1)
Sd, Sf = sd(dry), sd(flood); Sf = np.maximum(Sf, Sd+1.5)
# ---- ground
B = np.full(X.shape, 1, np.uint8)
B[wc == 10] = 2; B[(wc == 10) & (hgt > 5)] = 3; B[(wc == 20) | (wc == 30)] = 5; B[wc == 50] = 7; B[wc == 60] = 6; B[wc == 90] = 5; B[(occ > 14)] = 8; B[tea > 0] = 4
st = np.isin(kind, [i for i, p in enumerate(P) if p['kind'] == 'stone']); B[st & (near < .42) & (hgt < 4) & (Sf > -24) & (B != 4)] = 6
fo = np.isin(kind, [i for i, p in enumerate(P) if p['kind'] in ('forest', 'falls')]); B[fo & (near < .8) & (hgt > 2.5) & (B != 4) & (B != 7)] = 3
def nz(s, seed):      # smooth noise, 0 to 1
    r = np.random.default_rng(seed).random((int(X.shape[0]*F/s)+3, int(X.shape[1]*F/s)+3)).astype(np.float32); return cv2.remap(r, ((X-X.min())/s).astype(np.float32), ((Z-Z.min())/s).astype(np.float32), cv2.INTER_CUBIC)
# OpenStreetMap has drawn only part of the tea. The rest is placed on low hills round the places known for it
belt = {'malnicherra': .95, 'khadimnagar': .6, 'sreemangal': 1.0, 'madhabpur': .95, 'lawachara': .0, 'lobhachhara': .34, 'madhabkunda': .5, 'jaflong': .3, 'satchari': .5, 'lalakhal': .34, 'sylhet': .5}
reach = np.array([belt.get(p['key'], 0) for p in P])[kind]; n1 = nz(150, 3)*.6+nz(60, 4)*.4; loose = near+(nz(230, 12)-.5)*.75; est = (loose < reach) & (hgt > np.where(np.isin(kind, [i for i, p in enumerate(P) if p['kind'] == 'tea']), .8, 2.5)) & (Sf < -6) & (wc != 50)
core = np.isin(kind, [i for i, p in enumerate(P) if p['key'] in ('malnicherra', 'sreemangal', 'madhabpur')]) & (near < .42) & (Sf < -6) & (wc != 50)
B[(est & (n1 > .40)) | (core & (n1 > .26))] = 4; south = (Z > 6200) & (hgt > 2) & (hgt < 13) & (wc == 10) & (nz(420, 8) > .62) & (n1 > .35) & (near > .5); B[south] = 4
lw = [i for i, p in enumerate(P) if p['key'] in ('lawachara', 'hum_hum')]; B[np.isin(kind, lw) & (near < .6) & (B == 4)] = 3
B[(np.hypot(X-C[sw, 0], Z-C[sw, 1]) < 330) & (Sf > 0) & (Sd < 2)] = 9
B[np.isin(kind, [i for i, p in enumerate(P) if p['key'] in ('satchari', 'madhabkunda')]) & (loose < .4) & (B == 4)] = 3
B[bd == 0] = np.where(hgt[bd == 0] > 4, 3, B[bd == 0]); h = hgt*np.clip((-Sf)/30, 0, 1)**.8
h = cv2.GaussianBlur(h, (0, 0), 1.0)
# ---- write
np.savez_compressed(f'{RAW}/fine.npz', Sd=Sd.astype(np.float16), Sf=Sf.astype(np.float16), B=B, h=h.astype(np.float16), bd=bd, tea=tea)
pick = lambda a: a[PAD::2, PAD::2] if False else cv2.resize(a, None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA if a.dtype != np.uint8 else cv2.INTER_NEAREST)
cd, cf, cb, chh, cbd = pick(Sd), pick(Sf), pick(B), pick(h.astype(np.float32)), pick(bd); off = PAD//2; total = 0; N = 128
q8 = lambda a: np.clip(np.round(a)+128, 0, 255).astype(np.uint8)
for j in range(H//1024):
    for i in range(W//1024):
        s = (slice(off+j*N-1, off+j*N+N+1), slice(off+i*N-1, off+i*N+N+1)); b = cb[s] | np.where(cbd[s] > 0, 0, 128).astype(np.uint8)
        raw_ = np.concatenate([q8(cd[s]).ravel(), q8(cf[s]).ravel(), b.ravel(), np.clip(np.round(chh[s]/.4), 0, 255).astype(np.uint8).ravel()]); d = gzip.compress(raw_.tobytes(), 9, mtime=0); total += len(d); open(f'{CH}/{i}_{j}.gz', 'wb').write(d)
print('chunks', (W//1024)*(H//1024), round(total/1e6, 2), 'MB')
named = {k: [shapely.simplify(shapely.LineString(p), 6) for p in v if len(p) > 1] for k, v in named.items()}
json.dump({k: [np.round(np.asarray(l.coords)).astype(int).tolist() for l in v] for k, v in named.items()}, open(f'{RAW}/named_rivers.json', 'w'), ensure_ascii=False)
ids = {1: 'field', 2: 'village trees', 3: 'forest', 4: 'tea', 5: 'grass', 6: 'sand and stones', 7: 'town', 8: 'haor bed', 9: 'swamp forest'}; print({ids[k]: round(float((cb[off:-off, off:-off] == k).mean()), 3) for k in ids}); print('dry water', float((cd > 0).mean()).__round__(3), 'flood water', float((cf > 0).mean()).__round__(3))
