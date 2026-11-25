const {
  fetchWithTimeout,
  verifyFirebaseIdToken,
  readFirestoreDoc,
  getTrustedAssistantToken,
  getFirebaseConfig,
} = require('./firebaseBackendAuth.cjs');

const UPSTREAM_TIMEOUT_MS = 10000;
const ALLOWED_CATEGORIES = [
  'Sakit',
  'Kegiatan Akademik',
  'Urusan Keluarga',
  'Kondisi Darurat',
  'Lain-lain',
];

const PREFERRED_GEMINI_MODEL = (process.env.GEMINI_MODEL || '').trim();
const PREFERRED_MODELS = [
  ...(PREFERRED_GEMINI_MODEL ? [PREFERRED_GEMINI_MODEL] : []),
  'gemini-3.5-flash-lite',
  'gemini-flash-lite-latest',
  'gemini-3.1-flash-lite',
  'gemini-3.5-flash',
  'gemini-flash-latest',
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
];

let geminiState = {
  checkedAt: 0,
  geminiConnected: false,
  model: null,
  lastError: (process.env.GEMINI_API_KEY || '').trim()
    ? 'Belum diverifikasi'
    : 'GEMINI_API_KEY belum diisi di .env.backend.local',
};

async function verifyGeminiFreeTierModel(forceRefresh = false) {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    geminiState = {
      checkedAt: Date.now(),
      geminiConnected: false,
      model: null,
      lastError: 'GEMINI_API_KEY belum diisi di .env.backend.local',
    };
    return geminiState;
  }

  const now = Date.now();
  if (!forceRefresh && geminiState.checkedAt && now - geminiState.checkedAt < 600000 && geminiState.geminiConnected) {
    return geminiState;
  }

  try {
    const resp = await fetchWithTimeout(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`,
      { method: 'GET' },
      8000
    );
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      throw new Error(data?.error?.message || `HTTP ${resp.status}`);
    }

    const models = Array.isArray(data.models) ? data.models : [];
    const flashCandidates = models
      .filter(
        (m) =>
          Array.isArray(m.supportedGenerationMethods) &&
          m.supportedGenerationMethods.includes('generateContent') &&
          typeof m.name === 'string' &&
          m.name.toLowerCase().includes('flash') &&
          !/-(tts|image)|omni/i.test(m.name)
      )
      .map((m) => m.name.replace(/^models\//, ''));

    const orderedCandidates = [
      ...PREFERRED_MODELS.filter((pref) => flashCandidates.includes(pref)),
      ...flashCandidates.filter((c) => !PREFERRED_MODELS.includes(c)),
    ];

    let chosen = null;
    let lastProbeErr = '';
    for (const candidate of orderedCandidates.slice(0, 5)) {
      const probeResp = await fetchWithTimeout(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(candidate)}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: 'OK' }] }],
            generationConfig: { maxOutputTokens: 5 },
          }),
        },
        8000
      );
      if (probeResp.ok) {
        chosen = candidate;
        break;
      }
      const errJson = await probeResp.json().catch(() => ({}));
      lastProbeErr = errJson?.error?.message || `HTTP ${probeResp.status}`;
    }

    if (!chosen) {
      throw new Error(lastProbeErr || 'Tidak ditemukan model Gemini Flash / Flash-Lite aktif pada akun Free Tier ini.');
    }

    geminiState = {
      checkedAt: now,
      geminiConnected: true,
      model: chosen,
      lastError: null,
    };
  } catch (err) {
    geminiState = {
      checkedAt: now,
      geminiConnected: false,
      model: null,
      lastError: err.message || 'Gagal memverifikasi Gemini API',
    };
  }
  return geminiState;
}

async function classifyWithGemini(reasonOnly, modelName) {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const systemPrompt =
    'Anda asisten klasifikasi alasan izin praktikum mahasiswa. ' +
    'Tugas Anda HANYA mengklasifikasikan alasan ke tepat satu kategori berikut: ' +
    '"Sakit", "Kegiatan Akademik", "Urusan Keluarga", "Kondisi Darurat", atau "Lain-lain". ' +
    'Berikan confidence (0.0 sampai 1.0) dan explanation singkat 1 kalimat dalam bahasa Indonesia. ' +
    'JANGAN pernah menyetujui atau menolak pengajuan izin.';

  const body = {
    systemInstruction: { parts: [{ text: systemPrompt }] },
    contents: [{ role: 'user', parts: [{ text: `Alasan izin praktikan: "${reasonOnly}"` }] }],
    generationConfig: {
      temperature: 0.1,
      maxOutputTokens: 200,
      responseMimeType: 'application/json',
      responseSchema: {
        type: 'OBJECT',
        properties: {
          category: { type: 'STRING', enum: ALLOWED_CATEGORIES },
          confidence: { type: 'NUMBER' },
          explanation: { type: 'STRING' },
        },
        required: ['category', 'confidence', 'explanation'],
      },
    },
  };

  const resp = await fetchWithTimeout(
    url,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    },
    UPSTREAM_TIMEOUT_MS
  );

  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error(data?.error?.message || `Gemini API HTTP ${resp.status}`);
  }

  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    throw new Error('Respons Gemini kosong.');
  }

  const parsed = JSON.parse(rawText);
  const category = ALLOWED_CATEGORIES.includes(parsed.category) ? parsed.category : 'Lain-lain';
  const rawConf = typeof parsed.confidence === 'number' ? parsed.confidence : 0.85;
  const confidence = Math.max(0, Math.min(1, Number(rawConf.toFixed(2))));
  const cleanExpl = String(parsed.explanation || 'Memerlukan peninjauan manual asisten.')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 220);

  return {
    category,
    confidence,
    explanation: `[Gemini AI • ${modelName}] ${cleanExpl}`,
    status: 'success',
    model: modelName,
  };
}

async function writeAiResultToFirestore(leaveId, aiResult) {
  const writerToken = await getTrustedAssistantToken();
  const { projectId, firestoreEmulatorHost } = getFirebaseConfig();
  const baseUrl = firestoreEmulatorHost
    ? `http://${firestoreEmulatorHost}/v1/projects/${projectId}/databases/(default)/documents`
    : `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents`;

  const mask = [
    'updateMask.fieldPaths=aiCategory',
    'updateMask.fieldPaths=aiConfidence',
    'updateMask.fieldPaths=aiExplanation',
    'updateMask.fieldPaths=aiStatus',
  ].join('&');
  const url = `${baseUrl}/pertemuan8Data/app/leaveRequests/${encodeURIComponent(leaveId)}?${mask}`;

  const payload = {
    fields: {
      aiCategory: { stringValue: aiResult.category },
      aiConfidence: { doubleValue: aiResult.confidence },
      aiExplanation: { stringValue: aiResult.explanation },
      aiStatus: { stringValue: aiResult.status },
    },
  };

  const resp = await fetchWithTimeout(
    url,
    {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${writerToken}`,
      },
      body: JSON.stringify(payload),
    },
    6000
  );
  if (!resp.ok) {
    const errBody = await resp.text().catch(() => '');
    throw new Error(`Gagal menyimpan hasil AI ke Firestore (${resp.status}): ${errBody}`);
  }
}

async function handleLeaveClassify(req, res, { rawBody, corsOrigin, sendJson, isRateLimited }) {
  const authHeader = req.headers.authorization || '';
  const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!idToken) {
    sendJson(res, 401, { error: 'Authorization Bearer Firebase ID token wajib disertakan.' }, corsOrigin);
    return;
  }

  let parsedBody;
  try {
    parsedBody = JSON.parse(rawBody || '{}');
  } catch {
    sendJson(res, 400, { error: 'Body JSON tidak valid.' }, corsOrigin);
    return;
  }

  const rawReason = typeof parsedBody.reason === 'string' ? parsedBody.reason.replace(/\s+/g, ' ').trim() : '';
  const leaveId = typeof parsedBody.leaveId === 'string' ? parsedBody.leaveId.trim() : '';

  if (!rawReason || rawReason.length > 1000) {
    sendJson(res, 400, { error: 'Field "reason" wajib diisi (maksimal 1000 karakter).' }, corsOrigin);
    return;
  }
  if (!leaveId || !/^[a-zA-Z0-9_-]{3,140}$/.test(leaveId)) {
    sendJson(res, 400, { error: 'Field "leaveId" wajib diisi dengan format valid.' }, corsOrigin);
    return;
  }

  const { uid: callerUid } = await verifyFirebaseIdToken(idToken);
  const clientIp = req.socket?.remoteAddress || '127.0.0.1';
  if (isRateLimited(`ai:${clientIp}:${callerUid}`)) {
    sendJson(res, 429, { error: 'Terlalu banyak permintaan klasifikasi. Coba lagi sebentar.' }, corsOrigin);
    return;
  }

  const leaveFields = await readFirestoreDoc(
    `pertemuan8Data/app/leaveRequests/${encodeURIComponent(leaveId)}`,
    idToken
  );
  if (!leaveFields) {
    sendJson(res, 404, { error: 'Dokumen pengajuan izin tidak ditemukan.' }, corsOrigin);
    return;
  }
  const docStudentUid = leaveFields.studentUid?.stringValue || '';
  if (docStudentUid !== callerUid) {
    const userFields = await readFirestoreDoc(`pertemuan8Data/app/users/${encodeURIComponent(callerUid)}`, idToken);
    const callerRole = userFields?.role?.stringValue || '';
    if (callerRole !== 'asisten' && callerRole !== 'Asisten') {
      sendJson(res, 403, { error: 'Anda tidak memiliki izin menganalisis pengajuan ini.' }, corsOrigin);
      return;
    }
  }

  const state = await verifyGeminiFreeTierModel(false);
  if (!state.geminiConnected || !state.model) {
    sendJson(
      res,
      503,
      {
        error: state.lastError || 'Gemini API belum terhubung.',
        status: 'unavailable',
        geminiConnected: false,
      },
      corsOrigin
    );
    return;
  }

  // Kirim HANYA teks alasan izin (tanpa nama, NIM, email, atau lokasi) ke Gemini
  const aiResult = await classifyWithGemini(rawReason, state.model);

  let persistedByBackend = false;
  try {
    await writeAiResultToFirestore(leaveId, aiResult);
    persistedByBackend = true;
  } catch (persistErr) {
    console.warn('[AI Proxy] Gagal menyimpan hasil AI ke Firestore:', persistErr.message);
  }

  sendJson(
    res,
    200,
    {
      ...aiResult,
      geminiConnected: true,
      persistedByBackend,
    },
    corsOrigin
  );
}

module.exports = {
  verifyGeminiFreeTierModel,
  handleLeaveClassify,
};
