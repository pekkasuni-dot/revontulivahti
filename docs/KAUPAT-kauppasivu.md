# Kauppasivujen tekstit (App Store ja Google Play)

> Tehtävä F, 29.11.2026, korjattu samana päivänä Pekan päätösten mukaan (alaotsikko, Apple-tili, tuotenimet, "el App Store"). **EI VIETY KAUPPOIHIN.** Suomi ja englanti = hyväksytyt tekstit (korjauksin);
> kiina (zh-Hans), espanja ja ranska käännetty englannin pohjalta (sovelluksen termit `i18n.js`, linjat
> MUISTIO-kielet.md: zh ja es sinuttelu, fr teitittely). Käännösraportti tiedoston lopussa.
>
> - **Kielet ja nimi (päätös 104):** App Storen ensisijainen kieli English (U.S.), Playn oletuskieli en-US; muut fi, es-ES,
>   fr-FR, zh-Hans/zh-CN. Ei es-419/es-MX. Kauppanimi "Aurora Atlas" kaikilla kielillä.
> - **Rajat:** App Storen alaotsikko 30, avainsanat 100, mainosteksti 170, Playn lyhyt kuvaus 80, pitkä kuvaus 4000 merkkiä (molemmat kaupat).
>   Pituus = merkkien (Unicode-merkkien) määrä, rivinvaihdot mukana yhtenä merkkinä kukin.
> - **Linkit:** fi `suniapps.com/fi/aurora/...`, muut kielet `suniapps.com/aurora/...` (englanninkieliset sivut).
>   Applen EULA-linkki sama kaikilla kielillä.
> - **App Store vs. Google Play:** erot vain TILAUSEHDOT-kappaleessa ja viimeisellä rivillä (Play: oma käyttöehtosivu).
> - **Ranska:** ennen merkkejä `: ; ? !` on sitova välilyönti (U+00A0, sama kuin `i18n.js`:ssä). Se ei näy,
>   mutta säilyy kopioitaessa koodilohkosta. Älä korvaa sitä tavallisella välilyönnillä.
> - Kopioi teksti koodilohkon sisältä sellaisenaan (ei Markdown-muotoilua, luettelomerkit ovat •-merkkejä).

## Pituudet yhdellä silmäyksellä

| Kieli | Alaotsikko / 30 | Lyhyt kuvaus / 80 | Pitkä, App Store / 4000 | Pitkä, Google Play / 4000 |
|---|---|---|---|---|
| fi | 29 | 79 | 1971 | 1877 |
| en | 27 | 75 | 1965 | 1874 |
| zh-Hans | 9 | 28 | 842 | 778 |
| es | 28 | 78 | 2211 | 2114 |
| fr | 30 | 74 | 2325 | 2237 |

## Suomi (fi)

### App Store

**Alaotsikko (Subtitle)** – 29 / 30 merkkiä

```text
Revontuliennuste, pilvikartta
```

**Avainsanat (Keywords)** – 97 / 100 merkkiä. Ei toistoa alaotsikon kanssa. "ennuste" on alaotsikon yhdyssanan "Revontuliennuste" osa, ei erillinen sana, joten pidetty.

```text
revontulet,revontuli,ennuste,sää,pilvet,pilvisyys,hälytys,kamera,avaruussää,kp,Lappi,aurinkotuuli
```

**Mainosteksti (Promotional text)** – 79 / 170 merkkiä (= Playn lyhyt kuvaus)

```text
Näkyvätkö revontulet tänä yönä? Katso ennuste, pilvet ja paras paikka kartalta.
```

**Kuvaus (Description)** – 1971 / 4000 merkkiä

