/* ══════════════════════════════════════════════════════════════
   Revontulivahti — käännökset (2026-10)
   ──────────────────────────────────────────────────────────────
   KAIKKI käyttöliittymän tekstit kielittäin tässä tiedostossa.
   - Avain sama kaikilla kielillä; {nimi} = paikkamerkki (t(avain, {nimi:..})).
   - Puuttuva avain -> englanti -> suomi -> avain itse (ks. t()).
   - Päivämäärät ja kellonajat EIVÄT ole täällä: ne muotoillaan
     Intl-rajapinnalla kielen localen mukaan (LANG_META.locale).
   - Karttojen paikannimet tulevat tiileistä (name:fi / name:en /
     name:zh-Hans / name:es / name:fr), ks. labelTextField() index.html:ssä.
   - Sovelluksen nimi app.name (2026-10-27): fi "Revontulisää", muut
     "Aurora Weather" (kauppanimet ks. OHJE-kaupat.md, kotivalikko "Aurora"). Mallien nimet (ECMWF,
     ICON-EU, HARMONIE) jätetään kääntämättä.
   Muutos tähän tiedostoon bumppaa version (.githooks/pre-commit).
   ══════════════════════════════════════════════════════════════ */
'use strict';

const LANG_META = {
  fi:        {name: 'Suomi',    locale: 'fi-FI', htmlLang: 'fi',      mapName: ['name:fi']},
  en:        {name: 'English',  locale: 'en-GB', htmlLang: 'en',      mapName: ['name:en']},
  'zh-Hans': {name: '简体中文', locale: 'zh-CN', htmlLang: 'zh-Hans', mapName: ['name:zh-Hans', 'name:zh']},
  es:        {name: 'Español',  locale: 'es-ES', htmlLang: 'es',      mapName: ['name:es']},
  fr:        {name: 'Français', locale: 'fr-FR', htmlLang: 'fr',      mapName: ['name:fr']},
};
const LANG_FALLBACK = 'en';

