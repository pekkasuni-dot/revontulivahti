# -*- coding: utf-8 -*-
"""Kohdepaikkojen esilaskenta (Aurora Atlas Guide, ARCHITECTURE.md §9.5).

  python aja.py tarkista-lahteet                 kokeilee jokaista aineistolähdettä pienellä pyynnöllä
  python aja.py aja --alue rovaniemi --vertaa <aurora_rovaniemi.gpkg>
  python aja.py aja --alue lappi                 koko Lappi; jatkaa siitä mihin jäi
  python aja.py kokoa --alue lappi               kokoaa valmiit ruudut GeoJSONiksi ja yhteenvedoksi
  python aja.py vertaa <tulos_tarkka.geojson> <aurora_rovaniemi.gpkg | kohdepaikat_v3.geojson>

Vertailun valinnat: --taso (oletus ehdokaspaikat_v3), --omat <tiedosto> [--omat-taso <taso>] = Pekan omat
revontulipaikat (GeoPackagen taso omat_paikat; osumat alle 300 m ja selvitys, miksi paikka jäi löytymättä).

Ohje: LUEMINUT.md.
"""
import argparse
import csv
import hashlib
import json
import logging
import os
import sys
import datetime
import time
import traceback

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import asetukset as A                                   # noqa: E402
import aineistot                                        # noqa: E402
import laskenta                                         # noqa: E402
import vertailu                                         # noqa: E402

loki = logging.getLogger('kohdepaikat')


def lokitus(tyo, alue):
    os.makedirs(tyo, exist_ok=True)
    try:                                # Windowsin konsoli: merkki, jota koodisivu ei tunne, ei saa kaataa ajoa
        sys.stdout.reconfigure(errors='replace')
    except Exception:
        pass
    loki.setLevel(logging.INFO)
    if loki.handlers:
        return
    muoto = logging.Formatter('%(asctime)s %(levelname)-7s %(message)s', '%Y-%m-%d %H:%M:%S')
    for h in (logging.StreamHandler(sys.stdout), logging.FileHandler(os.path.join(tyo, 'loki_%s.txt' % alue), encoding='utf-8')):
        h.setFormatter(muoto)
        loki.addHandler(h)


def versio():
    """Sääntöjen tiiviste: jos asetukset tai laskenta muuttuvat, valmiit ruudut lasketaan uudelleen (aineistot säilyvät)."""
    h = hashlib.md5()
    for nimi in ('asetukset.py', 'laskenta.py', 'viirs.py'):
        with open(os.path.join(A.TASSA, nimi), 'rb') as f:
            h.update(f.read().replace(b'\r\n', b'\n'))
    return h.hexdigest()[:12]


def alueen_ruudut(args, L):
    """Palauttaa (alueen nimi, ogr-geometria, ruudut)."""
    if args.bbox:
        b = tuple(float(v) for v in args.bbox.split(','))
        return 'bbox', aineistot.bbox_geom(b), aineistot.ruudukko(aineistot.bbox_geom(b), b)
    if args.alue == 'rovaniemi':
        b = A.ROVANIEMI_BBOX
        if args.vertaa:
            b = vertailu.ulottuvuus(args.vertaa, args.taso)
            loki.info('Testialue vertailutiedoston ulottuvuudesta: %s', ','.join('%.0f' % v for v in b))
        return 'rovaniemi', aineistot.bbox_geom(b), aineistot.ruudukko(aineistot.bbox_geom(b), b)
    g = L.lappi()
    return 'lappi', g, aineistot.ruudukko(g)


# Sovelluksen tiedostoon menevät kentät (ARCHITECTURE.md §9.5). Muut kentät jäävät vain tarkistustiedostoon.
SOVELLUS_KENTAT = ('pisteet', 'lahde', 'nimi', 'sektori_deg', 'sektori_suunta', 'aukea', 'tie_m', 'tieyhteys', 'talvitie',
                   'laavu_m', 'pysakointi_m', 'asunto_m', 'katuvaloalue', 'kajo', 'kajo_vahennys')


