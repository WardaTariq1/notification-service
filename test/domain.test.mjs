import test from 'node:test';
import assert from 'node:assert/strict';
import {createApp} from '../src/server.mjs';
delete process.env.APP_API_KEY;
test('domain workflow',async()=>{const app=createApp(':memory:');const call=(path,body={},method='POST')=>app.dispatch(method,'/api/'+path,body);try{
const body={recipient:'x@example.com',channel:'email',message:'Hi',key:'once'};const n=await call('enqueue',body);assert.equal((await call('enqueue',body)).id,n.id);assert.equal((await call('process',{limit:1}))[0].status,'simulated');assert.equal((await call('queue',{},'GET'))[0].attempts,1);
}finally{app.close();}});
test('health, operation catalogue and HTTP validation',async()=>{const a=createApp(':memory:');await new Promise(r=>a.server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+a.server.address().port;try{assert.equal((await fetch(base+'/health').then(r=>r.json())).ok,true);assert.ok(Array.isArray(await fetch(base+'/api/operations').then(r=>r.json())));assert.equal((await fetch(base+'/api/missing')).status,404);assert.equal((await fetch(base+'/')).status,200);}finally{a.close();}});
