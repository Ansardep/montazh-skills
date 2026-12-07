// ӘРЕКЕТ | Мобилография — топтағы көмекші бот
// Шәкірттер ботпен сөйлеспейді: бәрі топта. Сабақтар — «Сабақтар» темасында,
// тапсырмалар — «Чат»-та. Бот кіру сілтемелерін жасайды, тапсырма жібергендерді
// санайды, еске салады, статистика береді, мерзімі біткенді шығарады.
import { DurableObject } from 'cloudflare:workers';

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
  async addLesson(lesson) {
    const lessons = (await this.ctx.storage.get('lessons')) || [];
    const i = lessons.findIndex((l) => l.f === lesson.f);
    if (i >= 0) return { dup: true, no: i + 1 };
    lessons.push(lesson);
    await this.ctx.storage.put('lessons', lessons);
    return { no: lessons.length, t: lesson.t };
  }
  async patchLesson(i, patch) {
    const lessons = (await this.ctx.storage.get('lessons')) || [];
    if (!lessons[i]) return;
    Object.assign(lessons[i], patch);
    await this.ctx.storage.put('lessons', lessons);
  }
  async migrate(items) {
    if (await this.ctx.storage.get('_migrated')) return;
    for (const [k, v] of items) if ((await this.ctx.storage.get(k)) === undefined) await this.ctx.storage.put(k, v);
    await this.ctx.storage.put('_migrated', true);
  }
}

const DAY = 86400000;
const SAME_TASK_WINDOW = 30 * 60 * 1000; // 30 минут ішіндегі бірнеше файл — бір тапсырма

const ADMIN_KB = {
  keyboard: [
    [{ text: '➕ Жаңа шәкірт' }, { text: '🙋 Сұраныспен кіру' }],
    [{ text: '👥 Шәкірттер' }, { text: '📚 Сабақтар' }],
    [{ text: '❓ Көмек' }],
  ],
  resize_keyboard: true,
  is_persistent: true,
};

// ---------- көмекші ----------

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
const getCfg = async (env) => (await kvGet(env, 'cfg')) || {};
const getLessons = async (env) => (await kvGet(env, 'lessons')) || [];
const listUsers = (env) => db(env).list('u:');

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
      if (k.name !== 'bot_token') {
        try {
          v = JSON.parse(raw);
        } catch {}
      }
      items.push([k.name, v]);
    }
    cursor = r.list_complete ? null : r.cursor;
  } while (cursor);
  await db(env).migrate(items);
}

async function hexHash(s, n) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, n);
}
const hookSecret = (env) => hexHash('areket:' + env.BOT_TOKEN, 48);
const certSig = (env, id) => hexHash('cert:' + id + ':' + env.BOT_TOKEN, 12);

const fullName = (u) => [u.first_name, u.last_name].filter(Boolean).join(' ') || 'Шәкірт';
const who = (u) => `<b>${esc(u.name)}</b>${u.un ? ' (@' + esc(u.un) + ')' : ''}`;
const mention = (u) => (u.un ? '@' + esc(u.un) : `<a href="tg://user?id=${u.id}">${esc(u.name)}</a>`);

function titleOf(caption) {
  const line = (caption || '').split('\n').map((s) => s.trim()).find(Boolean) || 'Сабақ';
  return line.slice(0, 60);
}

function ago(ts) {
  if (!ts) return '—';
  const d = Math.floor((Date.now() - ts) / DAY);
  return d <= 0 ? 'бүгін' : `${d} күн бұрын`;
}

const daysLeft = (u) => (u.until ? Math.ceil((u.until - Date.now()) / DAY) : null);

function mediaOf(msg) {
  if (msg.video) return { type: 'video', f: msg.video.file_id };
  if (msg.document) return { type: 'document', f: msg.document.file_id };
  if (msg.animation) return { type: 'animation', f: msg.animation.file_id };
  return null;
}

