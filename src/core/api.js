async function api(path, method = 'GET', body, userId) {
  const controller = new AbortController(),
    timer = setTimeout(() => controller.abort(), 8000);
  try {
    const apiBase = /^\/nihongo(?:\/|$)/.test(window.location.pathname) ? '/nihongo/api/' : '/api/';
    const response = await fetch(apiBase + path, {
      method,
      credentials: 'same-origin',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        'X-Nihongo-Request': '1',
        ...(userId ? { 'X-Nihongo-User': userId } : {}),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    let data;
    try {
      data = await response.json();
    } catch (_) {
      throw { key: 'authUnavailable' };
    }
    if (!response.ok) throw { key: data.error || 'authUnavailable', status: response.status, data };
    return data;
  } catch (e) {
    if (e.key) throw e;
    throw { key: 'authUnavailable' };
  } finally {
    clearTimeout(timer);
  }
}

export { api };
