"""Roads, road and water distances, river names, and the working parts of every place.   python3 network.py <raw data folder> <public/world folder>   Run bake.py first."""
import sys, json, numpy as np, cv2, shapely, pyarrow.parquet as pq, collections
from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import dijkstra; from scipy.spatial import cKDTree; from skimage.graph import MCP_Geometric
from lens import *
RAW, OUT = sys.argv[1], sys.argv[2]; d = np.load(f'{RAW}/fine.npz'); Sd, Sf, B, hh, bd = d['Sd'].astype(np.float32), d['Sf'].astype(np.float32), d['B'], d['h'].astype(np.float32), d['bd']; F, PAD = 4, 8
ix = lambda x, z: (np.clip(np.round(np.asarray(z)/F+PAD-.5).astype(int), 0, Sd.shape[0]-1), np.clip(np.round(np.asarray(x)/F+PAD-.5).astype(int), 0, Sd.shape[1]-1))
xy = lambda r, c: ((c-PAD+.5)*F, (r-PAD+.5)*F); at = lambda a, x, z: a[ix(x, z)]
KEY = {p['key']: i for i, p in enumerate(P)}
# ---------------- roads
q = pq.read_table(f'{RAW}/segment.parquet', columns=['subtype', 'class', 'connectors', 'geometry', 'names']); g = shapely.from_wkb(q['geometry'].to_pylist()); cl = q['class'].to_pylist(); sb = q['subtype'].to_pylist(); con = q['connectors'].to_pylist()
keep = [i for i in range(len(g)) if sb[i] == 'road' and cl[i] not in ('footway', 'steps', 'path', 'cycleway', 'pedestrian')]
V = np.concatenate([np.asarray(g[i].coords)[:, :2] for i in keep]); cut = np.cumsum([0]+[len(g[i].coords) for i in keep]); gx_, gz_ = to_game(V[:, 0], V[:, 1], 40); XY = np.c_[gx_, gz_]
node = {}; pos = []; E = []      # edges between connectors
def nid(k, p):
    if k not in node: node[k] = len(pos); pos.append(p)
    return node[k]
rank = {'trunk': 0, 'primary': 1, 'secondary': 2, 'tertiary': 3}
for n_, i in enumerate(keep):
    p = XY[cut[n_]:cut[n_+1]]; L = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; raw_p = V[cut[n_]:cut[n_+1]]; RL = np.r_[0, np.cumsum(np.hypot(np.diff(raw_p[:, 0])*MX, np.diff(raw_p[:, 1])*MZ))]
    if L[-1] <= 0: continue
    cs = sorted((c['at'], c['connector_id']) for c in con[i]) if con[i] else []
    if len(cs) < 2: cs = [(0, f'{i}a'), (1, f'{i}b')]
    for (a, ka), (b, kb) in zip(cs[:-1], cs[1:]):
        ra, rb = a*RL[-1], b*RL[-1]; la, lb = np.interp([ra, rb], RL, L); m = (L > la) & (L < lb); pts = np.vstack([[np.interp(la, L, p[:, 0]), np.interp(la, L, p[:, 1])], p[m], [np.interp(lb, L, p[:, 0]), np.interp(lb, L, p[:, 1])]])
        E.append((nid(ka, pts[0]), nid(kb, pts[-1]), max(.1, lb-la), rank.get(cl[i], 4), pts))
pos = np.array(pos); n = len(pos); a = np.array([e[0] for e in E]); b = np.array([e[1] for e in E]); w = np.array([e[2] for e in E]); r = np.array([e[3] for e in E]); cost = w*np.array([1, 1.05, 1.15, 1.3, 1.9])[r]
inb = at(bd, pos[:, 0], pos[:, 1]) > 0; cost = np.where(inb[a] & inb[b], cost, cost*60)
best = {}      # parallel edges: keep the cheapest
for k in range(len(E)):
    u = (min(a[k], b[k]), max(a[k], b[k]))
    if a[k] != b[k] and (u not in best or cost[k] < cost[best[u]]): best[u] = k
