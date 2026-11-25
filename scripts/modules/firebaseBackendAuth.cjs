const fs = require('node:fs');
const path = require('node:path');
const { initializeApp, getApps } = require('firebase/app');
const { getAuth, connectAuthEmulator, signInWithEmailAndPassword } = require('firebase/auth');
const { getFirestore, connectFirestoreEmulator } = require('firebase/firestore');

const ROOT_DIR = path.resolve(__dirname, '..', '..');

function loadEnvFile(filePath, { override = false } = {}) {
  if (!fs.existsSync(filePath)) return;
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (override || process.env[key] === undefined) {
      process.env[key] = val;
    }
  }
}

loadEnvFile(path.join(ROOT_DIR, '.env.backend.local'), { override: true });
loadEnvFile(path.join(ROOT_DIR, '.env'), { override: false });

function getFirebaseConfig() {
  return {
    projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || 'zerovaapp',
    apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY || '',
    authEmulatorHost: (process.env.FIREBASE_AUTH_EMULATOR_HOST || '').trim(),
    firestoreEmulatorHost: (process.env.FIRESTORE_EMULATOR_HOST || '').trim(),
  };
}

function getAuthBaseUrl() {
  const { authEmulatorHost } = getFirebaseConfig();
  if (authEmulatorHost) {
    return `http://${authEmulatorHost}/identitytoolkit.googleapis.com/v1`;
  }
  return 'https://identitytoolkit.googleapis.com/v1';
}

function getFirestoreBaseUrl() {
  const { projectId, firestoreEmulatorHost } = getFirebaseConfig();
  if (firestoreEmulatorHost) {
    return `http://${firestoreEmulatorHost}/v1/projects/${projectId}/databases/(default)/documents`;
  }
  return `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents`;
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function verifyFirebaseIdToken(idToken) {
  const { apiKey } = getFirebaseConfig();
  if (!apiKey) {
    throw new Error('Konfigurasi Firebase API key tidak tersedia di server.');
  }
  const resp = await fetchWithTimeout(
    `${getAuthBaseUrl()}/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    },
    6000
  );
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok || !Array.isArray(data.users) || !data.users[0]?.localId) {
    const err = new Error('Token Firebase tidak valid atau sudah kedaluwarsa.');
    err.statusCode = 401;
    throw err;
  }
  return {
    uid: data.users[0].localId,
    email: data.users[0].email || '',
  };
}

async function readFirestoreDoc(docPath, bearerToken, transaction = null) {
  if (transaction) {
    const { projectId } = getFirebaseConfig();
    const fullDocName = `projects/${projectId}/databases/(default)/documents/${docPath}`;
    const resp = await fetchWithTimeout(
      `${getFirestoreBaseUrl()}:batchGet`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(bearerToken ? { Authorization: `Bearer ${bearerToken}` } : {}),
        },
        body: JSON.stringify({
          transaction,
          documents: [fullDocName],
        }),
      },
      6000
    );
    const data = await resp.json().catch(() => null);
    if (!resp.ok) {
      const msg = data?.[0]?.error?.message || data?.error?.message || `Gagal membaca dokumen transaksi (${resp.status}).`;
      const err = new Error(msg);
      err.statusCode = resp.status === 403 ? 403 : 502;
      throw err;
    }
    const item = Array.isArray(data) ? data[0] : data;
    if (item?.missing) return null;
    if (item?.found) return item.found.fields || {};
    return null;
  }

  const url = `${getFirestoreBaseUrl()}/${docPath}`;
  const resp = await fetchWithTimeout(
    url,
    {
      method: 'GET',
      headers: bearerToken ? { Authorization: `Bearer ${bearerToken}` } : {},
    },
    6000
  );
  if (resp.status === 404) return null;
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    const err = new Error(data?.error?.message || `Gagal membaca dokumen Firestore (${resp.status}).`);
    err.statusCode = resp.status === 403 ? 403 : 502;
    throw err;
  }
  return data.fields || {};
}

async function beginFirestoreTransaction(bearerToken) {
  const url = `${getFirestoreBaseUrl()}:beginTransaction`;
  const resp = await fetchWithTimeout(
    url,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(bearerToken ? { Authorization: `Bearer ${bearerToken}` } : {}),
      },
      body: JSON.stringify({ options: { readWrite: {} } }),
    },
    6000
  );
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok || !data.transaction) {
    const err = new Error(data?.error?.message || `Gagal memulai transaksi Firestore (${resp.status}).`);
    err.statusCode = resp.status === 403 ? 403 : 502;
    throw err;
  }
  return data.transaction;
}

async function rollbackFirestoreTransaction(transaction, bearerToken) {
  if (!transaction) return;
  try {
    await fetchWithTimeout(
      `${getFirestoreBaseUrl()}:rollback`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(bearerToken ? { Authorization: `Bearer ${bearerToken}` } : {}),
        },
        body: JSON.stringify({ transaction }),
      },
      4000
    );
  } catch {
    // Abaikan error rollback saat cleanup
  }
}

let trustedWriterCache = {
  idToken: null,
  expiresAt: 0,
  cacheKey: '',
};

async function getTrustedAssistantToken() {
  const { apiKey, authEmulatorHost } = getFirebaseConfig();
  let email = (process.env.FIREBASE_TRUSTED_EMAIL || '').trim();
  let password = (process.env.FIREBASE_TRUSTED_PASSWORD || '').trim();

  if (!email || !password) {
    const credPath = path.join(ROOT_DIR, '.demo-credentials.local');
    if (fs.existsSync(credPath)) {
      const creds = JSON.parse(fs.readFileSync(credPath, 'utf8'));
      email = creds?.asisten?.email || '';
      password = creds?.asisten?.password || '';
    }
  }

  if (!email || !password || !apiKey) {
    throw new Error('Kredensial backend tepercaya tidak tersedia.');
  }

  const now = Date.now();
  const cacheKey = `${authEmulatorHost || 'cloud'}:${email}`;
  if (trustedWriterCache.idToken && trustedWriterCache.cacheKey === cacheKey && now < trustedWriterCache.expiresAt - 60000) {
    return trustedWriterCache.idToken;
  }

  const resp = await fetchWithTimeout(
    `${getAuthBaseUrl()}/accounts:signInWithPassword?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, returnSecureToken: true }),
    },
    6000
  );
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok || !data.idToken) {
    throw new Error(data?.error?.message || 'Autentikasi backend tepercaya gagal.');
  }

  const expiresInSec = Number(data.expiresIn || 3600);
  trustedWriterCache = {
    idToken: data.idToken,
    expiresAt: now + expiresInSec * 1000,
    cacheKey,
  };
  return data.idToken;
}

