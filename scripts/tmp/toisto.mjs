// VALIAIKAINEN: toistuuko Made for Kids -video (Tornio) mykistettynä automaattisesti kuten muut.
import { chromium } from 'playwright';
import fs from 'node:fs';
const IDS = {tornio: 'yqJBRmpOpnM', levi: 'rKfecmmzzw0', sodankyla: 'dnlQtDad6Dk'};
const page0 = id => `<!doctype html><html><head><meta name="referrer" content="strict-origin-when-cross-origin"></head><body style="margin:0;background:#000">
<div id="p"></div><script>
window.__log=[];const t0=Date.now();const L=m=>__log.push(((Date.now()-t0)/1000).toFixed(1)+'s '+m);
var tag=document.createElement('script');tag.src='https://www.youtube.com/iframe_api';document.head.appendChild(tag);
function onYouTubeIframeAPIReady(){new YT.Player('p',{host:'https://www.youtube-nocookie.com',width:480,height:270,videoId:'${id}',
 playerVars:{autoplay:1,mute:1,controls:0,playsinline:1,rel:0,fs:0},
 events:{onReady:e=>{L('ready muted='+e.target.isMuted());e.target.mute();e.target.playVideo();},
  onStateChange:e=>L('state '+e.data),onError:e=>L('ERROR '+e.data)}});}
setInterval(()=>{try{const p=document.querySelector('iframe');}catch(e){}},1000);
</script></body></html>`;
fs.mkdirSync('out/toisto', {recursive: true});
const browser = await chromium.launch({args: ['--autoplay-policy=no-user-gesture-required']});
const res = {};
for (const [name, id] of Object.entries(IDS)) {
  fs.writeFileSync(`toisto-${name}.html`, page0(id));
  const page = await browser.newPage({viewport: {width: 480, height: 270}});
  await page.goto(`http://localhost:8000/toisto-${name}.html`);
  await page.waitForTimeout(25000);
  res[name] = await page.evaluate(() => window.__log);
  await page.screenshot({path: `out/toisto/${name}-api.png`});
  // Sovelluksen oma upotussivu (embed/youtube.html), kuten kamerakortissa
  const p2 = await browser.newPage({viewport: {width: 480, height: 270}});
  await p2.goto(`http://localhost:8000/embed/youtube.html?id=${id}`);
  await p2.waitForTimeout(20000);
  await p2.screenshot({path: `out/toisto/${name}-embed.png`});
  await page.close(); await p2.close();
}
await browser.close();
fs.writeFileSync('out/toisto/loki.json', JSON.stringify(res, null, 1));
console.log(JSON.stringify(res, null, 1));
