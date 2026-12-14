// ハヤトの「頭脳」（無料版：決まった質問だけ答える）
// あとでここをClaude APIに置き換えると、何でも考えて答えられるようになる。
(function () {
  const KANJI = { '〇': 0, '零': 0, '一': 1, '二': 2, '三': 3, '四': 4, '五': 5, '六': 6, '七': 7, '八': 8, '九': 9 };
  function kanjiToNum(s) {
    return s.replace(/[〇零一二三四五六七八九十百千]+/g, (k) => {
      let total = 0, cur = 0;
      for (const ch of k) {
        if (ch in KANJI) cur = cur * 10 + KANJI[ch];
        else {
          const unit = ch === '十' ? 10 : ch === '百' ? 100 : 1000;
          total += (cur || 1) * unit; cur = 0;
        }
      }
      return String(total + cur);
    });
  }
  function normalize(t) {
    t = t.replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xFEE0));
    t = kanjiToNum(t);
    return t
      .replace(/たす|足す|プラス|＋/g, '+')
      .replace(/ひく|引く|マイナス|－|ー(?=\d)/g, '-')
      .replace(/かける|掛ける|×|＊/g, '*')
      .replace(/わる|割る|÷|／/g, '/')
      .replace(/\s+/g, '');
  }
  function calc(t) {
    const m = normalize(t).match(/\d+(?:\.\d+)?(?:[+\-*/]\d+(?:\.\d+)?)+/);
    if (!m) return null;
    const v = Function('"use strict";return (' + m[0] + ')')();
    if (!isFinite(v)) return null;
    const shown = m[0].replace(/\*/g, '×').replace(/\//g, '÷');
    return { expr: shown, value: Math.round(v * 1e6) / 1e6 };
  }
  function pad(n) { return String(n).padStart(2, '0'); }

  window.hayatoBrain = function (text) {
    const t = text || '';
    const now = new Date();
    if (/何時|なんじ|時間|時刻/.test(t)) {
      return `結論から報告します。現在の時刻は、${now.getHours()}時${pad(now.getMinutes())}分です。確からしさは100%です。`;
    }
    if (/何日|なんにち|日付|今日|曜日/.test(t)) {
      const w = '日月火水木金土'[now.getDay()];
      return `結論から報告します。今日は${now.getMonth() + 1}月${now.getDate()}日、${w}曜日です。確からしさは100%です。`;
    }
    const c = calc(t);
    if (c) return `計算結果を報告します。${c.expr}は、${c.value}です。確からしさは100%です。`;
    if (/名前|だれ|誰/.test(t)) return 'ハヤトです。ヤマダさん専属の分析AIです。';
    if (/おはよう/.test(t)) return 'おはようございます、ヤマダさん。本日の任務をどうぞ。';
    if (/こんにちは|こんばんは|やあ|ハヤト/.test(t)) return 'はい、ヤマダさん。ハヤトです。任務をどうぞ。';
    if (/ありがとう|サンキュー/.test(t)) return '了解。またいつでも呼んでください。';
    return '了解。ただし現在、分析用の頭脳が未接続です。その質問への答えは、不明です。';
  };
})();
