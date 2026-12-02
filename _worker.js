// ============================================================
// IsUp —— 仅替换极速 BLAKE3 算法，其余逻辑 100% 保持原样
// ============================================================

// ---------------- BLAKE3 纯 JS 极速实现（零 GC 优化） ----------------
const BLAKE3 = (function() {
  const IV = new Uint32Array([0x6A09E667, 0xBB67AE85, 0x3C6EF372, 0xA54FF53A, 0x510E527F, 0x9B05688C, 0x1F83D9AB, 0x5BE0CD19]);
  const CHUNK_START = 1, CHUNK_END = 2, ROOT = 8;
  
  const state = new Uint32Array(16);
  const m = new Uint32Array(16);
  const m2 = new Uint32Array(16);
  const outWords = new Uint32Array(8);

  function g(a, b, c, d, mx, my) {
    state[a] = (state[a] + state[b] + mx) | 0;
    state[d] = (state[d] ^ state[a]) >>> 16 | (state[d] ^ state[a]) << 16;
    state[c] = (state[c] + state[d]) | 0;
    state[b] = (state[b] ^ state[c]) >>> 12 | (state[b] ^ state[c]) << 20;
    state[a] = (state[a] + state[b] + my) | 0;
    state[d] = (state[d] ^ state[a]) >>> 8 | (state[d] ^ state[a]) << 24;
    state[c] = (state[c] + state[d]) | 0;
    state[b] = (state[b] ^ state[c]) >>> 7 | (state[b] ^ state[c]) << 25;
  }

  function round(m) {
    g(0, 4, 8, 12, m[0], m[1]); g(1, 5, 9, 13, m[2], m[3]);
    g(2, 6, 10, 14, m[4], m[5]); g(3, 7, 11, 15, m[6], m[7]);
    g(0, 5, 10, 15, m[8], m[9]); g(1, 6, 11, 12, m[10], m[11]);
    g(2, 7, 8, 13, m[12], m[13]); g(3, 4, 9, 14, m[14], m[15]);
  }

  function compress(cv, blockWords, counter, blockLen, flags) {
    state.set(cv, 0);
    state[8] = IV[0]; state[9] = IV[1]; state[10] = IV[2]; state[11] = IV[3];
    state[12] = counter | 0;
    state[13] = (counter / 4294967296) | 0;
    state[14] = blockLen;
    state[15] = flags;
    
    m.set(blockWords);
    for (let i = 0; i < 7; i++) {
      round(m);
      if (i < 6) {
        m2[0] = m[2]; m2[1] = m[6]; m2[2] = m[3]; m2[3] = m[10];
        m2[4] = m[7]; m2[5] = m[0]; m2[6] = m[4]; m2[7] = m[13];
        m2[8] = m[1]; m2[9] = m[11]; m2[10] = m[12]; m2[11] = m[5];
        m2[12] = m[9]; m2[13] = m[14]; m2[14] = m[15]; m2[15] = m[8];
        m.set(m2);
      }
    }
    for (let i = 0; i < 8; i++) outWords[i] = state[i] ^ state[i + 8];
    return outWords;
  }

  return function (inputStr) {
    const bytes = new TextEncoder().encode(inputStr);
    const len = bytes.length;
    let cv = new Uint32Array(IV);
    let counter = 0;
    const blockWords = new Uint32Array(16);
    
    for (let i = 0; i < len; i += 64) {
      const bLen = Math.min(64, len - i);
      blockWords.fill(0);
      for (let j = 0; j < bLen; j++) {
        blockWords[j >> 2] |= bytes[i + j] << ((j & 3) * 8);
      }
      const isLast = (i + 64 >= len);
      const flags = (i === 0 ? CHUNK_START : 0) | (isLast ? CHUNK_END | ROOT : 0);
      const out = compress(cv, blockWords, counter, bLen, flags);
      if (isLast) return out;
      cv = new Uint32Array(out);
      counter++;
    }
    return compress(cv, blockWords, counter, 0, CHUNK_START | CHUNK_END | ROOT);
  };
})();