def tuloskansio(tyo, alue):
    return os.path.join(tyo, 'tulos', alue)


def aja(args):
    L = aineistot.Lahteet(args.tyo, args.viirs)
    nimi, geom, ruudut = alueen_ruudut(args, L)
    seuraa = []
    if args.vertaa and (args.omat or args.vertaa.lower().endswith('.gpkg')):
        try:
            seuraa = vertailu.omat_paikat(args.omat or args.vertaa, args.omat_taso)
            loki.info('Seurattavat omat paikat: %d', len(seuraa))
        except Exception as e:
            loki.warning('Omia paikkoja ei saatu luettua (%s); vertailu tehdään ilman niitä', e)
    if args.ruudut:
        halutut = set(args.ruudut.split(','))
        ruudut = [r for r in ruudut if r.tunnus in halutut]
    if args.enintaan:
        ruudut = ruudut[:args.enintaan]
    kansio = os.path.join(tuloskansio(args.tyo, nimi), 'ruudut')
    os.makedirs(kansio, exist_ok=True)
    v = versio()
    loki.info('Alue %s: %d ruutua, työkansio %s, sääntöversio %s', nimi, len(ruudut), args.tyo, v)
    if not L.avain:
        loki.error('Ympäristömuuttuja MML_API_KEY puuttuu.')
        return 2
    try:                                # koko alueen aineistot kerran: VIIRS + kajo, OSM, Lipas, Digiroadin pisteet
        L.valo()
        L.pisteet()
    except Exception:
        loki.error('Koko alueen aineistojen valmistelu epäonnistui:\n%s', traceback.format_exc())
        return 2
    t0, tehty, ohitettu, virheet, kestot = time.time(), 0, 0, [], []
    for i, ruutu in enumerate(ruudut):
        polku = os.path.join(kansio, ruutu.tunnus + '.json')
        if os.path.exists(polku) and not args.uudelleen:
            try:
                with open(polku, encoding='utf-8') as f:
                    if json.load(f).get('versio') == v:
                        ohitettu += 1
                        continue
                loki.info('%s: säännöt ovat muuttuneet, lasketaan uudelleen (aineistot välimuistista)', ruutu.tunnus)
            except Exception:
                loki.warning('%s: tulostiedosto on rikki, lasketaan uudelleen', ruutu.tunnus)
        loki.info('--- Ruutu %s (%d/%d) ---', ruutu.tunnus, i + 1, len(ruudut))
        t = time.time()
        try:
            piirteet, til = laskenta.laske_ruutu(ruutu, L, geom, seuraa)
            osa = polku + '.osa'
            with open(osa, 'w', encoding='utf-8') as f:
                json.dump({'versio': v, 'ruutu': ruutu.tunnus, 'tilasto': til, 'piirteet': piirteet}, f, ensure_ascii=False)
            os.replace(osa, polku)
            if os.path.exists(polku + '.virhe.txt'):
                os.remove(polku + '.virhe.txt')
            tehty += 1
            kestot.append(time.time() - t)
            jaljella = len(ruudut) - i - 1
            loki.info('%s valmis: %d ehdokasta (%d pysähdyspaikkaa %d:stä hyväksytty), %.1f min; jäljellä %d ruutua, arvio %.1f h',
                      ruutu.tunnus, til['ehdokkaat'], til['pysahdys_hyvaksytty'], til['pysahdyspaikat'],
                      (time.time() - t) / 60, jaljella, jaljella * (sum(kestot) / len(kestot)) / 3600)
        except KeyboardInterrupt:
            loki.warning('Keskeytetty. Aja sama komento uudelleen, niin ajo jatkuu ruudusta %s.', ruutu.tunnus)
            return 130
        except Exception as e:          # yksittäinen ruutu ei kaada ajoa
            virheet.append(ruutu.tunnus)
            loki.error('%s EPÄONNISTUI (%s). Ajo jatkuu seuraavasta ruudusta.\n%s', ruutu.tunnus, e, traceback.format_exc())
            with open(polku + '.virhe.txt', 'w', encoding='utf-8') as f:
                f.write(traceback.format_exc())
    loki.info('Ajo päättyi: %d laskettu, %d ohitettu valmiina, %d epäonnistui, kesto %.1f h',
              tehty, ohitettu, len(virheet), (time.time() - t0) / 3600)
    if virheet:
        loki.error('Epäonnistuneet ruudut: %s. Aja sama komento uudelleen: vain ne lasketaan.', ', '.join(virheet))
    ulos = kokoa_alue(args.tyo, nimi, [r.tunnus for r in ruudut])
    if args.vertaa and ulos:
        vertailu.vertaa(ulos, args.vertaa, args.taso, args.omat, args.omat_taso, rivit=tilastot(args.tyo, nimi))
    return 1 if virheet else 0