```text
Aurora Atlas kertoo, missä ja milloin revontulia voi nähdä. Sovellus yhdistää revontuliennusteen ja pilviennusteen samalle kartalle, joten näet yhdellä silmäyksellä, kannattaako lähteä ja mihin suuntaan.

TÄMÄN YÖN JA 7 VUOROKAUDEN ENNUSTE
• Yön paras aika: revontulten mahdollisuus, Kp-indeksi ja pilvisyys tunneittain samassa kaaviossa
• Pimeän aika sekä kuun vaihe, nousu ja lasku
• Seitsemän yön ennuste yhdellä silmäyksellä

KARTTA
• Revontulten esiintymisalue (NOAA OVATION) ja pilvisyys kartalla
• Aikajana: selaa pilvien ja tuulen ennustetta 24 tuntia eteenpäin
• Kymmeniä revontulikameroita Suomesta, Ruotsista, Norjasta, Islannista, Grönlannista ja Pohjois-Amerikasta
• Omat paikat ja reittiohje lähimmälle ajettavalle tielle

AVARUUSSÄÄ
• Kp-ennuste, aurinkotuuli ja magneettikentän Bz-komponentti kaavioina

AURORA ATLAS PRO
• Revontulihälytykset omaan sijaintiin ja tallennettuihin paikkoihin, herkkyys valittavissa
• Ala-, keski- ja yläpilvet sekä sumu
• Pilvien satelliittikuva
• Kaikki säämallit kartalle: HARMONIE, ICON-EU, GFS ja Ilmatieteen laitoksen meteorologien ennuste (ECMWF on käytössä kaikille)
• Tuuli 1,5, 5,5 ja 9 kilometrin korkeudella
• Jopa 50 omaa paikkaa (ilmaisversiossa 2)

Pro on saatavilla kolmena vaihtoehtona: Pro 7 päivää, Pro 6 kuukautta ja Pro 1 vuosi. Hinnat näkyvät sovelluksessa ennen ostoa.

TILAUSEHDOT
6 kuukauden ja 1 vuoden tilaus uusiutuu automaattisesti, ellei sitä peruta viimeistään 24 tuntia ennen kauden päättymistä. Maksu veloitetaan Apple-tililtä. Tilausta voi hallita ja sen voi perua App Storen tiliasetuksista. Pro 7 päivää ei uusiudu.

Revontulet ovat luonnonilmiö, eikä mikään ennuste voi taata niiden näkymistä. Aurora Atlas auttaa valitsemaan parhaan ajan ja paikan.

Sovellus on suomeksi, englanniksi, kiinaksi, espanjaksi ja ranskaksi.

Tietosuojaseloste: https://suniapps.com/fi/aurora/privacy/
Käyttöehdot (Applen vakiokäyttöoikeussopimus): https://www.apple.com/legal/internet-services/itunes/dev/stdeula/
```

### Google Play

**Lyhyt kuvaus (Short description)** – 79 / 80 merkkiä

```text
Näkyvätkö revontulet tänä yönä? Katso ennuste, pilvet ja paras paikka kartalta.
```

**Pitkä kuvaus (Full description)** – 1877 / 4000 merkkiä

```text
Aurora Atlas kertoo, missä ja milloin revontulia voi nähdä. Sovellus yhdistää revontuliennusteen ja pilviennusteen samalle kartalle, joten näet yhdellä silmäyksellä, kannattaako lähteä ja mihin suuntaan.

TÄMÄN YÖN JA 7 VUOROKAUDEN ENNUSTE
• Yön paras aika: revontulten mahdollisuus, Kp-indeksi ja pilvisyys tunneittain samassa kaaviossa
• Pimeän aika sekä kuun vaihe, nousu ja lasku
• Seitsemän yön ennuste yhdellä silmäyksellä

KARTTA
• Revontulten esiintymisalue (NOAA OVATION) ja pilvisyys kartalla
• Aikajana: selaa pilvien ja tuulen ennustetta 24 tuntia eteenpäin
• Kymmeniä revontulikameroita Suomesta, Ruotsista, Norjasta, Islannista, Grönlannista ja Pohjois-Amerikasta
• Omat paikat ja reittiohje lähimmälle ajettavalle tielle

AVARUUSSÄÄ
• Kp-ennuste, aurinkotuuli ja magneettikentän Bz-komponentti kaavioina

AURORA ATLAS PRO
• Revontulihälytykset omaan sijaintiin ja tallennettuihin paikkoihin, herkkyys valittavissa
• Ala-, keski- ja yläpilvet sekä sumu
• Pilvien satelliittikuva
• Kaikki säämallit kartalle: HARMONIE, ICON-EU, GFS ja Ilmatieteen laitoksen meteorologien ennuste (ECMWF on käytössä kaikille)
• Tuuli 1,5, 5,5 ja 9 kilometrin korkeudella
• Jopa 50 omaa paikkaa (ilmaisversiossa 2)

Pro on saatavilla kolmena vaihtoehtona: Pro 7 päivää, Pro 6 kuukautta ja Pro 1 vuosi. Hinnat näkyvät sovelluksessa ennen ostoa.

TILAUSEHDOT
6 kuukauden ja 1 vuoden tilaus uusiutuu automaattisesti, kunnes se perutaan. Tilausta voi hallita ja sen voi perua Google Playn Tilaukset-kohdasta, ja peruutus tulee voimaan kauden lopussa. Pro 7 päivää ei uusiudu.

Revontulet ovat luonnonilmiö, eikä mikään ennuste voi taata niiden näkymistä. Aurora Atlas auttaa valitsemaan parhaan ajan ja paikan.

Sovellus on suomeksi, englanniksi, kiinaksi, espanjaksi ja ranskaksi.

Tietosuojaseloste: https://suniapps.com/fi/aurora/privacy/
Käyttöehdot: https://suniapps.com/fi/aurora/terms/
```