const isWork = (msg) => !!(msg.video || msg.photo || msg.document || msg.video_note || msg.animation);

// Топтың «Чат» темасына жазу
function chatPlace(cfg) {
  return { chat_id: cfg.group, message_thread_id: cfg.chatThread || undefined };
}

async function kickFromGroup(env, cfg, userId) {
  if (!cfg.group) return;
  await tg(env, 'banChatMember', { chat_id: cfg.group, user_id: userId });
  await tg(env, 'unbanChatMember', { chat_id: cfg.group, user_id: userId, only_if_banned: true });
}

// ---------- шәкірттер ----------

async function ensureStudent(env, cfg, from) {
  const key = 'u:' + from.id;
  let u = await kvGet(env, key);
  if (!u) {
    // топ админдерін (менторларды) шәкірт деп санамаймыз
    let staff = from.id === cfg.owner;
    if (!staff && cfg.group) {
      const m = await tg(env, 'getChatMember', { chat_id: cfg.group, user_id: from.id });
      staff = m.ok && ['creator', 'administrator'].includes(m.result.status);
    }
    u = { id: from.id, done: 0, joined: Date.now(), staff, active: true };
    u.until = cfg.days ? Date.now() + cfg.days * DAY : null;
  }
  u.name = fullName(from);
  u.un = from.username || '';
  await kvPut(env, key, u);
  return u;
}

// Мерзімі біткенді топтан шығару
async function expireIfNeeded(env, cfg, u) {
  if (!u || !u.active || u.staff || !u.until || u.until > Date.now()) return false;
  u.active = false;
  await kvPut(env, 'u:' + u.id, u);
  await kickFromGroup(env, cfg, u.id);
  if (cfg.owner) await send(env, cfg.owner, `⌛️ ${who(u)} — доступ мерзімі бітті, топтан шығарылды.\nҚайта қосу: «➕ Жаңа шәкірт» сілтемесін жіберіңіз.`);
  return true;
}

async function sendCert(env, cfg, u) {
  if (!cfg.origin || !cfg.group) return;
  u.cert = u.cert || Date.now();
  await kvPut(env, 'u:' + u.id, u);
  const link = `${cfg.origin}/cert/${u.id}-${await certSig(env, u.id)}`;
  await send(env, cfg.group, `🎓 ${mention(u)} курсты толық аяқтады! Құттықтаймыз 🔥\nСертификатыңды ашып, сақтап ал 👇`, {
    ...chatPlace(cfg),
    chat_id: cfg.group,
    reply_markup: { inline_keyboard: [[{ text: '🎓 Сертификат', url: link }]] },
  });
}

// «Чат»-қа салынған жұмыс
async function onGroupWork(env, cfg, msg) {
  const u = await ensureStudent(env, cfg, msg.from);
  if (u.staff) return;
  if (await expireIfNeeded(env, cfg, u)) return;
  if (!u.active) return;

  const lessons = await getLessons(env);
  const now = Date.now();
  const sameTask = u.lastWork && now - u.lastWork < SAME_TASK_WINDOW;
  u.lastWork = now;
  u.last = now;
  u.rem = 0;

  if (!sameTask && u.done < lessons.length) {
    u.done += 1;
    await kvPut(env, 'u:' + u.id, u);
    await tg(env, 'setMessageReaction', {
      chat_id: msg.chat.id,
      message_id: msg.message_id,
      reaction: [{ type: 'emoji', emoji: '🔥' }],
    });
    if (cfg.owner) {
      await send(env, cfg.owner, `📥 ${who(u)} — <b>${u.done}-сабақ</b> тапсырмасын «Чат»-қа салды.`);
    }
    if (cfg.finished && u.done >= lessons.length) await sendCert(env, cfg, u);
    return;
  }
  await kvPut(env, 'u:' + u.id, u);
}

// ---------- сабақтар ----------

