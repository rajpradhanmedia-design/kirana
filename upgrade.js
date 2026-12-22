/* MY KIRANA STORE add-on. Load AFTER Was2.js */
(() => {
const $ = s => document.querySelector(s);
const get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const set = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; }
  catch { alert('Phone storage is full. Remove some product photos.'); return false; } };
const key = s => (s || '').trim().toLowerCase();

/* ---------- Glass look + scroll animation ---------- */
document.head.insertAdjacentHTML('beforeend', `<style>
body{background:radial-gradient(circle at 10% 10%,#a8e6b8,transparent 45%),radial-gradient(circle at 90% 55%,#ffe29a,transparent 40%),#eef8f0 fixed!important;color:#10301c}
header,nav,form,#chart,#cards>*,#plistBox>*,#rBox>*,dialog{background:rgba(255,255,255,.55)!important;backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border:1px solid rgba(255,255,255,.8)!important;box-shadow:0 8px 24px rgba(20,90,45,.12)}
header{color:#10301c!important}
form,#chart,#cards>*,#plistBox>*,dialog{border-radius:18px!important}
dialog form{box-shadow:none;border:0!important;background:none!important}
dialog{background:rgba(255,255,255,.88)!important;color:#10301c}
input,select{background:rgba(255,255,255,.85)!important;color:#10301c;border-radius:10px!important}
.rv{opacity:0;transform:translateY(18px) scale(.98)}
.rv,.in{transition:opacity .45s,transform .45s}
.rv.in{opacity:1;transform:none}
.pimg{width:52px;height:52px;object-fit:cover;border-radius:12px;margin-right:10px;vertical-align:middle}
#lock{width:min(92vw,360px);padding:20px;box-sizing:border-box}
#lock::backdrop{background:linear-gradient(160deg,#1b7f3b,#a8e6b8)}
#lock input,#lock button{width:100%;box-sizing:border-box;padding:12px;margin:6px 0;font-size:16px}
.main{background:#1b7f3b;color:#fff;border:0;border-radius:12px}
@media(prefers-reduced-motion:reduce){.rv{opacity:1;transform:none;transition:none}}
</style>`);

const io = new IntersectionObserver(list => list.forEach(e => {
  if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
}));
const reveal = () => document.querySelectorAll('#cards>*,#chart,#plistBox>*,#rBox>*,.view form')
  .forEach(el => { if (!el.classList.contains('rv')) { el.classList.add('rv'); io.observe(el); } });

/* ---------- Custom store name ---------- */
const storeName = () => get('kName', 'MY KIRANA STORE');
function applyName() {
  const h = $('#store'), t = '🛒 ' + storeName();
  if (h.textContent !== t) h.textContent = t;
  document.title = storeName();
}
new MutationObserver(applyName).observe($('#store'), { childList: true, characterData: true, subtree: true });
$('#fCfg').insertAdjacentHTML('afterend',
  '<div style="padding:12px"><label>Store name<input id="sName"></label><button type="button" class="ghost" id="sSave">Save name</button><button type="button" class="ghost" id="lockNow">Log out</button></div>');
$('#sName').value = storeName();
$('#sSave').onclick = () => { set('kName', $('#sName').value.trim() || 'MY KIRANA STORE'); applyName(); alert('Store name saved'); };
$('#lockNow').onclick = () => { localStorage.removeItem('kIn'); location.reload(); };

/* ---------- Product photos (kept on this phone) ---------- */
const imgs = get('kImgs', {});
let picked = null, oldName = '';
$('#fProd h2').insertAdjacentHTML('afterend',
  '<label>Product photo<input type="file" id="pFile" accept="image/*"></label><img id="pPrev" class="pimg" alt="" hidden>');