## English (en)

### App Store

**Alaotsikko (Subtitle)** – 27 / 30 merkkiä

```text
Aurora forecast & cloud map
```

**Avainsanat (Keywords)** – 99 / 100 merkkiä. Ei toistoa alaotsikon kanssa.

```text
northern,lights,borealis,kp,space,weather,solar,wind,alert,webcam,lapland,iceland,norway,tromso,sky
```

**Mainosteksti (Promotional text)** – 75 / 170 merkkiä (= Playn lyhyt kuvaus)

```text
Northern lights tonight? See the forecast, clouds and best spot on the map.
```

**Kuvaus (Description)** – 1965 / 4000 merkkiä

```text
Aurora Atlas shows where and when you can see the northern lights. It combines the aurora forecast and the cloud forecast on one map, so you can tell at a glance whether it's worth heading out and which way to go.

TONIGHT AND 7-DAY FORECAST
• Best time tonight: aurora chance, Kp index and cloud cover hour by hour in one chart
• Darkness hours plus moon phase, moonrise and moonset
• Seven-night outlook at a glance

MAP
• Aurora oval (NOAA OVATION) and cloud cover on the map
• Timeline: scroll the cloud and wind forecast 24 hours ahead
• Dozens of aurora cameras in Finland, Sweden, Norway, Iceland, Greenland and North America
• Saved places and directions to the nearest drivable road

SPACE WEATHER
• Kp forecast, solar wind and the Bz component of the magnetic field as charts

AURORA ATLAS PRO
• Aurora alerts for your location and saved places, with adjustable sensitivity
• Low, mid and high clouds and fog
• Satellite cloud imagery
• All weather models on the map: HARMONIE, ICON-EU, GFS and the Finnish Meteorological Institute's forecaster-edited forecast (ECMWF is available to everyone)
• Wind at 1.5, 5.5 and 9 km altitude
• Up to 50 saved places (2 in the free version)

Pro comes in three options: Pro 7 days, Pro 6 months and Pro 1 year. Prices are shown in the app before purchase.

SUBSCRIPTION TERMS
The 6-month and 1-year subscriptions renew automatically unless cancelled at least 24 hours before the end of the current period. Payment is charged to your Apple Account. You can manage and cancel your subscription in your App Store account settings. Pro 7 days does not renew.

The northern lights are a natural phenomenon, and no forecast can guarantee you will see them. Aurora Atlas helps you choose the best time and place.

Available in English, Finnish, Chinese, Spanish and French.

Privacy Policy: https://suniapps.com/aurora/privacy/
Terms of Use (Apple Standard EULA): https://www.apple.com/legal/internet-services/itunes/dev/stdeula/
```

### Google Play

**Lyhyt kuvaus (Short description)** – 75 / 80 merkkiä

```text
Northern lights tonight? See the forecast, clouds and best spot on the map.
```

**Pitkä kuvaus (Full description)** – 1874 / 4000 merkkiä

```text
Aurora Atlas shows where and when you can see the northern lights. It combines the aurora forecast and the cloud forecast on one map, so you can tell at a glance whether it's worth heading out and which way to go.

TONIGHT AND 7-DAY FORECAST
• Best time tonight: aurora chance, Kp index and cloud cover hour by hour in one chart
• Darkness hours plus moon phase, moonrise and moonset
• Seven-night outlook at a glance

MAP
• Aurora oval (NOAA OVATION) and cloud cover on the map
• Timeline: scroll the cloud and wind forecast 24 hours ahead
• Dozens of aurora cameras in Finland, Sweden, Norway, Iceland, Greenland and North America
• Saved places and directions to the nearest drivable road

SPACE WEATHER
• Kp forecast, solar wind and the Bz component of the magnetic field as charts

AURORA ATLAS PRO
• Aurora alerts for your location and saved places, with adjustable sensitivity
• Low, mid and high clouds and fog
• Satellite cloud imagery
• All weather models on the map: HARMONIE, ICON-EU, GFS and the Finnish Meteorological Institute's forecaster-edited forecast (ECMWF is available to everyone)
• Wind at 1.5, 5.5 and 9 km altitude
• Up to 50 saved places (2 in the free version)

Pro comes in three options: Pro 7 days, Pro 6 months and Pro 1 year. Prices are shown in the app before purchase.

SUBSCRIPTION TERMS
The 6-month and 1-year subscriptions renew automatically until cancelled. You can manage and cancel your subscription under Subscriptions in Google Play; cancellation takes effect at the end of the current period. Pro 7 days does not renew.

The northern lights are a natural phenomenon, and no forecast can guarantee you will see them. Aurora Atlas helps you choose the best time and place.

Available in English, Finnish, Chinese, Spanish and French.

Privacy Policy: https://suniapps.com/aurora/privacy/
Terms of Use: https://suniapps.com/aurora/terms/
```