function bytesToHex(bytes) {
  return Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('');
}

function hashFileContents(htmlStr) {
  return bytesToHex(BLAKE3(htmlStr)).slice(0, 32);
}

// ---------------- 安全的 Base64 转换 ----------------
function safeBase64(str) {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i += 8192) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
  }
  return btoa(binary);
}

const TEMPLATE = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>IsUp</title><link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Ccircle cx='50' cy='50' r='50' fill='%233BD771' opacity='.3'/%3E%3Ccircle cx='50' cy='50' r='25' fill='%233BD771'/%3E%3C/svg%3E"><style>*{box-sizing:border-box;margin:0;padding:0}html,body{height:100%}html::-webkit-scrollbar,body::-webkit-scrollbar{display:none}:root{color-scheme:light dark;--g:#3bd671;--lg:#9deab8;--o:#f29030;--r:#df484a;--gy:#94a3b8;--bg:light-dark(#e8ecf0,#121212);--card:light-dark(#f5f7fa,#1e1e1e);--text:light-dark(#1e293b,#e2e8f0);--muted:light-dark(#6b7280,#aaa);--border:light-dark(#dce0e6,#3d3d3d);--shadow:0 .375rem 1rem light-dark(#00000014,#0009);--ch:7.5rem;--pad:2.5rem;--bar-h:1rem;--f:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;--compact-scale:.85}body{font:400 1rem/1.5 var(--f);background:var(--bg);color:var(--text);display:flex;justify-content:center;align-items:flex-start;min-height:100vh;transition:background .3s,color .3s}.container{width:100%;max-width:68.75rem;min-height:100vh;padding:var(--ch) var(--pad)0;display:flex;flex-direction:column;position:relative}.header{height:var(--ch);padding:0 var(--pad);pointer-events:none;z-index:2;display:flex;justify-content:space-between;align-items:center;position:absolute;top:0;left:0;right:0}.header h1{letter-spacing:-.03125rem;font-size:2.2rem;font-weight:700}.card{background:var(--card);box-shadow:var(--shadow);border-radius:.5rem;transition:background .3s,box-shadow .3s}.overall-card{height:var(--ch);display:flex;align-items:center;margin-bottom:2.75rem;padding:0 2.75rem}.overall-status{display:flex;align-items:center;gap:2.75rem;font-size:clamp(1.8rem,5vw,2.2rem);font-weight:700}.dot{flex-shrink:0;position:relative}.dot .core,.dot .ring{border-radius:50%;position:absolute;background:currentColor}.dot .ring{z-index:1;animation:2s ease-out infinite pulse}.dot.gray .ring{opacity:0;animation:none}@keyframes pulse{0%{opacity:.8;transform:scale(1)}to{opacity:0;transform:scale(2)}}.dot-lg{width:2rem;height:2rem;transform:translateY(.125rem)}.dot-lg .core,.dot-lg .ring{width:1.5rem;height:1.5rem;top:.25rem;left:.25rem}.dot-sm{width:1rem;height:1rem}.dot-sm .core,.dot-sm .ring{width:.75rem;height:.75rem;top:.125rem;left:.125rem}.services-title{margin-bottom:.75rem;padding-left:.125rem;font-size:2.2rem;font-weight:700}.monitor-row{display:flex;flex-wrap:wrap;align-items:center;min-height:4.5rem;padding:.3rem 1.25rem;transition:background .2s;position:relative}.monitor-row:not(:last-child):after{content:"";background:var(--border);height:.0625rem;position:absolute;bottom:0;left:1.25rem;right:1.25rem}.monitor-name{white-space:nowrap;text-overflow:ellipsis;flex:1;min-width:8rem;font-size:1.05rem;overflow:hidden}.monitor-uptime{text-align:right;flex:0 0 5rem;margin-right:1.25rem;font-size:1.05rem}.daily-bars{z-index:2;flex:none;display:flex;align-items:center;gap:.125rem;margin-right:1.25rem;position:relative}.daily-bar{height:var(--bar-h);cursor:default;background:currentColor;color:var(--gy);border-radius:99px;flex:0 0 .1875rem;position:relative;transition:transform .2s}.daily-bar:hover{transform:scaleY(1.2)}.daily-bar:hover:after{content:attr(data-date)": "attr(data-ratio);background:var(--card);color:var(--text);white-space:nowrap;box-shadow:var(--shadow);border:1px solid var(--border);z-index:1;pointer-events:none;border-radius:.4rem;padding:.3rem .7rem;font-size:.7rem;font-weight:500;position:absolute;bottom:calc(100% + 8px);left:50%;transform:translate(-50%)}.monitor-status{z-index:1;flex:0 0 5rem;display:flex;align-items:center;gap:.375rem;font-size:1.05rem;position:relative}.placeholder{text-align:center;padding:3.75rem 1.25rem;font-size:.95rem}.placeholder.loading{color:var(--gy)}.placeholder.error{color:var(--r)}.footer{color:var(--muted);display:flex;justify-content:space-between;align-items:baseline;margin-top:auto;padding:1.5rem 0 1.25rem;font-size:.95rem;line-height:1.5}.footer-left{display:flex;align-items:baseline}.footer a{color:var(--muted);text-decoration:none;transition:color .2s}.footer a:hover{color:var(--text);text-decoration:underline}.dot-green{background:var(--g);border-radius:50%;align-self:center;width:.5rem;height:.5rem;margin:0 .125rem;display:inline-block}.uptime-robot{color:var(--text);font-size:1.3rem;font-weight:700}.uptime-robot a{color:var(--text)}.footer-right{display:flex;align-items:center;gap:.2rem}.err{color:#e2e8f0;background:var(--r);border-radius:.2rem;margin-left:.3rem;padding:.05rem .4rem;font-size:.7rem;font-weight:700;display:inline-block}.green{color:var(--g)}.lightgreen{color:var(--lg)}.orange{color:var(--o)}.red{color:var(--r)}.gray{color:var(--gy)}@media(max-width:680px){html{font-size:calc(16px*var(--compact-scale))}.monitor-uptime{margin-right:.5rem}.daily-bars{order:2;width:100%;margin-right:0;gap:0}.daily-bar{aspect-ratio:3/7;height:auto;flex:1 0 0}.gap{flex:0.583 0 0;background:transparent}}</style></head><body><div class="container"><div class="header"><h1>Is<span class="green">Up</span></h1></div><div class="overall-card card"><!--OVERALL--></div><div class="services-title">Services</div><div class="card" id="monitorCard"><!--MONITORS--></div><div class="footer"><div class="footer-left"><a href="https://github.com/luckylemonade24/IsUp" target="_blank" rel="noopener">v0.22</a></div><div class="footer-right"><span>data from</span><span class="dot-green"></span><span class="uptime-robot"><a href="https://uptimerobot.com/" target="_blank" rel="noopener">UptimeRobot</a></span></div></div></div><script>(function(){var root=document.documentElement,card=document.getElementById("monitorCard");if(!card)return;var SM={"1":"green","2":"lightgreen","3":"orange","4":"red","0":""};var rb=Array.prototype.slice.call(card.querySelectorAll(".monitor-row")).map(function(row){var be=row.querySelector(".daily-bars"),bd=row.getAttribute("data-bars");if(!be||!bd)return null;var sep=bd.indexOf("|");if(sep<0)return null;var ld=bd.slice(0,sep),seqStr=bd.slice(sep+1);var y=+ld.slice(0,4),mo=+ld.slice(4,6)-1,dy=+ld.slice(6,8),last=new Date(y,mo,dy);var parts=seqStr.split(","),n=parts.length,bars=[];for(var i=0;i<n;i++){var p=parts[i].split(":"),sc=p[0]||"0",ratio=p[1]||"";var d=new Date(last);d.setDate(d.getDate()-(n-1-i));var b=document.createElement("div");b.className="daily-bar "+(SM[sc]||"");var yyyy=d.getFullYear(),mm=String(d.getMonth()+1),dd=String(d.getDate());if(mm.length<2)mm="0"+mm;if(dd.length<2)dd="0"+dd;b.setAttribute("data-date",yyyy+"-"+mm+"-"+dd);b.setAttribute("data-ratio",ratio+"%");bars.push(b);}return{barsEl:be,bars:bars};}).filter(Boolean);function layout(){var y=parseFloat(getComputedStyle(root).fontSize)||16;var w=Math.min(90,Math.max(30,(card.clientWidth-30*y)/(0.3125*y)|0));rb.forEach(function(o){o.barsEl.innerHTML="";var s=o.bars.slice(-w);s.forEach(function(b,i){o.barsEl.appendChild(b);if(w<40&&i<s.length-1){var g=document.createElement("span");g.className="gap";o.barsEl.appendChild(g);}});});}layout();var rt;window.addEventListener("resize",function(){clearTimeout(rt);rt=setTimeout(layout,200);});})();</script></body></html>`;