K = np.array(list(best.values())); G = coo_matrix((np.r_[cost[K], cost[K]], (np.r_[a[K], b[K]], np.r_[b[K], a[K]])), shape=(n, n)).tocsr()
lab = __import__('scipy.sparse.csgraph', fromlist=['x']).connected_components(G)[1]; big = np.bincount(lab).argmax(); okn = np.where((lab == big) & inb)[0]; tree = cKDTree(pos[okn])
# where the road ends at each place: the nearest joined-up road point on dry ground
head = []; T = C.copy(); T[KEY['tanguar']] = [v[0] for v in to_game(91.1780, 25.0980)]      # the road to Tanguar ends at Tahirpur; the rest is by boat
for i, p in enumerate(P):
    di, id_ = tree.query(T[i], 400); cand = [(dd+max(0, float(at(Sf, *pos[okn[k]]))+6)*4, okn[k]) for dd, k in zip(di, id_) if np.isfinite(dd)]; head.append(min(cand)[1]); print(p['key'], 'road ends', round(float(np.hypot(*(pos[head[-1]]-C[i])))), 'm from the middle, ground', round(float(at(Sf, *pos[head[-1]]))))
Dm, pred = dijkstra(G, directed=False, indices=head, return_predecessors=True)
edge = {}; 
for u, k in best.items(): edge[u] = k
used = collections.Counter(); length = np.zeros((len(P), len(P))); lines_ = {}
for i in range(len(P)):
    for j in range(len(P)):
        if i == j: continue
        v = head[j]; L = 0; trace = []
        while v != head[i]:
            u = pred[i, v]; assert u >= 0, (P[i]['key'], P[j]['key']); k = edge[(min(u, v), max(u, v))]; used[k] += 1; L += w[k]; q_ = E[k][4]; trace.append(q_ if b[k] == u else q_[::-1]); v = u
        length[i, j] = L
        if i < j and L <= 5000: l_ = shapely.simplify(shapely.LineString(np.vstack(trace)[::-1]), 2.5); lines_[f'{i}-{j}'] = [[round(x), round(z)] for x, z in l_.coords]
show = {k for k in range(len(E)) if r[k] <= 2 and inb[a[k]] and inb[b[k]]} | set(used) | {k for k in range(len(E)) if r[k] <= 4 and inb[a[k]] and inb[b[k]] and (np.hypot(C[:, 0]-E[k][4][0][0], C[:, 1]-E[k][4][0][1])/R).min() < (.75 if r[k] <= 3 else .34)}
wetw = lambda k: np.mean(at(B, E[k][4][:, 0], E[k][4][:, 1]) == 9) > .3 or np.mean(at(Sd, E[k][4][:, 0], E[k][4][:, 1]) > 14) > .4
show = {k for k in show if r[k] <= 2 or not wetw(k)}      # no lanes through the flooded forest or the middle of a lake
# join edges into lines
def chain(ks):
    nb = collections.defaultdict(list); [(nb[a[k]].append(k), nb[b[k]].append(k)) for k in ks]; left = set(ks); out = []
    while left:
        k = left.pop(); line = [tuple(p) for p in E[k][4]]
        for end in (0, 1):
            v = (a if end else b)[k]; 
            while len(nb[v]) == 2:
                m = [q for q in nb[v] if q in left]
                if not m: break
                m = m[0]; left.discard(m); p = [tuple(x) for x in E[m][4]]; p = p if a[m] == v else p[::-1]; v = b[m] if a[m] == v else a[m]
                line = line+p[1:] if end == 0 else p[::-1][:-1]+line
        out.append(line)
    return out
roads = []
for cls, test in (('main', lambda k: r[k] <= 1), ('road', lambda k: r[k] in (2, 3)), ('lane', lambda k: r[k] == 4)):
    ks = [k for k in show if test(k)]
    for l in chain(ks):
        s = shapely.simplify(shapely.LineString(l), 1.2 if cls != 'lane' else 1.6) if len(l) > 1 else None
        if s is not None and s.length > (12 if cls != 'lane' else 25): roads.append(dict(c=cls, p=[[round(x, 1), round(y, 1)] for x, y in s.coords]))
