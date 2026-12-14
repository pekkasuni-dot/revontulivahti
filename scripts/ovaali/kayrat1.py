#!/usr/bin/env python3
"""Toimeksianto 6 (versio 1.1): vertailukäyrät, ovaali1.mjs:n tuloksesta. Ilman pilviä ja pimeyttä (raaka arvio 0–100).
Rivit = paikat, sarakkeet = Kp 1 / 3 / 5, x = paikallinen aika klo 18–06 (15.–16.12.2026). Vaakaviivat = ehdotetut luokkarajat.
Käyttö: python3 scripts/ovaali/kayrat1.py tulos.json kuva.png   (pip install matplotlib)"""
import sys, json
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt

d = json.load(open(sys.argv[1]))
LIM = d['limNew']
# dataviz-paletti, slotit 1–3 (validoitu: validate_palette.js, light), lisäksi viivatyyli toisena koodauksena
SERIES = [('old', 'vanha (kpVisibility, dipoli)', '#f47230', '-', 2.0),
          ('starkov', 'Starkov 1994 + AACGM + MLT', '#00b894', '--', 1.6),
          ('starkovS', 'ehdotus: Starkov, MLT-siirto 1,5 h, Kp > 5 -jatko', '#257de0', '-', 2.4),
          ('guss', 'Gussenhoven 1983 (vertailu)', '#8a8a8a', ':', 1.6)]
curves = d['curves']
fig, axs = plt.subplots(len(curves), 3, figsize=(11.5, 2.1 * len(curves)), sharex=True, sharey=True)
for r, c in enumerate(curves):
    hrs = c['hours']
    xs = list(range(len(hrs)))
    for k, kp in enumerate((1, 3, 5)):
        ax = axs[r][k]
        for y, name in zip(LIM, ('Heikko', 'Kohtalainen', 'Hyvä')):
            ax.axhline(y, color='#c2c2c2', lw=0.8, zorder=0)
            if k == 2 and r == 0:
                ax.text(len(hrs) - 0.6, y + 1.5, name, fontsize=7, color='#666666', ha='right')
        for key, label, col, ls, lw in SERIES:
            ax.plot(xs, [h[key + str(kp)] for h in hrs], color=col, ls=ls, lw=lw, label=label)
        ax.set_ylim(0, 105)
        for s in ('top', 'right'):
            ax.spines[s].set_visible(False)
        ax.spines['left'].set_color('#c2c2c2'); ax.spines['bottom'].set_color('#c2c2c2')
        ax.tick_params(colors='#666666', labelsize=8)
        ax.set_xticks(xs[::2]); ax.set_xticklabels(['%02d' % hrs[i]['local'] for i in xs[::2]])
        if r == 0:
            ax.set_title('Kp %d' % kp, fontsize=10, color='#191919')
        if k == 0:
            ax.set_ylabel('%s\nCGM %.1f°' % (c['name'], c['mlatAacgm']), fontsize=9, color='#191919')
h, l = axs[0][0].get_legend_handles_labels()
fig.suptitle('Revontuliarvio 0–100 klo 18–06 paikallista aikaa, 15.–16.12.2026 (ilman pilviä ja pimeyttä)', y=0.997, fontsize=10)
fig.legend(h, l, loc='upper center', bbox_to_anchor=(0.5, 0.978), ncol=2, frameon=False, fontsize=8.5)
fig.tight_layout(rect=(0, 0, 1, 0.945))
fig.savefig(sys.argv[2], dpi=130)
print('->', sys.argv[2])