const I18N = {
  // ────────────────────────────────────────────── suomi
  fi: {
    'meta.desc': 'Näenkö revontulet tästä pisteestä tänä yönä? Revontuliennuste, pilvisyys ja pimeys yhdessä kartassa.',
    'app.name': 'Revontulisää',
    'app.loading': 'Haetaan revontuli- ja säätietoja…',
    'app.update': 'Uusi versio saatavilla — päivitä',
    'map.aria': 'Revontulikartta',
    'common.close': 'Sulje',
    'sheet.resize': 'Koko näyttö tai puolikas',

    'btn.locate': 'Näytä oma sijainti',
    'btn.menu': 'Tasot ja asetukset',
    'btn.cloudsCur': 'Pilvet päälle tai pois ({name})',
    'btnName.clouds': 'Pilvet',
    'lm.title': 'Tasot',
    'lm.clouds': 'Pilvet ja sumu',
    'lm.wind': 'Tuuli',
    'lm.off': 'Pois',
    'lm.other': 'Muut',
    'lm.layersNone': 'Kerrokset: ei saatavilla',
    'lm.infoAria': 'Tietoa: {name}',
    'btn.wind': 'Tuuli päälle tai pois',
    'settings.view': 'Näkymä',
    'settings.quickbar': 'Näytä pikapalkki',
    'settings.intro': 'Näytä opastus',
    'intro.aria': 'Opastus',
    'intro.welcome.title': 'Tervetuloa',
    'intro.welcome.text': '{app} näyttää, missä ja milloin revontulia voi nähdä. Katsotaanko lyhyesti, mistä tiedot löytyvät?',
    'intro.show': 'Näytä miten',
    'intro.skip': 'Ohita',
    'intro.next': 'Seuraava',
    'intro.done': 'Valmis',
    'intro.notNow': 'Ei nyt',
    'intro.allowLoc': 'Salli sijainti',
    'intro.count': '{n}/{total}',
    'intro.s.map': 'Napauta karttaa, niin näet valitun sijainnin pilvisyyden ja revontulien mahdollisuuden.',
    'intro.s.pill': 'Alareunan palkista näet reaaliaikaisen tilanteen. Napauta sitä, niin infoikkuna avautuu.',
    'intro.s.info': 'Infoikkunasta näet revontulien mahdollisuuden nyt, seuraavalle yölle sekä tulevalle viikolle.',
    'intro.s.time': 'Kun pilvet ovat päällä, aikajanasta näet pilvien ennusteen tunneittain. Oikealla valitset säämallin.',
    'intro.s.bar': '☰ avaa tasot ja asetukset. Pikapalkissa pilvet, paikat, kamerat ja sijainti.',
    'intro.s.done': 'Valmis! Opastuksen saa uudelleen Asetuksista.',
    'intro.s.loc': 'Valmis! Salli sijainti, niin infoikkuna näyttää tilanteen siellä, missä olet.',
    'lm.infoTitle': 'Tietoa tasoista',
    'lm.info.link': 'Pilvikerrokset ja tuulen korkeudet liittyvät toisiinsa: matalat pilvet ovat suunnilleen {low}:n, keskikorkeat {mid}:n ja yläpilvet {high}:n tuulen korkeudella. Valitse sama korkeus, niin näet, mihin suuntaan ja kuinka nopeasti kyseisen kerroksen pilvet liikkuvat.',
    'lm.info.cameras': 'Kartalla näkyvät revontulikamerat. Napauta kameraa, niin näet uusimman kuvan tai videon. Harmaa kamera ei juuri nyt lähetä, tai sen kuva ei ole päivittynyt.',
    'mi.title': 'Säämallit',
    'mi.aria': 'Tietoa säämalleista',
    'mi.by.harmonie': 'Ilmatieteen laitos',
    'mi.by.icon_eu': 'Saksan sääpalvelu DWD',
    'mi.by.ecmwf': 'Euroopan keskipitkien ennusteiden keskus',
    'mi.by.edited': 'Ilmatieteen laitoksen meteorologit',
    'mi.len': 'ennusteen pituus {h} h',
    'mi.res': 'tarkkuus {res}',
    'mi.run': 'uusi ajo {h} h välein',
    'mi.runEdited': 'päivitys 1⁠–⁠2 h välein',
    'mi.sep': ' · ',
    'mi.editedHow': 'Ilmatieteen laitoksen meteorologien laatima ennuste. Se ei ole yksi säämalli: meteorologit yhdistävät useiden mallien tulokset ja tuoreet havainnot ja korjaavat ennustetta käsin. Päivittyy päivällä tunnin, illalla ja yöllä kahden tunnin välein ja kattaa noin {h} tuntia.',
    'cloud.info.title': 'Pilvet ja sumu kartalla',
    'cloud.info.p1': 'Kartalla näkyy valitun säämallin ennuste aikajanan ajankohdalta. Valitse tasovalikosta yksi kerrallaan: pilvet, yksi pilvikerros tai sumu.',
    'cloud.info.low': 'Alle noin 2 km. Matalat pilvet peittävät taivaan yleensä kokonaan.',
    'cloud.info.mid': 'Noin 2–6 km. Paksu keskipilvi peittää revontulet, ohuen läpi voi näkyä.',
    'cloud.info.high': 'Yli noin 6 km. Ohuen yläpilven (harson) läpi revontulet näkyvät usein himmeämpinä.',
    'cloud.info.vis': 'Mahdollisuusprosentti lasketaan aina kokonaispilvisyydestä. Kerrokset auttavat arvioimaan, kannattaako lähteä.',
    'btn.clouds': 'Pilvikerros päälle tai pois',
    'btn.aurora': 'Revontuliennuste päälle tai pois',
    'btn.mapStyle': 'Karttapohja',
    'btn.mapStyleCur': 'Karttapohja: {name}',
    'btn.cameras': 'Revontulikamerat päälle tai pois',
    'btn.settings': 'Asetukset',

    'menu.mapStyle': 'Karttapohjan valinta',
    'style.general': 'Yleiskartta',
    'menu.wind': 'Tuulen korkeus',
    'menu.cloudLayer': 'Pilvikerros',
    'cloud.layer.total': 'Kaikki',
    'cloud.layer.low': 'Matala',
    'cloud.layer.mid': 'Keski',
    'cloud.layer.high': 'Ylä',
    'cloud.layer.total.long': 'Pilvet',
    'cloud.layer.low.long': 'Alapilvet',
    'cloud.layer.mid.long': 'Keskipilvet',
    'cloud.layer.high.long': 'Yläpilvet',
    'cloud.layer.none': 'Ei saatavilla',
    'cloud.layer.unavail': '{name}: ei saatavilla tällä mallilla',
    'lm.sat': 'Satelliitti',
    'sat.chip': 'Satelliitti {time} · {ago}',
    'sat.agoMin': '{n} min sitten',
    'sat.agoH': '{h} h {m} min sitten',
    'sat.loading': 'Satelliitti: haetaan…',
    'sat.error': 'Satelliitti: kuvaa ei saatu',
    'sat.noData': 'Ei satelliittidataa tällä alueella',
    'sat.flag': 'Satelliitti {time}',
    'sat.license': 'Sisältää muokattua EUMETSAT Meteosat -dataa 2026',
    'cloud.layer.sat.long': 'Satelliitti',
    'sat.info.p1': 'Meteosatin infrapunakuva näyttää havaitun pilvitilanteen, ei ennustetta. Uusi kuva tulee 10 minuutin välein, ja kuvan aika näkyy aikajanan paikalla kartan alareunassa (satelliitti on havainto, joten aikajanaa ja säämallia ei näytetä). Kylmät pilvet näkyvät valkoisina. Viivoitettu harmaa alue: satelliittidataa ei ole.',
    'sat.info.cold': 'Kovalla pakkasella selkeä lumipeitteinen maa voi näkyä pilvenä ja matala pilvi aukkona. Lapissa kuva on vino, joten pilvet näkyvät hieman todellista etelämpänä.',
    'sat.info.lic': 'Sisältää muokattua EUMETSAT Meteosat -dataa 2026 (CC BY 4.0).',
    'about.eumetsat': 'Sisältää muokattua EUMETSAT Meteosat -dataa 2026: satelliittikuva',
    'cloud.layer.fog.long': 'Sumu',
    'fog.cls.fog': 'Sumu',
    'fog.cls.none': 'Ei sumua',
    'cloud.info.icons': 'Ikonit: pilvi = kaikki pilvet (kokonaispilvisyys), pilvi ja L, M tai H = ala-, keski- tai yläpilvet, vaakaviivat = sumu.',
    'cloud.info.total': 'Kokonaispilvisyys eli kaikki pilvikerrokset yhteensä.',
    'cloud.info.fog': 'Sumu perustuu mallin näkyvyysennusteeseen: mitä valkoisempi alue, sitä heikompi näkyvyys. Näkyvyys voi heiketä myös sateen tai lumisateen vuoksi. Pienet laakso-, järvi- ja jokisumut voivat puuttua. Sumu ei vaikuta revontulien näkyvyysprosenttiin. ECMWF ei tarjoa sumuennustetta.',
    'wind.surface.aria': 'Tuuli pinnalla, {h}',
    'wind.850.aria': 'Tuuli 850 hPa, noin {h}',
    'wind.500.aria': 'Tuuli 500 hPa, noin {h}',
    'wind.300.aria': 'Tuuli 300 hPa, noin {h}',
    'wind.surface.name': 'pinta ({h})', 'wind.850.name': '850 hPa (~{h})',
    'wind.500.name': '500 hPa (~{h})', 'wind.300.name': '300 hPa (~{h})',
    'wind.unavailable': '{model} ei tarjoa tätä korkeutta',
    'wind.loading': 'Haetaan tuulidataa: {level}…',
    'wind.failed': 'Tuulidatan lataus epäonnistui.',
    'menu.aurora': 'Revontulet',
    'aurora.infoBtn': 'Revontulien selite ja tiedot',
    'aurora.infoBtnTitle': 'Tietoa',
    'menu.cameras': 'Kamerat',

    'settings.title': 'Asetukset',
    'settings.language': 'Kieli',
    'settings.haptics': 'Haptinen palaute',
    'settings.buttons': 'Näkyvät napit',
    'btnName.locate': 'Oma sijainti',
    'btnName.aurora': 'Revontulet',
    'btnName.cameras': 'Kamerat',
    'places.title': 'Omat paikat',
    'btn.places': 'Omat paikat päälle tai pois',
    'places.list': 'Omat paikat -lista',
    'places.empty': 'Ei tallennettuja paikkoja. Tallenna paikka napauttamalla karttaa ja sitten lipun tähteä {star}, tai painamalla karttaa pitkään.',
    'places.count': '{n}/{max}',
    'settings.testing': 'Testaus',
    'settings.proMode': 'Pro-tila',
    'dev.title': 'Kehitysversio',
    'dev.source': 'Lähde',
    'dev.debug': 'Debug-tila',
    'settings.developer': 'Kehittäjä',
    'settings.proTest': 'Pro-tila (testi)',
    'settings.devTools': 'Kehittäjätyökalut',
    'settings.devRc': 'RevenueCat-testikauppa',
    'dev.unlocked': 'Kehittäjätyökalut-kytkin näkyy nyt Asetuksissa',
    'dev.locked': 'Kehittäjätyökalut piilotettu',
    'dev.hapticTest': 'Haptiikkatesti',
    'dev.errTest': 'Lähetä koevirhe',
    'dev.errTest.ok': 'Lähetetty (HTTP 200)',
    'dev.errTest.fail': 'Ei lähetetty ({code})',
    'dev.errTest.off': 'Virheraportointi pois (ERR_API tyhjä)',
    'pro.mode.open': 'Auki',
    'pro.mode.free': 'Ilmainen',
    'pro.mode.pro': 'Pro',
    'pro.f.cloudLayers.name': 'Pilvikerrokset',
    'pro.f.cloudLayers.desc': 'Näe, ovatko pilvet ala-, keski- vai yläpilviä. Ohut yläpilvi ei aina estä revontulia.',
    'pro.f.fog.name': 'Sumu',
    'pro.f.fog.desc': 'Näe, missä sumu peittää näkymän, vaikka taivas olisi muuten selkeä.',
    'pro.f.windLevels.name': 'Tuulet korkeuksittain',
    'pro.f.windLevels.desc': 'Katso, mihin suuntaan pilvet liikkuvat eri korkeuksilla.',
    'pro.f.modelsAll.name': 'Kaikki säämallit',
    'pro.f.modelsAll.desc': 'HARMONIE, ICON-EU ja Ilmatieteen laitoksen editoitu ennuste: tarkempi pilviennuste Pohjolaan.',
    'pro.f.places.name': 'Omat paikat',
    'pro.f.places.desc': 'Ilmaisessa versiossa voit tallentaa {n} paikkaa, Prolla {max}.',
    'pro.f.generic.name': 'Pro-ominaisuus',
    'pro.f.generic.desc': 'Tämä ominaisuus kuuluu Pro-versioon.',
    // Revontulihälytykset (2026-11-02, päätökset 29 ja 30)
    'alerts.title': 'Revontulihälytykset',
    'alerts.enable': 'Ilmoita revontulista',
    'alerts.own': 'Oma sijainti',
    'alerts.ownSub': 'Päivittyy, kun avaat sovelluksen',
    'alerts.ownUnknown': 'Sijainti ei ole tiedossa: salli sijainti sovellukselle',
    'alerts.noPlaces': 'Lisää paikkoja Omat paikat -listaan pikapalkin tähdestä.',
    'alerts.phase': 'Testivaihe: hälytykset ja niiden rajat tarkentuvat testaajien palautteella.',
    'alerts.appOnly': 'Hälytykset toimivat vain sovelluksessa.',
    'alerts.unavailable': 'Ilmoituspalvelu ei ole käytössä tässä versiossa.',
    'alerts.err': 'Hälytysten tilaus epäonnistui. Yritetään uudelleen, kun avaat sovelluksen.',
    'alerts.denied': 'Ilmoitukset on estetty puhelimen asetuksissa. Salli ilmoitukset Aurora-sovellukselle, niin hälytykset toimivat.',
    'alerts.notAllowed': 'Ilmoituksia ei sallittu, joten hälytykset jäivät pois päältä.',
    'alerts.permTitle': 'Salli ilmoitukset',
    'alerts.permText': 'Aurora ilmoittaa, kun revontulia voi nähdä omassa sijainnissasi tai valitsemissasi paikoissa. Sijaintia ja paikkoja ei tallenneta palvelimelle. Hälytysten toimittamiseksi puhelin tilaa alueensa (noin 50 km) hälytykset Googlen ilmoituspalvelusta, joten Google näkee tämän karkean alueen.',
    'alerts.permOk': 'Jatka',
    'alerts.ok': 'OK',
    'alerts.status': 'Tilattuja alueita {n}',
    'alerts.sum.on1': 'Päällä · 1 paikka',
    'alerts.sum.onN': 'Päällä · {n} paikkaa',
    'alerts.sum.off': 'Pois',
    'alerts.sum.denied': 'Ilmoitukset estetty',
    'alerts.sum.noLoc': 'Sijainti puuttuu',
    'alerts.places': 'Paikat',
    'alerts.locUnknown': 'Sijainti ei ole tiedossa',
    'alerts.outside': 'Hälytysalueen ulkopuolella · ei hälytyksiä',
    'alerts.region': 'Hälytykset toimivat toistaiseksi alueella {lat0}–{lat1}° N, {lon0} – {lon1}.',
    'alerts.locLast': 'Sijainti ei ole tiedossa · hälytykset viimeksi tunnetulle alueelle',
    'alerts.openSettings': 'Avaa asetukset',
    'alerts.openSettingsAndroid': 'Avaa puhelimen Asetukset > Sovellukset > Aurora.',
    'alerts.addPlace': 'Lisää paikka tähdestä',
    'alerts.sens.title': 'Herkkyys',
    'alerts.sens.now': 'Mahdollisuus nyt',
    'alerts.sens.bz': 'Aurinkotuuli (Bz)',
    'alerts.sens.h': 'Herkkä',
    'alerts.sens.n': 'Normaali',
    'alerts.sens.v': 'Varma',
    'alerts.sens.more': 'Enemmän hälytyksiä',
    'alerts.sens.less': 'Vain selvät',
    'alerts.sens.reset': 'Palaa oletukseen',
    'alerts.sens.note': 'Pilvisyys otetaan aina huomioon.',
    'alerts.sens.aria': '{name}: {level}, {value}',
    'alert.report.tab': '{i} / {n}',
    'alert.report.overSens': ' (ylittää herkkyysrajasi)',
    'alert.report.prev': 'Edellinen hälytys',
    'alert.report.next': 'Seuraava hälytys',
    'pro.f.alerts.name': 'Revontulihälytykset',
    'pro.f.alerts.desc': 'Ilmoitus puhelimeen, kun revontulia voi nähdä omassa sijainnissasi tai omissa paikoissasi.',
    'pro.restore': 'Palauta ostot',
    'pro.noPurchases': 'Ostot eivät ole vielä käytössä',
    'pro.back': 'Takaisin',
    'pro.seePlans': 'Katso Pro-vaihtoehdot',
    'pro.buy.title': 'Aurora Atlas Pro',
    'pro.buy.fine': 'Kaikki vaihtoehdot avaavat samat Pro-ominaisuudet. Tilauksen voi perua milloin tahansa kaupan asetuksista.',
    'pro.terms': 'Käyttöehdot',
    'pro.privacy': 'Tietosuojaseloste',
    'pro.testPurchase': 'Testiosto, ei veloitusta',
    'pro.pricesLoading': 'Haetaan hintoja…',
    'pro.pricesFailed': 'Hintoja ei saatu kaupasta. Tarkista yhteys ja yritä uudelleen.',
    'pro.retry': 'Yritä uudelleen',
    'pro.buy.renew.ios': '6 kk:n ja vuoden tilaus uusiutuu automaattisesti samaan hintaan, ellei sitä peruta viimeistään 24 tuntia ennen jakson päättymistä. Maksu veloitetaan Apple-tililtäsi oston vahvistuksessa. Tilausta hallitaan ja se perutaan App Storen tilin asetuksista. Pro 7 päivää ei uusiudu.',
    'pro.buy.renew.android': '6 kk:n ja vuoden tilaus uusiutuu automaattisesti samaan hintaan, kunnes perut sen. Maksu veloitetaan Google Play -tililtäsi. Peru tilaus milloin tahansa Google Playn Maksut ja tilaukset -kohdasta; peruminen tulee voimaan jakson lopussa. Pro 7 päivää ei uusiudu.',
    'pro.buying': 'Odotetaan kauppaa…',
    'pro.bought': 'Kiitos! Pro on nyt käytössä.',
    'pro.restoring': 'Palautetaan ostoja…',
    'pro.restored': 'Ostot palautettu. Pro on käytössä.',
    'pro.restoreNone': 'Voimassa olevia ostoja ei löytynyt.',
    'pro.err.notActive': 'Osto kirjattiin, mutta Pro ei vielä ole käytössä. Kokeile hetken päästä Palauta ostot.',
    'pro.err.pending': 'Osto odottaa hyväksyntää. Pro tulee käyttöön, kun kauppa vahvistaa sen.',
    'pro.err.network': 'Ei yhteyttä kauppaan. Tarkista yhteys ja yritä uudelleen.',
    'pro.err.store': 'Kauppa ei pystynyt käsittelemään ostoa. Yritä myöhemmin uudelleen.',
    'pro.err.other': 'Osto epäonnistui. Yritä uudelleen.',
    'pro.err.restore': 'Ostojen palautus epäonnistui. Yritä uudelleen.',
    'pro.prod.pass7d.name': 'Pro 7 päivää',
    'pro.prod.pass7d.sub': 'Ei uusiudu',
    'pro.prod.pass7d.per': 'kertamaksu',
    'pro.prod.m6.name': 'Pro 6 kuukautta',
    'pro.prod.m6.sub': 'Uusiutuu 6 kk välein, peru milloin tahansa',
    'pro.prod.m6.per': '/ 6 kk',
    'pro.prod.y1.name': 'Pro 1 vuosi',
    'pro.prod.y1.sub': 'Uusiutuu vuosittain, peru milloin tahansa',
    'pro.prod.y1.per': '/ vuosi',
    'pro.status.off': 'Ei käytössä',
    'pro.status.on': 'Käytössä',
    'pro.status.until': 'Voimassa {date} asti',
    'pro.status.renews': 'Uusiutuu {date}',
    'pro.status.untilToday': 'Voimassa tänään klo {time} asti',
    'pro.status.renewsToday': 'Uusiutuu tänään klo {time}',
    'pro.todayAt': 'tänään klo {time}',
    'pro.view.status': 'Tila',
    'pro.view.product': 'Tuote',
    'pro.view.purchased': 'Ostettu',
    'pro.view.expires': 'Päättyy',
    'pro.view.renews': 'Uusiutuu',
    'pro.view.renewal': 'Uusiutuminen',
    'pro.view.autoRenew': 'Uusiutuu automaattisesti',
    'pro.view.cancelled': 'Peruttu, ei uusiudu',
    'pro.view.manage': 'Hallitse tilausta',
    'pro.view.manageNote.ios': 'Voit perua tai vaihtaa tilauksen Applen tilausten hallinnassa.',
    'pro.view.manageNote.android': 'Voit perua tai vaihtaa tilauksen Google Play -kaupan tilausasetuksissa.',
    'pro.view.morePass': 'Osta lisää päiviä',
    'pro.view.morePassNote': 'Uusi Pro 7 päivää jatkuu nykyisen päättymisestä.',
    'pro.view.subscribe': 'Tai tilaa',
    'pro.view.overlap': 'Pro 6 kuukautta ja Pro 1 vuosi alkavat heti ostohetkellä. Pro 7 päivän jäljellä olevat päivät menevät päällekkäin, eikä niitä hyvitetä.',
    'pro.b.alerts': 'Revontulihälytykset',
    'pro.b.cloudLayers': 'Ala-, keski- ja yläpilvet',
    'pro.b.fog': 'Sumu kartalla',
    'pro.b.cloudsFog': 'Ala-, keski- ja yläpilvet sekä sumu',
    'pro.b.windLevels': 'Tuulet korkeuksittain',
    'pro.b.satelliteClouds': 'Pilvien satelliittikuva',
    'pro.b.modelsAll': 'Kaikki säämallit kartalle: HARMONIE, ICON-EU ja meteorologien ennuste',
    'pro.b.places': '{n} omaa paikkaa',
    'pro.f.satelliteClouds.name': 'Pilvien satelliittikuva',
    'pro.f.satelliteClouds.desc': 'Tuorein satelliittikuva näyttää, missä pilvet ovat juuri nyt.',
    'places.save': 'Tallenna',
    'places.cancel': 'Peruuta',
    'places.delete': 'Poista',
    'places.rename': 'Nimeä uudelleen',
    'places.saveTitle': 'Tallenna paikka',
    'places.renameTitle': 'Nimeä paikka',
    'places.deleteTitle': 'Poista paikka',
    'places.deleteConfirm': 'Poistetaanko "{name}" omista paikoista?',
    'places.searching': 'Haetaan paikannimeä…',
    'places.noName': 'Paikannimeä ei löytynyt, ehdotuksena koordinaatit.',
    'places.saved': 'Tallennettu: {name}',
    'places.deleted': 'Poistettu: {name}',
    'places.full': 'Enintään {n} paikkaa. Poista jokin ennen uuden tallentamista.',
    'places.flagSave': 'Tallenna omiin paikkoihin',
    'places.flagSaved': 'Tallennettu paikka {name}, poista',
    'places.storeErr': 'Paikan tallennus ei onnistunut.',
    'places.readOnly': 'Omat paikat on tallennettu uudemmalla versiolla, eikä niitä voi muokata tässä versiossa.',
    'settings.clock': 'Kellonaika',
    'settings.distance': 'Etäisyydet',

    'cam.all': 'Kaikki kamerat',
    'cam.dialog': 'Revontulikamera',
    'cam.gridDialog': 'Kaikki revontulikamerat',
    'cam.youtube': 'Katso YouTubessa',
    'cam.noPreview': 'Esikatselu ei saatavilla juuri nyt — käytä yllä olevaa YouTube-linkkiä.',
    'cam.photoBy': 'Kuva: {author} · YouTube',
    'cam.view.N': 'Kuvaa pohjoiseen',
    'cam.view.NE': 'Kuvaa koilliseen',
    'cam.view.E': 'Kuvaa itään',
    'cam.view.SE': 'Kuvaa kaakkoon',
    'cam.view.S': 'Kuvaa etelään',
    'cam.view.SW': 'Kuvaa lounaaseen',
    'cam.view.W': 'Kuvaa länteen',
    'cam.view.NW': 'Kuvaa luoteeseen',
    'cam.view.allsky': 'Koko taivaan kamera',
    'cam.view.rotating': 'Pyörivä 360° kamera',
    'cam.othersHeading': 'Esikatselu ei saatavilla:',
    'cam.thumbAlt': '{name} — pikkukuva',
    'cam.notLive': 'Lähetys ei käynnissä',
    'cam.noBroadcast': 'Ei lähetystä',
    'cam.playVideo': 'Toista livevideo',
    'cam.static': 'Ei muutu (kiinteä kuva?)',
    'cam.stale': 'Ei päivity ({age})',
    'cam.type.still': 'Still-kuva',
    'cam.type.image': 'YouTube-kuva',
    'cam.type.video': 'Video',
    'cam.source': 'Lähde: {owner}',
    'cam.fetchedAt': 'Kuva haettu {time}',
    'cam.lastImage': 'Viimeisin kuva {time}',
    'cam.imageFailed': 'Kuva ei lataudu',
    'cam.offlineBroadcast': 'Lähetys ei ole käynnissä',
    'cam.stillOff': 'Kamera ei kuvaa nyt',
    'cam.imageBy': 'Kuva: {owner}',
    'cam.loadHeavy': 'Näytä kuva ({size})',
    'cam.mb': '{n} Mt',
    'cam.kb': '{n} kt',
    'about.stillCam': 'Revontulikamera (kuva)',
    'time.lt1min': 'alle 1 min',
    'time.min': '{n} min',
    'time.h': '{n} h',

    'slider.aria': 'Ennusteen ajankohta, tunteja tästä hetkestä',
    'time.now': 'Nyt',
    'time.nowAt': 'Nyt · {time}',
    'offset.h': '{sign}{h} h', 'offset.m': '{sign}{m} min', 'offset.hm': '{sign}{h} h {m} min',
    'chip.aurora': 'Revontulet',
    'chip.clouds': 'Pilvisyys',

    'place.own': 'Oma sijainti',

    'locate.insecure': 'Paikannus vaatii suojatun (https) yhteyden.',
    'locate.unsupported': 'Paikannus ei ole käytettävissä tässä selaimessa.',
    'locate.working': 'Paikannetaan…',
    'locate.err1': 'Sijaintilupa on estetty. iPhone: Asetukset → Tietosuoja ja suojaus → Sijaintipalvelut → Safari-sivustot (tai Brave) → "Kun appia käytetään", ja salli sijainti tälle sivulle selaimen osoiterivin valikosta. Android: osoiterivin lukko-kuvake → Luvat → Sijainti.',
    'locate.err2': 'Sijaintia ei saatu juuri nyt. Varmista että puhelimen sijaintipalvelut ovat päällä ja yritä uudelleen.',
    'locate.err3': 'Paikannus kesti liian kauan. Yritä uudelleen (ulkona GPS löytyy nopeammin) tai tarkista sijaintipalvelut.',

    'aurora.class.low': 'Heikko',
    'aurora.class.mid': 'Kohtalainen',
    'aurora.class.high': 'Hyvä',
    'aurora.info.title': 'Revontulet kartalla',
    'aurora.info.p1': 'Väri kertoo NOAA:n OVATION-mallin todennäköisyyden sille, että revontulia näkyy taivaalla ruudun kohdalla. Alle {min} % jätetään värittämättä; siitä ylöspäin {n} porrasta tasavälein.',
    'aurora.info.p2': 'OVATION on lyhyen aikavälin ennuste noin 30–90 minuutiksi eteenpäin (NOAA SWPC, päivittyy noin 5 minuutin välein). {updated} Sovellus ei jatka sitä pidemmälle: kun siirrät aikajanaa, revontulet näyttävät yhä tämän ennusteen, pilvet valitun hetken.',
    'wind.info.btn': 'Tietoa tuulesta',
    'wind.info.title': 'Tuuli kartalla',
    'wind.info.p1': 'Liikkuvat viivat näyttävät, mihin suuntaan tuuli puhaltaa: mitä nopeammin ja pidempinä ne kulkevat, sitä kovempi tuuli. Tuuli tulee samasta säämallista kuin pilvet ({model}), joten pilvien liike ja tuuli sopivat yhteen. Aikajanalla näet tuulen tulevina tunteina. Korkeuden valitset tuulinapin alta.',
    'wind.info.surface': 'Maanpinnan tuuli. Kertoo, miltä sää tuntuu kuvauspaikalla: pakkasen purevuus, kameran tärinä jalustalla ja sumun tai matalan pilven liikkuminen.',
    'wind.info.850': 'Matalien pilvien korkeus. Näyttää, mistä suunnasta pilvet ja lumikuurot ovat tulossa lähituntien aikana – hyvä apu, kun arvioit, aukeaako vai sulkeutuuko taivas.',
    'wind.info.500': 'Keskikorkeat pilvet ja sään yleinen virtaus. Matalapaineet ja niiden laajat pilvialueet kulkevat suunnilleen tämän tuulen mukana.',
    'wind.info.300': 'Suihkuvirtauksen korkeus. Kuljettaa ohuita yläpilviä (harsopilviä), jotka voivat himmentää revontulia, vaikka taivas näyttäisi maasta lähes selkeältä.',
    'wind.info.tip': 'Vinkki: katso pilvikartta ja tuuli korkeudella {h} yhdessä. Jos tuuli puhaltaa pilvialueelta sinua kohti, selkeä hetki voi loppua nopeasti – jos poispäin, taivas voi aueta.',
    'aurora.times': 'Ennuste klo {until} asti, päivitetty {time}.',

    'flag.clouds': 'Pilvisyys',
    'flag.aurora': 'Revontulet',
    'flag.auroraNow': 'Revontulet (nyt)',
    'flag.wind': 'Tuuli',
    'flag.windAt': 'Tuuli {h}',


    'chip.outsideArea': 'Alueen ulkopuolella',
    'note.outsideArea': 'Valittu säämalli ei ulotu tänne. Kokeile toista mallia.',
    'noData': 'Ei dataa',
    'nav.directions': 'Reittiohjeet',
    'nav.choose': 'Avaa reittiohjeet',
    'nav.chooseHint': 'Valinta muistetaan. Voit vaihtaa sen asetuksista.',
    'nav.apple': 'Applen Kartat',
    'nav.ask': 'Kysy',
    'nav.finding': 'Etsitään lähintä tietä…',
    'nav.snapped': 'Reitti lähimmälle tielle, {d} kohteesta',
    'settings.navApp': 'Reittiohjeet',
    'note.kpEstimate': 'Revontulitodennäköisyys on Kp-ennusteeseen perustuva arvio (OVATION-data ei saatavilla).',

    'clouds.loading': 'Haetaan pilvidataa: {model}…',
    'clouds.failed': 'Pilvimallin "{model}" lataus epäonnistui.',
    'err.maplib': 'Karttakirjaston lataus estyi (CDN ei tavoitettavissa). Mahdollisuus toimii silti: paina paikannusta oikeasta reunasta.',
    'err.ovation': 'Revontulidatan haku epäonnistui (NOAA ei tavoitettavissa). Yritä hetken päästä uudelleen.',
    'net.partial': '{src}: ei yhteyttä, näytetään {when} tiedot',
    'net.bar.off': 'Ei internet-yhteyttä',
    'net.bar.offStale': 'Ei internet-yhteyttä – näytetään {when} tiedot',
    'net.bar.back': 'Yhteys palasi – tiedot päivitetään',
    'net.bar.close': 'Sulje',
    'net.at': 'klo {time}',
    'net.atDay': '{day} klo {time}',
    'net.src.clouds': 'Pilvet',
    'net.src.wind': 'Tuuli',
    'net.src.sat': 'Satelliittikuva',
    'net.src.ovation': 'Revontulet',
    'net.src.kp': 'Kp',
    'net.src.spacewx': 'Avaruussää',
    'err.cloudsFailed': 'Pilvikerroksen haku epäonnistui ({status}) — pistekohtainen sää toimii silti. Yritän uudelleen taustalla.',

    // Infoikkuna, säävalikko, aikajana, avaruussää (2026-10)
    'btn.weather': 'Sää: pilvet ja tuuli',
    'btn.windToggle': 'Tuuli päälle tai pois',
    'btn.info': 'Revontulitilanne: tiedot',
    'menu.weather': 'Sää',
    'btnName.weather': 'Sää',
    'btnName.info': 'Info',
    'settings.model': 'Säämalli',
    'model.quick': 'Vaihda säämalli',
    'model.noCover': 'Malli ei kata tätä kohtaa',
    'settings.updatedAt': 'Päivitetty {time}',
    'settings.about': 'Tietoja ja lähteet',
    'settings.weatherSources': 'Säädata: ECMWF, DWD, Ilmatieteenlaitos · Revontulet: NOAA SWPC',
    'about.map': 'Kartta-aineisto',
    'about.tiles': 'Karttatiilet',
    'about.schema': 'Karttatiilien rakenne',
    'about.coast': 'Rantaviivat kaukaisilla zoomeilla',
    'about.terrain': 'Maaston varjostus',
    'about.ecmwf': 'Pilvet ja tuuli (IFS)',
    'about.dwd': 'Pilvet ja tuuli (ICON-EU)',
    'about.ecmwfNote': 'Muokattu: alue rajattu, hila harvennettu ja pakattu kuvaksi. ECMWF ei vastaa datan virheistä tai puutteista, sen saatavuudesta eikä sen käytöstä aiheutuvista menetyksistä tai vahingoista.',
    'about.dwdNote': 'Muokattu: hila rajattu ja harvennettu, esitetty kartalla.',
    'about.oss': 'Avoimen lähdekoodin lisenssit',
    'about.fmi': 'Pilvet ja tuuli (HARMONIE) sekä editoitu ennuste (pilvisyys ja pintatuuli)',
    'about.kunnatFi': 'Kuntarajat, Suomi (omien paikkojen nimiehdotus)',
    'about.kunnatSe': 'Kuntarajat, Ruotsi (omien paikkojen nimiehdotus)',
    'about.kunnatNo': 'Kuntarajat, Norja (omien paikkojen nimiehdotus)',
    'about.noaa': 'Revontuliennuste ja avaruussää',
    'about.youtube': 'Revontulikamerat (kuvat ja nimet)',
    'about.maplibre': 'Karttakirjasto',
    'about.icons': 'Kuvakkeet',
    'about.fonts': 'Fontit',
    'time.backNow': 'Palaa nykyhetkeen',
    'info.ownBtn': 'Oma sijainti',
    'info.pointBtn': 'Valittu piste',
    'info.locSeg': 'Sijainti',
    'info.locOff': 'Paikannus ei käytettävissä',
    'info.pickHint': 'Valitse piste napauttamalla karttaa.',
    'night.cls.great': 'erinomainen',
    'night.tip.chance': 'Mahdollisuus {p}',
    'night.tip.clouds': 'Pilvisyys {c}',
    'night.src': 'Pilvisyys tunneittain, revontulet NOAA:n Kp:stä 3 tunnin jaksoina (kuluva jakso reaaliaikainen arvio, tulevat ennuste). Suuntaa-antava.',
    'night.best': 'Paras aika klo {times}',
    'night.bestTitle': 'Paras aika',
    'night.none': 'Ei hyviä mahdollisuuksia tänä yönä',
    'night.loading': 'Ladataan pilviennustetta…',
    'night.noDark': 'Ei pimeää tänä yönä – aurinko ei laske tarpeeksi alas.',
    'night.cls.weak': 'heikko',
    'night.cls.good': 'hyvä',
    'night.now': 'nyt',
    'night.chartAria': 'Yön kaavio: mahdollisuus, revontulet, pilvet ja kuu tunneittain',
    'night.chart.chance': 'MAHDOLLISUUS',
    'night.chart.aurora': 'REVONTULET',
    'night.chart.clouds': 'PILVISYYS',
    'night.chart.moon': 'KUU',
    'night.tap': 'Liu’uta sormea kaavion yli nähdäksesi tunnin arvot.',
    'night.fact.dark': 'Pimeää',
    'night.fact.moon': 'Kuu',
    'night.moonRise': 'nousee {t}',
    'night.moonSet': 'laskee {t}',
    'night.moonUp': 'taivaalla koko yön',
    'night.moonDown': 'ei taivaalla',
    'night.moon.new': 'Uusikuu',
    'night.moon.waxCres': 'Kasvava sirppi',
    'night.moon.firstQ': 'Kasvava puolikuu',
    'night.moon.waxGib': 'Kasvava',
    'night.moon.full': 'Täysikuu',
    'night.moon.waneGib': 'Vähenevä',
    'night.moon.lastQ': 'Vähenevä puolikuu',
    'night.moon.waneCres': 'Vähenevä sirppi',
    'info.tabs': 'Näkymä',
    'info.tab.now': 'Nyt',
    'info.tab.night': 'Tänä yönä',
    'info.tab.week': '7 vrk',
    'week.best': 'Paras yö: {date}',
    'week.bestSub': 'Mahdollisuus {p} klo {times}',
    'week.none': 'Ei hyviä mahdollisuuksia lähipäivinä',
    'week.col.night': 'Yö',
    'week.col.vis': 'Mahdollisuus',
    'week.col.clouds': 'Pilvet',
    'week.col.kp': 'Kp',
    'week.col.moon': 'Kuu',
    'week.approxSep': 'Suuntaa-antava · Kp 27 vrk:n ennusteesta',
    'wind.levelsNa': 'Ylätuulet: ei saatavilla tällä mallilla',
    'night.cloudSrc': 'Pilvisyys: {src}',
    'model.change': 'vaihda säämalli',
    'model.edited': 'IL (editoitu)',
    'model.edited.src': 'IL · editoitu',
    'model.name.edited': 'IL:n editoitu ennuste',
    'model.name.harmonie': 'HARMONIE-malli',
    'model.name.icon_eu': 'ICON-EU-malli',
    'model.name.ecmwf': 'ECMWF-malli',
    'model.legend.edited': 'Ilmatieteen laitoksen editoitu ennuste (meteorologit)',
    'model.legend.harmonie': 'HARMONIE-malli',
    'model.legend.icon_eu': 'ICON-EU-malli',
    'model.legend.ecmwf': 'ECMWF-malli',
    'week.srcLegend': 'Pilvisyys: {list}',
    'week.tap': 'Napauta yötä nähdäksesi tuntikaavion.',
    'week.src': 'Mahdollisuus yön parhaana tuntina. Pilvisyys parhaan ajan (paras tunti ±1 h) keskiarvo, Kp yön suurin ennustettu arvo. Revontulet NOAA:n Kp-ennusteesta: kolme ensimmäistä yötä 3 tunnin jaksoina, sen jälkeen 27 vrk:n ennusteesta. Suuntaa-antava.',
    'week.approx': 'suuntaa-antava',
    'week.approxMax': 'Mahdollisuus enintään {p} (suuntaa-antava)',
    'week.noDark': 'Ei pimeää',
    'week.src27': 'Kp 27 vrk:n ennusteesta.',
    'week.kp27Err': '27 vrk:n Kp-ennustetta ei saatu – öiden 4–7 revontuliarvio puuttuu.',
    'gl.title': 'Selitykset',
    'gl.idxScale': 'Nyt-välilehden ja Tänä yönä- / 7 vrk -välilehtien luvut eivät ole suoraan vertailukelpoisia. Nyt perustuu NOAA:n reaaliaikaiseen OVATION-malliin, jonka prosentit ovat matalia: revontulia voi näkyä jo noin 20 %:lla. Tänä yönä ja 7 vrk perustuvat Kp-ennusteeseen, joka antaa samassa tilanteessa yleensä suurempia lukuja.',
    'chip.auroraSrc': 'NOAA:n havaintomalli',
    'gl.idx': 'Mahdollisuus % kertoo, kuinka hyvin revontulia voi nähdä juuri tässä paikassa. Se yhdistää revontuliarvion, pilvisyyden ja pimeyden: jos jokin niistä on nolla, myös mahdollisuus on nolla. Nyt-välilehdellä revontuliarvio tulee NOAA:n OVATION-ennusteesta (noin tunti eteenpäin), Tänä yönä- ja 7 vrk -välilehdillä Kp-ennusteesta. Yli 40 % on hyvä mahdollisuus. Paras aika on yön suurin mahdollisuus ja tunti molemmin puolin.',
    'gl.aurora': 'Revontulet % – NOAA:n OVATION-mallin todennäköisyys revontulille tämän paikan yläpuolella seuraavan noin tunnin aikana. Tulevat tunnit ja yöt arvioidaan Kp-ennusteesta ja paikan geomagneettisesta leveysasteesta.',
    'gl.clouds': 'Pilvisyys – kuinka suuri osa taivaasta on pilvessä. Ennuste tulee asetuksissa valitusta säämallista (ECMWF, ICON-EU tai HARMONIE). Kun valitun mallin ennuste loppuu, käytetään ECMWF:ää.',
    'gl.cloudsMedian': 'Revontuliraportin pilvisyys on säämallien mediaani. Bz-hälytys vaatii, että mediaani on enintään 61,25 %.',
    'alert.report.bz10': 'Bz (10 min)',
    'gl.bz10.t': 'Bz (10 min)',
    'gl.bz10': 'Revontuliraportin Bz on 10 minuutin liukuva keskiarvo, ei hetkellinen lukema. Bz-hälytys perustuu tähän keskiarvoon. Negatiivinen arvo (etelään) tarkoittaa, että revontulet voivat voimistua. Bz-kaavio näyttää minuuttiarvot pidemmältä ajalta, joten kaavion lukema voi poiketa raportin keskiarvosta.',
    'gl.reportHl': 'Raportissa korostettu rivi ylittää valitsemasi herkkyysrajan.',
    'gl.dark.t': 'Pimeys',
    'gl.dark': 'Pimeää – aika, jolloin aurinko on yli 6° horisontin alapuolella. Revontulet erottuvat parhaiten, kun aurinko on yli 12° horisontin alla.',
    'gl.moon': 'Kuu – kirkas kuu vaalentaa taivasta, jolloin heikot revontulet erottuvat huonommin. Vaihe ja valaistu osuus kertovat kuun kirkkauden, nousu- ja laskuaika sen, milloin kuu on taivaalla.',
    'info.index': 'Mahdollisuus',
    'info.dark.range': 'Pimeää klo {from}–{to}',
    'info.dark.light': 'Vielä valoisaa',
    'info.dark.none': 'ei pimeää seuraavan vuorokauden aikana',
    'info.dark.all': 'Pimeää koko vuorokauden',
    'info.dark.allShort': 'Koko vrk',
    'info.dark.noneShort': 'Ei pimeää',
    'info.verdict.noloc': 'Valitse piste kartalta tai salli paikannus, niin näet tilanteen juuri siinä.',
    'info.verdict.bright': 'Liian valoisaa: revontulet eivät erotu taivaalta juuri nyt.',
    'info.verdict.good': 'Hyvät mahdollisuudet: aktiivisuutta on ja taivas on riittävän selkeä.',
    'info.verdict.mid': 'Kohtalaiset mahdollisuudet: revontulia voi näkyä, mutta aktiivisuus on vähäistä tai pilvet rajoittavat.',
    'info.verdict.cloudy': 'Pilvet peittävät: aktiivisuutta olisi, mutta pilvet estävät näkymän.',
    'info.verdict.weak': 'Heikot mahdollisuudet: revontuliaktiivisuus on nyt vähäistä täällä.',
    'info.src.ovation': 'Revontulet (NOAA OVATION): {times}',
    'info.src.clouds': 'Pilvet: {model}, nykyhetki.',
    'sw.title': 'Avaruussää',
    'sw.source': 'Lähde: NOAA SWPC (DSCOVR/ACE, OVATION)',
    'sw.kp': 'Kp nyt',
    'sw.speed': 'Nopeus',
    'sw.density': 'Tiheys',
    'sw.power': 'Teho',
    'sw.north': 'pohjoinen',
    'sw.bzSouth': 'etelään',
    'sw.bzNorth': 'pohjoiseen',
    'sw.bzSouthFor': 'etelään {min} min',
    'sw.stale': 'Ei tuoretta dataa (viimeisin mittaus klo {time}).',
    'swc.name.kp': 'Kp-indeksi',
    'swc.name.bz': 'Bz',
    'swc.name.bt': 'Bt',
    'swc.name.speed': 'Aurinkotuulen nopeus',
    'swc.name.density': 'Aurinkotuulen tiheys',
    'swc.name.power': 'Pallonpuoliskon teho',
    'swc.desc.kp': 'Kp – maapallon magneettikentän häiriöisyys asteikolla 0–9, 3 tunnin jaksoina. Mitä suurempi arvo, sitä etelämpänä revontulia voi näkyä.',
    'swc.desc.bz': 'Bz – magneettikentän pohjois–eteläsuunta. Negatiivinen arvo suosii revontulia.',
    'swc.desc.bt': 'Bt – aurinkotuulen magneettikentän kokonaisvoimakkuus. Suuri Bt vahvistaa revontulia, kun Bz on negatiivinen.',
    'swc.desc.speed': 'Aurinkotuulen nopeus. Nopea tuuli (yli 500 km/s) voimistaa revontulia.',
    'swc.desc.density': 'Aurinkotuulen hiukkastiheys. Äkillinen nousu kertoo usein saapuvasta häiriöstä.',
    'swc.desc.power': 'Revontulten kokonaisteho pohjoisella pallonpuoliskolla (NOAA OVATION). Yli 50 GW tarkoittaa voimakasta aktiivisuutta.',
    'swc.open': 'avaa kaavio',
    'swc.range': 'Aikaväli',
    'swc.hours': '{n} h',
    'swc.days': '{n} vrk',
    'swc.hint': 'Liu’uta sormea kaavion yli nähdäksesi arvot.',
    'swc.arrived': 'Saapunut Maahan',
    'swc.kpPeriod': 'jakso {range}',
    'swc.name.clouds': 'Pilvisyys',
    'swc.desc.clouds': 'Pilvisyys – kuinka suuri osa taivaasta on pilvessä.',
    'swc.transitState': 'Matkalla Maahan',
    'swc.dataStart': 'Tiedot alkaen {time}',
    'swc.note.dim': 'Himmennetty osa on mitattu avaruudessa ja saapuu Maahan lähiminuutteina.',
    'swc.note.bt': '±Bt: kentän kokonaisvoimakkuus. Bz liikkuu aina tämän rajan sisällä.',
    'swc.now': 'Nyt',
    'swc.stale': 'Ei tuoretta dataa · viimeisin mittaus {time}',
    'swc.kp.observed': 'mitattu',
    'swc.kp.estimated': 'arvio',
    'swc.kp.predicted': 'ennuste',
    'swc.kp.estFc': 'Arvio (ennuste {v})',
    'swc.kpUpdated': 'arvio · päivitetty {time}',
    'swc.kpPrevBlock': 'arvio · edellinen jakso {range}',
    'gl.kpSrc': 'Mitatut jaksot ovat NOAA:n alustavia kolmen tunnin arvoja, kuluva jakso NOAA:n reaaliaikainen arvio (päivittyy minuutin välein) ja tulevat jaksot ennustetta.',
    'swc.src.l1': 'Lähde: NOAA SWPC, reaaliaikainen aurinkotuuli L1-pisteestä (1 min).',
    'swc.arr.noaa': '{label}: NOAA:n laskema saapumisaika Maahan.',
    'swc.arr.calc': '{label}: arvio L1-pisteen etäisyydestä (1,5 milj. km) ja nykyisestä nopeudesta.',
    'swc.src.kp': 'Lähde: NOAA SWPC, planetaarinen Kp (mitattu ja ennuste).',
    'swc.src.power': 'Lähde: NOAA SWPC OVATION, 5 min välein. NOAA:n tiedostossa on vain kuluva UTC-vuorokausi.',
    'swc.chartAria': '{name}, kaavio',

    // Maanosat ja valtameret kartalla (2026-10, oma aineisto, ks. WORLD_LABEL_POINTS)
    'geo.europe': 'Eurooppa',
    'geo.asia': 'Aasia',
    'geo.africa': 'Afrikka',
    'geo.northAmerica': 'Pohjois-Amerikka',
    'geo.southAmerica': 'Etelä-Amerikka',
    'geo.oceania': 'Oseania',
    'geo.antarctica': 'Antarktis',
    'geo.atlantic': 'Atlantti',
    'geo.pacific': 'Tyyni valtameri',
    'geo.indian': 'Intian valtameri',
    'geo.arctic': 'Pohjoinen jäämeri',
    'geo.southern': 'Eteläinen jäämeri',
  },

  // ────────────────────────────────────────────── English
  en: {
    'meta.desc': 'Can I see the northern lights from here tonight? Aurora forecast, cloud cover and darkness on one map.',
    'app.name': 'Aurora Weather',
    'app.loading': 'Loading aurora and weather data…',
    'app.update': 'New version available — update',
    'map.aria': 'Aurora map',
    'common.close': 'Close',
    'sheet.resize': 'Full screen or half',

    'btn.locate': 'Show my location',
    'btn.menu': 'Layers and settings',
    'btn.cloudsCur': 'Clouds on or off ({name})',
    'btnName.clouds': 'Clouds',
    'lm.title': 'Layers',
    'lm.clouds': 'Clouds and fog',
    'lm.wind': 'Wind',
    'lm.off': 'Off',
    'lm.other': 'Other',
    'lm.layersNone': 'Layers: not available',
    'lm.infoAria': 'About: {name}',
    'btn.wind': 'Wind on or off',
    'settings.view': 'Display',
    'settings.quickbar': 'Show quick bar',
    'settings.intro': 'Show tour',
    'intro.aria': 'Tour',
    'intro.welcome.title': 'Welcome',
    'intro.welcome.text': '{app} shows where and when you can see the northern lights. Want a quick look at where things are?',
    'intro.show': 'Show me',
    'intro.skip': 'Skip',
    'intro.next': 'Next',
    'intro.done': 'Done',
    'intro.notNow': 'Not now',
    'intro.allowLoc': 'Allow location',
    'intro.count': '{n}/{total}',
    'intro.s.map': 'Tap the map to see cloud cover and the aurora chance at the selected spot.',
    'intro.s.pill': 'The bottom bar shows the real-time situation. Tap it to open the info panel.',
    'intro.s.info': 'The info panel shows the aurora chance now, for the coming night and for the week ahead.',
    'intro.s.time': 'With clouds on, the timeline shows the cloud forecast hour by hour. Choose the weather model on the right.',
    'intro.s.bar': '☰ opens layers and settings. Quick bar: clouds, places, cameras and location.',
    'intro.s.done': 'All set! You can replay this tour in Settings.',
    'intro.s.loc': 'All set! Allow location so the info panel shows conditions where you are.',
    'lm.infoTitle': 'About the layers',
    'lm.info.link': 'Cloud layers and wind altitudes go together: low clouds sit roughly at the {low} wind altitude, mid-level clouds at {mid} and high clouds at {high}. Pick the same altitude to see which way and how fast that layer of clouds is moving.',
    'lm.info.cameras': 'Aurora cameras on the map. Tap a camera to see the latest image or video. A grey camera is not broadcasting right now, or its image has not updated.',
    'mi.title': 'Weather models',
    'mi.aria': 'About the weather models',
    'mi.by.harmonie': 'Finnish Meteorological Institute',
    'mi.by.icon_eu': 'German Weather Service DWD',
    'mi.by.ecmwf': 'European Centre for Medium-Range Weather Forecasts',
    'mi.by.edited': 'FMI meteorologists',
    'mi.len': 'forecast length {h} h',
    'mi.res': 'resolution {res}',
    'mi.run': 'new run every {h} h',
    'mi.runEdited': 'updated every 1⁠–⁠2 h',
    'mi.sep': ' · ',
    'mi.editedHow': 'A forecast prepared by meteorologists at the Finnish Meteorological Institute. It is not a single weather model: the meteorologists combine the results of several models with recent observations and correct the forecast by hand. Updated hourly during the day and every two hours in the evening and at night, and covers about {h} hours.',
    'cloud.info.title': 'Clouds and fog on the map',
    'cloud.info.p1': 'The map shows the forecast from the selected weather model at the time on the timeline. Choose one at a time in the layer menu: clouds, a single cloud layer or fog.',
    'cloud.info.low': 'Below about 2 km. Low clouds usually cover the sky completely.',
    'cloud.info.mid': 'About 2–6 km. Thick mid-level cloud hides the aurora; it may show through thin cloud.',
    'cloud.info.high': 'Above about 6 km. The aurora is often visible, though fainter, through thin high cloud.',
    'cloud.info.vis': 'The chance percentage is always calculated from total cloud cover. The layers help you judge whether it is worth going out.',
    'btn.clouds': 'Cloud layer on or off',
    'btn.aurora': 'Aurora forecast on or off',
    'btn.mapStyle': 'Base map',
    'btn.mapStyleCur': 'Base map: {name}',
    'btn.cameras': 'Aurora cameras on or off',
    'btn.settings': 'Settings',

    'menu.mapStyle': 'Choose base map',
    'style.general': 'Standard map',
    'menu.wind': 'Wind altitude',
    'menu.cloudLayer': 'Cloud layer',
    'cloud.layer.total': 'All',
    'cloud.layer.low': 'Low',
    'cloud.layer.mid': 'Mid',
    'cloud.layer.high': 'High',
    'cloud.layer.total.long': 'Clouds',
    'cloud.layer.low.long': 'Low clouds',
    'cloud.layer.mid.long': 'Mid clouds',
    'cloud.layer.high.long': 'High clouds',
    'cloud.layer.none': 'Not available',
    'cloud.layer.unavail': '{name}: not available with this model',
    'lm.sat': 'Satellite',
    'sat.chip': 'Satellite {time} · {ago}',
    'sat.agoMin': '{n} min ago',
    'sat.agoH': '{h} h {m} min ago',
    'sat.loading': 'Satellite: loading…',
    'sat.error': 'Satellite: image not available',
    'sat.noData': 'No satellite data in this area',
    'sat.flag': 'Satellite {time}',
    'sat.license': 'Contains modified EUMETSAT Meteosat data 2026',
    'cloud.layer.sat.long': 'Satellite',
    'sat.info.p1': 'The Meteosat infrared image shows the observed cloud situation, not a forecast. A new image arrives every 10 minutes, and its time is shown in place of the timeline at the bottom of the map (the satellite is an observation, so the timeline and weather model are hidden). Cold clouds appear white. Hatched grey area: no satellite data.',
    'sat.info.cold': 'In hard frost, clear snow-covered ground can look like cloud and low cloud like a gap. In Lapland the satellite views at a low angle, so clouds appear slightly south of their true position.',
    'sat.info.lic': 'Contains modified EUMETSAT Meteosat data 2026 (CC BY 4.0).',
    'about.eumetsat': 'Contains modified EUMETSAT Meteosat data 2026: satellite image',
    'cloud.layer.fog.long': 'Fog',
    'fog.cls.fog': 'Fog',
    'fog.cls.none': 'No fog',
    'cloud.info.icons': 'Icons: cloud = all clouds (total cloud cover), cloud with L, M or H = low, mid or high clouds, horizontal lines = fog.',
    'cloud.info.total': 'Total cloud cover, i.e. all cloud layers combined.',
    'cloud.info.fog': 'Fog is based on the model\'s visibility forecast: the whiter the area, the poorer the visibility. Visibility can also drop because of rain or snowfall. Small valley, lake and river fogs may be missing. Fog does not affect the aurora visibility percentage. ECMWF does not provide a fog forecast.',
    'wind.surface.aria': 'Surface wind, {h}',
    'wind.850.aria': 'Wind at 850 hPa, about {h}',
    'wind.500.aria': 'Wind at 500 hPa, about {h}',
    'wind.300.aria': 'Wind at 300 hPa, about {h}',
    'wind.surface.name': 'surface ({h})', 'wind.850.name': '850 hPa (~{h})',
    'wind.500.name': '500 hPa (~{h})', 'wind.300.name': '300 hPa (~{h})',
    'wind.unavailable': '{model} does not provide this altitude',
    'wind.loading': 'Loading wind data: {level}…',
    'wind.failed': 'Wind data failed to load.',
    'menu.aurora': 'Northern lights',
    'aurora.infoBtn': 'Aurora legend and information',
    'aurora.infoBtnTitle': 'Info',
    'menu.cameras': 'Cameras',

    'settings.title': 'Settings',
    'settings.language': 'Language',
    'settings.haptics': 'Haptic feedback',
    'settings.buttons': 'Visible buttons',
    'btnName.locate': 'My location',
    'btnName.aurora': 'Northern lights',
    'btnName.cameras': 'Cameras',
    'places.title': 'My places',
    'btn.places': 'My places on or off',
    'places.list': 'My places list',
    'places.empty': 'No saved places. Save a place by tapping the map and then the star {star} on the flag, or by long-pressing the map.',
    'places.count': '{n}/{max}',
    'settings.testing': 'Testing',
    'settings.proMode': 'Pro mode',
    'dev.title': 'Development build',
    'dev.source': 'Source',
    'dev.debug': 'Debug mode',
    'settings.developer': 'Developer',
    'settings.proTest': 'Pro mode (test)',
    'settings.devTools': 'Developer tools',
    'settings.devRc': 'RevenueCat test store',
    'dev.unlocked': 'Developer tools switch is now shown in Settings',
    'dev.locked': 'Developer tools hidden',
    'dev.hapticTest': 'Haptics test',
    'dev.errTest': 'Send test error',
    'dev.errTest.ok': 'Sent (HTTP 200)',
    'dev.errTest.fail': 'Not sent ({code})',
    'dev.errTest.off': 'Error reporting off (ERR_API empty)',
    'pro.mode.open': 'Open',
    'pro.mode.free': 'Free',
    'pro.mode.pro': 'Pro',
    'pro.f.cloudLayers.name': 'Cloud layers',
    'pro.f.cloudLayers.desc': 'See whether clouds are low, mid or high. Thin high cloud doesn’t always hide the aurora.',
    'pro.f.fog.name': 'Fog',
    'pro.f.fog.desc': 'See where fog blocks the view even when the sky is otherwise clear.',
    'pro.f.windLevels.name': 'Winds by altitude',
    'pro.f.windLevels.desc': 'See which way clouds are moving at different altitudes.',
    'pro.f.modelsAll.name': 'All weather models',
    'pro.f.modelsAll.desc': 'HARMONIE, ICON-EU and the Finnish Meteorological Institute’s edited forecast: sharper cloud forecasts for the Nordics.',
    'pro.f.places.name': 'My places',
    'pro.f.places.desc': 'The free version saves {n} places, Pro {max}.',
    'pro.f.generic.name': 'Pro feature',
    'pro.f.generic.desc': 'This feature is part of Pro.',
    // Revontulihälytykset (2026-11-02, päätökset 29 ja 30)
    'alerts.title': 'Aurora alerts',
    'alerts.enable': 'Notify me of auroras',
    'alerts.own': 'My location',
    'alerts.ownSub': 'Updated when you open the app',
    'alerts.ownUnknown': 'Location unknown: allow location access for the app',
    'alerts.noPlaces': 'Add places to My places with the star in the quick bar.',
    'alerts.phase': 'Test phase: alerts and their thresholds will be refined with testers’ feedback.',
    'alerts.appOnly': 'Alerts work only in the app.',
    'alerts.unavailable': 'Notifications are not available in this version.',
    'alerts.err': 'Could not set up alerts. Will retry when you open the app.',
    'alerts.denied': 'Notifications are blocked in your phone settings. Allow notifications for Aurora to receive alerts.',
    'alerts.notAllowed': 'Notifications were not allowed, so alerts stay off.',
    'alerts.permTitle': 'Allow notifications',
    'alerts.permText': 'Aurora tells you when auroras may be visible at your location or at places you choose. Your location and places are not stored on any server. To deliver alerts, the phone subscribes to alerts for its area (about 50 km) through Google\'s notification service, so Google sees this rough area.',
    'alerts.permOk': 'Continue',
    'alerts.ok': 'OK',
    'alerts.status': 'Subscribed areas: {n}',
    'alerts.sum.on1': 'On · 1 place',
    'alerts.sum.onN': 'On · {n} places',
    'alerts.sum.off': 'Off',
    'alerts.sum.denied': 'Notifications blocked',
    'alerts.sum.noLoc': 'Location missing',
    'alerts.places': 'Places',
    'alerts.locUnknown': 'Location unknown',
    'alerts.outside': 'Outside the alert area · no alerts',
    'alerts.region': 'Alerts currently cover {lat0}–{lat1}° N, {lon0} – {lon1}.',
    'alerts.locLast': 'Location unknown · alerts for the last known area',
    'alerts.openSettings': 'Open settings',
    'alerts.openSettingsAndroid': 'Open your phone\'s Settings > Apps > Aurora.',
    'alerts.addPlace': 'Add a place with the star',
    'alerts.sens.title': 'Sensitivity',
    'alerts.sens.now': 'Chance now',
    'alerts.sens.bz': 'Solar wind (Bz)',
    'alerts.sens.h': 'Sensitive',
    'alerts.sens.n': 'Normal',
    'alerts.sens.v': 'Certain',
    'alerts.sens.more': 'More alerts',
    'alerts.sens.less': 'Clear cases only',
    'alerts.sens.reset': 'Reset to default',
    'alerts.sens.note': 'Cloud cover is always taken into account.',
    'alerts.sens.aria': '{name}: {level}, {value}',
    'alert.report.tab': '{i} / {n}',
    'alert.report.overSens': ' (above your sensitivity limit)',
    'alert.report.prev': 'Previous alert',
    'alert.report.next': 'Next alert',
    'pro.f.alerts.name': 'Aurora alerts',
    'pro.f.alerts.desc': 'A notification when auroras may be visible at your location or at your places.',
    'pro.restore': 'Restore purchases',
    'pro.noPurchases': 'Purchases are not available yet',
    'pro.back': 'Back',
    'pro.seePlans': 'See Pro options',
    'pro.buy.title': 'Aurora Atlas Pro',
    'pro.buy.fine': 'All options unlock the same Pro features. You can cancel a subscription at any time in the store settings.',
    'pro.terms': 'Terms of use',
    'pro.privacy': 'Privacy policy',
    'pro.testPurchase': 'Test purchase, no charge',
    'pro.pricesLoading': 'Loading prices…',
    'pro.pricesFailed': 'Could not get prices from the store. Check your connection and try again.',
    'pro.retry': 'Try again',
    'pro.buy.renew.ios': 'The 6-month and 1-year subscriptions renew automatically at the same price unless cancelled at least 24 hours before the end of the period. Payment is charged to your Apple Account at confirmation of purchase. Manage or cancel in your App Store account settings. Pro 7 days does not renew.',
    'pro.buy.renew.android': 'The 6-month and 1-year subscriptions renew automatically at the same price until you cancel. Payment is charged to your Google Play account. Cancel at any time in Google Play under Payments & subscriptions; cancellation takes effect at the end of the period. Pro 7 days does not renew.',
    'pro.buying': 'Waiting for the store…',
    'pro.bought': 'Thank you! Pro is now active.',
    'pro.restoring': 'Restoring purchases…',
    'pro.restored': 'Purchases restored. Pro is active.',
    'pro.restoreNone': 'No active purchases found.',
    'pro.err.notActive': 'The purchase was recorded but Pro is not active yet. Try Restore purchases in a moment.',
    'pro.err.pending': 'The purchase is waiting for approval. Pro becomes active when the store confirms it.',
    'pro.err.network': 'No connection to the store. Check your connection and try again.',
    'pro.err.store': 'The store could not process the purchase. Please try again later.',
    'pro.err.other': 'The purchase failed. Please try again.',
    'pro.err.restore': 'Restoring purchases failed. Please try again.',
    'pro.prod.pass7d.name': 'Pro 7 days',
    'pro.prod.pass7d.sub': 'Does not renew',
    'pro.prod.pass7d.per': 'one-time',
    'pro.prod.m6.name': 'Pro 6 months',
    'pro.prod.m6.sub': 'Renews every 6 months, cancel anytime',
    'pro.prod.m6.per': '/ 6 months',
    'pro.prod.y1.name': 'Pro 1 year',
    'pro.prod.y1.sub': 'Renews yearly, cancel anytime',
    'pro.prod.y1.per': '/ year',
    'pro.status.off': 'Not active',
    'pro.status.on': 'Active',
    'pro.status.until': 'Active until {date}',
    'pro.status.renews': 'Renews {date}',
    'pro.status.untilToday': 'Active until {time} today',
    'pro.status.renewsToday': 'Renews today at {time}',
    'pro.todayAt': 'today at {time}',
    'pro.view.status': 'Status',
    'pro.view.product': 'Product',
    'pro.view.purchased': 'Purchased',
    'pro.view.expires': 'Ends',
    'pro.view.renews': 'Renews',
    'pro.view.renewal': 'Renewal',
    'pro.view.autoRenew': 'Renews automatically',
    'pro.view.cancelled': 'Cancelled, will not renew',
    'pro.view.manage': 'Manage subscription',
    'pro.view.manageNote.ios': 'You can cancel or change the subscription in Apple’s subscription management.',
    'pro.view.manageNote.android': 'You can cancel or change the subscription in Google Play’s subscription settings.',
    'pro.view.morePass': 'Buy more days',
    'pro.view.morePassNote': 'A new Pro 7 days continues from the end of the current one.',
    'pro.view.subscribe': 'Or subscribe',
    'pro.view.overlap': 'Pro 6 months and Pro 1 year start immediately. Any days left on Pro 7 days overlap and are not refunded.',
    'pro.b.alerts': 'Aurora alerts',
    'pro.b.cloudLayers': 'Low, mid and high clouds',
    'pro.b.fog': 'Fog on the map',
    'pro.b.cloudsFog': 'Low, mid and high clouds, and fog',
    'pro.b.windLevels': 'Winds by altitude',
    'pro.b.satelliteClouds': 'Satellite image of clouds',
    'pro.b.modelsAll': 'All weather models on the map: HARMONIE, ICON-EU and the meteorologists’ forecast',
    'pro.b.places': '{n} saved places',
    'pro.f.satelliteClouds.name': 'Satellite clouds',
    'pro.f.satelliteClouds.desc': 'The latest satellite image shows where the clouds are right now.',
    'places.save': 'Save',
    'places.cancel': 'Cancel',
    'places.delete': 'Delete',
    'places.rename': 'Rename',
    'places.saveTitle': 'Save place',
    'places.renameTitle': 'Rename place',
    'places.deleteTitle': 'Delete place',
    'places.deleteConfirm': 'Delete "{name}" from my places?',
    'places.searching': 'Looking up place name…',
    'places.noName': 'No place name found, coordinates suggested.',
    'places.saved': 'Saved: {name}',
    'places.deleted': 'Deleted: {name}',
    'places.full': 'Up to {n} places. Delete one before saving a new one.',
    'places.flagSave': 'Save to my places',
    'places.flagSaved': 'Saved place {name}, delete',
    'places.storeErr': 'Could not save the place.',
    'places.readOnly': 'My places were saved by a newer version and cannot be edited in this version.',
    'settings.clock': 'Time format',
    'settings.distance': 'Distances',

    'cam.all': 'All cameras',
    'cam.dialog': 'Aurora camera',
    'cam.gridDialog': 'All aurora cameras',
    'cam.youtube': 'Watch on YouTube',
    'cam.noPreview': 'Preview not available right now — use the YouTube link above.',
    'cam.photoBy': 'Image: {author} · YouTube',
    'cam.view.N': 'Facing north',
    'cam.view.NE': 'Facing northeast',
    'cam.view.E': 'Facing east',
    'cam.view.SE': 'Facing southeast',
    'cam.view.S': 'Facing south',
    'cam.view.SW': 'Facing southwest',
    'cam.view.W': 'Facing west',
    'cam.view.NW': 'Facing northwest',
    'cam.view.allsky': 'All-sky camera',
    'cam.view.rotating': '360° rotating camera',
    'cam.othersHeading': 'Preview not available:',
    'cam.thumbAlt': '{name} — thumbnail',
    'cam.notLive': 'Stream is offline',
    'cam.noBroadcast': 'Not broadcasting',
    'cam.playVideo': 'Play live video',
    'cam.static': 'Not changing (static image?)',
    'cam.stale': 'Not updating ({age})',
    'cam.type.still': 'Still image',
    'cam.type.image': 'YouTube image',
    'cam.type.video': 'Video',
    'cam.source': 'Source: {owner}',
    'cam.fetchedAt': 'Image fetched {time}',
    'cam.lastImage': 'Latest image {time}',
    'cam.imageFailed': 'Image not loading',
    'cam.offlineBroadcast': 'Stream is not live',
    'cam.stillOff': 'Camera is not capturing now',
    'cam.imageBy': 'Image: {owner}',
    'cam.loadHeavy': 'Show image ({size})',
    'cam.mb': '{n} MB',
    'cam.kb': '{n} kB',
    'about.stillCam': 'Aurora camera (image)',
    'time.lt1min': 'under 1 min',
    'time.min': '{n} min',
    'time.h': '{n} h',

    'slider.aria': 'Forecast time, hours from now',
    'time.now': 'Now',
    'time.nowAt': 'Now · {time}',
    'offset.h': '{sign}{h} h', 'offset.m': '{sign}{m} min', 'offset.hm': '{sign}{h} h {m} min',
    'chip.aurora': 'Aurora',
    'chip.clouds': 'Clouds',   // lyhennetty 2026-11-11: kolme laatikkoa rinnakkain

    'place.own': 'My location',

    'locate.insecure': 'Location requires a secure (https) connection.',
    'locate.unsupported': 'Location is not available in this browser.',
    'locate.working': 'Locating…',
    'locate.err1': 'Location permission is blocked. iPhone: Settings → Privacy & Security → Location Services → Safari Websites (or Brave) → "While Using the App", then allow location for this site from the browser\'s address bar menu. Android: lock icon in the address bar → Permissions → Location.',
    'locate.err2': 'Your location could not be determined right now. Make sure location services are on and try again.',
    'locate.err3': 'Locating took too long. Try again (GPS works faster outdoors) or check location services.',

    'aurora.class.low': 'Low',
    'aurora.class.mid': 'Moderate',
    'aurora.class.high': 'Good',
    'aurora.info.title': 'Northern lights on the map',
    'aurora.info.p1': 'The colour shows the probability from NOAA\'s OVATION model that the northern lights are visible in the sky over that grid cell. Below {min} % is left uncoloured; above that there are {n} evenly spaced steps.',
    'aurora.info.p2': 'OVATION is a short-term forecast about 30–90 minutes ahead (NOAA SWPC, updated about every 5 minutes). {updated} The app does not extend it further: when you move the timeline, the northern lights keep showing this forecast while clouds show the selected time.',
    'wind.info.btn': 'About wind',
    'wind.info.title': 'Wind on the map',
    'wind.info.p1': 'The moving streaks show which way the wind blows: the faster and longer they travel, the stronger the wind. Wind comes from the same weather model as the clouds ({model}), so cloud movement and wind match. Use the timeline to see the wind in the coming hours. Choose the height below the wind button.',
    'wind.info.surface': 'Wind at ground level. Tells how it feels at your shooting spot: wind chill, tripod shake and how fog or low cloud drifts.',
    'wind.info.850': 'Height of low clouds. Shows where clouds and snow showers are coming from in the next few hours – useful for judging whether the sky will open up or close in.',
    'wind.info.500': 'Mid-level clouds and the general flow of the weather. Low-pressure systems and their large cloud areas move roughly with this wind.',
    'wind.info.300': 'Jet stream level. Carries thin high clouds (cirrus) that can dim the aurora even when the sky looks almost clear from the ground.',
    'wind.info.tip': 'Tip: look at the cloud map and the wind at {h} together. If the wind blows from a cloud area towards you, a clear spell may end quickly – if away from you, the sky may clear.',
    'aurora.times': 'Forecast until {until}, updated {time}.',

    'flag.clouds': 'Cloud cover',
    'flag.aurora': 'Aurora',
    'flag.auroraNow': 'Aurora (now)',
    'flag.wind': 'Wind',
    'flag.windAt': 'Wind {h}',


    'chip.outsideArea': 'Outside area',
    'note.outsideArea': 'The selected weather model doesn’t cover this point. Try another model.',
    'noData': 'No data',
    'nav.directions': 'Directions',
    'nav.choose': 'Open directions in',
    'nav.chooseHint': 'Your choice is remembered. You can change it in Settings.',
    'nav.apple': 'Apple Maps',
    'nav.ask': 'Ask',
    'nav.finding': 'Finding the nearest road…',
    'nav.snapped': 'Route to the nearest road, {d} from the spot',
    'settings.navApp': 'Directions',
    'note.kpEstimate': 'Aurora probability is an estimate based on the Kp forecast (OVATION data not available).',

    'clouds.loading': 'Loading cloud data: {model}…',
    'clouds.failed': 'Weather model "{model}" failed to load.',
    'err.maplib': 'The map library could not be loaded (CDN unreachable). Chance still works: press the location button on the right.',
    'err.ovation': 'Aurora data could not be loaded (NOAA unreachable). Please try again shortly.',
    'net.partial': '{src}: no connection, showing data from {when}',
    'net.bar.off': 'No internet connection',
    'net.bar.offStale': 'No internet connection – showing data from {when}',
    'net.bar.back': 'Back online – updating data',
    'net.bar.close': 'Close',
    'net.at': '{time}',
    'net.atDay': '{day} {time}',
    'net.src.clouds': 'Clouds',
    'net.src.wind': 'Wind',
    'net.src.sat': 'Satellite image',
    'net.src.ovation': 'Aurora',
    'net.src.kp': 'Kp',
    'net.src.spacewx': 'Space weather',
    'err.cloudsFailed': 'Cloud layer failed to load ({status}) — point weather still works. Retrying in the background.',

    // Infoikkuna, säävalikko, aikajana, avaruussää (2026-10)
    'btn.weather': 'Weather: clouds and wind',
    'btn.windToggle': 'Wind on or off',
    'btn.info': 'Aurora conditions: details',
    'menu.weather': 'Weather',
    'btnName.weather': 'Weather',
    'btnName.info': 'Info',
    'settings.model': 'Model',   // lyhyt: 360 px:n näytöllä tila ei riitä (2026-10)
    'model.quick': 'Change weather model',
    'model.noCover': 'Model does not cover this location',
    'settings.updatedAt': 'Updated {time}',
    'settings.about': 'About and sources',
    'settings.weatherSources': 'Weather data: ECMWF, DWD, Finnish Meteorological Institute · Aurora: NOAA SWPC',
    'about.map': 'Map data',
    'about.tiles': 'Map tiles',
    'about.schema': 'Map tile schema',
    'about.coast': 'Coastlines at far zoom levels',
    'about.terrain': 'Terrain shading',
    'about.ecmwf': 'Clouds and wind (IFS)',
    'about.dwd': 'Clouds and wind (ICON-EU)',
    'about.ecmwfNote': 'Modified: area cropped, grid thinned and packed as images. ECMWF does not accept any liability whatsoever for any error or omission in the data, their availability, or for any loss or damage arising from their use.',
    'about.dwdNote': 'Modified: grid cropped and thinned, shown on the map.',
    'about.oss': 'Open source licences',
    'about.fmi': 'Clouds and wind (HARMONIE) and the edited forecast (clouds and surface wind)',
    'about.kunnatFi': 'Municipal boundaries, Finland (suggested names for saved places)',
    'about.kunnatSe': 'Municipal boundaries, Sweden (suggested names for saved places)',
    'about.kunnatNo': 'Municipal boundaries, Norway (suggested names for saved places)',
    'about.noaa': 'Aurora forecast and space weather',
    'about.youtube': 'Aurora cameras (images and names)',
    'about.maplibre': 'Map library',
    'about.icons': 'Icons',
    'about.fonts': 'Fonts',
    'time.backNow': 'Back to now',
    'info.ownBtn': 'My location',
    'info.pointBtn': 'Selected point',
    'info.locSeg': 'Location',
    'info.locOff': 'Location not available',
    'info.pickHint': 'Pick a point by tapping the map.',
    'night.cls.great': 'excellent',
    'night.tip.chance': 'Chance {p}',
    'night.tip.clouds': 'Cloud cover {c}',
    'night.src': 'Clouds hourly, aurora from NOAA Kp in 3-hour periods (current period a real-time estimate, later ones forecast). Indicative only.',
    'night.best': 'Best time {times}',
    'night.bestTitle': 'Best time',
    'night.none': 'No good chances tonight',
    'night.loading': 'Loading the cloud forecast…',
    'night.noDark': 'No darkness tonight – the sun does not set low enough.',
    'night.cls.weak': 'low',
    'night.cls.good': 'good',
    'night.now': 'now',
    'night.chartAria': 'Night chart: chance, aurora, clouds and moon by hour',
    'night.chart.chance': 'CHANCE',
    'night.chart.aurora': 'AURORA',
    'night.chart.clouds': 'CLOUD COVER',
    'night.chart.moon': 'MOON',
    'night.tap': 'Slide your finger across the chart to see each hour’s values.',
    'night.fact.dark': 'Dark',
    'night.fact.moon': 'Moon',
    'night.moonRise': 'rises {t}',
    'night.moonSet': 'sets {t}',
    'night.moonUp': 'up all night',
    'night.moonDown': 'not up',
    'night.moon.new': 'New moon',
    'night.moon.waxCres': 'Waxing crescent',
    'night.moon.firstQ': 'First quarter',
    'night.moon.waxGib': 'Waxing gibbous',
    'night.moon.full': 'Full moon',
    'night.moon.waneGib': 'Waning gibbous',
    'night.moon.lastQ': 'Last quarter',
    'night.moon.waneCres': 'Waning crescent',
    'info.tabs': 'View',
    'info.tab.now': 'Now',
    'info.tab.night': 'Tonight',
    'info.tab.week': '7 days',
    'week.best': 'Best night: {date}',
    'week.bestSub': 'Chance {p} at {times}',
    'week.none': 'No good chances in the coming days',
    'week.col.night': 'Night',
    'week.col.vis': 'Chance',
    'week.col.clouds': 'Clouds',
    'week.col.kp': 'Kp',
    'week.col.moon': 'Moon',
    'week.approxSep': 'Indicative · Kp from the 27-day outlook',
    'wind.levelsNa': 'Upper winds: not available for this model',
    'night.cloudSrc': 'Clouds: {src}',
    'model.change': 'change weather model',
    'model.edited': 'FMI (edited)',
    'model.edited.src': 'FMI · edited',
    'model.name.edited': 'FMI edited forecast',
    'model.name.harmonie': 'HARMONIE model',
    'model.name.icon_eu': 'ICON-EU model',
    'model.name.ecmwf': 'ECMWF model',
    'model.legend.edited': 'FMI edited forecast (by forecasters)',
    'model.legend.harmonie': 'HARMONIE model',
    'model.legend.icon_eu': 'ICON-EU model',
    'model.legend.ecmwf': 'ECMWF model',
    'week.srcLegend': 'Clouds: {list}',
    'week.tap': 'Tap a night to see the hourly chart.',
    'week.src': 'Chance at the night’s best hour. Clouds averaged over the best time (best hour ±1 h), Kp the night’s highest forecast value. Aurora from the NOAA Kp forecast: the first three nights in 3-hour periods, after that from the 27-day outlook. Indicative only.',
    'week.approx': 'indicative',
    'week.approxMax': 'Chance up to {p} (indicative)',
    'week.noDark': 'No darkness',
    'week.src27': 'Kp from the 27-day outlook.',
    'week.kp27Err': 'The 27-day Kp outlook could not be loaded – no aurora estimate for nights 4–7.',
    'gl.title': 'Explanations',
    'gl.idxScale': 'The numbers on the Now tab and on the Tonight / 7 days tabs are not directly comparable. Now is based on NOAA’s real-time OVATION model, whose percentages are low: auroras can be visible at around 20 %. Tonight and 7 days are based on the Kp forecast, which usually gives higher numbers in the same situation.',
    'chip.auroraSrc': 'NOAA nowcast',
    'gl.idx': 'Chance % tells how well auroras can be seen at this exact place. It combines the aurora estimate, cloud cover and darkness: if any of them is zero, chance is zero too. On the Now tab the aurora estimate comes from NOAA’s OVATION forecast (about an hour ahead); on the Tonight and 7 days tabs from the Kp forecast. Over 40 % is a good chance. The best time is the night’s highest chance and an hour on either side.',
    'gl.aurora': 'Aurora % – the NOAA OVATION model’s probability of auroras overhead at this place within roughly the next hour. Later hours and nights are estimated from the Kp forecast and the place’s geomagnetic latitude.',
    'gl.clouds': 'Cloud cover – how much of the sky is covered by clouds. The forecast comes from the weather model chosen in settings (ECMWF, ICON-EU or HARMONIE). Where the chosen model’s forecast ends, ECMWF is used.',
    'gl.cloudsMedian': 'Cloud cover in the aurora report is the median of the weather models. A Bz alert requires the median to be at most 61.25%.',
    'alert.report.bz10': 'Bz (10 min)',
    'gl.bz10.t': 'Bz (10 min)',
    'gl.bz10': 'In the aurora report, Bz is a 10-minute running average, not an instantaneous reading. Bz alerts are based on this average. A negative value (southward) means the aurora may strengthen. The Bz chart shows minute values over a longer period, so its reading can differ from the report’s average.',
    'gl.reportHl': 'A highlighted row in the report exceeds the sensitivity limit you chose.',
    'gl.dark.t': 'Darkness',
    'gl.dark': 'Dark – the time when the sun is more than 6° below the horizon. Auroras show best when the sun is more than 12° below the horizon.',
    'gl.moon': 'Moon – a bright moon lightens the sky, so faint auroras are harder to see. Phase and illuminated share tell how bright the moon is, rise and set times when it is in the sky.',
    'info.index': 'Chance',
    'info.dark.range': 'Dark {from}–{to}',
    'info.dark.light': 'Still light',
    'info.dark.none': 'no darkness in the next 24 hours',
    'info.dark.all': 'Dark all day',
    'info.dark.allShort': 'All day',
    'info.dark.noneShort': 'None',
    'info.verdict.noloc': 'Pick a point on the map or allow location to see the conditions there.',
    'info.verdict.bright': 'Too bright: the northern lights cannot be seen right now.',
    'info.verdict.good': 'Good chances: there is activity and the sky is clear enough.',
    'info.verdict.mid': 'Moderate chances: the aurora may be visible, but activity is low or clouds limit the view.',
    'info.verdict.cloudy': 'Clouds in the way: there is activity, but clouds block the view.',
    'info.verdict.weak': 'Low chances: aurora activity is low here right now.',
    'info.src.ovation': 'Northern lights (NOAA OVATION): {times}',
    'info.src.clouds': 'Clouds: {model}, current time.',
    'sw.title': 'Space weather',
    'sw.source': 'Source: NOAA SWPC (DSCOVR/ACE, OVATION)',
    'sw.kp': 'Kp now',
    'sw.speed': 'Speed',
    'sw.density': 'Density',
    'sw.power': 'Power',
    'sw.north': 'northern',
    'sw.bzSouth': 'southward',
    'sw.bzNorth': 'northward',
    'sw.bzSouthFor': 'southward {min} min',
    'sw.stale': 'No recent data (latest measurement {time}).',
    'swc.name.kp': 'Kp index',
    'swc.name.bz': 'Bz',
    'swc.name.bt': 'Bt',
    'swc.name.speed': 'Solar wind speed',
    'swc.name.density': 'Solar wind density',
    'swc.name.power': 'Hemispheric power',
    'swc.desc.kp': 'Kp – how disturbed Earth’s magnetic field is, on a 0–9 scale in 3-hour periods. The higher the value, the further south auroras can be seen.',
    'swc.desc.bz': 'Bz – the north–south direction of the magnetic field. A negative value favours auroras.',
    'swc.desc.bt': 'Bt – total strength of the solar wind’s magnetic field. A strong Bt boosts auroras when Bz is negative.',
    'swc.desc.speed': 'Solar wind speed. Fast wind (over 500 km/s) strengthens auroras.',
    'swc.desc.density': 'Solar wind particle density. A sudden rise often signals an arriving disturbance.',
    'swc.desc.power': 'Total auroral power over the northern hemisphere (NOAA OVATION). Over 50 GW means strong activity.',
    'swc.open': 'open chart',
    'swc.range': 'Time range',
    'swc.hours': '{n} h',
    'swc.days': '{n} days',
    'swc.hint': 'Slide your finger across the chart to see the values.',
    'swc.arrived': 'Reached Earth',
    'swc.kpPeriod': 'period {range}',
    'swc.name.clouds': 'Cloud cover',
    'swc.desc.clouds': 'Cloud cover – how much of the sky is covered by clouds.',
    'swc.transitState': 'On its way to Earth',
    'swc.dataStart': 'Data from {time}',
    'swc.note.dim': 'The shaded part has been measured in space and reaches Earth in the coming minutes.',
    'swc.note.bt': '±Bt: total field strength. Bz always stays within this limit.',
    'swc.now': 'Now',
    'swc.stale': 'No recent data · latest measurement {time}',
    'swc.kp.observed': 'measured',
    'swc.kp.estimated': 'estimate',
    'swc.kp.predicted': 'forecast',
    'swc.kp.estFc': 'Estimate (forecast {v})',
    'swc.kpUpdated': 'estimate · updated {time}',
    'swc.kpPrevBlock': 'estimate · previous period {range}',
    'gl.kpSrc': 'Measured periods are NOAA’s preliminary 3-hour values, the current period is NOAA’s real-time estimate (updated every minute) and later periods are forecast.',
    'swc.src.l1': 'Source: NOAA SWPC, real-time solar wind at L1 (1 min).',
    'swc.arr.noaa': '{label}: arrival time at Earth computed by NOAA.',
    'swc.arr.calc': '{label}: estimated from the L1 distance (1.5 million km) and the current speed.',
    'swc.src.kp': 'Source: NOAA SWPC, planetary Kp (measured and forecast).',
    'swc.src.power': 'Source: NOAA SWPC OVATION, every 5 min. NOAA’s file only covers the current UTC day.',
    'swc.chartAria': '{name} chart',

    // Maanosat ja valtameret kartalla (2026-10, oma aineisto, ks. WORLD_LABEL_POINTS)
    'geo.europe': 'Europe',
    'geo.asia': 'Asia',
    'geo.africa': 'Africa',
    'geo.northAmerica': 'North America',
    'geo.southAmerica': 'South America',
    'geo.oceania': 'Oceania',
    'geo.antarctica': 'Antarctica',
    'geo.atlantic': 'Atlantic Ocean',
    'geo.pacific': 'Pacific Ocean',
    'geo.indian': 'Indian Ocean',
    'geo.arctic': 'Arctic Ocean',
    'geo.southern': 'Southern Ocean',
  },

  // ────────────────────────────────────────────── 简体中文
  // HUOM: KIINANKIELISET KÄÄNNÖKSET OVAT TARKISTAMATTOMIA (konekäännöstasoa).
  // Tarkistetaan erikseen ennen kuin niihin luotetaan - älä poista tätä
  // merkintää ennen tarkistusta.
  'zh-Hans': {
    'meta.desc': '今晚能在这里看到极光吗？极光预报、云量和天空暗度汇集在一张地图上。',   // TARKISTAMATON
    'app.name': 'Aurora Weather',
    'app.loading': '正在加载极光和天气数据…',   // TARKISTAMATON
    'app.update': '有新版本可用 — 点击更新',   // TARKISTAMATON
    'map.aria': '极光地图',   // TARKISTAMATON
    'common.close': '关闭',   // TARKISTAMATON
    'sheet.resize': '全屏或半屏',   // TARKISTAMATON

    'btn.locate': '显示我的位置',   // TARKISTAMATON
    'btn.menu': '图层和设置',   // TARKISTAMATON
    'btn.cloudsCur': '开关云层（{name}）',   // TARKISTAMATON
    'btnName.clouds': '云',   // TARKISTAMATON
    'lm.title': '图层',   // TARKISTAMATON
    'lm.clouds': '云和雾',   // TARKISTAMATON
    'lm.wind': '风',   // TARKISTAMATON
    'lm.off': '关闭',   // TARKISTAMATON
    'lm.other': '其他',   // TARKISTAMATON
    'lm.layersNone': '云层：不可用',   // TARKISTAMATON
    'lm.infoAria': '说明：{name}',   // TARKISTAMATON
    'btn.wind': '开关风层',   // TARKISTAMATON
    'settings.view': '显示',   // TARKISTAMATON
    'settings.quickbar': '显示快捷栏',   // TARKISTAMATON
    'settings.intro': '显示指南',   // TARKISTAMATON
    'intro.aria': '指南',   // TARKISTAMATON
    'intro.welcome.title': '欢迎',   // TARKISTAMATON
    'intro.welcome.text': '{app}显示在哪里、何时可以看到极光。要快速了解各项信息的位置吗？',   // TARKISTAMATON
    'intro.show': '演示一下',   // TARKISTAMATON
    'intro.skip': '跳过',   // TARKISTAMATON
    'intro.next': '下一步',   // TARKISTAMATON
    'intro.done': '完成',   // TARKISTAMATON
    'intro.notNow': '暂不',   // TARKISTAMATON
    'intro.allowLoc': '允许定位',   // TARKISTAMATON
    'intro.count': '{n}/{total}',   // TARKISTAMATON
    'intro.s.map': '点击地图，查看所选位置的云量和极光机会。',   // TARKISTAMATON
    'intro.s.pill': '底部栏显示实时情况。点击即可打开信息面板。',   // TARKISTAMATON
    'intro.s.info': '信息面板显示现在、下一个夜晚以及未来一周的极光机会。',   // TARKISTAMATON
    'intro.s.time': '开启云层后，时间轴按小时显示云量预报。右侧可选择天气模型。',   // TARKISTAMATON
    'intro.s.bar': '☰打开图层和设置。快捷栏：云、地点、摄像头和定位。',   // TARKISTAMATON
    'intro.s.done': '完成！可在设置中重新查看本指南。',   // TARKISTAMATON
    'intro.s.loc': '完成！允许定位，信息面板即可显示您所在位置的情况。',   // TARKISTAMATON
    'lm.infoTitle': '图层说明',   // TARKISTAMATON
    'lm.info.link': '云层与风的高度相互对应：低云大约位于 {low} 风层，中云位于 {mid}，高云位于 {high}。选择相同的高度，即可看到该层云的移动方向和速度。',   // TARKISTAMATON
    'lm.info.cameras': '地图上的极光摄像头。点击摄像头可查看最新图像或视频。灰色摄像头表示当前未直播或图像未更新。',   // TARKISTAMATON
    'mi.title': '天气模型',   // TARKISTAMATON
    'mi.aria': '天气模型说明',   // TARKISTAMATON
    'mi.by.harmonie': '芬兰气象研究所',   // TARKISTAMATON
    'mi.by.icon_eu': '德国气象局 DWD',   // TARKISTAMATON
    'mi.by.ecmwf': '欧洲中期天气预报中心',   // TARKISTAMATON
    'mi.by.edited': '芬兰气象研究所气象员',   // TARKISTAMATON
    'mi.len': '预报时长 {h} 小时',
    'mi.res': '分辨率 {res}',   // TARKISTAMATON   // TARKISTAMATON
    'mi.run': '每 {h} 小时新一轮',   // TARKISTAMATON
    'mi.runEdited': '每 1⁠–⁠2 小时更新',   // TARKISTAMATON
    'mi.sep': ' · ',   // TARKISTAMATON
    'mi.editedHow': '由芬兰气象研究所气象员制作的预报。它不是单一的天气模型：气象员将多个模型的结果与最新观测结合，并手动修正预报。白天每小时更新，傍晚和夜间每两小时更新，覆盖约 {h} 小时。',   // TARKISTAMATON
    'cloud.info.title': '地图上的云和雾',   // TARKISTAMATON
    'cloud.info.p1': '地图显示所选天气模式在时间轴时刻的预报。在图层菜单中一次选择一项：云、单个云层或雾。',   // TARKISTAMATON
    'cloud.info.low': '约 2 公里以下。低云通常完全遮蔽天空。',   // TARKISTAMATON
    'cloud.info.mid': '约 2–6 公里。厚的中云会遮住极光，薄云时可能透过。',   // TARKISTAMATON
    'cloud.info.high': '约 6 公里以上。透过薄的高云通常仍能看到较暗的极光。',   // TARKISTAMATON
    'cloud.info.vis': '机会百分比始终根据总云量计算。云层信息有助于判断是否值得出门。',   // TARKISTAMATON
    'btn.clouds': '开启或关闭云层',   // TARKISTAMATON
    'btn.aurora': '开启或关闭极光预报',   // TARKISTAMATON
    'btn.mapStyle': '底图',   // TARKISTAMATON
    'btn.mapStyleCur': '底图：{name}',   // TARKISTAMATON
    'btn.cameras': '开启或关闭极光摄像头',   // TARKISTAMATON
    'btn.settings': '设置',   // TARKISTAMATON

    'menu.mapStyle': '选择底图',   // TARKISTAMATON
    'style.general': '标准地图',   // TARKISTAMATON
    'menu.wind': '风的高度',   // TARKISTAMATON
    'menu.cloudLayer': '云层',   // TARKISTAMATON
    'cloud.layer.total': '全部',   // TARKISTAMATON
    'cloud.layer.low': '低',   // TARKISTAMATON
    'cloud.layer.mid': '中',   // TARKISTAMATON
    'cloud.layer.high': '高',   // TARKISTAMATON
    'cloud.layer.total.long': '云',   // TARKISTAMATON
    'cloud.layer.low.long': '低云',   // TARKISTAMATON
    'cloud.layer.mid.long': '中云',   // TARKISTAMATON
    'cloud.layer.high.long': '高云',   // TARKISTAMATON
    'cloud.layer.none': '不可用',   // TARKISTAMATON
    'cloud.layer.unavail': '{name}：此模式不可用',   // TARKISTAMATON
    'lm.sat': '卫星',   // TARKISTAMATON
    'sat.chip': '卫星 {time} · {ago}',   // TARKISTAMATON
    'sat.agoMin': '{n} 分钟前',   // TARKISTAMATON
    'sat.agoH': '{h} 小时 {m} 分钟前',   // TARKISTAMATON
    'sat.loading': '卫星：加载中…',   // TARKISTAMATON
    'sat.error': '卫星：无法获取图像',   // TARKISTAMATON
    'sat.noData': '该区域无卫星数据',   // TARKISTAMATON
    'sat.flag': '卫星 {time}',   // TARKISTAMATON (käännetty 26.11.)
    'sat.license': '包含经修改的 EUMETSAT Meteosat 数据 2026',   // TARKISTAMATON (käännetty 26.11.)
    'cloud.layer.sat.long': '卫星',   // TARKISTAMATON (käännetty 26.11.)
    'sat.info.p1': 'Meteosat 红外图像显示的是观测到的云况，而不是预报。每 10 分钟更新一张新图像，图像时间显示在地图底部时间轴的位置（卫星图像是观测，因此不显示时间轴和天气模型）。冷云显示为白色。带斜线的灰色区域：没有卫星数据。',   // TARKISTAMATON (käännetty 26.11.)
    'sat.info.cold': '严寒时，晴朗的积雪地面可能显示为云，低云可能显示为空隙。在拉普兰卫星视角较斜，云的位置会略偏南。',   // TARKISTAMATON
    'sat.info.lic': '包含经修改的 EUMETSAT Meteosat 数据 2026（CC BY 4.0）。',   // TARKISTAMATON (käännetty 26.11.)
    'about.eumetsat': '包含经修改的 EUMETSAT Meteosat 数据 2026：卫星图像',   // TARKISTAMATON (käännetty 26.11.)
    'cloud.layer.fog.long': '雾',   // TARKISTAMATON
    'fog.cls.fog': '雾',   // TARKISTAMATON
    'fog.cls.none': '无雾',   // TARKISTAMATON
    'cloud.info.icons': '图标：云 = 全部云（总云量），带 L、M 或 H 的云 = 低云、中云或高云，横线 = 雾。',   // TARKISTAMATON
    'cloud.info.total': '总云量，即所有云层合计。',   // TARKISTAMATON
    'cloud.info.fog': '雾基于模式的能见度预报：区域越白，能见度越差。降雨或降雪也会使能见度下降。山谷、湖泊和河流上的小范围雾可能缺失。雾不影响极光可见度百分比。ECMWF 不提供雾预报。',   // TARKISTAMATON
    'wind.surface.aria': '地面风，{h}',   // TARKISTAMATON
    'wind.850.aria': '850 百帕风，约 {h}',   // TARKISTAMATON
    'wind.500.aria': '500 百帕风，约 {h}',   // TARKISTAMATON
    'wind.300.aria': '300 百帕风，约 {h}',   // TARKISTAMATON
    'wind.surface.name': '地面（{h}）', 'wind.850.name': '850 百帕（约 {h}）',   // TARKISTAMATON
    'wind.500.name': '500 百帕（约 {h}）', 'wind.300.name': '300 百帕（约 {h}）',   // TARKISTAMATON
    'wind.unavailable': '{model} 不提供此高度',   // TARKISTAMATON
    'wind.loading': '正在加载风数据：{level}…',   // TARKISTAMATON
    'wind.failed': '风数据加载失败。',   // TARKISTAMATON
    'menu.aurora': '极光',   // TARKISTAMATON
    'aurora.infoBtn': '极光图例和说明',   // TARKISTAMATON
    'aurora.infoBtnTitle': '说明',   // TARKISTAMATON
    'menu.cameras': '摄像头',   // TARKISTAMATON

    'settings.title': '设置',   // TARKISTAMATON
    'settings.language': '语言',   // TARKISTAMATON
    'settings.haptics': '触感反馈',   // TARKISTAMATON
    'settings.buttons': '显示的按钮',   // TARKISTAMATON
    'btnName.locate': '我的位置',   // TARKISTAMATON
    'btnName.aurora': '极光',   // TARKISTAMATON
    'btnName.cameras': '摄像头',   // TARKISTAMATON
    'places.title': '我的地点',   // TARKISTAMATON (käännetty 26.11.)
    'btn.places': '开启或关闭我的地点',   // TARKISTAMATON (käännetty 26.11.)
    'places.list': '我的地点列表',   // TARKISTAMATON (käännetty 26.11.)
    'places.empty': '没有已保存的地点。点按地图，再点按旗标上的星标 {star}，或长按地图，即可保存地点。',   // TARKISTAMATON (käännetty 26.11.)
    'places.count': '{n}/{max}',   // sama kaikilla kielillä
    'settings.testing': '测试',   // TARKISTAMATON (käännetty 26.11.)
    'settings.proMode': 'Pro 模式',   // TARKISTAMATON (käännetty 26.11.)
    'dev.title': '开发版',   // TARKISTAMATON (käännetty 26.11.)
    'dev.source': '来源',   // TARKISTAMATON (käännetty 26.11.)
    'dev.debug': '调试模式',   // TARKISTAMATON (käännetty 26.11.)
    'settings.developer': '开发者',   // TARKISTAMATON
    'settings.proTest': 'Pro 模式（测试）',   // TARKISTAMATON (käännetty 26.11.)
    'settings.devTools': '开发者工具',   // TARKISTAMATON (käännetty 26.11.)
    'settings.devRc': 'RevenueCat 测试商店',   // TARKISTAMATON (käännetty 26.11.)
    'dev.unlocked': '“开发者工具”开关现已显示在设置中',   // TARKISTAMATON (käännetty 26.11.)
    'dev.locked': '开发者工具已隐藏',   // TARKISTAMATON (käännetty 26.11.)
    'dev.hapticTest': '触感测试',   // TARKISTAMATON (käännetty 26.11.)
    'dev.errTest': '发送测试错误',   // TARKISTAMATON (käännetty 26.11.)
    'dev.errTest.ok': '已发送（HTTP 200）',   // TARKISTAMATON (käännetty 26.11.)
    'dev.errTest.fail': '未发送（{code}）',   // TARKISTAMATON (käännetty 26.11.)
    'dev.errTest.off': '错误报告已关闭（ERR_API 为空）',   // TARKISTAMATON (käännetty 26.11.)
    'pro.mode.open': '开放',   // TARKISTAMATON (käännetty 26.11.)
    'pro.mode.free': '免费版',   // TARKISTAMATON (käännetty 26.11.)
    'pro.mode.pro': 'Pro',   // TARKISTAMATON (käännetty 26.11.)
    'pro.f.cloudLayers.name': '云层',   // TARKISTAMATON (käännetty 26.11.)
    'pro.f.cloudLayers.desc': '查看云是低云、中云还是高云。薄薄的高云不一定会遮挡极光。',   // TARKISTAMATON (käännetty 26.11.)
    'pro.f.fog.name': '雾',   // TARKISTAMATON (käännetty 26.11.)
    'pro.f.fog.desc': '查看即使天空晴朗，哪里仍有雾遮挡视线。',   // TARKISTAMATON (käännetty 26.11.)
    'pro.f.windLevels.name': '不同高度的风',   // TARKISTAMATON (käännetty 26.11.)
    'pro.f.windLevels.desc': '查看云在不同高度向哪个方向移动。',   // TARKISTAMATON (käännetty 26.11.)
    'pro.f.modelsAll.name': '所有天气模型',   // TARKISTAMATON (käännetty 26.11.)
    'pro.f.modelsAll.desc': 'HARMONIE、ICON-EU 和芬兰气象研究所的订正预报：更精确的北欧云量预报。',   // TARKISTAMATON (käännetty 26.11.)
    'pro.f.places.name': '我的地点',   // TARKISTAMATON (käännetty 26.11.)
    'pro.f.places.desc': '免费版可保存 {n} 个地点，Pro 版 {max} 个。',   // TARKISTAMATON
    'pro.f.generic.name': 'Pro 功能',   // TARKISTAMATON (käännetty 26.11.)
    'pro.f.generic.desc': '此功能属于 Pro 版。',   // TARKISTAMATON (käännetty 26.11.)
    // Revontulihälytykset (2026-11-02, päätökset 29 ja 30)
    'alerts.title': '极光提醒',   // TARKISTAMATON
    'alerts.enable': '极光出现时通知我',   // TARKISTAMATON
    'alerts.own': '我的位置',   // TARKISTAMATON
    'alerts.ownSub': '打开应用时更新',   // TARKISTAMATON
    'alerts.ownUnknown': '位置未知：请允许应用使用位置',   // TARKISTAMATON
    'alerts.noPlaces': '用快捷栏中的星标把地点添加到“我的地点”。',   // TARKISTAMATON
    'alerts.phase': '测试阶段：提醒及其阈值将根据测试者的反馈进行调整。',   // TARKISTAMATON
    'alerts.appOnly': '提醒仅在应用中可用。',   // TARKISTAMATON
    'alerts.unavailable': '此版本不提供通知服务。',   // TARKISTAMATON
    'alerts.err': '提醒订阅失败。打开应用时将重试。',   // TARKISTAMATON
    'alerts.denied': '通知已在手机设置中被阻止。请允许 Aurora 发送通知以接收提醒。',   // TARKISTAMATON
    'alerts.notAllowed': '未允许通知，提醒保持关闭。',   // TARKISTAMATON
    'alerts.permTitle': '允许通知',   // TARKISTAMATON
    'alerts.permText': '当你所在位置或你选择的地点可能看到极光时，Aurora 会通知你。位置和地点不会保存在服务器上。为发送提醒，手机会通过 Google 的通知服务订阅所在区域（约 50 公里）的提醒，因此 Google 能看到这个大致区域。',   // TARKISTAMATON
    'alerts.permOk': '继续',   // TARKISTAMATON
    'alerts.ok': '确定',   // TARKISTAMATON
    'alerts.status': '已订阅区域：{n}',   // TARKISTAMATON
    'alerts.sum.on1': '已开启 · 1 个地点',   // TARKISTAMATON
    'alerts.sum.onN': '已开启 · {n} 个地点',   // TARKISTAMATON
    'alerts.sum.off': '已关闭',   // TARKISTAMATON
    'alerts.sum.denied': '通知已被阻止',   // TARKISTAMATON
    'alerts.sum.noLoc': '缺少位置',   // TARKISTAMATON
    'alerts.places': '地点',   // TARKISTAMATON
    'alerts.locUnknown': '位置未知',   // TARKISTAMATON
    'alerts.outside': '不在提醒范围内 · 无提醒',   // TARKISTAMATON
    'alerts.region': '提醒目前覆盖北纬 {lat0}–{lat1}°，{lon0} – {lon1}。',   // TARKISTAMATON
    'alerts.locLast': '位置未知 · 提醒发送到上次已知的区域',   // TARKISTAMATON
    'alerts.openSettings': '打开设置',   // TARKISTAMATON
    'alerts.openSettingsAndroid': '请打开手机的“设置 > 应用 > Aurora”。',   // TARKISTAMATON
    'alerts.addPlace': '点击星标添加地点',   // TARKISTAMATON
    'alerts.sens.title': '灵敏度',   // TARKISTAMATON
    'alerts.sens.now': '当前机会',   // TARKISTAMATON
    'alerts.sens.bz': '太阳风（Bz）',   // TARKISTAMATON
    'alerts.sens.h': '灵敏',   // TARKISTAMATON
    'alerts.sens.n': '普通',   // TARKISTAMATON
    'alerts.sens.v': '确定',   // TARKISTAMATON
    'alerts.sens.more': '更多提醒',   // TARKISTAMATON
    'alerts.sens.less': '仅明显情况',   // TARKISTAMATON
    'alerts.sens.reset': '恢复默认',   // TARKISTAMATON
    'alerts.sens.note': '始终考虑云量。',   // TARKISTAMATON
    'alerts.sens.aria': '{name}：{level}，{value}',   // TARKISTAMATON
    'alert.report.tab': '{i} / {n}',
    'alert.report.overSens': ' （超过你的灵敏度阈值）',   // TARKISTAMATON
    'alert.report.prev': '上一条提醒',   // TARKISTAMATON
    'alert.report.next': '下一条提醒',   // TARKISTAMATON
    'pro.f.alerts.name': '极光提醒',   // TARKISTAMATON
    'pro.f.alerts.desc': '当你的位置或你的地点可能看到极光时发送通知。',   // TARKISTAMATON
    'pro.restore': '恢复购买',   // TARKISTAMATON (käännetty 26.11.)
    'pro.noPurchases': '暂不支持购买',   // TARKISTAMATON (käännetty 26.11.)
    'pro.back': '返回',   // TARKISTAMATON
    'pro.seePlans': '查看 Pro 方案',   // TARKISTAMATON
    'pro.buy.title': 'Aurora Atlas Pro',   // TARKISTAMATON
    'pro.buy.fine': '所有方案均解锁相同的 Pro 功能。可随时在应用商店设置中取消订阅。',   // TARKISTAMATON
    'pro.terms': '使用条款',   // TARKISTAMATON
    'pro.privacy': '隐私政策',   // TARKISTAMATON
    'pro.testPurchase': '测试购买，不收费',   // TARKISTAMATON
    'pro.pricesLoading': '正在获取价格…',   // TARKISTAMATON
    'pro.pricesFailed': '无法从应用商店获取价格。请检查网络连接后重试。',   // TARKISTAMATON
    'pro.retry': '重试',   // TARKISTAMATON
    'pro.buy.renew.ios': '6 个月和 1 年订阅将以相同价格自动续订，除非在当期结束前至少 24 小时取消。确认购买时将从你的 Apple 账户扣款。可在 App Store 账户设置中管理或取消订阅。Pro 7 天不会续订。',   // TARKISTAMATON
    'pro.buy.renew.android': '6 个月和 1 年订阅将以相同价格自动续订，直到你取消为止。费用从你的 Google Play 账户扣除。可随时在 Google Play 的“付款和订阅”中取消；取消将在当期结束时生效。Pro 7 天不会续订。',   // TARKISTAMATON
    'pro.buying': '正在等待应用商店…',   // TARKISTAMATON
    'pro.bought': '谢谢！Pro 已启用。',   // TARKISTAMATON
    'pro.restoring': '正在恢复购买…',   // TARKISTAMATON
    'pro.restored': '已恢复购买，Pro 已启用。',   // TARKISTAMATON
    'pro.restoreNone': '未找到有效的购买。',   // TARKISTAMATON
    'pro.err.notActive': '购买已记录，但 Pro 尚未启用。请稍后点击“恢复购买”。',   // TARKISTAMATON
    'pro.err.pending': '购买正在等待批准。应用商店确认后 Pro 将启用。',   // TARKISTAMATON
    'pro.err.network': '无法连接应用商店。请检查网络连接后重试。',   // TARKISTAMATON
    'pro.err.store': '应用商店无法处理此次购买。请稍后重试。',   // TARKISTAMATON
    'pro.err.other': '购买失败。请重试。',   // TARKISTAMATON
    'pro.err.restore': '恢复购买失败。请重试。',   // TARKISTAMATON
    'pro.prod.pass7d.name': 'Pro 7 天',   // TARKISTAMATON (päätös 98)
    'pro.prod.pass7d.sub': '不会自动续订',   // TARKISTAMATON (päätös 98)
    'pro.prod.pass7d.per': '一次性',   // TARKISTAMATON
    'pro.prod.m6.name': 'Pro 6 个月',   // TARKISTAMATON (päätös 98)
    'pro.prod.m6.sub': '每 6 个月自动续订，可随时取消',   // TARKISTAMATON
    'pro.prod.m6.per': '/ 6 个月',   // TARKISTAMATON
    'pro.prod.y1.name': 'Pro 1 年',   // TARKISTAMATON (päätös 98)
    'pro.prod.y1.sub': '每年自动续订，可随时取消',   // TARKISTAMATON
    'pro.prod.y1.per': '/ 年',   // TARKISTAMATON
    'pro.status.off': '未启用',   // TARKISTAMATON
    'pro.status.on': '已启用',   // TARKISTAMATON
    'pro.status.until': '有效期至 {date}',   // TARKISTAMATON
    'pro.status.renews': '{date} 续订',   // TARKISTAMATON
    'pro.status.untilToday': '今天 {time} 前有效',   // TARKISTAMATON
    'pro.status.renewsToday': '今天 {time} 续订',   // TARKISTAMATON
    'pro.todayAt': '今天 {time}',   // TARKISTAMATON
    'pro.view.status': '状态',   // TARKISTAMATON
    'pro.view.product': '产品',   // TARKISTAMATON
    'pro.view.purchased': '购买日期',   // TARKISTAMATON
    'pro.view.expires': '到期',   // TARKISTAMATON
    'pro.view.renews': '续订日期',   // TARKISTAMATON
    'pro.view.renewal': '自动续订',   // TARKISTAMATON
    'pro.view.autoRenew': '自动续订',   // TARKISTAMATON
    'pro.view.cancelled': '已取消，不会续订',   // TARKISTAMATON
    'pro.view.manage': '管理订阅',   // TARKISTAMATON
    'pro.view.manageNote.ios': '可在 Apple 的订阅管理中取消或更改订阅。',   // TARKISTAMATON
    'pro.view.manageNote.android': '可在 Google Play 的订阅设置中取消或更改订阅。',   // TARKISTAMATON
    'pro.view.morePass': '购买更多天数',   // TARKISTAMATON
    'pro.view.morePassNote': '新的 Pro 7 天从当前到期后开始。',   // TARKISTAMATON (päätös 98)
    'pro.view.subscribe': '或订阅',   // TARKISTAMATON
    'pro.view.overlap': 'Pro 6 个月和 Pro 1 年购买后立即开始。Pro 7 天的剩余天数会重叠，不予退款。',   // TARKISTAMATON (päätös 98)
    'pro.b.alerts': '极光提醒',   // TARKISTAMATON
    'pro.b.cloudLayers': '低云、中云和高云',   // TARKISTAMATON
    'pro.b.fog': '地图上的雾',   // TARKISTAMATON
    'pro.b.cloudsFog': '低云、中云、高云和雾',   // TARKISTAMATON
    'pro.b.windLevels': '不同高度的风',   // TARKISTAMATON
    'pro.b.satelliteClouds': '云的卫星图像',   // TARKISTAMATON
    'pro.b.modelsAll': '地图上的所有天气模型：HARMONIE、ICON-EU 和气象员预报',   // TARKISTAMATON
    'pro.b.places': '{n} 个收藏地点',   // TARKISTAMATON
    'pro.f.satelliteClouds.name': '卫星云图',   // TARKISTAMATON
    'pro.f.satelliteClouds.desc': '最新卫星图像显示此刻云的位置。',   // TARKISTAMATON
    'places.save': '保存',   // TARKISTAMATON (käännetty 26.11.)
    'places.cancel': '取消',   // TARKISTAMATON (käännetty 26.11.)
    'places.delete': '删除',   // TARKISTAMATON (käännetty 26.11.)
    'places.rename': '重命名',   // TARKISTAMATON (käännetty 26.11.)
    'places.saveTitle': '保存地点',   // TARKISTAMATON (käännetty 26.11.)
    'places.renameTitle': '重命名地点',   // TARKISTAMATON (käännetty 26.11.)
    'places.deleteTitle': '删除地点',   // TARKISTAMATON (käännetty 26.11.)
    'places.deleteConfirm': '要从我的地点中删除“{name}”吗？',   // TARKISTAMATON (käännetty 26.11.)
    'places.searching': '正在查找地名…',   // TARKISTAMATON (käännetty 26.11.)
    'places.noName': '未找到地名，建议使用坐标。',   // TARKISTAMATON (käännetty 26.11.)
    'places.saved': '已保存：{name}',   // TARKISTAMATON (käännetty 26.11.)
    'places.deleted': '已删除：{name}',   // TARKISTAMATON (käännetty 26.11.)
    'places.full': '最多 {n} 个地点。保存新地点前请先删除一个。',   // TARKISTAMATON (käännetty 26.11.)
    'places.flagSave': '保存到我的地点',   // TARKISTAMATON (käännetty 26.11.)
    'places.flagSaved': '已保存的地点 {name}，删除',   // TARKISTAMATON (käännetty 26.11.)
    'places.storeErr': '无法保存该地点。',   // TARKISTAMATON (käännetty 26.11.)
    'places.readOnly': '我的地点由较新版本保存，无法在此版本中编辑。',   // TARKISTAMATON (käännetty 26.11.)
    'settings.clock': '时间格式',   // TARKISTAMATON
    'settings.distance': '距离单位',   // TARKISTAMATON

    'cam.all': '所有摄像头',   // TARKISTAMATON
    'cam.dialog': '极光摄像头',   // TARKISTAMATON
    'cam.gridDialog': '所有极光摄像头',   // TARKISTAMATON
    'cam.youtube': '在 YouTube 上观看',   // TARKISTAMATON
    'cam.noPreview': '暂时无法预览 — 请使用上方的 YouTube 链接。',   // TARKISTAMATON
    'cam.photoBy': '图片：{author} · YouTube',   // TARKISTAMATON
    'cam.view.N': '朝北',   // TARKISTAMATON
    'cam.view.NE': '朝东北',   // TARKISTAMATON
    'cam.view.E': '朝东',   // TARKISTAMATON
    'cam.view.SE': '朝东南',   // TARKISTAMATON
    'cam.view.S': '朝南',   // TARKISTAMATON
    'cam.view.SW': '朝西南',   // TARKISTAMATON
    'cam.view.W': '朝西',   // TARKISTAMATON
    'cam.view.NW': '朝西北',   // TARKISTAMATON
    'cam.view.allsky': '全天空相机',   // TARKISTAMATON
    'cam.view.rotating': '360° 旋转相机',   // TARKISTAMATON
    'cam.othersHeading': '无法预览：',   // TARKISTAMATON
    'cam.thumbAlt': '{name} — 缩略图',   // TARKISTAMATON
    'cam.notLive': '直播未进行',   // TARKISTAMATON
    'cam.noBroadcast': '暂无直播',   // TARKISTAMATON
    'cam.playVideo': '播放直播视频',   // TARKISTAMATON
    'cam.static': '画面不变（静态图片？）',   // TARKISTAMATON
    'cam.stale': '未更新（{age}）',   // TARKISTAMATON
    'cam.type.still': '静态图像',   // TARKISTAMATON
    'cam.type.image': 'YouTube 图像',   // TARKISTAMATON
    'cam.type.video': '视频',   // TARKISTAMATON
    'cam.source': '来源：{owner}',   // TARKISTAMATON
    'cam.fetchedAt': '图像获取于 {time}',   // TARKISTAMATON
    'cam.lastImage': '最新图像 {time}',   // TARKISTAMATON
    'cam.imageFailed': '图像无法加载',   // TARKISTAMATON
    'cam.offlineBroadcast': '直播未进行',   // TARKISTAMATON
    'cam.stillOff': '摄像头当前未拍摄',   // TARKISTAMATON
    'cam.imageBy': '图片：{owner}',   // TARKISTAMATON
    'cam.loadHeavy': '显示图像（{size}）',   // TARKISTAMATON
    'cam.mb': '{n} MB',   // TARKISTAMATON
    'cam.kb': '{n} kB',   // TARKISTAMATON
    'about.stillCam': '极光摄像头（图像）',   // TARKISTAMATON
    'time.lt1min': '不到 1 分钟',   // TARKISTAMATON
    'time.min': '{n} 分钟',   // TARKISTAMATON
    'time.h': '{n} 小时',   // TARKISTAMATON

    'slider.aria': '预报时间（距现在的小时数）',   // TARKISTAMATON
    'time.now': '现在',   // TARKISTAMATON
    'time.nowAt': '现在 · {time}',   // TARKISTAMATON
    'offset.h': '{sign}{h} 小时', 'offset.m': '{sign}{m} 分钟', 'offset.hm': '{sign}{h} 小时 {m} 分钟',   // TARKISTAMATON
    'chip.aurora': '极光',   // TARKISTAMATON
    'chip.clouds': '云量',   // TARKISTAMATON

    'place.own': '我的位置',   // TARKISTAMATON

    'locate.insecure': '定位需要安全（https）连接。',   // TARKISTAMATON
    'locate.unsupported': '此浏览器不支持定位。',   // TARKISTAMATON
    'locate.working': '正在定位…',   // TARKISTAMATON
    'locate.err1': '定位权限已被阻止。iPhone：设置 → 隐私与安全性 → 定位服务 → Safari 网站（或 Brave）→“使用 App 期间”，然后在浏览器地址栏菜单中允许此网站使用位置。Android：地址栏中的锁形图标 → 权限 → 位置。',   // TARKISTAMATON
    'locate.err2': '暂时无法获取您的位置。请确认已开启定位服务后重试。',   // TARKISTAMATON
    'locate.err3': '定位时间过长。请重试（在室外 GPS 更快）或检查定位服务。',   // TARKISTAMATON

    'aurora.class.low': '低',   // TARKISTAMATON
    'aurora.class.mid': '中等',   // TARKISTAMATON
    'aurora.class.high': '良好',   // TARKISTAMATON
    'aurora.info.title': '地图上的极光',   // TARKISTAMATON
    'aurora.info.p1': '颜色表示 NOAA OVATION 模型给出的该网格上空可见极光的概率。低于 {min}% 不着色；以上分为 {n} 个等间距色阶。',   // TARKISTAMATON
    'aurora.info.p2': 'OVATION 是约 30–90 分钟的短期预报（NOAA SWPC，约每 5 分钟更新一次）。{updated}本应用不会进一步外推：移动时间轴时，极光仍显示此预报，云层则显示所选时间。',   // TARKISTAMATON
    'wind.info.btn': '关于风',   // TARKISTAMATON
    'wind.info.title': '地图上的风',   // TARKISTAMATON
    'wind.info.p1': '移动的线条显示风的方向：移动越快、越长，风越大。风与云来自同一个天气模型（{model}），因此云的移动与风一致。拖动时间轴可查看未来几小时的风。在风按钮下方选择高度。',   // TARKISTAMATON
    'wind.info.surface': '地面风。反映拍摄地点的体感：寒风刺骨程度、三脚架上相机的抖动，以及雾或低云的移动。',   // TARKISTAMATON
    'wind.info.850': '低云高度。显示未来几小时云和阵雪从哪个方向来，有助于判断天空会放晴还是转阴。',   // TARKISTAMATON
    'wind.info.500': '中云和天气的总体气流。低压系统及其大片云区大致随此风移动。',   // TARKISTAMATON
    'wind.info.300': '急流高度。携带薄薄的高云（卷云），即使从地面看天空几乎晴朗，它们也会使极光变暗。',   // TARKISTAMATON
    'wind.info.tip': '提示：将云图与 {h} 高度的风一起查看。如果风从云区吹向你，晴朗的时段可能很快结束；如果吹离你，天空可能放晴。',   // TARKISTAMATON
    'aurora.times': '预报至 {until}，更新于 {time}。',   // TARKISTAMATON

    'flag.clouds': '云量',   // TARKISTAMATON
    'flag.aurora': '极光',   // TARKISTAMATON
    'flag.auroraNow': '极光（当前）',   // TARKISTAMATON
    'flag.wind': '风',   // TARKISTAMATON
    'flag.windAt': '风 {h}',   // TARKISTAMATON


    'chip.outsideArea': '超出范围',   // TARKISTAMATON
    'note.outsideArea': '所选天气模型不覆盖此地点。请尝试其他模型。',   // TARKISTAMATON
    'noData': '无数据',   // TARKISTAMATON
    'nav.directions': '路线',   // TARKISTAMATON
    'nav.choose': '打开路线',   // TARKISTAMATON
    'nav.chooseHint': '将记住您的选择，可在设置中更改。',   // TARKISTAMATON
    'nav.apple': 'Apple 地图',   // TARKISTAMATON
    'nav.ask': '询问',   // TARKISTAMATON
    'nav.finding': '正在查找最近的道路…',   // TARKISTAMATON
    'nav.snapped': '路线至最近的道路，距目标 {d}',   // TARKISTAMATON
    'settings.navApp': '路线',   // TARKISTAMATON
    'note.kpEstimate': '极光概率为基于 Kp 预报的估算（OVATION 数据不可用）。',   // TARKISTAMATON

    'clouds.loading': '正在加载云数据：{model}…',   // TARKISTAMATON
    'clouds.failed': '天气模型“{model}”加载失败。',   // TARKISTAMATON
    'err.maplib': '无法加载地图库（CDN 无法访问）。机会仍可使用：请按右侧的定位按钮。',   // TARKISTAMATON
    'err.ovation': '无法获取极光数据（NOAA 无法访问）。请稍后再试。',   // TARKISTAMATON
    'net.partial': '{src}：无法连接，显示 {when} 的数据',   // TARKISTAMATON
    'net.bar.off': '无互联网连接',   // TARKISTAMATON
    'net.bar.offStale': '无互联网连接 – 显示 {when} 的数据',   // TARKISTAMATON
    'net.bar.back': '已恢复连接 – 正在更新数据',   // TARKISTAMATON
    'net.bar.close': '关闭',
    'net.at': '{time}',
    'net.atDay': '{day} {time}',
    'net.src.clouds': '云量',   // TARKISTAMATON
    'net.src.wind': '风',   // TARKISTAMATON
    'net.src.sat': '卫星图像',   // TARKISTAMATON
    'net.src.ovation': '极光',   // TARKISTAMATON
    'net.src.kp': 'Kp',
    'net.src.spacewx': '空间天气',   // TARKISTAMATON
    'err.cloudsFailed': '云层加载失败（{status}）— 单点天气仍可使用。正在后台重试。',   // TARKISTAMATON

    // Infoikkuna, säävalikko, aikajana, avaruussää (2026-10)
    'btn.weather': '天气：云层和风',   // TARKISTAMATON
    'btn.windToggle': '开启或关闭风',   // TARKISTAMATON
    'btn.info': '极光状况：详情',   // TARKISTAMATON
    'menu.weather': '天气',   // TARKISTAMATON
    'btnName.weather': '天气',   // TARKISTAMATON
    'btnName.info': '信息',   // TARKISTAMATON
    'settings.model': '天气模型',   // TARKISTAMATON
    'model.quick': '切换天气模型',   // TARKISTAMATON
    'model.noCover': '该模型不覆盖此位置',   // TARKISTAMATON
    'settings.updatedAt': '更新于 {time}',   // TARKISTAMATON
    'settings.about': '关于与数据来源',   // TARKISTAMATON
    'settings.weatherSources': '天气数据：ECMWF、DWD、芬兰气象研究所 · 极光：NOAA SWPC',   // TARKISTAMATON
    'about.map': '地图数据',   // TARKISTAMATON
    'about.tiles': '地图瓦片',   // TARKISTAMATON
    'about.schema': '地图瓦片架构',   // TARKISTAMATON
    'about.coast': '远距离缩放时的海岸线',   // TARKISTAMATON
    'about.terrain': '地形晕渲',   // TARKISTAMATON
    'about.ecmwf': '云和风（IFS）',   // TARKISTAMATON
    'about.dwd': '云和风（ICON-EU）',   // TARKISTAMATON
    'about.ecmwfNote': '已修改：裁剪区域、稀疏网格并压缩为图像。ECMWF 对数据的任何错误或遗漏、数据的可用性或因使用数据而造成的任何损失或损害概不负责。',   // TARKISTAMATON
    'about.dwdNote': '已修改：网格经裁剪和稀疏处理，在地图上显示。',   // TARKISTAMATON
    'about.oss': '开源许可证',   // TARKISTAMATON
    'about.fmi': '云量和风（HARMONIE），今夜云量（人工订正预报）',   // TARKISTAMATON
    'about.kunnatFi': '芬兰市镇边界（收藏地点的建议名称）',   // TARKISTAMATON
    'about.kunnatSe': '瑞典市镇边界（收藏地点的建议名称）',   // TARKISTAMATON
    'about.kunnatNo': '挪威市镇边界（收藏地点的建议名称）',   // TARKISTAMATON
    'about.noaa': '极光预报和空间天气',   // TARKISTAMATON
    'about.youtube': '极光摄像头（图像和名称）',   // TARKISTAMATON
    'about.maplibre': '地图库',   // TARKISTAMATON
    'about.icons': '图标',   // TARKISTAMATON
    'about.fonts': '字体',   // TARKISTAMATON
    'time.backNow': '返回现在',   // TARKISTAMATON
    'info.ownBtn': '我的位置',   // TARKISTAMATON
    'info.pointBtn': '所选地点',   // TARKISTAMATON
    'info.locSeg': '位置',   // TARKISTAMATON
    'info.locOff': '无法定位',   // TARKISTAMATON
    'info.pickHint': '点击地图选择地点。',   // TARKISTAMATON
    'night.cls.great': '极佳',   // TARKISTAMATON
    'night.tip.chance': '机会 {p}',   // TARKISTAMATON
    'night.tip.clouds': '云量 {c}',   // TARKISTAMATON
    'night.src': '云量按小时，极光来自 NOAA Kp（每 3 小时；当前时段为实时估计，之后为预报）。仅供参考。',   // TARKISTAMATON
    'night.best': '最佳时间 {times}',   // TARKISTAMATON
    'night.bestTitle': '最佳时间',   // TARKISTAMATON
    'night.none': '今晚机会不大',   // TARKISTAMATON
    'night.loading': '正在加载云量预报…',   // TARKISTAMATON
    'night.noDark': '今晚天不够黑——太阳下沉不够低。',   // TARKISTAMATON
    'night.cls.weak': '较低',   // TARKISTAMATON
    'night.cls.good': '良好',   // TARKISTAMATON
    'night.now': '现在',   // TARKISTAMATON
    'night.chartAria': '夜间图表：按小时显示机会、极光、云和月亮',   // TARKISTAMATON
    'night.chart.chance': '机会',   // TARKISTAMATON
    'night.chart.aurora': '极光',   // TARKISTAMATON
    'night.chart.clouds': '云量',   // TARKISTAMATON
    'night.chart.moon': '月亮',   // TARKISTAMATON
    'night.tap': '在图表上滑动手指，查看每小时的数值。',   // TARKISTAMATON
    'night.fact.dark': '黑夜',   // TARKISTAMATON
    'night.fact.moon': '月亮',   // TARKISTAMATON
    'night.moonRise': '{t} 升起',   // TARKISTAMATON
    'night.moonSet': '{t} 落下',   // TARKISTAMATON
    'night.moonUp': '整夜可见',   // TARKISTAMATON
    'night.moonDown': '不在天空',   // TARKISTAMATON
    'night.moon.new': '新月',   // TARKISTAMATON
    'night.moon.waxCres': '蛾眉月',   // TARKISTAMATON
    'night.moon.firstQ': '上弦月',   // TARKISTAMATON
    'night.moon.waxGib': '盈凸月',   // TARKISTAMATON
    'night.moon.full': '满月',   // TARKISTAMATON
    'night.moon.waneGib': '亏凸月',   // TARKISTAMATON
    'night.moon.lastQ': '下弦月',   // TARKISTAMATON
    'night.moon.waneCres': '残月',   // TARKISTAMATON
    'info.tabs': '视图',   // TARKISTAMATON
    'info.tab.now': '现在',   // TARKISTAMATON
    'info.tab.night': '今晚',   // TARKISTAMATON
    'info.tab.week': '7 天',   // TARKISTAMATON
    'week.best': '最佳夜晚：{date}',   // TARKISTAMATON
    'week.bestSub': '机会 {p}，{times}',   // TARKISTAMATON
    'week.none': '未来几天机会不大',   // TARKISTAMATON
    'week.col.night': '夜晚',   // TARKISTAMATON
    'week.col.vis': '机会',   // TARKISTAMATON
    'week.col.clouds': '云量',   // TARKISTAMATON
    'week.col.kp': 'Kp',   // TARKISTAMATON
    'week.col.moon': '月亮',   // TARKISTAMATON
    'week.approxSep': '仅供参考 · Kp 来自 27 天展望',   // TARKISTAMATON
    'wind.levelsNa': '高空风：此模型不提供',   // TARKISTAMATON (käännetty 26.11.)
    'night.cloudSrc': '云量：{src}',   // TARKISTAMATON
    'model.change': '更换天气模型',   // TARKISTAMATON (käännetty 26.11.)
    'model.edited': 'FMI（订正）',   // TARKISTAMATON
    'model.edited.src': 'FMI · 订正',   // TARKISTAMATON
    'model.name.edited': 'FMI 订正预报',   // TARKISTAMATON
    'model.name.harmonie': 'HARMONIE 模型',   // TARKISTAMATON (käännetty 26.11.)
    'model.name.icon_eu': 'ICON-EU 模型',   // TARKISTAMATON (käännetty 26.11.)
    'model.name.ecmwf': 'ECMWF 模型',   // TARKISTAMATON (käännetty 26.11.)
    'model.legend.edited': '芬兰气象局订正预报（预报员）',   // TARKISTAMATON
    'model.legend.harmonie': 'HARMONIE 模型',   // TARKISTAMATON (käännetty 26.11.)
    'model.legend.icon_eu': 'ICON-EU 模型',   // TARKISTAMATON (käännetty 26.11.)
    'model.legend.ecmwf': 'ECMWF 模型',   // TARKISTAMATON (käännetty 26.11.)
    'week.srcLegend': '云量：{list}',   // TARKISTAMATON
    'week.tap': '点按夜晚查看逐小时图表。',   // TARKISTAMATON
    'week.src': '机会取当晚最佳小时。云量为最佳时段（最佳小时 ±1 小时）平均值，Kp 为当晚最高预报值。极光依据 NOAA Kp 预报：前三晚为 3 小时时段，之后来自 27 天展望。仅供参考。',   // TARKISTAMATON
    'week.approx': '仅供参考',   // TARKISTAMATON
    'week.approxMax': '机会最高 {p}（仅供参考）',   // TARKISTAMATON
    'week.noDark': '无黑夜',   // TARKISTAMATON
    'week.src27': 'Kp 来自 27 天展望。',   // TARKISTAMATON
    'week.kp27Err': '无法获取 27 天 Kp 展望——第 4–7 晚缺少极光估计。',   // TARKISTAMATON
    'gl.title': '说明',   // TARKISTAMATON
    'gl.idxScale': '“现在”页与“今晚”/“7 天”页的数值不能直接比较。“现在”基于 NOAA 实时 OVATION 模型，其百分比较低：约 20 % 时就可能看到极光。“今晚”和“7 天”基于 Kp 预报，在相同情况下通常数值更高。',   // TARKISTAMATON
    'chip.auroraSrc': 'NOAA 实时模型',   // TARKISTAMATON
    'gl.idx': '机会 % 表示在此地点看到极光的可能性。它综合了极光估计、云量和黑暗程度：其中任何一项为零，机会也为零。“现在”页的极光估计来自 NOAA OVATION 预报（约一小时内），“今晚”和“7 天”页来自 Kp 预报。超过 40 % 表示机会良好。最佳时间为当晚机会最高的时刻及其前后各一小时。',   // TARKISTAMATON
    'gl.aurora': '极光 % —— NOAA OVATION 模型给出的未来约一小时内此地上空出现极光的概率。之后的小时和夜晚根据 Kp 预报和此地的地磁纬度估算。',   // TARKISTAMATON
    'gl.clouds': '云量 —— 天空被云覆盖的比例。预报来自设置中选择的天气模型（ECMWF、ICON-EU 或 HARMONIE）。所选模型的预报结束后使用 ECMWF。',   // TARKISTAMATON
    'gl.cloudsMedian': '极光报告中的云量是各天气模型的中位数。Bz 警报要求中位数不超过 61.25%。',   // TARKISTAMATON
    'alert.report.bz10': 'Bz（10 分钟）',   // TARKISTAMATON
    'gl.bz10.t': 'Bz（10 分钟）',   // TARKISTAMATON
    'gl.bz10': '极光报告中的 Bz 是 10 分钟滑动平均值，而非瞬时读数。Bz 提醒基于该平均值。负值（向南）表示极光可能增强。Bz 图表显示较长时间内的每分钟数值，因此其读数可能与报告中的平均值不同。',   // TARKISTAMATON
    'gl.reportHl': '报告中突出显示的行超过了你选择的灵敏度阈值。',   // TARKISTAMATON
    'gl.dark.t': '黑暗',   // TARKISTAMATON
    'gl.dark': '黑暗 —— 太阳位于地平线以下超过 6° 的时段。太阳低于地平线 12° 以上时，极光最清晰。',   // TARKISTAMATON
    'gl.moon': '月亮 —— 明亮的月光会使天空变亮，较弱的极光更难看到。月相和照亮比例表示月亮的亮度，升起和落下时间表示月亮何时在天空中。',   // TARKISTAMATON
    'info.index': '机会',   // TARKISTAMATON
    'info.dark.range': '天黑时段 {from}–{to}',   // TARKISTAMATON
    'info.dark.light': '天色尚亮',   // TARKISTAMATON
    'info.dark.none': '未来 24 小时内无黑夜',   // TARKISTAMATON
    'info.dark.all': '全天黑暗',   // TARKISTAMATON
    'info.dark.allShort': '全天',   // TARKISTAMATON
    'info.dark.noneShort': '无',   // TARKISTAMATON
    'info.verdict.noloc': '在地图上选择地点或允许定位，即可查看该处的情况。',   // TARKISTAMATON
    'info.verdict.bright': '天太亮：现在无法看到极光。',   // TARKISTAMATON
    'info.verdict.good': '机会很好：有极光活动，天空也足够晴朗。',   // TARKISTAMATON
    'info.verdict.mid': '机会一般：可能看到极光，但活动较弱或云层限制了视野。',   // TARKISTAMATON
    'info.verdict.cloudy': '云层遮挡：有极光活动，但云层挡住了视线。',   // TARKISTAMATON
    'info.verdict.weak': '机会较低：此处目前极光活动较弱。',   // TARKISTAMATON
    'info.src.ovation': '极光（NOAA OVATION）：{times}',   // TARKISTAMATON
    'info.src.clouds': '云层：{model}，当前时刻。',   // TARKISTAMATON
    'sw.title': '空间天气',   // TARKISTAMATON
    'sw.source': '来源：NOAA SWPC（DSCOVR/ACE、OVATION）',   // TARKISTAMATON
    'sw.kp': '当前 Kp',   // TARKISTAMATON
    'sw.speed': '速度',   // TARKISTAMATON
    'sw.density': '密度',   // TARKISTAMATON
    'sw.power': '功率',   // TARKISTAMATON
    'sw.north': '北半球',   // TARKISTAMATON
    'sw.bzSouth': '向南',   // TARKISTAMATON
    'sw.bzNorth': '向北',   // TARKISTAMATON
    'sw.bzSouthFor': '向南 {min} 分钟',   // TARKISTAMATON
    'sw.stale': '无最新数据（最近测量 {time}）。',   // TARKISTAMATON
    'swc.name.kp': 'Kp 指数',   // TARKISTAMATON
    'swc.name.bz': 'Bz',
    'swc.name.bt': 'Bt',
    'swc.name.speed': '太阳风速度',   // TARKISTAMATON
    'swc.name.density': '太阳风密度',   // TARKISTAMATON
    'swc.name.power': '半球功率',   // TARKISTAMATON
    'swc.desc.kp': 'Kp——地球磁场的扰动程度，0–9 级，每 3 小时一个值。数值越大，极光可见的位置越靠南。',   // TARKISTAMATON
    'swc.desc.bz': 'Bz——磁场的南北方向分量。负值有利于极光。',   // TARKISTAMATON
    'swc.desc.bt': 'Bt——太阳风磁场的总强度。当 Bz 为负时，较大的 Bt 会增强极光。',   // TARKISTAMATON
    'swc.desc.speed': '太阳风速度。高速太阳风（超过 500 km/s）会增强极光。',   // TARKISTAMATON
    'swc.desc.density': '太阳风粒子密度。突然升高通常预示着扰动即将到来。',   // TARKISTAMATON
    'swc.desc.power': '北半球极光总功率（NOAA OVATION）。超过 50 GW 表示活动强烈。',   // TARKISTAMATON
    'swc.open': '打开图表',   // TARKISTAMATON
    'swc.range': '时间范围',   // TARKISTAMATON
    'swc.hours': '{n} 小时',   // TARKISTAMATON
    'swc.days': '{n} 天',   // TARKISTAMATON
    'swc.hint': '在图表上滑动手指查看数值。',   // TARKISTAMATON
    'swc.arrived': '已到达地球',   // TARKISTAMATON
    'swc.kpPeriod': '时段 {range}',   // TARKISTAMATON
    'swc.name.clouds': '云量',   // TARKISTAMATON
    'swc.desc.clouds': '云量——天空被云覆盖的比例。',   // TARKISTAMATON
    'swc.transitState': '正在前往地球',   // TARKISTAMATON
    'swc.dataStart': '数据始于 {time}',   // TARKISTAMATON
    'swc.note.dim': '阴影部分已在太空中测得，将在接下来的几分钟内到达地球。',   // TARKISTAMATON
    'swc.note.bt': '±Bt：磁场总强度。Bz 始终在此范围内变化。',   // TARKISTAMATON
    'swc.now': '现在',   // TARKISTAMATON
    'swc.stale': '无最新数据 · 最近测量 {time}',   // TARKISTAMATON
    'swc.kp.observed': '实测',   // TARKISTAMATON
    'swc.kp.estimated': '估计',   // TARKISTAMATON
    'swc.kp.predicted': '预报',   // TARKISTAMATON
    'swc.kp.estFc': '估计（预报 {v}）',   // TARKISTAMATON
    'swc.kpUpdated': '估计 · 更新于 {time}',   // TARKISTAMATON
    'swc.kpPrevBlock': '估计 · 上一时段 {range}',   // TARKISTAMATON
    'gl.kpSrc': '已测时段为 NOAA 的初步 3 小时值，当前时段为 NOAA 实时估计（每分钟更新），之后的时段为预报。',   // TARKISTAMATON
    'swc.src.l1': '来源：NOAA SWPC，L1 点实时太阳风（1 分钟）。',   // TARKISTAMATON
    'swc.arr.noaa': '{label}：NOAA 计算的到达地球时间。',   // TARKISTAMATON
    'swc.arr.calc': '{label}：根据 L1 点距离（150 万公里）和当前速度估算。',   // TARKISTAMATON
    'swc.src.kp': '来源：NOAA SWPC，行星 Kp（实测与预报）。',   // TARKISTAMATON
    'swc.src.power': '来源：NOAA SWPC OVATION，每 5 分钟。NOAA 文件仅包含当前 UTC 日。',   // TARKISTAMATON
    'swc.chartAria': '{name}图表',   // TARKISTAMATON

    // Maanosat ja valtameret kartalla (2026-10, oma aineisto, ks. WORLD_LABEL_POINTS)
    'geo.europe': '欧洲',   // TARKISTAMATON
    'geo.asia': '亚洲',   // TARKISTAMATON
    'geo.africa': '非洲',   // TARKISTAMATON
    'geo.northAmerica': '北美洲',   // TARKISTAMATON
    'geo.southAmerica': '南美洲',   // TARKISTAMATON
    'geo.oceania': '大洋洲',   // TARKISTAMATON
    'geo.antarctica': '南极洲',   // TARKISTAMATON
    'geo.atlantic': '大西洋',   // TARKISTAMATON
    'geo.pacific': '太平洋',   // TARKISTAMATON
    'geo.indian': '印度洋',   // TARKISTAMATON
    'geo.arctic': '北冰洋',   // TARKISTAMATON
    'geo.southern': '南大洋',   // TARKISTAMATON
  },

  // Espanja (2026-10). Epävarmat sävyt/termit merkitty "// TARKISTA",
  // lista MUISTIO-kielet.md:ssä.
  es: {
    'meta.desc': '¿Puedo ver la aurora boreal desde aquí esta noche? Previsión de auroras, nubosidad y oscuridad en un solo mapa.',
    'app.name': 'Aurora Weather',
    'app.loading': 'Cargando datos de auroras y del tiempo…',
    'app.update': 'Nueva versión disponible — actualizar',
    'map.aria': 'Mapa de auroras',
    'common.close': 'Cerrar',
    'sheet.resize': 'Pantalla completa o mitad',   // TARKISTA

    'btn.locate': 'Mostrar mi ubicación',
    'btn.menu': 'Capas y ajustes',   // TARKISTA
    'btn.cloudsCur': 'Nubes sí o no ({name})',   // TARKISTA
    'btnName.clouds': 'Nubes',   // TARKISTA
    'lm.title': 'Capas',   // TARKISTA
    'lm.clouds': 'Nubes y niebla',   // TARKISTA
    'lm.wind': 'Viento',   // TARKISTA
    'lm.off': 'Desactivado',   // TARKISTA
    'lm.other': 'Otros',   // TARKISTA
    'lm.layersNone': 'Capas: no disponibles',   // TARKISTA
    'lm.infoAria': 'Información: {name}',   // TARKISTA
    'btn.wind': 'Activar o desactivar el viento',   // TARKISTA
    'settings.view': 'Vista',   // TARKISTA
    'settings.quickbar': 'Mostrar barra rápida',   // TARKISTA
    'settings.intro': 'Ver recorrido',   // TARKISTA
    'intro.aria': 'Recorrido',   // TARKISTA
    'intro.welcome.title': 'Te damos la bienvenida',   // TARKISTA
    'intro.welcome.text': '{app} muestra dónde y cuándo se pueden ver auroras. ¿Vemos rápido dónde está cada cosa?',   // TARKISTA
    'intro.show': 'Muéstrame',   // TARKISTA
    'intro.skip': 'Omitir',   // TARKISTA
    'intro.next': 'Siguiente',   // TARKISTA
    'intro.done': 'Listo',   // TARKISTA
    'intro.notNow': 'Ahora no',   // TARKISTA
    'intro.allowLoc': 'Permitir ubicación',   // TARKISTA
    'intro.count': '{n}/{total}',   // TARKISTA
    'intro.s.map': 'Toca el mapa para ver la nubosidad y la posibilidad de auroras en ese lugar.',   // TARKISTA
    'intro.s.pill': 'La barra inferior muestra la situación en tiempo real. Tócala para abrir el panel.',   // TARKISTA
    'intro.s.info': 'El panel muestra la posibilidad de auroras ahora, la próxima noche y la próxima semana.',   // TARKISTA
    'intro.s.time': 'Con las nubes activadas, la línea de tiempo muestra su previsión por horas. A la derecha, el modelo.',   // TARKISTA
    'intro.s.bar': '☰ abre capas y ajustes. Barra rápida: nubes, lugares, cámaras y ubicación.',   // TARKISTA
    'intro.s.done': '¡Listo! Puedes repetir el recorrido en Ajustes.',   // TARKISTA
    'intro.s.loc': '¡Listo! Permite la ubicación y el panel mostrará la situación donde estás.',   // TARKISTA
    'lm.infoTitle': 'Sobre las capas',   // TARKISTA
    'lm.info.link': 'Las capas de nubes y las altitudes del viento van juntas: las nubes bajas están aproximadamente a la altitud de viento de {low}, las medias a {mid} y las altas a {high}. Elige la misma altitud para ver hacia dónde y a qué velocidad se mueven las nubes de esa capa.',   // TARKISTA
    'lm.info.cameras': 'Cámaras de auroras en el mapa. Toca una cámara para ver la última imagen o vídeo. Una cámara gris no está emitiendo ahora o su imagen no se ha actualizado.',   // TARKISTA
    'mi.title': 'Modelos meteorológicos',   // TARKISTA
    'mi.aria': 'Sobre los modelos meteorológicos',   // TARKISTA
    'mi.by.harmonie': 'Instituto Meteorológico de Finlandia',   // TARKISTA
    'mi.by.icon_eu': 'Servicio Meteorológico Alemán DWD',   // TARKISTA
    'mi.by.ecmwf': 'Centro Europeo de Previsiones a Plazo Medio',   // TARKISTA
    'mi.by.edited': 'meteorólogos del FMI',   // TARKISTA
    'mi.len': 'previsión de {h} h',
    'mi.res': 'resolución {res}',   // TARKISTA   // TARKISTA
    'mi.run': 'nueva pasada cada {h} h',   // TARKISTA
    'mi.runEdited': 'actualización cada 1⁠–⁠2 h',   // TARKISTA
    'mi.sep': ' · ',   // TARKISTA
    'mi.editedHow': 'Previsión elaborada por los meteorólogos del Instituto Meteorológico de Finlandia. No es un único modelo meteorológico: los meteorólogos combinan los resultados de varios modelos con observaciones recientes y corrigen la previsión a mano. Se actualiza cada hora durante el día y cada dos horas por la tarde y la noche, y abarca unas {h} horas.',   // TARKISTA
    'cloud.info.title': 'Nubes y niebla en el mapa',   // TARKISTA
    'cloud.info.p1': 'El mapa muestra la previsión del modelo meteorológico elegido para la hora de la línea de tiempo. Elige una opción a la vez en el menú de capas: nubes, una capa de nubes o niebla.',   // TARKISTA
    'cloud.info.low': 'Por debajo de unos 2 km. Las nubes bajas suelen cubrir todo el cielo.',   // TARKISTA
    'cloud.info.mid': 'Unos 2–6 km. Las nubes medias densas ocultan la aurora; puede verse a través de las finas.',   // TARKISTA
    'cloud.info.high': 'Por encima de unos 6 km. A través de nubes altas finas la aurora suele verse, aunque más tenue.',   // TARKISTA
    'cloud.info.vis': 'El porcentaje de posibilidad se calcula siempre con la nubosidad total. Las capas ayudan a decidir si vale la pena salir.',   // TARKISTA
    'btn.clouds': 'Activar o desactivar la capa de nubes',
    'btn.aurora': 'Activar o desactivar la previsión de auroras',
    'btn.mapStyle': 'Mapa base',
    'btn.mapStyleCur': 'Mapa base: {name}',
    'btn.cameras': 'Activar o desactivar las cámaras de auroras',
    'btn.settings': 'Ajustes',

    'menu.mapStyle': 'Elegir mapa base',
    'style.general': 'Mapa general',
    'menu.wind': 'Altitud del viento',
    'menu.cloudLayer': 'Capa de nubes',   // TARKISTA
    'cloud.layer.total': 'Todas',   // TARKISTA
    'cloud.layer.low': 'Bajas',   // TARKISTA
    'cloud.layer.mid': 'Medias',   // TARKISTA
    'cloud.layer.high': 'Altas',   // TARKISTA
    'cloud.layer.total.long': 'Nubes',   // TARKISTA
    'cloud.layer.low.long': 'Nubes bajas',   // TARKISTA
    'cloud.layer.mid.long': 'Nubes medias',   // TARKISTA
    'cloud.layer.high.long': 'Nubes altas',   // TARKISTA
    'cloud.layer.none': 'No disponible',   // TARKISTA
    'cloud.layer.unavail': '{name}: no disponible con este modelo',   // TARKISTA
    'lm.sat': 'Satélite',   // TARKISTA
    'sat.chip': 'Satélite {time} · {ago}',   // TARKISTA
    'sat.agoMin': 'hace {n} min',   // TARKISTA
    'sat.agoH': 'hace {h} h {m} min',   // TARKISTA
    'sat.loading': 'Satélite: cargando…',   // TARKISTA
    'sat.error': 'Satélite: imagen no disponible',   // TARKISTA
    'sat.noData': 'Sin datos de satélite en esta zona',   // TARKISTA
    'sat.flag': 'Satélite {time}',   // TARKISTA (käännetty 26.11.)
    'sat.license': 'Contiene datos modificados de EUMETSAT Meteosat 2026',   // TARKISTA (käännetty 26.11.)
    'cloud.layer.sat.long': 'Satélite',   // TARKISTA (käännetty 26.11.)
    'sat.info.p1': 'La imagen infrarroja de Meteosat muestra la nubosidad observada, no una previsión. Llega una imagen nueva cada 10 minutos y su hora aparece en lugar de la línea de tiempo, en la parte inferior del mapa (el satélite es una observación, así que la línea de tiempo y el modelo meteorológico se ocultan). Las nubes frías se ven blancas. Zona gris rayada: sin datos de satélite.',   // TARKISTA (käännetty 26.11.)
    'sat.info.cold': 'Con heladas intensas, el suelo nevado despejado puede parecer nube y una nube baja un hueco. En Laponia el satélite ve con ángulo bajo, por lo que las nubes aparecen algo al sur de su posición real.',   // TARKISTA
    'sat.info.lic': 'Contiene datos modificados de EUMETSAT Meteosat 2026 (CC BY 4.0).',   // TARKISTA (käännetty 26.11.)
    'about.eumetsat': 'Contiene datos modificados de EUMETSAT Meteosat 2026: imagen de satélite',   // TARKISTA (käännetty 26.11.)
    'cloud.layer.fog.long': 'Niebla',   // TARKISTA
    'fog.cls.fog': 'Niebla',   // TARKISTA
    'fog.cls.none': 'Sin niebla',   // TARKISTA
    'cloud.info.icons': 'Iconos: nube = todas las nubes (nubosidad total), nube con L, M o H = nubes bajas, medias o altas, líneas horizontales = niebla.',   // TARKISTA
    'cloud.info.total': 'Nubosidad total, es decir, todas las capas de nubes juntas.',   // TARKISTA
    'cloud.info.fog': 'La niebla se basa en la previsión de visibilidad del modelo: cuanto más blanca la zona, peor la visibilidad. La visibilidad también puede bajar por lluvia o nieve. Pueden faltar nieblas pequeñas de valles, lagos y ríos. La niebla no afecta al porcentaje de visibilidad de la aurora. ECMWF no ofrece previsión de niebla.',   // TARKISTA
    'wind.surface.aria': 'Viento en superficie, {h}',
    'wind.850.aria': 'Viento a 850 hPa, unos {h}',
    'wind.500.aria': 'Viento a 500 hPa, unos {h}',
    'wind.300.aria': 'Viento a 300 hPa, unos {h}',
    'wind.surface.name': 'superficie ({h})', 'wind.850.name': '850 hPa (~{h})',
    'wind.500.name': '500 hPa (~{h})', 'wind.300.name': '300 hPa (~{h})',
    'wind.unavailable': '{model} no ofrece esta altitud',
    'wind.loading': 'Cargando datos de viento: {level}…',
    'wind.failed': 'No se pudieron cargar los datos de viento.',
    'menu.aurora': 'Auroras',
    'aurora.infoBtn': 'Leyenda e información de auroras',
    'aurora.infoBtnTitle': 'Información',
    'menu.cameras': 'Cámaras',

    'settings.title': 'Ajustes',
    'settings.language': 'Idioma',
    'settings.haptics': 'Respuesta háptica',   // TARKISTA
    'settings.buttons': 'Botones visibles',
    'btnName.locate': 'Mi ubicación',
    'btnName.aurora': 'Auroras',
    'btnName.cameras': 'Cámaras',
    'places.title': 'Mis lugares',   // TARKISTA (käännetty 26.11.)
    'btn.places': 'Activar o desactivar Mis lugares',   // TARKISTA (käännetty 26.11.)
    'places.list': 'Lista de Mis lugares',   // TARKISTA (käännetty 26.11.)
    'places.empty': 'No hay lugares guardados. Guarda un lugar tocando el mapa y después la estrella {star} de la bandera, o manteniendo pulsado el mapa.',   // TARKISTA (käännetty 26.11.)
    'places.count': '{n}/{max}',   // sama kaikilla kielillä
    'settings.testing': 'Pruebas',   // TARKISTA (käännetty 26.11.)
    'settings.proMode': 'Modo Pro',   // TARKISTA (käännetty 26.11.)
    'dev.title': 'Versión de desarrollo',   // TARKISTA (käännetty 26.11.)
    'dev.source': 'Fuente',   // TARKISTA (käännetty 26.11.)
    'dev.debug': 'Modo de depuración',   // TARKISTA (käännetty 26.11.)
    'settings.developer': 'Desarrollador',   // TARKISTA
    'settings.proTest': 'Modo Pro (prueba)',   // TARKISTA (käännetty 26.11.)
    'settings.devTools': 'Herramientas de desarrollo',   // TARKISTA (käännetty 26.11.)
    'settings.devRc': 'Tienda de prueba de RevenueCat',   // TARKISTA (käännetty 26.11.)
    'dev.unlocked': 'El interruptor Herramientas de desarrollo ya aparece en Ajustes',   // TARKISTA (käännetty 26.11.)
    'dev.locked': 'Herramientas de desarrollo ocultas',   // TARKISTA (käännetty 26.11.)
    'dev.hapticTest': 'Prueba de háptica',   // TARKISTA (käännetty 26.11.)
    'dev.errTest': 'Enviar error de prueba',   // TARKISTA (käännetty 26.11.)
    'dev.errTest.ok': 'Enviado (HTTP 200)',   // TARKISTA (käännetty 26.11.)
    'dev.errTest.fail': 'No enviado ({code})',   // TARKISTA (käännetty 26.11.)
    'dev.errTest.off': 'Informe de errores desactivado (ERR_API vacío)',   // TARKISTA (käännetty 26.11.)
    'pro.mode.open': 'Abierto',   // TARKISTA (käännetty 26.11.)
    'pro.mode.free': 'Gratis',   // TARKISTA (käännetty 26.11.)
    'pro.mode.pro': 'Pro',   // TARKISTA (käännetty 26.11.)
    'pro.f.cloudLayers.name': 'Capas de nubes',   // TARKISTA (käännetty 26.11.)
    'pro.f.cloudLayers.desc': 'Mira si las nubes son bajas, medias o altas. Las nubes altas y finas no siempre ocultan la aurora.',   // TARKISTA (käännetty 26.11.)
    'pro.f.fog.name': 'Niebla',   // TARKISTA (käännetty 26.11.)
    'pro.f.fog.desc': 'Mira dónde la niebla tapa la vista aunque el cielo esté despejado.',   // TARKISTA (käännetty 26.11.)
    'pro.f.windLevels.name': 'Vientos por altitud',   // TARKISTA (käännetty 26.11.)
    'pro.f.windLevels.desc': 'Mira hacia dónde se mueven las nubes a distintas altitudes.',   // TARKISTA (käännetty 26.11.)
    'pro.f.modelsAll.name': 'Todos los modelos',   // TARKISTA (käännetty 26.11.)
    'pro.f.modelsAll.desc': 'HARMONIE, ICON-EU y el pronóstico editado del Instituto Meteorológico de Finlandia: pronósticos de nubes más precisos para los países nórdicos.',   // TARKISTA (käännetty 26.11.)
    'pro.f.places.name': 'Mis lugares',   // TARKISTA (käännetty 26.11.)
    'pro.f.places.desc': 'La versión gratuita guarda {n} lugares; Pro, {max}.',   // TARKISTA
    'pro.f.generic.name': 'Función Pro',   // TARKISTA (käännetty 26.11.)
    'pro.f.generic.desc': 'Esta función forma parte de Pro.',   // TARKISTA (käännetty 26.11.)
    // Revontulihälytykset (2026-11-02, päätökset 29 ja 30)
    'alerts.title': 'Alertas de auroras',   // TARKISTA
    'alerts.enable': 'Avisarme de auroras',   // TARKISTA
    'alerts.own': 'Mi ubicación',   // TARKISTA
    'alerts.ownSub': 'Se actualiza al abrir la app',   // TARKISTA
    'alerts.ownUnknown': 'Ubicación desconocida: permite el acceso a la ubicación',   // TARKISTA
    'alerts.noPlaces': 'Añade lugares a Mis lugares con la estrella de la barra rápida.',   // TARKISTA
    'alerts.phase': 'Fase de pruebas: las alertas y sus umbrales se ajustarán con los comentarios de los probadores.',   // TARKISTA
    'alerts.appOnly': 'Las alertas solo funcionan en la app.',   // TARKISTA
    'alerts.unavailable': 'Las notificaciones no están disponibles en esta versión.',   // TARKISTA
    'alerts.err': 'No se pudieron activar las alertas. Se reintentará al abrir la app.',   // TARKISTA
    'alerts.denied': 'Las notificaciones están bloqueadas en los ajustes del teléfono. Permite las notificaciones de Aurora para recibir alertas.',   // TARKISTA
    'alerts.notAllowed': 'No se permitieron las notificaciones, así que las alertas siguen desactivadas.',   // TARKISTA
    'alerts.permTitle': 'Permitir notificaciones',   // TARKISTA
    'alerts.permText': 'Aurora te avisa cuando puedan verse auroras en tu ubicación o en los lugares que elijas. Tu ubicación y tus lugares no se guardan en ningún servidor. Para enviarte las alertas, el teléfono se suscribe a las alertas de su zona (unos 50 km) mediante el servicio de notificaciones de Google, por lo que Google ve esa zona aproximada.',   // TARKISTA
    'alerts.permOk': 'Continuar',   // TARKISTA
    'alerts.ok': 'OK',   // TARKISTA
    'alerts.status': 'Zonas suscritas: {n}',   // TARKISTA
    'alerts.sum.on1': 'Activadas · 1 lugar',   // TARKISTA (käännetty 26.11.)
    'alerts.sum.onN': 'Activadas · {n} lugares',   // TARKISTA (käännetty 26.11.)
    'alerts.sum.off': 'Desactivadas',   // TARKISTA (käännetty 26.11.)
    'alerts.sum.denied': 'Notificaciones bloqueadas',   // TARKISTA (käännetty 26.11.)
    'alerts.sum.noLoc': 'Falta la ubicación',   // TARKISTA (käännetty 26.11.)
    'alerts.places': 'Lugares',   // TARKISTA (käännetty 26.11.)
    'alerts.locUnknown': 'Ubicación desconocida',   // TARKISTA (käännetty 26.11.)
    'alerts.outside': 'Fuera de la zona de avisos · sin avisos',   // TARKISTA
    'alerts.region': 'Por ahora los avisos cubren {lat0}–{lat1}° N, {lon0} – {lon1}.',   // TARKISTA
    'alerts.locLast': 'Ubicación desconocida · alertas para la última zona conocida',   // TARKISTA (käännetty 26.11.)
    'alerts.openSettings': 'Abrir ajustes',   // TARKISTA (käännetty 26.11.)
    'alerts.openSettingsAndroid': 'Abre Ajustes del teléfono > Aplicaciones > Aurora.',   // TARKISTA (käännetty 26.11.)
    'alerts.addPlace': 'Añade un lugar con la estrella',   // TARKISTA (käännetty 26.11.)
    'alerts.sens.title': 'Sensibilidad',   // TARKISTA
    'alerts.sens.now': 'Posibilidad ahora',   // TARKISTA
    'alerts.sens.bz': 'Viento solar (Bz)',   // TARKISTA
    'alerts.sens.h': 'Sensible',   // TARKISTA
    'alerts.sens.n': 'Normal',   // TARKISTA
    'alerts.sens.v': 'Seguro',   // TARKISTA
    'alerts.sens.more': 'Más alertas',   // TARKISTA
    'alerts.sens.less': 'Solo casos claros',   // TARKISTA
    'alerts.sens.reset': 'Restablecer',   // TARKISTA
    'alerts.sens.note': 'La nubosidad siempre se tiene en cuenta.',   // TARKISTA
    'alerts.sens.aria': '{name}: {level}, {value}',   // TARKISTA
    'alert.report.tab': '{i} / {n}',
    'alert.report.overSens': ' (supera tu límite de sensibilidad)',   // TARKISTA
    'alert.report.prev': 'Alerta anterior',   // TARKISTA
    'alert.report.next': 'Alerta siguiente',   // TARKISTA
    'pro.f.alerts.name': 'Alertas de auroras',   // TARKISTA
    'pro.f.alerts.desc': 'Una notificación cuando puedan verse auroras en tu ubicación o en tus lugares.',   // TARKISTA
    'pro.restore': 'Restaurar compras',   // TARKISTA (käännetty 26.11.)
    'pro.noPurchases': 'Las compras aún no están disponibles',   // TARKISTA (käännetty 26.11.)
    'pro.back': 'Atrás',   // TARKISTA
    'pro.seePlans': 'Ver opciones Pro',   // TARKISTA
    'pro.buy.title': 'Aurora Atlas Pro',   // TARKISTA
    'pro.buy.fine': 'Todas las opciones desbloquean las mismas funciones Pro. Puedes cancelar la suscripción en cualquier momento desde los ajustes de la tienda.',   // TARKISTA
    'pro.terms': 'Condiciones de uso',   // TARKISTA
    'pro.privacy': 'Política de privacidad',   // TARKISTA
    'pro.testPurchase': 'Compra de prueba, sin cargo',   // TARKISTA
    'pro.pricesLoading': 'Cargando precios…',   // TARKISTA
    'pro.pricesFailed': 'No se pudieron obtener los precios de la tienda. Comprueba la conexión e inténtalo de nuevo.',   // TARKISTA
    'pro.retry': 'Reintentar',   // TARKISTA
    'pro.buy.renew.ios': 'Las suscripciones de 6 meses y 1 año se renuevan automáticamente al mismo precio, salvo que se cancelen al menos 24 horas antes del final del periodo. El pago se carga a tu cuenta de Apple al confirmar la compra. Gestiona o cancela la suscripción en los ajustes de tu cuenta del App Store. Pro 7 días no se renueva.',   // TARKISTA
    'pro.buy.renew.android': 'Las suscripciones de 6 meses y 1 año se renuevan automáticamente al mismo precio hasta que las canceles. El pago se carga a tu cuenta de Google Play. Cancela cuando quieras en Google Play, en Pagos y suscripciones; la cancelación se aplica al final del periodo. Pro 7 días no se renueva.',   // TARKISTA
    'pro.buying': 'Esperando a la tienda…',   // TARKISTA
    'pro.bought': '¡Gracias! Pro ya está activo.',   // TARKISTA
    'pro.restoring': 'Restaurando compras…',   // TARKISTA
    'pro.restored': 'Compras restauradas. Pro está activo.',   // TARKISTA
    'pro.restoreNone': 'No se encontraron compras activas.',   // TARKISTA
    'pro.err.notActive': 'La compra se registró, pero Pro aún no está activo. Prueba Restaurar compras dentro de un momento.',   // TARKISTA
    'pro.err.pending': 'La compra está pendiente de aprobación. Pro se activará cuando la tienda la confirme.',   // TARKISTA
    'pro.err.network': 'Sin conexión con la tienda. Comprueba la conexión e inténtalo de nuevo.',   // TARKISTA
    'pro.err.store': 'La tienda no pudo procesar la compra. Inténtalo más tarde.',   // TARKISTA
    'pro.err.other': 'La compra ha fallado. Inténtalo de nuevo.',   // TARKISTA
    'pro.err.restore': 'No se pudieron restaurar las compras. Inténtalo de nuevo.',   // TARKISTA
    'pro.prod.pass7d.name': 'Pro 7 días',   // TARKISTA (päätös 98)
    'pro.prod.pass7d.sub': 'No se renueva',   // TARKISTA (päätös 98)
    'pro.prod.pass7d.per': 'pago único',   // TARKISTA
    'pro.prod.m6.name': 'Pro 6 meses',   // TARKISTA (päätös 98)
    'pro.prod.m6.sub': 'Se renueva cada 6 meses, cancela cuando quieras',   // TARKISTA
    'pro.prod.m6.per': '/ 6 meses',   // TARKISTA
    'pro.prod.y1.name': 'Pro 1 año',   // TARKISTA (päätös 98)
    'pro.prod.y1.sub': 'Se renueva cada año, cancela cuando quieras',   // TARKISTA
    'pro.prod.y1.per': '/ año',   // TARKISTA
    'pro.status.off': 'No activo',   // TARKISTA
    'pro.status.on': 'Activo',   // TARKISTA
    'pro.status.until': 'Activo hasta el {date}',   // TARKISTA
    'pro.status.renews': 'Se renueva el {date}',   // TARKISTA
    'pro.status.untilToday': 'Activo hasta hoy a las {time}',   // TARKISTA
    'pro.status.renewsToday': 'Se renueva hoy a las {time}',   // TARKISTA
    'pro.todayAt': 'hoy a las {time}',   // TARKISTA
    'pro.view.status': 'Estado',   // TARKISTA
    'pro.view.product': 'Producto',   // TARKISTA
    'pro.view.purchased': 'Comprado',   // TARKISTA
    'pro.view.expires': 'Termina',   // TARKISTA
    'pro.view.renews': 'Se renueva',   // TARKISTA
    'pro.view.renewal': 'Renovación',   // TARKISTA
    'pro.view.autoRenew': 'Se renueva automáticamente',   // TARKISTA
    'pro.view.cancelled': 'Cancelada, no se renovará',   // TARKISTA
    'pro.view.manage': 'Gestionar suscripción',   // TARKISTA
    'pro.view.manageNote.ios': 'Puedes cancelar o cambiar la suscripción en la gestión de suscripciones de Apple.',   // TARKISTA
    'pro.view.manageNote.android': 'Puedes cancelar o cambiar la suscripción en los ajustes de suscripciones de Google Play.',   // TARKISTA
    'pro.view.morePass': 'Comprar más días',   // TARKISTA
    'pro.view.morePassNote': 'Un nuevo Pro 7 días continúa desde el final del actual.',   // TARKISTA (päätös 98)
    'pro.view.subscribe': 'O suscríbete',   // TARKISTA
    'pro.view.overlap': 'Pro 6 meses y Pro 1 año empiezan en el momento de la compra. Los días que queden de Pro 7 días se solapan y no se reembolsan.',   // TARKISTA (päätös 98)
    'pro.b.alerts': 'Alertas de auroras',   // TARKISTA
    'pro.b.cloudLayers': 'Nubes bajas, medias y altas',   // TARKISTA
    'pro.b.fog': 'Niebla en el mapa',   // TARKISTA
    'pro.b.cloudsFog': 'Nubes bajas, medias y altas, y niebla',   // TARKISTA
    'pro.b.windLevels': 'Vientos por altitud',   // TARKISTA
    'pro.b.satelliteClouds': 'Imagen de satélite de las nubes',   // TARKISTA
    'pro.b.modelsAll': 'Todos los modelos en el mapa: HARMONIE, ICON-EU y el pronóstico de los meteorólogos',   // TARKISTA
    'pro.b.places': '{n} lugares guardados',   // TARKISTA
    'pro.f.satelliteClouds.name': 'Nubes por satélite',   // TARKISTA
    'pro.f.satelliteClouds.desc': 'La imagen de satélite más reciente muestra dónde están las nubes ahora mismo.',   // TARKISTA
    'places.save': 'Guardar',   // TARKISTA (käännetty 26.11.)
    'places.cancel': 'Cancelar',   // TARKISTA (käännetty 26.11.)
    'places.delete': 'Eliminar',   // TARKISTA (käännetty 26.11.)
    'places.rename': 'Cambiar nombre',   // TARKISTA (käännetty 26.11.)
    'places.saveTitle': 'Guardar lugar',   // TARKISTA (käännetty 26.11.)
    'places.renameTitle': 'Cambiar nombre del lugar',   // TARKISTA (käännetty 26.11.)
    'places.deleteTitle': 'Eliminar lugar',   // TARKISTA (käännetty 26.11.)
    'places.deleteConfirm': '¿Eliminar «{name}» de Mis lugares?',   // TARKISTA (käännetty 26.11.)
    'places.searching': 'Buscando el nombre del lugar…',   // TARKISTA (käännetty 26.11.)
    'places.noName': 'No se encontró el nombre del lugar; se sugieren las coordenadas.',   // TARKISTA (käännetty 26.11.)
    'places.saved': 'Guardado: {name}',   // TARKISTA (käännetty 26.11.)
    'places.deleted': 'Eliminado: {name}',   // TARKISTA (käännetty 26.11.)
    'places.full': 'Máximo {n} lugares. Elimina uno antes de guardar otro.',   // TARKISTA (käännetty 26.11.)
    'places.flagSave': 'Guardar en Mis lugares',   // TARKISTA (käännetty 26.11.)
    'places.flagSaved': 'Lugar guardado {name}, eliminar',   // TARKISTA (käännetty 26.11.)
    'places.storeErr': 'No se pudo guardar el lugar.',   // TARKISTA (käännetty 26.11.)
    'places.readOnly': 'Mis lugares se guardaron con una versión más reciente y no se pueden editar en esta versión.',   // TARKISTA (käännetty 26.11.)
    'settings.clock': 'Formato de hora',
    'settings.distance': 'Distancias',

    'cam.all': 'Todas las cámaras',
    'cam.dialog': 'Cámara de auroras',
    'cam.gridDialog': 'Todas las cámaras de auroras',
    'cam.youtube': 'Ver en YouTube',
    'cam.noPreview': 'Vista previa no disponible en este momento: usa el enlace de YouTube de arriba.',
    'cam.photoBy': 'Imagen: {author} · YouTube',
    'cam.view.N': 'Orientada al norte',   // TARKISTA
    'cam.view.NE': 'Orientada al noreste',   // TARKISTA
    'cam.view.E': 'Orientada al este',   // TARKISTA
    'cam.view.SE': 'Orientada al sureste',   // TARKISTA
    'cam.view.S': 'Orientada al sur',   // TARKISTA
    'cam.view.SW': 'Orientada al suroeste',   // TARKISTA
    'cam.view.W': 'Orientada al oeste',   // TARKISTA
    'cam.view.NW': 'Orientada al noroeste',   // TARKISTA
    'cam.view.allsky': 'Cámara de cielo completo',   // TARKISTA
    'cam.view.rotating': 'Cámara giratoria de 360°',   // TARKISTA
    'cam.othersHeading': 'Vista previa no disponible:',
    'cam.thumbAlt': '{name} — miniatura',
    'cam.notLive': 'La emisión no está en directo',
    'cam.noBroadcast': 'Sin emisión',   // TARKISTA
    'cam.playVideo': 'Reproducir vídeo en directo',   // TARKISTA
    'cam.static': 'No cambia (¿imagen fija?)',
    'cam.stale': 'No se actualiza ({age})',
    'cam.type.still': 'Imagen fija',   // TARKISTA
    'cam.type.image': 'Imagen de YouTube',   // TARKISTA
    'cam.type.video': 'Vídeo',   // TARKISTA
    'cam.source': 'Fuente: {owner}',   // TARKISTA
    'cam.fetchedAt': 'Imagen obtenida {time}',   // TARKISTA
    'cam.lastImage': 'Última imagen {time}',   // TARKISTA
    'cam.imageFailed': 'La imagen no carga',   // TARKISTA
    'cam.offlineBroadcast': 'La emisión no está activa',   // TARKISTA
    'cam.stillOff': 'La cámara no está captando ahora',   // TARKISTA
    'cam.imageBy': 'Imagen: {owner}',   // TARKISTA
    'cam.loadHeavy': 'Mostrar imagen ({size})',   // TARKISTA
    'cam.mb': '{n} MB',   // TARKISTA
    'cam.kb': '{n} kB',   // TARKISTA
    'about.stillCam': 'Cámara de auroras (imagen)',   // TARKISTA
    'time.lt1min': 'menos de 1 min',
    'time.min': '{n} min',
    'time.h': '{n} h',

    'slider.aria': 'Hora de la previsión, horas desde ahora',
    'time.now': 'Ahora',
    'time.nowAt': 'Ahora · {time}',
    'offset.h': '{sign}{h} h', 'offset.m': '{sign}{m} min', 'offset.hm': '{sign}{h} h {m} min',
    'chip.aurora': 'Auroras',
    'chip.clouds': 'Nubes',   // lyhennetty 2026-11-11: kolme laatikkoa rinnakkain

    'place.own': 'Mi ubicación',

    'locate.insecure': 'La ubicación requiere una conexión segura (https).',
    'locate.unsupported': 'La ubicación no está disponible en este navegador.',
    'locate.working': 'Buscando tu ubicación…',
    'locate.err1': 'El permiso de ubicación está bloqueado. iPhone: Ajustes → Privacidad y seguridad → Localización → Sitios web de Safari (o Brave) → «Cuando se use la app»; después permite la ubicación para este sitio desde el menú de la barra de direcciones. Android: icono del candado en la barra de direcciones → Permisos → Ubicación.',   // TARKISTA
    'locate.err2': 'No se ha podido determinar tu ubicación. Comprueba que la localización está activada e inténtalo de nuevo.',
    'locate.err3': 'La búsqueda de ubicación tardó demasiado. Inténtalo de nuevo (el GPS funciona mejor al aire libre) o revisa la localización.',

    'aurora.class.low': 'Baja',
    'aurora.class.mid': 'Moderada',
    'aurora.class.high': 'Buena',
    'aurora.info.title': 'Auroras en el mapa',
    'aurora.info.p1': 'El color indica la probabilidad, según el modelo OVATION de la NOAA, de que la aurora sea visible en el cielo sobre esa celda. Por debajo del {min} % no se colorea; por encima hay {n} niveles a intervalos iguales.',
    'aurora.info.p2': 'OVATION es una previsión a corto plazo de unos 30–90 minutos (NOAA SWPC, se actualiza cada 5 minutos aproximadamente). {updated} La aplicación no la extiende más allá: al mover la línea de tiempo, las auroras siguen mostrando esta previsión y las nubes, la hora seleccionada.',
    'wind.info.btn': 'Sobre el viento',   // TARKISTA
    'wind.info.title': 'El viento en el mapa',   // TARKISTA
    'wind.info.p1': 'Las líneas en movimiento muestran hacia dónde sopla el viento: cuanto más rápidas y largas, más fuerte es el viento. El viento procede del mismo modelo que las nubes ({model}), así que el movimiento de las nubes y el viento coinciden. Con la línea de tiempo ves el viento de las próximas horas. Elige la altura debajo del botón de viento.',   // TARKISTA
    'wind.info.surface': 'Viento en superficie. Indica cómo se siente en tu punto de observación: sensación térmica, vibración del trípode y el avance de la niebla o las nubes bajas.',   // TARKISTA
    'wind.info.850': 'Altura de las nubes bajas. Muestra de dónde llegan las nubes y los chubascos de nieve en las próximas horas: útil para saber si el cielo se abrirá o se cerrará.',   // TARKISTA
    'wind.info.500': 'Nubes medias y flujo general del tiempo. Las borrascas y sus grandes zonas nubosas se desplazan aproximadamente con este viento.',   // TARKISTA
    'wind.info.300': 'Altura de la corriente en chorro. Arrastra nubes altas y finas (cirros) que pueden atenuar la aurora aunque desde el suelo el cielo parezca casi despejado.',   // TARKISTA
    'wind.info.tip': 'Consejo: mira juntos el mapa de nubes y el viento a {h}. Si sopla desde una zona nubosa hacia ti, el claro puede acabar pronto; si sopla en sentido contrario, el cielo puede despejarse.',   // TARKISTA
    'aurora.times': 'Previsión hasta las {until}, actualizada a las {time}.',   // TARKISTA

    'flag.clouds': 'Nubosidad',   // TARKISTA
    'flag.aurora': 'Auroras',
    'flag.auroraNow': 'Auroras (ahora)',
    'flag.wind': 'Viento',
    'flag.windAt': 'Viento {h}',


    'chip.outsideArea': 'Fuera del área',
    'note.outsideArea': 'El modelo meteorológico seleccionado no cubre este punto. Prueba otro modelo.',   // TARKISTA
    'noData': 'Sin datos',   // TARKISTA
    'nav.directions': 'Cómo llegar',   // TARKISTA
    'nav.choose': 'Abrir indicaciones en',   // TARKISTA
    'nav.chooseHint': 'Se recordará tu elección. Puedes cambiarla en Ajustes.',   // TARKISTA
    'nav.apple': 'Mapas de Apple',   // TARKISTA
    'nav.ask': 'Preguntar',   // TARKISTA
    'nav.finding': 'Buscando la carretera más cercana…',   // TARKISTA
    'nav.snapped': 'Ruta hasta la carretera más cercana, a {d} del punto',   // TARKISTA
    'settings.navApp': 'Indicaciones',   // TARKISTA
    'note.kpEstimate': 'La probabilidad de aurora es una estimación basada en la previsión del índice Kp (datos de OVATION no disponibles).',

    'clouds.loading': 'Cargando datos de nubes: {model}…',
    'clouds.failed': 'No se pudo cargar el modelo meteorológico «{model}».',
    'err.maplib': 'No se pudo cargar la biblioteca del mapa (CDN inaccesible). La posibilidad sigue funcionando: pulsa el botón de ubicación de la derecha.',
    'err.ovation': 'No se pudieron cargar los datos de auroras (NOAA inaccesible). Inténtalo de nuevo en un momento.',
    'net.partial': '{src}: sin conexión, se muestran los datos de las {when}',   // TARKISTA
    'net.bar.off': 'Sin conexión a internet',
    'net.bar.offStale': 'Sin conexión a internet – datos de las {when}',   // TARKISTA
    'net.bar.back': 'Conexión recuperada – actualizando datos',   // TARKISTA
    'net.bar.close': 'Cerrar',
    'net.at': '{time}',   // sama kuin en: net.partial sisältää jo 'de las'
    'net.atDay': '{time} ({day})',
    'net.src.clouds': 'Nubes',
    'net.src.wind': 'Viento',
    'net.src.sat': 'Imagen de satélite',   // TARKISTA
    'net.src.ovation': 'Auroras',
    'net.src.kp': 'Kp',
    'net.src.spacewx': 'Clima espacial',
    'err.cloudsFailed': 'No se pudo cargar la capa de nubes ({status}): el tiempo en el punto sigue funcionando. Reintentando en segundo plano.',

    // Infoikkuna, säävalikko, aikajana, avaruussää (2026-10)
    'btn.weather': 'Tiempo: nubes y viento',   // TARKISTA
    'btn.windToggle': 'Activar o desactivar el viento',   // TARKISTA
    'btn.info': 'Condiciones de auroras: detalles',   // TARKISTA
    'menu.weather': 'Tiempo',   // TARKISTA
    'btnName.weather': 'Tiempo',   // TARKISTA
    'btnName.info': 'Info',   // TARKISTA
    'settings.model': 'Modelo',   // TARKISTA (lyhyt: 360 px:n näytöllä tila ei riitä)
    'model.quick': 'Cambiar modelo meteorológico',   // TARKISTA
    'model.noCover': 'El modelo no cubre esta ubicación',   // TARKISTA
    'settings.updatedAt': 'Actualizado {time}',   // TARKISTA
    'settings.about': 'Acerca de y fuentes',   // TARKISTA
    'settings.weatherSources': 'Datos meteorológicos: ECMWF, DWD, Instituto Meteorológico de Finlandia · Auroras: NOAA SWPC',   // TARKISTA
    'about.map': 'Datos del mapa',   // TARKISTA
    'about.tiles': 'Teselas del mapa',   // TARKISTA
    'about.schema': 'Esquema de teselas',   // TARKISTA
    'about.coast': 'Costas con zoom lejano',   // TARKISTA
    'about.terrain': 'Sombreado del relieve',   // TARKISTA
    'about.ecmwf': 'Nubes y viento (IFS)',   // TARKISTA
    'about.dwd': 'Nubes y viento (ICON-EU)',   // TARKISTA
    'about.ecmwfNote': 'Modificado: zona recortada, malla reducida y comprimida como imágenes. El ECMWF no acepta ninguna responsabilidad por errores u omisiones en los datos, por su disponibilidad ni por pérdidas o daños derivados de su uso.',   // TARKISTA
    'about.dwdNote': 'Modificado: malla recortada y reducida, mostrada en el mapa.',   // TARKISTA
    'about.oss': 'Licencias de código abierto',   // TARKISTA
    'about.fmi': 'Nubes y viento (HARMONIE), nubosidad de esta noche (previsión editada)',   // TARKISTA
    'about.kunnatFi': 'Límites municipales, Finlandia (nombre sugerido para lugares guardados)',   // TARKISTA
    'about.kunnatSe': 'Límites municipales, Suecia (nombre sugerido para lugares guardados)',   // TARKISTA
    'about.kunnatNo': 'Límites municipales, Noruega (nombre sugerido para lugares guardados)',   // TARKISTA
    'about.noaa': 'Pronóstico de auroras y clima espacial',   // TARKISTA
    'about.youtube': 'Cámaras de auroras (imágenes y nombres)',   // TARKISTA
    'about.maplibre': 'Biblioteca de mapas',   // TARKISTA
    'about.icons': 'Iconos',   // TARKISTA
    'about.fonts': 'Fuentes tipográficas',   // TARKISTA
    'time.backNow': 'Volver a ahora',   // TARKISTA
    'info.ownBtn': 'Mi ubicación',   // TARKISTA
    'info.pointBtn': 'Punto elegido',   // TARKISTA
    'info.locSeg': 'Ubicación',   // TARKISTA
    'info.locOff': 'Ubicación no disponible',   // TARKISTA
    'info.pickHint': 'Elige un punto tocando el mapa.',   // TARKISTA
    'night.cls.great': 'excelente',   // TARKISTA
    'night.tip.chance': 'Posibilidad {p}',   // TARKISTA
    'night.tip.clouds': 'Nubosidad {c}',   // TARKISTA
    'night.src': 'Nubes por horas, auroras según el Kp de NOAA en periodos de 3 horas (periodo actual: estimación en tiempo real; siguientes: previsión). Orientativo.',   // TARKISTA
    'night.best': 'Mejor momento: {times}',   // TARKISTA
    'night.bestTitle': 'Mejor momento',   // TARKISTA
    'night.none': 'Sin buenas oportunidades esta noche',   // TARKISTA
    'night.loading': 'Cargando el pronóstico de nubes…',   // TARKISTA
    'night.noDark': 'Esta noche no oscurece: el sol no baja lo suficiente.',   // TARKISTA
    'night.cls.weak': 'baja',   // TARKISTA
    'night.cls.good': 'buena',   // TARKISTA
    'night.now': 'ahora',   // TARKISTA
    'night.chartAria': 'Gráfico de la noche: posibilidad, auroras, nubes y luna por horas',   // TARKISTA
    'night.chart.chance': 'POSIBILIDAD',   // TARKISTA
    'night.chart.aurora': 'AURORAS',   // TARKISTA
    'night.chart.clouds': 'NUBOSIDAD',   // TARKISTA
    'night.chart.moon': 'LUNA',   // TARKISTA
    'night.tap': 'Desliza el dedo por el gráfico para ver los valores de cada hora.',   // TARKISTA
    'night.fact.dark': 'Oscuridad',   // TARKISTA
    'night.fact.moon': 'Luna',   // TARKISTA
    'night.moonRise': 'sale {t}',   // TARKISTA
    'night.moonSet': 'se pone {t}',   // TARKISTA
    'night.moonUp': 'visible toda la noche',   // TARKISTA
    'night.moonDown': 'no visible',   // TARKISTA
    'night.moon.new': 'Luna nueva',   // TARKISTA
    'night.moon.waxCres': 'Creciente',   // TARKISTA
    'night.moon.firstQ': 'Cuarto creciente',   // TARKISTA
    'night.moon.waxGib': 'Gibosa creciente',   // TARKISTA
    'night.moon.full': 'Luna llena',   // TARKISTA
    'night.moon.waneGib': 'Gibosa menguante',   // TARKISTA
    'night.moon.lastQ': 'Cuarto menguante',   // TARKISTA
    'night.moon.waneCres': 'Menguante',   // TARKISTA
    'info.tabs': 'Vista',   // TARKISTA
    'info.tab.now': 'Ahora',   // TARKISTA
    'info.tab.night': 'Esta noche',   // TARKISTA
    'info.tab.week': '7 días',   // TARKISTA
    'week.best': 'Mejor noche: {date}',   // TARKISTA
    'week.bestSub': 'Posibilidad {p} a las {times}',   // TARKISTA
    'week.none': 'Sin buenas oportunidades en los próximos días',   // TARKISTA
    'week.col.night': 'Noche',   // TARKISTA
    'week.col.vis': 'Posibilidad',   // TARKISTA
    'week.col.clouds': 'Nubes',   // TARKISTA
    'week.col.kp': 'Kp',   // TARKISTA
    'week.col.moon': 'Luna',   // TARKISTA
    'week.approxSep': 'Orientativo · Kp de la previsión a 27 días',   // TARKISTA
    'wind.levelsNa': 'Vientos en altura: no disponibles con este modelo',   // TARKISTA (käännetty 26.11.)
    'night.cloudSrc': 'Nubosidad: {src}',   // TARKISTA
    'model.change': 'cambiar modelo meteorológico',   // TARKISTA (käännetty 26.11.)
    'model.edited': 'FMI (editado)',   // TARKISTA
    'model.edited.src': 'FMI · editado',   // TARKISTA
    'model.name.edited': 'previsión editada del FMI',   // TARKISTA
    'model.name.harmonie': 'Modelo HARMONIE',   // TARKISTA (käännetty 26.11.)
    'model.name.icon_eu': 'Modelo ICON-EU',   // TARKISTA (käännetty 26.11.)
    'model.name.ecmwf': 'Modelo ECMWF',   // TARKISTA (käännetty 26.11.)
    'model.legend.edited': 'Previsión editada del FMI (meteorólogos)',   // TARKISTA
    'model.legend.harmonie': 'Modelo HARMONIE',   // TARKISTA (käännetty 26.11.)
    'model.legend.icon_eu': 'Modelo ICON-EU',   // TARKISTA (käännetty 26.11.)
    'model.legend.ecmwf': 'Modelo ECMWF',   // TARKISTA (käännetty 26.11.)
    'week.srcLegend': 'Nubosidad: {list}',   // TARKISTA
    'week.tap': 'Toca una noche para ver el gráfico por horas.',   // TARKISTA
    'week.src': 'Posibilidad en la mejor hora de la noche. Nubosidad media del mejor momento (mejor hora ±1 h), Kp el valor previsto más alto de la noche. Auroras según la previsión Kp de NOAA: las tres primeras noches en periodos de 3 horas, después según la previsión a 27 días. Orientativo.',   // TARKISTA
    'week.approx': 'orientativo',   // TARKISTA
    'week.approxMax': 'Posibilidad hasta {p} (orientativo)',   // TARKISTA
    'week.noDark': 'Sin oscuridad',   // TARKISTA
    'week.src27': 'Kp de la previsión a 27 días.',   // TARKISTA
    'week.kp27Err': 'No se pudo cargar la previsión Kp a 27 días: sin estimación de auroras para las noches 4–7.',   // TARKISTA
    'gl.title': 'Explicaciones',   // TARKISTA
    'gl.idxScale': 'Las cifras de la pestaña Ahora y de las pestañas Esta noche / 7 días no son directamente comparables. Ahora se basa en el modelo OVATION de NOAA en tiempo real, cuyos porcentajes son bajos: las auroras pueden verse ya con un 20 % aproximadamente. Esta noche y 7 días se basan en la previsión Kp, que suele dar cifras más altas en la misma situación.',   // TARKISTA
    'chip.auroraSrc': 'Modelo NOAA',   // TARKISTA
    'gl.idx': 'La posibilidad % indica lo bien que se pueden ver auroras en este lugar. Combina la estimación de auroras, la nubosidad y la oscuridad: si alguno es cero, la posibilidad también lo es. En la pestaña Ahora la estimación de auroras procede del pronóstico OVATION de NOAA (aprox. una hora); en Esta noche y 7 días, del pronóstico Kp. Más del 40 % es una buena oportunidad. El mejor momento es la posibilidad más alta de la noche y una hora a cada lado.',   // TARKISTA
    'gl.aurora': 'Auroras % – probabilidad del modelo OVATION de NOAA de auroras sobre este lugar en aproximadamente la próxima hora. Las horas y noches siguientes se estiman a partir de la previsión Kp y la latitud geomagnética del lugar.',   // TARKISTA
    'gl.clouds': 'Nubosidad – qué parte del cielo está cubierta de nubes. La previsión procede del modelo elegido en los ajustes (ECMWF, ICON-EU o HARMONIE). Donde termina la previsión del modelo elegido se usa ECMWF.',   // TARKISTA
    'gl.cloudsMedian': 'La nubosidad del informe de auroras es la mediana de los modelos meteorológicos. Una alerta Bz exige que la mediana sea como máximo del 61,25 %.',   // TARKISTA
    'alert.report.bz10': 'Bz (10 min)',   // TARKISTA
    'gl.bz10.t': 'Bz (10 min)',   // TARKISTA
    'gl.bz10': 'En el informe de auroras, Bz es una media móvil de 10 minutos, no una lectura instantánea. Las alertas de Bz se basan en esta media. Un valor negativo (hacia el sur) indica que la aurora puede intensificarse. El gráfico de Bz muestra valores por minuto de un periodo más largo, por lo que su lectura puede diferir de la media del informe.',   // TARKISTA
    'gl.reportHl': 'Una fila resaltada en el informe supera el límite de sensibilidad que elegiste.',   // TARKISTA
    'gl.dark.t': 'Oscuridad',   // TARKISTA
    'gl.dark': 'Oscuro – el tiempo en que el sol está más de 6° bajo el horizonte. Las auroras se ven mejor cuando el sol está más de 12° bajo el horizonte.',   // TARKISTA
    'gl.moon': 'Luna – una luna brillante aclara el cielo y las auroras débiles se distinguen peor. La fase y la parte iluminada indican su brillo; la salida y la puesta, cuándo está en el cielo.',   // TARKISTA
    'info.index': 'Posibilidad',   // TARKISTA
    'info.dark.range': 'Oscuro de {from} a {to}',   // TARKISTA
    'info.dark.light': 'Todavía hay luz',   // TARKISTA
    'info.dark.none': 'sin oscuridad en las próximas 24 horas',   // TARKISTA
    'info.dark.all': 'Oscuro todo el día',   // TARKISTA
    'info.dark.allShort': 'Todo el día',   // TARKISTA
    'info.dark.noneShort': 'Ninguna',   // TARKISTA
    'info.verdict.noloc': 'Elige un punto en el mapa o permite la ubicación para ver las condiciones allí.',   // TARKISTA
    'info.verdict.bright': 'Demasiada luz: ahora no se pueden ver las auroras.',   // TARKISTA
    'info.verdict.good': 'Buenas probabilidades: hay actividad y el cielo está bastante despejado.',   // TARKISTA
    'info.verdict.mid': 'Probabilidades moderadas: puede verse la aurora, pero la actividad es baja o las nubes limitan la vista.',   // TARKISTA
    'info.verdict.cloudy': 'Nubes en medio: hay actividad, pero las nubes tapan la vista.',   // TARKISTA
    'info.verdict.weak': 'Probabilidades bajas: la actividad auroral es baja aquí ahora.',   // TARKISTA
    'info.src.ovation': 'Auroras (NOAA OVATION): {times}',   // TARKISTA
    'info.src.clouds': 'Nubes: {model}, momento actual.',   // TARKISTA
    'sw.title': 'Clima espacial',   // TARKISTA
    'sw.source': 'Fuente: NOAA SWPC (DSCOVR/ACE, OVATION)',   // TARKISTA
    'sw.kp': 'Kp ahora',   // TARKISTA
    'sw.speed': 'Velocidad',   // TARKISTA
    'sw.density': 'Densidad',   // TARKISTA
    'sw.power': 'Potencia',   // TARKISTA
    'sw.north': 'norte',   // TARKISTA
    'sw.bzSouth': 'hacia el sur',   // TARKISTA
    'sw.bzNorth': 'hacia el norte',   // TARKISTA
    'sw.bzSouthFor': 'hacia el sur {min} min',   // TARKISTA
    'sw.stale': 'Sin datos recientes (última medición {time}).',   // TARKISTA
    'swc.name.kp': 'Índice Kp',   // TARKISTA
    'swc.name.bz': 'Bz',
    'swc.name.bt': 'Bt',
    'swc.name.speed': 'Velocidad del viento solar',   // TARKISTA
    'swc.name.density': 'Densidad del viento solar',   // TARKISTA
    'swc.name.power': 'Potencia hemisférica',   // TARKISTA
    'swc.desc.kp': 'Kp: perturbación del campo magnético terrestre en una escala de 0 a 9, en periodos de 3 horas. Cuanto mayor es, más al sur pueden verse auroras.',   // TARKISTA
    'swc.desc.bz': 'Bz: dirección norte–sur del campo magnético. Un valor negativo favorece las auroras.',   // TARKISTA
    'swc.desc.bt': 'Bt: intensidad total del campo magnético del viento solar. Un Bt alto refuerza las auroras cuando Bz es negativo.',   // TARKISTA
    'swc.desc.speed': 'Velocidad del viento solar. Un viento rápido (más de 500 km/s) intensifica las auroras.',   // TARKISTA
    'swc.desc.density': 'Densidad de partículas del viento solar. Un aumento repentino suele anunciar la llegada de una perturbación.',   // TARKISTA
    'swc.desc.power': 'Potencia auroral total en el hemisferio norte (NOAA OVATION). Más de 50 GW indica actividad intensa.',   // TARKISTA
    'swc.open': 'abrir gráfico',   // TARKISTA
    'swc.range': 'Intervalo',   // TARKISTA
    'swc.hours': '{n} h',
    'swc.days': '{n} días',   // TARKISTA
    'swc.hint': 'Desliza el dedo por el gráfico para ver los valores.',   // TARKISTA
    'swc.arrived': 'Llegado a la Tierra',   // TARKISTA
    'swc.kpPeriod': 'periodo {range}',   // TARKISTA
    'swc.name.clouds': 'Nubosidad',   // TARKISTA
    'swc.desc.clouds': 'Nubosidad: qué parte del cielo está cubierta de nubes.',   // TARKISTA
    'swc.transitState': 'En camino a la Tierra',   // TARKISTA
    'swc.dataStart': 'Datos desde {time}',   // TARKISTA
    'swc.note.dim': 'La parte sombreada se ha medido en el espacio y llegará a la Tierra en los próximos minutos.',   // TARKISTA
    'swc.note.bt': '±Bt: intensidad total del campo. Bz siempre se mueve dentro de este límite.',   // TARKISTA
    'swc.now': 'Ahora',   // TARKISTA
    'swc.stale': 'Sin datos recientes · última medición {time}',   // TARKISTA
    'swc.kp.observed': 'medido',   // TARKISTA
    'swc.kp.estimated': 'estimado',   // TARKISTA
    'swc.kp.predicted': 'previsión',   // TARKISTA
    'swc.kp.estFc': 'Estimado (previsión {v})',   // TARKISTA
    'swc.kpUpdated': 'estimado · actualizado {time}',   // TARKISTA
    'swc.kpPrevBlock': 'estimado · periodo anterior {range}',   // TARKISTA
    'gl.kpSrc': 'Los periodos medidos son valores preliminares de 3 horas de NOAA, el periodo actual es la estimación en tiempo real de NOAA (se actualiza cada minuto) y los siguientes son previsión.',   // TARKISTA
    'swc.src.l1': 'Fuente: NOAA SWPC, viento solar en tiempo real en L1 (1 min).',   // TARKISTA
    'swc.arr.noaa': '{label}: hora de llegada a la Tierra calculada por NOAA.',   // TARKISTA
    'swc.arr.calc': '{label}: estimación a partir de la distancia de L1 (1,5 millones de km) y la velocidad actual.',   // TARKISTA
    'swc.src.kp': 'Fuente: NOAA SWPC, Kp planetario (medido y previsión).',   // TARKISTA
    'swc.src.power': 'Fuente: NOAA SWPC OVATION, cada 5 min. El archivo de NOAA solo cubre el día UTC actual.',   // TARKISTA
    'swc.chartAria': 'Gráfico: {name}',   // TARKISTA

    // Maanosat ja valtameret kartalla (2026-10, oma aineisto, ks. WORLD_LABEL_POINTS)
    'geo.europe': 'Europa',   // TARKISTA
    'geo.asia': 'Asia',   // TARKISTA
    'geo.africa': 'África',   // TARKISTA
    'geo.northAmerica': 'América del Norte',   // TARKISTA
    'geo.southAmerica': 'América del Sur',   // TARKISTA
    'geo.oceania': 'Oceanía',   // TARKISTA
    'geo.antarctica': 'Antártida',   // TARKISTA
    'geo.atlantic': 'Océano Atlántico',   // TARKISTA
    'geo.pacific': 'Océano Pacífico',   // TARKISTA
    'geo.indian': 'Océano Índico',   // TARKISTA
    'geo.arctic': 'Océano Ártico',   // TARKISTA
    'geo.southern': 'Océano Antártico',   // TARKISTA
  },

  // Ranska (2026-10). Epävarmat sävyt/termit merkitty "// TARKISTA",
  // lista MUISTIO-kielet.md:ssä.
  fr: {
    'meta.desc': 'Puis-je voir des aurores boréales d\'ici ce soir ? Prévision des aurores, nébulosité et obscurité sur une seule carte.',
    'app.name': 'Aurora Weather',
    'app.loading': 'Chargement des données d\'aurores et météo…',
    'app.update': 'Nouvelle version disponible — mettre à jour',
    'map.aria': 'Carte des aurores',
    'common.close': 'Fermer',
    'sheet.resize': 'Plein écran ou moitié',   // TARKISTA

    'btn.locate': 'Afficher ma position',
    'btn.menu': 'Couches et réglages',   // TARKISTA
    'btn.cloudsCur': 'Nuages oui ou non ({name})',   // TARKISTA
    'btnName.clouds': 'Nuages',   // TARKISTA
    'lm.title': 'Couches',   // TARKISTA
    'lm.clouds': 'Nuages et brouillard',   // TARKISTA
    'lm.wind': 'Vent',   // TARKISTA
    'lm.off': 'Désactivé',   // TARKISTA
    'lm.other': 'Autres',   // TARKISTA
    'lm.layersNone': 'Couches : indisponibles',   // TARKISTA
    'lm.infoAria': 'Informations : {name}',   // TARKISTA
    'btn.wind': 'Activer ou désactiver le vent',   // TARKISTA
    'settings.view': 'Affichage',   // TARKISTA
    'settings.quickbar': 'Afficher la barre rapide',   // TARKISTA
    'settings.intro': 'Revoir la visite',   // TARKISTA
    'intro.aria': 'Visite guidée',   // TARKISTA
    'intro.welcome.title': 'Bienvenue',   // TARKISTA
    'intro.welcome.text': '{app} montre où et quand voir des aurores. On regarde rapidement où trouver les infos ?',   // TARKISTA
    'intro.show': 'Me montrer',   // TARKISTA
    'intro.skip': 'Passer',   // TARKISTA
    'intro.next': 'Suivant',   // TARKISTA
    'intro.done': 'Terminé',   // TARKISTA
    'intro.notNow': 'Pas maintenant',   // TARKISTA
    'intro.allowLoc': 'Autoriser la position',   // TARKISTA
    'intro.count': '{n}/{total}',   // TARKISTA
    'intro.s.map': 'Touchez la carte pour voir la nébulosité et les chances d’aurore au point choisi.',   // TARKISTA
    'intro.s.pill': 'La barre du bas montre la situation en temps réel. Touchez-la pour ouvrir le panneau.',   // TARKISTA
    'intro.s.info': 'Le panneau montre les chances d’aurore maintenant, la nuit prochaine et la semaine à venir.',   // TARKISTA
    'intro.s.time': 'Nuages activés, la frise montre leur prévision heure par heure. À droite, le modèle météo.',   // TARKISTA
    'intro.s.bar': '☰ ouvre calques et réglages. Barre rapide : nuages, lieux, caméras, position.',   // TARKISTA
    'intro.s.done': 'C’est prêt ! Revoyez la visite dans les Réglages.',   // TARKISTA
    'intro.s.loc': 'C’est prêt ! Autorisez la position pour voir la situation là où vous êtes.',   // TARKISTA
    'lm.infoTitle': 'À propos des couches',   // TARKISTA
    'lm.info.link': 'Les couches nuageuses et les altitudes du vent vont ensemble : les nuages bas se situent environ à l’altitude de vent de {low}, les nuages moyens à {mid} et les nuages hauts à {high}. Choisissez la même altitude pour voir dans quelle direction et à quelle vitesse se déplacent les nuages de cette couche.',   // TARKISTA
    'lm.info.cameras': 'Caméras d’aurores sur la carte. Touchez une caméra pour voir la dernière image ou vidéo. Une caméra grise ne diffuse pas en ce moment ou son image n’a pas été mise à jour.',   // TARKISTA
    'mi.title': 'Modèles météo',   // TARKISTA
    'mi.aria': 'À propos des modèles météo',   // TARKISTA
    'mi.by.harmonie': 'Institut météorologique finlandais',   // TARKISTA
    'mi.by.icon_eu': 'Service météo allemand DWD',   // TARKISTA
    'mi.by.ecmwf': 'Centre européen (CEPMMT)',   // TARKISTA
    'mi.by.edited': 'météorologues du FMI',   // TARKISTA
    'mi.len': 'prévision sur {h} h',
    'mi.res': 'résolution {res}',   // TARKISTA   // TARKISTA
    'mi.run': 'nouveau calcul toutes les {h} h',   // TARKISTA
    'mi.runEdited': 'mise à jour toutes les 1 à 2 h',   // TARKISTA
    'mi.sep': ' · ',   // TARKISTA
    'mi.editedHow': 'Prévision établie par les météorologues de l’Institut météorologique finlandais. Ce n’est pas un modèle météo unique : les météorologues combinent les résultats de plusieurs modèles et des observations récentes, puis corrigent la prévision à la main. Mise à jour toutes les heures en journée et toutes les deux heures le soir et la nuit ; elle couvre environ {h} heures.',   // TARKISTA
    'cloud.info.title': 'Nuages et brouillard sur la carte',   // TARKISTA
    'cloud.info.p1': 'La carte montre la prévision du modèle météo choisi à l\'heure de la ligne de temps. Choisissez une option à la fois dans le menu des couches : nuages, une couche de nuages ou brouillard.',   // TARKISTA
    'cloud.info.low': 'Sous environ 2 km. Les nuages bas couvrent généralement tout le ciel.',   // TARKISTA
    'cloud.info.mid': 'Environ 2–6 km. Une couche moyenne épaisse masque l\'aurore ; elle peut transparaître à travers une couche fine.',   // TARKISTA
    'cloud.info.high': 'Au-dessus d\'environ 6 km. L\'aurore reste souvent visible, plus pâle, à travers des nuages hauts fins.',   // TARKISTA
    'cloud.info.vis': 'Le pourcentage de chances est toujours calculé à partir de la nébulosité totale. Les couches aident à décider s\'il vaut la peine de sortir.',   // TARKISTA
    'btn.clouds': 'Activer ou désactiver la couche nuageuse',
    'btn.aurora': 'Activer ou désactiver la prévision des aurores',
    'btn.mapStyle': 'Fond de carte',
    'btn.mapStyleCur': 'Fond de carte : {name}',
    'btn.cameras': 'Activer ou désactiver les caméras d\'aurores',
    'btn.settings': 'Réglages',

    'menu.mapStyle': 'Choisir le fond de carte',
    'style.general': 'Carte générale',
    'menu.wind': 'Altitude du vent',
    'menu.cloudLayer': 'Couche nuageuse',   // TARKISTA
    'cloud.layer.total': 'Toutes',   // TARKISTA
    'cloud.layer.low': 'Basses',   // TARKISTA
    'cloud.layer.mid': 'Moyennes',   // TARKISTA
    'cloud.layer.high': 'Hautes',   // TARKISTA
    'cloud.layer.total.long': 'Nuages',   // TARKISTA
    'cloud.layer.low.long': 'Nuages bas',   // TARKISTA
    'cloud.layer.mid.long': 'Nuages moyens',   // TARKISTA
    'cloud.layer.high.long': 'Nuages hauts',   // TARKISTA
    'cloud.layer.none': 'Indisponible',   // TARKISTA
    'cloud.layer.unavail': '{name} : indisponible avec ce modèle',   // TARKISTA
    'lm.sat': 'Satellite',   // TARKISTA
    'sat.chip': 'Satellite {time} · {ago}',   // TARKISTA
    'sat.agoMin': 'il y a {n} min',   // TARKISTA
    'sat.agoH': 'il y a {h} h {m} min',   // TARKISTA
    'sat.loading': 'Satellite : chargement…',   // TARKISTA
    'sat.error': 'Satellite : image indisponible',   // TARKISTA
    'sat.noData': 'Pas de données satellite dans cette zone',   // TARKISTA
    'sat.flag': 'Satellite {time}',
    'sat.license': 'Contient des données EUMETSAT Meteosat modifiées 2026',   // TARKISTA (käännetty 26.11.)
    'cloud.layer.sat.long': 'Satellite',   // ranskaksi sama kuin englanniksi
    'sat.info.p1': 'L’image infrarouge Meteosat montre la couverture nuageuse observée, pas une prévision. Une nouvelle image arrive toutes les 10 minutes et son heure s’affiche à la place de la frise temporelle, en bas de la carte (le satellite est une observation, donc la frise et le modèle météo sont masqués). Les nuages froids apparaissent en blanc. Zone grise hachurée : pas de données satellite.',   // TARKISTA (käännetty 26.11.)
    'sat.info.cold': 'Par grand froid, un sol enneigé dégagé peut ressembler à un nuage et un nuage bas à une trouée. En Laponie, le satellite voit sous un angle faible : les nuages apparaissent un peu au sud de leur position réelle.',   // TARKISTA
    'sat.info.lic': 'Contient des données EUMETSAT Meteosat modifiées 2026 (CC BY 4.0).',   // TARKISTA (käännetty 26.11.)
    'about.eumetsat': 'Contient des données EUMETSAT Meteosat modifiées 2026 : image satellite',   // TARKISTA (käännetty 26.11.)
    'cloud.layer.fog.long': 'Brouillard',   // TARKISTA
    'fog.cls.fog': 'Brouillard',   // TARKISTA
    'fog.cls.none': 'Pas de brouillard',   // TARKISTA
    'cloud.info.icons': 'Icônes : nuage = tous les nuages (nébulosité totale), nuage avec L, M ou H = nuages bas, moyens ou hauts, lignes horizontales = brouillard.',   // TARKISTA
    'cloud.info.total': 'Nébulosité totale, c\'est-à-dire toutes les couches de nuages réunies.',   // TARKISTA
    'cloud.info.fog': 'Le brouillard repose sur la prévision de visibilité du modèle : plus la zone est blanche, plus la visibilité est faible. La visibilité peut aussi baisser à cause de la pluie ou de la neige. Les petits brouillards de vallée, de lac et de rivière peuvent manquer. Le brouillard n\'affecte pas le pourcentage de visibilité des aurores. ECMWF ne fournit pas de prévision de brouillard.',   // TARKISTA
    'wind.surface.aria': 'Vent en surface, {h}',
    'wind.850.aria': 'Vent à 850 hPa, environ {h}',
    'wind.500.aria': 'Vent à 500 hPa, environ {h}',
    'wind.300.aria': 'Vent à 300 hPa, environ {h}',
    'wind.surface.name': 'surface ({h})', 'wind.850.name': '850 hPa (~{h})',
    'wind.500.name': '500 hPa (~{h})', 'wind.300.name': '300 hPa (~{h})',
    'wind.unavailable': '{model} ne fournit pas cette altitude',
    'wind.loading': 'Chargement des données de vent : {level}…',
    'wind.failed': 'Échec du chargement des données de vent.',
    'menu.aurora': 'Aurores boréales',
    'aurora.infoBtn': 'Légende et informations sur les aurores',
    'aurora.infoBtnTitle': 'Infos',
    'menu.cameras': 'Caméras',

    'settings.title': 'Réglages',
    'settings.language': 'Langue',
    'settings.haptics': 'Retour haptique',   // TARKISTA
    'settings.buttons': 'Boutons visibles',
    'btnName.locate': 'Ma position',
    'btnName.aurora': 'Aurores boréales',
    'btnName.cameras': 'Caméras',
    'places.title': 'Mes lieux',   // TARKISTA (käännetty 26.11.)
    'btn.places': 'Activer ou désactiver Mes lieux',   // TARKISTA (käännetty 26.11.)
    'places.list': 'Liste Mes lieux',   // TARKISTA (käännetty 26.11.)
    'places.empty': 'Aucun lieu enregistré. Enregistrez un lieu en touchant la carte puis l’étoile {star} du drapeau, ou par un appui long sur la carte.',   // TARKISTA (käännetty 26.11.)
    'places.count': '{n}/{max}',   // sama kaikilla kielillä
    'settings.testing': 'Tests',   // TARKISTA (käännetty 26.11.)
    'settings.proMode': 'Mode Pro',   // TARKISTA (käännetty 26.11.)
    'dev.title': 'Version de développement',   // TARKISTA (käännetty 26.11.)
    'dev.source': 'Source',   // TARKISTA (käännetty 26.11.)
    'dev.debug': 'Mode débogage',   // TARKISTA (käännetty 26.11.)
    'settings.developer': 'Développeur',   // TARKISTA
    'settings.proTest': 'Mode Pro (test)',   // TARKISTA (käännetty 26.11.)
    'settings.devTools': 'Outils de développement',   // TARKISTA (käännetty 26.11.)
    'settings.devRc': 'Boutique de test RevenueCat',   // TARKISTA (käännetty 26.11.)
    'dev.unlocked': 'Le commutateur Outils de développement est maintenant affiché dans Réglages',   // TARKISTA (käännetty 26.11.)
    'dev.locked': 'Outils de développement masqués',   // TARKISTA (käännetty 26.11.)
    'dev.hapticTest': 'Test haptique',   // TARKISTA (käännetty 26.11.)
    'dev.errTest': 'Envoyer une erreur de test',   // TARKISTA (käännetty 26.11.)
    'dev.errTest.ok': 'Envoyé (HTTP 200)',   // TARKISTA (käännetty 26.11.)
    'dev.errTest.fail': 'Non envoyé ({code})',   // TARKISTA (käännetty 26.11.)
    'dev.errTest.off': 'Signalement des erreurs désactivé (ERR_API vide)',   // TARKISTA (käännetty 26.11.)
    'pro.mode.open': 'Ouvert',   // TARKISTA (käännetty 26.11.)
    'pro.mode.free': 'Gratuit',   // TARKISTA (käännetty 26.11.)
    'pro.mode.pro': 'Pro',   // TARKISTA (käännetty 26.11.)
    'pro.f.cloudLayers.name': 'Couches nuageuses',   // TARKISTA (käännetty 26.11.)
    'pro.f.cloudLayers.desc': 'Voyez si les nuages sont bas, moyens ou hauts. Un voile de nuages hauts ne cache pas toujours l’aurore.',   // TARKISTA (käännetty 26.11.)
    'pro.f.fog.name': 'Brouillard',   // TARKISTA (käännetty 26.11.)
    'pro.f.fog.desc': 'Voyez où le brouillard masque la vue même par ciel dégagé.',   // TARKISTA (käännetty 26.11.)
    'pro.f.windLevels.name': 'Vents par altitude',   // TARKISTA (käännetty 26.11.)
    'pro.f.windLevels.desc': 'Voyez dans quelle direction les nuages se déplacent selon l’altitude.',   // TARKISTA (käännetty 26.11.)
    'pro.f.modelsAll.name': 'Tous les modèles',   // TARKISTA (käännetty 26.11.)
    'pro.f.modelsAll.desc': 'HARMONIE, ICON-EU et la prévision éditée de l’Institut météorologique finlandais : des prévisions nuageuses plus précises pour les pays nordiques.',   // TARKISTA (käännetty 26.11.)
    'pro.f.places.name': 'Mes lieux',   // TARKISTA (käännetty 26.11.)
    'pro.f.places.desc': 'La version gratuite enregistre {n} lieux, Pro {max}.',   // TARKISTA
    'pro.f.generic.name': 'Fonction Pro',   // TARKISTA (käännetty 26.11.)
    'pro.f.generic.desc': 'Cette fonction fait partie de Pro.',   // TARKISTA (käännetty 26.11.)
    // Revontulihälytykset (2026-11-02, päätökset 29 ja 30)
    'alerts.title': 'Alertes aurores',   // TARKISTA
    'alerts.enable': 'M’avertir des aurores',   // TARKISTA
    'alerts.own': 'Ma position',   // TARKISTA
    'alerts.ownSub': 'Mise à jour à l’ouverture de l’app',   // TARKISTA
    'alerts.ownUnknown': 'Position inconnue : autorisez l’accès à la position',   // TARKISTA
    'alerts.noPlaces': 'Ajoutez des lieux à Mes lieux avec l’étoile de la barre rapide.',   // TARKISTA
    'alerts.phase': 'Phase de test : les alertes et leurs seuils seront affinés grâce aux retours des testeurs.',   // TARKISTA
    'alerts.appOnly': 'Les alertes ne fonctionnent que dans l’app.',   // TARKISTA
    'alerts.unavailable': 'Les notifications ne sont pas disponibles dans cette version.',   // TARKISTA
    'alerts.err': 'Impossible d’activer les alertes. Nouvel essai à l’ouverture de l’app.',   // TARKISTA
    'alerts.denied': 'Les notifications sont bloquées dans les réglages du téléphone. Autorisez les notifications d’Aurora pour recevoir les alertes.',   // TARKISTA
    'alerts.notAllowed': 'Les notifications n’ont pas été autorisées, les alertes restent désactivées.',   // TARKISTA
    'alerts.permTitle': 'Autoriser les notifications',   // TARKISTA
    'alerts.permText': 'Aurora vous avertit quand des aurores peuvent être visibles à votre position ou dans les lieux choisis. Votre position et vos lieux ne sont enregistrés sur aucun serveur. Pour envoyer les alertes, le téléphone s’abonne aux alertes de sa zone (environ 50 km) via le service de notifications de Google, qui voit donc cette zone approximative.',   // TARKISTA
    'alerts.permOk': 'Continuer',   // TARKISTA
    'alerts.ok': 'OK',   // TARKISTA
    'alerts.status': 'Zones abonnées : {n}',   // TARKISTA
    'alerts.sum.on1': 'Activées · 1 lieu',   // TARKISTA (käännetty 26.11.)
    'alerts.sum.onN': 'Activées · {n} lieux',   // TARKISTA (käännetty 26.11.)
    'alerts.sum.off': 'Désactivées',   // TARKISTA (käännetty 26.11.)
    'alerts.sum.denied': 'Notifications bloquées',   // TARKISTA (käännetty 26.11.)
    'alerts.sum.noLoc': 'Position manquante',   // TARKISTA (käännetty 26.11.)
    'alerts.places': 'Lieux',   // TARKISTA (käännetty 26.11.)
    'alerts.locUnknown': 'Position inconnue',   // TARKISTA (käännetty 26.11.)
    'alerts.outside': 'Hors de la zone d’alertes · aucune alerte',   // TARKISTA
    'alerts.region': 'Pour l’instant, les alertes couvrent {lat0}–{lat1}° N, {lon0} – {lon1}.',   // TARKISTA
    'alerts.locLast': 'Position inconnue · alertes pour la dernière zone connue',   // TARKISTA (käännetty 26.11.)
    'alerts.openSettings': 'Ouvrir les réglages',   // TARKISTA (käännetty 26.11.)
    'alerts.openSettingsAndroid': 'Ouvrez Paramètres du téléphone > Applications > Aurora.',   // TARKISTA (käännetty 26.11.)
    'alerts.addPlace': 'Ajoutez un lieu avec l’étoile',   // TARKISTA (käännetty 26.11.)
    'alerts.sens.title': 'Sensibilité',   // TARKISTA
    'alerts.sens.now': 'Chances maintenant',   // TARKISTA
    'alerts.sens.bz': 'Vent solaire (Bz)',   // TARKISTA
    'alerts.sens.h': 'Sensible',   // TARKISTA
    'alerts.sens.n': 'Normal',   // TARKISTA
    'alerts.sens.v': 'Sûr',   // TARKISTA
    'alerts.sens.more': 'Plus d’alertes',   // TARKISTA
    'alerts.sens.less': 'Cas nets seulement',   // TARKISTA
    'alerts.sens.reset': 'Rétablir par défaut',   // TARKISTA
    'alerts.sens.note': 'La couverture nuageuse est toujours prise en compte.',   // TARKISTA
    'alerts.sens.aria': '{name} : {level}, {value}',   // TARKISTA
    'alert.report.tab': '{i} / {n}',
    'alert.report.overSens': ' (au-dessus de ta limite de sensibilité)',   // TARKISTA
    'alert.report.prev': 'Alerte précédente',   // TARKISTA
    'alert.report.next': 'Alerte suivante',   // TARKISTA
    'pro.f.alerts.name': 'Alertes aurores',   // TARKISTA
    'pro.f.alerts.desc': 'Une notification quand des aurores peuvent être visibles à votre position ou dans vos lieux.',   // TARKISTA
    'pro.restore': 'Restaurer les achats',   // TARKISTA (käännetty 26.11.)
    'pro.noPurchases': 'Les achats ne sont pas encore disponibles',   // TARKISTA (käännetty 26.11.)
    'pro.back': 'Retour',   // TARKISTA
    'pro.seePlans': 'Voir les offres Pro',   // TARKISTA
    'pro.buy.title': 'Aurora Atlas Pro',   // TARKISTA
    'pro.buy.fine': 'Toutes les offres débloquent les mêmes fonctions Pro. Vous pouvez résilier l’abonnement à tout moment dans les réglages de la boutique.',   // TARKISTA
    'pro.terms': 'Conditions d’utilisation',   // TARKISTA
    'pro.privacy': 'Politique de confidentialité',   // TARKISTA
    'pro.testPurchase': 'Achat test, aucun débit',   // TARKISTA
    'pro.pricesLoading': 'Chargement des prix…',   // TARKISTA
    'pro.pricesFailed': 'Impossible d’obtenir les prix de la boutique. Vérifiez la connexion et réessayez.',   // TARKISTA
    'pro.retry': 'Réessayer',   // TARKISTA
    'pro.buy.renew.ios': 'Les abonnements de 6 mois et 1 an se renouvellent automatiquement au même prix, sauf résiliation au moins 24 heures avant la fin de la période. Le paiement est débité de votre compte Apple à la confirmation de l’achat. Gérez ou résiliez l’abonnement dans les réglages de votre compte App Store. Pro 7 jours ne se renouvelle pas.',   // TARKISTA
    'pro.buy.renew.android': 'Les abonnements de 6 mois et 1 an se renouvellent automatiquement au même prix jusqu’à leur résiliation. Le paiement est débité de votre compte Google Play. Résiliez à tout moment dans Google Play, rubrique Paiements et abonnements ; la résiliation prend effet à la fin de la période. Pro 7 jours ne se renouvelle pas.',   // TARKISTA
    'pro.buying': 'En attente de la boutique…',   // TARKISTA
    'pro.bought': 'Merci ! Pro est maintenant actif.',   // TARKISTA
    'pro.restoring': 'Restauration des achats…',   // TARKISTA
    'pro.restored': 'Achats restaurés. Pro est actif.',   // TARKISTA
    'pro.restoreNone': 'Aucun achat actif trouvé.',   // TARKISTA
    'pro.err.notActive': 'L’achat a été enregistré, mais Pro n’est pas encore actif. Essayez Restaurer les achats dans un instant.',   // TARKISTA
    'pro.err.pending': 'L’achat est en attente d’approbation. Pro sera activé dès que la boutique l’aura confirmé.',   // TARKISTA
    'pro.err.network': 'Pas de connexion à la boutique. Vérifiez la connexion et réessayez.',   // TARKISTA
    'pro.err.store': 'La boutique n’a pas pu traiter l’achat. Réessayez plus tard.',   // TARKISTA
    'pro.err.other': 'L’achat a échoué. Veuillez réessayer.',   // TARKISTA
    'pro.err.restore': 'La restauration des achats a échoué. Veuillez réessayer.',   // TARKISTA
    'pro.prod.pass7d.name': 'Pro 7 jours',   // TARKISTA (päätös 98)
    'pro.prod.pass7d.sub': 'Sans renouvellement',   // TARKISTA (päätös 98)
    'pro.prod.pass7d.per': 'paiement unique',   // TARKISTA
    'pro.prod.m6.name': 'Pro 6 mois',   // TARKISTA (päätös 98)
    'pro.prod.m6.sub': 'Renouvelé tous les 6 mois, résiliable à tout moment',   // TARKISTA
    'pro.prod.m6.per': '/ 6 mois',   // TARKISTA
    'pro.prod.y1.name': 'Pro 1 an',   // TARKISTA (päätös 98)
    'pro.prod.y1.sub': 'Renouvelé chaque année, résiliable à tout moment',   // TARKISTA
    'pro.prod.y1.per': '/ an',   // TARKISTA
    'pro.status.off': 'Inactif',   // TARKISTA
    'pro.status.on': 'Actif',   // TARKISTA
    'pro.status.until': 'Actif jusqu’au {date}',   // TARKISTA
    'pro.status.renews': 'Renouvellement le {date}',   // TARKISTA
    'pro.status.untilToday': 'Actif aujourd’hui jusqu’à {time}',   // TARKISTA
    'pro.status.renewsToday': 'Renouvellement aujourd’hui à {time}',   // TARKISTA
    'pro.todayAt': 'aujourd’hui à {time}',   // TARKISTA
    'pro.view.status': 'État',   // TARKISTA
    'pro.view.product': 'Produit',   // TARKISTA
    'pro.view.purchased': 'Acheté le',   // TARKISTA
    'pro.view.expires': 'Fin',   // TARKISTA
    'pro.view.renews': 'Renouvellement',   // TARKISTA
    'pro.view.renewal': 'Renouvellement auto',   // TARKISTA
    'pro.view.autoRenew': 'Se renouvelle automatiquement',   // TARKISTA
    'pro.view.cancelled': 'Annulé, ne sera pas renouvelé',   // TARKISTA
    'pro.view.manage': 'Gérer l’abonnement',   // TARKISTA
    'pro.view.manageNote.ios': 'Vous pouvez annuler ou modifier l’abonnement dans la gestion des abonnements d’Apple.',   // TARKISTA
    'pro.view.manageNote.android': 'Vous pouvez annuler ou modifier l’abonnement dans les paramètres d’abonnement de Google Play.',   // TARKISTA
    'pro.view.morePass': 'Acheter plus de jours',   // TARKISTA
    'pro.view.morePassNote': 'Un nouveau Pro 7 jours prend le relais à la fin de l’actuel.',   // TARKISTA (päätös 98)
    'pro.view.subscribe': 'Ou abonnez-vous',   // TARKISTA
    'pro.view.overlap': 'Pro 6 mois et Pro 1 an commencent dès l’achat. Les jours restants de Pro 7 jours se chevauchent et ne sont pas remboursés.',   // TARKISTA (päätös 98)
    'pro.b.alerts': 'Alertes aurores',   // TARKISTA
    'pro.b.cloudLayers': 'Nuages bas, moyens et hauts',   // TARKISTA
    'pro.b.fog': 'Brouillard sur la carte',   // TARKISTA
    'pro.b.cloudsFog': 'Nuages bas, moyens et hauts, et brouillard',   // TARKISTA
    'pro.b.windLevels': 'Vents par altitude',   // TARKISTA
    'pro.b.satelliteClouds': 'Image satellite des nuages',   // TARKISTA
    'pro.b.modelsAll': 'Tous les modèles sur la carte : HARMONIE, ICON-EU et la prévision des météorologues',   // TARKISTA
    'pro.b.places': '{n} lieux enregistrés',   // TARKISTA
    'pro.f.satelliteClouds.name': 'Nuages satellite',   // TARKISTA
    'pro.f.satelliteClouds.desc': 'La dernière image satellite montre où sont les nuages en ce moment.',   // TARKISTA
    'places.save': 'Enregistrer',   // TARKISTA (käännetty 26.11.)
    'places.cancel': 'Annuler',   // TARKISTA (käännetty 26.11.)
    'places.delete': 'Supprimer',   // TARKISTA (käännetty 26.11.)
    'places.rename': 'Renommer',   // TARKISTA (käännetty 26.11.)
    'places.saveTitle': 'Enregistrer le lieu',   // TARKISTA (käännetty 26.11.)
    'places.renameTitle': 'Renommer le lieu',   // TARKISTA (käännetty 26.11.)
    'places.deleteTitle': 'Supprimer le lieu',   // TARKISTA (käännetty 26.11.)
    'places.deleteConfirm': 'Supprimer « {name} » de Mes lieux ?',   // TARKISTA (käännetty 26.11.)
    'places.searching': 'Recherche du nom du lieu…',   // TARKISTA (käännetty 26.11.)
    'places.noName': 'Aucun nom de lieu trouvé, coordonnées proposées.',   // TARKISTA (käännetty 26.11.)
    'places.saved': 'Enregistré : {name}',   // TARKISTA (käännetty 26.11.)
    'places.deleted': 'Supprimé : {name}',   // TARKISTA (käännetty 26.11.)
    'places.full': '{n} lieux au maximum. Supprimez-en un avant d’en enregistrer un nouveau.',   // TARKISTA (käännetty 26.11.)
    'places.flagSave': 'Enregistrer dans Mes lieux',   // TARKISTA (käännetty 26.11.)
    'places.flagSaved': 'Lieu enregistré {name}, supprimer',   // TARKISTA (käännetty 26.11.)
    'places.storeErr': 'Impossible d’enregistrer le lieu.',   // TARKISTA (käännetty 26.11.)
    'places.readOnly': 'Mes lieux ont été enregistrés par une version plus récente et ne peuvent pas être modifiés dans cette version.',   // TARKISTA (käännetty 26.11.)
    'settings.clock': 'Format de l\'heure',
    'settings.distance': 'Distances',

    'cam.all': 'Toutes les caméras',
    'cam.dialog': 'Caméra d\'aurores',
    'cam.gridDialog': 'Toutes les caméras d\'aurores',
    'cam.youtube': 'Regarder sur YouTube',
    'cam.noPreview': 'Aperçu indisponible pour le moment — utilisez le lien YouTube ci-dessus.',
    'cam.photoBy': 'Image : {author} · YouTube',
    'cam.view.N': 'Orientée au nord',   // TARKISTA
    'cam.view.NE': 'Orientée au nord-est',   // TARKISTA
    'cam.view.E': 'Orientée à l’est',   // TARKISTA
    'cam.view.SE': 'Orientée au sud-est',   // TARKISTA
    'cam.view.S': 'Orientée au sud',   // TARKISTA
    'cam.view.SW': 'Orientée au sud-ouest',   // TARKISTA
    'cam.view.W': 'Orientée à l’ouest',   // TARKISTA
    'cam.view.NW': 'Orientée au nord-ouest',   // TARKISTA
    'cam.view.allsky': 'Caméra plein ciel',   // TARKISTA
    'cam.view.rotating': 'Caméra rotative à 360°',   // TARKISTA
    'cam.othersHeading': 'Aperçu indisponible :',
    'cam.thumbAlt': '{name} — miniature',
    'cam.notLive': 'Le direct est interrompu',   // TARKISTA
    'cam.noBroadcast': 'Pas de diffusion',   // TARKISTA
    'cam.playVideo': 'Lire la vidéo en direct',   // TARKISTA
    'cam.static': 'Ne change pas (image fixe ?)',
    'cam.stale': 'Pas de mise à jour ({age})',
    'cam.type.still': 'Image fixe',   // TARKISTA
    'cam.type.image': 'Image YouTube',   // TARKISTA
    'cam.type.video': 'Vidéo',   // TARKISTA
    'cam.source': 'Source : {owner}',   // TARKISTA
    'cam.fetchedAt': 'Image récupérée {time}',   // TARKISTA
    'cam.lastImage': 'Dernière image {time}',   // TARKISTA
    'cam.imageFailed': 'L\'image ne se charge pas',   // TARKISTA
    'cam.offlineBroadcast': 'La diffusion n\'est pas en cours',   // TARKISTA
    'cam.stillOff': 'La caméra ne capture pas en ce moment',   // TARKISTA
    'cam.imageBy': 'Image : {owner}',   // TARKISTA
    'cam.loadHeavy': 'Afficher l\'image ({size})',   // TARKISTA
    'cam.mb': '{n} Mo',   // TARKISTA
    'cam.kb': '{n} ko',   // TARKISTA
    'about.stillCam': 'Caméra d\'aurores (image)',   // TARKISTA
    'time.lt1min': 'moins d\'1 min',
    'time.min': '{n} min',
    'time.h': '{n} h',

    'slider.aria': 'Heure de la prévision, heures à partir de maintenant',
    'time.now': 'Maintenant',
    'time.nowAt': 'Maintenant · {time}',
    'offset.h': '{sign}{h} h', 'offset.m': '{sign}{m} min', 'offset.hm': '{sign}{h} h {m} min',
    'chip.aurora': 'Aurores',
    'chip.clouds': 'Nébulosité',

    'place.own': 'Ma position',

    'locate.insecure': 'La localisation nécessite une connexion sécurisée (https).',
    'locate.unsupported': 'La localisation n\'est pas disponible dans ce navigateur.',
    'locate.working': 'Localisation en cours…',
    'locate.err1': 'L\'autorisation de localisation est bloquée. iPhone : Réglages → Confidentialité et sécurité → Service de localisation → Sites web Safari (ou Brave) → « Lorsque l\'app est active », puis autorisez la localisation pour ce site depuis le menu de la barre d\'adresse. Android : icône du cadenas dans la barre d\'adresse → Autorisations → Position.',   // TARKISTA
    'locate.err2': 'Impossible de déterminer votre position pour le moment. Vérifiez que la localisation est activée et réessayez.',
    'locate.err3': 'La localisation a pris trop de temps. Réessayez (le GPS est plus rapide en extérieur) ou vérifiez la localisation.',

    'aurora.class.low': 'Faible',
    'aurora.class.mid': 'Modérée',
    'aurora.class.high': 'Bonne',
    'aurora.info.title': 'Aurores boréales sur la carte',
    'aurora.info.p1': 'La couleur indique la probabilité, selon le modèle OVATION de la NOAA, que des aurores soient visibles dans le ciel au-dessus de cette case. En dessous de {min} %, rien n\'est coloré ; au-dessus, {n} paliers réguliers.',
    'aurora.info.p2': 'OVATION est une prévision à court terme d\'environ 30 à 90 minutes (NOAA SWPC, mise à jour toutes les 5 minutes environ). {updated} L\'application ne la prolonge pas : lorsque vous déplacez la chronologie, les aurores affichent toujours cette prévision et les nuages l\'heure choisie.',
    'wind.info.btn': 'À propos du vent',   // TARKISTA
    'wind.info.title': 'Le vent sur la carte',   // TARKISTA
    'wind.info.p1': 'Les traits mobiles indiquent la direction du vent : plus ils vont vite et loin, plus le vent est fort. Le vent provient du même modèle que les nuages ({model}), donc le déplacement des nuages et le vent concordent. La ligne du temps montre le vent des prochaines heures. Choisissez l’altitude sous le bouton du vent.',   // TARKISTA
    'wind.info.surface': 'Vent au sol. Indique le ressenti sur votre lieu de prise de vue : refroidissement éolien, vibrations du trépied et déplacement du brouillard ou des nuages bas.',   // TARKISTA
    'wind.info.850': 'Altitude des nuages bas. Montre d’où arrivent les nuages et les averses de neige dans les prochaines heures : utile pour savoir si le ciel va se dégager ou se couvrir.',   // TARKISTA
    'wind.info.500': 'Nuages moyens et circulation générale. Les dépressions et leurs vastes zones nuageuses se déplacent à peu près avec ce vent.',   // TARKISTA
    'wind.info.300': 'Altitude du courant-jet. Il transporte de fins nuages élevés (cirrus) qui peuvent atténuer l’aurore même si, du sol, le ciel paraît presque dégagé.',   // TARKISTA
    'wind.info.tip': 'Astuce : regardez ensemble la carte des nuages et le vent à {h}. Si le vent souffle d’une zone nuageuse vers vous, l’éclaircie peut vite finir ; s’il souffle dans l’autre sens, le ciel peut se dégager.',   // TARKISTA
    'aurora.times': 'Prévision jusqu\'à {until}, mise à jour à {time}.',

    'flag.clouds': 'Nébulosité',   // TARKISTA
    'flag.aurora': 'Aurores',
    'flag.auroraNow': 'Aurores (maintenant)',
    'flag.wind': 'Vent',
    'flag.windAt': 'Vent {h}',


    'chip.outsideArea': 'Hors zone',
    'note.outsideArea': 'Le modèle météo choisi ne couvre pas ce point. Essayez un autre modèle.',   // TARKISTA
    'noData': 'Pas de données',   // TARKISTA
    'nav.directions': 'Itinéraire',   // TARKISTA
    'nav.choose': 'Ouvrir l’itinéraire dans',   // TARKISTA
    'nav.chooseHint': 'Votre choix est mémorisé. Vous pouvez le modifier dans les réglages.',   // TARKISTA
    'nav.apple': 'Plans d’Apple',   // TARKISTA
    'nav.ask': 'Demander',   // TARKISTA
    'nav.finding': 'Recherche de la route la plus proche…',   // TARKISTA
    'nav.snapped': 'Itinéraire vers la route la plus proche, à {d} du point',   // TARKISTA
    'settings.navApp': 'Itinéraire',   // TARKISTA
    'note.kpEstimate': 'La probabilité d\'aurores est une estimation fondée sur la prévision de l\'indice Kp (données OVATION indisponibles).',

    'clouds.loading': 'Chargement des données nuageuses : {model}…',
    'clouds.failed': 'Échec du chargement du modèle météo « {model} ».',
    'err.maplib': 'Impossible de charger la bibliothèque de carte (CDN inaccessible). Les chances fonctionnent toujours : appuyez sur le bouton de position à droite.',
    'err.ovation': 'Impossible de charger les données d\'aurores (NOAA inaccessible). Réessayez dans un instant.',
    'net.partial': '{src} : pas de connexion, données de {when} affichées',   // TARKISTA
    'net.bar.off': 'Pas de connexion internet',
    'net.bar.offStale': 'Pas de connexion internet – données de {when}',   // TARKISTA
    'net.bar.back': 'Connexion rétablie – mise à jour des données',   // TARKISTA
    'net.bar.close': 'Fermer',
    'net.at': '{time}',   // sama kuin en: net.partial sisältää jo 'de'
    'net.atDay': '{day} {time}',
    'net.src.clouds': 'Nuages',
    'net.src.wind': 'Vent',
    'net.src.sat': 'Image satellite',   // TARKISTA
    'net.src.ovation': 'Aurores',
    'net.src.kp': 'Kp',
    'net.src.spacewx': 'Météo spatiale',
    'err.cloudsFailed': 'Échec du chargement de la couche nuageuse ({status}) — la météo du point fonctionne toujours. Nouvel essai en arrière-plan.',

    // Infoikkuna, säävalikko, aikajana, avaruussää (2026-10)
    'btn.weather': 'Météo : nuages et vent',   // TARKISTA
    'btn.windToggle': 'Activer ou désactiver le vent',   // TARKISTA
    'btn.info': 'Conditions d’aurores : détails',   // TARKISTA
    'menu.weather': 'Météo',   // TARKISTA
    'btnName.weather': 'Météo',   // TARKISTA
    'btnName.info': 'Info',   // TARKISTA
    'settings.model': 'Modèle',   // TARKISTA (lyhyt: 360 px:n näytöllä tila ei riitä)
    'model.quick': 'Changer de modèle météo',   // TARKISTA
    'model.noCover': 'Le modèle ne couvre pas ce lieu',   // TARKISTA
    'settings.updatedAt': 'Mis à jour {time}',   // TARKISTA
    'settings.about': 'À propos et sources',   // TARKISTA
    'settings.weatherSources': 'Données météo : ECMWF, DWD, Institut météorologique finlandais · Aurores : NOAA SWPC',   // TARKISTA
    'about.map': 'Données cartographiques',   // TARKISTA
    'about.tiles': 'Tuiles cartographiques',   // TARKISTA
    'about.schema': 'Schéma des tuiles',   // TARKISTA
    'about.coast': 'Côtes aux zooms éloignés',   // TARKISTA
    'about.terrain': 'Ombrage du relief',   // TARKISTA
    'about.ecmwf': 'Nuages et vent (IFS)',   // TARKISTA
    'about.dwd': 'Nuages et vent (ICON-EU)',   // TARKISTA
    'about.ecmwfNote': 'Modifié : zone recadrée, grille allégée et compressée en images. L’ECMWF décline toute responsabilité pour toute erreur ou omission dans les données, leur disponibilité ou toute perte ou dommage résultant de leur utilisation.',   // TARKISTA
    'about.dwdNote': 'Modifié : grille recadrée et allégée, affichée sur la carte.',   // TARKISTA
    'about.oss': 'Licences open source',   // TARKISTA
    'about.fmi': 'Nuages et vent (HARMONIE), nébulosité de cette nuit (prévision éditée)',   // TARKISTA
    'about.kunnatFi': 'Limites communales, Finlande (nom proposé pour les lieux enregistrés)',   // TARKISTA
    'about.kunnatSe': 'Limites communales, Suède (nom proposé pour les lieux enregistrés)',   // TARKISTA
    'about.kunnatNo': 'Limites communales, Norvège (nom proposé pour les lieux enregistrés)',   // TARKISTA
    'about.noaa': 'Prévision des aurores et météo spatiale',   // TARKISTA
    'about.youtube': 'Caméras d’aurores (images et noms)',   // TARKISTA
    'about.maplibre': 'Bibliothèque cartographique',   // TARKISTA
    'about.icons': 'Icônes',   // TARKISTA
    'about.fonts': 'Polices',   // TARKISTA
    'time.backNow': 'Revenir à maintenant',   // TARKISTA
    'info.ownBtn': 'Ma position',   // TARKISTA
    'info.pointBtn': 'Point choisi',   // TARKISTA
    'info.locSeg': 'Position',   // TARKISTA
    'info.locOff': 'Position non disponible',   // TARKISTA
    'info.pickHint': 'Choisissez un point en touchant la carte.',   // TARKISTA
    'night.cls.great': 'excellente',   // TARKISTA
    'night.tip.chance': 'Chances {p}',   // TARKISTA
    'night.tip.clouds': 'Nébulosité {c}',   // TARKISTA
    'night.src': 'Nuages heure par heure, aurores selon le Kp de la NOAA par périodes de 3 heures (période en cours : estimation en temps réel, suivantes : prévision). Indicatif.',   // TARKISTA
    'night.best': 'Meilleur moment : {times}',   // TARKISTA
    'night.bestTitle': 'Meilleur moment',   // TARKISTA
    'night.none': 'Pas de bonnes chances cette nuit',   // TARKISTA
    'night.loading': 'Chargement de la prévision nuageuse…',   // TARKISTA
    'night.noDark': 'Pas d’obscurité cette nuit : le soleil ne descend pas assez bas.',   // TARKISTA
    'night.cls.weak': 'faible',   // TARKISTA
    'night.cls.good': 'bonne',   // TARKISTA
    'night.now': 'maint.',   // TARKISTA
    'night.chartAria': 'Graphique de la nuit : chances, aurores, nuages et lune par heure',   // TARKISTA
    'night.chart.chance': 'CHANCES',   // TARKISTA
    'night.chart.aurora': 'AURORES',   // TARKISTA
    'night.chart.clouds': 'NÉBULOSITÉ',   // TARKISTA
    'night.chart.moon': 'LUNE',   // TARKISTA
    'night.tap': 'Faites glisser le doigt sur le graphique pour voir les valeurs de chaque heure.',   // TARKISTA
    'night.fact.dark': 'Obscurité',   // TARKISTA
    'night.fact.moon': 'Lune',   // TARKISTA
    'night.moonRise': 'se lève {t}',   // TARKISTA
    'night.moonSet': 'se couche {t}',   // TARKISTA
    'night.moonUp': 'visible toute la nuit',   // TARKISTA
    'night.moonDown': 'absente',   // TARKISTA
    'night.moon.new': 'Nouvelle lune',   // TARKISTA
    'night.moon.waxCres': 'Premier croissant',   // TARKISTA
    'night.moon.firstQ': 'Premier quartier',   // TARKISTA
    'night.moon.waxGib': 'Gibbeuse croissante',   // TARKISTA
    'night.moon.full': 'Pleine lune',   // TARKISTA
    'night.moon.waneGib': 'Gibbeuse décroissante',   // TARKISTA
    'night.moon.lastQ': 'Dernier quartier',   // TARKISTA
    'night.moon.waneCres': 'Dernier croissant',   // TARKISTA
    'info.tabs': 'Vue',   // TARKISTA
    'info.tab.now': 'Maintenant',   // TARKISTA
    'info.tab.night': 'Cette nuit',   // TARKISTA
    'info.tab.week': '7 jours',   // TARKISTA
    'week.best': 'Meilleure nuit : {date}',   // TARKISTA
    'week.bestSub': 'Chances {p} à {times}',   // TARKISTA
    'week.none': 'Pas de bonnes chances dans les prochains jours',   // TARKISTA
    'week.col.night': 'Nuit',   // TARKISTA
    'week.col.vis': 'Chances',   // TARKISTA
    'week.col.clouds': 'Nuages',   // TARKISTA
    'week.col.kp': 'Kp',   // TARKISTA
    'week.col.moon': 'Lune',   // TARKISTA
    'week.approxSep': 'Indicatif · Kp de la prévision à 27 jours',   // TARKISTA
    'wind.levelsNa': 'Vents en altitude : non disponibles avec ce modèle',   // TARKISTA (käännetty 26.11.)
    'night.cloudSrc': 'Nébulosité : {src}',   // TARKISTA
    'model.change': 'changer de modèle météo',   // TARKISTA (käännetty 26.11.)
    'model.edited': 'FMI (édité)',   // TARKISTA
    'model.edited.src': 'FMI · édité',   // TARKISTA
    'model.name.edited': 'prévision éditée du FMI',   // TARKISTA
    'model.name.harmonie': 'Modèle HARMONIE',   // TARKISTA (käännetty 26.11.)
    'model.name.icon_eu': 'Modèle ICON-EU',   // TARKISTA (käännetty 26.11.)
    'model.name.ecmwf': 'Modèle ECMWF',   // TARKISTA (käännetty 26.11.)
    'model.legend.edited': 'Prévision éditée du FMI (prévisionnistes)',   // TARKISTA
    'model.legend.harmonie': 'Modèle HARMONIE',   // TARKISTA (käännetty 26.11.)
    'model.legend.icon_eu': 'Modèle ICON-EU',   // TARKISTA (käännetty 26.11.)
    'model.legend.ecmwf': 'Modèle ECMWF',   // TARKISTA (käännetty 26.11.)
    'week.srcLegend': 'Nébulosité : {list}',   // TARKISTA
    'week.tap': 'Touchez une nuit pour voir le graphique horaire.',   // TARKISTA
    'week.src': 'Chances à la meilleure heure de la nuit. Nébulosité moyenne du meilleur moment (meilleure heure ±1 h), Kp la valeur prévue la plus élevée de la nuit. Aurores selon la prévision Kp de la NOAA : les trois premières nuits par périodes de 3 heures, ensuite selon la prévision à 27 jours. Indicatif.',   // TARKISTA
    'week.approx': 'indicatif',   // TARKISTA
    'week.approxMax': 'Chances jusqu’à {p} (indicatif)',   // TARKISTA
    'week.noDark': 'Pas d’obscurité',   // TARKISTA
    'week.src27': 'Kp de la prévision à 27 jours.',   // TARKISTA
    'week.kp27Err': 'Prévision Kp à 27 jours indisponible – pas d’estimation d’aurores pour les nuits 4 à 7.',   // TARKISTA
    'gl.title': 'Explications',   // TARKISTA
    'gl.idxScale': 'Les chiffres de l’onglet Maintenant et des onglets Cette nuit / 7 jours ne sont pas directement comparables. Maintenant repose sur le modèle OVATION de la NOAA en temps réel, dont les pourcentages sont bas : des aurores peuvent être visibles dès 20 % environ. Cette nuit et 7 jours reposent sur la prévision Kp, qui donne généralement des chiffres plus élevés dans la même situation.',   // TARKISTA
    'chip.auroraSrc': 'Modèle NOAA',   // TARKISTA
    'gl.idx': 'Les chances % indique dans quelle mesure on peut voir des aurores à cet endroit. Elles combinent l’estimation des aurores, la nébulosité et l’obscurité : si l’un d’eux est nul, les chances le sont aussi. Dans l’onglet Maintenant, l’estimation des aurores vient de la prévision OVATION de la NOAA (environ une heure) ; dans Cette nuit et 7 jours, de la prévision Kp. Plus de 40 % est une bonne chance. Le meilleur moment est les chances les plus élevées de la nuit et une heure de part et d’autre.',   // TARKISTA
    'gl.aurora': 'Aurores % – probabilité d’aurores au-dessus de cet endroit selon le modèle OVATION de la NOAA, pour environ l’heure à venir. Les heures et nuits suivantes sont estimées à partir de la prévision Kp et de la latitude géomagnétique du lieu.',   // TARKISTA
    'gl.clouds': 'Nébulosité – part du ciel couverte de nuages. La prévision vient du modèle choisi dans les réglages (ECMWF, ICON-EU ou HARMONIE). Là où la prévision du modèle choisi s’arrête, ECMWF est utilisé.',   // TARKISTA
    'gl.cloudsMedian': 'La nébulosité du rapport d’aurores est la médiane des modèles météo. Une alerte Bz exige que la médiane soit d’au plus 61,25 %.',   // TARKISTA
    'alert.report.bz10': 'Bz (10 min)',   // TARKISTA
    'gl.bz10.t': 'Bz (10 min)',   // TARKISTA
    'gl.bz10': 'Dans le rapport d’aurores, Bz est une moyenne glissante sur 10 minutes, pas une valeur instantanée. Les alertes Bz reposent sur cette moyenne. Une valeur négative (vers le sud) signifie que l’aurore peut se renforcer. Le graphique Bz montre les valeurs minute par minute sur une période plus longue ; sa valeur peut donc différer de la moyenne du rapport.',   // TARKISTA
    'gl.reportHl': 'Une ligne surlignée dans le rapport dépasse la limite de sensibilité que tu as choisie.',   // TARKISTA
    'gl.dark.t': 'Obscurité',   // TARKISTA
    'gl.dark': 'Nuit noire – période où le soleil est à plus de 6° sous l’horizon. Les aurores se voient le mieux quand le soleil est à plus de 12° sous l’horizon.',   // TARKISTA
    'gl.moon': 'Lune – une lune brillante éclaircit le ciel et les aurores faibles se distinguent moins bien. La phase et la part éclairée indiquent sa luminosité ; le lever et le coucher, quand elle est dans le ciel.',   // TARKISTA
    'info.index': 'Chances',   // TARKISTA
    'info.dark.range': 'Nuit de {from} à {to}',   // TARKISTA
    'info.dark.light': 'Encore clair',   // TARKISTA
    'info.dark.none': 'pas d’obscurité dans les prochaines 24 heures',   // TARKISTA
    'info.dark.all': 'Nuit toute la journée',   // TARKISTA
    'info.dark.allShort': 'Toute la journée',   // TARKISTA
    'info.dark.noneShort': 'Aucune',   // TARKISTA
    'info.verdict.noloc': 'Choisissez un point sur la carte ou autorisez la localisation pour voir les conditions sur place.',   // TARKISTA
    'info.verdict.bright': 'Trop clair : les aurores ne sont pas visibles en ce moment.',   // TARKISTA
    'info.verdict.good': 'Bonnes chances : il y a de l’activité et le ciel est assez dégagé.',   // TARKISTA
    'info.verdict.mid': 'Chances moyennes : l’aurore peut être visible, mais l’activité est faible ou les nuages gênent.',   // TARKISTA
    'info.verdict.cloudy': 'Nuages gênants : il y a de l’activité, mais les nuages bouchent la vue.',   // TARKISTA
    'info.verdict.weak': 'Faibles chances : l’activité aurorale est faible ici en ce moment.',   // TARKISTA
    'info.src.ovation': 'Aurores (NOAA OVATION) : {times}',   // TARKISTA
    'info.src.clouds': 'Nuages : {model}, instant présent.',   // TARKISTA
    'sw.title': 'Météo spatiale',   // TARKISTA
    'sw.source': 'Source : NOAA SWPC (DSCOVR/ACE, OVATION)',   // TARKISTA
    'sw.kp': 'Kp actuel',   // TARKISTA
    'sw.speed': 'Vitesse',   // TARKISTA
    'sw.density': 'Densité',   // TARKISTA
    'sw.power': 'Puissance',   // TARKISTA
    'sw.north': 'nord',   // TARKISTA
    'sw.bzSouth': 'vers le sud',   // TARKISTA
    'sw.bzNorth': 'vers le nord',   // TARKISTA
    'sw.bzSouthFor': 'vers le sud {min} min',   // TARKISTA
    'sw.stale': 'Pas de données récentes (dernière mesure {time}).',   // TARKISTA
    'swc.name.kp': 'Indice Kp',   // TARKISTA
    'swc.name.bz': 'Bz',
    'swc.name.bt': 'Bt',
    'swc.name.speed': 'Vitesse du vent solaire',   // TARKISTA
    'swc.name.density': 'Densité du vent solaire',   // TARKISTA
    'swc.name.power': 'Puissance hémisphérique',   // TARKISTA
    'swc.desc.kp': 'Kp : perturbation du champ magnétique terrestre sur une échelle de 0 à 9, par périodes de 3 heures. Plus la valeur est élevée, plus les aurores sont visibles au sud.',   // TARKISTA
    'swc.desc.bz': 'Bz : orientation nord–sud du champ magnétique. Une valeur négative favorise les aurores.',   // TARKISTA
    'swc.desc.bt': 'Bt : intensité totale du champ magnétique du vent solaire. Un Bt élevé renforce les aurores quand Bz est négatif.',   // TARKISTA
    'swc.desc.speed': 'Vitesse du vent solaire. Un vent rapide (plus de 500 km/s) renforce les aurores.',   // TARKISTA
    'swc.desc.density': 'Densité de particules du vent solaire. Une hausse soudaine annonce souvent l’arrivée d’une perturbation.',   // TARKISTA
    'swc.desc.power': 'Puissance aurorale totale sur l’hémisphère nord (NOAA OVATION). Plus de 50 GW indique une forte activité.',   // TARKISTA
    'swc.open': 'ouvrir le graphique',   // TARKISTA
    'swc.range': 'Période',   // TARKISTA
    'swc.hours': '{n} h',
    'swc.days': '{n} j',   // TARKISTA
    'swc.hint': 'Faites glisser le doigt sur le graphique pour voir les valeurs.',   // TARKISTA
    'swc.arrived': 'Arrivé sur Terre',   // TARKISTA
    'swc.kpPeriod': 'période {range}',   // TARKISTA
    'swc.name.clouds': 'Nébulosité',   // TARKISTA
    'swc.desc.clouds': 'Nébulosité : part du ciel couverte de nuages.',   // TARKISTA
    'swc.transitState': 'En route vers la Terre',   // TARKISTA
    'swc.dataStart': 'Données depuis {time}',   // TARKISTA
    'swc.note.dim': 'La partie grisée a été mesurée dans l’espace et atteindra la Terre dans les prochaines minutes.',   // TARKISTA
    'swc.note.bt': '±Bt : intensité totale du champ. Bz reste toujours à l’intérieur de cette limite.',   // TARKISTA
    'swc.now': 'Maintenant',   // TARKISTA
    'swc.stale': 'Pas de données récentes · dernière mesure {time}',   // TARKISTA
    'swc.kp.observed': 'mesuré',   // TARKISTA
    'swc.kp.estimated': 'estimé',   // TARKISTA
    'swc.kp.predicted': 'prévision',   // TARKISTA
    'swc.kp.estFc': 'Estimé (prévision {v})',   // TARKISTA
    'swc.kpUpdated': 'estimé · mis à jour {time}',   // TARKISTA
    'swc.kpPrevBlock': 'estimé · période précédente {range}',   // TARKISTA
    'gl.kpSrc': 'Les périodes mesurées sont les valeurs préliminaires sur 3 heures de la NOAA, la période en cours est l’estimation en temps réel de la NOAA (mise à jour chaque minute) et les suivantes sont des prévisions.',   // TARKISTA
    'swc.src.l1': 'Source : NOAA SWPC, vent solaire en temps réel au point L1 (1 min).',   // TARKISTA
    'swc.arr.noaa': '{label} : heure d’arrivée sur Terre calculée par la NOAA.',   // TARKISTA
    'swc.arr.calc': '{label} : estimation d’après la distance de L1 (1,5 million de km) et la vitesse actuelle.',   // TARKISTA
    'swc.src.kp': 'Source : NOAA SWPC, Kp planétaire (mesuré et prévision).',   // TARKISTA
    'swc.src.power': 'Source : NOAA SWPC OVATION, toutes les 5 min. Le fichier de la NOAA ne couvre que le jour UTC en cours.',   // TARKISTA
    'swc.chartAria': 'Graphique : {name}',   // TARKISTA

    // Maanosat ja valtameret kartalla (2026-10, oma aineisto, ks. WORLD_LABEL_POINTS)
    'geo.europe': 'Europe',   // TARKISTA
    'geo.asia': 'Asie',   // TARKISTA
    'geo.africa': 'Afrique',   // TARKISTA
    'geo.northAmerica': 'Amérique du Nord',   // TARKISTA
    'geo.southAmerica': 'Amérique du Sud',   // TARKISTA
    'geo.oceania': 'Océanie',   // TARKISTA
    'geo.antarctica': 'Antarctique',   // TARKISTA
    'geo.atlantic': 'Océan Atlantique',   // TARKISTA
    'geo.pacific': 'Océan Pacifique',   // TARKISTA
    'geo.indian': 'Océan Indien',   // TARKISTA
    'geo.arctic': 'Océan Arctique',   // TARKISTA
    'geo.southern': 'Océan Austral',   // TARKISTA
  },
};

