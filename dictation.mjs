// Lightweight unit dictation engine (语文听写 / 英语单词报听写) using browser SpeechSynthesis
// Zero external API keys, works offline, graceful fallback for older WeChat WebViews.
let dictationData = null;

async function loadData() {
  if (dictationData) return dictationData;
  const r = await fetch('./dictation-data.json?v=20270102', { credentials: 'omit' });
  if (!r.ok) throw new Error('无法加载听写词库');
  dictationData = await r.json();
  return dictationData;
}

const supportsTTS = () => typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';

function pickVoice(lang) {
  if (!supportsTTS()) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  const prefix = lang.toLowerCase();
  return (
    voices.find(v => v.lang.toLowerCase() === prefix) ||
    voices.find(v => v.lang.toLowerCase().startsWith(prefix.split('-')[0])) ||
    null
  );
}

function speakOnce(text, lang, rate) {
  return new Promise(resolve => {
    if (!supportsTTS()) { resolve(false); return; }
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = lang;
      u.rate = rate;
      const v = pickVoice(lang);
      if (v) u.voice = v;
      let done = false;
      const finish = () => { if (!done) { done = true; resolve(true); } };
      u.onend = finish;
      u.onerror = finish;
      setTimeout(finish, Math.max(4500, text.length * 450));
      window.speechSynthesis.speak(u);
    } catch {
      resolve(false);
    }
  });
}

