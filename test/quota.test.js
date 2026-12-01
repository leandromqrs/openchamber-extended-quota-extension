import { test } from 'node:test';
import assert from 'node:assert/strict';
import { convertSnapshot, fetchSnapshot } from '../src/quota.js';
import { quotaProviderSchemasV1 } from '@openchamber/sdk/schemas';

const snapshot = {version:6, customRowProviders:{'quota-providers.custom.ag.':'antigravity-local','quota-providers.custom.j.':'jetbrains','quota-providers.custom.q.':'qwencloud'}, providers:[{providerId:'custom',label:'Custom',rows:[
{id:'quota-providers.custom.ag.gemini',label:'Gemini',percentRemaining:70,resetsAt:'2030-01-01T00:00:00.000Z'},
{id:'quota-providers.custom.j.balance',label:'Balance',type:'balance',amount:{decimal:'4.25',unit:{kind:'custom',symbol:'credits'}}},
{id:'quota-providers.custom.q.daily',label:'Daily',percentRemaining:25},
{id:'quota-providers.custom.other',label:'Ignored',percentRemaining:10}]}]};

test('converts the selected providers without inventing a balance percentage',()=>{
 const result=convertSnapshot({output:{snapshot}});
 assert.equal(result.ok,true);
 const rows=Object.values(result.usage.windows);
 assert.deepEqual(rows.map(x=>x.usedPercent),[30,null,75]);
 assert.equal(rows[1].valueLabel,'4.25 credits');
 assert.equal(rows[0].resetAt,Date.parse('2030-01-01T00:00:00Z'));
 assert.equal(quotaProviderSchemasV1.usage.safeParse(result).success,true);
});
test('reports malformed and empty snapshots',()=>{
 assert.equal(convertSnapshot({}).ok,false);
 assert.equal(convertSnapshot({output:{snapshot:{version:6,providers:[]}}}).ok,false);
});
test('avoids repeating the provider name in window labels',()=>{
 const result=convertSnapshot({output:{snapshot:{version:6,providers:[{providerId:'qwencloud',rows:[{id:'qwencloud.month',account:'QwenCloud',label:'QwenCloud monthly',percentRemaining:50}]}]}}});
 assert.deepEqual(Object.keys(result.usage.windows),['QwenCloud · monthly']);
});
test('updates the legacy Antigravity Claude group without changing other providers',()=>{
 const result=convertSnapshot({output:{snapshot:{version:6,providers:[
  {providerId:'antigravity-local',rows:[{id:'ag.claude',label:'Claude and GPT models — account',percentRemaining:60}]},
  {providerId:'qwencloud',rows:[{id:'qwen.claude',label:'Claude and GPT models',percentRemaining:50}]},
 ]}}});
 assert.deepEqual(Object.keys(result.usage.windows),['Google Antigravity · Claude models — account','QwenCloud · Claude and GPT models']);
});
test('converts direct provider rows and clamps over-quota values',()=>{
 const result=convertSnapshot({output:{snapshot:{version:6,providers:[{providerId:'jetbrains',rows:[{id:'jetbrains.balance',label:'Balance',type:'balance',amount:{decimal:'2.00',unit:{kind:'count',unit:'credit'}}},{id:'jetbrains.limit',label:'Limit',percentRemaining:-8}]}]}}});
 assert.deepEqual(Object.values(result.usage.windows).map(row=>row.usedPercent),[null,100]);
 assert.equal(quotaProviderSchemasV1.usage.safeParse(result).success,true);
});
test('rejects too many rows instead of returning an invalid host response',()=>{
 const rows=Array.from({length:33},(_,i)=>({id:`qwencloud.${i}`,label:`${i}`,percentRemaining:50}));
 assert.match(convertSnapshot({output:{snapshot:{version:6,providers:[{providerId:'qwencloud',rows}]}}}).error,/32/);
});
test('runs opencode api with a neutral cwd and explicit JSON body',async()=>{
 let call;
 const result=await fetchSnapshot({run:async (...args)=>{call=args;return {stdout:JSON.stringify({output:{snapshot}})}},cwd:'/tmp'});
 assert.equal(result.output.snapshot.version,6);
 assert.equal(call[0],'opencode');
 assert.deepEqual(call[1],['api','post','/api/rpc/slkiser.opencode-quota/snapshot?location%5Bdirectory%5D=%2Ftmp','--data','{}']);
 assert.equal(call[2].cwd,'/tmp');
});
