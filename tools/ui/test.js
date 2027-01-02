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
  // गुन्हे रजिस्टर: आकडे मूळ नोंदींवरून पुन्हा मोजून; मर्ग वेगळे; फक्त SDPO
  await p.evaluate(() => { navTo('reports'); rpFull('reg'); }); await p.waitForTimeout(900);
  if (u === 'SDPO') {
    ok(await p.evaluate(() => GR.m === '' && /^\d{4} मध्ये दाखल/.test(document.querySelector('.grn').textContent)), 'गुन्हे रजिस्टर पूर्ण वर्षाने उघडते');
    const gr = await p.evaluate(async () => {
      const out = [], raw = D.rows.map(r => Object.fromEntries(D.cols.map((c, i) => [c, r[i]]))).filter(r => !r.deleted), ys = [...document.querySelectorAll('[data-g=y] option')].map(o => o.value), set = (k, v) => { const e = document.querySelector('[data-g=' + k + ']'); e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); };
      for (const y of ys) for (const m of ['', '03', '11']) for (const k of ['g', 'm']) { set('k', k); set('y', y); set('m', m); const w = raw.filter(r => (r.type === 'AD') === (k === 'm') && String(r.date).slice(0, 4) === y && (!m || String(r.date).slice(5, 7) === m)), c = w.filter(r => r.status === 'CLOSED').length, nk = w.filter(r => r.nikal).length, g = ['', 'c', 'p'].concat(k === 'g' ? ['n'] : []).map(x => +document.querySelector('.grk [data-st="' + x + '"] b').textContent.replace(/,/g, '')), q = [...document.querySelectorAll('.grk button')].map(e => e.dataset.st).join(); if (g.join() !== [w.length, c, w.length - c].concat(k === 'g' ? [nk] : []).join() || q !== (k === 'g' ? ',d,c,p,n' : ',c,p')) out.push([y, m, k, g, w.length, c]); }
      set('k', 'g'); set('m', ''); const Y = ys.find(y => { set('y', y); return grBase().length > 20; }), a = grBase().length; document.querySelector('.grk [data-st=c]').click(); const ok2 = grRows(grBase()).every(o => o.status === 'CLOSED'); document.querySelector('.grk [data-st=""]').click(); return { out, a, ok2, Y };
    });
    ok(!gr.out.length && gr.a > 20 && gr.ok2, 'गुन्हे रजिस्टर: सर्व वर्षे आणि महिन्यांचे आकडे बरोबर ' + JSON.stringify(gr.out.slice(0, 2))); await fit('गुन्हे रजिस्टर');
    await p.click(desk ? '.grt tbody tr' : '.grl button'); await p.waitForTimeout(500); ok(await p.evaluate(() => !!document.querySelector('.ov,.sdd,[class*=split]')), 'रजिस्टरमधून गुन्हा उघडतो'); await p.evaluate(() => { const x = document.querySelector('.ov [data-close]'); if (x) x.click(); });
  } else ok(await p.evaluate(() => !document.querySelector('.grf')), 'गुन्हे रजिस्टर फक्त SDPO ला');
  // नवीन नोंदी: पो.स्टे., हेड आणि यादीचे आकडे मूळ नोंदींवरून पुन्हा मोजून
  await p.evaluate(() => { neDefSet(); navTo('newe'); }); await p.waitForTimeout(400);
  const nx = async () => p.evaluate(() => {
    const raw = D.rows.map(r => Object.fromEntries(D.cols.map((c, i) => [c, r[i]]))).filter(r => { const o = byId(r.id); return o && !r.deleted && entryDate(o) && String(r.date).slice(0, 10) >= NE.from && String(r.date).slice(0, 10) <= NE.to; }), bad = [];
    document.querySelectorAll('[data-x]').forEach(b => { const [ps, a, hk] = b.dataset.x.split('¦'), n = raw.filter(r => (!ps || r.ps === ps) && (a === 'm') === (r.type === 'AD') && (!hk || byId(r.id).hk === hk)).length; if (n !== +b.textContent.replace(/,/g, '')) bad.push(b.dataset.x + ' ' + b.textContent + '≠' + n); });
    return { bad, cells: document.querySelectorAll('[data-x]').length, list: +document.querySelector('.nxi h3 b').textContent.replace(/,/g, ''), on: +(document.querySelector('.nxt .on') || { textContent: '-1' }).textContent.replace(/,/g, ''), rows: newRows().length, card: document.querySelectorAll('.nxr [data-id]').length, top: Math.round(document.querySelector('.nxr [data-id]').getBoundingClientRect().top + scrollY) };
  });
  let x = await nx(); ok(!x.bad.length && x.cells > 6 && x.list === x.rows && x.on === x.rows, 'नवीन नोंदी: ' + x.cells + ' आकडे बरोबर, यादी ' + x.list + ' ' + x.bad.slice(0, 3)); if (!desk) ok(x.top < 760, 'यादी पहिल्याच पानावर दिसते (' + x.top + ')');
  await p.click('.nxh tr:nth-child(2) td:last-child button'); await p.waitForTimeout(300); x = await nx(); ok(!x.bad.length && x.on === x.list && x.list === x.rows, 'हेड दाबल्यावर यादी ' + x.list + ' = आकडा'); await p.click('.nxx'); await p.waitForTimeout(300);
  await p.click('.nxb.m td:last-child button'); await p.waitForTimeout(300); x = await nx(); ok(!x.bad.length && x.on === x.list, 'मर्ग दाबल्यावर ' + x.list); await fit('नवीन नोंदी मर्ग'); await p.click('.nxb.g td:last-child button'); await p.waitForTimeout(300);
  await p.click('.fsf'); await p.waitForTimeout(300); await p.selectOption('.fsx [data-nf=type]', 'SLL'); await p.waitForTimeout(400); x = await nx(); ok(await p.evaluate(() => !!document.querySelector('.fsx [data-nf=type]') && NE.type === 'SLL') && x.list === x.rows, 'फिल्टर शीट उघडी राहते, यादी ' + x.list);
  await p.goBack(); await p.waitForTimeout(500); ok(await p.evaluate(() => !document.querySelector('.ov') && VIEW === 'newe'), 'back ने फिल्टर बंद'); await p.click('.fsf'); await p.waitForTimeout(300); await p.click('.ltdlg [data-lc]'); await p.waitForTimeout(300); ok(await p.evaluate(() => !NE.type && !!document.querySelector('.fsx select')), 'सर्व काढा'); await p.click('.ltdlg [data-lg]'); await p.waitForTimeout(300);
  await p.click('[data-pr=m1]'); await p.waitForTimeout(400); ok(await p.evaluate(() => NE.from === monthStart(-1) && document.querySelector('[data-pr=m1]').classList.contains('on')), 'मागील महिना'); await p.evaluate(() => { neDefSet(); NE.type = ''; });
  // प्रत्येक पान: नाव दिसते; फोनवर कोणताही तक्ता उजवीकडे कापला जात नाही (RDP, Noting व MCR रजिस्टर हे छापील नमुने वगळून)
  for (const v of ['today', 'health', 'act', 'res', 'elec', 'npv', 'plq', 'nt', 'ntd'].concat(u === 'SDPO' ? ['ntr', 'ntm', 'r:io', 'r:hd', 'r:bh', 'r:dis'] : ['nta'])) {
    await p.evaluate(v => { if (v[1] === ':') { navTo('reports'); rpFull(v.slice(2)); } else navTo(v); }, v); await p.waitForTimeout(450); await fit('पान ' + v);
    const w = await p.evaluate(([v, desk]) => ({ t: desk ? !!document.querySelector('#main .pst, #main .hh') : true, c: desk || v === 'nt' || v === 'ntm' ? [] : [...document.querySelectorAll('#main .tw')].filter(e => e.offsetParent && e.scrollWidth > e.clientWidth + 2).map(e => e.clientWidth + '/' + e.scrollWidth) }), [v, desk]);
    if (!w.t || w.c.length) ok(false, v + ': ' + (w.t ? 'तक्ता कापला ' + w.c : 'पानाचे नाव नाही'));
  }
  // रोजचे बदल: आकडे मूळ नोंदींवरून
  await p.evaluate(() => { DS.days = 30; navTo('act'); }); await p.waitForTimeout(400);
  const av = await p.evaluate(() => { const T = [...document.querySelector('#main table').rows].map(r => [...r.cells].map(c => c.textContent.trim())), P = myPs(), f = new Date(D.today); f.setDate(f.getDate() - 29); const from = f.toISOString().slice(0, 10), flip = T[1][0] === 'नवीन', bad = []; const K = flip ? T.slice(1).map(r => r[0]) : T[0].slice(1);
    K.forEach((k, i) => P.forEach((q, j) => { const n = LOG.filter(l => String(l[0]).slice(0, 10) >= from && l[2] === q && l[4] === k).length, x = flip ? T[i + 1][j + 1] : T[j + 1][i + 1]; if ((x === '·' ? 0 : +x) !== n) bad.push(k + q); })); return { flip, n: K.length * P.length, bad }; });
  ok(!av.bad.length && av.n >= 8 && av.flip === !desk, 'रोजचे बदल: ' + av.n + ' आकडे बरोबर ' + av.bad.slice(0, 3));
  // मासिक अहवाल: फोनवर पो.स्टे. वर; आकडे थेट नोंदींवरून
  await p.evaluate(() => monthDlg()); await p.waitForTimeout(350);
  const mv = await p.evaluate(() => { const T = [...document.querySelector('.ov [data-out] table').rows].map(r => [...r.cells].map(c => c.textContent.trim())), flip = T[1][0] !== psName(myPs()[0]), m = D.today.slice(0, 7), bad = []; myPs().forEach((q, j) => [['नवीन दाखल', o => !o.ad], ['मर्ग दाखल', o => o.ad]].forEach(z => { const n = ROWS.filter(o => o.ps === q && !o.del && o.date.slice(0, 7) === m && z[1](o)).length, x = flip ? T.find(r => r[0] === z[0])[j + 1] : T[j + 1][T[0].indexOf(z[0])]; if (+x !== n) bad.push(z[0] + q + x + '/' + n); })); const w = document.querySelector('.ov [data-out] .tw'); return { flip, bad, cut: w.scrollWidth > w.clientWidth + 2 }; });
  ok(!mv.bad.length && mv.flip === !desk && (desk || !mv.cut), 'मासिक अहवाल ' + mv.bad); await p.evaluate(() => document.querySelector('.ov [data-close]').click()); await p.waitForTimeout(300);
  // निपटारा भरा: फोनवरही सर्व रकाने भरता येतात व जतन राहतात
  await p.evaluate(() => { NPV.rows = [npvBlank()]; NPV.chk = null; navTo('npv'); }); await p.waitForTimeout(400); await p.fill('#npB [data-k=cr]', '5'); await p.fill('#npB [data-k=no]', '77'); await p.fill('#npB [data-k=acc]', '2'); await p.selectOption('#npB [data-k=code]', 'CC'); await p.click('#npAdd'); await p.waitForTimeout(250);
  ok(await p.evaluate(() => NPV.rows.length === 2 && NPV.rows[0].cr === '5' && NPV.rows[0].no === '77' && NPV.rows[0].acc === '2' && NPV.rows[0].code === 'CC' && document.querySelectorAll('#npB tr').length === 2), 'निपटारा ओळ भरली'); await p.evaluate(() => { NPV.rows = [npvBlank()]; npvStore(); });
  // v16.2 तारीख: टाइप केलेली dd-mm-yyyy जतन होते; चुकीची नाही; code ने बदलली तरी दिसते
  await p.fill('#npB .dtx', '05122026'); await p.keyboard.press('Tab'); await p.waitForTimeout(150);
  const dv = await p.evaluate(async () => { const n = document.querySelector('#npB input[type=date]'), t = document.querySelector('#npB .dtx'), a = [n.value, t.value, NPV.rows[0].date]; t.focus(); t.value = '31022026'; t.dispatchEvent(new Event('input', { bubbles: true })); a.push(n.value); t.blur(); a.push(t.value); n.value = '2026-11-09'; a.push(t.value); n.value = ''; a.push(t.value); return a; });
  ok(dv.join() === '2026-12-05,05-12-2026,2026-12-05,2026-12-05,05-12-2026,09-11-2026,', 'तारीख टाइप ' + dv); await p.evaluate(() => { NPV.rows = [npvBlank()]; npvStore(); });
  // v16.2 गुन्ह्याचे पान: सर्व कामे मिळतात (काहीही लपून राहत नाही)
  await p.evaluate(() => { navTo('home'); detail(ROWS.filter(o => !o.del && !o.ad && o.status === 'IO')[0]); }); await p.waitForTimeout(500);
  const dc = await p.evaluate(async () => { const f = document.querySelector('.ov .df'), B = () => [...f.children].filter(b => b.offsetParent && !b.classList.contains('dmo')).length, all = f.children.length - 1, a = B(); f.querySelector('.dmo').click(); await new Promise(r => setTimeout(r, 60)); const r = [a, B(), all]; document.querySelector('.ov [data-close]').click(); return r; });
  ok(dc[0] < dc[1] && dc[1] === dc[2], 'इतर कामे उघडतात ' + dc); await p.waitForTimeout(350);
  if (!desk) { await p.evaluate(() => remDlg()); await p.waitForTimeout(350); ok(await p.evaluate(() => { const b = document.querySelector('.ov .hsug'); return !!b && !!b.offsetParent && document.querySelectorAll('.ov .hsug').length === 1; }), 'स्मरणपत्र: नावे सुचवा बटण'); await p.evaluate(() => document.querySelector('.ov [data-close]').click()); await p.waitForTimeout(300); }
  // v16.2 खिडक्या: बटणे पूर्ण दिसतात, आडवे सरकत नाही
  for (const [n, f] of [['रँकिंग', 'rankDlg()'], ['स्मरणपत्र', 'remDlg()'], ['IO PL', 'ioDlg()'], ['सूचना', 'notesDlg()']]) { await p.evaluate(f); await p.waitForTimeout(350); const r = await p.evaluate(() => { const d = document.querySelector('.ov .dlg'), W = innerWidth; return { w: d.scrollWidth - d.clientWidth, o: [...d.querySelectorAll('button,select,input')].filter(b => b.offsetParent && !b.closest('.tw') && b.getBoundingClientRect().right > W + 1).length, t: [...d.querySelectorAll('.tw')].filter(t => t.scrollWidth > t.clientWidth + 3).length }; }); ok(r.w < 2 && !r.o && !r.t, 'खिडकी ' + n + ' ' + JSON.stringify(r)); await p.evaluate(() => document.querySelector('.ov [data-close]').click()); await p.waitForTimeout(300); }
  // सेटिंग: फोनवर दाबलेला भाग लगेच समोर, परत यादी
  if (u === 'SDPO') {
    await p.evaluate(() => navTo('set')); await p.waitForTimeout(350); await p.click('#stabs [data-v=users]'); await p.waitForTimeout(350);
    const st = await p.evaluate(() => ({ y: document.querySelector('#sbody .card').getBoundingClientRect().top, m: !!document.getElementById('stabs').offsetParent, t: document.querySelector('#sbody').textContent.includes('यूजर') })); ok(st.t && (desk ? st.m : !st.m && st.y < 260), 'सेटिंग भाग समोर ' + Math.round(st.y));
    if (desk) ok(await p.evaluate(() => { const a = document.getElementById('stabs').getBoundingClientRect(), b = document.getElementById('sbody').getBoundingClientRect(); return document.querySelectorAll('#main .pst').length === 1 && a.right < b.left && Math.abs(a.top - b.top) < 40; }), 'सेटिंग: डावीकडे यादी, उजवीकडे भाग');
    if (!desk) { await p.click('.stb button'); await p.waitForTimeout(300); ok(await p.evaluate(() => !!document.getElementById('stabs').offsetParent && !document.querySelector('#sbody').offsetParent), 'सर्व सेटिंग परत'); await p.evaluate(() => { SET_TAB = 'backup'; navTo('set'); }); await p.waitForTimeout(300); ok(await p.evaluate(() => /बॅकअप/.test(document.querySelector('.stb').textContent)), 'दुसऱ्या पानावरून थेट भाग'); }
  }
  // v16.4 दाखल गुन्हे तक्ता: स्क्रीनवरचे आकडे = p1Calc, आकड्यावर दाबल्यावर गुन्ह्यांची यादी; मंजूर गुन्ह्यांची दुरुस्ती फक्त सुचवते
  if (u === 'SDPO') {
    const pv = await p.evaluate(async () => { navTo('nt'); await new Promise(r => setTimeout(r, 900)); const mk = (cr, sec, sh1, sh2, act, x) => Object.assign(ntItem('IPC|BORI|2026|' + cr, 'IPC', { id: 'q' + cr, acc: 'अज्ञात' }, null), { ps: 'BORI', year: 2026, cr, sec, date: NT.ym + '-02', act, ok: true, det: 'Y', head: 'A.20 Kidnapping and Abduction', sh1, sh2, sh3: '', nc: { det: 'Y', head: 'A.20 Kidnapping and Abduction' } }, x || {});
      const L0 = NT.list, E0 = NT.ev, O = 'A.20A.1.2 Other Kidnapping', G = 'A.20B.2 Girls', W = 'A.20B.1 Woman';
      NT.list = [mk(9101, '137(2) बीएनएस', O, G, 'BNS'), mk(9102, '140(3) बीएनएस', O, W, 'BNS'), mk(9103, '140(3) बीएनएस', 'A.20A.8 Other Kidnapping & Abducion', W, 'BNS'), mk(9104, '363 भादवि', 'A.20A.1.1 Missing Children Deemed as Kidnapped', G, 'BNS')];
      NT.ev = { 'IPC|BORI|2026|9101': { key: 'IPC|BORI|2026|9101', ps: 'BORI', reg: 'IPC', row: '104', prev: '', acc: '1', notice: '1', arrest: '' } }; P1.s = 2; ntHome();
      const before = JSON.stringify(NT.list.map(i => [i.sh1, i.act])), fx = pvFixes('BORI').map(f => f.it.cr + ':' + (f.c.sh1 || '').split(' ')[0] + ':' + (f.c.act || '') + ':' + (f.c.ev || '')).join(), bad = [...document.querySelectorAll('.pv td.p1-ck')].filter(t => P1.X[t.dataset.reg].BORI[t.dataset.r][t.dataset.i] !== parseInt(t.textContent)).length, n = document.querySelectorAll('.pv td.p1-ck').length, chips = document.querySelectorAll('.pv .pv-c').length;
      document.querySelector('.pv td.p1-ck').click(); await new Promise(r => setTimeout(r, 300)); const rows = document.querySelectorAll('.ov table tbody tr').length; document.querySelectorAll('.ov [data-close]').forEach(b => b.click()); if (document.querySelector('.ov')) history.back(); await new Promise(r => setTimeout(r, 400));
      const same = before === JSON.stringify(NT.list.map(i => [i.sh1, i.act])), over = document.documentElement.scrollWidth > innerWidth + 1; NT.list = L0; NT.ev = E0; P1.s = 0; navTo('home'); return { fx, bad, n, chips, rows, same, over }; });
    ok(pv.fx === '9101:A.20A.1.1::1,9102:A.20A.8::,9104::IPC:' && !pv.bad && pv.n > 10 && pv.chips > 6 && pv.rows === 4 && pv.same && !pv.over, 'दाखल गुन्हे तक्ता ' + JSON.stringify(pv));
  }
  // v16.4.1 तक्त्यातील अप. क्र. → तोच गुन्हा मंजुरीच्या पानावर → परत त्याच ठिकाणी (Noting पान व अहवाल दोन्हीतून); काही जतन होत नाही
  if (u === 'SDPO') {
    const ap = await p.evaluate(async () => { const W = ms => new Promise(r => setTimeout(r, ms)), out = [], L0 = NT.list, H = 'A.20 Kidnapping and Abduction', s1 = 'A.20A.8 Other Kidnapping & Abducion', s2 = 'A.20B.1 Woman';
      NT.list = [Object.assign(ntItem('IPC|BORI|2026|9201', 'IPC', { id: 'q9201', acc: 'अज्ञात' }, null), { ps: 'BORI', year: 2026, cr: 9201, sec: '140(3) बीएनएस', date: NT.ym + '-02', act: 'BNS', ok: true, det: '', head: H, sh1: s1, sh2: s2, sh3: '', nc: { det: '', head: H, sh1: s1, sh2: s2 } })];
      const P0 = ntPrep; ntPrep = () => {}; const Y0 = NDR.ym; NDR.ym = NT.ym; NDR.ps = '';
      for (const o of [() => { P1.s = 2; navTo('nt'); }, () => { navTo('reports'); RP.pg = 'p1'; render(); }]) {
        o(); await W(700); const kp = [...document.querySelectorAll('.p1-k small')]; if (!kp.length || kp.some(x => !x.offsetParent)) out.push('आकड्यांचा चौकोन रिकामा'); const v = VIEW, pg = RP.pg, c = document.querySelector('[data-ap]'); if (!c) { out.push('chip नाही ' + v); continue; } c.click(); await W(400);
        const row = [...document.querySelectorAll('.nt-tbl [data-edit]')].map(b => b.dataset.edit).join(), ok = VIEW === 'nta' && row === 'IPC|BORI|2026|9201' && !!document.querySelector('.k1b') && document.documentElement.scrollWidth <= innerWidth + 1;
        document.querySelector('.k1b [data-b]').click(); await W(700); out.push([ok, VIEW === v && RP.pg === pg, !NT.k1, !!document.querySelector('.pv-c.hit')].join());
      }
      ntPrep = P0; NDR.ym = Y0; NT.list = L0; P1.s = 0; navTo('home'); return out; });
    ok(ap.length === 2 && ap.every(x => x === 'true,true,true,true'), 'अप. क्र. वरून मंजुरीचे पान व परत ' + JSON.stringify(ap));
  }
  // v16.4.2 अहवाल पान: 5 महत्त्वाचे अहवाल ठरलेल्या क्रमाने; थेट Excel = अहवाल उघडून काढलेली Excel (सर्व पाने, सर्व ओळी); बाकी एकही अहवाल हरवलेला नाही
  if (u === 'SDPO') {
    const rx = await p.evaluate(async () => { const W = ms => new Promise(r => setTimeout(r, ms)), wf = XLSX.writeFile, out = []; let got = null; XLSX.writeFile = (wb, fn) => { got = fn + JSON.stringify(wb.SheetNames.map(n => XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1 }))); };
      const wait = async () => { for (let i = 0; i < 50 && !got; i++) await W(100); const g = got; got = null; return g; };
      for (const sc of ['', 'BORI']) { DS.scope = sc; RP.pg = ''; navTo('reports'); RP.per = NDR.per = RP.dper = 'y'; NT.d = null; await W(300);
        for (const k of ['p1', 'rdp', 'rg', 'all', 'dis']) { const b = document.querySelector('[data-rx=' + k + ']'); b.click(); const a = await wait(), kept = RP.per === 'y'; RP.per = NDR.per = RP.dper = 'm'; RG.tab = 'nI'; rpGet(k).querySelector('#' + RPK_B[k]).onclick(); const c = await wait(); RP.per = NDR.per = RP.dper = 'y'; if (!a || a !== c || !kept || b.disabled || VIEW !== 'reports') out.push(sc + k); } }
      XLSX.writeFile = wf; DS.scope = ''; RP.per = NDR.per = RP.dper = 'm'; navTo('reports'); await W(200);
      const o = [...document.querySelectorAll('.rpk [data-rp]')].map(b => b.dataset.rp).join(), all = [...document.querySelectorAll('#main [data-rp]')].map(b => b.dataset.rp).sort().join(), ot = document.querySelectorAll('#main [data-ot]').length, on = [...rpGet('ot').querySelectorAll('.rep .card button')].length; navTo('home'); return { out, o, all, ot, on }; });
    ok(!rx.out.length && rx.o === 'p1,rdp,rg,all,dis' && rx.all === 'all,bh,dis,hd,io,kl,p1,rdp,reg,rg' && rx.ot === rx.on && rx.ot >= 9, 'महत्त्वाचे अहवाल व थेट Excel ' + JSON.stringify(rx));
  }
  // v16.5 RDP: प्रत्येक आकडा = त्यावर दाबल्यावर येणाऱ्या यादीतील गुन्हे (एकही दोनदा नाही); 0 वर यादी नाही; यादी → गुन्हा → परत यादी
  const rq = await p.evaluate(async () => { const W = ms => new Promise(r => setTimeout(r, ms)), out = []; navTo('reports'); await W(250); rpOpen('rdp'); await W(400);
    const T = document.querySelector('.ov table.rdp'), C = [...T.querySelectorAll('td[data-q]')], f = T.dataset.f, t = T.dataset.t, P = myPs();
    C.forEach(c => { const q = c.dataset.q.split('|'), L = rdpPick(f, t, q[0], q[1], +q[2]), ids = new Set(L.map(x => x.o.id)); if (L.length !== +c.textContent || ids.size !== L.length || L.some(x => x.o.del || P.indexOf(x.o.ps) < 0 || (q[1] && x.o.ps !== q[1]) || ((q[0] === 'M') !== x.o.ad && q[0] !== 'A'))) out.push(c.dataset.q); });
    const z = [...T.querySelectorAll('tbody tr:not(.gh) td.n')].filter(c => c.cellIndex > 1 && !c.dataset.q && c.textContent !== '0').length, N0 = RQ_N; RQ_N = 5;
    const g = [...T.querySelectorAll('tr.gt td[data-q]')].filter(c => +c.textContent > 5)[0], n = +g.textContent; g.click(); await W(350); const d = document.querySelector('.rqd'), r = () => d.querySelectorAll('.rqt tbody tr').length, a = r(); d.querySelector('[data-all]').click(); await W(250); const b = r(), id = d.querySelector('.rqt tbody tr').dataset.id, lab = [...d.querySelectorAll('.rqt tbody tr:last-child td')].every(x => innerWidth > 700 || x.scrollWidth <= x.clientWidth + 2);
    const over = d.scrollWidth - d.clientWidth; d.querySelector('.rqt tbody tr').click(); await W(450); const op = document.querySelectorAll('.ov').length; RQ_N = N0; return { out: out.slice(0, 4), n: C.length, z, a, same: b === n, lab, over, op, id: !!byId(id) }; });
  await p.goBack(); await p.waitForTimeout(450); rq.back = await p.evaluate(() => document.querySelectorAll('.ov').length === 2 && !!document.querySelector('.rqd')); await p.goBack(); await p.waitForTimeout(450); await p.goBack(); await p.waitForTimeout(450);
  ok(!rq.out.length && rq.n > 40 && !rq.z && rq.a === 5 && rq.same && rq.lab && rq.over < 2 && rq.op === 3 && rq.back && await p.evaluate(() => !document.querySelector('.ov')), 'RDP आकडा → यादी ' + JSON.stringify(rq)); await p.evaluate(() => navTo('home')); await p.waitForTimeout(300);
  // v16.3.1 मंजुरीतील सूचना: 140(3) = A.20A.8; "भादवि" लिहिलेला गुन्हा = IPC; मंजूर गुन्हा तसाच
  const sg = await p.evaluate(() => { const A = s => ntAct0('IPC', '2026-12-17', s), I = (sec, c) => { const it = ntItem('IPC|BORI|2026|9001', 'IPC', null, Object.assign({ ps: 'BORI', year: '2026', cr: '9001', sec, date: '2026-12-17' }, c)); ntAutoSh(it, false); return [it.act, it.sh1].join('~'); };
    return { a: [A('420,465 भादवि'), A('420 भा.द.वि.'), A('379 भादंवि'), A('420 IPC'), A('303(2) बीएनएस'), A('303(2) BNS सहकलम 420 भादवि'), A('कलम 303(2) भान्यास'), A(''), ntAct0('IPC', '2023-01-01', ''), ntAct0('SLL', '2026-12-17', '420 भादवि')].join(), k: I('140(3) बीएनएस', {}), o: I('137(2) बीएनएस', {}), f: I('420 भादवि', { act: 'BNS' }), ok: I('140(3) बीएनएस', { ok: '1', act: 'BNS', head: 'A.20 Kidnapping and Abduction', sh1: 'A.20A.1.2 Other Kidnapping' }), ok2: I('420 भादवि', { ok: '1', act: 'BNS', head: 'E.46 Forgery, Cheating & Fraud' }) }; });
  ok(sg.a === 'IPC,IPC,IPC,IPC,BNS,BNS,BNS,BNS,IPC,SLL' && /^BNS~A\.20A\.8 /.test(sg.k) && sg.o === 'BNS~' && /^IPC~/.test(sg.f) && sg.ok === 'BNS~A.20A.1.2 Other Kidnapping' && /^BNS~/.test(sg.ok2), 'मंजुरी सूचना ' + JSON.stringify(sg));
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
