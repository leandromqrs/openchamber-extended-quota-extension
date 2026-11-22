import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from '../src/server.js';

test('service authenticates and handles quota wire requests',async()=>{
 const server=createServer({token:'test',load:async()=>({ok:true,configured:true,usage:{windows:{}}})});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 try {
  const url=`http://127.0.0.1:${server.address().port}`;
  assert.equal((await fetch(url+'/health')).status,401);
  const response=await fetch(url+'/quota',{method:'POST',headers:{authorization:'Bearer test'},body:JSON.stringify({v:1,requestId:'1',method:'usage.read',provider:'ext-extended-quota',input:{credentials:{}}})});
  assert.equal(response.status,200);
  assert.equal((await response.json()).data.ok,true);
  assert.equal((await fetch(url+'/quota',{method:'POST',headers:{authorization:'Bearer test'},body:'{}'})).status,400);
  assert.equal((await fetch(url+'/health',{headers:{authorization:'Bearer test'}})).status,200);
 } finally {server.close()}
});