const OVERALL = { operational: ['All systems Operational', 'green'], someDown: ['Some systems down', 'orange'], allDown: ['All systems down', 'red'], pausedOverall: ['Some systems paused', 'gray'] };
const STATUS = { success: ['Up', 'green'], danger: ['Down', 'red'], notchecked: ['None', 'gray'], paused: ['Paused', 'gray'] };
const UPTIME_CLS = { excellent: 'green', good: 'green', fair: 'orange', poor: 'red' };
const STATE_CHAR = { excellent: '1', good: '2', fair: '3', poor: '4' };

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function render(list, reasons) {
  const c = (list.statistics && list.statistics.counts) || {};
  const total = c.total || 0, down = c.down || 0, up = c.up || 0;
  const ovKey = up === total ? 'operational' : down === total ? 'allDown' : down === 0 ? 'pausedOverall' : 'someDown';
  const [ovText, ovCls] = OVERALL[ovKey];
  const ovSpan = ovText.replace(/\s(\S+)$/, ' <span class="' + ovCls + '">$1</span>');
  const overallHtml = '<div class="overall-status"><div class="dot dot-lg ' + ovCls + '"><div class="core"></div><div class="ring"></div></div><span id="overallText">' + ovSpan + '</span></div>';

  const rowsHtml = (list.data || []).map(function(m) {
    const st = STATUS[m.statusClass] || STATUS.paused;
    const ratio = m['90dRatio'] || {};
    const uptimeCls = UPTIME_CLS[ratio.label] || '';
    const mid = m.id || m.monitorId || '';
    const errCode = mid ? reasons[mid] : null;
    const name = errCode ? esc(m.name) + '<span class="err">' + esc(errCode) + '</span>' : esc(m.name);

    let barsAttr = '';
    const daily = m.dailyRatios || [];
    if (daily.length > 0) {
      const lastDate = daily[daily.length - 1].date.replace(/-/g, '');
      const seq = daily.map(function(d) { const sc = STATE_CHAR[d.label] || '0'; const r = String(d.ratio == null ? '' : d.ratio).replace('%', ''); return sc + ':' + r; }).join(',');
      barsAttr = ' data-bars="' + lastDate + '|' + seq + '"';
    }
    return '<div class="monitor-row" data-status="' + esc(m.statusClass || '') + '"' + barsAttr + '><span class="monitor-name">' + name + '</span><span class="monitor-uptime ' + uptimeCls + '">' + esc(ratio.ratio != null ? ratio.ratio : '—') + '%</span><div class="daily-bars"></div><div class="monitor-status ' + st[1] + '"><div class="dot dot-sm ' + st[1] + '"><div class="core"></div><div class="ring"></div></div><span class="status-text">' + esc(st[0]) + '</span></div></div>';
  }).join('') || '<div class="placeholder info">No monitors found</div>';
  return TEMPLATE.replace('<!--OVERALL-->', overallHtml).replace('<!--MONITORS-->', rowsHtml);
}

