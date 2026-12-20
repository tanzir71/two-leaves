"""Real ground to game ground and back.
Countryside: 1 game metre = 10 real metres. Around each place a lens opens the map up, to about 1 : 3.3 at its centre, and gives the room back further out.
Game x grows east, z grows south. (0, 0) is the north-west corner."""
import numpy as np, json, os
LON0, LAT0 = 90.955, 25.262            # north-west corner
MX = 111320*np.cos(np.radians(24.72)); MZ = 110780.0    # real metres per degree here
SCALE = 10.0; CORE = 1/3; RMAX = 900.0; W, H = 15360, 13312   # game metres: 15 x 13 chunks of 1,024
HERE = os.path.dirname(os.path.abspath(__file__)); P = json.load(open(os.path.join(HERE, 'places_in.json')))
def raw(lon, lat): return (np.asarray(lon)-LON0)*MX/SCALE, (LAT0-np.asarray(lat))*MZ/SCALE
C = np.array([raw(p['lon'], p['lat']) for p in P]).reshape(-1, 2)
D = np.hypot(C[:, None, 0]-C[None, :, 0], C[:, None, 1]-C[None, :, 1]); np.fill_diagonal(D, 1e9); R = np.minimum(RMAX, D.min(1)*.98)
def smooth(t): t = np.clip(t, 0, 1); return t*t*(3-2*t)
def to_raw(x, z):
    """game -> unlensed map metres"""
    x = np.asarray(x, float); z = np.asarray(z, float); X = x.copy(); Z = z.copy()
    for (cx, cz), r in zip(C, R):
        dx, dz = x-cx, z-cz; d = np.hypot(dx, dz); f = (1-CORE)*(smooth(d/r)-1); X += f*dx; Z += f*dz
    return X, Z
def to_lonlat(x, z): X, Z = to_raw(x, z); return LON0+X*SCALE/MX, LAT0-Z*SCALE/MZ
def to_game(lon, lat, n=60):
    """real -> game, by damped fixed-point steps"""
    X, Z = raw(lon, lat); X = np.atleast_1d(X).astype(float); Z = np.atleast_1d(Z).astype(float); x, z = X.copy(), Z.copy()
    for _ in range(n): a, b = to_raw(x, z); x += .6*(X-a); z += .6*(Z-b)
    return x, z