async function postLesson(env, cfg, lesson, i) {
  if (!cfg.group || !cfg.lessonThread) return false;
  const method = { video: 'sendVideo', document: 'sendDocument', animation: 'sendAnimation' }[lesson.type];
  const body = { chat_id: cfg.group, message_thread_id: cfg.lessonThread, protect_content: true };
  body[lesson.type] = lesson.f;
  if (lesson.cap) body.caption = lesson.cap;
  if (lesson.ent) body.caption_entities = lesson.ent;
  const r = await tg(env, method, body);
  if (r.ok) await db(env).patchLesson(i, { posted: r.result.message_id });
  return r.ok;
}

async function addLesson(env, cfg, msg, media) {
  const lesson = { ...media, cap: msg.caption || '', t: titleOf(msg.caption) };
  if (msg.caption_entities) lesson.ent = msg.caption_entities;
  const res = await db(env).addLesson(lesson);
  if (res.dup) return res;
  // жаңа сабақ бірден «Сабақтар» темасына шығады
  res.posted = await postLesson(env, cfg, lesson, res.no - 1);
  if (res.posted && cfg.group) {
    await send(env, cfg.group, `🔥 Жаңа сабақ шықты: <b>${res.no}-сабақ</b> — ${esc(lesson.t)}\n«Сабақтар» темасынан көріп, тапсырманы осы жерге салыңыздар 👇`, chatPlace(cfg));
  }
  return res;
}

// ---------- админ ----------

const ADMIN_HELP =
  `❓ <b>Ботты басқару</b>\n\n` +
  `<b>Баптау (бір рет):</b>\n` +
  `1. Ботты топқа <b>админ</b> етіп қосыңыз.\n` +
  `2. «Сабақтар» темасында <code>/sabaqtar</code> деп жазыңыз.\n` +
  `3. «Чат» темасында <code>/chat</code> деп жазыңыз.\n\n` +
  `<b>Жаңа шәкірт</b> — «➕ Жаңа шәкірт»: топқа тікелей кіретін бір реттік сілтеме.\n` +
  `«🙋 Сұраныспен кіру» — адам сұраныс жібереді, сіз ✅/❌ басасыз.\n\n` +
  `<b>Жаңа сабақ</b> — видеоны «ӘРЕКЕТ қойма» каналына салыңыз немесе осы ботқа жіберіңіз. Бот оны «Сабақтар» темасына өзі шығарады.\n\n` +
  `<b>Тапсырмалар</b> — шәкірт «Чат»-қа видео/фото салса, бот 🔥 қояды және санайды.\n\n` +
  `<b>Доступ мерзімі</b> — <code>/srok 30</code> (жаңа шәкірттерге 30 күн), шектеусіз: <code>/srok 0</code>\n\n` +
  `<b>Сертификат</b> — курс толық біткенде <code>/finish</code>. Қайтару: <code>/unfinish</code>`;

async function newInvite(env, cfg, me, withRequest) {
  if (!cfg.group) return send(env, me, '⚠️ Алдымен ботты топқа админ етіп қосыңыз.');
  const body = { chat_id: cfg.group, name: withRequest ? 'Сұраныспен' : 'Бір реттік' };
  if (withRequest) body.creates_join_request = true;
  else body.member_limit = 1;
  const r = await tg(env, 'createChatInviteLink', body);
  if (!r.ok) return send(env, me, '⚠️ Сілтеме жасалмады. Ботқа топта «Пригласительные ссылки» рұқсатын беріңіз.');
  const link = r.result.invite_link;
  if (withRequest) {
    return send(env, me, `🙋 Сұраныспен кіру сілтемесі (көп адамға жіберуге болады):\n${link}\n\nАдам сұраныс жібергенде сізге ✅/❌ батырмалары келеді.`);
  }
  await send(env, me, '🔗 Бір реттік сілтеме. Осы хабарды шәкіртке пересылка жасаңыз 👇');
  return send(env, me, `ӘРЕКЕТ | Мобилография курсына кіру сілтемесі (бір адамға, бір рет):\n${link}`);
}

