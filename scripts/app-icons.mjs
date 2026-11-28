#!/usr/bin/env node
// Sovelluksen kuvakkeet YHDESTÄ lähdekuvasta (ks. OHJE-kaupat.md "Kuvakkeen vaihto"):
//   design/icon/aurora_atlas_master.png  neliö, vähintään 1024 x 1024 PNG, ei läpinäkyvyyttä (skaalataan 1024:ään).
//   node scripts/app-icons.mjs [lähdekuva.png] [--dev-only]
// Luo (28.11.2026, Atlas-perheen kuvaketyyli, ks. ARCHITECTURE.md):
// - iOS: AppIcon 1024 RGB ilman alfaa (koko kuva, iOS pyöristää kulmat), AppIcon-Dev (+ DEV-nauha), käynnistyskuvat.
// - Android: adaptiivinen kuvake (mipmap-anydpi-v26 ic_launcher*.xml, kerrokset 108 dp kaikkiin tiheyksiin) sekä
//   legacy ic_launcher / ic_launcher_round (48 dp). Androidille kuva PIENENNETÄÄN (ANDROID_SCALE) ja häivytetään
//   reunaväriin, jotta symboli pysyy 66 dp:n turva-alueella (ympyrä-, neliö- ja pisaramaski). Dev: sama + DEV-nauha.
// - Play Console: design/icon/play-store-512.png (512, 32-bit, alfa 255).
// - Verkko: icons/icon-192.png, icon-512.png, icon-512-maskable.png (pienennetty, maskable-turva-alue 80 %) ja
//   icons/logo.png (favicon + yläreunan logo).
// Ilmoituskuvake android/.../drawable/ic_stat_aurora.xml on käsin piirretty vektori (ei tämän skriptin piirissä).
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';

const ARGS = process.argv.slice(2);
const DEV_ONLY = ARGS.includes('--dev-only');
const SRC = ARGS.find(a => !a.startsWith('--')) || 'design/icon/aurora_atlas_master.png';
const TMP = 'build/app-icons';
const BG = '#070E20';   // käynnistyskuvan tausta = sovelluksen tausta (manifest background_color)
const RES = 'android/app/src/main/res';
const DPI = {ldpi: .75, mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4};
// Symbolin pienennys Androidin adaptiiviselle kuvakkeelle: turva-alue 66/72 dp = ympyrä, säde 45,8 % kuvan leveydestä.
// Karttalehden kauimmat kulmat ovat lähdekuvassa ~54 % leveydestä keskeltä -> 0,8 -> ~43 % (marginaalia hehkulle).
const ANDROID_SCALE = 0.8;
// PWA:n maskable-kuvake: turva-alue ympyrä, säde 40 % -> 0,72.
const MASKABLE_SCALE = 0.72;

const meta = await sharp(SRC).metadata();
if(meta.width !== meta.height || meta.width < 1024) throw new Error(`${SRC}: koko ${meta.width} x ${meta.height}, pitää olla neliö ja vähintään 1024 x 1024`);
if(meta.hasAlpha){
  const {channels} = await sharp(SRC).stats();
  if(channels[3].min < 255) throw new Error(`${SRC}: kuvassa on läpinäkyvyyttä (iOS-kuvake ei salli sitä)`);
}
const src = await sharp(SRC).removeAlpha().resize(1024, 1024, {kernel: 'lanczos3'}).png().toBuffer();

