#!/usr/bin/env python3
"""Toimeksianto 6 B: vanhan ja uuden Tänä yönä -arvion tuntikäyrät rinnakkain (vertailu.mjs:n tuloksesta).
Käyttö: python3 scripts/ovaali/kayrat.py vertailu.json kuva.png   (pip install matplotlib)"""
import sys, json, datetime as dt
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt

OLD, NEW = '#f47230', '#257de0'   # vanha oranssi, uusi sininen (dataviz-paletti, paikat 2 ja 1)
d = json.load(open(sys.argv[1]))
curves = d['curves']
fig, axs = plt.subplots(len(curves), 3, figsize=(11, 2.2 * len(curves)), sharex=True, sharey=True)
tz = dt.timedelta(hours=2)   # Suomen aika (puhelimen aikavyöhyke, sovelluksen sääntö)
for r, c in enumerate(curves):
    hrs = [h for h in c['hours'] if h['t'] <= '2026-12-16T09:00']   # yksi yö: 15.12. klo 14 – 16.12. klo 11 Suomen aikaa
    ts = [dt.datetime.fromisoformat(h['t'].replace('Z', '+00:00')) + tz for h in hrs]
    for k, kp in enumerate((1, 3, 5)):
        ax = axs[r][k]
        ax.plot(ts, [h['old%d' % kp] for h in hrs], color=OLD, lw=2, label='vanha (kpVisibility, dipoli)')
        ax.plot(ts, [h['new%d' % kp] for h in hrs], color=NEW, lw=2, label='uusi (Starkov 1994 + AACGM + MLT)')
        ax.set_ylim(0, 105)
        ax.grid(axis='y', color='#e5e5e5', lw=0.8)
        for s in ('top', 'right'):
            ax.spines[s].set_visible(False)
        ax.tick_params(colors='#666666', labelsize=8)
        if r == 0:
            ax.set_title('Kp %d' % kp, fontsize=10, color='#191919')
        if k == 0:
            ax.set_ylabel('%s\nCGM %.1f°' % (c['name'], c['mlatAacgm']), fontsize=9, color='#191919')
        ax.xaxis.set_major_formatter(matplotlib.dates.DateFormatter('%H')); ax.xaxis.set_major_locator(matplotlib.dates.HourLocator(byhour=range(0, 24, 3), tz=None))
h, l = axs[0][0].get_legend_handles_labels()
fig.suptitle('Tänä yönä -arvio 15.–16.12.2026, pilvetön taivas, × pimeys (kellonaika Suomen aikaa)', y=0.995, fontsize=10)
fig.legend(h, l, loc='upper center', bbox_to_anchor=(0.5, 0.975), ncol=2, frameon=False, fontsize=9)
fig.tight_layout(rect=(0, 0, 1, 0.95))
fig.savefig(sys.argv[2], dpi=130)
print('->', sys.argv[2])
