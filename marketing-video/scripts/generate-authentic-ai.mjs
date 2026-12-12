// Calls the existing application's unchanged production Gemini adapter.
// Only the original website's public campaign artwork is sent to the provider.
import {Gemini} from '../../server/gemini.mjs';
import fs from 'node:fs/promises';
const root=new URL('../',import.meta.url).pathname;
const input={audienceContext:'Buzz First Mile concept study for a sports brand and community creators. Brief: Make the first mile feel possible. Film a true first-timer at a local run club. Show the start, the people, and one reason to come back. Storyboard: Lace up. Show up. Come back. This early draft uses the website concept artwork as stills, not actual run footage. Suggest concrete creative improvements; distinguish draft observations from predictions. No real audience results exist.'};
const asset={path:root+'project/public/first-mile-concept-draft.mp4',mime_type:'video/mp4',duration_seconds:9};
try{
 const output=await new Gemini().hitlab(input,asset);
 await fs.writeFile(root+'project/public/authentic-ai-output.json',JSON.stringify({input,asset:{name:'First Mile — concept draft',duration_seconds:9},...output},null,2));
 console.log('Authentic application AI output saved; provenance:',output.provenance);
}catch(e){
 await fs.writeFile(root+'qa/ai-generation-status.json',JSON.stringify({status:'failed',code:e.code??'PROVIDER_ERROR',message:e.code?'Application AI provider did not complete generation':'Generation failed; details withheld to protect secrets'},null,2));
 console.log('Application AI generation did not complete:',e.code??'PROVIDER_ERROR');process.exitCode=1;
}