def tilastot(tyo, nimi):
    rk = os.path.join(tuloskansio(tyo, nimi), 'ruudut')
    ulos = []
    for f in sorted(os.listdir(rk)) if os.path.isdir(rk) else []:
        if f.endswith('.json'):
            with open(os.path.join(rk, f), encoding='utf-8') as fh:
                ulos.append(json.load(fh)['tilasto'])
    return ulos


def kokoa_alue(tyo, nimi, tunnukset=None):
    """Kokoaa ruutujen tulokset (WGS84) ja yhteenvedon.

    kohdepaikat_<alue>_<pvm>.geojson         sovelluksen tiedosto (vain SOVELLUS_KENTAT)
    kohdepaikat_<alue>_<pvm>_tarkka.geojson  kaikki kentät tarkistusta ja vertailua varten (palautetaan)
    """
    kansio = tuloskansio(tyo, nimi)
    rk = os.path.join(kansio, 'ruudut')
    tiedostot = sorted(f for f in os.listdir(rk) if f.endswith('.json')) if os.path.isdir(rk) else []
    if tunnukset is not None:
        tiedostot = [f for f in tiedostot if f[:-5] in set(tunnukset)]
    if not tiedostot:
        loki.warning('Ei valmiita ruutuja koottavaksi (%s)', rk)
        return None
    piirteet, rivit = [], []
    for f in tiedostot:
        with open(os.path.join(rk, f), encoding='utf-8') as fh:
            d = json.load(fh)
        piirteet += d['piirteet']
        rivit.append(d['tilasto'])
    ll = aineistot.tm35_wgs([(p['x'], p['y']) for p in piirteet])
    pvm = datetime.date.today().isoformat()
    ulos = None
    for paate, kentat in (('', SOVELLUS_KENTAT), ('_tarkka', None)):
        fc = {'type': 'FeatureCollection', 'name': 'kohdepaikat_' + nimi, 'features': [
            {'type': 'Feature', 'geometry': {'type': 'Point', 'coordinates': [round(lon, 6), round(lat, 6)]},
             'properties': p['properties'] if kentat is None else {k: p['properties'].get(k) for k in kentat}}
            for p, (lon, lat) in zip(piirteet, ll)]}
        ulos = os.path.join(kansio, 'kohdepaikat_%s_%s%s.geojson' % (nimi, pvm, paate))
        with open(ulos + '.osa', 'w', encoding='utf-8') as f:
            json.dump(fc, f, ensure_ascii=False, separators=(',', ':'))
        os.replace(ulos + '.osa', ulos)
        loki.info('GeoJSON%s: %s (%.1f Mt)', ' (kaikki kentät)' if paate else ' (sovellus)', ulos, os.path.getsize(ulos) / 1e6)
    kentat = ['ruutu', 'ehdokkaat', 'pisteet_70', 'pysahdyspaikat', 'pysahdys_hyvaksytty', 'pysahdys_tuloksessa', 'kesto_s',
              'reunapisteet', 'ei_korkeutta', 'tie_tai_taajama', 'poissulkualue', 'yovalo', 'horisonttiin', 'sektori_hylatty',
              'horisontti', 'pihapiiri', 'palstalohkot', 'ennen_harvennusta', 'talvitie', 'pohjoisen_saanto']
    csvp = os.path.join(kansio, 'yhteenveto_%s.csv' % nimi)
    with open(csvp, 'w', encoding='utf-8-sig', newline='') as f:
        w = csv.DictWriter(f, kentat, delimiter=';', extrasaction='ignore')
        w.writeheader()
        w.writerows(rivit)
        w.writerow({'ruutu': 'YHTEENSÄ', **{k: round(sum(r.get(k, 0) for r in rivit), 1) for k in kentat[1:]}})
    virheita = len([f for f in os.listdir(rk) if f.endswith('.virhe.txt')])
    loki.info('TULOS: %d ehdokasta, joista %d >= 70 pistettä; pysähdyspaikkoja hyväksytty %d / %d; %d ruutua%s',
              len(piirteet), sum(r.get('pisteet_70', 0) for r in rivit), sum(r.get('pysahdys_hyvaksytty', 0) for r in rivit),
              sum(r.get('pysahdyspaikat', 0) for r in rivit), len(rivit), (', %d ruutua epäonnistunut' % virheita) if virheita else '')
    loki.info('Yhteenveto: %s', csvp)
    return ulos


