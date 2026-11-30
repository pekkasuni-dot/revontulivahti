# -*- coding: utf-8 -*-
"""Kohdepaikkojen esilaskennan asetukset (ARCHITECTURE.md §9.5, päätökset 112 ja 113).

Kaikki säädettävät arvot ovat tässä tiedostossa. Rivit, joissa lukee OLETUS, ovat tulkintoja:
ARCHITECTURE.md antaa säännön mutta ei tarkkaa arvoa, eikä Rovaniemen QGIS-testin tiedostoja ollut
käytettävissä skriptiä kirjoitettaessa. Ne tarkistetaan vertaamalla Rovaniemen ajoa tiedostoon
aurora_rovaniemi.gpkg / ehdokaspaikat_v2 (tarkista.py) ennen koko Lapin ajoa.
"""
import os

# --- Polut -----------------------------------------------------------------------------------
TASSA = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(TASSA))
TYO_OLETUS = os.environ.get('KOHDEPAIKAT_TYO') or os.path.join(TASSA, 'tyo')
VIIRS_OLETUS = os.environ.get('KOHDEPAIKAT_VIIRS') or (
    'C:/Users/Pekka/Documents/QGIS/Aurora_kohdepaikat/data/'
    'VNL_npp_2025_global_vcmslcfg_v2_c202604011200.average_masked.dat.tif.gz')
KUNNAT_JSON = os.path.join(REPO, 'data', 'kunnat.json')
USER_AGENT = 'AuroraAtlas-kohdepaikat/1.0 (esilaskenta; https://github.com/pekkasuni-dot/revontulivahti)'

# --- Alue ja ruudut ---------------------------------------------------------------------------
EPSG = 3067
RUUTU_M = 50000          # ruudun koko
REUNA_M = 3000           # reunavara (horisontti 3 km)
PIX = 10                 # laskentahilan koko, m (= MML korkeusmalli 10 m)
YDIN_LISA_M = 200        # ehdokkaat lasketaan näin paljon ytimen ulkopuolelta (150 m:n sääntö ruudun rajalla)
LAPIN_KUNNAT = ('Enontekiö Inari Kemi Kemijärvi Keminmaa Kittilä Kolari Muonio Pelkosenniemi Pello Posio Ranua '
                'Rovaniemi Salla Savukoski Simo Sodankylä Tervola Tornio Utsjoki Ylitornio').split()
# Rovaniemen testialue 80 × 80 km. OLETUS: keskipiste Rovaniemen keskusta; tarkka alue otetaan
# vertailutiedoston ulottuvuudesta, kun ajo käynnistetään valinnalla --vertaa <gpkg>.
ROVANIEMI_BBOX = (403000, 7337000, 483000, 7417000)

# --- Ehdokkaat --------------------------------------------------------------------------------
REUNA_VALI_M = 50        # eteläreunan pisteet 50 m välein
TIE_MAX_M = 300          # tie enintään 300 m
AUKEA_MIN_HA = 0.5       # OLETUS: tätä pienemmät aukeat jätetään pois (rasterin siivous)
HAKKUU_MAX_PITUUS_M = 2.0  # OLETUS: metsämaa, jonka puuston keskipituus on alle tämän, on hakkuuaukio/taimikko
PYSAHDYS_SADE_M = 100    # pysähdyspaikan paras kohta tältä säteeltä
PYSAHDYS_HILA_M = 20     # OLETUS: säteen sisältä kokeillaan pisteet tällä välillä

# --- Horisontti -------------------------------------------------------------------------------
SUUNNAT = list(range(-90, 91, 5))            # 37 suuntaa pohjoisesta, astetta
ETAISYYDET = (list(range(20, 200, 10)) + list(range(200, 1000, 20)) + list(range(1000, 3001, 50)))  # m; OLETUS: askel
SILMA_M = 1.7
HORISONTTI_MAX = 3.0     # astetta
SEKTORI_MIN = 60         # astetta, yhtenäinen

