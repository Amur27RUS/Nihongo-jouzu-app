// Run inside the official Kuma container before exposing it through HTTPS.
const fs = require('fs');
const crypto = require('crypto');
const { io } = require('socket.io-client');
const credentialPath = '/app/data/.initial-admin.json';
if (!fs.existsSync(credentialPath)) {
  fs.writeFileSync(credentialPath, JSON.stringify({username: 'amur', password: crypto.randomBytes(24).toString('base64url')}), {mode: 0o600});
}
const credentials = JSON.parse(fs.readFileSync(credentialPath));
const socket = io('http://127.0.0.1:3001', {transports: ['websocket'], reconnection: false});
function call(event, ...args) {
  return new Promise((resolve, reject) => socket.timeout(20000).emit(event, ...args, (err, response) => {
    if (err || !response?.ok) reject(new Error(event + ' failed: ' + (response?.msg || 'timeout')));
    else resolve(response);
  }));
}
const timeout = setTimeout(() => { console.error('Bootstrap timeout'); process.exit(1); }, 90000);
socket.on('connect', async () => {
  try {
    // Kuma registers commands after asynchronous sendInfo during connection.
    await new Promise(resolve => setTimeout(resolve, 500));
    try { await call('setup', credentials.username, credentials.password); }
    catch (error) { if (!error.message.includes('initialized')) throw error; }
    await call('login', credentials);
    const result = await call('getMonitorList');
    const monitors = Object.values(result.monitorList || {});
    const names = ['VPN · AmneziaWG', 'VPN · DNS', 'Nihongo jouzu', 'HTTPS · Caddy', 'TeamSpeak', 'Nihongo HTTPS'];
    const tokens = {};
    for (const name of names) {
      const existing = monitors.find(m => m.name === name);
      const token = existing?.pushToken || crypto.randomBytes(18).toString('hex');
      if (!existing) await call('add', {name, type: 'push', pushToken: token, interval: 120, retryInterval: 60,
        maxretries: 0, upsideDown: false, active: true, accepted_statuscodes: ['200-299'], conditions: [], kafkaProducerBrokers: [], kafkaProducerSaslOptions: {}, rabbitmqNodes: [], notificationIDList: {},
        description: 'Host collector check. VPN and TeamSpeak are container-state checks, not end-to-end probes.'});
      tokens[name] = token;
    }
    if (!monitors.some(m => m.name === 'Nihongo · direct HTTPS')) {
      await call('add', {name: 'Nihongo · direct HTTPS', type: 'http', url: 'https://78-17-240-144.sslip.io/api/session',
        method: 'GET', interval: 60, retryInterval: 60, timeout: 10, maxretries: 0, maxredirects: 5,
        active: true, accepted_statuscodes: ['200-299'], conditions: [], kafkaProducerBrokers: [], kafkaProducerSaslOptions: {}, rabbitmqNodes: [], notificationIDList: {}, ignoreTls: false});
    }
    fs.writeFileSync('/app/data/.push-monitors.json', JSON.stringify(tokens), {mode: 0o600});
    console.log('Admin initialized; six push monitors and direct HTTPS check configured.');
    socket.disconnect(); clearTimeout(timeout);
  } catch (error) { console.error(error.message); process.exit(1); }
});
