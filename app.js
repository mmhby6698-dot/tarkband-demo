(() => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const fa = new Intl.NumberFormat('fa-IR'), faN = new Intl.NumberFormat('fa-IR', { useGrouping: false });
  const dP = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { weekday: 'long', day: 'numeric', month: 'long' });
  const parts = d => Object.fromEntries(dP.formatToParts(d).map(x => [x.type, x.value]));
  const fDate = d => { const p = parts(d); return `${p.weekday} ${p.day} ${p.month}`; };
  const hm = h => { const H = Math.floor(h), M = Math.round((h - H) * 60); return M ? `${faN.format(H)}:${faN.format(M).padStart(2, '۰')}` : `ساعت ${faN.format(H)}`; };
  const toman = n => fa.format(Math.round(n / 1000) * 1000);
  const now = new Date();

  // ---------- repair estimator ----------
  const SYM = [
    { id: 'chain', t: 'زنجیر صدا می‌دهد یا می‌پرد', d: 'شست‌وشو و روغن‌کاری، اگر کشیده باشد تعویض', h: .5, p: 250000, part: 850000, partT: 'زنجیر نو اگر کشش بیش از ۰٫۷۵٪' },
    { id: 'brake', t: 'ترمز ضعیف است', d: 'تنظیم سیم و لنت؛ لنت ساییده عوض می‌شود', h: .5, p: 200000, part: 180000, partT: 'لنت جفت' },
    { id: 'flat', t: 'پنچری', d: 'وصله یا تیوپ نو، بررسی خار در تایر', h: .35, p: 150000, part: 220000, partT: 'تیوپ نو در صورت نیاز' },
    { id: 'gear', t: 'دنده جا نمی‌افتد', d: 'تنظیم شانژمان و صاف‌کردن آویز', h: .75, p: 350000 },
    { id: 'wobble', t: 'چرخ تاب دارد', d: 'تاب‌گیری و تنظیم پره‌ها روی استند', h: 1, p: 400000 },
    { id: 'squeak', t: 'از رکاب یا تنه صدا می‌آید', d: 'باز و گریس‌کاری توپی‌تنه', h: 1.25, p: 550000 },
    { id: 'fork', t: 'کمک‌فنر جلو سفت شده', d: 'سرویس روغن و کاسه‌نمد', h: 2, p: 1400000, only: ['mtb'] },
    { id: 'full', t: 'سرویس کامل سالانه', d: 'همه موارد بالا به‌جز قطعه، شست‌وشوی کامل', h: 3, p: 1800000 }
  ];
  const KIND = { city: { n: 'شهری', k: 1 }, mtb: { n: 'کوهستان', k: 1.15 }, road: { n: 'کورسی', k: 1.25 } };
  const r10 = n => Math.round(n / 10000) * 10000;
  const QUEUE_H = 2.5; // hours of work already in today's queue
  const OPEN = [[8, 13], [16, 20]];
  const symUl = $('#symptoms');
  function drawSym() {
    const kind = document.querySelector('[name=kind]:checked').value;
    const checked = new Set($$('#symptoms input:checked').map(i => i.value));
    symUl.innerHTML = SYM.filter(s => !s.only || s.only.includes(kind)).map(s => `<li><label><input type="checkbox" value="${s.id}"${checked.has(s.id) ? ' checked' : ''}><span><b>${s.t}</b><small>${s.d}</small></span><span class="pr">${toman(r10(s.p * KIND[kind].k))}</span></label></li>`).join('');
  }
  // add work hours across opening windows, skipping Fridays
  function finishAt(start, hours) {
    const d = new Date(start); let left = hours;
    for (let guard = 0; guard < 30; guard++) {
      if (d.getDay() !== 5) {
        for (const [a, b] of OPEN) {
          const h = d.getHours() + d.getMinutes() / 60;
          const from = Math.max(h, a);
          if (from >= b) continue;
          const avail = b - from;
          if (left <= avail) { const end = from + left; d.setHours(Math.floor(end), Math.round((end % 1) * 60), 0, 0); return d; }
          left -= avail; d.setHours(b, 0, 0, 0);
        }
      }
      d.setDate(d.getDate() + 1); d.setHours(0, 0, 0, 0);
    }
    return d;
  }
  function repair() {
    const kind = document.querySelector('[name=kind]:checked').value, k = KIND[kind].k;
    let sel = SYM.filter(s => $$('#symptoms input:checked').some(i => i.value === s.id));
    if (sel.some(s => s.id === 'full')) sel = sel.filter(s => ['full', 'fork'].includes(s.id) || s.part);
    let sum = 0, hours = 0, max = 0; const lines = [], opt = [];
    sel.forEach(s => {
      const inFull = sel.some(x => x.id === 'full') && s.id !== 'full' && s.id !== 'fork';
      if (!inFull) { sum += r10(s.p * k); hours += s.h; lines.push([s.t, r10(s.p * k)]); }
      if (s.part) { opt.push([s.partT, s.part]); max += s.part; }
    });
    $('#tagList').innerHTML = lines.length ? lines.map(([a, b]) => `<li><span>${a}</span><span>${toman(b)}</span></li>`).join('') + opt.map(([a, b]) => `<li class="opt"><span>${a}</span><span>${toman(b)}</span></li>`).join('') : '<li>یک یا چند علامت را تیک بزنید.</li>';
    $('#tagMax').textContent = max ? `با قطعهٔ احتمالی تا ${toman(sum + max)} تومان` : 'بدون قطعهٔ اضافه';
    $('#tagSum').textContent = toman(sum);
    const send = $('#tagSend');
    if (!hours) { $('#tagTime').textContent = '—'; $('#tagReady').textContent = '—'; $('#tagNote').textContent = ''; send.setAttribute('aria-disabled', 'true'); send.href = '#'; return; }
    const total = hours + QUEUE_H;
    const ready = finishAt(now, total);
    const sameDay = ready.toDateString() === now.toDateString();
    const roundUp = d => { const m = d.getMinutes(); if (m > 30) { d.setHours(d.getHours() + 1, 0) } else if (m > 0) d.setMinutes(30); return d; };
    roundUp(ready);
    const hTxt = hours < 1 ? `${faN.format(Math.round(hours * 60))} دقیقه` : `حدود ${fa.format(Math.round(hours * 2) / 2)} ساعت`;
    $('#tagTime').textContent = hTxt;
    const readyTxt = (sameDay ? 'امروز' : fDate(ready)) + '، ' + hm(ready.getHours() + ready.getMinutes() / 60);
    $('#tagReady').textContent = readyTxt;
    $('#tagNote').textContent = `پیش از شما حدود ${fa.format(QUEUE_H)} ساعت کار در صف است.`;
    const msg = `سلام، برآورد از سایت ترک‌بند:\nدوچرخه: ${KIND[kind].n}\n` + lines.map(l => '• ' + l[0]).join('\n') + `\nبرآورد: ${toman(sum)} تومان` + (max ? ` (با قطعه تا ${toman(sum + max)})` : '') + `\nآماده: ${readyTxt}`;
    send.removeAttribute('aria-disabled'); send.href = 'https://wa.me/989120000000?text=' + encodeURIComponent(msg);
  }
  $('#kindSeg').addEventListener('change', () => { drawSym(); repair(); });
  symUl.addEventListener('change', repair);
  drawSym();
  symUl.querySelector('input[value=chain]').checked = true;
  repair();

  // ---------- rental ----------
  const FLEET = [
    { id: 'city', n: 'شهری سبددار', d: 'زین پهن، ۳ دنده؛ برای کوچه‌ها', img: 'parked', alt: 'دوچرخه‌های شهری پارک‌شده کنار هم', hour: 120000, day: 600000, stock: 6 },
    { id: 'mtb', n: 'کوهستان ۲۷٫۵', d: '۲۴ دنده، کمک جلو؛ برای دور شهر', img: 'rack', alt: 'دوچرخه‌های کوهستان قرمز در قفسه', hour: 180000, day: 900000, stock: 4 },
    { id: 'ebike', n: 'برقی', d: 'باتری ۴۰ کیلومتر؛ برای گرما', img: 'ebike', alt: 'دوچرخهٔ برقی روی جک', hour: 350000, day: 1600000, stock: 2 },
    { id: 'kid', n: 'بچگانه ۲۰', d: 'برای ۷ تا ۱۲ سال', img: 'white', alt: 'دوچرخهٔ سفید کوچک کنار پایهٔ پارک', hour: 80000, day: 400000, stock: 3 }
  ];
  function seed(s) { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return () => { h = Math.imul(h ^ h >>> 15, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; }; }
  const days = []; for (let i = 0; i < 10; i++) { const d = new Date(now); d.setDate(d.getDate() + i); d.setHours(0, 0, 0, 0); days.push(d); }
  const st = { day: now.getHours() >= 18 ? 1 : 0, bike: 'city' };
  function left(dayIdx, b) {
    const d = days[dayIdx]; const r = seed(d.toDateString() + b.id);
    const weekend = d.getDay() === 4 || d.getDay() === 5;
    const taken = Math.floor(r() * (b.stock + (weekend ? 2 : 0)));
    return Math.max(0, b.stock - taken);
  }
  $('#days').innerHTML = days.map((d, i) => { const p = parts(d); return `<button type="button" class="day${d.getDay() === 5 ? ' fri' : ''}" role="radio" data-d="${i}" aria-checked="false"><b>${i === 0 ? 'امروز' : i === 1 ? 'فردا' : p.weekday}</b>${p.day} ${p.month}</button>`; }).join('');
  $('#days').addEventListener('click', e => { const b = e.target.closest('.day'); if (!b) return; st.day = +b.dataset.d; rent(); });
  $('#fleet').addEventListener('click', e => { const b = e.target.closest('.bike'); if (!b || b.disabled) return; st.bike = b.dataset.b; rent(); });
  ['#dur', '#helmet', '#lock', '#basket'].forEach(s => $(s).addEventListener('input', rent));
  function rent() {
    $$('.day').forEach((b, i) => b.setAttribute('aria-checked', i === st.day));
    $('#fleet').innerHTML = FLEET.map(b => { const l = left(st.day, b); return `<button type="button" class="bike" role="radio" data-b="${b.id}" aria-checked="${b.id === st.bike}" ${l ? '' : 'disabled'}><img src="img/${b.img}.webp" alt="${b.alt}" width="88" height="88" loading="lazy"><span><b>${b.n}</b><small>${b.d}</small><small>${toman(b.hour)} ساعتی · ${toman(b.day)} روزانه</small><span class="stock${l < 2 ? ' low' : ''}">${l ? fa.format(l) + ' دستگاه مانده' : 'این روز تمام شده'}</span></span></button>`; }).join('');
    let b = FLEET.find(x => x.id === st.bike);
    if (!left(st.day, b)) { b = FLEET.find(x => left(st.day, x)); if (b) { st.bike = b.id; return rent(); } }
    const dur = +$('#dur').value; const isDay = dur >= 6;
    $('#durOut').textContent = isDay ? 'تمام روز' : fa.format(dur) + ' ساعت';
    let sum = isDay ? b.day : Math.min(b.day, b.hour * dur);
    if ($('#lock').checked) sum += 50000; if ($('#basket').checked) sum += 30000;
    const d = days[st.day];
    let startH = 8; if (st.day === 0) startH = Math.max(8, now.getHours() + 1);
    const endH = isDay ? 20 : Math.min(20, startH + dur);
    $('#rStart').textContent = `${st.day === 0 ? 'امروز' : fDate(d)}، ${hm(startH)}`;
    $('#rEnd').textContent = hm(endH);
    $('#rSum').textContent = toman(sum) + ' تومان';
    $('#rDeposit').textContent = d.getDay() === 5 ? 'جمعه فقط با رزرو قبلی؛ تحویل ساعت ۸ تا ۹ صبح.' : 'مدرک شناسایی یا ودیعهٔ ۵ میلیون تومانی هنگام تحویل.';
    const msg = `سلام، رزرو کرایه از سایت ترک‌بند:\n${b.n}\n${$('#rStart').textContent} تا ${$('#rEnd').textContent}\n` + [$('#helmet').checked && 'کلاه', $('#lock').checked && 'قفل', $('#basket').checked && 'سبد'].filter(Boolean).join('، ') + `\nجمع: ${toman(sum)} تومان`;
    $('#rentSend').href = 'https://wa.me/989120000000?text=' + encodeURIComponent(msg);
  }
  rent();
})();