async function showStudents(env, me) {
  const lessons = await getLessons(env);
  const users = (await listUsers(env)).filter((u) => u.active && !u.staff).sort((a, b) => b.done - a.done);
  if (!users.length) return send(env, me, '👥 Әзірге шәкірт жоқ.\nШәкірт топқа кіргенде немесе «Чат»-қа бірінші жұмысын салғанда осында шығады.');
  const lines = users.map((u, i) => {
    const dl = daysLeft(u);
    return `${i + 1}. ${who(u)} — ${Math.min(u.done, lessons.length)}/${lessons.length}, соңғы жұмыс: ${ago(u.lastWork)}` + (dl !== null ? `, ⏳ ${dl} күн` : '');
  });
  const behind = users.filter((u) => u.done < lessons.length);
  const rows = users.map((u) => [
    { text: `❌ ${u.name}`.slice(0, 30), callback_data: `RM:${u.id}` },
    { text: '➕30 күн', callback_data: `EX:${u.id}` },
  ]);
  return send(
    env,
    me,
    `👥 <b>Шәкірттер: ${users.length}</b>   📚 Сабақ: ${lessons.length}\n` +
      (behind.length ? `⏳ Барлық тапсырманы әлі жібермегені: ${behind.length}\n` : '✅ Барлығы барлық тапсырманы жіберген\n') +
      `\n${lines.join('\n')}\n\n❌ — топтан шығару,  ➕30 — доступты 30 күнге ұзарту`,
    { reply_markup: { inline_keyboard: rows } }
  );
}

async function showLessonsAdmin(env, me) {
  const lessons = await getLessons(env);
  if (!lessons.length) return send(env, me, 'Сабақ әлі жоқ. Видеоны осы ботқа жіберіңіз немесе пересылка жасаңыз.');
  const lines = lessons.map((l, i) => `${l.posted ? '🟢' : '⚪️'} ${i + 1}. ${esc(l.t)}`);
  const rows = lessons.map((l, i) => [{ text: `🗑 ${i + 1}. ${l.t}`.slice(0, 50), callback_data: `DL:${i + 1}` }]);
  if (lessons.some((l) => !l.posted)) rows.unshift([{ text: '📤 Шықпағандарын «Сабақтар»-ға шығару', callback_data: 'POST' }]);
  return send(env, me, `📚 <b>Сабақтар: ${lessons.length}</b>\n🟢 — топта бар,  ⚪️ — топқа әлі шықпаған\n\n${lines.join('\n')}`, {
    reply_markup: { inline_keyboard: rows },
  });
}

async function adminMessage(env, msg, cfg) {
  const text = (msg.text || '').trim();
  const me = msg.from.id;

  const media = mediaOf(msg);
  if (media) {
    const r = await addLesson(env, cfg, msg, media);
    if (r.dup) return send(env, me, `ℹ️ Бұл видео бұрыннан бар — ${r.no}-сабақ.`);
    return send(env, me, `✅ <b>${r.no}-сабақ қосылды:</b> ${esc(r.t)}` + (r.posted ? '\n🟢 «Сабақтар» темасына шықты.' : '\n⚪️ Топқа шықпады: «Сабақтар» темасында /sabaqtar деп жазыңыз.'));
  }

  if (text.startsWith('/start') || text === '❓ Көмек' || text === '/help') {
    return send(env, me, '👑 Сіз — боттың иесісіз.\n\n' + ADMIN_HELP, { reply_markup: ADMIN_KB });
  }
  if (text === '➕ Жаңа шәкірт') return newInvite(env, cfg, me, false);
  if (text === '🙋 Сұраныспен кіру') return newInvite(env, cfg, me, true);
  if (text === '👥 Шәкірттер') return showStudents(env, me);
  if (text === '📚 Сабақтар') return showLessonsAdmin(env, me);

  if (text.startsWith('/srok')) {
    const n = parseInt(text.split(/\s+/)[1], 10);
    if (isNaN(n) || n < 0) return send(env, me, 'Былай жазыңыз: <code>/srok 30</code> немесе <code>/srok 0</code> (шектеусіз)');
    cfg.days = n;
    await kvPut(env, 'cfg', cfg);
    return send(env, me, n ? `✅ Жаңа шәкірттерге доступ <b>${n} күнге</b> беріледі.` : '✅ Доступ мерзімі — шектеусіз.');
  }

  if (text === '/finish' || text === '/unfinish') {
    cfg.finished = text === '/finish';
    await kvPut(env, 'cfg', cfg);
    if (!cfg.finished) return send(env, me, '✅ Курс «жалғасып жатыр» күйінде.');
    const lessons = await getLessons(env);
    const done = (await listUsers(env)).filter((u) => u.active && !u.staff && lessons.length && u.done >= lessons.length);
    for (const u of done) await sendCert(env, cfg, u);
    return send(env, me, `🎓 Курс аяқталды. Сертификат берілгені: ${done.length}.`);
  }

  return send(env, me, 'Төмендегі батырмаларды қолданыңыз 👇', { reply_markup: ADMIN_KB });
}