## 简体中文 (zh-Hans)

### App Store

**Alaotsikko (Subtitle)** – 9 / 30 merkkiä

```text
极光预报与云量地图
```

**Avainsanat (Keywords)** – 79 / 100 merkkiä. Ei toistoa alaotsikon kanssa. "极光" poistettu annetusta listasta, koska se on alaotsikossa (极光预报); 极光指数 ja 追极光 pidetty (eri hakusanoja).

```text
北极光,极光指数,KP指数,太阳风,空间天气,磁暴,天气,拉普兰,芬兰,冰岛,挪威,特罗姆瑟,罗瓦涅米,追极光,摄像头,星空,极光预警,北欧,阿拉斯加,格陵兰
```

**Mainosteksti (Promotional text)** – 28 / 170 merkkiä (= Playn lyhyt kuvaus)

```text
今晚能看到极光吗？在地图上查看预报、云量和最佳观赏地点。
```

**Kuvaus (Description)** – 842 / 4000 merkkiä

```text
Aurora Atlas 告诉你在哪里、什么时候可以看到极光。应用将极光预报和云量预报整合在同一张地图上，让你一眼就能判断是否值得出门，以及该往哪个方向走。

今晚与 7 天预报
• 今晚最佳时间：极光机会、Kp 指数和云量逐小时显示在同一张图表中
• 黑夜时段，以及月相、月出和月落时间
• 未来七晚的预报一目了然

地图
• 地图上显示极光椭圆区（NOAA OVATION）和云量
• 时间轴：浏览未来 24 小时的云和风预报
• 芬兰、瑞典、挪威、冰岛、格陵兰和北美的数十个极光摄像头
• 我的地点，以及前往最近可通车道路的路线

空间天气
• Kp 预报、太阳风和磁场 Bz 分量图表

AURORA ATLAS PRO
• 针对你的位置和已保存地点的极光提醒，灵敏度可调
• 低云、中云、高云和雾
• 卫星云图
• 地图上可使用所有天气模型：HARMONIE、ICON-EU、GFS 以及芬兰气象研究所由预报员订正的预报（ECMWF 对所有用户开放）
• 1.5、5.5 和 9 km 高度的风
• 最多可保存 50 个地点（免费版为 2 个）

Pro 提供三种选择：Pro 7 天、Pro 6 个月和 Pro 1 年。购买前，价格会显示在应用中。

订阅条款
6 个月和 1 年订阅会自动续订，除非在当前订阅期结束前至少 24 小时取消。费用将从你的 Apple 账户中扣除。你可以在 App Store 账户设置中管理和取消订阅。Pro 7 天不会自动续订。

极光是一种自然现象，任何预报都无法保证你一定能看到。Aurora Atlas 帮助你选择最佳的时间和地点。

支持中文、英语、芬兰语、西班牙语和法语。

隐私政策：https://suniapps.com/aurora/privacy/
使用条款（Apple 标准最终用户许可协议）：https://www.apple.com/legal/internet-services/itunes/dev/stdeula/
```

### Google Play

**Lyhyt kuvaus (Short description)** – 28 / 80 merkkiä

```text
今晚能看到极光吗？在地图上查看预报、云量和最佳观赏地点。
```

**Pitkä kuvaus (Full description)** – 778 / 4000 merkkiä

