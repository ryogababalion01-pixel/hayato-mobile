// ハヤト スマホ版：ボタンを押して話す → ハヤトが声と文字で答える

// AIの頭脳（中継サーバー）のURL。空のあいだは brain.js の決まった答えを使う。
// 中継サーバーを作ったら、ここにそのURLを入れる（例: 'https://hayato-relay.xxxx.workers.dev'）
const RELAY_URL = '';

setTimeout(() => document.body.classList.add('appeared'), 4500); // 3Dが使えない時の保険

// ---------- 見た目の状態 ----------
const labels = { idle: '待機中', hayato: '報告中', user: '聞いています…', think: '分析中…' };
function setMode(m) {
  window.__pendingMode = m;
  if (window.hayatoFx) window.hayatoFx.setMode(m);
  if (window.hayatoAvatar) window.hayatoAvatar.setMode(m);
  document.body.dataset.mode = m === 'think' ? 'idle' : m;
  document.getElementById('statusText').textContent = labels[m] || m;
}

// ---------- 会話の表示（最新の6件だけ残す） ----------
const caption = document.getElementById('caption');
function addMsg(text, who) {
  const d = document.createElement('div');
  d.className = 'msg ' + who;
  d.textContent = text;
  caption.appendChild(d);
  while (caption.children.length > 6) caption.firstChild.remove();
  caption.scrollTop = caption.scrollHeight;
}

// ---------- 読み上げ（スマホに入っている日本語の声） ----------
let jaVoice = null;
function pickVoice() {
  const vs = speechSynthesis.getVoices().filter(v => /ja/i.test(v.lang));
  jaVoice = vs.find(v => /Otoya|Hattori|Ichiro|Keita|male/i.test(v.name)) || vs[0] || null;
}
pickVoice();
speechSynthesis.onvoiceschanged = pickVoice;

function speak(text) {
  setMode('hayato');
  addMsg(text, 'hayato');
  speechSynthesis.cancel();
  if (window.hayatoAvatar) window.hayatoAvatar.setSpeaking(true);
  let finished = false;
  const done = () => {
    if (finished) return; finished = true;
    if (window.hayatoAvatar) window.hayatoAvatar.setSpeaking(false);
    setMode('idle');
  };
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'ja-JP';
  if (jaVoice) u.voice = jaVoice;
  u.rate = 1.05;
  u.onend = done;
  u.onerror = done;
  speechSynthesis.speak(u);
  // 終わりの合図が来ない機種への保険：しばらくしたら、話し終わったか1秒ごとに確かめる
  setTimeout(function check() { if (!speechSynthesis.speaking) done(); else if (!finished) setTimeout(check, 1000); }, 1500);
}

// ---------- 頭脳：中継サーバーがあればAI、なければ決まった答え ----------
const history = [];
async function ask(text) {
  if (!RELAY_URL) return window.hayatoBrain(text);
  history.push({ role: 'user', content: text });
  try {
    const res = await fetch(RELAY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: history.slice(-10) })
    });
    const data = await res.json();
    if (!res.ok || !data.text) throw new Error(data.error || res.status);
    history.push({ role: 'assistant', content: data.text });
    return data.text;
  } catch (e) {
    history.pop();
    return '頭脳との通信に失敗しました。' + window.hayatoBrain(text);
  }
}

async function onHeard(text) {
  text = (text || '').trim();
  if (!text) { setMode('idle'); return; }
  addMsg(text, 'user');
  setMode('think');
  speak(await ask(text));
}

// ---------- 文字で話しかける ----------
const input = document.getElementById('text');
document.getElementById('bar').addEventListener('submit', (e) => {
  e.preventDefault();
  const t = input.value;
  input.value = '';
  input.blur();
  onHeard(t);
});

// ---------- 声で話しかける（マイクボタン） ----------
const micBtn = document.getElementById('mic');
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null;
micBtn.addEventListener('click', () => {
  // iPhoneはボタンを押した瞬間でないと声が出せないので、ここで一度だけ空の読み上げをしておく
  speechSynthesis.speak(new SpeechSynthesisUtterance(''));
  if (!SR) { addMsg('このブラウザは音声入力に対応していません。下の欄に文字で入力するか、キーボードのマイクを使ってください。', 'hayato'); return; }
  if (rec) { rec.stop(); return; }   // もう一度押すと止める
  speechSynthesis.cancel();
  rec = new SR();
  rec.lang = 'ja-JP';
  rec.interimResults = true;
  let finalText = '';
  rec.onstart = () => { micBtn.classList.add('on'); setMode('user'); };
  rec.onresult = (e) => {
    let interim = '';
    for (let i = e.resultIndex; i < e.results.length; i++) {
      if (e.results[i].isFinal) finalText += e.results[i][0].transcript;
      else interim += e.results[i][0].transcript;
    }
    document.getElementById('statusText').textContent = (finalText + interim) || labels.user;
  };
  rec.onerror = (e) => {
    if (e.error === 'not-allowed') addMsg('マイクの使用が許可されていません。iPhoneの「設定 > Safari > マイク」で許可してください。', 'hayato');
    // iPhoneは「音声入力（Siri）」がオフだと使えない。その時はキーボードのマイクで代用できる
    if (e.error === 'service-not-allowed') addMsg('音声入力が使えません。「設定 > 一般 > キーボード > 音声入力」をオンにするか、文字欄をタップしてキーボードのマイクで話してください。', 'hayato');
  };
  rec.onend = () => {
    micBtn.classList.remove('on');
    rec = null;
    if (finalText) onHeard(finalText); else setMode('idle');
  };
  rec.start();
});

// ---------- 最初のあいさつ ----------
setTimeout(() => addMsg('ハヤトです。マイクを押して話すか、文字で話しかけてください。', 'hayato'), 3500);

// ---------- オフラインでも開けるように（ホーム画面アプリ用） ----------
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
