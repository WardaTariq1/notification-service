import {fail,required,number,id,now,words,similarity,completion} from './server.mjs';
export const serviceName="Dispatch Center";
export const operations=[
  {
    "path": "/api/enqueue",
    "title": "Queue notification",
    "description": "Store an idempotent delivery request.",
    "method": "POST",
    "example": {
      "recipient": "sample@example.com",
      "channel": "email",
      "message": "Your report is ready.",
      "key": "notification-001"
    }
  },
  {
    "path": "/api/process",
    "title": "Process batch",
    "description": "Dispatch due messages. With no webhook, mark as simulated.",
    "method": "POST",
    "example": {
      "limit": 10
    }
  },
  {
    "path": "/api/queue",
    "title": "Queue status",
    "description": "Inspect delivery attempts and errors.",
    "method": "GET",
    "example": {}
  },
  {
    "path": "/api/requeue",
    "title": "Retry failed notification",
    "description": "Manually reset failed or interrupted work.",
    "method": "POST",
    "example": {
      "id": "paste-notification-id"
    }
  }
];
export function setup(db){db.exec(`CREATE TABLE IF NOT EXISTS notifications(id TEXT PRIMARY KEY,recipient TEXT,channel TEXT,message TEXT,status TEXT,attempts INTEGER,due INTEGER,key TEXT UNIQUE,last_error TEXT);`);}
export const handlers={

 'POST /api/enqueue':(d,b)=>{const recipient=required(b.recipient,'recipient'),channel=required(b.channel,'channel'),message=required(b.message,'message'),key=required(b.key,'key');if(!['email','sms','push','webhook'].includes(channel))fail('Unsupported channel');const old=d.prepare('SELECT * FROM notifications WHERE key=?').get(key);if(old){if(old.recipient!==recipient||old.channel!==channel||old.message!==message)fail('Idempotency conflict',409);return old;}const v={id:id(),recipient,channel,message,status:'queued',attempts:0,due:Date.now(),key,last_error:null};d.prepare('INSERT INTO notifications VALUES(?,?,?,?,?,?,?,?,?)').run(v.id,recipient,channel,message,v.status,0,v.due,key,null);return v;},
 'POST /api/process':async(d,b)=>{const limit=Math.min(50,Math.floor(number(b.limit??10,'limit',1))),rows=d.prepare("SELECT * FROM notifications WHERE status IN ('queued','retry') AND due<=? ORDER BY due LIMIT ?").all(Date.now(),limit),results=[];for(const row of rows){const claimed=d.prepare("UPDATE notifications SET status='processing',attempts=attempts+1 WHERE id=? AND status IN ('queued','retry')").run(row.id);if(!claimed.changes)continue;const endpoint=process.env.DELIVERY_WEBHOOK;let state='simulated',error=null;try{if(endpoint){const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json',...(process.env.DELIVERY_TOKEN?{Authorization:'Bearer '+process.env.DELIVERY_TOKEN}:{})},body:JSON.stringify({id:row.id,recipient:row.recipient,channel:row.channel,message:row.message}),signal:AbortSignal.timeout(10000)});if(!r.ok)throw Error('Delivery endpoint HTTP '+r.status);state='delivered';}}catch(e){error=e.message;state=row.attempts+1>=5?'failed':'retry';}d.prepare('UPDATE notifications SET status=?,due=?,last_error=? WHERE id=?').run(state,Date.now()+Math.min(60000,1000*2**row.attempts),error,row.id);results.push({id:row.id,status:state});}return results;},
 'GET /api/queue':d=>d.prepare('SELECT * FROM notifications ORDER BY due DESC LIMIT 200').all(),
 'POST /api/requeue':(d,b)=>({updated:d.prepare("UPDATE notifications SET status='queued',attempts=0,due=?,last_error=NULL WHERE id=? AND status IN ('failed','processing')").run(Date.now(),required(b.id,'id')).changes})

};
