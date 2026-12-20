"""Keep water under every boat route in every season.   python3 channels.py <raw data folder> <public/world folder>   Run after network.py.
The winter edge comes from satellites, which miss shallow, weedy water: Baikka Beel and Niladri read as dry land. Both hold water all year, and a job may send a boat there in winter.
It also keeps 9 m of water each side of every route in every season, because the drawn shoreline wobbles by up to 5 m. Only cells beside a route change. Safe to run again."""
import sys, json, gzip, numpy as np, cv2
RAW, OUT = sys.argv[1], sys.argv[2]; F, PAD = 4, 8
HALF = {'niladri': 46, 'baikka_beel': 40, 'hakaluki': 30, 'tanguar': 26, 'shimul_bagan': 22}; OTHER, LEAST = 10, 9      # metres of water each side of the route
SKIP = {'ratargul'}                                                                                        # the flooded forest has boat jobs in monsoon and autumn only
P = json.load(open(f'{OUT}/places.json')); d = dict(np.load(f'{RAW}/fine.npz')); Sd, Sf = d['Sd'].astype(np.float32), d['Sf'].astype(np.float32); hit = set()
for p in P:
    if not p.get('boat') or p['key'] in SKIP: continue
    q = np.array(p['boat']['p'], float); half = HALF.get(p['key'], OTHER); m = np.ones(Sd.shape, np.uint8)
    cv2.polylines(m, [np.round((q/F+PAD-.5)*16).astype(np.int32)], False, 0, 1, shift=4); want = half-cv2.distanceTransform(m, cv2.DIST_L2, 5)*F
    least = LEAST-half+want; nf = np.maximum(Sf, least); new = np.maximum(Sd, np.maximum(least, np.minimum(want, nf-1))); ch = (new > Sd+.01) | (nf > Sf+.01); Sf = nf; n = int((ch & (new > 0) & (Sd <= 0)).sum()); Sd = new
    r, c = np.nonzero(ch); hit |= set(zip(((c-PAD)*F//1024).tolist(), ((r-PAD)*F//1024).tolist())); print(p['key'], f'{n*F*F/1e4:.2f} ha of new winter water')
d['Sd'] = Sd.astype(np.float16); d['Sf'] = Sf.astype(np.float16); np.savez_compressed(f'{RAW}/fine.npz', **d)
for i, j in sorted(hit | {(i+a, j+b) for i, j in hit for a in (-1, 0, 1) for b in (-1, 0, 1)}):
    f = f'{OUT}/chunks/{i}_{j}.gz'
    try: raw = np.frombuffer(gzip.open(f).read(), np.uint8).copy()
    except FileNotFoundError: continue
    x = (i*1024+(np.arange(130)-.5)*8)/F+PAD-.5; z = (j*1024+(np.arange(130)-.5)*8)/F+PAD-.5; X, Z = np.meshgrid(x.astype(np.float32), z.astype(np.float32))
    n = 130*130; old = raw.copy()
    for k, a in ((0, Sd), (1, Sf)): v = np.clip(np.round(cv2.remap(a, X, Z, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)+128), 0, 255).astype(np.uint8).ravel(); q = raw[k*n:(k+1)*n]; raw[k*n:(k+1)*n] = np.where(v > q.astype(int)+1, v, q)
    if (old != raw).any(): open(f, 'wb').write(gzip.compress(raw.tobytes(), 9, mtime=0))