print('roads', collections.Counter(q['c'] for q in roads), 'km in game', round(sum(shapely.LineString(q['p']).length for q in roads)/1000, 1))
# ---------------- working parts of each place
rng = np.random.default_rng(5)
EXTRA = {'sada_pathor': ('Bholaganj ghat', 91.7489, 25.1403), 'jaflong': ('Ballaghat', 92.0165, 25.1660), 'lalakhal': ('Sarighat', 92.1180, 25.0930), 'ratargul': ('Motor ghat', 91.9137, 25.0040), 'bichnakandi': ('Hadarpar ghat', 91.8780, 25.1440), 'tanguar': ('Tahirpur ghat', 91.1780, 25.0980), 'sunamganj': ('Sahebbari ghat', 91.4040, 25.0735), 'sylhet': ('Chandni ghat', 91.8685, 24.8883), 'lobhachhara': ('Lobha ghat', 92.3250, 25.0500), 'rangpani': ('Sreepur ghat', 92.0830, 25.1500), 'hakaluki': ('Haor ghat', 92.0300, 24.6050), 'baikka_beel': ('Hail Haor ghat', 91.6990, 24.3480), 'niladri': ('Tekerghat', 91.1735, 25.1900), 'shimul_bagan': ('Jadukata ghat', 91.2560, 25.1780), 'utmachhara': ('Stream bank', 91.8060, 25.1640), 'madhabpur': ('Lake steps', 91.8185, 24.2830)}
def near_cell(x, z, test, rad):
    r0, c0 = ix(x, z); k = int(rad/F); s = (slice(max(0, r0-k), r0+k), slice(max(0, c0-k), c0+k)); m = test[s]; rr, cc = np.nonzero(m)
    if not len(rr): return None
    X_, Z_ = xy(rr+s[0].start, cc+s[1].start); i = np.argmin(np.hypot(X_-x, Z_-z)); return float(X_[i]), float(Z_[i])
def path(cost_, p0, p1, pad=500):
    r0, c0 = ix(*p0); r1, c1 = ix(*p1); k = int(pad/F); s = (slice(max(0, min(r0, r1)-k), max(r0, r1)+k), slice(max(0, min(c0, c1)-k), max(c0, c1)+k)); m = MCP_Geometric(cost_[s]); cum, _ = m.find_costs([(r0-s[0].start, c0-s[1].start)], [(r1-s[0].start, c1-s[1].start)]); e = (r1-s[0].start, c1-s[1].start)
    if not np.isfinite(cum[e]): return None
    t = np.array(m.traceback(e)); X_, Z_ = xy(t[:, 0]+s[0].start, t[:, 1]+s[1].start); l = shapely.simplify(shapely.LineString(np.c_[X_, Z_]), 3); return l