const preview = src => { $('#pPrev').hidden = !src; if (src) $('#pPrev').src = src; };
$('#pFile').onchange = e => {
  const f = e.target.files[0]; if (!f) return;
  const im = new Image();
  im.onload = () => {
    const c = document.createElement('canvas'), s = Math.min(im.width, im.height);
    c.width = c.height = 200;
    c.getContext('2d').drawImage(im, (im.width - s) / 2, (im.height - s) / 2, s, s, 0, 0, 200, 200);
    preview(picked = c.toDataURL('image/jpeg', .7));
    URL.revokeObjectURL(im.src);
  };
  im.src = URL.createObjectURL(f);
};
new MutationObserver(() => setTimeout(() => {
  if (!$('#dProd').open) return;
  picked = null; $('#pFile').value = '';
  oldName = key($('#fProd [name=pname]').value);
  preview(imgs[oldName]);
})).observe($('#dProd'), { attributes: true, attributeFilter: ['open'] });
$('#fProd').addEventListener('submit', () => {
  const n = key($('#fProd [name=pname]').value), pic = picked || imgs[oldName];
  if (!n || !pic) return;
  imgs[n] = pic;
  set('kImgs', imgs); decorate();
}, true);

function decorate() {
  const names = Object.keys(imgs).sort((a, b) => b.length - a.length);
  document.querySelectorAll('#plistBox>*').forEach(row => {
    const n = names.find(x => row.textContent.toLowerCase().includes(x));
    if (!n) return;
    let im = row.querySelector('.pimg');
    if (!im) { im = new Image(); im.className = 'pimg'; im.alt = ''; row.prepend(im); }
    if (im.getAttribute('src') !== imgs[n]) im.src = imgs[n];
  });
}
document.querySelectorAll('input[name=product]').forEach(inp => {
  const im = new Image(); im.className = 'pimg'; im.alt = ''; im.hidden = true;
  inp.closest('label').after(im);
  inp.addEventListener('input', () => { const p = imgs[key(inp.value)]; im.hidden = !p; if (p) im.src = p; });
  inp.form.addEventListener('reset', () => im.hidden = true);
});

let queued = false;
new MutationObserver(() => {
  if (queued) return; queued = true;
  requestAnimationFrame(() => { queued = false; decorate(); reveal(); });
}).observe($('main'), { childList: true, subtree: true });
applyName(); decorate(); reveal();

/* ---------- Email OTP login ---------- */
async function api(data) {
  const r = await fetch('https://script.google.com/macros/s/AKfycbyLlv9Iqfj1LxGM26NJxToVMAIR1tbnCdWKOc8_7yty1MKhe1iA7PpPrw0TYYaSzx3Z/exec', { method: 'POST', body: JSON.stringify(data) });
  return r.json();
}
function showLock() {
  const d = document.createElement('dialog'); d.id = 'lock';
  d.innerHTML = `<form><h2>Log in</h2><p>OTP will be sent to the shop email.</p>
  <button type="button" class="main" id="send">Send OTP</button>
  <input name="otp" inputmode="numeric" maxlength="6" pattern="[0-9]{6}" placeholder="6-digit OTP" required>
  <p class="err" role="status"></p><button class="main">Verify and log in</button></form>`;
  document.body.append(d);
  d.addEventListener('cancel', e => e.preventDefault());
  d.addEventListener('close', () => { if (d.isConnected) d.showModal(); });
  d.showModal();
  const msg = t => d.querySelector('.err').textContent = t;
  async function run(data, btn) {
    btn.disabled = true; msg('Please wait...');
    try { const r = await api(data); msg(r.msg); return r.ok; }
    catch (err) { msg('Could not connect: ' + err.message); return false; }
    finally { btn.disabled = false; }
  }
  d.querySelector('#send').onclick = e => run({ action: 'send' }, e.target);
  d.querySelector('form').onsubmit = async e => {
    e.preventDefault();
    if (await run({ action: 'verify', otp: e.target.elements.otp.value }, e.submitter)) {
      set('kIn', Date.now() + 12 * 3600 * 1000);
      d.remove();
    }
  };
}
if (!(get('kIn', 0) > Date.now())) setTimeout(showLock, 100);
})();
