// ӘРЕКЕТ | Сабақтары — курс боты (Cloudflare Worker + Durable Object қойма)
import { DurableObject } from 'cloudflare:workers';

// Барлық дерек бір жерде, ретімен сақталады (KV сияқты кешігу жоқ)
export class Store extends DurableObject {
  async get(k) {
    const v = await this.ctx.storage.get(k);
    return v === undefined ? null : v;
  }
  async put(k, v) {
    await this.ctx.storage.put(k, v);
  }
  async del(k) {
    await this.ctx.storage.delete(k);
  }
  async list(prefix) {
    return [...(await this.ctx.storage.list({ prefix })).values()];
  }
  // Сабақты атомарлы қосу
  async addLesson(lesson) {
    const lessons = (await this.ctx.storage.get('lessons')) || [];
    const i = lessons.findIndex((l) => l.f === lesson.f);
    if (i >= 0) return { dup: true, no: i + 1 };
    lessons.push(lesson);
    await this.ctx.storage.put('lessons', lessons);
    return { no: lessons.length, t: lesson.t };
  }
  // Ескі KV-дан бір рет көшіру
  async migrate(items) {
    if (await this.ctx.storage.get('_migrated')) return;
    for (const [k, v] of items) if ((await this.ctx.storage.get(k)) === undefined) await this.ctx.storage.put(k, v);
    await this.ctx.storage.put('_migrated', true);
  }
}

const DAY = 86400000;

const STUDENT_KB = {
  keyboard: [
    [{ text: '📚 Сабақтар' }, { text: '📤 Тапсырма жіберу' }],
    [{ text: '📊 Прогресс' }, { text: '🎵 Материалдар' }],
  ],
  resize_keyboard: true,
  is_persistent: true,
};

const ADMIN_KB = {
  keyboard: [
    [{ text: '➕ Жаңа шәкірт' }, { text: '👥 Шәкірттер' }],
    [{ text: '📚 Сабақтар' }, { text: '🎵 Материалдар' }],
    [{ text: '❓ Көмек' }],
  ],
  resize_keyboard: true,
  is_persistent: true,
};

// ---------- көмекші функциялар ----------

async function tg(env, method, body) {
  const r = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  const j = await r.json();
  if (!j.ok) console.log(method, JSON.stringify(j));
  return j;
}

const send = (env, chat_id, text, extra = {}) =>
  tg(env, 'sendMessage', { chat_id, text, parse_mode: 'HTML', disable_web_page_preview: true, ...extra });

const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const db = (env) => env.STORE.get(env.STORE.idFromName('main'));
const kvGet = (env, k) => db(env).get(k);
const kvPut = (env, k, v) => db(env).put(k, v);

async function migrateFromKV(env) {
  if (!env.DB || (await db(env).get('_migrated'))) return;
  const items = [];
  let cursor;
  do {
    const r = await env.DB.list({ cursor });
    for (const k of r.keys) {
      const raw = await env.DB.get(k.name);
      if (raw === null) continue;
      let v = raw;
      if (k.name !== 'bot_token') { try { v = JSON.parse(raw); } catch {} }
      items.push([k.name, v]);
    }
    cursor = r.list_complete ? null : r.cursor;
  } while (cursor);
  await db(env).migrate(items);
}

const getCfg = async (env) => (await kvGet(env, 'cfg')) || {};
const getLessons = async (env) => (await kvGet(env, 'lessons')) || [];

async function hookSecret(env) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('areket:' + env.BOT_TOKEN));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 48);
}

function fullName(u) {
  return [u.first_name, u.last_name].filter(Boolean).join(' ') || 'Шәкірт';
}

function who(u) {
  return `<b>${esc(u.name)}</b>${u.un ? ' (@' + esc(u.un) + ')' : ''}`;
}

function titleOf(caption) {
  const line = (caption || '').split('\n').map((s) => s.trim()).find(Boolean) || 'Сабақ';
  return line.slice(0, 60);
}

function ago(ts) {
  if (!ts) return '—';
  const d = Math.floor((Date.now() - ts) / DAY);
  if (d <= 0) return 'бүгін';
  return `${d} күн бұрын`;
}

function bar(done, total) {
  if (!total) return '';
  const n = 10;
  const f = Math.round((Math.min(done, total) / total) * n);
  return '▓'.repeat(f) + '░'.repeat(n - f);
}

function randCode() {
  const a = 'abcdefghjkmnpqrstuvwxyz23456789';
  const b = crypto.getRandomValues(new Uint8Array(10));
  return [...b].map((x) => a[x % a.length]).join('');
}

async function certSig(env, id) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('cert:' + id + ':' + env.BOT_TOKEN));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 12);
}

function daysLeft(u) {
  if (!u.until) return null;
  return Math.ceil((u.until - Date.now()) / DAY);
}

// Мерзімі біткен шәкіртті жабу
async function expireIfNeeded(env, u) {
  if (!u || !u.active || !u.until || u.until > Date.now()) return false;
  u.active = false;
  await kvPut(env, 'u:' + u.id, u);
  const cfg = await getCfg(env);
  if (cfg.group) {
    await tg(env, 'banChatMember', { chat_id: cfg.group, user_id: u.id });
    await tg(env, 'unbanChatMember', { chat_id: cfg.group, user_id: u.id, only_if_banned: true });
  }
  await send(env, u.id, '⌛️ Курсқа доступ мерзімі бітті. Ұзарту үшін төмендегі батырманы бас:', {
    reply_markup: { inline_keyboard: [[{ text: '🙋 Доступты ұзартуды сұрау', callback_data: 'REQ' }]] },
  });
  if (cfg.owner) await send(env, cfg.owner, `⌛️ ${who(u)} — доступ мерзімі бітті, боттан және топтан шығарылды.
Ұзарту: «👥 Шәкірттер» → ➕30.`);
  return true;
}