```text
Aurora Atlas 告诉你在哪里、什么时候可以看到极光。应用将极光预报和云量预报整合在同一张地图上，让你一眼就能判断是否值得出门，以及该往哪个方向走。

今晚与 7 天预报
• 今晚最佳时间：极光机会、Kp 指数和云量逐小时显示在同一张图表中
• 黑夜时段，以及月相、月出和月落时间
• 未来七晚的预报一目了然

地图
• 地图上显示极光椭圆区（NOAA OVATION）和云量
• 时间轴：浏览未来 24 小时的云和风预报
• 芬兰、瑞典、挪威、冰岛、格陵兰和北美的数十个极光摄像头
• 我的地点，以及前往最近可通车道路的路线

空间天气
• Kp 预报、太阳风和磁场 Bz 分量图表

AURORA ATLAS PRO
• 针对你的位置和已保存地点的极光提醒，灵敏度可调
• 低云、中云、高云和雾
• 卫星云图
• 地图上可使用所有天气模型：HARMONIE、ICON-EU、GFS 以及芬兰气象研究所由预报员订正的预报（ECMWF 对所有用户开放）
• 1.5、5.5 和 9 km 高度的风
• 最多可保存 50 个地点（免费版为 2 个）

Pro 提供三种选择：Pro 7 天、Pro 6 个月和 Pro 1 年。购买前，价格会显示在应用中。

订阅条款
6 个月和 1 年订阅会自动续订，直至你取消为止。你可以在 Google Play 的“订阅”中管理和取消订阅，取消将在当前订阅期结束时生效。Pro 7 天不会自动续订。

极光是一种自然现象，任何预报都无法保证你一定能看到。Aurora Atlas 帮助你选择最佳的时间和地点。

支持中文、英语、芬兰语、西班牙语和法语。

隐私政策：https://suniapps.com/aurora/privacy/
使用条款：https://suniapps.com/aurora/terms/
```

## Español (es)

### App Store

**Alaotsikko (Subtitle)** – 28 / 30 merkkiä

```text
Previsión de auroras y nubes
```

**Avainsanat (Keywords)** – 94 / 100 merkkiä. Ei toistoa alaotsikon kanssa.

```text
boreales,kp,tiempo,espacial,solar,viento,alerta,cámara,laponia,islandia,noruega,finlandia,mapa
```

**Mainosteksti (Promotional text)** – 78 / 170 merkkiä (= Playn lyhyt kuvaus)

```text
¿Auroras esta noche? Mira la previsión, las nubes y el mejor lugar en el mapa.
```

**Kuvaus (Description)** – 2211 / 4000 merkkiä

```text
Aurora Atlas te muestra dónde y cuándo puedes ver la aurora boreal. Combina la previsión de auroras y la previsión de nubes en un solo mapa, para que sepas de un vistazo si merece la pena salir y hacia dónde ir.

ESTA NOCHE Y PREVISIÓN A 7 DÍAS
• Mejor momento de la noche: posibilidad de auroras, índice Kp y nubosidad hora a hora en un solo gráfico
• Horas de oscuridad, fase de la luna y hora de salida y puesta de la luna
• Previsión de siete noches de un vistazo

MAPA
• Óvalo auroral (NOAA OVATION) y nubosidad en el mapa
• Línea de tiempo: recorre la previsión de nubes y viento hasta 24 horas por delante
• Decenas de cámaras de auroras en Finlandia, Suecia, Noruega, Islandia, Groenlandia y Norteamérica
• Lugares guardados e indicaciones para llegar a la carretera transitable más cercana

CLIMA ESPACIAL
• Previsión del índice Kp, viento solar y componente Bz del campo magnético en gráficos

AURORA ATLAS PRO
• Alertas de auroras para tu ubicación y tus lugares guardados, con sensibilidad ajustable
• Nubes bajas, medias y altas, y niebla
• Imágenes de nubes por satélite
• Todos los modelos meteorológicos en el mapa: HARMONIE, ICON-EU, GFS y la previsión editada por los meteorólogos del Instituto Meteorológico de Finlandia (ECMWF está disponible para todos)
• Viento a 1,5, 5,5 y 9 km de altitud
• Hasta 50 lugares guardados (2 en la versión gratuita)

Pro está disponible en tres opciones: Pro 7 días, Pro 6 meses y Pro 1 año. Los precios se muestran en la app antes de la compra.

CONDICIONES DE LA SUSCRIPCIÓN
Las suscripciones de 6 meses y de 1 año se renuevan automáticamente, salvo que se cancelen al menos 24 horas antes de que termine el periodo actual. El pago se carga en tu Cuenta de Apple. Puedes gestionar y cancelar la suscripción en los ajustes de tu cuenta del App Store. Pro 7 días no se renueva.

La aurora boreal es un fenómeno natural y ninguna previsión puede garantizar que la veas. Aurora Atlas te ayuda a elegir el mejor momento y el mejor lugar.

Disponible en español, inglés, finés, chino y francés.

Política de privacidad: https://suniapps.com/aurora/privacy/
Condiciones de uso (EULA estándar de Apple): https://www.apple.com/legal/internet-services/itunes/dev/stdeula/
```

### Google Play

**Lyhyt kuvaus (Short description)** – 78 / 80 merkkiä

```text
¿Auroras esta noche? Mira la previsión, las nubes y el mejor lugar en el mapa.
```

