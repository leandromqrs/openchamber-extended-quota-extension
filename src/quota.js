import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { homedir } from 'node:os';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

const execute = promisify(execFile);
const names = {'antigravity-local':'Google Antigravity',jetbrains:'Junie',qwencloud:'QwenCloud'};
const seconds = {rpm:60,hour:3600,five_hour:18000,day:86400,week:604800};
const failure = error => ({ok:false,configured:true,error,usage:null});

export async function fetchSnapshot({run=execute,cwd=process.env.EXTENDED_QUOTA_DIRECTORY || homedir(),binary=process.env.EXTENDED_QUOTA_OPENCODE || 'opencode',server=process.env.EXTENDED_QUOTA_SERVER}={}) {
 const query=new URLSearchParams({'location[directory]':cwd});
 const args=['api','post',`/api/rpc/slkiser.opencode-quota/snapshot?${query}`,'--data','{}'];
 if(server) args.push('--server',server);
 let result;
 try { result=await run(binary,args,{cwd,timeout:15000,maxBuffer:4*1024*1024}); }
 catch (error) { throw new Error(`OpenCode snapshot RPC failed: ${error.code === 'ENOENT' ? 'opencode executable or working directory not found' : error.killed ? 'timed out' : 'check that OpenCode and opencode-quota are running'}`); }
 try { return JSON.parse(result.stdout); } catch { throw new Error('OpenCode snapshot RPC returned invalid JSON.'); }
}

function amountLabel(amount) {
 if (!amount || typeof amount.decimal !== 'string' || !amount.unit) return undefined;
 const unit=amount.unit;
 const suffix=unit.kind==='currency' ? unit.code : unit.kind==='count' ? unit.unit : unit.kind==='custom' ? unit.symbol : undefined;
 return typeof suffix==='string' ? `${amount.decimal} ${suffix}` : undefined;
}

export function convertSnapshot(result) {
 const snapshot=result?.output?.snapshot;
 if (!snapshot || snapshot.version!==6 || !Array.isArray(snapshot.providers)) return failure('Invalid opencode-quota snapshot response.');
 const custom=snapshot.customRowProviders && typeof snapshot.customRowProviders==='object' ? snapshot.customRowProviders : {};
 const windows={}; const errors=[];
 for(const provider of snapshot.providers) {
  if (!provider || !Array.isArray(provider.rows)) continue;
  const direct=names[provider.providerId] ? provider.providerId : undefined;
  if(direct && provider.error) errors.push(`${names[direct]}: ${provider.error.code || 'refresh failed'}`);
  for(const row of provider.rows) {
   if(!row || typeof row.id!=='string') continue;
   const prefix=Object.keys(custom).filter(key=>row.id.startsWith(key) && names[custom[key]]).sort((a,b)=>b.length-a.length)[0];
   const providerId=prefix ? custom[prefix] : direct;
   if(!providerId) continue;
   const percent=typeof row.percentRemaining==='number' && Number.isFinite(row.percentRemaining) ? Math.max(0,Math.min(100,100-row.percentRemaining)) : null;
   const valueLabel=amountLabel(row.amount) ?? (typeof row.text==='string' ? row.text : undefined);
   if(percent===null && !valueLabel) continue;
   const reset=typeof row.resetsAt==='string' ? Date.parse(row.resetsAt) : NaN;
   if(Object.keys(windows).length>=32) return failure('The snapshot contains more than 32 supported quota rows; OpenChamber cannot display them in one provider.');
   const name=names[providerId];
   const account=typeof row.account==='string' && row.account.toLowerCase()!==name.toLowerCase() ? row.account : undefined;
   let rowLabel=typeof row.label==='string' ? row.label : row.id;
   if(rowLabel.toLowerCase().startsWith(`${name.toLowerCase()} `)) rowLabel=rowLabel.slice(name.length).trim();
   if(providerId==='antigravity-local') rowLabel=rowLabel.replace(/^Claude and GPT models(?=$| — )/,'Claude models');
   const label=[name,account,rowLabel].filter(Boolean).join(' · ').slice(0,118);
   let key=label; let i=2; while(Object.hasOwn(windows,key)) key=`${label} (${i++})`;
   windows[key]={usedPercent:percent,...(seconds[row.window]?{windowSeconds:seconds[row.window]}:{}),...(Number.isSafeInteger(reset) && reset>=0?{resetAt:reset}:{}),...(valueLabel?{valueLabel:valueLabel.slice(0,128)}:{})};
  }
 }
 if(!Object.keys(windows).length) return failure(errors.length ? errors.join('; ') : 'No Antigravity, Junie, or QwenCloud quota rows in the snapshot. Check the OAuth plugins and opencode-quota configuration.');
 return {ok:true,configured:true,...(errors.length?{error:errors.join('; ')}:{}),usage:{windows}};
}

export async function readUsage() {
 try {
  let config={};
  if(process.env.OPENCHAMBER_SERVICE_DATA_DIR) {
   try { config=JSON.parse(await readFile(join(process.env.OPENCHAMBER_SERVICE_DATA_DIR,'config.json'),'utf8')); }
   catch(error) { if(error.code!=='ENOENT') throw new Error('Invalid extended quota config.json.'); }
   if(!config || typeof config!=='object' || Array.isArray(config) || ['cwd','binary','server'].some(key=>key in config && typeof config[key]!=='string')) throw new Error('Invalid extended quota config.json.');
  }
  return convertSnapshot(await fetchSnapshot(config));
 }
 catch(error) { return failure(error instanceof Error ? error.message : 'Snapshot RPC failed.'); }
}
