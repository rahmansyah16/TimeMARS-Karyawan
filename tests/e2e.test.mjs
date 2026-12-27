/*
 * End-to-end checks on the built app (run `npm run build` first, then `npm test`).
 * Needs Playwright with Chromium:  npm i -D playwright && npx playwright install chromium
 */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { extname, join, normalize } from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = 'dist/app';
const FIX = 'tests/fixtures';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.woff2': 'font/woff2' };

let server, base, browser;

before(async () => {
  assert.ok(existsSync(join(ROOT, 'index.html')), 'run `npm run build` before `npm test`');
  server = createServer(async (req, res) => {
    const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^([/\\])+/, '') || 'index.html';
    try { res.writeHead(200, { 'content-type': TYPES[extname(path)] || 'application/octet-stream' }); res.end(await readFile(join(ROOT, path))); }
    catch { res.writeHead(404); res.end(); }
  });
  await new Promise((r) => server.listen(0, r));
  base = `http://localhost:${server.address().port}/`;
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.close(); });

/* a phone-sized page that fails the test on any script error */
async function phone(t, opts = {}, url = base) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 820 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, ...opts });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  t.after(async () => { await ctx.close(); assert.deepEqual(errors, [], 'no script errors'); });
  await page.goto(url);
  await page.waitForTimeout(800);
  return page;
}
/* "Salin link" packs the template first, so wait for its message before reading the clipboard */
async function copiedLink(page) {
  await page.evaluate(() => navigator.clipboard.writeText(''));
  await page.click('#shareCopy');
  await page.waitForFunction(() => /disalin/.test(document.querySelector('#toastMsg').textContent) && !document.querySelector('#toast').hidden);
  return page.evaluate(() => navigator.clipboard.readText());
}
/* pick photos the way a person does: tap Galeri, choose in the file picker */
async function pickFromGallery(page, file) {
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.click('#galBtn')]);
  await chooser.setFiles(file);
}
/* the team picker opens before the first photo */
async function chooseDivisi(page, name) {
  await page.click('#divChip');
  await page.click(`#divList button:has-text("${name}")`);
  await page.waitForSelector('#divPick', { state: 'hidden' });
}
const SCRIPT = 'https://script.google.com/macros/s/AKfycbTEST123/exec';
/* admin fields in Atur → Kirim ke Google Drive */
async function setDrive(page, url, key) {
  await page.click('#openSet');
  await page.evaluate(() => { document.querySelector('#driveAdmin').open = true; });
  await page.fill('#f_driveUrl', url); await page.press('#f_driveUrl', 'Tab');
  await page.fill('#f_driveKey', key); await page.press('#f_driveKey', 'Tab');
  await page.click('#setDone');
}
/* a stand-in for the Apps Script web app; reply(body) returns the JSON answer or 'fail' */
async function fakeScript(page, reply) {
  const calls = [];
  await page.route(SCRIPT + '**', async (route) => {
    const req = route.request();
    const body = req.method() === 'POST' ? JSON.parse(req.postData()) : null;
    calls.push({ method: req.method(), url: req.url(), body });
    const r = reply(body, req);
    if (r === 'fail') return route.abort('internetdisconnected');
    await route.fulfill({ status: 200, headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' }, body: JSON.stringify(r) });
  });
  return calls;
}
const activeTemplate = (page) => page.evaluate(() => document.querySelector('.tpl[aria-pressed=true]').getAttribute('aria-label'));

test('opens with a stamp preview and the built-in templates', async (t) => {
  const page = await phone(t);
  assert.equal(await page.locator('.tpl[data-id]').count(), 7);
  const drawn = await page.evaluate(() => { const c = document.querySelector('#overlay'); return c.width > 0 && c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some((v) => v > 0); });
  assert.ok(drawn, 'overlay has pixels');
});

test('gallery photo keeps its own time and GPS from EXIF', async (t) => {
  const page = await phone(t);
  await page.setInputFiles('#galInput', join(FIX, 'photo-exif.jpg'));
  await page.waitForSelector('#viewer:not([hidden])');
  const meta = await page.textContent('#vMeta');
  assert.match(meta, /28 Oktober 2026 07:15:30/);
  assert.match(meta, /Koordinat dari data foto/);
});

test('generator design can be used, edited and saved', async (t) => {
  const page = await phone(t);
  await page.click('.tpl.add');
  await page.waitForSelector('#genGrid .gen-item');
  assert.equal(await page.locator('#genGrid .gen-item').count(), 6);
  await page.click('#genGrid .gen-item >> nth=0');
  await page.click('#genUse');
  const name = await activeTemplate(page);
  await page.click('.tpl[aria-pressed=true]');            // second tap opens the editor
  await page.waitForSelector('#editor:not([hidden])');
  await page.click('#edTabs [data-tab=add]');
  await page.click('#edPanel .icon-grid button >> nth=0');
  assert.equal(await page.isVisible('#edSel'), true, 'new layer is selected');
  await page.click('#edSave');
  assert.equal(await page.isHidden('#editor'), true);
  assert.equal(await activeTemplate(page), name);
});

test('a saved design moves to another phone by link pasted in the studio, and survives a reload', async (t) => {
  const page = await phone(t, { permissions: ['clipboard-read', 'clipboard-write'] });
  await page.click('.tpl.add');
  await page.waitForSelector('#genGrid .gen-item');
  await page.click('#genGrid .gen-item >> nth=1');
  await page.click('#genUse');
  const name = await activeTemplate(page);
  await page.click('#openSet');
  await page.click("#myTpls .mytpl >> nth=0 >> button:has-text('Bagikan')");   // jumps to "Bagikan template" with it chosen
  const link = await copiedLink(page);
  assert.match(link, /#t=z[A-Za-z0-9_-]+$/);

  const other = await phone(t);
  await other.click('.tpl.add');
  await other.fill('#stCode', 'Coba template ini ' + link);
  await other.click('#stImport');
  await other.waitForSelector('#shareIn:not([hidden])');
  await other.click('#inUse');
  assert.equal(await activeTemplate(other), name);
  await other.reload();
  await other.waitForTimeout(800);
  assert.equal(await activeTemplate(other), name);
});

test('the admin\'s setup link brings template, logo, organisation and Drive settings to an employee', async (t) => {
  const page = await phone(t, { permissions: ['clipboard-read', 'clipboard-write'] });
  await setDrive(page, SCRIPT, 'kunciRahasia123');
  await page.click('#openSet');
  await page.fill('#f_instansi', 'SPPG Selat Tanjung Medan');
  await page.fill('#f_petugas', 'Rahmansyah');
  await page.setInputFiles('#logoInput', join(FIX, 'logo.png'));
  await page.waitForSelector('#logoPrev img');
  await page.selectOption('#shareTpl', 'catatan');
  const link = await copiedLink(page);

  const other = await phone(t, {}, link);
  await other.waitForSelector('#shareIn:not([hidden])');
  assert.match(await other.textContent('#inInfo'), /SPPG Selat Tanjung Medan/);
  assert.match(await other.textContent('#inInfo'), /pengaturan kirim ke Google Drive/);
  assert.equal(await other.evaluate(() => location.hash), '', 'link data is removed from the address bar');
  await other.click('#inUse');
  assert.equal(await activeTemplate(other), 'Template Catatan');
  const got = await other.evaluate(() => ({ i: __cwTest.S.instansi, p: __cwTest.S.petugas, d: __cwTest.S.drive, logo: (__cwTest.S.logo || '').slice(0, 22) }));
  assert.deepEqual(got, { i: 'SPPG Selat Tanjung Medan', p: '', d: { url: SCRIPT, key: 'kunciRahasia123' }, logo: 'data:image/png;base64,' });
});

test('a broken or hostile link is refused without changing anything', async (t) => {
  const page = await phone(t, {}, base + '#t=zAAAAAAAAAAAAAAAAAAAAAAAA');
  await page.waitForTimeout(400);
  assert.equal(await page.isHidden('#shareIn'), true);
  const bad = await page.evaluate(async () => {
    const json = JSON.stringify({ v: 3, tpl: 'klasik', look: { accent: 'red;x', pos: 'zz', scale: 99 }, content: { instansi: 'A'.repeat(500) }, logo: 'data:image/svg+xml;base64,PHN2Zz4=' });
    location.hash = 't=j' + btoa(json).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    await new Promise((r) => setTimeout(r, 500));
    return { open: !document.querySelector('#shareIn').hidden, info: document.querySelector('#inInfo').textContent };
  });
  assert.equal(bad.open, true);
  await page.click('#inUse');
  const S = await page.evaluate(() => ({ accent: __cwTest.S.accent, pos: __cwTest.S.pos, scale: __cwTest.S.scale, len: __cwTest.S.instansi.length, logo: __cwTest.S.logo }));
  assert.deepEqual(S, { accent: '#FFC21A', pos: 'bl', scale: 1.5, len: 120, logo: null });
});

test('manual date and time go on the stamp, also for gallery photos', async (t) => {
  const page = await phone(t);
  assert.equal(await page.isHidden('#timeBadge'), true);
  await page.click('#openSet');
  await page.click('#timeSeg [data-mode=manual]');
  await page.fill('#f_date', '2026-10-15');
  await page.fill('#f_time', '18:39');
  await page.click('#setDone');
  assert.match(await page.textContent('#timeBadge'), /Kam 15 Okt 2026 18:39/);
  await page.setInputFiles('#galInput', join(FIX, 'photo-exif.jpg'));
  await page.waitForSelector('#viewer:not([hidden])');
  const meta = await page.textContent('#vMeta');
  assert.match(meta, /Kamis, 15 Oktober 2026 18:39:00/);
  assert.match(meta, /Waktu manual/);
  await page.click('#vClose');
  await page.click('#timeBadge');
  await page.click('#timeSeg [data-mode=auto]');
  await page.click('#setDone');
  assert.equal(await page.isHidden('#timeBadge'), true);
});

test('every photo is kept on the phone too, named after the team; camera shots stay on the camera', async (t) => {
  const page = await phone(t);
  await chooseDivisi(page, 'Pemorsian');
  let dl = page.waitForEvent('download');
  await page.setInputFiles('#camInput', join(FIX, 'photo-exif.jpg'));
  assert.equal((await dl).suggestedFilename(), 'TimeMARS_PEMORSIAN_20261028_071530.jpg');
  await page.waitForSelector('#toast:not([hidden])');
  assert.match(await page.textContent('#toastMsg'), /tersimpan di HP dan sedang dikirim ke Drive/);
  assert.equal(await page.isHidden('#viewer'), true, 'stays on the camera');
  assert.equal(await page.textContent('#thumbCount'), '1');

  dl = page.waitForEvent('download');
  await pickFromGallery(page, join(FIX, 'photo-exif.jpg'));
  assert.equal((await dl).suggestedFilename(), 'TimeMARS_PEMORSIAN_20261028_071530_2.jpg', 'same time gets its own name');
  await page.waitForSelector('#viewer:not([hidden])');
  assert.match(await page.textContent('#vSave'), /Simpan lagi/);
  assert.match(await page.textContent('#vMeta'), /Divisi Pemorsian/);
  assert.match(await page.textContent('#vMeta'), /Menunggu dikirim ke Drive/);
  assert.equal(await page.locator('#autoSave').count(), 0, 'no switch to turn keeping a copy off');
});

test('no photo before a team is chosen; the team is on the stamp', async (t) => {
  const page = await phone(t);
  assert.equal(await page.textContent('#divChipText'), 'Pilih divisi');
  await page.click('#shutter');
  await page.waitForSelector('#divPick:not([hidden])');
  assert.equal(await page.locator('#divList button').count(), 5);
  assert.deepEqual(await page.$$eval('#divList b', (b) => b.map((x) => x.textContent)), ['Persiapan', 'Pengolahan', 'Pemorsian', 'Distribusi', 'Ompreng']);
  await page.click('#divList button:has-text("Distribusi")');
  assert.equal(await page.textContent('#divChipText'), 'Divisi Distribusi');
  assert.equal(await page.evaluate(() => __cwTest.stampData(new Date(), __cwTest.currentLoc()).title), 'Divisi Distribusi');
  await page.click('#openSet');
  assert.equal(await page.getAttribute('#divSeg button:has-text("Distribusi")', 'aria-pressed'), 'true');
  assert.equal(await page.locator('#f_title').count(), 0, 'Judul field is gone');
});

test('photos go to the Drive script with the stamp time and team, and show where they landed', async (t) => {
  const page = await phone(t);
  const calls = await fakeScript(page, () => ({ ok: true, path: '2026 / 25 / M2H1 / 03 PEMORSIAN', url: 'https://drive.google.com/file/d/abc' }));
  await setDrive(page, SCRIPT, 'kunciRahasia123');
  await chooseDivisi(page, 'Pemorsian');
  await page.evaluate(() => { __cwTest.S.timeMode = 'manual'; __cwTest.S.manualAt = '2026-12-14T06:00'; });
  await page.setInputFiles('#camInput', join(FIX, 'photo-exif.jpg'));
  await page.waitForFunction(() => __cwTest.up.lastPath !== '');
  const post = calls.find((c) => c.method === 'POST').body;
  assert.equal(post.key, 'kunciRahasia123');
  assert.equal(post.divisi, 'pemorsian');
  assert.equal(post.stamp, '2026-12-14T06:00:00');
  assert.equal(post.manual, true);
  assert.match(post.real, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/);
  assert.match(post.data, /^\/9j\//, 'a JPEG');
  assert.equal(await page.isHidden('#cloudCount'), true, 'nothing waiting');
  await page.click('#thumbBtn');
  await page.waitForSelector('#viewer:not([hidden])');
  assert.match(await page.textContent('#vMeta'), /Terkirim ke Drive: 2026 \/ 25 \/ M2H1 \/ 03 PEMORSIAN/);
});

test('without signal photos wait on the phone, also across a restart, and go out later', async (t) => {
  const page = await phone(t);
  let online = false;
  const calls = await fakeScript(page, () => (online ? { ok: true, path: '2026 / 25 / M2H1 / 04 DISTRIBUSI' } : 'fail'));
  await setDrive(page, SCRIPT, 'kunciRahasia123');
  await chooseDivisi(page, 'Distribusi');
  await page.setInputFiles('#camInput', join(FIX, 'photo-exif.jpg'));
  await page.waitForFunction(() => __cwTest.up.error !== '' && !__cwTest.up.sending);
  assert.equal(await page.textContent('#cloudCount'), '1');
  assert.equal(await page.getAttribute('#cloudBtn', 'data-state'), 'warn');

  await page.reload(); await page.waitForTimeout(400);       // app closed and opened, still no signal
  await page.waitForFunction(() => __cwTest.up.pending === 1 && !__cwTest.up.sending);
  online = true;
  await page.click('#openSet');
  await page.click('#driveSend');                                // "Kirim sekarang"
  await page.waitForFunction(() => __cwTest.up.pending === 0 && __cwTest.up.lastPath !== '');
  assert.match(await page.textContent('#driveNote'), /Semua foto sudah terkirim/);
  assert.equal(calls.filter((c) => c.method === 'POST' && c.body).length >= 3, true);
  assert.equal(new Set(calls.filter((c) => c.body).map((c) => c.body.id)).size, 1, 'the same photo, not copies');
});

test('a wrong key stops sending and says so; the connection test reports it', async (t) => {
  const page = await phone(t);
  await fakeScript(page, () => ({ ok: false, code: 'kunci', error: 'Kunci salah.' }));
  await setDrive(page, SCRIPT, 'kunciKeliru999');
  await chooseDivisi(page, 'Ompreng');
  await page.setInputFiles('#camInput', join(FIX, 'photo-exif.jpg'));
  await page.waitForFunction(() => __cwTest.up.blocked);
  await page.click('#cloudBtn');
  assert.match(await page.textContent('#driveNote'), /Pengiriman berhenti: Kunci salah/);
  await page.click('#driveTest');
  await page.waitForFunction(() => /Gagal: Kunci salah/.test(document.querySelector('#toastMsg').textContent));
});

test('settings are stored apart from the TimeMARS app on the same website', async (t) => {
  const page = await phone(t);
  await chooseDivisi(page, 'Persiapan');
  await page.waitForTimeout(400);
  const keys = await page.evaluate(() => Object.keys(localStorage));
  assert.ok(keys.includes('tmkaryawan.settings.v1'), keys.join(','));
  assert.ok(!keys.some((k) => k.startsWith('capwaktu.')));
});

test('the phone back button closes the photo and other screens instead of leaving the app', async (t) => {
  const page = await phone(t);
  await page.evaluate(() => { window.__stillHere = true; });
  await page.setInputFiles('#camInput', join(FIX, 'photo-exif.jpg'));     // stays on the camera
  await page.waitForSelector('#thumbCount:not([hidden])');
  await page.click('#thumbBtn');                                          // look at the photo
  await page.waitForSelector('#viewer:not([hidden])');
  await page.goBack();
  await page.waitForSelector('#viewer', { state: 'hidden' });
  assert.equal(await page.evaluate(() => window.__stillHere), true, 'still in the app');

  await page.click('#openSet');
  await page.goBack();
  await page.waitForSelector('#settings', { state: 'hidden' });
  assert.equal(await page.evaluate(() => window.__stillHere), true);

  await page.click('#openSet');                                           // closing with the button
  await page.click('#setDone');                                           // leaves no extra step behind
  await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => !!(history.state && history.state.cwGuard)), false);
});

test('file names stay unique after the app is closed and opened again', async (t) => {
  const page = await phone(t);
  await page.evaluate(() => { __cwTest.S.timeMode = 'manual'; __cwTest.S.manualAt = '2026-10-29T08:23'; });
  const names = [];
  page.on('download', (d) => names.push(d.suggestedFilename()));
  await page.setInputFiles('#camInput', join(FIX, 'photo-exif.jpg'));
  await page.waitForFunction(() => document.querySelector('#thumbCount').textContent === '1');
  await page.reload(); await page.waitForTimeout(800);                    // like closing the app
  await page.setInputFiles('#camInput', join(FIX, 'photo-exif.jpg'));
  await page.waitForFunction(() => document.querySelector('#thumbCount').textContent === '1');
  await page.waitForTimeout(300);
  assert.deepEqual(names, ['TimeMARS_20261029_082300.jpg', 'TimeMARS_20261029_082300_2.jpg']);
});

test('is installable and opens offline', async (t) => {
  const page = await phone(t);
  const cdp = await page.context().newCDPSession(page);
  const { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors');
  assert.deepEqual(installabilityErrors, []);
  await page.reload(); await page.waitForTimeout(800);
  await page.context().setOffline(true);
  await page.reload(); await page.waitForTimeout(800);
  assert.equal(await page.locator('#shutter').count(), 1);
  await page.context().setOffline(false);
});
