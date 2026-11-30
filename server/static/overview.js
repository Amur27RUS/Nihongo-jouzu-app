let fleetData=null,fleetReceived=0,fleetBusy=false,fleetFailed=false;
const fleetAge=s=>s.generated_at==null?null:Math.max(0,fleetData.server_time-s.generated_at+(Date.now()-fleetReceived)/1000);
const fleetState=s=>fleetFailed?'unavailable':s.state==='unavailable'?'unavailable':s.state==='stale'||fleetAge(s)>90?'stale':s.state;
const fleetLabels={healthy:['Сервисы работают','good'],degraded:['Требует внимания','warn'],stale:['Данные устарели','warn'],unavailable:['Нет свежих данных','warn']};
function fleetText(tag,text,cls){const node=document.createElement(tag);node.textContent=text;if(cls)node.className=cls;return node}
function renderOverview(){
 $('fleetCards').replaceChildren();if(!fleetData)return;
 const healthy=fleetData.servers.filter(s=>fleetState(s)==='healthy').length;
 $('fleetHeadline').textContent=fleetFailed?'Нет связи с мониторингом':healthy===fleetData.servers.length?'Оба сервера работают':`Требуют внимания: ${fleetData.servers.length-healthy} из ${fleetData.servers.length}`;
 $('fleetHeadline').className='headline '+(healthy===fleetData.servers.length&&!fleetFailed?'good':'warn');
 $('fleetUpdated').textContent='Ответ мониторинга: '+new Date(fleetData.server_time*1000).toLocaleString('ru-RU');
 for(const s of fleetData.servers){
  const state=fleetState(s),fresh=state==='healthy'||state==='degraded',m=s.metrics||{};
  const card=fleetText('article','','panel fleet-card');card.dataset.state=state;card.dataset.server=s.id;
  const header=fleetText('div','','panel-head'),title=fleetText('div','');title.append(fleetText('h2',s.name),fleetText('p',s.description,'sub'));
  const badge=fleetText('span','');pill(badge,...fleetLabels[state]);header.append(title,badge);card.append(header);
  const stats=fleetText('dl','','fleet-stats');
  const pct=n=>Number.isFinite(n)?n.toLocaleString('ru-RU',{maximumFractionDigits:1})+'%':'—';
  for(const [label,value] of [['CPU',pct(m.cpu)],['Память',pct(m.memory)],['Диск занят',pct(m.disk)],['VPN-клиенты',m.vpn??'—'],['Сервисы',`${s.services_up??0} / ${s.services_total??0}`],['Без перезагрузки',m.uptime==null?'—':duration(m.uptime)]]){
   const metric=fleetText('div','');metric.append(fleetText('dt',label),fleetText('dd',fresh?String(value):'—'));stats.append(metric);
  }
  card.append(stats);
  const note=!fresh?(fleetFailed?'Не удалось обновить состояние. Последние показатели не считаются актуальными.':state==='stale'?'Сборщик давно не присылал данные. Проверьте сервер и передачу метрик.':'Снимок метрик пока недоступен.'):[...(s.issues||[]),...(s.warnings||[])].join(' · ')||'Все отслеживаемые сервисы и HTTPS отвечают.';
  card.append(fleetText('p',note,'fleet-note '+(state==='healthy'?'muted':'warn')));
  if(fresh&&m.disk_free!=null)card.append(fleetText('p','Свободно на диске: '+bytes(m.disk_free),'sub'));
  const age=fleetText('p','','sub fleet-age');age.dataset.server=s.id;card.append(age);
  const button=fleetText('button','Открыть сервер и VPN →','btn');button.onclick=()=>{$('serverSelect').value=s.id;$('serverSelect').onchange()};card.append(button);$('fleetCards').append(card);
 }
 updateFleetAge();
}
function updateFleetAge(){
 if(!fleetData)return;
 for(const node of document.querySelectorAll('.fleet-age')){
  const s=fleetData.servers.find(s=>s.id===node.dataset.server);if(!s)continue;
  node.textContent=s.generated_at==null?'Последний сбор: нет данных':'Сбор: '+new Date(s.generated_at*1000).toLocaleString('ru-RU')+' · '+Math.floor(fleetAge(s))+' сек. назад';
 }
}
async function loadOverview(){
 if(fleetBusy)return;fleetBusy=true;$('fleetRefresh').disabled=true;const version=generation;
 try{
  const data=await api('monitor/overview');if(version!==generation)return;
  fleetData=data;fleetReceived=Date.now();fleetFailed=false;
  $('loading').hidden=true;$('loginPanel').hidden=true;$('dashboard').hidden=false;$('logout').hidden=false;$('unavailable').hidden=true;renderOverview();
 }catch(e){
  if(version!==generation)return;$('loading').hidden=true;
  if(e.status===401||e.status===403){snapshot=null;window.dispatchEvent(new Event('monitor-clear'));$('dashboard').hidden=true;$('loginPanel').hidden=false;$('logout').hidden=e.status===401;if(e.status===403)$('loginError').textContent='У этого аккаунта нет доступа к мониторингу.'}
  else{fleetFailed=true;renderOverview();$('unavailable').textContent='Не удалось связаться с мониторингом. Повторная проверка — через 30 секунд.';$('unavailable').hidden=false;}
 }finally{fleetBusy=false;$('fleetRefresh').disabled=false;}
}
$('fleetRefresh').onclick=loadOverview;
window.addEventListener('monitor-clear',()=>{fleetData=null;fleetFailed=false;$('fleetCards').replaceChildren();$('fleetHeadline').textContent='Загрузка состояния…';$('fleetUpdated').textContent=''});
setInterval(()=>{
 if(!fleetData||$('overviewPanel').hidden||$('dashboard').hidden)return;
 const changed=[...document.querySelectorAll('.fleet-card')].some(card=>card.dataset.state!==fleetState(fleetData.servers.find(s=>s.id===card.dataset.server)));
 if(changed)renderOverview();else updateFleetAge();
},1000);
