/* Admin-only Kuma statistics. All labels use textContent; no Kuma secrets in browser. */
let uptimeData=null,uptimeBusy=false,uptimeSelected=null,uptimeIndex=-1;
const uptimeDate=t=>t?new Date(t*1000).toLocaleString('ru-RU'):'—';
const uptimeState=s=>s===1?['Работает','good']:s===0?['Недоступен','bad']:s===2?['Перепроверка','warn']:s===3?['Обслуживание','warn']:['Нет свежих данных','warn'];
function clearUptime(){uptimeData=null;uptimeSelected=null;$('uptimeRows').replaceChildren();$('uptimeEvents').replaceChildren();$('uptimeDetails').hidden=true;$('uptimeUpdated').textContent='';$('uptimeNotice').textContent='';$('uptimeLine').setAttribute('d','');$('uptimeTip').textContent=''}
function renderUptime(){
 $('uptimeRows').replaceChildren();if(!uptimeData)return;
 const stale=uptimeData.stale||Date.now()/1000-uptimeData.generated_at>90;
 $('uptimeNotice').textContent=stale?'Нет свежих данных Kuma. Ниже показана последняя полученная история.':uptimeData.services.length?'Выберите сервис, чтобы посмотреть график и события.':'Проверки пока не настроены.';
 $('uptimeUpdated').textContent='Обновлено: '+uptimeDate(uptimeData.generated_at);
 for(const s of uptimeData.services){const row=document.createElement('tr');const name=cell(row,'');const button=document.createElement('button');button.className='btn';button.textContent=s.name;button.setAttribute('aria-pressed',String(s.id===uptimeSelected));button.onclick=()=>{uptimeSelected=s.id;renderUptime()};name.append(button);
 const [label,kind]=!s.active?['Приостановлен','warn']:uptimeState(stale?null:s.status);const state=cell(row,'');const badge=document.createElement('span');pill(badge,label,kind);state.append(badge);
 for(const key of ['24h','7d','30d']){const p=s.periods[key];const value=cell(row,p.percent==null?'—':p.percent.toLocaleString('ru-RU',{maximumFractionDigits:2})+'%');value.dataset.label=key==='24h'?'24 часа':key==='7d'?'7 дней':'30 дней';value.title=p.checks+' проверок · неуспешных: '+p.failed+' · первые данные: '+uptimeDate(p.since)}$('uptimeRows').append(row)}
 renderUptimeDetails();
}
function renderUptimeDetails(){
 const s=uptimeData?.services.find(s=>s.id===uptimeSelected);$('uptimeDetails').hidden=!s;if(!s)return;
 $('uptimeName').textContent=s.name;$('uptimeLast').textContent='Последняя проверка: '+uptimeDate(s.last_check);
 $('uptimeEvents').replaceChildren();for(const e of s.events){const row=document.createElement('div');row.className='service';const label=document.createElement('span');const [name,kind]=uptimeState(e.status);label.textContent=name;label.className=kind;const time=document.createElement('span');time.className='sub';time.textContent=uptimeDate(e.time);row.append(label,time);$('uptimeEvents').append(row)}if(!s.events.length)$('uptimeEvents').textContent='Изменений состояния за этот период нет.';
 $('uptimeChartBox').hidden=s.kind!=='http';uptimeIndex=-1;$('uptimeCursor').setAttribute('visibility','hidden');
 const points=s.latency||[],end=uptimeData.generated_at,start=end-86400,max=Math.max(1,...points.map(p=>p.ping||0));let path='',prev=null;
 for(const p of points){if(p.ping==null){prev=null;continue}const x=40+(p.time-start)/86400*550,y=195-p.ping/max*180;path+=(prev!=null&&p.time-prev<=180?'L':'M')+x.toFixed(2)+' '+y.toFixed(2);prev=p.time}
 $('uptimeLine').setAttribute('d',path);$('uptimeMax').textContent=Math.ceil(max)+' мс';$('uptimeStart').textContent=uptimeDate(start);$('uptimeEnd').textContent=uptimeDate(end);$('uptimeTip').textContent=points.length?'Наведите на график или используйте стрелки. Разрывы означают отсутствие успешных измерений.':'Данных времени ответа пока нет.';
}
function selectUptimePoint(index){const s=uptimeData?.services.find(s=>s.id===uptimeSelected),points=s?.latency||[];if(!points.length)return;uptimeIndex=Math.max(0,Math.min(index,points.length-1));const p=points[uptimeIndex],x=40+(p.time-(uptimeData.generated_at-86400))/86400*550;$('uptimeCursor').setAttribute('d',`M${x} 15V195`);$('uptimeCursor').setAttribute('visibility','visible');$('uptimeTip').textContent=uptimeDate(p.time)+' · '+(p.ping==null?'Нет успешного ответа':p.ping.toLocaleString('ru-RU',{maximumFractionDigits:1})+' мс')}
$('uptimeChart').addEventListener('pointermove',e=>{const points=uptimeData?.services.find(s=>s.id===uptimeSelected)?.latency||[];if(!points.length)return;const rect=$('uptimeChart').getBoundingClientRect(),t=uptimeData.generated_at-86400+((e.clientX-rect.left)/rect.width*600-40)/550*86400;let i=0;for(let j=1;j<points.length;j++)if(Math.abs(points[j].time-t)<Math.abs(points[i].time-t))i=j;if(Math.abs(points[i].time-t)>180){$('uptimeCursor').setAttribute('visibility','hidden');$('uptimeTip').textContent='В этом интервале нет измерений.';return}selectUptimePoint(i)});
$('uptimeChart').addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();selectUptimePoint(uptimeIndex<0?0:uptimeIndex+(e.key==='ArrowRight'?1:-1))}});
async function loadUptime(){
 if(uptimeBusy)return;uptimeBusy=true;$('uptimeRefresh').disabled=true;const version=generation;
 try{const data=await api('monitor/uptime');if(version!==generation)return;uptimeData=data;if(!data.services.some(s=>s.id===uptimeSelected))uptimeSelected=(data.services.find(s=>s.kind==='http')||data.services[0])?.id;renderUptime()}
 catch(e){if(version!==generation)return;if(e.status===401||e.status===403){clearUptime();await refresh()}else{if(uptimeData){uptimeData.stale=true;renderUptime()}$('uptimeNotice').textContent='Не удалось обновить историю доступности. '+(uptimeData?'Показаны предыдущие данные.':'Сборщик Kuma пока недоступен.')}}
 finally{uptimeBusy=false;$('uptimeRefresh').disabled=false}
}
$('uptimeRefresh').onclick=loadUptime;
window.addEventListener('monitor-clear',clearUptime);
setInterval(()=>{if(!document.hidden&&!$('dashboard').hidden&&!$('uptimePanel').hidden)loadUptime()},30000);
setInterval(()=>{if(uptimeData&&!uptimeData.stale&&Date.now()/1000-uptimeData.generated_at>90){uptimeData.stale=true;renderUptime()}},1000);
