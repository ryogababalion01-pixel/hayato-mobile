// ハヤトの中継サーバー（Cloudflare Workers 用・あとで使う）
// スマホ → この中継 → Claude API。AIの鍵はここ（Cloudflareの秘密の設定）にだけ置く。
// 設定するもの：ANTHROPIC_API_KEY（秘密）、ALLOW_ORIGIN（スマホ版のURL）、SYSTEM_PROMPT（hayato_prompt.md の中身）

export default {
  async fetch(request, env) {
    const cors = {
      'Access-Control-Allow-Origin': env.ALLOW_ORIGIN,
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    };
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (request.method !== 'POST') return new Response('POST only', { status: 405, headers: cors });
    // 自分のスマホ版以外からの利用を断る（他人に鍵を使われないため）
    if (request.headers.get('Origin') !== env.ALLOW_ORIGIN) return new Response('forbidden', { status: 403, headers: cors });

    const { messages } = await request.json();
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json'
      },
      body: JSON.stringify({
        model: 'claude-haiku-5-5',      // 安いモデル。声で話すので返事は短く
        max_tokens: 400,
        system: env.SYSTEM_PROMPT + '\n\n# 声で話す時\n- 返事は2〜3文で短く。記号や箇条書きは使わない。',
        messages: (messages || []).slice(-10)
      })
    });
    const data = await res.json();
    const text = (data.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
    return new Response(JSON.stringify(res.ok ? { text } : { error: data.error?.message || 'error' }), {
      status: res.ok ? 200 : 502,
      headers: { ...cors, 'Content-Type': 'application/json' }
    });
  }
};
