#!/bin/bash
UA="kohdepaikat-esilaskenta/0.1 (tutkimus)"
g(){ echo; echo "=== $1"; curl -sS -L -m 60 -A "$UA" -o /tmp/o.bin -w "HTTP %{http_code} %{size_download} %{content_type}\n" "$1" || true; }
g "https://avoinapi.vaylapilvi.fi/vaylatiedot/digiroad/ows?service=WFS&version=2.0.0&request=GetCapabilities"
grep -o "<Name>[^<]*</Name>" /tmp/o.bin | sort -u | head -200
for l in dr_valaistu_tie dr_palvelupiste dr_palvelu dr_hoitoluokat_talvi dr_talvihoitoluokka dr_hoitoluokka_talvi; do
  g "https://avoinapi.vaylapilvi.fi/vaylatiedot/digiroad/ows?service=WFS&version=2.0.0&request=GetFeature&typeNames=digiroad:$l&count=2&outputFormat=application/json&srsName=EPSG:3067&bbox=430000,7360000,450000,7380000,EPSG:3067"
  head -c 2500 /tmp/o.bin
done
g "https://lipas.fi/geoserver/lipas/ows?service=WFS&version=2.0.0&request=GetCapabilities"
grep -o "<Name>[^<]*</Name>" /tmp/o.bin | grep -i -E "_30[0-9]_|_20[0-9]_|laavu|tupa" | head -40
grep -c "<Name>" /tmp/o.bin
g "https://lipas.fi/geoserver/lipas/ows?service=WFS&version=2.0.0&request=GetFeature&typeNames=lipas:lipas_301_laavu_kota_tai_kammi&count=2&outputFormat=application/json&srsName=EPSG:3067"
head -c 2500 /tmp/o.bin
g "https://api.lipas.fi/v2/sports-sites?type-codes=301&page-size=2"
head -c 2500 /tmp/o.bin
g "https://api.lipas.fi/v2/openapi.json"
head -c 600 /tmp/o.bin
g "https://lipas.fi/api/sports-places?typeCodes=301&pageSize=2&fields=name&fields=location.coordinates.wgs84&fields=type.typeCode"
head -c 1500 /tmp/o.bin
g "https://overpass-api.de/api/status"; cat /tmp/o.bin
g "https://www.nic.funet.fi/index/geodata/luke/vmi/"; grep -o 'href="[^"]*"' /tmp/o.bin | head -40
g "https://www.nic.funet.fi/index/geodata/luke/vmi/2023/"; grep -o 'href="[^"]*"' /tmp/o.bin | head -80
g "https://kartta.luke.fi/geoserver/MVMI/ows?service=WCS&version=2.0.1&request=GetCapabilities"
grep -o "<wcs:CoverageId>[^<]*</wcs:CoverageId>" /tmp/o.bin | head -80
g "https://kartta.luke.fi/geoserver/ows?service=WCS&version=2.0.1&request=GetCapabilities"
grep -o "<wcs:CoverageId>[^<]*</wcs:CoverageId>" /tmp/o.bin | grep -i -E "pituus|2023" | head -80
g "https://avoin-paikkatieto.maanmittauslaitos.fi/maastotiedot/features/v1/collections?f=json"; head -c 600 /tmp/o.bin
g "https://avoin-paikkatieto.maanmittauslaitos.fi/kiinteisto-avoin/simple-features/v3/collections?f=json"; head -c 600 /tmp/o.bin
g "https://avoin-karttakuva.maanmittauslaitos.fi/ortokuvat-ja-korkeusmallit/wcs/v2?service=WCS&version=2.0.1&request=GetCapabilities"; head -c 600 /tmp/o.bin
exit 0
