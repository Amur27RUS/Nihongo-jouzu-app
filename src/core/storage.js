const storage = {
  get(key) {
    try {
      return JSON.parse(localStorage.getItem(key));
    } catch {
      return null;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  },
};
const KEY = 'tango-drill-v2',
  KEY_V1 = 'tango-drill-v1',
  KEY_PREF = 'tango-drill-pref',
  KEY_ACCOUNT = 'tango-account';
const PREF = Object.assign(
  { sound: true, kanji: true, dev: 'd' + Math.random().toString(36).slice(2, 10) },
  storage.get(KEY_PREF) || {}
);
storage.set(KEY_PREF, PREF);
const DEV = PREF.dev;

function setPreference(key, value) {
  PREF[key] = value;
  storage.set(KEY_PREF, PREF);
}

export { PREF, storage, setPreference, KEY_ACCOUNT, KEY, DEV, KEY_V1 };