export async function openDictation(book, hostEl, onClose) {
  hostEl.innerHTML = '<div class="dict-card"><p class="dict-status">正在加载本册听写词表…</p></div>';
  let data;
  try {
    data = await loadData();
  } catch (e) {
    hostEl.innerHTML = '<div class="dict-card"><h3>暂时无法加载词库</h3><p class="dict-sub">' + e.message + '</p><button class="dict-btn primary" id="dictClose">关闭</button></div>';
    hostEl.querySelector('#dictClose').onclick = onClose;
    return () => {};
  }

  const entry = data[book.id];
  if (!entry || !entry.units || !entry.units.length) {
    hostEl.innerHTML = '<div class="dict-card"><h3>本册听写词表整理中</h3><p class="dict-sub">当前已收录小学/初中核心语文与英语新课标教材的真实听写词表。你也可以直接打开本册课本的「写字表/词语表/单词表」使用。</p><button class="dict-btn primary" id="dictClose">关闭</button></div>';
    hostEl.querySelector('#dictClose').onclick = onClose;
    return () => {};
  }

  const isEn = entry.lang === 'en';
  let unitIdx = 0;
  let langCode = isEn ? 'en-US' : 'zh-CN';
  let rate = isEn ? 0.88 : 0.85;
  let gapSec = 5;
  let repeats = 2;
  let shuffle = false;

  let mode = 'setup'; // 'setup' | 'running' | 'review'
  let queue = [];
  let idx = 0;
  let paused = false;
  let revealed = false;
  let wrongSet = new Set();
  let runToken = 0;
  let timer = null;
  const ttsAvailable = supportsTTS();

  function stopAudio() {
    runToken++;
    clearTimeout(timer);
    if (ttsAvailable) {
      try { window.speechSynthesis.cancel(); } catch {}
    }
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function buildQueue(items) {
    const arr = items.map((item, i) => ({ ...item, _i: i }));
    if (shuffle) {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
    }
    return arr;
  }

  async function playCurrent(autoAdvance) {
    const token = ++runToken;
    clearTimeout(timer);
    const cur = queue[idx];
    if (!cur) return;
    if (ttsAvailable) {
      for (let r = 0; r < repeats; r++) {
        if (token !== runToken || paused) return;
        await speakOnce(cur.w, langCode, rate);
        if (token !== runToken || paused) return;
        if (r < repeats - 1) await new Promise(res => { timer = setTimeout(res, 900); });
      }
    }
    if (token !== runToken || paused) return;
    if (autoAdvance && gapSec > 0) {
      timer = setTimeout(() => {
        if (token !== runToken || paused) return;
        if (idx < queue.length - 1) {
          idx++;
          revealed = false;
          render();
          playCurrent(true);
        } else {
          mode = 'review';
          render();
        }
      }, gapSec * 1000);
    }
  }

  function render() {
    const units = entry.units;
    const curUnit = units[unitIdx] || units[0];
    if (mode === 'setup') {
      hostEl.innerHTML = `
        <div class="dict-card">
          <div class="dict-head">
            <div><h3>${esc(book.title)} · 报听写</h3><p class="dict-sub">词表直接提取自本册教材原文（${esc(entry.sourceLabel || '课本词汇表')}）</p></div>
            <button class="dict-close" id="dictClose" aria-label="关闭">✕</button>
          </div>
          ${!ttsAvailable ? '<p class="dict-warn">当前微信环境暂不支持自动语音播报，将使用“家长领读卡片模式”；点右上角“在浏览器打开”即可自动报听写。</p>' : ''}
          <label class="dict-field"><span>选择课次 / 单元</span>
            <select id="dictUnit">${units.map((u, i) => `<option value="${i}" ${i === unitIdx ? 'selected' : ''}>${esc(u.name)}（${u.items.length} 个）</option>`).join('')}</select>
          </label>
          <div class="dict-grid">
            ${isEn ? `<label class="dict-field"><span>发音口音</span><select id="dictLang"><option value="en-US" ${langCode === 'en-US' ? 'selected' : ''}>美式英语</option><option value="en-GB" ${langCode === 'en-GB' ? 'selected' : ''}>英式英语</option></select></label>` : ''}
            <label class="dict-field"><span>停顿间隔</span>
              <select id="dictGap">
                <option value="4" ${gapSec === 4 ? 'selected' : ''}>4 秒自动下一个</option>
                <option value="6" ${gapSec === 6 ? 'selected' : ''}>6 秒自动下一个</option>
                <option value="8" ${gapSec === 8 ? 'selected' : ''}>8 秒自动下一个</option>
                <option value="0" ${gapSec === 0 ? 'selected' : ''}>手动点击下一个</option>
              </select>
            </label>
            <label class="dict-field"><span>每词读几遍</span>
              <select id="dictRep">
                <option value="1" ${repeats === 1 ? 'selected' : ''}>读 1 遍</option>
                <option value="2" ${repeats === 2 ? 'selected' : ''}>读 2 遍</option>
              </select>
            </label>
            <label class="dict-field"><span>出题顺序</span>
              <select id="dictShuf">
                <option value="0" ${!shuffle ? 'selected' : ''}>按课本顺序</option>
                <option value="1" ${shuffle ? 'selected' : ''}>打乱顺序</option>
              </select>
            </label>
          </div>
          <div class="dict-preview">本组预览：${curUnit.items.slice(0, 10).map(x => esc(x.w)).join('、')}${curUnit.items.length > 10 ? ' 等 ' + curUnit.items.length + ' 项' : ''}</div>
          <div class="dict-actions">
            <button class="dict-btn primary" id="dictStart">开始报听写（${curUnit.items.length} 个）</button>
          </div>
        </div>`;
      hostEl.querySelector('#dictClose').onclick = () => { stopAudio(); onClose(); };
      hostEl.querySelector('#dictUnit').onchange = e => { unitIdx = Number(e.target.value); render(); };
      if (isEn) hostEl.querySelector('#dictLang').onchange = e => { langCode = e.target.value; };
      hostEl.querySelector('#dictGap').onchange = e => { gapSec = Number(e.target.value); };
      hostEl.querySelector('#dictRep').onchange = e => { repeats = Number(e.target.value); };
      hostEl.querySelector('#dictShuf').onchange = e => { shuffle = e.target.value === '1'; };
      hostEl.querySelector('#dictStart').onclick = () => {
        queue = buildQueue(curUnit.items);
        idx = 0; paused = false; revealed = !ttsAvailable; wrongSet = new Set();
        mode = 'running';
        render();
        playCurrent(gapSec > 0);
      };
      return;
    }

    if (mode === 'running') {
      const cur = queue[idx];
      hostEl.innerHTML = `
        <div class="dict-card">
          <div class="dict-head">
            <div><h3>${esc(curUnit.name)}</h3><p class="dict-sub">第 ${idx + 1} / ${queue.length} 个 · ${gapSec ? '每 ' + gapSec + ' 秒自动切下一个' : '手动切词'}</p></div>
            <button class="dict-close" id="dictClose" aria-label="关闭">✕</button>
          </div>
          <div class="dict-stage">
            <div class="dict-word">${revealed ? esc(cur.w) : '🔊 正在报第 ' + (idx + 1) + ' 个'}</div>
            ${revealed && cur.m ? `<div class="dict-mean">${esc(cur.m)}</div>` : ''}
            ${!revealed && cur.m && isEn ? `<div class="dict-mean">中文提示：${esc(cur.m)}</div>` : ''}
            <button class="dict-link" id="dictPeek">${revealed ? '隐藏答案' : '偷看答案'}</button>
          </div>
          <div class="dict-actions">
            <button class="dict-btn" id="dictPrev" ${idx === 0 ? 'disabled' : ''}>上一个</button>
            <button class="dict-btn" id="dictRepeat">重读</button>
            ${gapSec > 0 ? `<button class="dict-btn" id="dictPause">${paused ? '继续' : '暂停'}</button>` : ''}
            <button class="dict-btn primary" id="dictNext">${idx === queue.length - 1 ? '完成核对' : '下一个'}</button>
          </div>
          <button class="dict-link" id="dictBackSetup">‹ 重选单元</button>
        </div>`;
      hostEl.querySelector('#dictClose').onclick = () => { stopAudio(); onClose(); };
      hostEl.querySelector('#dictBackSetup').onclick = () => { stopAudio(); mode = 'setup'; render(); };
      hostEl.querySelector('#dictPeek').onclick = () => { revealed = !revealed; render(); };
      hostEl.querySelector('#dictRepeat').onclick = () => { paused = false; playCurrent(gapSec > 0); };
      if (gapSec > 0) {
        hostEl.querySelector('#dictPause').onclick = () => {
          paused = !paused;
          if (paused) stopAudio();
          render();
          if (!paused) playCurrent(true);
        };
      }
      hostEl.querySelector('#dictPrev').onclick = () => {
        if (idx > 0) { stopAudio(); idx--; revealed = !ttsAvailable; render(); playCurrent(gapSec > 0 && !paused); }
      };
      hostEl.querySelector('#dictNext').onclick = () => {
        stopAudio();
        if (idx < queue.length - 1) { idx++; revealed = !ttsAvailable; render(); playCurrent(gapSec > 0 && !paused); }
        else { mode = 'review'; render(); }
      };
      return;
    }

    // Review mode: tap misspelled words -> re-test only mistakes
    hostEl.innerHTML = `
      <div class="dict-card">
        <div class="dict-head">
          <div><h3>核对答案（点选写错的字词）</h3><p class="dict-sub">已标错 ${wrongSet.size} / ${queue.length} 个</p></div>
          <button class="dict-close" id="dictClose" aria-label="关闭">✕</button>
        </div>
        <div class="dict-review-list">
          ${queue.map((item, i) => `
            <button class="dict-chip ${wrongSet.has(i) ? 'wrong' : ''}" data-i="${i}">
              <b>${esc(item.w)}</b>${item.m ? `<small>${esc(item.m)}</small>` : ''}
            </button>`).join('')}
        </div>
        <div class="dict-actions">
          <button class="dict-btn" id="dictBackSetup">换一个单元</button>
          <button class="dict-btn primary" id="dictRetryWrong" ${wrongSet.size === 0 ? 'disabled' : ''}>只重听错词（${wrongSet.size}）</button>
        </div>
      </div>`;
    hostEl.querySelector('#dictClose').onclick = () => { stopAudio(); onClose(); };
    hostEl.querySelector('#dictBackSetup').onclick = () => { stopAudio(); mode = 'setup'; render(); };
    hostEl.querySelector('.dict-review-list').onclick = e => {
      const chip = e.target.closest('button[data-i]');
      if (!chip) return;
      const i = Number(chip.dataset.i);
      if (wrongSet.has(i)) wrongSet.delete(i); else wrongSet.add(i);
      render();
    };
    hostEl.querySelector('#dictRetryWrong').onclick = () => {
      const mistakes = queue.filter((_, i) => wrongSet.has(i));
      if (!mistakes.length) return;
      queue = buildQueue(mistakes);
      idx = 0; paused = false; revealed = !ttsAvailable; wrongSet = new Set();
      mode = 'running';
      render();
      playCurrent(gapSec > 0);
    };
  }

  render();
  return () => stopAudio();
}