// Kuvan reunojen keskiväri (pienennettyjen versioiden täyttö).
async function edgeColor(img){
  const {data} = await sharp(img).resize(32, 32).raw().toBuffer({resolveWithObject: true});
  const c = [0, 0, 0]; let n = 0;
  for(let i = 0; i < 32; i++) for(const j of [0, 31]) for(const [x, y] of [[i, j], [j, i]]){
    for(let k = 0; k < 3; k++) c[k] += data[(y * 32 + x) * 3 + k]; n++;
  }
  return c.map(v => Math.round(v / n));
}
// Pienennetty versio: kuva skaalataan, reunat häivytetään pehmeästi reunaväriin (ei näkyvää saumaa).
async function shrink(img, scale){
  const W = 1024, k = Math.round(W * scale), off = Math.round((W - k) / 2), f = Math.round(k * 0.06);
  const [r, g, b] = await edgeColor(img);
  const mask = await sharp(Buffer.from(`<svg width="${k}" height="${k}" xmlns="http://www.w3.org/2000/svg">
    <rect x="${f}" y="${f}" width="${k - 2 * f}" height="${k - 2 * f}" rx="${f}" fill="#fff"/></svg>`))
    .blur(f / 2).extractChannel('alpha').toBuffer();
  const inner = await sharp(await sharp(img).resize(k, k, {kernel: 'lanczos3'}).removeAlpha().toBuffer()).joinChannel(mask).png().toBuffer();
  return sharp({create: {width: W, height: W, channels: 3, background: {r, g, b}}})
    .composite([{input: inner, left: off, top: off}]).removeAlpha().png().toBuffer();
}
// DEV-nauha: oranssi vaakakaista alareunassa, valkoinen "DEV" viivoina (ei fonttia -> sama tulos kaikkialla).
// Kaista pysyy iOS:n pyöristettyjen kulmien ja Androidin turva-alueen sisällä.
function devBand(img){
  const W = 1024, Y0 = 704, H = 200, cy = Y0 + H / 2, h = 112, w = 80, sw = 26, g = 46;
  const x1 = (W - (3 * w + 2 * g)) / 2, x2 = x1 + w + g, x3 = x2 + w + g, t = cy - h / 2, b = cy + h / 2;
  const svg = `<svg width="${W}" height="${W}" xmlns="http://www.w3.org/2000/svg">
    <rect x="0" y="${Y0}" width="${W}" height="${H}" fill="#FF6A2B"/>
    <rect x="0" y="${Y0}" width="${W}" height="6" fill="#0B1630" opacity=".35"/>
    <g fill="none" stroke="#FFFFFF" stroke-width="${sw}" stroke-linejoin="miter" stroke-linecap="square">
      <path d="M${x1} ${t} V${b} H${x1 + w * .45} Q${x1 + w} ${b} ${x1 + w} ${cy} Q${x1 + w} ${t} ${x1 + w * .45} ${t} Z"/>
      <path d="M${x2 + w} ${t} H${x2} V${b} H${x2 + w} M${x2} ${cy} H${x2 + w * .82}"/>
      <path d="M${x3} ${t} L${x3 + w / 2} ${b} L${x3 + w} ${t}" stroke-linecap="butt" stroke-linejoin="bevel"/>
    </g></svg>`;
  return sharp(img).composite([{input: Buffer.from(svg)}]).removeAlpha().png().toBuffer();
}
// Android: adaptiivisen kerrokset 108 dp (kuva sisimmässä 72 dp:ssä, ympärillä reunaväri), läpinäkyvä etuala,
// xml ilman insetiä, sekä legacy ic_launcher (pyöristetty neliö) ja ic_launcher_round (ympyrä) 48 dp.
async function androidIcons(img, name, fgName){
  const [r, g, b] = await edgeColor(img);
  for(const [d, k] of Object.entries(DPI)){
    const dir = path.join(RES, 'mipmap-' + d);
    const full = Math.round(108 * k), inner = Math.round(72 * k), off = Math.round((full - inner) / 2), leg = Math.round(48 * k);
    const layer = await sharp(img).resize(inner, inner, {kernel: 'lanczos3'}).png().toBuffer();
    await sharp({create: {width: full, height: full, channels: 3, background: {r, g, b}}})
      .composite([{input: layer, left: off, top: off}]).png({compressionLevel: 9}).toFile(path.join(dir, name + '_background.png'));
    if(!fgName) await sharp({create: {width: full, height: full, channels: 4, background: {r: 0, g: 0, b: 0, alpha: 0}}})
      .png().toFile(path.join(dir, name + '_foreground.png'));
    for(const [suffix, shape] of [['', `<rect width="${leg}" height="${leg}" rx="${Math.round(leg * .2)}"/>`],
                                  ['_round', `<circle cx="${leg / 2}" cy="${leg / 2}" r="${leg / 2}"/>`]])
      await sharp(img).resize(leg, leg, {kernel: 'lanczos3'}).ensureAlpha()
        .composite([{input: Buffer.from(`<svg width="${leg}" height="${leg}" xmlns="http://www.w3.org/2000/svg">${shape}</svg>`), blend: 'dest-in'}])
        .png({compressionLevel: 9}).toFile(path.join(dir, name + suffix + '.png'));
  }
  const xml = `<?xml version="1.0" encoding="utf-8"?>
<!-- scripts/app-icons.mjs: kerrokset 108 dp, kuva sisimmässä 72 dp:ssä, ei insetiä. -->
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@mipmap/${name}_background" />
    <foreground android:drawable="@mipmap/${fgName || name}_foreground" />
</adaptive-icon>
`;
  for(const f of [name + '.xml', name + '_round.xml']) fs.writeFileSync(path.join(RES, 'mipmap-anydpi-v26', f), xml);
}
function iosIcon(dir, png){
  fs.mkdirSync(dir, {recursive: true});
  fs.writeFileSync(path.join(dir, 'AppIcon-512@2x.png'), png);
  fs.writeFileSync(path.join(dir, 'Contents.json'), JSON.stringify({
    images: [{idiom: 'universal', size: '1024x1024', filename: 'AppIcon-512@2x.png', platform: 'ios'}],
    info: {author: 'xcode', version: 1}}, null, 2) + '\n');
}