async function sendCert(env, u) {
  const cfg = await getCfg(env);
  if (!cfg.origin) return;
  u.cert = u.cert || Date.now();
  await kvPut(env, 'u:' + u.id, u);
  const link = `${cfg.origin}/cert/${u.id}-${await certSig(env, u.id)}`;
  await send(env, u.id, `🎓 <b>Құттықтаймыз, ${esc(u.name)}!</b>

Сен ӘРЕКЕТ | Мобилография курсын толық аяқтадың. Міне сенің сертификатың 👇
(Ашып, скриншот жасап сақтап ал немесе сторисқа сал 🔥)`, {
    reply_markup: { inline_keyboard: [[{ text: '🎓 Сертификатты ашу', url: link }]] },
  });
  if (cfg.owner) await send(env, cfg.owner, `🎓 ${who(u)} курсты толық бітірді, сертификат жіберілді.`);
}

function mediaOf(msg) {
  if (msg.video) return { type: 'video', f: msg.video.file_id };
  if (msg.document) return { type: 'document', f: msg.document.file_id };
  if (msg.animation) return { type: 'animation', f: msg.animation.file_id };
  return null;
}

async function sendLesson(env, chat_id, lesson, no) {
  const method = { video: 'sendVideo', document: 'sendDocument', animation: 'sendAnimation' }[lesson.type];
  const body = { chat_id, protect_content: true };
  body[lesson.type] = lesson.f;
  if (lesson.cap) body.caption = lesson.cap;
  if (lesson.ent) body.caption_entities = lesson.ent;
  const r = await tg(env, method, body);
  if (!r.ok) await send(env, chat_id, `⚠️ ${no}-сабақты жіберу мүмкін болмады. Админге хабарласыңыз.`);
}

async function listUsers(env) {
  return db(env).list('u:');
}

// ---------- сабақ қосу ----------

async function addLesson(env, msg, media) {
  const lesson = { ...media, cap: msg.caption || '', t: titleOf(msg.caption) };
  if (msg.caption_entities) lesson.ent = msg.caption_entities;
  const res = await db(env).addLesson(lesson);
  if (res.dup) return res;
  const no = res.no;
  // барлық сабақты бітіріп, жаңасын күтіп отырғандарға хабар
  const users = await listUsers(env);
  for (const u of users) {
    if (u.active && u.done === no - 1) {
      await send(env, u.id, `🔥 Жаңа сабақ шықты!\n\n<b>${no}-сабақ:</b> ${esc(lesson.t)}`, {
        reply_markup: { inline_keyboard: [[{ text: `▶️ ${no}-сабақты ашу`, callback_data: `L:${no}` }]] },
      });
    }
  }
  return { no, t: lesson.t };
}

// ---------- шәкірт қосу ----------

async function activateStudent(env, from) {
  const key = 'u:' + from.id;
  let u = await kvGet(env, key);
  if (!u) u = { id: from.id, done: 0, joined: Date.now() };
  u.name = fullName(from);
  u.un = from.username || '';
  u.active = true;
  u.last = Date.now();
  u.rem = 0;
  const cfg = await getCfg(env);
  u.until = cfg.days ? Date.now() + cfg.days * DAY : null;
  u.warned = false;
  await kvPut(env, key, u);

  await send(
    env,
    from.id,
    `🎬 <b>ӘРЕКЕТ | Мобилография</b> курсына қош келдің, ${esc(u.name)}!\n\n` +
      `Қалай өтеміз:\n` +
      `1. «📚 Сабақтар» батырмасынан сабақты аш.\n` +
      `2. Тапсырманы орында да, жұмысыңды осы ботқа жібер.\n` +
      `3. Жібергеннен кейін келесі сабақ бірден ашылады ✅\n\n` +
      `Жұмысың топтағы «Чат» бөліміне түседі — сол жерде талқылаймыз.` +
      (u.until ? `\n\n⏳ Доступ мерзімі: ${cfg.days} күн.` : ''),
    { reply_markup: STUDENT_KB }
  );

  if (cfg.group) {
    const r = await tg(env, 'createChatInviteLink', {
      chat_id: cfg.group,
      member_limit: 1,
      name: u.name.slice(0, 32),
    });
    if (r.ok) {
      await send(env, from.id, '👥 Курс тобына кір (сілтеме тек саған, бір рет жұмыс істейді):', {
        reply_markup: { inline_keyboard: [[{ text: 'Топқа кіру', url: r.result.invite_link }]] },
      });
    }
  }
  return u;
}

// ---------- шәкірт ----------

async function showLessons(env, chat_id, done, isAdmin) {
  const lessons = await getLessons(env);
  if (!lessons.length) return send(env, chat_id, 'Әзірге сабақ жоқ. Жақында қосылады 🙌');
  const rows = lessons.map((l, i) => {
    const no = i + 1;
    let icon = '🔒';
    if (isAdmin || no <= done) icon = '✅';
    if (!isAdmin && no === done + 1) icon = '▶️';
    return [{ text: `${icon} ${no}. ${l.t}`.slice(0, 64), callback_data: `L:${no}` }];
  });
  return send(env, chat_id, '📚 <b>Сабақтар</b>\n\n✅ — өтілді   ▶️ — қазіргі   🔒 — жабық', {
    reply_markup: { inline_keyboard: rows },
  });
}

