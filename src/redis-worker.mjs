import {Worker} from 'bullmq';
import {connection,queueName} from './redis-config.mjs';
const worker=new Worker(queueName,async job=>{

 const {recipient,channel,message}=job.data;
 if(!process.env.DELIVERY_WEBHOOK)return {status:'simulated'};
 const response=await fetch(process.env.DELIVERY_WEBHOOK,{method:'POST',headers:{'Content-Type':'application/json',...(process.env.DELIVERY_TOKEN?{Authorization:'Bearer '+process.env.DELIVERY_TOKEN}:{})},body:JSON.stringify({id:job.id,recipient,channel,message}),signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw Error('Delivery endpoint HTTP '+response.status);return {status:'delivered'};

},{connection,concurrency:5});
worker.on('failed',(job,error)=>console.error(job?.id,error.message));
worker.on('error',error=>console.error(error.message));
const stop=async()=>{await worker.close();await connection.quit();process.exit(0)};process.on('SIGINT',stop);process.on('SIGTERM',stop);