const androidSrc = await shrink(src, ANDROID_SCALE);
// Kehitysversio "Aurora Dev": iOS AppIcon-Dev ja Android ic_launcher_dev* (Gradle -PappDev=1).
iosIcon('ios/App/App/Assets.xcassets/AppIcon-Dev.appiconset', await sharp(await devBand(src)).png({compressionLevel: 9}).toBuffer());
await androidIcons(await devBand(androidSrc), 'ic_launcher_dev', 'ic_launcher');
console.log('Dev-kuvakkeet luotu (iOS AppIcon-Dev, Android ic_launcher_dev*)');
if(DEV_ONLY) process.exit(0);

// Käynnistyskuvat (ja iOS-kuvake) capacitor-assetsilla; Androidin kuvakkeet kirjoitetaan sen jälkeen itse yli.
fs.rmSync(TMP, {recursive: true, force: true});
fs.mkdirSync(TMP, {recursive: true});
await sharp(src).toFile(path.join(TMP, 'icon-only.png'));
await sharp(androidSrc).toFile(path.join(TMP, 'icon-background.png'));
await sharp({create: {width: 1024, height: 1024, channels: 4, background: {r: 0, g: 0, b: 0, alpha: 0}}}).png().toFile(path.join(TMP, 'icon-foreground.png'));
// Käynnistyskuva: kuvake (pyöristetyt kulmat) keskellä tummalla taustalla.
const S = 2732, K = 512, R = Math.round(K * 0.225);
const rounded = await sharp(src).resize(K, K).composite([{input: Buffer.from(
  `<svg width="${K}" height="${K}"><rect width="${K}" height="${K}" rx="${R}" ry="${R}"/></svg>`), blend: 'dest-in'}]).png().toBuffer();
for(const f of ['splash.png', 'splash-dark.png'])
  await sharp({create: {width: S, height: S, channels: 3, background: BG}})
    .composite([{input: rounded, left: (S - K) / 2, top: (S - K) / 2}]).png().toFile(path.join(TMP, f));
// Capacitorin pohjan oletuskäynnistyskuvat pois (ei viitattu Contents.jsonissa).
const SPLASH_DIR = 'ios/App/App/Assets.xcassets/Splash.imageset';
for(const f of fs.existsSync(SPLASH_DIR) ? fs.readdirSync(SPLASH_DIR) : [])
  if(/^splash-2732x2732/.test(f)) fs.rmSync(path.join(SPLASH_DIR, f));
execFileSync('npx', ['capacitor-assets', 'generate', '--ios', '--android', '--assetPath', TMP,
  '--iconBackgroundColor', BG, '--splashBackgroundColor', BG, '--splashBackgroundColorDark', BG], {stdio: 'inherit'});

// iOS-kuvake: 1024 RGB ilman alfakanavaa (varmistus capacitor-assetsin jälkeen).
iosIcon('ios/App/App/Assets.xcassets/AppIcon.appiconset', await sharp(src).removeAlpha().png({compressionLevel: 9}).toBuffer());
await androidIcons(androidSrc, 'ic_launcher');

// Verkko (PWA): tavalliset kuvakkeet koko kuvasta, maskable pienennettynä (turva-alue 80 %), favicon/logo.
for(const [f, n] of [['icons/icon-192.png', 192], ['icons/icon-512.png', 512], ['icons/logo.png', 96]])
  await sharp(src).resize(n, n, {kernel: 'lanczos3'}).png({compressionLevel: 9}).toFile(f);
await sharp(await shrink(src, MASKABLE_SCALE)).resize(512, 512, {kernel: 'lanczos3'}).png({compressionLevel: 9}).toFile('icons/icon-512-maskable.png');
// Google Playn kaupan kuvake: 512 x 512, 32-bit PNG (RGBA), täysin peittävä (alfa 255 kaikkialla).
await sharp(src).resize(512, 512, {kernel: 'lanczos3'}).ensureAlpha(1).png({compressionLevel: 9}).toFile('design/icon/play-store-512.png');
fs.rmSync(TMP, {recursive: true, force: true});
console.log('Kuvakkeet luotu: ios/, android/, icons/, design/icon/play-store-512.png');