async function showProgress(env, u) {
  const lessons = await getLessons(env);
  const total = lessons.length;
  let next;
  if (u.done >= total) next = 'Барлық сабақ өтілді 🎉 Жаңа сабақ шыққанда хабар береміз.';
  else next = `Келесі қадам: <b>${u.done + 1}-сабақ</b> — ${esc(lessons[u.done].t)}\nКөріп, тапсырмасын жібер.`;
  const dl = daysLeft(u);
  return send(env, u.id, `📊 <b>Прогресс</b>\n\n${bar(u.done, total)}  ${Math.min(u.done, total)}/${total}\n\n${next}` + (dl !== null ? `\n\n⏳ Доступқа ${dl} күн қалды.` : ''));
}

async function showMaterials(env, chat_id, isAdmin) {
  const cfg = await getCfg(env);
  if (!cfg.materials) {
    return send(
      env,
      chat_id,
      isAdmin
        ? '🎵 Материалдар сілтемесі әлі қойылмаған.\n\nҚою үшін былай жазыңыз:\n<code>/materials https://t.me/+...</code>'
        : '🎵 Материалдар жақында қосылады.'
    );
  }
  return send(env, chat_id, '🎵 Дыбыстар, футаждар, шрифттар:' + (isAdmin ? `\n${esc(cfg.materials)}\n\nӨзгерту: <code>/materials жаңа_сілтеме</code>` : ''), {
    reply_markup: { inline_keyboard: [[{ text: '🎵 Материалдарды ашу', url: cfg.materials }]] },
  });
}

function isSubmission(msg) {
  return !!(msg.video || msg.photo || msg.document || msg.video_note || msg.animation || msg.audio || msg.voice);
}

async function submitTask(env, u, msg) {
  const lessons = await getLessons(env);
  const total = lessons.length;
  if (u.done >= total) {
    return send(env, u.id, 'Барлық сабақтың тапсырмасы қабылданған 🎉 Жаңа сабақ шыққанда хабар береміз.');
  }
  const no = u.done + 1;
  const cfg = await getCfg(env);
  if (cfg.group) {
    const head = await send(env, cfg.group, `📥 ${who(u)}\n<b>${no}-сабақ</b> тапсырмасы — ${esc(lessons[no - 1].t)}`, {
      message_thread_id: cfg.thread || undefined,
      reply_markup: { inline_keyboard: [[{ text: '💬 Жеке пікір жазу', callback_data: `FB:${u.id}:${no}` }]] },
    });
    await tg(env, 'copyMessage', {
      chat_id: cfg.group,
      from_chat_id: msg.chat.id,
      message_id: msg.message_id,
      message_thread_id: cfg.thread || undefined,
      reply_parameters: head.ok ? { message_id: head.result.message_id, allow_sending_without_reply: true } : undefined,
    });
  } else if (cfg.owner) {
    await send(env, cfg.owner, `📥 ${who(u)} — <b>${no}-сабақ</b> тапсырмасы\n(Чат темасы әлі қосылмаған: топтың «Чат» темасында /setchat деп жазыңыз)`);
    await tg(env, 'copyMessage', { chat_id: cfg.owner, from_chat_id: msg.chat.id, message_id: msg.message_id });
  }

  u.done = no;
  u.await = false;
  u.last = Date.now();
  u.rem = 0;
  await kvPut(env, 'u:' + u.id, u);

  if (no < total) {
    return send(env, u.id, `✅ ${no}-сабақтың тапсырмасы қабылданды және чатқа жіберілді!\n\n🔓 <b>${no + 1}-сабақ ашылды:</b> ${esc(lessons[no].t)}`, {
      reply_markup: { inline_keyboard: [[{ text: `▶️ ${no + 1}-сабақты ашу`, callback_data: `L:${no + 1}` }]] },
    });
  }
  if (cfg.finished) {
    await send(env, u.id, `✅ ${no}-сабақтың тапсырмасы қабылданды!`);
    return sendCert(env, u);
  }
  return send(env, u.id, `✅ ${no}-сабақтың тапсырмасы қабылданды!\n\n🎉 Қазір шыққан сабақтардың бәрін өттің. Жаңа сабақ шыққанда бот өзі хабар береді.`);
}