**Pitkä kuvaus (Full description)** – 2114 / 4000 merkkiä

```text
Aurora Atlas te muestra dónde y cuándo puedes ver la aurora boreal. Combina la previsión de auroras y la previsión de nubes en un solo mapa, para que sepas de un vistazo si merece la pena salir y hacia dónde ir.

ESTA NOCHE Y PREVISIÓN A 7 DÍAS
• Mejor momento de la noche: posibilidad de auroras, índice Kp y nubosidad hora a hora en un solo gráfico
• Horas de oscuridad, fase de la luna y hora de salida y puesta de la luna
• Previsión de siete noches de un vistazo

MAPA
• Óvalo auroral (NOAA OVATION) y nubosidad en el mapa
• Línea de tiempo: recorre la previsión de nubes y viento hasta 24 horas por delante
• Decenas de cámaras de auroras en Finlandia, Suecia, Noruega, Islandia, Groenlandia y Norteamérica
• Lugares guardados e indicaciones para llegar a la carretera transitable más cercana

CLIMA ESPACIAL
• Previsión del índice Kp, viento solar y componente Bz del campo magnético en gráficos

AURORA ATLAS PRO
• Alertas de auroras para tu ubicación y tus lugares guardados, con sensibilidad ajustable
• Nubes bajas, medias y altas, y niebla
• Imágenes de nubes por satélite
• Todos los modelos meteorológicos en el mapa: HARMONIE, ICON-EU, GFS y la previsión editada por los meteorólogos del Instituto Meteorológico de Finlandia (ECMWF está disponible para todos)
• Viento a 1,5, 5,5 y 9 km de altitud
• Hasta 50 lugares guardados (2 en la versión gratuita)

Pro está disponible en tres opciones: Pro 7 días, Pro 6 meses y Pro 1 año. Los precios se muestran en la app antes de la compra.

CONDICIONES DE LA SUSCRIPCIÓN
Las suscripciones de 6 meses y de 1 año se renuevan automáticamente hasta que las canceles. Puedes gestionar y cancelar la suscripción en el apartado Suscripciones de Google Play; la cancelación se aplica al final del periodo actual. Pro 7 días no se renueva.

La aurora boreal es un fenómeno natural y ninguna previsión puede garantizar que la veas. Aurora Atlas te ayuda a elegir el mejor momento y el mejor lugar.

Disponible en español, inglés, finés, chino y francés.

Política de privacidad: https://suniapps.com/aurora/privacy/
Condiciones de uso: https://suniapps.com/aurora/terms/
```

## Français (fr)

### App Store

**Alaotsikko (Subtitle)** – 30 / 30 merkkiä

```text
Aurores et nuages : prévisions
```

**Avainsanat (Keywords)** – 97 / 100 merkkiä. Ei toistoa alaotsikon kanssa.

```text
boréales,kp,météo,spatiale,vent,solaire,alerte,caméra,laponie,islande,norvège,finlande,carte,ciel
```

**Mainosteksti (Promotional text)** – 74 / 170 merkkiä (= Playn lyhyt kuvaus)

```text
Des aurores ce soir ? Prévisions, nuages et meilleur endroit sur la carte.
```

**Kuvaus (Description)** – 2325 / 4000 merkkiä

```text
Aurora Atlas vous indique où et quand observer des aurores boréales. L’application réunit la prévision des aurores et la prévision nuageuse sur une même carte : vous voyez d’un coup d’œil s’il vaut la peine de sortir, et dans quelle direction.

CETTE NUIT ET PRÉVISIONS À 7 JOURS
• Meilleur moment de la nuit : chances d’aurores, indice Kp et nébulosité heure par heure dans un même graphique
• Heures d’obscurité, phase de la lune, lever et coucher de la lune
• Les sept prochaines nuits en un coup d’œil

CARTE
• Ovale auroral (NOAA OVATION) et nébulosité sur la carte
• Frise : faites défiler les prévisions de nuages et de vent sur les 24 prochaines heures
• Des dizaines de caméras d’aurores en Finlande, en Suède, en Norvège, en Islande, au Groenland et en Amérique du Nord
• Lieux enregistrés et itinéraire vers la route carrossable la plus proche

MÉTÉO SPATIALE
• Prévision de l’indice Kp, vent solaire et composante Bz du champ magnétique en graphiques

AURORA ATLAS PRO
• Alertes aurores pour votre position et vos lieux enregistrés, sensibilité réglable
• Nuages bas, moyens et hauts, et brouillard
• Nuages par satellite
• Tous les modèles météo sur la carte : HARMONIE, ICON-EU, GFS et la prévision expertisée par les prévisionnistes de l’Institut météorologique finlandais (ECMWF est accessible à tous)
• Vent à 1,5, 5,5 et 9 km d’altitude
• Jusqu’à 50 lieux enregistrés (2 dans la version gratuite)

Pro est proposé en trois formules : Pro 7 jours, Pro 6 mois et Pro 1 an. Les prix sont affichés dans l’application avant l’achat.

CONDITIONS D’ABONNEMENT
Les abonnements de 6 mois et d’un an se renouvellent automatiquement, sauf résiliation au moins 24 heures avant la fin de la période en cours. Le paiement est débité de votre compte Apple. Vous pouvez gérer et résilier votre abonnement dans les réglages de votre compte App Store. Pro 7 jours ne se renouvelle pas.

Les aurores boréales sont un phénomène naturel, et aucune prévision ne peut garantir que vous les verrez. Aurora Atlas vous aide à choisir le meilleur moment et le meilleur endroit.

Application disponible en français, anglais, finnois, chinois et espagnol.

Politique de confidentialité : https://suniapps.com/aurora/privacy/
Conditions d’utilisation (CLUF standard d’Apple) : https://www.apple.com/legal/internet-services/itunes/dev/stdeula/
```

