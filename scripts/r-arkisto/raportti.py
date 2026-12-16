#!/usr/bin/env python3
"""Taulukot R-arkiston vertailuraporttiin tulokset.json:sta (päätös 166). Tulostaa Markdownia stdoutiin;
tulkinta kirjoitetaan käsin docs/raportit/r-arkisto/RAPORTTI.md:hen.
Käyttö: python3 raportti.py docs/raportit/r-arkisto/tulokset.json"""
import json, sys

d = json.load(open(sys.argv[1]))
pc = lambda x: '–' if x is None else f'{100 * x:.0f} %'

print('### Käyrä B (KIL+ABK) ja vertailukäyrät\n')
print('| Ryhmä | R, jolla P = 50 % | P(R=30) | P(R=60) | P(R=100) | yläraja | minuutteja |')
print('|---|---|---|---|---|---|---|')
for k, f in d['kayrat'].items():
    print(f"| {k} | {f['R50']:.0f} | {pc(f['P_R30'])} | {pc(f['P_R60'])} | {pc(f['P_R100'])} | {pc(f['pmax'])} | {f['n']:,} |".replace(',', ' '))
for raja, f in d['herkkyys'].items():
    print(f"| B, raja {raja} R | {f['R50']:.0f} | {pc(f['P_R30'])} | {pc(f['P_R60'])} | {pc(f['P_R100'])} | {pc(f['pmax'])} | |")

print('\n### Havaittu osuus R-luokittain (vihreä >= 2,3 kR)\n')
ks = [k for k in ('B', 'B_ilta', 'B_aamu', 'KIL', 'ABK', 'SOD') if k in d['luokittain']]
print('| R | ' + ' | '.join(ks) + ' |')
print('|---|' + '---|' * len(ks))
for i, row in enumerate(d['luokittain'][ks[0]]):
    print(f"| {row['R']} | " + ' | '.join(pc(d['luokittain'][k][i]['osuus']) for k in ks) + ' |')

print('\n### Pimeät tunnit asemittain: A (jyrkkä raja) ja B (liukuva käyrä)\n')
print('| Asema | mag. lev. | kynnys | pimeitä tunteja | A | B | ilta A / B | aamu A / B | B kun A=1 | B kun A=0 | A=1 mutta B<50 % | katkot |')
print('|---|---|---|---|---|---|---|---|---|---|---|---|')
for a, o in d['tunnit'].items():
    print(f"| {a} | {o['maglat']:.1f} | {o['kynnys']} | {o['pimeat_tunnit']:,} | {pc(o['A_osuus'])} | {pc(o['B_keskiarvo'])} | "
          f"{pc(o['ilta_A'])} / {pc(o['ilta_B'])} | {pc(o['aamu_A'])} / {pc(o['aamu_B'])} | {pc(o['B_kun_A1'])} | {pc(o['B_kun_A0'])} | "
          f"{pc(o['osuus_B_alle_05_kun_A1'])} | {100 * o['laatu'].get('nolla_katko_osuus', 0):.1f} % |".replace(',', ' '))

print('\n### Osuus pimeistä tunneista Kp:n mukaan, A / B\n')
asemat = list(d['kp'])
print('| Kp | ' + ' | '.join(asemat) + ' |')
print('|---|' + '---|' * len(asemat))
for k in range(9):
    cells = []
    for a in asemat:
        r = next((x for x in d['kp'][a] if x['Kp'] == k), None)
        cells.append('' if r is None else f"{pc(r['A'])} / {pc(r['B'])}")
    print(f'| {k} | ' + ' | '.join(cells) + ' |')
