import http from 'node:http';
import { QUOTA_PROVIDER_PATH, readQuotaProviderRequest } from '@openchamber/sdk';
import { readUsage } from './quota.js';

const send=(res,status,body)=>{res.writeHead(status,{'content-type':'application/json'});res.end(JSON.stringify(body));};
export function createServer({token,load=readUsage}) {
 return http.createServer(async(req,res)=>{
  if(req.headers.authorization!==`Bearer ${token}`) return send(res,401,{error:'unauthorized'});
  const url=new URL(req.url ?? '/', 'http://localhost');
  if(url.pathname==='/health' && req.method==='GET') return send(res,200,{ok:true});
  if(url.pathname!==QUOTA_PROVIDER_PATH || req.method!=='POST') return send(res,404,{error:'not-found'});
  let body='';
  try {
   for await(const chunk of req) { body+=chunk; if(body.length>65536) return send(res,413,{error:'request too large'}); }
   if(!readQuotaProviderRequest(body)) return send(res,400,{error:'invalid quota request'});
   const data=await load();
   return send(res,200,{ok:true,data});
  } catch { return send(res,500,{error:'could not process quota request'}); }
 });
}