### Google Play

**Lyhyt kuvaus (Short description)** – 74 / 80 merkkiä

```text
Des aurores ce soir ? Prévisions, nuages et meilleur endroit sur la carte.
```

**Pitkä kuvaus (Full description)** – 2237 / 4000 merkkiä

```text
Aurora Atlas vous indique où et quand observer des aurores boréales. L’application réunit la prévision des aurores et la prévision nuageuse sur une même carte : vous voyez d’un coup d’œil s’il vaut la peine de sortir, et dans quelle direction.

CETTE NUIT ET PRÉVISIONS À 7 JOURS
• Meilleur moment de la nuit : chances d’aurores, indice Kp et nébulosité heure par heure dans un même graphique
• Heures d’obscurité, phase de la lune, lever et coucher de la lune
• Les sept prochaines nuits en un coup d’œil

CARTE
• Ovale auroral (NOAA OVATION) et nébulosité sur la carte
• Frise : faites défiler les prévisions de nuages et de vent sur les 24 prochaines heures
• Des dizaines de caméras d’aurores en Finlande, en Suède, en Norvège, en Islande, au Groenland et en Amérique du Nord
• Lieux enregistrés et itinéraire vers la route carrossable la plus proche

MÉTÉO SPATIALE
• Prévision de l’indice Kp, vent solaire et composante Bz du champ magnétique en graphiques

AURORA ATLAS PRO
• Alertes aurores pour votre position et vos lieux enregistrés, sensibilité réglable
• Nuages bas, moyens et hauts, et brouillard
• Nuages par satellite
• Tous les modèles météo sur la carte : HARMONIE, ICON-EU, GFS et la prévision expertisée par les prévisionnistes de l’Institut météorologique finlandais (ECMWF est accessible à tous)
• Vent à 1,5, 5,5 et 9 km d’altitude
• Jusqu’à 50 lieux enregistrés (2 dans la version gratuite)

Pro est proposé en trois formules : Pro 7 jours, Pro 6 mois et Pro 1 an. Les prix sont affichés dans l’application avant l’achat.

CONDITIONS D’ABONNEMENT
Les abonnements de 6 mois et d’un an se renouvellent automatiquement jusqu’à leur résiliation. Vous pouvez gérer et résilier votre abonnement dans la rubrique Abonnements de Google Play ; la résiliation prend effet à la fin de la période en cours. Pro 7 jours ne se renouvelle pas.

Les aurores boréales sont un phénomène naturel, et aucune prévision ne peut garantir que vous les verrez. Aurora Atlas vous aide à choisir le meilleur moment et le meilleur endroit.

Application disponible en français, anglais, finnois, chinois et espagnol.

Politique de confidentialité : https://suniapps.com/aurora/privacy/
Conditions d’utilisation : https://suniapps.com/aurora/terms/
```

## Käännösraportti

### 1. Pekan päätökset 29.11.2026 (toteutettu)
- Suomen alaotsikko "Revontuliennuste, pilvikartta" (29; alkuperäinen 31 ylitti rajan).
- Apple ID -> Applen nykyinen nimi: fi "Apple-tili", en "Apple Account", zh "Apple 账户", es "Cuenta de Apple", fr "compte Apple".
- Tuotteet päätöksen 98 nimillä (`pro.prod.*.name`): fi Pro 7 päivää / Pro 6 kuukautta / Pro 1 vuosi, en Pro 7 days / Pro 6 months / Pro 1 year,
  zh Pro 7 天 / Pro 6 个月 / Pro 1 年, es Pro 7 días / Pro 6 meses / Pro 1 año, fr Pro 7 jours / Pro 6 mois / Pro 1 an. Ei "passia" missään.