// ---------- батырмалар ----------

async function onCallback(env, cq) {
  const data = cq.data || '';
  const from = cq.from;
  const cfg = await getCfg(env);
  const answer = (text, alert = false) => tg(env, 'answerCallbackQuery', { callback_query_id: cq.id, text, show_alert: alert });
  if (from.id !== cfg.owner) return answer();
  const edit = (text) => tg(env, 'editMessageText', { chat_id: cq.message.chat.id, message_id: cq.message.message_id, text });

  if (data.startsWith('OK:') || data.startsWith('NO:')) {
    const id = +data.slice(3);
    const ok = data.startsWith('OK:');
    const r = await tg(env, ok ? 'approveChatJoinRequest' : 'declineChatJoinRequest', { chat_id: cfg.group, user_id: id });
    const p = (await kvGet(env, 'pend:' + id)) || { first_name: String(id) };
    await db(env).del('pend:' + id);
    await edit(r.ok ? `${ok ? '✅ Қабылданды' : '❌ Бас тартылды'}: ${fullName(p)}` : `⚠️ Болмады (сұраныс ескірген болуы мүмкін): ${fullName(p)}`);
    return answer();
  }

  if (data === 'POST') {
    const lessons = await getLessons(env);
    if (!cfg.lessonThread) return answer('Алдымен «Сабақтар» темасында /sabaqtar деп жазыңыз', true);
    let n = 0;
    for (let i = 0; i < lessons.length; i++) if (!lessons[i].posted && (await postLesson(env, cfg, lessons[i], i))) n++;
    await answer(`📤 Шықты: ${n}`, true);
    return showLessonsAdmin(env, from.id);
  }

  if (data.startsWith('DL:')) {
    const no = +data.slice(3);
    const lessons = await getLessons(env);
    if (!lessons[no - 1]) return answer('Табылмады');
    await answer();
    return send(env, from.id, `🗑 <b>${no}-сабақты</b> боттан өшіреміз бе?\n${esc(lessons[no - 1].t)}\n(Топтағы видео өшпейді, оны қолмен өшіресіз)`, {
      reply_markup: { inline_keyboard: [[{ text: 'Иә, өшіру', callback_data: `DLY:${no}` }, { text: 'Жоқ', callback_data: 'X' }]] },
    });
  }
  if (data.startsWith('DLY:')) {
    const no = +data.slice(4);
    const lessons = await getLessons(env);
    if (!lessons[no - 1]) return answer('Табылмады');
    const [gone] = lessons.splice(no - 1, 1);
    await kvPut(env, 'lessons', lessons);
    await edit(`🗑 Өшірілді: ${gone.t}`);
    return answer();
  }

  if (data.startsWith('RM:')) {
    const u = await kvGet(env, 'u:' + data.slice(3));
    if (!u) return answer('Табылмады');
    await answer();
    return send(env, from.id, `❌ ${who(u)} топтан шығарамыз ба?`, {
      reply_markup: { inline_keyboard: [[{ text: 'Иә, шығару', callback_data: `RMY:${u.id}` }, { text: 'Жоқ', callback_data: 'X' }]] },
    });
  }
  if (data.startsWith('RMY:')) {
    const u = await kvGet(env, 'u:' + data.slice(4));
    if (!u) return answer('Табылмады');
    u.active = false;
    await kvPut(env, 'u:' + u.id, u);
    await kickFromGroup(env, cfg, u.id);
    await edit(`✅ Топтан шығарылды: ${u.name}`);
    return answer();
  }

  if (data.startsWith('EX:')) {
    const u = await kvGet(env, 'u:' + data.slice(3));
    if (!u) return answer('Табылмады');
    u.until = Math.max(u.until || Date.now(), Date.now()) + 30 * DAY;
    u.warned = false;
    await kvPut(env, 'u:' + u.id, u);
    return answer(`✅ ${u.name}: ${daysLeft(u)} күн`, true);
  }

  if (data === 'X') {
    await tg(env, 'deleteMessage', { chat_id: from.id, message_id: cq.message.message_id });
    return answer();
  }
  return answer();
}