async function studentMessage(env, msg) {
  const from = msg.from;
  const text = (msg.text || '').trim();
  let u = await kvGet(env, 'u:' + from.id);

  if (text.startsWith('/start')) {
    if (u && u.active) return send(env, from.id, 'Қайта қош келдің! 👋', { reply_markup: STUDENT_KB });
    const code = text.split(/\s+/)[1];
    if (code) {
      const inv = await kvGet(env, 'inv:' + code);
      if (inv && !inv.usedBy) {
        inv.usedBy = from.id;
        inv.usedAt = Date.now();
        await kvPut(env, 'inv:' + code, inv);
        u = await activateStudent(env, from);
        const cfg = await getCfg(env);
        if (cfg.owner) await send(env, cfg.owner, `🆕 Жаңа шәкірт кірді: ${who(u)}`);
        return;
      }
      return send(env, from.id, '⛔️ Бұл сілтеме жарамсыз немесе оны басқа адам қолданып қойған.\n\nДоступ сұрау үшін төмендегі батырманы бас:', {
        reply_markup: { inline_keyboard: [[{ text: '🙋 Доступ сұрау', callback_data: 'REQ' }]] },
      });
    }
  }

  if (u && (await expireIfNeeded(env, u))) return;
  if (!u || !u.active) {
    return send(env, from.id, '🔒 Бұл — <b>ӘРЕКЕТ | Мобилография</b> курсының жабық боты.\n\nКіру үшін доступ сұра:', {
      reply_markup: { inline_keyboard: [[{ text: '🙋 Доступ сұрау', callback_data: 'REQ' }]] },
    });
  }

  if (text === '📚 Сабақтар' || text === '/lessons') return showLessons(env, u.id, u.done, false);
  if (text === '📊 Прогресс') return showProgress(env, u);
  if (text === '🎵 Материалдар') return showMaterials(env, u.id, false);
  if (text === '📤 Тапсырма жіберу') {
    const lessons = await getLessons(env);
    if (u.done >= lessons.length) return send(env, u.id, 'Барлық тапсырма қабылданған 🎉');
    u.await = true;
    await kvPut(env, 'u:' + u.id, u);
    return send(env, u.id, `📤 <b>${u.done + 1}-сабақтың</b> тапсырмасын осы жерге жібер:\nвидео, фото, файл немесе сілтеме 👇`);
  }

  if (isSubmission(msg) || (text && (u.await || /https?:\/\//.test(text)))) {
    return submitTask(env, u, msg);
  }

  return send(env, u.id, 'Төмендегі батырмаларды қолдан 👇\nТапсырма жіберу үшін — «📤 Тапсырма жіберу».', { reply_markup: STUDENT_KB });
}

// ---------- админ ----------

const ADMIN_HELP =
  `❓ <b>Ботты басқару</b>\n\n` +
  `<b>Жаңа шәкірт</b> — «➕ Жаңа шәкірт» басыңыз. Бот бір реттік сілтеме береді, соны шәкіртке жіберіңіз. Сілтемені бір ғана адам қолдана алады.\n` +
  `Шәкірт өзі «Доступ сұрау» басса — сізге ✅/❌ батырмалары келеді.\n\n` +
  `<b>Жаңа сабақ</b> — видеоны «ӘРЕКЕТ қойма» каналына салыңыз (бот сол жерде админ болса, өзі қосады) немесе видеоны осы ботқа жіберіңіз/пересылка жасаңыз. Видеоның жазуының бірінші жолы — сабақтың аты.\n\n` +
  `<b>Тапсырмалар қайда түседі</b> — топтың «Чат» темасында <code>/setchat</code> деп жазыңыз (бот топта админ болуы керек).\n\n` +
  `<b>Материалдар</b> — <code>/materials https://t.me/+...</code>\n\n` +
  `<b>Шәкіртті өшіру / мерзімін ұзарту</b> — «👥 Шәкірттер» → ❌ немесе ➕30.\n\n` +
  `<b>Тапсырмаға пікір</b> — чаттағы тапсырманың астындағы «💬 Жеке пікір жазу» басыңыз, сосын ботқа мәтін/голос/видео жіберіңіз — шәкіртке жеке барады.\n\n` +
  `<b>Доступ мерзімі</b> — <code>/srok 30</code> (жаңа шәкірттерге 30 күн). Шектеусіз: <code>/srok 0</code>\n\n` +
  `<b>Сертификат</b> — курстың барлық сабағы шығып болғанда <code>/finish</code> жазыңыз. Бәрін бітіргендерге сертификат барады. Қайта ашу: <code>/unfinish</code>`;

async function adminMessage(env, msg, cfg) {
  const text = (msg.text || '').trim();
  const me = msg.from.id;

  // Пікір жазу режимі
  if (cfg.fb) {
    if (text === '/cancel') {
      delete cfg.fb;
      await kvPut(env, 'cfg', cfg);
      return send(env, me, 'Пікір жазу тоқтатылды.', { reply_markup: ADMIN_KB });
    }
    const isMenu = ADMIN_KB.keyboard.flat().some((b) => b.text === text) || text.startsWith('/');
    if (!isMenu) {
      const { to, no } = cfg.fb;
      delete cfg.fb;
      await kvPut(env, 'cfg', cfg);
      await send(env, to, `💬 <b>Ментордан пікір</b> (${no}-сабақ тапсырмасы):`);
      const r = await tg(env, 'copyMessage', { chat_id: to, from_chat_id: me, message_id: msg.message_id });
      return send(env, me, r.ok ? '✅ Пікір шәкіртке жіберілді.' : '⚠️ Жіберу мүмкін болмады (шәкірт ботты бұғаттаған болуы мүмкін).');
    }
  }

  if (text.startsWith('/srok')) {
    const n = parseInt(text.split(/\s+/)[1], 10);
    if (isNaN(n) || n < 0) return send(env, me, 'Былай жазыңыз: <code>/srok 30</code> (күн саны) немесе <code>/srok 0</code> (шектеусіз)');
    cfg.days = n;
    await kvPut(env, 'cfg', cfg);
    return send(env, me, n ? `✅ Енді жаңа шәкірттерге доступ <b>${n} күнге</b> беріледі.` : '✅ Доступ мерзімі — шектеусіз.');
  }

  if (text === '/finish' || text === '/unfinish') {
    cfg.finished = text === '/finish';
    await kvPut(env, 'cfg', cfg);
    if (!cfg.finished) return send(env, me, '✅ Курс қайта «жалғасып жатыр» күйінде. Сертификат әзірге берілмейді.');
    const lessons = await getLessons(env);
    const users = (await listUsers(env)).filter((u) => u.active && u.done >= lessons.length && lessons.length);
    for (const u of users) await sendCert(env, u);
    return send(env, me, `🎓 Курс аяқталды деп белгіленді. Сертификат жіберілгені: ${users.length}.`);
  }

  const media = mediaOf(msg);
  if (media) {
    const r = await addLesson(env, msg, media);
    if (r.dup) return send(env, me, `ℹ️ Бұл видео бұрыннан бар — ${r.no}-сабақ.`);
    return send(env, me, `✅ <b>${r.no}-сабақ қосылды:</b> ${esc(r.t)}`);
  }

  if (text.startsWith('/start') || text === '🏠 Мәзір') {
    return send(env, me, '👑 Сіз — боттың иесісіз (админ).\n\n' + ADMIN_HELP, { reply_markup: ADMIN_KB });
  }
  if (text === '❓ Көмек' || text === '/help') return send(env, me, ADMIN_HELP, { reply_markup: ADMIN_KB });

  if (text === '➕ Жаңа шәкірт') {
    const code = randCode();
    await kvPut(env, 'inv:' + code, { by: me, at: Date.now() });
    const link = `https://t.me/${cfg.botname}?start=${code}`;
    await send(env, me, '🔗 Бір реттік сілтеме дайын. Осы хабарды шәкіртке пересылка жасаңыз 👇');
    return send(env, me, `ӘРЕКЕТ | Мобилография курсына кіру сілтемесі (тек саған, бір рет жұмыс істейді):\n${link}`);
  }

  if (text === '📚 Сабақтар') {
    const lessons = await getLessons(env);
    if (!lessons.length) return send(env, me, 'Сабақ әлі жоқ. Видеоны осы ботқа жіберіңіз немесе пересылка жасаңыз.');
    const rows = lessons.map((l, i) => [
      { text: `▶️ ${i + 1}. ${l.t}`.slice(0, 50), callback_data: `L:${i + 1}` },
      { text: '🗑', callback_data: `DL:${i + 1}` },
    ]);
    return send(env, me, `📚 <b>Сабақтар: ${lessons.length}</b>\n\n▶️ — көру,  🗑 — өшіру`, { reply_markup: { inline_keyboard: rows } });
  }

  if (text === '👥 Шәкірттер' || text === '📊 Статистика') {
    const lessons = await getLessons(env);
    const users = (await listUsers(env)).filter((u) => u.active).sort((a, b) => b.done - a.done);
    if (!users.length) return send(env, me, '👥 Әзірге шәкірт жоқ. «➕ Жаңа шәкірт» басыңыз.');
    const lines = users.map((u, i) => {
      const dl = daysLeft(u);
      return `${i + 1}. ${who(u)} — ${Math.min(u.done, lessons.length)}/${lessons.length}, соңғы әрекет: ${ago(u.last)}` + (dl !== null ? `, ⏳ ${dl} күн` : '');
    });
    const stuck = users.filter((u) => u.done < lessons.length && Date.now() - (u.last || 0) > 2 * DAY).length;
    const rows = users.map((u) => [
      { text: `❌ ${u.name}`.slice(0, 30), callback_data: `RM:${u.id}` },
      { text: '➕30 күн', callback_data: `EX:${u.id}` },
    ]);
    return send(
      env,
      me,
      `👥 <b>Шәкірттер: ${users.length}</b>\n` + (stuck ? `⏳ 2 күннен көп тоқтап тұрғаны: ${stuck}\n` : '') + `\n` + lines.join('\n') + `\n\n❌ — курстан шығару,  ➕30 — доступты 30 күнге ұзарту`,
      { reply_markup: { inline_keyboard: rows } }
    );
  }

  if (text === '🎵 Материалдар') return showMaterials(env, me, true);
  if (text.startsWith('/materials')) {
    const link = text.split(/\s+/)[1];
    if (!link || !/^https?:\/\//.test(link)) return send(env, me, 'Былай жазыңыз:\n<code>/materials https://t.me/+...</code>');
    cfg.materials = link;
    await kvPut(env, 'cfg', cfg);
    return send(env, me, '✅ Материалдар сілтемесі сақталды.');
  }

  return send(env, me, 'Төмендегі батырмаларды қолданыңыз 👇', { reply_markup: ADMIN_KB });
}

// ---------- батырмалар ----------

async function onCallback(env, cq) {
  const data = cq.data || '';
  const from = cq.from;
  const cfg = await getCfg(env);
  const isAdmin = from.id === cfg.owner;
  const answer = (text, alert = false) => tg(env, 'answerCallbackQuery', { callback_query_id: cq.id, text, show_alert: alert });

  if (data.startsWith('L:')) {
    const no = +data.slice(2);
    const lessons = await getLessons(env);
    const lesson = lessons[no - 1];
    if (!lesson) return answer('Сабақ табылмады');
    if (!isAdmin) {
      const u = await kvGet(env, 'u:' + from.id);
      if (u && (await expireIfNeeded(env, u))) return answer('⌛️ Доступ мерзімі бітті', true);
      if (!u || !u.active) return answer('🔒 Доступ жоқ', true);
      if (no > u.done + 1) return answer(`🔒 Алдымен ${u.done + 1}-сабақтың тапсырмасын жібер`, true);
      await answer();
      await sendLesson(env, from.id, lesson, no);
      if (no === u.done + 1) {
        u.await = true;
        await kvPut(env, 'u:' + u.id, u);
        await send(env, from.id, `👆 Сабақты көріп болған соң тапсырманы орында да, жұмысыңды <b>осы чатқа жібер</b>.\nЖібергеннен кейін ${no + 1 <= lessons.length ? `${no + 1}-сабақ` : 'келесі сабақ'} ашылады.`);
      }
      return;
    }
    await answer();
    return sendLesson(env, from.id, lesson, no);
  }

  if (data === 'REQ') {
    if (!cfg.owner) return answer('Бот әлі бапталмаған', true);
    const u = await kvGet(env, 'u:' + from.id);
    if (u && u.active) return answer('Сізде доступ бар ✅', true);
    const reqKey = 'req:' + from.id;
    if (await kvGet(env, reqKey)) return answer('Сұраныс жіберілген, күтіңіз ⏳', true);
    await kvPut(env, reqKey, { at: Date.now() });
    const name = fullName(from);
    await send(env, cfg.owner, `🙋 Доступ сұрап тұр: <b>${esc(name)}</b>${from.username ? ' (@' + esc(from.username) + ')' : ''}`, {
      reply_markup: { inline_keyboard: [[{ text: '✅ Қабылдау', callback_data: `OK:${from.id}` }, { text: '❌ Бас тарту', callback_data: `NO:${from.id}` }]] },
    });
    await kvPut(env, 'pend:' + from.id, { id: from.id, first_name: from.first_name, last_name: from.last_name, username: from.username });
    await answer('Сұраныс жіберілді ✅');
    return send(env, from.id, '⏳ Сұраныс жіберілді. Админ растағанда бот хабар береді.');
  }

  if (!isAdmin) return answer();

  if (data.startsWith('OK:') || data.startsWith('NO:')) {
    const id = data.slice(3);
    const p = await kvGet(env, 'pend:' + id);
    await db(env).del('req:' + id);
    if (!p) return answer('Сұраныс табылмады');
    await db(env).del('pend:' + id);
    const ok = data.startsWith('OK:');
    if (ok) await activateStudent(env, p);
    else await send(env, +id, 'Өкінішке қарай, сұраныс қабылданбады.');
    await tg(env, 'editMessageText', {
      chat_id: cq.message.chat.id,
      message_id: cq.message.message_id,
      text: `${ok ? '✅ Қабылданды' : '❌ Бас тартылды'}: ${fullName(p)}`,
    });
    return answer();
  }

  if (data.startsWith('FB:')) {
    const [, id, no] = data.split(':');
    const u = await kvGet(env, 'u:' + id);
    if (!u) return answer('Шәкірт табылмады');
    cfg.fb = { to: +id, no: +no };
    await kvPut(env, 'cfg', cfg);
    await send(env, from.id, `✍️ ${who(u)} — ${no}-сабақ бойынша пікіріңізді осы жерге жіберіңіз (мәтін, голос немесе видео).\nБас тарту: /cancel`);
    return answer('Ботқа өтіп, пікір жазыңыз ✍️', true);
  }

  if (data.startsWith('EX:')) {
    const id = data.slice(3);
    const u = await kvGet(env, 'u:' + id);
    if (!u) return answer('Табылмады');
    const wasActive = u.active;
    u.until = Math.max(u.until || Date.now(), Date.now()) + 30 * DAY;
    u.active = true;
    u.warned = false;
    await kvPut(env, 'u:' + id, u);
    await send(env, u.id, `✅ Доступ ұзартылды! Енді ${daysLeft(u)} күн бар.`, { reply_markup: STUDENT_KB });
    if (!wasActive && cfg.group) {
      const r = await tg(env, 'createChatInviteLink', { chat_id: cfg.group, member_limit: 1, name: u.name.slice(0, 32) });
      if (r.ok) await send(env, u.id, '👥 Топқа қайта кіру:', { reply_markup: { inline_keyboard: [[{ text: 'Топқа кіру', url: r.result.invite_link }]] } });
    }
    return answer(`✅ ${u.name}: ${daysLeft(u)} күн`, true);
  }

  if (data.startsWith('DL:')) {
    const no = +data.slice(3);
    const lessons = await getLessons(env);
    if (!lessons[no - 1]) return answer('Табылмады');
    await answer();
    return send(env, from.id, `🗑 <b>${no}-сабақты</b> өшіреміз бе?\n${esc(lessons[no - 1].t)}`, {
      reply_markup: { inline_keyboard: [[{ text: 'Иә, өшіру', callback_data: `DLY:${no}` }, { text: 'Жоқ', callback_data: 'X' }]] },
    });
  }
  if (data.startsWith('DLY:')) {
    const no = +data.slice(4);
    const lessons = await getLessons(env);
    if (!lessons[no - 1]) return answer('Табылмады');
    const [gone] = lessons.splice(no - 1, 1);
    await kvPut(env, 'lessons', lessons);
    await tg(env, 'editMessageText', { chat_id: from.id, message_id: cq.message.message_id, text: `🗑 Өшірілді: ${gone.t}` });
    return answer();
  }

  if (data.startsWith('RM:')) {
    const id = data.slice(3);
    const u = await kvGet(env, 'u:' + id);
    if (!u) return answer('Табылмады');
    await answer();
    return send(env, from.id, `❌ ${who(u)} шәкіртті курстан шығарамыз ба?\n(Боттан доступ жабылады және топтан шығарылады)`, {
      reply_markup: { inline_keyboard: [[{ text: 'Иә, шығару', callback_data: `RMY:${id}` }, { text: 'Жоқ', callback_data: 'X' }]] },
    });
  }
  if (data.startsWith('RMY:')) {
    const id = data.slice(4);
    const u = await kvGet(env, 'u:' + id);
    if (!u) return answer('Табылмады');
    u.active = false;
    await kvPut(env, 'u:' + id, u);
    if (cfg.group) {
      await tg(env, 'banChatMember', { chat_id: cfg.group, user_id: +id });
      await tg(env, 'unbanChatMember', { chat_id: cfg.group, user_id: +id, only_if_banned: true });
    }
    await tg(env, 'editMessageText', { chat_id: from.id, message_id: cq.message.message_id, text: `✅ Шығарылды: ${u.name}` });
    return answer();
  }

  if (data === 'X') {
    await tg(env, 'deleteMessage', { chat_id: from.id, message_id: cq.message.message_id });
    return answer();
  }
  return answer();
}

// ---------- негізгі өңдеуші ----------

async function handle(env, upd) {
  // Бот каналға/топқа админ болып қосылды
  if (upd.my_chat_member) {
    const m = upd.my_chat_member;
    const cfg = await getCfg(env);
    if (m.from.id === cfg.owner && m.chat.type === 'channel' && m.new_chat_member.status === 'administrator') {
      cfg.store = m.chat.id;
      await kvPut(env, 'cfg', cfg);
      await send(env, cfg.owner, `✅ Бот «${esc(m.chat.title)}» каналына қосылды. Енді сол жерге салған видео автоматты түрде жаңа сабақ болады.`);
    }
    return;
  }

  // Қоймаға жаңа видео салынды
  if (upd.channel_post) {
    const p = upd.channel_post;
    const cfg = await getCfg(env);
    const media = mediaOf(p);
    if (cfg.store && p.chat.id === cfg.store && media) {
      const r = await addLesson(env, p, media);
      if (!r.dup && cfg.owner) await send(env, cfg.owner, `✅ Қоймадан <b>${r.no}-сабақ қосылды:</b> ${esc(r.t)}`);
    }
    return;
  }

  if (upd.callback_query) return onCallback(env, upd.callback_query);

  const msg = upd.message;
  if (!msg || !msg.from) return;
  const cfg = await getCfg(env);

  // Топтағы команда: /setchat
  if (msg.chat.type !== 'private') {
    if (/^\/setchat(@\w+)?$/.test((msg.text || '').trim()) && msg.from.id === cfg.owner) {
      cfg.group = msg.chat.id;
      cfg.thread = msg.is_topic_message ? msg.message_thread_id : null;
      await kvPut(env, 'cfg', cfg);
      await send(env, msg.chat.id, '✅ Тапсырмалар осы жерге түседі.', { message_thread_id: cfg.thread || undefined });
    }
    return;
  }

  // Ботқа бірінші /start жазған адам — иесі
  if (!cfg.owner && (msg.text || '').startsWith('/start')) {
    cfg.owner = msg.from.id;
    await kvPut(env, 'cfg', cfg);
  }

  if (msg.from.id === cfg.owner) return adminMessage(env, msg, cfg);
  return studentMessage(env, msg);
}

// ---------- еске салу (күн сайын) ----------

async function reminders(env) {
  const lessons = await getLessons(env);
  const users = await listUsers(env);
  for (const u of users) {
    if (await expireIfNeeded(env, u)) continue;
    const dl = daysLeft(u);
    if (u.active && dl !== null && dl <= 3 && !u.warned) {
      await send(env, u.id, `⏳ Курсқа доступтың бітуіне ${dl} күн қалды. Үлгеріп қал! 💪`);
      u.warned = true;
      await kvPut(env, 'u:' + u.id, u);
    }
    if (!u.active || u.done >= lessons.length) continue;
    if (Date.now() - (u.last || 0) < 2 * DAY) continue;
    if (Date.now() - (u.rem || 0) < 2 * DAY) continue;
    await send(env, u.id, `⏰ ${esc(u.name)}, сені күтіп тұрмыз!\n\n<b>${u.done + 1}-сабақ</b> — ${esc(lessons[u.done].t)}\nТапсырманы жіберсең, келесі сабақ ашылады 💪`, {
      reply_markup: { inline_keyboard: [[{ text: `▶️ ${u.done + 1}-сабақ`, callback_data: `L:${u.done + 1}` }]] },
    });
    u.rem = Date.now();
    await kvPut(env, 'u:' + u.id, u);
  }
}

function certPage(u) {
  const d = new Date(u.cert);
  const date = `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`;
  return `<!doctype html><html lang="kk"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Сертификат — ${esc(u.name)}</title>
<link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@500;900&family=Manrope:wght@400;600&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box;margin:0}
body{background:#0b0b0c;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:16px;font-family:Manrope,sans-serif;color:#f2efe9}
.c{width:min(100%,440px);aspect-ratio:9/16;position:relative;overflow:hidden;border-radius:22px;padding:34px 28px;display:flex;flex-direction:column;
background:radial-gradient(120% 70% at 50% 0%,#3a1010 0%,#140909 45%,#0b0b0c 100%);border:1px solid #ffffff1a}
.c:before{content:"";position:absolute;inset:12px;border:1px solid #e0302a55;border-radius:14px;pointer-events:none}
.logo{font-family:Montserrat;font-weight:900;letter-spacing:.18em;font-size:15px}
.logo b{color:#e0302a}
.sub{font-size:11px;letter-spacing:.3em;opacity:.55;margin-top:6px;text-transform:uppercase}
.mid{margin:auto 0;text-align:left}
.k{font-size:12px;letter-spacing:.35em;color:#e0302a;text-transform:uppercase}
h1{font-family:Montserrat;font-weight:900;font-size:clamp(30px,10vw,44px);line-height:1;margin:14px 0 26px;text-transform:uppercase}
.n{font-family:Montserrat;font-weight:500;font-size:clamp(22px,7vw,30px);line-height:1.15;border-bottom:1px solid #ffffff33;padding-bottom:14px}
.t{margin-top:16px;font-size:15px;line-height:1.5;opacity:.8}
.f{display:flex;justify-content:space-between;align-items:flex-end;font-size:12px;opacity:.75}
.f div b{display:block;font-size:14px;opacity:1;color:#f2efe9;margin-top:4px}
.dot{width:54px;height:54px;border-radius:50%;background:radial-gradient(circle at 35% 35%,#ff5a4f,#9d120d);box-shadow:0 0 40px #e0302a88}
</style></head><body><div class="c">
<div><div class="logo">ӘРЕКЕТ<b>.</b></div><div class="sub">Мобилография</div></div>
<div class="mid"><div class="k">Сертификат</div><h1>Курсты<br>аяқтады</h1>
<div class="n">${esc(u.name)}</div>
<div class="t">«ӘРЕКЕТ | Мобилография» курсының барлық сабағын өтіп, ${u.done} тапсырманы орындады.</div></div>
<div class="f"><div>Берілген күні<b>${date}</b></div><div class="dot"></div><div style="text-align:right">№<b>${String(u.id).slice(-6)}</b></div></div>
</div></body></html>`;
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    const html = (body) => new Response(`<meta name=viewport content="width=device-width"><body style="font:20px sans-serif;padding:24px">${body}</body>`, { headers: { 'content-type': 'text/html; charset=utf-8' } });

    await migrateFromKV(env);
    if (!env.BOT_TOKEN) env.BOT_TOKEN = await db(env).get('bot_token');

    // Токенді бір рет енгізу беті (токен қойылған соң жабылады)
    if (!env.BOT_TOKEN) {
      if (url.pathname === '/settoken' && req.method === 'POST') {
        const form = await req.formData();
        const t = String(form.get('t') || '').trim();
        if (!/^\d+:[\w-]{30,}$/.test(t)) return html('❌ Токен дұрыс емес. Ол <code>123456789:AAH...</code> сияқты болуы керек.<br><br><a href="/settoken">Қайта көру</a>');
        const r = await (await fetch(`https://api.telegram.org/bot${t}/getMe`)).json();
        if (!r.ok) return html('❌ Telegram бұл токенді қабылдамады. BotFather-дан қайта көшіріп көріңіз.<br><br><a href="/settoken">Қайта көру</a>');
        await db(env).put('bot_token', t);
        return Response.redirect(url.origin + '/setup', 302);
      }
      return html(`<h2>🎬 ӘРЕКЕТ боты</h2><p>BotFather берген токенді осы жерге қойыңыз:</p>
<form method="post" action="/settoken"><input name="t" autocomplete="off" placeholder="123456789:AAH..." style="width:100%;font-size:18px;padding:12px;border:1px solid #999;border-radius:10px">
<button style="margin-top:14px;width:100%;font-size:20px;padding:14px;border:0;border-radius:10px;background:#e0302a;color:#fff">Сақтау</button></form>`);
    }

    if (url.pathname === '/setup') {
      const me = await tg(env, 'getMe', {});
      if (!me.ok) return html('❌ Токен дұрыс емес. Cloudflare-де BOT_TOKEN-ді тексеріңіз.');
      const cfg = await getCfg(env);
      cfg.botname = me.result.username;
      cfg.origin = url.origin;
      await kvPut(env, 'cfg', cfg);
      const wh = await tg(env, 'setWebhook', {
        url: `${url.origin}/hook`,
        secret_token: await hookSecret(env),
        allowed_updates: ['message', 'callback_query', 'channel_post', 'my_chat_member'],
        max_connections: 1,
      });
      await tg(env, 'setMyCommands', { commands: [{ command: 'start', description: 'Бастау / мәзір' }] });
      await tg(env, 'setMyDescription', { description: 'ӘРЕКЕТ | Мобилография — жабық курс. Кіру тек доступ арқылы.' });
      return html(wh.ok ? `✅ Дайын! Енді Telegram-да @${me.result.username} ботына кіріп, <b>Start</b> басыңыз.` : '❌ Қате: ' + esc(JSON.stringify(wh)));
    }

    if (url.pathname.startsWith('/cert/')) {
      const [id, sig] = url.pathname.slice(6).split('-');
      const u = id && (await kvGet(env, 'u:' + id));
      if (!u || !u.cert || sig !== (await certSig(env, id))) return html('Сертификат табылмады.');
      return new Response(certPage(u), { headers: { 'content-type': 'text/html; charset=utf-8' } });
    }

    if (url.pathname === '/hook' && req.method === 'POST') {
      if (req.headers.get('X-Telegram-Bot-Api-Secret-Token') !== (await hookSecret(env))) return new Response('forbidden', { status: 403 });
      const upd = await req.json();
      try {
        await handle(env, upd);
      } catch (e) {
        console.log('ERR', e && e.stack);
      }
      return new Response('ok');
    }

    return html('🎬 ӘРЕКЕТ боты жұмыс істеп тұр.');
  },

  async scheduled(event, env, ctx) {
    await migrateFromKV(env);
    if (!env.BOT_TOKEN) env.BOT_TOKEN = await db(env).get('bot_token');
    if (!env.BOT_TOKEN) return;
    ctx.waitUntil(reminders(env));
  },
};