- Espanja "el App Store" (Applen oma merkki "Descárgalo en el App Store").
- Hyväksytty sellaisenaan: es- ja fr-alaotsikot, kielirivien järjestys (oma kieli ensin) ja muut valinnat.

### 2. Termivalinnat (sovelluksen `i18n.js`:n mukaan)
| Englanti | zh-Hans | es | fr | Huomio |
|---|---|---|---|---|
| aurora chance | 极光机会 | posibilidad de auroras | chances d’aurores | Päätös 69: 机会 / Posibilidad / Chances |
| Kp index | Kp 指数 | índice Kp | indice Kp | `swc.name.kp` |
| Timeline | 时间轴 | línea de tiempo | frise | fr: sovelluksessa "frise" (`intro.s.time`) |
| Saved places | 我的地点 / 已保存地点 | lugares guardados | lieux enregistrés | Sovelluksen otsikko on 我的地点 / Mis lugares / Mes lieux; es/fr-listassa käytin kuvailevaa muotoa, zh:ssa sovelluksen nimeä |
| directions | 路线 | indicaciones para llegar | itinéraire | `nav.directions` (es "Cómo llegar") |
| Space weather | 空间天气 | clima espacial | météo spatiale | `sw.title` |
| Aurora alerts | 极光提醒 | alertas de auroras | alertes aurores | `alerts.title` |
| sensitivity | 灵敏度 | sensibilidad | sensibilité | `alerts.sens.title` |
| low/mid/high clouds, fog | 低云、中云、高云和雾 | nubes bajas, medias y altas; niebla | nuages bas, moyens et hauts ; brouillard | `cloud.layer.*.long` |
| Satellite cloud imagery | 卫星云图 | imágenes de nubes por satélite | nuages par satellite | zh/fr = `pro.f.satelliteClouds.name` |
| forecaster-edited forecast | 由预报员订正的预报 | previsión editada por los meteorólogos | prévision expertisée par les prévisionnistes | Sovelluksen 订正 / editada / expertisée + "meteorologit" lähdetekstistä |
| Pro 7 days | Pro 7 天 | Pro 7 días | Pro 7 jours | `pro.prod.pass7d.name`, päätös 98 |
| Aurora oval | 极光椭圆区 | óvalo auroral | ovale auroral | Ei sovelluksessa; vakiintuneet alan termit |
| northern lights | 极光 | aurora boreal / auroras | aurores boréales / aurores | Sovellus käyttää lyhyttä muotoa (极光 / Auroras / Aurores) |

### 3. Kohdat, joista en ole varma
1. Ratkaistu (kohta 1): tuotenimet, Apple-tili ja espanjan artikkeli.
2. **es alaotsikko** "Previsión de auroras y nubes" (28): "kartta" jäi pois, koska "y mapa de nubes" ei mahdu 30 merkkiin.
3. **fr alaotsikko** "Aurores et nuages : prévisions" (30, tasan raja sitovan välilyönnin kanssa). Lyhyempi vaihtoehto
   "Prévisions aurores et nuages" (28) on kauppakielessä tavallinen mutta kieliopillisesti tiiviimpi.
4. **Kielirivi:** suomenkielinen teksti mainitsee oman kielen ensin, joten jokaisessa käännöksessä oma kieli on ensin
   (zh 中文…, es español…, fr français…). Espanjassa suomen kieli "finés" (RAE suosittaa; "finlandés" myös yleinen).
5. **zh EULA-nimi:** "Apple 标准最终用户许可协议". Applen oma kiinankielinen nimitys voi olla eri; linkki sama.
6. **zh Google Play:** Play ei toimi Manner-Kiinassa; zh-Hans-kuvaus näkyy muualla asuville kiinankielisille. Ei vaikuta tekstiin.
7. **fr "Ovale auroral" ja es "Óvalo auroral"** ovat alan termejä; suomen lähde puhuu "esiintymisalueesta". Jos halutaan
   yleiskielisempi: fr "Zone des aurores", es "Zona de auroras".
8. **Tilausehtojen oikeudellinen muotoilu** (kaikki käännökset): käänsin englannin sisällön tarkasti, mutta en ole
    tarkistanut, vastaavatko sanamuodot Applen tai Googlen omia kielikohtaisia mallitekstejä.
