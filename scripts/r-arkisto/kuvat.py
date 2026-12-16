#!/usr/bin/env python3
"""Kuvat R-arkiston raporttiin (päätös 166): avain A (jyrkkä raja) ja B (liukuva käyrä) rinnakkain.
Käyttö: python3 kuvat.py docs/raportit/r-arkisto/tulokset.json docs/raportit/r-arkisto"""
import json, math, os, sys
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt

d = json.load(open(sys.argv[1])); OUT = sys.argv[2]
BLUE, ORANGE, AQUA = '#257de0', '#f47230', '#00b894'
INK, INK2, GRID = '#191919', '#666666', '#e6e6e6'
plt.rcParams.update({'font.size': 11, 'axes.edgecolor': INK2, 'axes.labelcolor': INK, 'xtick.color': INK2,
                     'ytick.color': INK2, 'axes.spines.top': False, 'axes.spines.right': False})


def kayra(f, R):
    return f['pmax'] / (1 + np.exp(-(np.log(R) - math.log(f['R50'])) / f['leveys_ln']))


def mid(s):
    a, b = (float(x) for x in s.split('-'))
    return math.sqrt(max(a, 2) * b)


# 1. P(näkyy | R)
fig, ax = plt.subplots(figsize=(7.2, 4.6), dpi=200)
R = np.logspace(0.5, 3.2, 300)
ax.step([3, 60, 60, 1600], [0, 0, 1, 1], where='post', color=ORANGE, lw=2, label='A: jyrkkä raja (R ≥ 60)')
for k, c, nimi in (('B_ilta', BLUE, 'B: liukuva, ilta (MLT 12–05)'), ('B_aamu', AQUA, 'B: liukuva, aamu (MLT 05–12)')):
    ax.plot(R, kayra(d['kayrat'][k], R), color=c, lw=2, label=nimi)
    pts = [(mid(r['R']), r['osuus']) for r in d['luokittain'][k] if r['osuus'] is not None]
    ax.plot(*zip(*pts), 'o', ms=5, color=c, mec='white', mew=1.2)
ax.set_xscale('log'); ax.set_xlim(3, 1600); ax.set_ylim(0, 1.02)
ax.set_xticks([5, 10, 30, 60, 100, 300, 1000]); ax.set_xticklabels(['5', '10', '30', '60', '100', '300', '1000'])
ax.set_yticks([0, .25, .5, .75, 1]); ax.set_yticklabels(['0 %', '25 %', '50 %', '75 %', '100 %'])
ax.grid(color=GRID, lw=.8); ax.set_axisbelow(True)
ax.set_xlabel('R-luku (Ilmatieteen laitos)'); ax.set_ylabel('Näkyy (vihreä ≥ 2,3 kR)')
ax.set_title('Näkyykö revontulia R-luvun mukaan: Kilpisjärvi + Abisko', loc='left', color=INK, fontsize=12)
ax.legend(frameon=False, loc='upper left', fontsize=10)
ax.text(1550, 0.03, 'Pisteet = havaittu osuus kamerakuvista', ha='right', color=INK2, fontsize=9)
fig.tight_layout(); fig.savefig(os.path.join(OUT, 'kayra-r.png')); plt.close(fig)

# 2. Kp: osuus pimeistä tunneista, A ja B, kolme asemaa
asemat = [('KIL', 'Kilpisjärvi (65,9°)'), ('MUO', 'Muonio (64,7°)'), ('HAN', 'Hankasalmi (58,7°)')]
fig, axs = plt.subplots(1, 3, figsize=(9.6, 3.6), dpi=200, sharey=True)
for ax, (a, nimi) in zip(axs, asemat):
    rows = d['kp'][a]
    kp = [r['Kp'] for r in rows]
    ax.plot(kp, [r['A'] for r in rows], '-o', color=ORANGE, lw=2, ms=4.5, mec='white', mew=1, label='A: jyrkkä raja')
    ax.plot(kp, [r['B'] for r in rows], '-o', color=BLUE, lw=2, ms=4.5, mec='white', mew=1, label='B: liukuva käyrä')
    ax.set_title(nimi, loc='left', fontsize=11, color=INK)
    ax.set_xticks(range(0, 9)); ax.set_xlabel('Kp')
    ax.grid(color=GRID, lw=.8); ax.set_axisbelow(True); ax.set_ylim(0, 1.03)
axs[0].set_yticks([0, .25, .5, .75, 1]); axs[0].set_yticklabels(['0 %', '25 %', '50 %', '75 %', '100 %'])
axs[0].set_ylabel('Pimeistä tunneista "näkyy"')
axs[0].legend(frameon=False, loc='lower right', fontsize=9.5)
fig.suptitle('Sama historia, kaksi vastausavainta: osuus Kp:n mukaan 2000–2025', x=0.01, ha='left', fontsize=12, color=INK)
fig.tight_layout(); fig.savefig(os.path.join(OUT, 'kp-avaimet.png')); plt.close(fig)
