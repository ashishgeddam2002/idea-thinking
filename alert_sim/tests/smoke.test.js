/* Playwright smoke test for the study harness: runs the whole flow (consent -> language -> code -> practice ->
   trials -> workload -> download) in headless Chromium, checks the CSV/JSON, and checks that no network request is made.
   Run: node tests/smoke.test.js   (needs the `playwright` npm package and its Chromium) */
'use strict';
const { chromium } = require('playwright');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const { spawnSync } = require('node:child_process');
const assert = require('node:assert/strict');
const C = require('../alert_core.js');

const BASE = 'file://' + path.resolve(__dirname, '..', 'study.html');
const KEY = { left: 'l', stay: 's', nothing: 'n' };
let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('  ok   ' + name); } catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + (e && e.stack || e)); }
}
function parseCSV(text) {
  const lines = text.trim().split(/\r?\n/); const head = lines[0].split(',');
  return { head, rows: lines.slice(1).map(l => { const c = l.split(','); const o = {}; head.forEach((h, i) => o[h] = c[i]); return o; }) };
}
async function openPage(browser, query, viewport) {
  const ctx = await browser.newContext({ viewport: viewport || { width: 390, height: 844 }, acceptDownloads: true });
  const page = await ctx.newPage();
  const bad = [], errors = [];
  page.on('request', r => { if (!/^(file|data|blob):/.test(r.url())) bad.push(r.url()); });
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(BASE + query);
  return { ctx, page, bad, errors };
}
async function toPractice(page, lang) {
  assert.equal(await page.isDisabled('#btnConsent'), true, 'Continue must be disabled before consent boxes are ticked');
  const consentText = await page.textContent('#cText');
  assert.ok(consentText.includes('[ethics-approved text goes here]'), 'consent placeholder marker missing');
  assert.ok(/no ethics approval is claimed/i.test(await page.textContent('#sc-consent')), 'must state that no approval is claimed');
  await page.check('#ck18'); await page.check('#ckAgree'); await page.click('#btnConsent');
  if (lang) await page.check('#langRadios input[value="' + lang + '"]');
  await page.click('#btnLang');
  const code = (await page.textContent('#codeShow')).trim();
  assert.match(code, /^[A-HJKMNP-Z2-9]{6}$/);
  await page.check('input[name="role"][value="two_wheeler"]'); await page.click('#btnCode');
  return code;
}
async function waitOpen(page) { await page.waitForFunction(() => document.querySelector('#answers button') && document.querySelector('#answers button').getAttribute('aria-disabled') === 'false', null, { timeout: 8000 }); }