reach = cv2.dilate(Sd, np.ones((7, 7), np.uint8))      # the deepest winter water within 12 m: a bed needs room for a boat beside it
from scipy.ndimage import distance_transform_edt; gap = distance_transform_edt(bd > 0)*F      # metres to the border: routes keep 14 m away from it, stone beds 28 m, walks 10 m
wet = np.where((Sf > 2) & (gap > 14), 1+np.clip(10-Sd, 0, 12)*.25, np.inf); sl = np.hypot(*np.gradient(cv2.GaussianBlur(hh, (0, 0), 1.5)))/F; foot = np.where((Sf < -2) & (gap > 10), 1+sl*14, np.inf)
tea_ok = cv2.erode(((B == 4) & (Sf < -12) & (bd > 0)).astype(np.uint8), np.ones((9, 9), np.uint8)) > 0; places = []
for i, p in enumerate(P):
    c = C[i]; o = dict(key=p['key'], id=i, en=p['en'], bn=p['bn'], spot=p['spot'], kind=p['kind'], x=round(float(c[0]), 1), z=round(float(c[1]), 1), r=round(float(R[i]))); hd = pos[head[i]]; b_ = near_cell(hd[0], hd[1], (Sf < -5) & (bd > 0) & (hh < 14), 260); o['board'] = [round(v, 1) for v in b_]; o['road'] = [round(float(v), 1) for v in hd]
    if p['key'] in EXTRA:
        nme, lo, la = EXTRA[p['key']]; x, z = [float(v[0]) for v in to_game(lo, la)]; t = near_cell(x, z, (Sd > 3) & (Sd < 14) & (bd > 0), 320) or near_cell(x, z, (Sf > 3) & (Sf < 16) & (bd > 0), 400); o['ghat'] = dict(en=nme, x=round(t[0], 1), z=round(t[1], 1), winter=bool(at(Sd, *t) > 0))
        e = near_cell(c[0], c[1], (Sf > 6) & (gap > 14), 300); l = path(wet, t, e) if e else None
        if l is not None and l.length > 60: o['boat'] = dict(m=round(l.length), p=[[round(x), round(z)] for x, z in l.coords])
    if p['kind'] in ('tea',) or p['key'] in ('khadimnagar', 'jaflong', 'lobhachhara', 'lalakhal', 'madhabkunda', 'satchari'):
        rr, cc = np.nonzero(tea_ok); X_, Z_ = xy(rr, cc); m = np.hypot(X_-c[0], Z_-c[1]) < R[i]*.62; X_, Z_ = X_[m], Z_[m]; S = []; order = np.argsort(np.hypot(X_-b_[0], Z_-b_[1])+rng.random(len(X_))*80)
        for k in order:
            if all(np.hypot(X_[k]-s['x'], Z_[k]-s['z']) > 62 for s in S): S.append(dict(x=round(float(X_[k])), z=round(float(Z_[k])), rot=int(rng.integers(0, 4))*15))
            if len(S) == 12: break
        o['sections'] = S
        if S: t = near_cell(np.mean([s['x'] for s in S[:6]]), np.mean([s['z'] for s in S[:6]]), (Sf < -6) & (bd > 0), 120); o['weigh'] = [round(v, 1) for v in t]
    if p['kind'] == 'stone':
        m = (np.abs(Sd) < 9) & (Sf > -4) & (bd > 0); rr, cc = np.nonzero(m); X_, Z_ = xy(rr, cc); q_ = np.hypot(X_-c[0], Z_-c[1]) < min(260, R[i]*.5); X_, Z_ = X_[q_], Z_[q_]; S = []
        for k in np.argsort(np.hypot(X_-c[0], Z_-c[1])+rng.random(len(X_))*90):
            if at(gap, X_[k], Z_[k]) > 28 and at(reach, X_[k], Z_[k]) > 5 and all(np.hypot(X_[k]-s['x'], Z_[k]-s['z']) > 46 for s in S): S.append(dict(x=round(float(X_[k])), z=round(float(Z_[k])), r=int(rng.integers(13, 20))))
            if len(S) == 8: break
        o['beds'] = S; c0 = near_cell(float(np.mean([q['x'] for q in S[:5]])), float(np.mean([q['z'] for q in S[:5]])), (Sd > 2) & (gap > 14), 200); src = ix(*c0); k = int(420/F); s = (slice(max(0, src[0]-k), src[0]+k), slice(max(0, src[1]-k), src[1]+k)); cum, _ = MCP_Geometric(wet[s]).find_costs([(src[0]-s[0].start, src[1]-s[1].start)]); cum = np.where(np.isfinite(cum), cum, -1)
        rr, cc = np.nonzero((cum > 46) & (cum < 68)); X_, Z_ = xy(rr+s[0].start, cc+s[1].start); far = Z_-c0[1]+np.abs(X_-c0[0])*.2; E1 = int(np.argmax(far)); o['exits'] = [[round(float(X_[E1])), round(float(Z_[E1]))]]; m2 = np.hypot(X_-X_[E1], Z_-Z_[E1]) > 130      # downstream, about 200 m by water from the beds
        if m2.any(): E2 = np.nonzero(m2)[0][np.argmax(far[m2])]
        else: r2, c2 = np.nonzero((cum > 26) & (cum < 68)); x2, z2 = xy(r2+s[0].start, c2+s[1].start); u = int(np.argmax(np.hypot(x2-X_[E1], z2-Z_[E1]))); rr, cc, X_, Z_, E2 = np.r_[rr, r2[u]], np.r_[cc, c2[u]], np.r_[X_, x2[u]], np.r_[Z_, z2[u]], len(X_)      # a short stream: the other way out is the far end
        o['exits'].append([round(float(X_[E2])), round(float(Z_[E2]))]); far_m = [round(float(cum[rr[e], cc[e]]*F)) for e in (E1, E2)]; o['exitM'] = far_m
        print('  beds', len(S), 'exits', o['exits'])
    if p['kind'] in ('falls', 'forest'):
        end = to_game(91.9577, 25.1815) if p['key'] == 'panthumai' else None
        if end is not None: e = near_cell(float(end[0][0]), float(end[1][0]), np.isfinite(foot), 200)
        else:
            kk = int(min(430, R[i]*.6)/F); r0, c0 = ix(*c); s = (slice(r0-kk, r0+kk), slice(c0-kk, c0+kk)); X_, Z_ = xy(*np.mgrid[s[0].start:s[0].stop, s[1].start:s[1].stop]); dd = np.hypot(X_-b_[0], Z_-b_[1]); dc = np.hypot(X_-c[0], Z_-c[1]); sc = np.where((np.isfinite(foot[s])) & (dd > 240) & (dd < 660) & (dc < (110 if p['kind'] == 'falls' else 400)), sl[s]*(2 if p['kind'] == 'falls' else .3)-dc/600, -9); e_ = np.unravel_index(np.argmax(sc), sc.shape); e = (float(X_[e_]), float(Z_[e_]))
        l = path(foot, b_, e, 300); l = l if l is not None else shapely.LineString([b_, e]); pts = shapely.segmentize(l, 18); pq_ = np.asarray(pts.coords); k = np.arange(len(pq_)); pq_ = pq_+np.c_[np.sin(k*.9)*3.2, np.cos(k*.7)*3.2]*np.clip(np.minimum(k, k[::-1])/3, 0, 1)[:, None]; o['trail'] = dict(m=round(float(np.hypot(*np.diff(pq_, axis=0).T).sum())), p=[[round(float(x), 1), round(float(z), 1)] for x, z in pq_]); print('  trail', o['trail']['m'])
    o['links'] = sorted([[j, round(float(length[i, j]))] for j in range(len(P)) if j != i], key=lambda q: q[1]); places.append(o)
