#!/usr/bin/env node
/* MCR जतन चाचणी: प्रत्येक "जतन करा" प्रत्यक्ष दाबून नोंद सर्व्हरवर पोहोचते का. फोनवर खरा बोटाचा स्पर्श (touch).
   हाताने: PW_CHANNEL=chrome node tools/ui/save.js [SDPO|BORI] [m|s|d] [new|case|page|set]   (s = छोटा फोन, कीबोर्ड उघडा) */
'use strict';
const { chromium } = require('playwright-core'), http = require('http'), fs = require('fs'), path = require('path'), srv = require('./srv.js');
const ROOT = path.join(__dirname, '../../'), T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.png': 'image/png' };
const [U, K, ONLY] = [process.argv[2] || 'BORI', process.argv[3] || 'm', process.argv[4]], desk = K === 'd', VP = { m: { width: 412, height: 800 }, s: { width: 360, height: 460 }, d: { width: 1366, height: 800 } }[K];
srv.seed(400);
const web = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f === '/') f = '/index.html'; try { const b = fs.readFileSync(path.join(ROOT, path.normalize(f))); r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/json' }); r.end(b); } catch (e) { r.writeHead(404); r.end(); } });
let bad = 0; const ok = (c, t) => { if (!c) bad++; console.log((c ? '✓ ' : '✗ ') + U + ' ' + K + ': ' + t); };
(async () => {
  await new Promise(k => web.listen(0, k));
  const b = await chromium.launch(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : fs.existsSync('/opt/pw-browsers/chromium') ? { executablePath: '/opt/pw-browsers/chromium' } : {});
  const ctx = await b.newContext(Object.assign({ serviceWorkers: 'block', viewport: VP }, desk ? {} : { isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36' }));
  const p = await ctx.newPage(), errs = [], calls = []; p.setDefaultTimeout(4000);
  p.on('pageerror', e => { if (!/reading 'update'/.test(e.message)) errs.push(e.message + ' ' + (e.stack || '').split('\n')[1]); }); p.on('dialog', d => d.accept());
  await ctx.route(x => x.hostname !== 'localhost', r => {
    if (!/script\.google\.com/.test(r.request().url())) return r.abort();
    const q = r.request().postData(), a = srv.call(q); try { const j = JSON.parse(q), k = JSON.parse(a); calls.push({ k: j.fn + ':' + (typeof j.args[1] === 'string' ? j.args[1] : ''), e: k.z || k.ok || /Excel तयार झाली नाही/.test(k.e) /* चाचणीत Drive नाही */ ? '' : k.e || 'चूक' }); } catch (e) {}
    r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: a });
  });
  await p.addInitScript(([t, x]) => { localStorage.setItem('pl_tok', t); localStorage.setItem('pl_uid', x); window.print = () => {}; window.open = () => null; }, [srv.tok[U], U]);
  await p.goto('http://localhost:' + web.address().port + '/'); await p.waitForFunction(() => document.getElementById('app').classList.contains('on'), null, { timeout: 25000 }); await p.waitForTimeout(1500);
  const wait = n => p.waitForTimeout(n), loc = s => typeof s === 'string' ? p.locator(s).filter({ visible: true }).last() : s;
  const press = async s => { const l = loc(s); await l.scrollIntoViewIfNeeded(); return desk ? l.click() : l.tap(); };
  const shut = () => p.evaluate(() => { document.querySelectorAll('.ov,.typpop').forEach(o => { const c = o.querySelector('[data-close]'); if (c) c.click(); o.remove(); }); const t = document.getElementById('toast'); if (t) { t.className = ''; t.textContent = ''; } });
  // रिकामे रकाने भरा (आधीचे तसेच)
  const fill = root => p.evaluate(root => {
    const O = [...document.querySelectorAll(root)].pop(); if (!O) return; const td = D.today;
    for (const el of O.querySelectorAll('select,input,textarea')) {
      if (el.disabled || el.readOnly || el.dataset.f || el.value || /checkbox|radio|file|hidden/.test(el.type) || (!el.offsetParent && el.type !== 'date')) continue;
      if (el.tagName === 'SELECT') { const o = [...el.options].find(o => o.value && !/^__|इतर/.test(o.value)); if (!o) continue; el.value = o.value; }
      else el.value = el.type === 'date' ? td : /dtx/.test(el.className) ? td.split('-').reverse().join('') : /mob|tel/i.test(el.name + el.id + el.type) ? '9000000000' : el.type === 'number' || el.inputMode === 'numeric' ? '1' : 'नमुना';
      el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }, root);
  // काम करा; अपेक्षित जतन सर्व्हरवर चूक न येता पोहोचले पाहिजे
  const job = async (t, want, fn, after) => {
    const c0 = calls.length, e0 = errs.length; let x = '';
    try { await fn(); } catch (e) { x = e.message.replace(/\s+/g, ' ').slice(0, 1400); }
    for (let i = 0; i < 25 && !calls.slice(c0).some(c => c.k === want); i++) await wait(100); await wait(350);
    const C = calls.slice(c0), hit = C.some(c => c.k === want && !c.e), er = C.filter(c => c.e).map(c => c.k + ' ' + c.e), pe = errs.slice(e0);
    let a = true; if (hit && after) a = await p.evaluate(after[0], after[1]).catch(e => 'चूक ' + e.message.slice(0, 100));
    const good = hit && !er.length && !pe.length && !x && a === true;
    ok(good, t + (good ? '' : ' | ' + want + (hit ? ' पोहोचले' : ' पोहोचले नाही') + ' ' + er.join() + ' ' + pe.join() + ' ' + x + ' ' + (a === true ? '' : JSON.stringify(a)) + ' [' + await p.evaluate(() => (document.getElementById('toast') || {}).textContent || '') + ']'));
    await shut();
  };
  const date = async id => { const td = (await p.evaluate(() => D.today)).split('-').reverse().join(''), t = p.locator('.dtw:has(#' + id + ') .dtx'); if (await t.count()) { await t.fill(td); await p.keyboard.press('Tab'); } else await p.fill('#' + id, await p.evaluate(() => D.today)); };

  if (!ONLY || ONLY === 'new') {
    for (const g of ['CR', 'AD']) {
      await p.evaluate(g => editForm(null, g === 'AD' ? 'AD' : undefined), g); await wait(600);
      // रिकाम्या फॉर्मवर दाबले तर काय भरायचे ते सांगते; बटण गायब होत नाही
      await press('#wz_next'); await wait(500); const m = await p.evaluate(() => [document.getElementById('toast').textContent, !!document.getElementById('wz_next').offsetParent]); ok(/हे भरा/.test(m[0]) && m[1], 'नवीन ' + g + ' रिकामा: ' + m);
      if (U === 'SDPO') await p.selectOption('#wz_ps', 'BELA');
      if (g === 'CR') { await p.fill('#wz_cr', '9001'); await p.fill('#wz_kman', '303(2) बीएनएस'); await press('#wz_kadd'); await date('wz_dt'); await p.selectOption('#wz_pl', { index: 1 }); await press('#wz_st [data-v=A]'); await p.selectOption('#wz_io', { index: 1 }); }
      else { await p.fill('#wz_acr', '9002'); await date('wz_adt'); for (const [k, v] of [['apl', { index: 1 }], ['agn', 'MALE'], ['acs', { index: 1 }], ['aio', { index: 1 }], ['ars', { index: 1 }]]) await p.selectOption('#wz_' + k, v); }
      await wait(400); if (g === 'CR') for (const l of [1, 2, 3]) if (await p.evaluate(l => { const s = document.getElementById('wz_s' + l); return !!(s && s.offsetParent && !s.value); }, l)) await p.selectOption('#wz_s' + l, { index: 1 });
      await job('नवीन ' + (g === 'CR' ? 'गुन्हा' : 'मर्ग') + ' जतन', 'act:save', () => press('#wz_next'), [n => ROWS.filter(o => +o.crno === n).length === 1 && !document.querySelector('.wz') || 'नोंद यादीत नाही', g === 'CR' ? 9001 : 9002]);
    }
  }
  if (!ONLY || ONLY === 'new' || ONLY === 'head') { // कलमावरून हेड ओळखले नाही: हेडचा रकाना दिसतो, निवडल्यावर जतन होते (16.2.1 मध्ये सर्व्हर "प्रधान शीर्ष भरा" म्हणून अडवत होता)
    let n = 9010; for (const kal of ['142 महाराष्ट्र पोलिस कायदा', '142 महाराष्ट्र पोलीस कायदा', '122 महाराष्ट्र पोलीस कायदा', '9 महा पशु संर्वधन कायदा', '5 नमुना कायदा 2020', '135 भावीका', '27 एनडीपिएस ऑक्ट', '66(ड) माहीती तंत्रज्ञान अधी', '11(1) प्रा. नि. वा. का. 1960', '3, 7 जीवनावश्यक वस्तू कायदा', '65(ई) मदाका', '3, 181 मोवाका', '303(2) बीएनएस', '999 बीएनएस']) {
      n++; await p.evaluate(() => editForm(null)); await wait(500); if (U === 'SDPO') await p.selectOption('#wz_ps', 'BELA'); await p.fill('#wz_cr', String(n)); await p.fill('#wz_kman', kal); await press('#wz_kadd'); await date('wz_dt'); await p.selectOption('#wz_pl', { index: 1 }); await press('#wz_st [data-v=A]'); await p.selectOption('#wz_io', { index: 1 }); await wait(250);
      const vis = await p.locator('#wz_ph').isVisible(); if (vis) { await press('#wz_next'); await wait(400); const t = await p.evaluate(() => document.getElementById('toast').textContent); if (!/हेड/.test(t)) ok(false, kal + ': हेड बाकी सांगितले नाही: ' + t); await p.selectOption('#wz_ph', { index: 1 }); await wait(250); }
      for (const l of [1, 2, 3]) if (await p.evaluate(l => { const s = document.getElementById('wz_s' + l); return !!(s && s.offsetParent && !s.value); }, l)) await p.selectOption('#wz_s' + l, { index: 1 });
      if (vis && process.env.SHOT) await p.screenshot({ path: process.env.SHOT + n + '.png' });
      await job('कलम ' + kal + (vis ? ' (हेड निवडून)' : ' (हेड आपोआप)'), 'act:save', () => press('#wz_next'), [n => { const o = ROWS.filter(o => +o.crno === n)[0]; return !!o && !!o.head && (!/पोल/.test(o.kalam) || o.head === 'BP ACT') || 'हेड: ' + (o && o.head); }, n]);
    }
  }
  if (!ONLY || ONLY === 'new' || ONLY === 'klaw') { // मूळ यादीतील प्रत्येक कायद्याचे प्रत्येक कलम फॉर्ममध्ये निवडून: कायदा ओळखला, चिप आली, हेड आपोआप किंवा रकाना दिसतो
    const r = await p.evaluate(() => {
      const bad = [], $ = i => document.getElementById('wz_' + i), set = (e, v) => { e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); }; let n = 0, auto = 0; editForm(null);
      KLAW.forEach(L => {
        if (/[\d()]/.test(L.n) || klawOf(L.n) !== L) bad.push('नाव ' + L.n); if (L.h && !canonHead(L.h)) bad.push('हेड ' + L.h);
        const o = [...$('act').options].filter(o => o.textContent === L.n); if (o.length !== 1) return bad.push('यादीत नाही ' + L.n);
        const seen = {}; L.s.forEach(x => {
          n++; const k = x[0].replace(/\s/g, ''); if (seen[k]) bad.push('दोनदा ' + L.n + ' ' + k); seen[k] = 1;
          const A = kalamActs(x[0] + ' ' + L.n); if (A.length !== 1 || A[0].code !== L.c) bad.push('ओळख ' + x[0] + ' ' + L.n);
          set($('act'), o[0].value); set($('sec'), x[0]);
          const c = [...$('chips').querySelectorAll('button')], auto1 = $('gPh').hidden; if (c.length !== 1) bad.push('चिप ' + x[0] + ' ' + L.n + ' ' + c.length); if (auto1) auto++; else if ($('ph').options.length < 3) bad.push('हेड रकाना ' + L.n);
          if (L.h && !auto1) bad.push('हेड आपोआप नाही ' + L.n); if (c[0]) c[0].click();
        });
      }); return { n, auto, a: KLAW.length, bad };
    });
    ok(!r.bad.length && r.a > 40 && r.n > 600, 'कायदा → कलम यादी: ' + r.a + ' कायदे, ' + r.n + ' कलमे, हेड आपोआप ' + r.auto + ' ' + r.bad.slice(0, 12).join(' ; ')); await shut();
  }
  if (!ONLY || ONLY === 'new' || ONLY === 'head') { // सेटिंगमध्ये जोडलेले कलम यादीतून निवडून
    await p.evaluate(() => { D.kalams = D.kalams.concat(['142 महाराष्ट्र पोलिस कायदा']); editForm(null); }); await wait(500); if (U === 'SDPO') await p.selectOption('#wz_ps', 'BELA');
    await p.fill('#wz_cr', '9030'); await p.selectOption('#wz_act', { label: await p.evaluate(() => [...document.getElementById('wz_act').options].map(o => o.textContent).filter(t => /पोल/.test(t))[0] || 'नाही') }); await wait(200); await p.selectOption('#wz_sec', { label: await p.evaluate(() => [...document.getElementById('wz_sec').options].map(o => o.textContent).filter(t => /142/.test(t))[0] || 'नाही') }); await wait(300);
    if (!await p.locator('#wz_chips *').count()) await press('#wz_kadd'); await date('wz_dt'); await p.selectOption('#wz_pl', { index: 1 }); await press('#wz_st [data-v=A]'); await p.selectOption('#wz_io', { index: 1 }); await wait(250);
    for (const l of [1, 2, 3]) if (await p.evaluate(l => { const s = document.getElementById('wz_s' + l); return !!(s && s.offsetParent && !s.value); }, l)) await p.selectOption('#wz_s' + l, { index: 1 });
    await job('सेटिंगमधील कलम 142 यादीतून', 'act:save', () => press('#wz_next'), [() => { const o = ROWS.filter(o => +o.crno === 9030)[0]; return !!o && o.head === 'BP ACT' || (o && o.head + ' ' + o.kalam); }]);
  }
  if (!ONLY || ONLY === 'case') {
    const kinds = { IO: o => !o.ad && o.status === 'IO', CC: o => !o.ad && o.status === 'CC', CLOSED: o => !o.ad && o.status === 'CLOSED' && o.closeType !== 'AD_CONV', AD: o => o.ad && o.status === 'IO' };
    const open = async (k, n) => { await shut(); await p.evaluate(([f, n]) => { const g = new Function('return ' + f)(), L = ROWS.filter(o => !o.del && g(o) && (can('all') || o.ps === D.ps)); navTo('home'); detail(L[n % L.length]); }, [kinds[k].toString(), n]); await wait(650); };
    const go = async t => { const x = p.locator('.ov .df button', { hasText: t }).first(); if (!await x.isVisible()) { await press('.ov .dmo'); await wait(200); } await press(x); await wait(450); };
    const J = [['IO', 'कारण बदला', 'reason'], ['IO', 'दोषारोपपत्र दाखल', 'cs'], ['IO', 'इतर निपटारा', 'close'], ['IO', 'माहिती बदला', 'save'], ['CC', 'CC क्र. मिळाला', 'cc'], ['CC', 'इतर निपटारा', 'close'], ['CC', 'पुन्हा IO', 'reopen'], ['CLOSED', 'निकाल', 'nikal'], ['CLOSED', 'निपटारा दुरुस्त', 'fixclose'], ['CLOSED', 'प्रलंबितमध्ये परत', 'reopen'], ['AD', 'कारण बदला', 'reason'], ['AD', 'AD निपटारा', 'close'], ['AD', 'माहिती बदला', 'save'], ['IO', U === 'SDPO' ? 'हटवा' : 'हटवण्याची', 'delete']];
    let n = 3; for (const [k, t, w] of J) { await open(k, n++); await job(k + ' > ' + t, 'act:' + w, async () => { await go(t); for (let i = 0; i < 3; i++) { await fill('.ov'); await wait(100); } await press('.ov [data-ok]'); }); }
    await open('IO', n++); await job('कलम वाढ/घट', 'ntAct:kal', async () => { await go('कलम वाढ/घट'); await p.locator('.ov input').first().fill('331(4), 305, 3(5) बीएनएस'); await fill('.ov'); await wait(100); await press('#klGo'); if (U === 'SDPO') { await wait(700); for (let i = 0; i < 3; i++) { await fill('.ov'); await wait(150); } await press('.ov .btn.p'); } });
    await open('AD', n++); await job('मर्गावरून गुन्हा', 'act:save', async () => { await go('गुन्ह्यात रूपांतर'); const cr = p.locator('.ov input[inputmode=numeric],.ov input[type=number],.ov #wz_cr').filter({ visible: true }).first(); await cr.fill('9005'); for (let i = 0; i < 3; i++) { await fill('.ov'); await wait(150); } await press('.ov [data-ok],.ov #wz_next'); });
  }
  if (!ONLY || ONLY === 'page') {
    const nav = async v => { await shut(); await p.evaluate(v => navTo(v), v); await wait(700); };
    // शोध: IO फक्त आकडा असलेली नोंद असली तरी शोध चालतो
    await p.evaluate(() => { const i = D.cols.indexOf('io'); D.rows[3][i] = 782; D.rows[9][i] = 782; prep(); navTo('home'); });
    await p.evaluate(() => { const b = document.querySelector('[title*="शोध"],[aria-label*="शोध"]'); b && b.click(); }); await wait(400);
    for (const q of ['782', '5', 'चोरी', 'theft']) { const i = p.locator('input[type=search],.ov input,#gq').filter({ visible: true }).last(); if (await i.count()) { await i.fill(q); await wait(250); } } ok(!errs.length, 'शोध (IO फक्त आकडा) ' + errs.slice(0, 2)); await shut();
    // निपटारा एकत्र
    await p.evaluate(() => { NPV.rows = [npvBlank()]; NPV.chk = null; }); await nav('npv');
    const cr = await p.evaluate(() => { const o = ROWS.filter(o => !o.del && !o.ad && o.status === 'IO' && (can('all') || o.ps === D.ps) && ROWS.filter(x => !x.ad && x.ps === o.ps && x.year === o.year && +x.crno === +o.crno).length === 1)[3]; return [String(o.crno), String(o.year), o.ps, o.id]; });
    if (await p.locator('#npB [data-k=ps]').count()) await p.selectOption('#npB [data-k=ps]', cr[2]);
    await job('निपटारा भरा > अंतिम सादर', 'act:bulk', async () => { await p.fill('#npB [data-k=cr]', cr[0]); await p.fill('#npB [data-k=year]', cr[1]); await p.fill('#npB [data-k=acc]', '1'); await p.selectOption('#npB [data-k=code]', 'CC'); await p.fill('#npB [data-k=no]', '77'); await p.fill('#npB .dtx', (await p.evaluate(() => D.today)).split('-').reverse().join('')); await p.keyboard.press('Tab'); await press('#npChk'); await wait(400); if (await p.locator('#npGo').isDisabled()) throw new Error('सादर बंद: ' + await p.evaluate(() => document.getElementById('npB').innerText + ' ' + [...document.querySelectorAll('#main .err,#main .nt-warn,#npMsg,#npS')].map(e => e.textContent).join())); await press('#npGo'); await wait(400); if (await p.locator('#npAg').count()) { await p.locator('#npAg').check(); await press('#npOk'); } });
    // आजचे काम
    await nav('today'); await job('कारण तसेच', 'act:bulk', () => press(p.locator('[data-same]').filter({ visible: true }).first()));
    for (const [k, t] of [['rs', 'एकत्र कारण बदल'], ['io', 'IO बदली']]) {
      await nav('today'); if (!await p.locator('[data-bk=' + k + ']').count()) continue;
      await job(t, 'act:bulk', async () => { await press('[data-bk=' + k + ']'); await wait(400); for (let i = 0; i < 3; i++) { await fill('.ov'); await wait(150); } const c = p.locator('.ov input[type=checkbox]').filter({ visible: true }); if (await c.count() && !await p.evaluate(() => [...document.querySelectorAll('.ov input[type=checkbox]')].some(c => c.checked))) for (let i = 0; i < Math.min(3, await c.count()); i++) await c.nth(i).check(); await wait(200); await press('.ov [data-ok]'); });
    }
    if (U === 'SDPO') {
      const D0 = () => p.locator('.ov').last();
      await nav('nta'); await wait(500); await job('MCR मंजुरी: एक मंजूर', 'ntAct:case', () => press(p.locator('[data-ok]').filter({ visible: true }).first()));
      await nav('nta'); await wait(300); await job('MCR मंजुरी: तयार गुन्हे एकत्र', 'ntAct:case', async () => { await press(p.locator('.apr .btn', { hasText: 'तपासा' }).first()); await wait(400); await press(D0().locator('[data-ok]')); });
      await nav('nta'); await wait(300); await job('MCR मंजुरी: हेड निवडा', 'ntAct:case', async () => { await press(p.locator('[data-pick]').filter({ visible: true }).first()); await wait(600); for (let i = 0; i < 4; i++) { await fill('.ov'); await wait(150); } await press(p.locator('.ov button', { hasText: /हेड ठरवा$/ }).first()); await wait(700); await press(p.locator('#main [data-ok]').filter({ visible: true }).first()); });
      // माहिती पुन्हा येत असताना बटण दाबले तरी पान थांबत नाही (NT.d रिकामे)
      const e0 = errs.length; await p.evaluate(() => { NT.d = null; NT.list = null; ntAppr(); }); await wait(900); ok(errs.length === e0 && await p.evaluate(() => !!NT.d && document.getElementById('main').textContent.length > 100), 'मंजुरी पान माहिती येताना ' + errs.slice(e0));
    } else { await nav('nta'); ok(!errs.length, 'MCR मंजुरी पान'); }
    // पासवर्ड: चुकीचा जुना पासवर्ड नाकारतो, पण बटण पुन्हा दाबता येते
    await shut(); await p.evaluate(() => pwForm()); await wait(500); await p.fill('.ov [name=old]', 'chukicha'); await p.fill('.ov [name=pw]', 'Navin@4567'); await p.fill('.ov [name=pw2]', 'Navin@4567'); const c1 = calls.length; await press('.ov [data-ok]'); await wait(700);
    ok(calls.slice(c1).some(c => c.k === 'act:mypw' && c.e) && await p.evaluate(() => { const b = document.querySelector('.ov [data-ok]'); return !!b && !b.disabled; }), 'पासवर्ड बदल सर्व्हरला जातो, चुकीचा जुना नाकारतो');
  }
  if ((!ONLY || ONLY === 'set') && U === 'SDPO') {
    const tab = async v => { await shut(); await p.evaluate(() => navTo('set')); await wait(300); await p.evaluate(v => { const b = document.querySelector('.stabs2 [data-v="' + v + '"]') || [...document.querySelectorAll('[data-v="' + v + '"]')][0]; b.click(); }, v); await wait(450); };
    const S = [['brand', '#brSave', 'act:brand'], ['ioplace', '#ioSave', 'act:ios'], ['ioplace', '#plSave', null], ['kalams', '#kSave', null], ['karane', '#rsSave', null], ['ughad', '#ugSave', null], ['heads', '#hSave', null], ['subs', '#sbSave', null], ['krules', '[data-save]', null], ['hsec', '#hsSave', null], ['bhag', '#bSave', null], ['letters', '#ltSave', null], ['rankw', '#rkSave', null], ['month', '[data-act=close]', null], ['month', '[data-act=reopen]', null], ['backup', '[data-now]', null], ['backup', '[data-bon="1"]', null]];
    for (const [v, s, w] of S) {
      await tab(v); const c0 = calls.length, e0 = errs.length; let x = '';
      try { const el = p.locator(s).filter({ visible: true }).first(); if (!await el.count()) { ok(false, 'सेटिंग ' + v + ' ' + s + ' बटण नाही'); continue; } if (await el.isDisabled()) await p.evaluate(s => { const m = document.getElementById('main'), t = m.querySelector('textarea,input:not([type=file])'); t && t.dispatchEvent(new Event('input', { bubbles: true })); }, s); await press(el); await wait(400); if (await p.locator('.ov').count()) { await fill('.ov'); await press('.ov [data-ok],.ov .btn.p,.ov .btn.d'); } } catch (e) { x = e.message.replace(/\s+/g, ' ').slice(0, 300); }
      await wait(900); const C = calls.slice(c0).filter(c => !/audit|qlist/.test(c.k)), t = await p.evaluate(() => (document.getElementById('toast') || {}).textContent); ok(!x && C.some(c => !c.e) && !C.some(c => c.e) && errs.length === e0, 'सेटिंग ' + v + ' ' + s + ' → ' + C.map(c => c.k + (c.e ? ' ' + c.e : '')).join() + (C.length && !x ? '' : ' [' + t + '] ' + x) + errs.slice(e0));
    }
    for (const [s, t] of [['#uAdd', 'नवीन यूजर'], ['ue', 'यूजर बदल'], ['ur', 'पासवर्ड रीसेट'], ['uk', 'फोनवरून लॉगआउट'], ['uo', 'यूजर बंद']]) {
      await tab('users'); const c0 = calls.length, e0 = errs.length; let x = ''; try { await press(s === '#uAdd' ? s : '[data-' + s + '="' + await p.evaluate(k => { const b = [...document.querySelectorAll('[data-' + k + ']')].find(b => /BORI/.test((b.closest('tr') || b.parentNode.parentNode).textContent)); return b ? b.dataset[k] : 'नाही'; }, s) + '"]'); await wait(400); if (await p.locator('.ov').count()) { for (let i = 0; i < 2; i++) await fill('.ov'); const u = p.locator('.ov input').filter({ visible: true }).first(); if (s === '#uAdd') await u.fill('NAMUNA1'); await press('.ov [data-ok],.ov .btn.p,.ov .btn.d'); } } catch (e) { x = e.message.replace(/\s+/g, ' ').slice(0, 300); }
      await wait(900); const C = calls.slice(c0).filter(c => !/audit|qlist/.test(c.k)); ok(!x && C.some(c => !c.e) && !C.some(c => c.e) && errs.length === e0, t + ' → ' + C.map(c => c.k + ' ' + c.e).join() + ' ' + (C.length ? '' : '[' + await p.evaluate(() => (document.getElementById('toast') || {}).textContent) + '] ' + x) + errs.slice(e0));
    }
  }
  if (ONLY === 'dump') { await p.evaluate(v => navTo(v), process.argv[5]); if (process.argv[7]) await p.evaluate(process.argv[7]); await wait(700); if (process.argv[6]) { await press(process.argv[6]); await wait(700); } console.log(await p.evaluate(() => { const R = [...document.querySelectorAll('.ov')].pop() || document.getElementById('main'); return [...R.querySelectorAll('button,input,select,textarea,a')].filter(e => e.offsetParent).map(e => e.tagName[0] + (e.id ? '#' + e.id : '') + '.' + String(e.className).split(' ').join('.') + Object.keys(e.dataset).map(k => '[' + k + '=' + String(e.dataset[k]).slice(0, 20) + ']').join('') + ' ' + (e.title || e.textContent || e.value || '').trim().replace(/\s+/g, ' ').slice(0, 26)).slice(0, 60).join('\n'); })); }
  ok(!errs.length, 'page चूक नाही ' + errs.slice(0, 3)); await b.close(); web.close(); console.log(bad ? bad + ' चुका' : 'सर्व बरोबर'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('✗', e); process.exit(1); });