(async () => {
  const browser = await chromium.launch();
  console.log('Study harness smoke test (file:// URL, headless Chromium, phone-size viewport)');

  await test('full flow: consent, language, code, practice, 2 trials, workload, downloads, analyze.py reads the CSV', async () => {
    const { ctx, page, bad, errors } = await openPage(browser, '?n=2&fp=100,200&timeout=4000');
    const code = await toPractice(page, 'en');
    assert.equal((await page.textContent('#nTrials')).trim(), '2');
    await page.click('#btnPractice'); await page.click('#btnStart'); await waitOpen(page);
    await page.keyboard.press('l');
    assert.match(await page.textContent('#fbText'), /^Correct\./);
    await page.click('#btnMain');
    const plan = C.buildTrialPlan(code + '|1', 1, 100, 200).slice(0, 2);
    const given = [];
    for (let i = 0; i < 2; i++) {
      await page.click('#btnStart'); await waitOpen(page);
      const exp = C.expectedAnswer(plan[i].scenario);
      const ans = i === 0 ? exp : (exp === 'nothing' ? 'left' : 'nothing'); // second trial: deliberately wrong
      given.push(ans);
      if (i === 0) await page.click('#answers button[data-a="' + ans + '"]'); else await page.keyboard.press(KEY[ans]);
      await page.waitForSelector('#tRate:not([hidden])'); await page.waitForTimeout(500);
      await page.keyboard.press('4');
    }
    await page.waitForSelector('#sc-tlx:not([hidden])');
    for (const id of ['tlx_mental_1to7', 'tlx_effort_1to7', 'tlx_frustration_1to7']) await page.check('input[name="' + id + '"][value="3"]');
    await page.click('#btnTlx');
    await page.waitForSelector('#sc-done:not([hidden])');
    assert.match(await page.textContent('#doneText'), /completed 2 trials/);
    assert.ok(/only in this browser/i.test(await page.textContent('#sc-done')));
    const [dl1] = await Promise.all([page.waitForEvent('download'), page.click('#btnCsv')]);
    assert.equal(dl1.suggestedFilename(), 'alert_study_' + code + '.csv');
    const csv = fs.readFileSync(await dl1.path(), 'utf8');
    const { head, rows } = parseCSV(csv);
    assert.deepEqual(head, C.CSV_COLUMNS);
    assert.equal(rows.length, 3, 'practice + 2 trials');
    assert.equal(rows[0].practice, '1'); assert.equal(rows[0].correct, '1');
    for (let i = 0; i < 2; i++) {
      const r = rows[i + 1];
      assert.equal(r.condition, plan[i].condition); assert.equal(r.scenario, plan[i].scenario);
      assert.equal(r.expected_answer, C.expectedAnswer(plan[i].scenario)); assert.equal(r.answer, given[i]);
      assert.equal(r.correct, i === 0 ? '1' : '0'); assert.equal(r.clarity_1to5, '4'); assert.equal(r.participant_code, code);
      assert.equal(r.language, 'en'); assert.equal(r.role, 'two_wheeler'); assert.equal(r.tlx_effort_1to7, '3');
      assert.ok(Number(r.rt_ms) > 0 && Number(r.rt_ms) < 4000, 'rt_ms ' + r.rt_ms);
      assert.equal(r.trial_index, String(i + 1)); assert.equal(r.data_label, 'collected_by_harness');
    }
    // the downloaded CSV must be readable by analysis/analyze.py
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'study-'));
    fs.writeFileSync(path.join(tmp, 'p1.csv'), csv);
    const an = spawnSync('python3', ['-I', path.join(__dirname, '..', 'analysis', 'analyze.py'), tmp, '--boot', '200'], { encoding: 'utf8' });
    assert.equal(an.status, 0, 'analyze.py failed: ' + an.stderr);
    assert.ok(fs.existsSync(path.join(tmp, 'analysis_out', 'chart.svg')));
    assert.ok(!/SYNTHETIC/.test(fs.readFileSync(path.join(tmp, 'analysis_out', 'summary.md'), 'utf8')), 'real harness data must not be stamped synthetic');
    const [dl2] = await Promise.all([page.waitForEvent('download'), page.click('#btnJson')]);
    const js = JSON.parse(fs.readFileSync(await dl2.path(), 'utf8'));
    assert.equal(js.meta.participant_code, code); assert.equal(js.trials.length, 3); assert.equal(js.workload_1to7.tlx_mental_1to7, 3);
    console.log('       participant ' + code + ': ' + rows.slice(1).map(r => r.condition + '/' + r.scenario + ' ans=' + r.answer + ' ok=' + r.correct + ' rt=' + r.rt_ms + 'ms').join(' | '));
    // delete my data
    await page.click('#btnDelete');
    assert.equal(await page.evaluate(() => sessionStorage.getItem('alert_sim_study_v1')), null);
    assert.equal(await page.isDisabled('#btnCsv'), true);
    assert.deepEqual(bad, [], 'network requests made: ' + bad.join(', '));
    assert.deepEqual(errors, [], 'page errors: ' + errors.join(' | '));
    await ctx.close();
  });

  await test('timeout is recorded as an incorrect, censored answer', async () => {
    const { ctx, page, bad } = await openPage(browser, '?n=1&fp=100,100&timeout=2000');
    await toPractice(page, 'en');
    await page.click('#btnPractice'); await page.click('#btnStart'); await waitOpen(page); await page.keyboard.press('1'); await page.click('#btnMain');
    await page.click('#btnStart'); await waitOpen(page);
    await page.waitForSelector('#tRate:not([hidden])', { timeout: 4000 }); await page.waitForTimeout(500); await page.click('#ratings button:nth-child(2)');
    await page.waitForSelector('#sc-tlx:not([hidden])');
    for (const id of ['tlx_mental_1to7', 'tlx_effort_1to7', 'tlx_frustration_1to7']) await page.check('input[name="' + id + '"][value="7"]');
    await page.click('#btnTlx');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#btnCsv')]);
    const { rows } = parseCSV(fs.readFileSync(await dl.path(), 'utf8'));
    assert.equal(rows[1].answer, 'timeout'); assert.equal(rows[1].timeout, '1'); assert.equal(rows[1].correct, '0'); assert.equal(rows[1].rt_ms, ''); assert.equal(rows[1].clarity_1to5, '2');
    assert.deepEqual(bad, []);
    await ctx.close();
  });

  await test('every condition x scenario renders without error, in all three languages (answers enabled, no horizontal overflow)', async () => {
    for (const lang of ['en', 'hi', 'te']) {
      const { ctx, page, errors } = await openPage(browser, '?reps=1&fp=50,50&timeout=3000', { width: 360, height: 640 });
      await toPractice(page, lang);
      await page.click('#btnPractice'); await page.click('#btnStart'); await waitOpen(page); await page.keyboard.press('l'); await page.click('#btnMain');
      const seen = [];
      for (let i = 0; i < 16; i++) {
        await page.click('#btnStart'); await waitOpen(page);
        const ov = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        assert.equal(ov, 0, 'horizontal overflow in trial ' + (i + 1));
        seen.push(await page.evaluate(() => document.getElementById('phoneScr').innerText.replace(/\s+/g, ' ').trim()));
        await page.keyboard.press('n'); await page.waitForSelector('#tRate:not([hidden])'); await page.waitForTimeout(450); await page.keyboard.press('3');
      }
      await page.waitForSelector('#sc-tlx:not([hidden])');
      assert.deepEqual(errors, [], lang + ' errors: ' + errors.join(' | '));
      if (lang !== 'en') assert.ok(seen.some(t => /[ऀ-ॿఀ-౿]/.test(t)), lang + ' banner text should be non-Latin');
      await ctx.close();
    }
  });

  await browser.close();
  console.log('\n' + passed + ' passed, ' + failed + ' failed');
  process.exit(failed ? 1 : 0);
})();
