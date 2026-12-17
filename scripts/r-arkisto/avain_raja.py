#!/usr/bin/env python3
"""Avain B toisella kirkkausrajalla (Pekan päätös 17.12.2026: 1000 R) valmiista tuntiriveistä.

Tuntirivien R = tunnin suurin R-luku (analyysi.py). B lasketaan uudelleen saman ilta/aamu-käyrän (B_ilta / B_aamu) mukaan,
joka on sovitettu analyysi.py:llä rajalla RAJA_R (VAIN_KAYRAT=1, tulokset.json). Muut sarakkeet ennallaan.
Käyttö: python3 avain_raja.py <tunnit.csv(.gz)> <tulokset.json> <ulos.csv.gz>
"""
import json, math, sys
import numpy as np
import pandas as pd

src, tul, out = sys.argv[1:4]
K = json.load(open(tul))['kayrat']


def arvo(f, R):
    x = np.log(np.maximum(R, 0.5))
    return f['pmax'] / (1 + np.exp(-(x - math.log(f['R50'])) / f['leveys_ln']))


T = pd.read_csv(src)
R = T['R'].to_numpy(float)
# Tuntikäyrä Bh (P(jokin minuutti tunnissa >= raja | tunnin suurin R)), jos sovitettu; muuten minuuttikäyrä B.
k = 'Bh' if 'Bh_ilta' in K else 'B'
T['B'] = np.round(np.where(T['aamu'].to_numpy() == 1, arvo(K[k + '_aamu'], R), arvo(K[k + '_ilta'], R)), 4)
T.to_csv(out, index=False, compression='gzip')
print('käyrä', k, 'rivejä', len(T), 'B keskiarvo', round(float(T['B'].mean()), 4), 'raja', json.load(open(tul))['asetukset']['RAJA_R'])
