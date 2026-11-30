// Run inside Kuma; credentials are read from temporary root-only files.
const fs = require('fs');
const { io } = require('socket.io-client');
const credentials = JSON.parse(fs.readFileSync('/app/data/.initial-admin.json'));
const env = Object.fromEntries(fs.readFileSync('/app/data/.telegram-alert.env', 'utf8').trim().split('\n').map(line => {
  const index = line.indexOf('='); return [line.slice(0, index), line.slice(index + 1)];
}));
const socket = io('http://127.0.0.1:3001', {transports: ['websocket'], reconnection: false});
let notifications = [];
let monitors = {};
socket.on('monitorList', list => { monitors = list; });
socket.on('notificationList', list => { notifications = list; });
function call(event, ...args) {
  return new Promise((resolve, reject) => socket.timeout(20000).emit(event, ...args, (err, result) => {
    if (err || !result?.ok) reject(new Error(event + ' failed (details redacted)'));
    else resolve(result);
  }));
}
const deadline = setTimeout(() => { console.error('Configuration timeout'); process.exit(1); }, 120000);
socket.on('connect', async () => {
  try {
    await new Promise(resolve => setTimeout(resolve, 500));
    await call('login', credentials);
    await call('getMonitorList');
    if (Object.keys(monitors).length !== 7) throw new Error('Unexpected monitor inventory; stopped before edits');
    const name = 'AmuruCompanion — service alerts';
    const existing = notifications.find(n => n.name === name);
    const notification = {name, type: 'telegram', isDefault: true, applyExisting: false,
      telegramBotToken: env.TELEGRAM_BOT_TOKEN, telegramChatID: env.TELEGRAM_CHAT_ID,
      telegramUseTemplate: true, telegramTemplateParseMode: 'HTML',
      telegramTemplate: '{% if heartbeatJSON %}{% if heartbeatJSON.status == 0 %}🔴 <b>Сервис недоступен</b>{% else %}✅ <b>Сервис восстановлен</b>{% endif %}\n\n<b>{{ name | escape }}</b>\n\n<b>Результат проверки:</b>\n{{ heartbeatJSON.msg | escape }}{% else %}🧪 <b>Проверка алёртов AmuruCompanion</b>\n\nУведомления о падении и восстановлении сервисов подключены.{% endif %}\n\n<a href="https://78-17-240-144.sslip.io/status">Открыть панель сервера →</a>',
      telegramSendSilently: false};
    const saved = await call('addNotification', notification, existing?.id || null);
    if (!process.argv.includes('--template-only')) for (const monitor of Object.values(monitors)) {
      // The direct HTTP monitor already alerts for this duplicated push probe.
      monitor.notificationIDList = {...monitor.notificationIDList, [saved.id]: monitor.name !== 'Nihongo HTTPS'};
      monitor.maxretries = 1;
      monitor.retryInterval = 60;
      monitor.resendInterval = 0;
      await call('editMonitor', monitor);
      console.log(monitor.name + ': alerts=' + monitor.notificationIDList[saved.id] + ', retries=1, reminders=off');
    }
    console.log('Notification template saved (HTML)');
    if (process.argv.includes('--test')) {
      await call('testNotification', notification);
      console.log('Telegram test delivered');
    }
    socket.disconnect(); clearTimeout(deadline);
  } catch (e) { console.error(e.message); process.exit(1); }
});
