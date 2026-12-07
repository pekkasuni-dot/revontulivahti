"""Datasopimusten tunnukset (päätös 126, suni-data docs/sopimukset/aurora/).

Jokaisen meta-, kokotiedoston ja 7 vrk -ruudun juuressa kenttä "schema". Kentän lisääminen ei rikkonut vanhoja
lukijoita (sovellus 1.0/1.0.1 ja hälytysajo ohittavat tuntemattomat kentät). Rikkova muutos = uusi versio (/2) ja uusi
polku (/v2/) rinnalle; ks. suni-data docs/sopimukset/README.md.
"""

CLOUDS = "suni.clouds/1"   # clouds-<malli>-meta.json, clouds-ecmwf.json, e7d-*.json
WIND = "suni.wind/1"       # wind-<malli>-<taso>-meta.json, wind-ecmwf-<taso>.json
