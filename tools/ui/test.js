#!/usr/bin/env node
/* MCR screen चाचणी: खरे ॲप, नमुना माहिती, फोन आणि संगणक. GitHub वर प्रत्येक बदलावर आपोआप चालते.
   हाताने: npm i --no-save playwright-core && PW_CHANNEL=chrome node tools/ui/test.js [SDPO|BORI] [m|d] */
'use strict';
const { chromium } = require('playwright-core'), http = require('http'), fs = require('fs'), path = require('path'), srv = require('./srv.js');
const ROOT = path.join(__dirname, '../../'), T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.png': 'image/png' }, only = process.argv.slice(2);
srv.seed(400);
const web = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f === '/') f = '/index.html'; try { const b = fs.readFileSync(path.join(ROOT, path.normalize(f))); r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/json' }); r.end(b); } catch (e) { r.writeHead(404); r.end(); } });
let bad = 0;
async function run(b, u, desk) {
  const tag = u + (desk ? ' संगणक' : ' फोन'), ok = (c, t) => { if (!c) bad++; console.log((c ? '✓ ' : '✗ ') + tag + ': ' + t); };
  const ctx = await b.newContext(Object.assign({ serviceWorkers: 'block' }, desk ? { viewport: { width: 1366, height: 800 } } : { viewport: { width: 400, height: 860 }, isMobile: true, hasTouch: true }));
  const p = await ctx.newPage(), errs = []; p.on('pageerror', e => { if (!/reading 'update'/.test(e.message)) errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]); }); p.on('dialog', d => d.accept());
  await ctx.route(x => x.hostname !== 'localhost', r => /script\.google\.com/.test(r.request().url()) ? r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: srv.call(r.request().postData()) }) : r.abort());
  await p.addInitScript(([t, x]) => { localStorage.setItem('pl_tok', t); localStorage.setItem('pl_uid', x); }, [srv.tok[u], u]);
  await p.goto('http://localhost:' + web.address().port + '/'); await p.waitForFunction(() => document.getElementById('app').classList.contains('on')); await p.waitForTimeout(2500);
  const fit = async n => { const w = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]); ok(w[0] <= w[1] + 1, n + ' पान रुंदीत बसते'); };
  ok(await p.evaluate(() => D.v === JSON.parse(JSON.stringify(D.v)) && ROWS.length > 0), 'लॉगिन आणि माहिती'); await fit('मुख्य');
  for (const v of ['list:all', 'list:marg', 'list:cc', 'list:disp', 'newe', 'reports', 'today', 'act', 'health', 'nta', 'pmore'].concat(u === 'SDPO' ? ['set'] : ['npv'])) {
    await p.evaluate(v => navTo(v), v); await p.waitForTimeout(350); const n = await p.evaluate(() => document.getElementById('main').textContent.trim().length); if (n < 30) ok(false, v + ' रिकामे'); await fit(v);
  }
  // यादीतून गुन्हा, back
  await p.evaluate(() => navTo('list:all')); await p.waitForTimeout(500); await p.evaluate(() => detail(ROWS.filter(o => !o.del && !o.ad && o.status === 'IO')[0])); await p.waitForTimeout(500);
  ok(await p.evaluate(() => !!document.querySelector('.ov')), 'गुन्हा उघडतो'); await p.goBack(); await p.waitForTimeout(600); ok(await p.evaluate(() => !document.querySelector('.ov') && VIEW === 'list'), 'back ने गुन्हा बंद, यादी तशीच');
  // प्रलंबित संख्या = मूळ नोंदींवरून
  ok(await p.evaluate(() => ROWS.filter(o => inSec(o, 'all')).length === D.rows.filter(r => { const g = k => r[D.cols.indexOf(k)]; return !g('deleted') && g('status') !== 'CLOSED'; }).length), 'प्रलंबित संख्या बरोबर');
  // तुलना: आकडे थेट नोंदींवरून पुन्हा मोजून
  await p.evaluate(() => cmpDlg()); await p.waitForTimeout(400);
  const c = await p.evaluate(() => { const M = [...document.querySelectorAll('#cmM option')].map(o => o.value), k = CMPS.m, raw = D.rows.filter(r => { const g = x => r[D.cols.indexOf(x)]; return !g('deleted') && g('type') !== 'AD' && String(g('date')).slice(0, 7) === k; }).length; return { first: M[M.length - 1], k, cur: k === rptYm(), raw, n: +document.querySelector('.cmk b').textContent.replace(/,/g, '') }; });
  ok(c.first >= '2026-10' && (c.cur || c.raw === c.n), 'तुलना: ' + c.k + ' नवीन गुन्हे ' + c.n); ok(await p.evaluate(() => { const d = document.querySelector('.cmd'); return d.scrollWidth <= d.clientWidth + 1; }), 'तुलना रुंदीत बसते');
  await p.goBack(); await p.waitForTimeout(500); ok(await p.evaluate(() => !document.querySelector('.cmd')), 'back ने तुलना बंद');
  // ॲपची अडचण SDPO पर्यंत; गुन्ह्याची माहिती त्यात नाही
  await p.evaluate(() => { aeAdd(new TypeError('चाचणी test नाव 98765432 "नमुना व्यक्ती गोपनीय मजकूर"')); aeAdd(new TypeError('uitest 98765432 "secret person text here"')); AE.busy = 0; aeSend(); }); await p.waitForTimeout(600);
  const g = JSON.parse(srv.call(JSON.stringify({ fn: 'getData', args: [srv.tok.SDPO, true], v: 'x' }))), z = g.z ? JSON.parse(require('zlib').gunzipSync(Buffer.from(g.d, 'base64'))).d : g.d, mine = z.errs.rows.filter(r => r[1] === u && /uitest/.test(r[4]));
  ok(mine.length === 1 && !/9876|secret|नमुना/.test(mine.join()), 'अडचण SDPO ला दिसते, गोपनीय मजकूर गाळून ' + JSON.stringify(mine));
  if (u === 'SDPO') { await p.evaluate(e => { D.errs = e; navTo('home'); }, z.errs); await p.waitForTimeout(500); ok(await p.evaluate(() => SD_TD.some(x => /अडचण/.test(x.t))), 'मुख्य पानावर सूचना'); await p.evaluate(() => errDlg()); await p.waitForTimeout(300); ok(await p.evaluate(() => document.querySelectorAll('.errl>div').length > 0), 'अडचणींची यादी'); }
  else ok(await p.evaluate(() => D.errs === null), 'पो.स्टे. ला इतरांच्या अडचणी दिसत नाहीत');
  ok(!errs.length, 'पानात चूक नाही ' + errs.slice(0, 3).join(' | ')); await ctx.close();
}
(async () => {
  await new Promise(k => web.listen(0, k)); const b = await chromium.launch(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {});
  const J = [['SDPO', 0], ['SDPO', 1], ['BORI', 0], ['BORI', 1]].filter(j => only.every(a => a === j[0] || a === (j[1] ? 'd' : 'm')));
  for (const j of J) await run(b, j[0], j[1]);                                             // एकामागून एक: अडचणींची नोंद मिसळू नये
  await b.close(); web.close(); console.log(bad ? '\n✗ ' + bad + ' चाचण्या चुकल्या' : '\n✓ सर्व screen चाचण्या बरोबर'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error('✗ ' + (e.stack || e).slice(0, 800)); process.exit(1); });
