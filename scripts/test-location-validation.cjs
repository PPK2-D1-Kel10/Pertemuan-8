const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const { Module, createRequire } = require('node:module');

const projectRequire = createRequire(path.resolve(__dirname, '../package.json'));

function loadTypeScript(file) {
  const code = fs.readFileSync(file, 'utf8');
  const compiled = ts.transpileModule(code, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const loaded = new Module(file, module);
  loaded.paths = Module._nodeModulePaths(path.dirname(file));
  loaded.require = (id) => {
    if (id.startsWith('@/')) {
      const targetPath = path.resolve(__dirname, '../src', id.slice(2));
      const resolved = fs.existsSync(`${targetPath}.ts`) ? `${targetPath}.ts` : `${targetPath}.tsx`;
      return loadTypeScript(resolved);
    }
    if (id.startsWith('.')) {
      const resolvedPath = path.resolve(path.dirname(file), id);
      const withExt = fs.existsSync(`${resolvedPath}.ts`)
        ? `${resolvedPath}.ts`
        : fs.existsSync(`${resolvedPath}.tsx`)
        ? `${resolvedPath}.tsx`
        : resolvedPath;
      return loadTypeScript(withExt);
    }
    return projectRequire(id);
  };
  loaded._compile(compiled, file);
  return loaded.exports;
}

const {
  calculateHaversineDistanceMeters,
  validateLabConfiguration,
  validateLocationForAttendance,
  isValidCoordinate,
} = loadTypeScript(path.join(__dirname, '../src/utils/locationValidation.ts'));

const results = [];

function runCase(id, name, fn) {
  try {
    fn();
    results.push({ id, name, status: 'PASS' });
    console.log(`[PASS] ${id}: ${name}`);
  } catch (err) {
    results.push({ id, name, status: 'FAIL', error: err.message });
    console.error(`[FAIL] ${id}: ${name} -> ${err.message}`);
  }
}

console.log('=== UNIT TEST HAVERSINE & VALIDASI LOKASI (PERTEMUAN 8) ===\n');

const baseNow = 1_760_000_000_000;
const testLabLat = -6.200000;
const testLabLon = 106.800000;

runCase('TC-06A', 'Haversine titik identik menghasilkan 0 meter', () => {
  const dist = calculateHaversineDistanceMeters(testLabLat, testLabLon, testLabLat, testLabLon);
  assert.equal(dist, 0);
});

runCase('TC-06B', 'Haversine jarak 1 derajat lintang di ekuator ~ 111.19 km', () => {
  const dist = calculateHaversineDistanceMeters(0, 0, 1, 0);
  assert.ok(dist > 111000 && dist < 111400, `Unexpected equator distance: ${dist}`);
});

runCase('TC-06C', 'Validasi konfigurasi lab lengkap diterima dan menolak data kosong', () => {
  const ok = validateLabConfiguration({
    labName: 'Lab Uji Komputer',
    labLatitude: testLabLat,
    labLongitude: testLabLon,
    radiusMeters: 100,
    maxAccuracyMeters: 50,
  });
  assert.equal(ok.valid, true);

  const missingName = validateLabConfiguration({
    labName: '   ',
    labLatitude: testLabLat,
    labLongitude: testLabLon,
    radiusMeters: 100,
  });
  assert.equal(missingName.valid, false);

  const badRadius = validateLabConfiguration({
    labName: 'Lab Uji',
    labLatitude: testLabLat,
    labLongitude: testLabLon,
    radiusMeters: 5,
  });
  assert.equal(badRadius.valid, false);
});

runCase('TC-07', 'Posisi tepat di dalam radius diterima (distance <= radius)', () => {
  // ~44.5 m ke utara
  const insideLat = testLabLat + 0.0004;
  const res = validateLocationForAttendance({
    labLatitude: testLabLat,
    labLongitude: testLabLon,
    radiusMeters: 100,
    maxAccuracyMeters: 50,
    userLatitude: insideLat,
    userLongitude: testLabLon,
    accuracyMeters: 15,
    timestampMs: baseNow - 5000,
    nowMs: baseNow,
  });
  assert.equal(res.valid, true);
  assert.ok(res.distanceMeters > 40 && res.distanceMeters < 50);
});

runCase('TC-07B', 'Posisi tepat pada batas radius (distance == radius, akurasi tajam) diterima', () => {
  // Hitung offset lintang yang menghasilkan tepat <= 100m
  const exactRes = validateLocationForAttendance({
    labLatitude: 0,
    labLongitude: 0,
    radiusMeters: 100,
    maxAccuracyMeters: 50,
    userLatitude: 0,
    userLongitude: 0.00089932, // ~100.00m
    accuracyMeters: 10,
    timestampMs: baseNow,
    nowMs: baseNow,
  });
  assert.equal(exactRes.valid, true);
  assert.ok(exactRes.distanceMeters <= 100);
});

runCase('TC-08', 'Posisi di luar radius ditolak dengan kode outside_radius', () => {
  // ~222 m ke utara
  const outsideLat = testLabLat + 0.002;
  const res = validateLocationForAttendance({
    labLatitude: testLabLat,
    labLongitude: testLabLon,
    radiusMeters: 100,
    maxAccuracyMeters: 50,
    userLatitude: outsideLat,
    userLongitude: testLabLon,
    accuracyMeters: 12,
    timestampMs: baseNow - 2000,
    nowMs: baseNow,
  });
  assert.equal(res.valid, false);
  assert.equal(res.code, 'outside_radius');
  assert.ok(res.distanceMeters > 100);
});

runCase('TC-09', 'Koordinat tidak valid (NaN, Infinity, di luar -90..90 / -180..180) ditolak', () => {
  assert.equal(isValidCoordinate(95, 110), false);
  assert.equal(isValidCoordinate(-7, 200), false);
  assert.equal(isValidCoordinate(NaN, 110), false);
  assert.equal(isValidCoordinate(Infinity, 110), false);
  assert.throws(() => calculateHaversineDistanceMeters(91, 0, 0, 0));

  const res = validateLocationForAttendance({
    labLatitude: testLabLat,
    labLongitude: testLabLon,
    radiusMeters: 100,
    maxAccuracyMeters: 50,
    userLatitude: -91,
    userLongitude: 106.8,
    accuracyMeters: 10,
    timestampMs: baseNow,
    nowMs: baseNow,
  });
  assert.equal(res.valid, false);
  assert.equal(res.code, 'invalid_coords');
});

runCase('TC-10', 'Akurasi GPS terlalu buruk (> maxAccuracyMeters) ditolak dengan poor_accuracy', () => {
  const res = validateLocationForAttendance({
    labLatitude: testLabLat,
    labLongitude: testLabLon,
    radiusMeters: 100,
    maxAccuracyMeters: 50,
    userLatitude: testLabLat,
    userLongitude: testLabLon,
    accuracyMeters: 120,
    timestampMs: baseNow,
    nowMs: baseNow,
  });
  assert.equal(res.valid, false);
  assert.equal(res.code, 'poor_accuracy');
});

runCase('TC-11', 'Lokasi usang/kedaluwarsa (> 120 detik) ditolak dengan stale_location', () => {
  const res = validateLocationForAttendance({
    labLatitude: testLabLat,
    labLongitude: testLabLon,
    radiusMeters: 100,
    maxAccuracyMeters: 50,
    userLatitude: testLabLat,
    userLongitude: testLabLon,
    accuracyMeters: 10,
    timestampMs: baseNow - 180_000,
    nowMs: baseNow,
  });
  assert.equal(res.valid, false);
  assert.equal(res.code, 'stale_location');
});

runCase('TC-11B', 'Kebijakan batas konservatif menolak posisi tepi (>=90% radius) saat margin GPS melewati batas', () => {
  // Jarak ~95 m dengan radius 100 m dan akurasi 25 m (95 + 25 > 100 & accuracy > 15)
  const edgeRes = validateLocationForAttendance({
    labLatitude: 0,
    labLongitude: 0,
    radiusMeters: 100,
    maxAccuracyMeters: 50,
    userLatitude: 0.000854, // ~94.96m
    userLongitude: 0,
    accuracyMeters: 25,
    timestampMs: baseNow,
    nowMs: baseNow,
  });
  assert.equal(edgeRes.valid, false);
  assert.equal(edgeRes.code, 'uncertain_boundary');
});

runCase('TC-11C', 'Sesi tanpa konfigurasi lab ditolak dengan lab_unconfigured', () => {
  const res = validateLocationForAttendance({
    labLatitude: null,
    labLongitude: null,
    radiusMeters: 100,
    maxAccuracyMeters: 50,
    userLatitude: testLabLat,
    userLongitude: testLabLon,
    accuracyMeters: 10,
    timestampMs: baseNow,
    nowMs: baseNow,
  });
  assert.equal(res.valid, false);
  assert.equal(res.code, 'lab_unconfigured');
});

const passed = results.filter((r) => r.status === 'PASS').length;
const failed = results.filter((r) => r.status === 'FAIL').length;
console.log(`\nRingkasan: ${passed} PASS, ${failed} FAIL (Total ${results.length})`);
if (failed > 0) {
  process.exit(1);
}
