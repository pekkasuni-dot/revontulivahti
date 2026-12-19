# Hälytysajon tila (FCM)

Tämän haaran tekee työnkulku `.github/workflows/alert-fcm.yml` (main). Jokainen ajo korvaa haaran
yhdellä commitilla (historia ei kasva). Ei käyttäjä- eikä sijaintitietoja: vain ruututunnisteet.

- **state.json** - ruuduittain: yö, Bz-tila luokittain, lähetysajat tyypin ja luokan mukaan, yön lähetysmäärä (60 min väli, 2 h saman tyypin luokalle, enintään 4 yössä; päätös 117)
- **logs/VVVV-KK-PP.jsonl** - yksi rivi per ajo (UTC-päivä), 14 vrk
