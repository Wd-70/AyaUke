// node src/components/mv/works/honeyheart/proto/test.mjs
// 로컬 모듈만 메모리에서 제공한다. 사이트나 dev 서버는 필요 없다.
import { chromium } from 'playwright';
import ts from 'typescript';
import { readFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
const out = 'D:/cache/ayauke-mv/work/honeyheart/proto';
await mkdir(out, { recursive: true });
const browser = await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
try {
  const page = await browser.newPage({viewport:{width:1280,height:720}});
  page.on('pageerror', console.error);
  page.on('console', msg => { if(msg.type()==='error') console.error(msg.text()) });
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.host !== 'test.invalid') return route.abort();
    if (url.pathname === '/') return route.fulfill({contentType:'text/html',body:
      '<style>body{margin:0}</style><canvas width="1280" height="720"></canvas><script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/":"/three/"}}</script><script type="module" src="/works/honeyheart/proto/look.mjs"></script>'});
    let file = url.pathname.slice(1);
    const isThree = file.startsWith('three/');
    if (!path.extname(file)) file += '.ts';
    const base = path.resolve(isThree ? 'node_modules/three' : 'src/components/mv');
    const full = path.resolve(isThree ? 'node_modules' : base,file);
    if(!full.startsWith(base+path.sep)) return route.abort();
    const src = await readFile(full,'utf8');
    const body = file.endsWith('.ts') ? ts.transpileModule(src,{compilerOptions:{
      target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText : src;
    return route.fulfill({body,contentType:'text/javascript'});
  });
  await page.goto('https://test.invalid/');
  await page.waitForFunction(()=>window.draw,{},{timeout:6000});
  for (const t of [0,0.32,0.75]) {
    await page.evaluate(t=>window.draw(t,'pair'),t);
    await page.screenshot({path:path.join(out,'pair-'+t+'.png')});
  }
  for (const mode of ['flat','solid','stage','carousel','project']) {
    const result = await page.evaluate(async mode=>{
      const samples=[];
      for(let i=0;i<50;i++){
        await new Promise(resolve=>requestAnimationFrame(()=>resolve()));
        const start=performance.now();
        window.draw(i/60,mode);
        // 합성까지 강제 완료. 실제 재생보다 보수적인 비교.
        document.querySelector('canvas').getContext('2d').getImageData(640,360,1,1);
        if(i>=10) samples.push(performance.now()-start);
      }
      samples.sort((a,b)=>a-b);
      return [window.gpu,mode,samples[20],samples[37],samples.filter(x=>x<=16.7).length];
    },mode);
    console.log(result);
    await page.screenshot({path:path.join(out,mode+'.png')});
  }
} finally { await browser.close() }