// ---------- негізгі ----------

async function handle(env, upd) {
  const cfg = await getCfg(env);

  // Бот топқа / каналға қосылды
  if (upd.my_chat_member) {
    const m = upd.my_chat_member;
    if (m.from.id !== cfg.owner) return;
    const st = m.new_chat_member.status;
    if (m.chat.type === 'channel' && st === 'administrator') {
      cfg.store = m.chat.id;
      await kvPut(env, 'cfg', cfg);
      await send(env, cfg.owner, `✅ «${esc(m.chat.title)}» каналы — сабақ қоймасы. Сол жерге салған видео өзі сабақ болып, «Сабақтар» темасына шығады.`);
    } else if (m.chat.type === 'supergroup' && ['administrator', 'member'].includes(st)) {
      cfg.group = m.chat.id;
      await kvPut(env, 'cfg', cfg);
      await send(
        env,
        cfg.owner,
        st === 'administrator'
          ? `✅ Бот «${esc(m.chat.title)}» тобына админ болып қосылды.\n\nЕнді:\n1. «Сабақтар» темасында <code>/sabaqtar</code> деп жазыңыз.\n2. «Чат» темасында <code>/chat</code> деп жазыңыз.`
          : `⚠️ Бот топқа қосылды, бірақ <b>админ емес</b>. Оны админ қылыңыз, әйтпесе тапсырмаларды көре алмайды.`
      );
    }
    return;
  }

  // Шәкірт топқа кірді / шықты
  if (upd.chat_member) {
    const m = upd.chat_member;
    if (m.chat.id !== cfg.group) return;
    const st = m.new_chat_member.status;
    const user = m.new_chat_member.user;
    if (user.is_bot) return;
    if (st === 'member' && !['member', 'administrator', 'creator'].includes(m.old_chat_member.status)) {
      const u = await ensureStudent(env, cfg, user);
      if (u.staff) return;
      u.active = true;
      u.until = cfg.days ? Date.now() + cfg.days * DAY : null;
      u.warned = false;
      await kvPut(env, 'u:' + u.id, u);
      await send(
        env,
        cfg.group,
        `👋 Қош келдің, ${mention(u)}!\n\n📚 Сабақтар — «Сабақтар» темасында.\n📝 Әр сабақтан кейін тапсырманы осы «Чат»-қа сал — бірге талқылаймыз.`,
        chatPlace(cfg)
      );
      if (cfg.owner) await send(env, cfg.owner, `🆕 Топқа жаңа шәкірт кірді: ${who(u)}`);
    } else if (['left', 'kicked'].includes(st)) {
      const u = await kvGet(env, 'u:' + user.id);
      if (u && u.active) {
        u.active = false;
        await kvPut(env, 'u:' + u.id, u);
      }
    }
    return;
  }

  // Сұраныспен кіру
  if (upd.chat_join_request) {
    const r = upd.chat_join_request;
    if (r.chat.id !== cfg.group || !cfg.owner) return;
    const f = r.from;
    await kvPut(env, 'pend:' + f.id, { id: f.id, first_name: f.first_name, last_name: f.last_name, username: f.username });
    await send(env, cfg.owner, `🙋 Топқа кіруге сұраныс: <b>${esc(fullName(f))}</b>${f.username ? ' (@' + esc(f.username) + ')' : ''}`, {
      reply_markup: { inline_keyboard: [[{ text: '✅ Қабылдау', callback_data: `OK:${f.id}` }, { text: '❌ Бас тарту', callback_data: `NO:${f.id}` }]] },
    });
    return;
  }

  // Қоймаға жаңа видео
  if (upd.channel_post) {
    const p = upd.channel_post;
    const media = mediaOf(p);
    if (cfg.store && p.chat.id === cfg.store && media) {
      const r = await addLesson(env, cfg, p, media);
      if (!r.dup && cfg.owner) await send(env, cfg.owner, `✅ Қоймадан <b>${r.no}-сабақ қосылды:</b> ${esc(r.t)}` + (r.posted ? '\n🟢 «Сабақтар» темасына шықты.' : ''));
    }
    return;
  }

  if (upd.callback_query) return onCallback(env, upd.callback_query);

  const msg = upd.message;
  if (!msg || !msg.from) return;

  // ----- топ ішінде -----
  if (msg.chat.type !== 'private') {
    const text = (msg.text || '').trim();
    const thread = msg.is_topic_message ? msg.message_thread_id : null;
    const cmd = text.match(/^\/(sabaqtar|chat|setchat)(@\w+)?$/);
    if (cmd && msg.from.id === cfg.owner) {
      cfg.group = msg.chat.id;
      if (cmd[1] === 'sabaqtar') cfg.lessonThread = thread;
      else cfg.chatThread = thread;
      await kvPut(env, 'cfg', cfg);
      await tg(env, 'deleteMessage', { chat_id: msg.chat.id, message_id: msg.message_id });
      const note = cmd[1] === 'sabaqtar' ? '✅ Сабақтар осы темаға шығады.' : '✅ Тапсырмалар осы жерде саналады.';
      const r = await send(env, msg.chat.id, note, { message_thread_id: thread || undefined });
      if (cmd[1] === 'sabaqtar' && !thread) await send(env, cfg.owner, '⚠️ Бұл — жалпы чат. /sabaqtar командасын «Сабақтар» темасының ішінде жазыңыз.');
      if (r.ok) await send(env, cfg.owner, note);
      return;
    }
    // «Чат»-тағы жұмыс
    if (msg.chat.id === cfg.group && cfg.chatThread !== undefined && thread === (cfg.chatThread || null) && isWork(msg) && !msg.from.is_bot) {
      return onGroupWork(env, cfg, msg);
    }
    return;
  }

  // ----- жеке чат -----
  if (!cfg.owner && (msg.text || '').startsWith('/start')) {
    cfg.owner = msg.from.id;
    await kvPut(env, 'cfg', cfg);
  }
  if (msg.from.id === cfg.owner) return adminMessage(env, msg, cfg);
  return send(env, msg.chat.id, '🎬 Бұл — ӘРЕКЕТ | Мобилография курсының көмекші боты.\nСабақтар мен тапсырмалар курс тобында. Кіру үшін менторға жазыңыз.');
}