print({o['key']: (len(o.get('sections', [])), o.get('boat', {}).get('m')) for o in places})
TT = [[P[i]['key'], P[j]['key'], round(length[i, j])] for i, j in [(0, KEY['sada_pathor']), (0, KEY['jaflong']), (0, KEY['sreemangal']), (0, KEY['sunamganj']), (0, KEY['madhabkunda']), (0, KEY['ratargul'])]]; print(TT)
# rivers that get a sign
want = {'সুরমা নদী': ('Surma', 'সুরমা'), 'Surma river': ('Surma', 'সুরমা'), 'কুশিয়ারা নদী': ('Kushiyara', 'কুশিয়ারা'), 'পিয়াইন নদী': ('Piyain', 'পিয়াইন'), 'Gowain': ('Gowain', 'গোয়াইন'), 'Hari River': ('Sari', 'সারি'), 'যাদুকাটা নদী': ('Jadukata', 'যাদুকাটা'), 'Jadukata River': ('Jadukata', 'যাদুকাটা'), 'Manu': ('Manu', 'মনু'), 'Manu River': ('Manu', 'মনু'), 'River Khowai': ('Khowai', 'খোয়াই'), 'Patlai River': ('Patlai', 'পাটলাই'), 'River Dhalai': ('Dhalai of Kamalganj', 'ধলাই')}
nr = json.load(open(f'{RAW}/named_rivers.json')); rivers = [dict(en=e, bn=b, lines=nr[k]) for k, (e, b) in want.items() if k in nr]
BDg = max((g for g, s, c in zip(*[f(pq.read_table(f'{RAW}/division_area.parquet')) for f in (lambda t: shapely.from_wkb(t['geometry'].to_pylist()), lambda t: t['subtype'].to_pylist(), lambda t: t['country'].to_pylist())]) if s == 'country' and c == 'BD'), key=lambda g: g.area)
bl = BDg.boundary.intersection(shapely.box(90.9, 24.0, 92.6, 25.3)); bl = [l for l in (bl.geoms if hasattr(bl, 'geoms') else [bl]) if l.length > .05]; border = []
for l in shapely.line_merge(shapely.MultiLineString(bl)).geoms if len(bl) > 1 else bl: c = np.asarray(shapely.segmentize(l, .002).coords); x, z = to_game(c[:, 0], c[:, 1], 40); m = (x > -200) & (x < W+200) & (z > -200) & (z < H+200); border.append(np.round(np.asarray(shapely.simplify(shapely.LineString(np.c_[x, z][m]), 3).coords)).astype(int).tolist()) if m.sum() > 1 else None
J = lambda o: json.dumps(o, ensure_ascii=False, separators=(',', ':'))
open(f'{OUT}/places.json', 'w').write('[\n'+',\n'.join(J(o) for o in places)+'\n]\n'); open(f'{OUT}/routes.json', 'w').write(J(lines_)); open(f'{OUT}/roads.json', 'w').write(J(roads)); open(f'{OUT}/rivers.json', 'w').write(J(rivers)); open(f'{OUT}/border.json', 'w').write(J(border))
json.dump(dict(version=1, worldM=[W, H], chunkM=1024, cells=128, gutter=1, cellM=8, planes=['dry', 'flood', 'ground', 'height'], heightStepM=.4, scale=dict(countryside='1 game m = 10 real m', places='about 1 game m = 3.3 real m at the centre'), corner=dict(lon=LON0, lat=LAT0)), open(f'{OUT}/manifest.json', 'w'), indent=1)