# --- Poissulku --------------------------------------------------------------------------------
LENTOKENTTA_M = 1500
ALUE_MIN_M2 = 10000      # varasto-, kaatopaikka- ja urheilualueet vähintään 1 ha
ALUE_M = 300
VIIRS_MAX = 10.0         # nW/cm²/sr, paikallinen yövalo
VIIRS_HILA_M = 500       # VIIRS näytteistetään 500 m hilaan (keskiarvo)

# --- Pihapiirit -------------------------------------------------------------------------------
PIHA_RAKENNUS_M = 100    # palstat haetaan vain, jos ehdokas on näin lähellä asuin- tai lomarakennusta
PIHA_PALSTA_MAX_M2 = 20000
PIHA_VAPAUTUS_M = 150    # laavu tai yleinen pysäköinti tällä säteellä -> ei karsita
PIHA_KAYTTO = (1, 3)     # MML rakennus.kayttotarkoitus: 1 asuin, 3 loma
PALSTA_LOHKO_M = 5000    # palstat haetaan tämän kokoisina lohkoina

# --- Valosaaste -------------------------------------------------------------------------------
KAJO_SADE_KM = 60
KAJO_POTENSSI = -2.5
KAJO_MIN_KM = 0.5        # OLETUS: lähin mukaan otettava etäisyys (500 m hilan naapuri)
KAJO_NOLLA = 5.0         # kajo <= 5 -> 0 pistettä
KAJO_TAYSI = 1000.0      # kajo >= 1000 -> 20 pistettä
KAJO_PISTEET = 20

# --- Huomautukset -----------------------------------------------------------------------------
KATUVALO_M = 50          # OLETUS: valaistu tie (Digiroad) näin lähellä -> katuvalohuomautus
TALVIHOITO_M = 300
PYSAKOINTI_M = 150       # OLETUS: pysäköinti tällä säteellä -> "Pysäköinti"
LAAVU_LAHELLA_M = 1000   # OLETUS: laavu ilmoitetaan (kävelymatka) tältä säteeltä

# --- Seulontapisteet: sektori 40 + aukean tyyppi 25 + tien läheisyys 20 + laavu 15 − kajo -----
P_SEKTORI = 40           # OLETUS: lineaarinen, 180° = 40 (60° = 13,3)
P_AUKEA = {'vesi': 25, 'suo': 25, 'pelto': 20, 'muu': 15, 'hakkuu': 10, '': 0}   # OLETUS: jako tyypeittäin
P_TIE = 20               # OLETUS: <= 50 m = 20, lineaarisesti 0:aan 300 m:ssä
P_TIE_TAYSI_M = 50
P_LAAVU = 15             # OLETUS: <= 150 m = 15, lineaarisesti 0:aan 500 m:ssä
P_LAAVU_TAYSI_M = 150
P_LAAVU_NOLLA_M = 500

# --- Harvennus --------------------------------------------------------------------------------
HARVENNUS_M = 500        # paras piste 500 m ruutua kohden
OHITUS_M = 150           # pysähdyspaikka ohittaa aukean pisteen tällä etäisyydellä
LAAVU_SAILYY_M = 500     # OLETUS: laavun lähin piste säilyy, jos se on tällä säteellä

# --- Aineistot --------------------------------------------------------------------------------
MML_FEATURES = 'https://avoin-paikkatieto.maanmittauslaitos.fi/maastotiedot/features/v1'
MML_KIINTEISTO = 'https://avoin-paikkatieto.maanmittauslaitos.fi/kiinteisto-avoin/simple-features/v3'
MML_PALSTA_KOKOELMA = 'PalstanSijaintitiedot'
MML_WCS = 'https://avoin-karttakuva.maanmittauslaitos.fi/ortokuvat-ja-korkeusmallit/wcs/v2'
MML_DEM_COVERAGE = 'korkeusmalli_10m'
DEM_LOHKO_M = 20000      # korkeusmalli haetaan 2000 × 2000 px lohkoina
OGC_LIMIT = 5000