function getNumericField(field) {
  if (!field) return undefined;
  if (typeof field.doubleValue === 'number') return field.doubleValue;
  if (field.integerValue !== undefined) return Number(field.integerValue);
  return undefined;
}

let trustedClientPromise = null;
let trustedClientState = null;

async function getTrustedFirestoreClient() {
  const { projectId, apiKey, authEmulatorHost, firestoreEmulatorHost } = getFirebaseConfig();
  let email = (process.env.FIREBASE_TRUSTED_EMAIL || '').trim();
  let password = (process.env.FIREBASE_TRUSTED_PASSWORD || '').trim();

  if (!email || !password) {
    const credPath = path.join(ROOT_DIR, '.demo-credentials.local');
    if (fs.existsSync(credPath)) {
      const creds = JSON.parse(fs.readFileSync(credPath, 'utf8'));
      email = creds?.asisten?.email || '';
      password = creds?.asisten?.password || '';
    }
  }

  if (!email || !password || !apiKey) {
    throw new Error('Kredensial backend tepercaya tidak tersedia.');
  }

  const cacheKey = `${authEmulatorHost || 'cloud'}:${firestoreEmulatorHost || 'cloud'}:${email}`;
  if (trustedClientState && trustedClientState.cacheKey === cacheKey) {
    return trustedClientState;
  }

  if (!trustedClientPromise) {
    trustedClientPromise = (async () => {
      const appName = 'p8-trusted-backend';
      const existing = getApps().find((a) => a.name === appName);
      const app =
        existing ||
        initializeApp(
          {
            apiKey,
            authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN || `${projectId}.firebaseapp.com`,
            projectId,
          },
          appName
        );
      const auth = getAuth(app);
      const db = getFirestore(app);
      if (!existing) {
        if (authEmulatorHost) {
          const [h, p] = authEmulatorHost.split(':');
          connectAuthEmulator(auth, `http://${h}:${Number(p)}`, { disableWarnings: true });
        }
        if (firestoreEmulatorHost) {
          const [h, p] = firestoreEmulatorHost.split(':');
          connectFirestoreEmulator(db, h, Number(p));
        }
      }
      await signInWithEmailAndPassword(auth, email, password);
      trustedClientState = { app, auth, db, cacheKey };
      return trustedClientState;
    })();
  }

  try {
    return await trustedClientPromise;
  } catch (err) {
    trustedClientPromise = null;
    throw err;
  }
}

module.exports = {
  ROOT_DIR,
  loadEnvFile,
  getFirebaseConfig,
  getFirestoreBaseUrl,
  fetchWithTimeout,
  verifyFirebaseIdToken,
  readFirestoreDoc,
  beginFirestoreTransaction,
  rollbackFirestoreTransaction,
  getTrustedAssistantToken,
  getTrustedFirestoreClient,
  getNumericField,
};