def main(argv=None):
    p = argparse.ArgumentParser(description='Kohdepaikkojen esilaskenta (Aurora Atlas Guide)')
    p.add_argument('komento', choices=['tarkista-lahteet', 'aja', 'kokoa', 'vertaa'])
    p.add_argument('tiedostot', nargs='*', help='vertaa: <tulos.geojson> <vertailu.gpkg>')
    p.add_argument('--alue', choices=['lappi', 'rovaniemi'], default='lappi')
    p.add_argument('--bbox', help='oma alue ETRS-TM35FIN: x0,y0,x1,y1')
    p.add_argument('--ruudut', help='vain nämä ruudut, esim. E400_N7350,E450_N7350')
    p.add_argument('--enintaan', type=int, help='laske enintään näin monta ruutua')
    p.add_argument('--tyo', default=A.TYO_OLETUS, help='työkansio (välimuisti, tulokset, loki); oletus %(default)s')
    p.add_argument('--viirs', default=A.VIIRS_OLETUS, help='VIIRS .tif.gz')
    p.add_argument('--vertaa', help='Rovaniemen QGIS-laskenta: aurora_rovaniemi.gpkg tai kohdepaikat_v3.geojson')
    p.add_argument('--taso', default='ehdokaspaikat_v3', help='vertailutaso (GeoPackage), oletus %(default)s')
    p.add_argument('--omat', help='omat revontulipaikat (GeoPackage: taso omat_paikat; tai GeoJSON); oletus: --vertaa-tiedoston taso omat_paikat')
    p.add_argument('--omat-taso', dest='omat_taso', help='omien paikkojen taso, jos se ei ole omat_paikat')
    p.add_argument('--uudelleen', action='store_true', help='laske myös valmiit ruudut uudelleen (aineistot välimuistista)')
    args = p.parse_args(argv)
    lokitus(args.tyo, 'bbox' if args.bbox else args.alue)
    if args.komento == 'tarkista-lahteet':
        n = aineistot.Lahteet(args.tyo, args.viirs).tarkista()
        loki.info('Lähteiden tarkistus: %s', 'kaikki kunnossa' if not n else '%d virhettä' % n)
        return 1 if n else 0
    if args.komento == 'kokoa':
        return 0 if kokoa_alue(args.tyo, 'bbox' if args.bbox else args.alue) else 1
    if args.komento == 'vertaa':
        if len(args.tiedostot) != 2:
            p.error('vertaa: anna <tulos.geojson> <vertailu.gpkg>')
        return 0 if vertailu.vertaa(args.tiedostot[0], args.tiedostot[1], args.taso, args.omat, args.omat_taso)['ok'] else 1
    return aja(args)


if __name__ == '__main__':
    sys.exit(main())
