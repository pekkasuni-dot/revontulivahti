import sys, json, gzip, base64, time, numpy as np
sys.path.insert(0, 'scripts')   # aja repon juuresta
import cloud_png
def gz(b): return len(gzip.compress(b, 6))
def load(res): return {p: np.load(f'{res}/{p}.npy') for p in ('tcc','lcc','mcc','hcc','10u','10v')}
D = {r: load(r) for r in ('0p25', '0p1')}
print('tcc alue', D['0p1']['tcc'].min(), D['0p1']['tcc'].max(), 'erillisiä arvoja', len(np.unique(D['0p1']['tcc'][8])))
lat01 = np.linspace(55, 85, 301); lon01 = np.linspace(-30, 60, 901)
def crop(a, la0, la1, lo0, lo1, sy=1, sx=1):
    i = np.where((lat01 >= la0 - 1e-6) & (lat01 <= la1 + 1e-6))[0]; j = np.where((lon01 >= lo0 - 1e-6) & (lon01 <= lo1 + 1e-6))[0]
    b = a[:, i[0]:i[-1] + 1, j[0]:j[-1] + 1]
    if sy > 1 or sx > 1:   # lohkokeskiarvo (arvio; toteutuksessa grid_resample.Resampler)
        ny, nx = (b.shape[1] // sy) * sy, (b.shape[2] // sx) * sx
        b = b[:, :ny, :nx].reshape(b.shape[0], ny // sy, sy, nx // sx, sx).mean(axis=(2, 4))
    return b
def measure(name, f):
    tcc = f['tcc']; S, ny, nx = tcc.shape; N = ny * nx
    pct = lambda a: np.clip(np.round(a * 100), 0, 100).astype(np.uint8)
    t = time.time(); st = []; lay = []; wi = []
    for s in range(S):
        b = json.dumps({'t0': 0, 'vals': cloud_png.encode(pct(tcc[s]))}).encode(); st.append((len(b), gz(b)))
        b = json.dumps({'t0': 0, **{k: cloud_png.encode(pct(f[p][s])) for k, p in (('valsLow','lcc'),('valsMid','mcc'),('valsHigh','hcc'))}}).encode(); lay.append((len(b), gz(b)))
        q = lambda a: np.clip(np.round((a + 80) / 160 * 255), 0, 255).astype(np.uint8).tobytes()
        b = json.dumps({'t0': 0, 'u': base64.b64encode(q(f['10u'][s])).decode(), 'v': base64.b64encode(q(f['10v'][s])).decode()}).encode(); wi.append((len(b), gz(b)))
    enc = time.time() - t
    full = json.dumps({'vals': [int(x) for x in pct(tcc).ravel()]}).encode()
    m = lambda L, k: sum(x[k] for x in L) / len(L) / 1024
    print(f'| {name} | {ny} × {nx} | {N/1000:.0f} k | {m(st,0):.0f} / {m(st,1):.0f} | {m(lay,0):.0f} / {m(lay,1):.0f} | {m(wi,0):.0f} / {m(wi,1):.0f} | {len(full)/1e6:.1f} / {gz(full)/1e6:.2f} | {S*N/1e6:.1f} | {3*S*N/1e6:.1f} | {2*S*N/1e6:.1f} | {enc:.1f} |')
    return N
print('| vaihtoehto | hila | pisteitä | pilviaskel kt raaka/gzip | kerrosaskel | pintatuuliaskel | koko clouds-ecmwf.json Mt raaka/gzip | muisti pilvet 17 ask. Mt | kerrokset | tuuli/taso | pakkaus s |')
measure('0,25° nykyinen', D['0p25'])
F = D['0p1']
V = [('A 0,1° koko alue 55–85 N, 30 W–60 E', (55,85,-30,60,1,1)),
     ('B 0,1° lev. × 0,2° pit., koko alue', (55,85,-30,60,1,2)),
     ('C 0,1°, 55–75 N, 30 W–60 E', (55,75,-30,60,1,1)),
     ('D 0,1° × 0,2°, 55–75 N', (55,75,-30,60,1,2)),
     ('E 0,1°, HARMONIEn alue 55–73,5 N, 1 W–35 E', (55,73.5,-1,35,1,1)),
     ('F 0,1°, 55–75 N, 10 W–45 E', (55,75,-10,45,1,1)),
     ('G 0,2° × 0,2° koko alue', (55,85,-30,60,2,2))]
for n, a in V: measure(n, {p: crop(F[p], *a) for p in F})
# erotteleeko 0,1° enemmän? Vertaa 0,25°:een interpoloituna: keskim. itseisero ja osuus pisteistä, joissa ero > 25 %-yks., Lapin alueella 65-70 N, 20-30 E
i = np.where((lat01>=65)&(lat01<=70))[0]; j = np.where((lon01>=20)&(lon01<=30))[0]
la25 = np.linspace(55,85,121); lo25 = np.linspace(-30,60,361)
from numpy import interp
def up(a):  # bilineaarinen 0,25 -> 0,1
    t = np.array([[interp(lon01, lo25, r) for r in s] for s in a]); return np.array([[interp(lat01, la25, c) for c in s.T] for s in t]).transpose(0,2,1)
u = up(D['0p25']['tcc']); d = np.abs(u - F['tcc'])[:, i[0]:i[-1]+1, j[0]:j[-1]+1] * 100
print('Lappi 65-70N 20-30E: keskim. itseisero %.1f %%-yks., yli 25 %%-yks. %.1f %% pisteistä, yli 50: %.1f %%' % (d.mean(), (d>25).mean()*100, (d>50).mean()*100))
