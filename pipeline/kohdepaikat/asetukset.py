# -*- coding: utf-8 -*-
"""Kohdepaikkojen esilaskennan asetukset (ARCHITECTURE.md §9.5, päätökset 112, 113, 117 ja 118).

Kaikki säädettävät arvot ovat tässä tiedostossa. Säännöt ovat QGIS-laskennan v3 mukaiset (1.12.2026:
horisontti <= 10°, sektori >= 120°, pisteytys ja harvennus kuten tasossa ehdokaspaikat_v3). Rivit, joissa
lukee OLETUS, ovat tulkintoja tai uusia sääntöjä, joita ei ole verrattu QGIS-tulokseen. Ne tarkistetaan
Rovaniemen ajolla (aja.py aja --alue rovaniemi --vertaa ...) ennen koko Lapin ajoa.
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
HAKKUU_MAX_PITUUS_M = 2.0  # OLETUS: metsämaa, jonka puuston keskipituus on alle tämän, käsitellään aukeana
TUNTURI_MIN_KORKEUS_M = 400.0  # OLETUS: puuton metsämaa tämän yläpuolella (mpy) = "tunturi", muuten "hakkuuaukio"
PYSAHDYS_SADE_M = 100    # pysähdyspaikan paras kohta tältä säteeltä
PYSAHDYS_HILA_M = 20     # säteen sisältä kokeillaan pisteet tällä välillä
AUKEA_POHJOINEN_M = 70   # aukean tyyppi luetaan pisteen pohjoispuolelta enintään tältä matkalta
AUKEA_LAHIN_M = 50       # ... ja jos sieltä ei löydy, lähin aukea tältä säteeltä

# --- Horisontti -------------------------------------------------------------------------------
SUUNNAT = list(range(-90, 91, 5))            # 37 suuntaa pohjoisesta, astetta
SUUNNAT_KEHA = list(range(0, 360, 5))        # 72 suuntaa, koko kehä (leveyspiirin POHJOINEN_LEV pohjoispuolella)
POHJOINEN_LEV = 68.0     # OLETUS (päätös 118): tämän pohjoispuolella sektori saa olla mihin suuntaan tahansa
ETAISYYDET = (list(range(20, 200, 10)) + list(range(200, 1000, 20)) + list(range(1000, 3001, 50)))  # m; OLETUS: askel
SILMA_M = 1.7
HORISONTTI_MAX = 10.0    # astetta (päätös 118; ennen 3)
SEKTORI_MIN = 120        # astetta, yhtenäinen (päätös 118; ennen 60)

# --- Poissulku --------------------------------------------------------------------------------
LENTOKENTTA_M = 1500
ALUE_MIN_M2 = 10000      # varasto-, kaatopaikka- ja urheilualueet vähintään 1 ha
ALUE_M = 300
VIIRS_MAX = 10.0         # nW/cm²/sr, paikallinen yövalo
VIIRS_HILA_M = 500       # VIIRS näytteistetään 500 m hilaan (keskiarvo)

# --- Pihapiirit -------------------------------------------------------------------------------
ASUNTO_MAX_M = 2000      # asunto_m: etäisyys lähimpään asuin- tai lomarakennukseen, katto (kuten QGIS-viennissä)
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
KAJO_TAYSI = 1000.0      # kajo >= 1000 -> 20 pistettä; vähennys = round(clamp(20 × ln(kajo / 5) / ln(200), 0, 20))
KAJO_PISTEET = 20

# --- Huomautukset -----------------------------------------------------------------------------
KATUVALO_M = 50          # OLETUS: valaistu tie (Digiroad) näin lähellä -> katuvalohuomautus
TALVIHOITO_M = 300       # talvitie = 1, jos talvihoidettu tie on enintään näin kaukana ...
TALVIHOITO_LISA_M = 50   # ... ja enintään tie_m + tämä (lähin tie on se talvihoidettu tie tai melkein yhtä lähellä)
EI_LOYDY_M = 3000        # laavu_m ja pysakointi_m: tämä arvo = ei löytynyt (kuten QGIS-viennissä)
PYSAKOINTI_M = 150       # OLETUS: pysäköinti tällä säteellä -> "Pysäköinti"
LAAVU_LAHELLA_M = 1000   # OLETUS: laavu ilmoitetaan (kävelymatka) tältä säteeltä

# --- Seulontapisteet (QGIS v3): sektori + aukean tyyppi + tie + laavu − kajo, alaraja 0 -----------
P_SEKTORI = 40           # 40 × (sektori − 60) / 120: 120° = 20, 180° = 40; vähintään 180° = 40 (Pekka hyväksyi 1.12.2026)
P_SEKTORI_NOLLA = 60
P_SEKTORI_VALI = 120
P_AUKEA = 25             # 25 × kerroin
AUKEA_KERROIN = {'muu': 0.3, 'niitty': 0.5, 'suo': 0.7, 'pelto': 0.8, 'vesi': 1.0, '': 0.0,
                 'tunturi': 0.8, 'hakkuu': 0.5}          # tunturi ja hakkuu: OLETUS (päätös 118)
P_TIE = 20               # 20 × max(0, 1 − tie_m / 300)
P_LAAVU = ((300, 15), (1000, 7))     # laavu <= 300 m = 15, <= 1000 m = 7, muuten 0

# --- Harvennus --------------------------------------------------------------------------------
HARVENNUS_M = 500        # paras piste 500 m ruutua kohden
OHITUS_M = 150           # pysähdyspaikka ohittaa aukean pisteen tällä etäisyydellä
LAAVU_SAILYY_M = 500     # laavun (OSM + Lipas) lähin reunapiste säilyy, jos se on tällä säteellä

# --- Aineistot --------------------------------------------------------------------------------
MML_FEATURES = 'https://avoin-paikkatieto.maanmittauslaitos.fi/maastotiedot/features/v1'
MML_KIINTEISTO = 'https://avoin-paikkatieto.maanmittauslaitos.fi/kiinteisto-avoin/simple-features/v3'
MML_PALSTA_KOKOELMA = 'PalstanSijaintitiedot'
MML_WCS = 'https://avoin-karttakuva.maanmittauslaitos.fi/ortokuvat-ja-korkeusmallit/wcs/v2'
MML_DEM_COVERAGE = 'korkeusmalli_10m'
DEM_LOHKO_M = 20000      # korkeusmalli haetaan 2000 × 2000 px lohkoina
OGC_LIMIT = 5000

# Maastotietokannan kokoelmat: nimi -> (rooli, pakollinen). Rooli kertoo käytön laskennassa.
# Aukean tyypit piirretään järjestyksessä muu < niitty < suo < pelto < vesi (myöhempi voittaa).
MTK = {
    'avoinmetsamaa': ('muu', False), 'varvikko': ('muu', False), 'niitty': ('niitty', False),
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
# dr_hoitoluokat.arvo = hoitoluokka. Talvihoidettu autotie (QGIS v3, päätös 117): arvo < 8 tai >= 20.
# 8–10 ovat kävely- ja pyöräteiden luokkia tai muuta kuin talvihoitoa.
def talvihoidettu(arvo):
    return isinstance(arvo, (int, float)) and (arvo < 8 or arvo >= 20)

LIPAS_WFS = 'https://lipas.fi/geoserver/lipas/ows'
LIPAS_TASOT = ('lipas:lipas_301_laavu_kota_kammi', 'lipas:lipas_206_ruoanlaittopaikka')

OVERPASS = ('https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter',
            'https://overpass.kumi.systems/api/interpreter')
OSM_PALA_LON = 3          # haku 1° × 3° paloina (koko Lappi kerralla aikakatkeaa ruuhkassa)
OSM_YRITYKSET = 15
OSM_YHDISTA_M = 50       # sama laavu OSM:ssä ja Lipaksessa, jos alle 50 m
NAKOALA_TIE_MAX_M = 300  # näköalapaikka (OSM tourism=viewpoint) kelpaa, jos tie on enintään näin kaukana; muilta
                         # pysähdyspaikoilta tietä ei vaadita (Pekka hyväksyi 1.12.2026)

# Luke MVMI 2023, puuston keskipituus (dm), 16 m, koko maa yhtenä COG-tiedostona (1,9 Gt). Luetaan ikkuna kerrallaan
# (/vsicurl/); jos tiedosto on ladattu välimuistikansioon nimellä keskipituus_vmi1x_1923.tif, käytetään sitä.
LUKE_VMI = 'https://www.nic.funet.fi/index/geodata/luke/vmi/2023/keskipituus_vmi1x_1923.tif'
VMI_EI_TULOSTA = 32766   # pilvi tms., tulosta ei voitu laskea
VMI_EI_METSAA = 32767    # muu kuin metsä-, kitu- tai joutomaa, tai Suomen ulkopuolella
VMI_YKSIKKO_M = 0.1      # keskipituus desimetreinä

HTTP_YRITYKSET = 6
HTTP_ODOTUS_S = (5, 15, 45, 120, 300)
HTTP_AIKAKATKAISU_S = 180