async function deployToPages(env, html) {
  const projectBase = `https://api.cloudflare.com/client/v4/accounts/${env.CF_ACCOUNT_ID}/pages/projects/${env.CF_PAGES_PROJECT}`;
  const hash = hashFileContents(html);

  // 1. 获取专属 JWT Token
  const tokenResp = await fetch(`${projectBase}/upload-token`, {
    headers: { 'Authorization': `Bearer ${env.CF_PAGES_API_TOKEN}` }
  });
  if (!tokenResp.ok) throw new Error(`获取 token 失败: ${await tokenResp.text()}`);
  const jwt = (await tokenResp.json()).result.jwt;

  // 2. 检查缺失
  const missingResp = await fetch(`https://api.cloudflare.com/client/v4/pages/assets/check-missing`, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${jwt}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ hashes: [hash] })
  });
  if (!missingResp.ok) throw new Error(`检查缺失失败: ${await missingResp.text()}`);
  const missing = (await missingResp.json()).result;

  // 3. 上传（仅当缺失时）
  if (missing.length > 0) {
    const uploadResp = await fetch(`https://api.cloudflare.com/client/v4/pages/assets/upload`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${jwt}`, 'Content-Type': 'application/json' },
      body: JSON.stringify([{
        key: hash, value: safeBase64(html), metadata: { contentType: 'text/html' }, base64: true
      }])
    });
    if (!uploadResp.ok) throw new Error(`上传资产失败: ${await uploadResp.text()}`);
  }

  // 4. 登记
  const upsertResp = await fetch(`https://api.cloudflare.com/client/v4/pages/assets/upsert-hashes`, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${jwt}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ hashes: [hash] })
  });
  if (!upsertResp.ok) throw new Error(`登记失败: ${await upsertResp.text()}`);

  // 5. 创建部署
  const formData = new FormData();
  formData.append('branch', 'main');
  formData.append('manifest', JSON.stringify({ '/index.html': hash }));
  
  const deployResp = await fetch(`${projectBase}/deployments`, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${env.CF_PAGES_API_TOKEN}` },
    body: formData
  });

  if (!deployResp.ok) throw new Error(`创建部署失败: [${deployResp.status}] ${await deployResp.text()}`);
  const deployData = await deployResp.json();
  if (!deployData.success) throw new Error(`创建部署失败: ${JSON.stringify(deployData.errors)}`);
  
  return deployData.result.id;
}

async function buildAndDeploy(env) {
  const listResp = await fetch('https://stats.uptimerobot.com/api/getMonitorList/' + env.UPTIMEROBOT_STATUS_PAGE_ID);
  if (!listResp.ok) throw new Error('UptimeRobot 接口异常: ' + listResp.status);
  const list = await listResp.json();
  if (list.status !== 'ok' || !list.data || !list.data.length) throw new Error('UptimeRobot 数据无效');

  const reasons = {};
  const dangers = list.data.filter(m => m.statusClass === 'danger' && (m.id || m.monitorId));
  for (const m of dangers) {
    const mid = m.id || m.monitorId;
    try {
      const r = await fetch('https://stats.uptimerobot.com/api/getMonitor/' + env.UPTIMEROBOT_STATUS_PAGE_ID + '?m=' + mid);
      const d = await r.json();
      const code = d?.monitor?.logs?.[0]?.reason?.code;
      if (code) reasons[mid] = code;
    } catch (e) {}
  }

  const html = render(list, reasons);
  return await deployToPages(env, html);
}

export default {
  async email(message, env) {
    try {
      await buildAndDeploy(env);
    } catch (e) {
      console.error('email build failed:', e.message);
    }
    try {
      await message.forward(env.FORWARD_TO);
    } catch (e) {}
  },

  async scheduled(event, env, ctx) {
    ctx.waitUntil(buildAndDeploy(env).catch(e => console.error('cron build failed:', e.message)));
  }
};