# Maastotietokannan kokoelmat: nimi -> (rooli, pakollinen). Rooli kertoo käytön laskennassa.
# Aukean tyypit piirretään järjestyksessä muu < suo < pelto < vesi (myöhempi voittaa).
MTK = {
    'avoinmetsamaa': ('muu', False), 'varvikko': ('muu', False), 'niitty': ('muu', False),
    'kallioalue': ('muu', False), 'hietikko': ('muu', False),
    'suo': ('suo', True), 'pelto': ('pelto', True),
    'jarvi': ('vesi', True), 'virtavesialue': ('vesi', True), 'meri': ('vesi', False),
    'tieviiva': ('tie', True), 'rakennus': ('rakennus', True),
    'taajaanrakennettualue': ('taajama', True),
    'lentokenttaalue': ('lentokentta', False),
    'varastoalue': ('alue', False), 'kaatopaikka': ('alue', False), 'urheilujavirkistysalue': ('alue', False),
}
SUO_AVOIN = (35411, 35421)                     # puuton suo (helppo- ja vaikeakulkuinen)
TIE_LUOKAT = (12111, 12112, 12121, 12122, 12131, 12132, 12141)   # autotiet Ia–IIIb ja ajotie; ei polkuja

DIGIROAD_WFS = 'https://avoinapi.vaylapilvi.fi/vaylatiedot/digiroad/ows'
DIGIROAD_VALAISTU = 'digiroad:dr_valaistu_tie'
DIGIROAD_PALVELU = 'digiroad:dr_palvelu'
DIGIROAD_HOITO = 'digiroad:dr_hoitoluokat'
DIGIROAD_LEVAHDYS = (6,)                       # dr_palvelu.tyyppi: levähdysalue
DIGIROAD_PYSAKOINTI = (12, 18)                 # pysäköintialue, raskaan liikenteen pysäköinti (pysäköintitieto, ei ehdokas)
# dr_hoitoluokat.arvo = talvihoitoluokka. OLETUS (Digiroadin koodisto): 1 IsE, 2 Is, 3 I, 4 Ib, 5 Ic, 6 II, 7 III,
# 8 L; 9 K1 ja 10 K2 ovat kävely- ja pyöräteitä eivätkä kelpaa "talvihoidetuksi tieksi".
DIGIROAD_TALVI_ARVOT = (1, 2, 3, 4, 5, 6, 7, 8)

LIPAS_WFS = 'https://lipas.fi/geoserver/lipas/ows'
LIPAS_TASOT = ('lipas:lipas_301_laavu_kota_kammi', 'lipas:lipas_206_ruoanlaittopaikka')

OVERPASS = ('https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter',
            'https://overpass.kumi.systems/api/interpreter')
OSM_PALA_LON = 3          # haku 1° × 3° paloina (koko Lappi kerralla aikakatkeaa ruuhkassa)
OSM_YRITYKSET = 15
OSM_YHDISTA_M = 50       # sama laavu OSM:ssä ja Lipaksessa, jos alle 50 m

# Luke MVMI 2023, puuston keskipituus (dm), 16 m, koko maa yhtenä COG-tiedostona (1,9 Gt). Luetaan ikkuna kerrallaan
# (/vsicurl/); jos tiedosto on ladattu välimuistikansioon nimellä keskipituus_vmi1x_1923.tif, käytetään sitä.
LUKE_VMI = 'https://www.nic.funet.fi/index/geodata/luke/vmi/2023/keskipituus_vmi1x_1923.tif'
VMI_EI_TULOSTA = 32766   # pilvi tms., tulosta ei voitu laskea
VMI_EI_METSAA = 32767    # muu kuin metsä-, kitu- tai joutomaa, tai Suomen ulkopuolella
VMI_YKSIKKO_M = 0.1      # keskipituus desimetreinä

HTTP_YRITYKSET = 6
HTTP_ODOTUS_S = (5, 15, 45, 120, 300)
HTTP_AIKAKATKAISU_S = 180
