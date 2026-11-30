// Run inside existing Kuma. Add only Hostinger monitors; preserve all old checks.
const fs = require('fs');
const crypto = require('crypto');
const {io} = require('socket.io-client');
const socket = io('http://127.0.0.1:3001', {transports:['websocket'], reconnection:false});
let monitors = {}, notifications = [];
socket.on('monitorList', value => { monitors = value; });
socket.on('notificationList', value => { notifications = value; });
const call = (event,...args) => new Promise((resolve,reject) => socket.timeout(20000).emit(event,...args,(err,res) => err || !res?.ok ? reject(new Error(event+' failed')) : resolve(res)));
const deadline = setTimeout(()=>process.exit(1),120000);
socket.on('connect', async()=>{
 try {
  await new Promise(r=>setTimeout(r,500));
  await call('login', JSON.parse(fs.readFileSync('/app/data/.initial-admin.json')));
  await call('getMonitorList');
  const notification = notifications.find(n=>n.name==='AmuruCompanion — service alerts');
  if(!notification) throw new Error('Existing Telegram profile missing');
  const tokens = JSON.parse(fs.readFileSync('/app/data/.push-monitors.json'));
  const names = ['Hostinger · сбор метрик','Hostinger · VPN · AmneziaWG Docker','Hostinger · VPN · AmneziaWG awg0','Hostinger · HTTPS · Caddy','Hostinger · HTTPS'];
  for(const name of names){
   const existing = Object.values(monitors).find(m=>m.name===name);
   const token = existing?.pushToken || crypto.randomBytes(18).toString('hex');
   if(!existing) await call('add',{name,type:'push',pushToken:token,interval:120,retryInterval:60,maxretries:1,resendInterval:0,active:true,upsideDown:false,accepted_statuscodes:['200-299'],conditions:[],kafkaProducerBrokers:[],kafkaProducerSaslOptions:{},rabbitmqNodes:[],notificationIDList:{[notification.id]:name!=='Hostinger · HTTPS'},description:'Hostinger host-state check; not an end-to-end VPN connection test.'});
   tokens[name]=token;
  }
  const name='Hostinger · direct HTTPS';
  if(!Object.values(monitors).some(m=>m.name===name)) await call('add',{name,type:'http',url:'https://amuru.tech/api/session',method:'GET',interval:60,retryInterval:60,timeout:10,maxretries:1,resendInterval:0,maxredirects:3,active:true,accepted_statuscodes:['200-299'],conditions:[],kafkaProducerBrokers:[],kafkaProducerSaslOptions:{},rabbitmqNodes:[],notificationIDList:{[notification.id]:true},ignoreTls:false});
  fs.writeFileSync('/app/data/.push-monitors.json', JSON.stringify(tokens),{mode:0o600});
  console.log('Hostinger monitors configured');socket.disconnect();clearTimeout(deadline);
 }catch(e){console.error(e.message);process.exit(1)}
});
