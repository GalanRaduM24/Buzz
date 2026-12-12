import {bundle} from '../project/node_modules/@remotion/bundler/dist/index.js';
import {selectComposition,renderMedia,renderStill,openBrowser} from '../project/node_modules/@remotion/renderer/dist/index.js';
import path from 'node:path';
import fs from 'node:fs/promises';
const root=new URL('../',import.meta.url).pathname;
process.chdir(root+'project');
const mode=process.argv[2]??'primary';
const serveUrl=await bundle({entryPoint:path.join(root,'project/src/index.ts'),publicDir:path.join(root,'project/public'),onProgress:p=>{if(p===100)console.log('Production bundle ready.')}});
const browser=await openBrowser('chrome');
const composition=await selectComposition({serveUrl,id:mode==='vertical'?'BuzzVertical':mode==='short'?'BuzzLaunch30':'BuzzLaunch75',puppeteerInstance:browser});
if(mode==='frames'||mode==='vertical-frames'){
 const comp=mode==='vertical-frames'?await selectComposition({serveUrl,id:'BuzzVertical',puppeteerInstance:browser}):composition;
 const frames=[45,120,280,490,735,890,1100,1230,1350,1500,1650,1840,1910,2160];
 for(let i=0;i<frames.length;i+=3)await Promise.all(frames.slice(i,i+3).map(frame=>renderStill({serveUrl,composition:comp,frame,output:root+`qa/${mode}-${String(frame).padStart(4,'0')}.png`,puppeteerInstance:browser,imageFormat:'png'})));
 console.log('Preview frames rendered.');
}else if(mode==='thumbnail'){
 const comp=await selectComposition({serveUrl,id:'BuzzThumbnail',puppeteerInstance:browser});await renderStill({serveUrl,composition:comp,output:root+'buzz-thumbnail.png',puppeteerInstance:browser,imageFormat:'png'});console.log('Thumbnail rendered.');
}else{
 let last=-1;await renderMedia({serveUrl,composition,puppeteerInstance:browser,codec:'h264',audioCodec:'aac',audioBitrate:'320k',crf:17,pixelFormat:'yuv420p',x264Preset:'fast',concurrency:4,outputLocation:root+(mode==='vertical'?'buzz-launch-vertical.mp4':mode==='short'?'buzz-launch-30s.mp4':mode==='preview'?'qa/buzz-preview.mp4':'buzz-launch-75s.mp4'),...(mode==='preview'?{scale:.5,crf:23}:{}),onProgress:p=>{let pc=Math.floor(p.progress*20)*5;if(pc!==last){last=pc;console.log(`${mode} ${pc}%`);}}});console.log(`${mode} complete.`);
}
await browser.close({silent:true});