// ---------- күн сайын: мерзім және еске салу ----------

async function daily(env) {
  const cfg = await getCfg(env);
  if (!cfg.group) return;
  const lessons = await getLessons(env);
  const users = await listUsers(env);
  const late = [];
  for (const u of users) {
    if (u.staff || !u.active) continue;
    if (await expireIfNeeded(env, cfg, u)) continue;
    const dl = daysLeft(u);
    if (dl !== null && dl <= 3 && !u.warned) {
      await send(env, cfg.group, `⏳ ${mention(u)}, курсқа доступтың бітуіне ${dl} күн қалды. Үлгеріп қал 💪`, chatPlace(cfg));
      u.warned = true;
      await kvPut(env, 'u:' + u.id, u);
    }
    const since = Math.max(u.lastWork || 0, u.joined || 0);
    if (u.done < lessons.length && Date.now() - since > 2 * DAY && Date.now() - (u.rem || 0) > 2 * DAY) {
      late.push(u);
      u.rem = Date.now();
      await kvPut(env, 'u:' + u.id, u);
    }
  }
  if (late.length) {
    const list = late.map((u) => `• ${mention(u)} — ${u.done + 1}-сабақ`).join('\n');
    await send(env, cfg.group, `⏰ Тапсырмаларыңызды күтіп отырмыз:\n\n${list}\n\nЖұмысыңды осы «Чат»-қа сал 👇`, chatPlace(cfg));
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
    const html = (body) =>
      new Response(`<meta name=viewport content="width=device-width"><body style="font:20px sans-serif;padding:24px">${body}</body>`, {
        headers: { 'content-type': 'text/html; charset=utf-8' },
      });

    await migrateFromKV(env);
    if (!env.BOT_TOKEN) env.BOT_TOKEN = await db(env).get('bot_token');

    if (!env.BOT_TOKEN) {
      if (url.pathname === '/settoken' && req.method === 'POST') {
        const form = await req.formData();
        const t = String(form.get('t') || '').trim();
        if (!/^\d+:[\w-]{30,}$/.test(t)) return html('❌ Токен дұрыс емес.<br><br><a href="/settoken">Қайта көру</a>');
        const r = await (await fetch(`https://api.telegram.org/bot${t}/getMe`)).json();
        if (!r.ok) return html('❌ Telegram бұл токенді қабылдамады.<br><br><a href="/settoken">Қайта көру</a>');
        await db(env).put('bot_token', t);
        return Response.redirect(url.origin + '/setup', 302);
      }
      return html(`<h2>🎬 ӘРЕКЕТ боты</h2><p>BotFather берген токенді осы жерге қойыңыз:</p>
<form method="post" action="/settoken"><input name="t" autocomplete="off" placeholder="123456789:AAH..." style="width:100%;font-size:18px;padding:12px;border:1px solid #999;border-radius:10px">
<button style="margin-top:14px;width:100%;font-size:20px;padding:14px;border:0;border-radius:10px;background:#e0302a;color:#fff">Сақтау</button></form>`);
    }

    if (url.pathname === '/setup') {
      const me = await tg(env, 'getMe', {});
      if (!me.ok) return html('❌ Токен дұрыс емес.');
      const cfg = await getCfg(env);
      cfg.botname = me.result.username;
      cfg.origin = url.origin;
      await kvPut(env, 'cfg', cfg);
      const wh = await tg(env, 'setWebhook', {
        url: `${url.origin}/hook`,
        secret_token: await hookSecret(env),
        allowed_updates: ['message', 'callback_query', 'channel_post', 'my_chat_member', 'chat_member', 'chat_join_request'],
        max_connections: 1,
      });
      await tg(env, 'setMyCommands', { commands: [{ command: 'start', description: 'Мәзір' }] });
      await tg(env, 'setMyDescription', { description: 'ӘРЕКЕТ | Мобилография курсының көмекші боты.' });
      return html(wh.ok ? `✅ Дайын! @${me.result.username}` : '❌ Қате: ' + esc(JSON.stringify(wh)));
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
    ctx.waitUntil(daily(env));
  },
};