// Hälytysten tekstit (päätös 36): alert-texts.js (ladattu ennen tätä) -> avaimet 'alert.*' kaikille kielille,
// myös es/fr (26.11.2026). Sama tiedosto on hälytysajon mallipohjien lähde.
if(typeof AlertTexts !== 'undefined') AlertTexts.mergeInto(I18N);

// Valittu kieli: tallennettu valinta, muuten käyttöjärjestelmän kieli
// (navigator.languages, ensimmäinen tuettu), muuten englanti.
const LANG_KEY = 'rv-lang';
function detectLang(){
  try{ const saved = localStorage.getItem(LANG_KEY); if(saved && LANG_META[saved]) return saved; }catch(e){}
  const prefs = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language || ''];
  for(const raw of prefs){
    const l = String(raw).toLowerCase();
    if(l === 'fi' || l.startsWith('fi-')) return 'fi';
    if(l === 'en' || l.startsWith('en-')) return 'en';
    if(l === 'es' || l.startsWith('es-')) return 'es';
    if(l === 'fr' || l.startsWith('fr-')) return 'fr';
    // Kiina: vain yksinkertaistettu (zh-Hans, zh-CN, zh-SG, pelkkä zh).
    // Perinteinen (zh-Hant, zh-TW, zh-HK, zh-MO) ei ole tuettu -> jatketaan.
    if(l === 'zh' || l.startsWith('zh-hans') || l === 'zh-cn' || l === 'zh-sg' || l.startsWith('zh-cn-') || l.startsWith('zh-sg-')) return 'zh-Hans';
  }
  return LANG_FALLBACK;
}
let LANG = detectLang();
function saveLang(code){ try{ localStorage.setItem(LANG_KEY, code); }catch(e){} }
const langLocale = () => LANG_META[LANG].locale;

// Käännös: t('avain', {nimi: arvo}). Puuttuva -> en -> fi -> avain.
function t(key, vars){
  let s = (I18N[LANG] && I18N[LANG][key]) ?? I18N.en[key] ?? I18N.fi[key] ?? key;
  if(vars) s = s.replace(/\{(\w+)\}/g, (m, k) => vars[k] != null ? vars[k] : '');
  return s;
}
// Staattiset HTML-tekstit: data-i18n (teksti), data-i18n-aria, data-i18n-title.
function applyI18n(root){
  root = root || document;
  root.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-aria]').forEach(el => el.setAttribute('aria-label', t(el.dataset.i18nAria)));
  root.querySelectorAll('[data-i18n-title]').forEach(el => el.setAttribute('title', t(el.dataset.i18nTitle)));
  document.documentElement.lang = LANG_META[LANG].htmlLang;
  const md = document.querySelector('meta[name="description"]');
  if(md) md.setAttribute('content', t('meta.desc'));
  document.title = t('app.name');
}
