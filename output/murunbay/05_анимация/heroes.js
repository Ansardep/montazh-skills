// ГЕРОИ ролика «Неге түшкіреміз?»
// Мұрынбай — живой нос в белом халате с указкой; Адам — человек, который чихает; Ми — мозг в круглых очках.
// Приметы не меняются: Мұрынбай персиково-розовый, большие карие глаза, белый халат с синей пуговицей и бейджем, указка с красным кончиком.
const EYEW = () => new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .3 });
const IRIS = c => new THREE.MeshStandardMaterial({ color: c, roughness: .25 });
const PUP = () => new THREE.MeshStandardMaterial({ color: '#111018', roughness: .2 });
const HL = () => new THREE.MeshBasicMaterial({ color: '#ffffff' });
const SM = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: .55, metalness: 0 }, o)); // гладкий материал
const clamp01 = v => Math.max(0, Math.min(1, v));
const ease = v => { v = clamp01(v); return v * v * (3 - 2 * v) };

// глаз: белок + радужка + зрачок + блики + веко (для моргания)
function makeEye(parent, x, y, z, r, iris, lidColor) {
  const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g);
  add(new THREE.SphereGeometry(r, 32, 24), EYEW(), 0, 0, 0, g);
  const look = new THREE.Group(); g.add(look);
  const ir = add(new THREE.SphereGeometry(r * .55, 24, 16), IRIS(iris), 0, 0, r * .8, look); ir.scale.z = .42;
  const pu = add(new THREE.SphereGeometry(r * .3, 16, 12), PUP(), 0, 0, r * .95, look); pu.scale.z = .35;
  add(new THREE.SphereGeometry(r * .13, 10, 8), HL(), r * .2, r * .22, r * 1.03, look);
  add(new THREE.SphereGeometry(r * .06, 8, 6), HL(), -r * .16, -r * .14, r * 1.04, look);
  // веки: верхняя полусфера, вращается вниз
  const lidM = SM(lidColor);
  const top = add(new THREE.SphereGeometry(r * 1.06, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), lidM, 0, 0, 0, g);
  const bot = add(new THREE.SphereGeometry(r * 1.05, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), lidM, 0, 0, 0, g); bot.rotation.x = Math.PI;
  return {
    g, look, // open: 0 закрыт .. 1 открыт, 1.25 — широко
    set(open, lx = 0, ly = 0, happy = 0) {
      const o = clamp01(open);
      top.rotation.x = -.95 - (open > 1 ? (open - 1) * 1.2 : 0) + (1 - o) * 2.45;
      bot.rotation.x = Math.PI + .95 - happy * 1.45;
      look.rotation.set(-ly, lx, 0);
    },
  };
}

// ---------------- МҰРЫНБАЙ ----------------
// настроения: idle, talk, shock (испуг-удивление), smile, excited (указка вверх), point (показывает), ask (вопрос), wave
HEROES.murunbay = function ({ x = 0, y = 0, z = 0, turn = 0, size = 1 } = {}) {
  const root = new THREE.Group(); root.position.set(x, y, z); root.rotation.y = turn; root.scale.setScalar(size); S.add(root);
  const body = new THREE.Group(); root.add(body); // для подпрыгивания/наклона
  const skinC = '#f4a78c';
  const skin = SM(skinC, { emissive: '#5a2418', emissiveIntensity: .25, roughness: .5 });
  // тело-нос: профиль (радиус, высота)
  const prof = [[0, .3], [.66, .34], [.9, .55], [1.0, .9], [1.0, 1.25], [.88, 1.55], [.66, 1.78], [.5, 2.0], [.45, 2.3], [.44, 2.6], [.38, 2.85], [.22, 3.0], [0, 3.05]]
    .map(([r, h]) => new THREE.Vector2(r, h));
  const bodyGeo = new THREE.LatheGeometry(new THREE.SplineCurve(prof).getPoints(60), 64);
  const torso = add(bodyGeo, skin, 0, 0, 0, body); torso.scale.z = .92;
  // крылья носа
  for (const s of [-1, 1]) add(new THREE.SphereGeometry(.4, 32, 24), skin, s * .62, 1.3, .38, body).scale.set(.85, .85, .85);
  // кончик носа (блестящий бугорок)
  add(new THREE.SphereGeometry(.5, 32, 24), skin, 0, 1.45, .62, body).scale.set(1, .9, .85);
  add(new THREE.SphereGeometry(.07, 12, 10), new THREE.MeshStandardMaterial({ color: '#fff', transparent: true, opacity: .45, roughness: .1 }), .15, 1.66, 1.0, body).scale.set(1.4, .8, .4);
  // ноздри (тёмные овалы под кончиком)
  const nost = SM('#4a1418', { roughness: .9 });
  const nostrils = [];
  for (const s of [-1, 1]) { const n = add(new THREE.SphereGeometry(.14, 20, 14), nost, s * .23, 1.2, .93, body); n.scale.set(1.2, .7, .45); n.rotation.z = s * -.45; n.rotation.x = .5; nostrils.push(n) }
  // глаза
  const eyes = [makeEye(body, -.27, 2.3, .4, .26, '#6b3e1f', skinC), makeEye(body, .27, 2.3, .4, .26, '#6b3e1f', skinC)];
  // брови
  const browM = SM('#5a3424');
  const brows = [-1, 1].map(s => { const b = add(new THREE.CapsuleGeometry(.045, .2, 4, 8), browM, s * .28, 2.66, .46, body); b.rotation.z = Math.PI / 2; return b });
  // щёчки
  const blushM = new THREE.MeshStandardMaterial({ color: '#ff7f86', transparent: true, opacity: .55, roughness: .8 });
  for (const s of [-1, 1]) add(new THREE.SphereGeometry(.13, 12, 10), blushM, s * .5, 1.82, .6, body).scale.set(1.3, .7, .35);
  // рот (под ноздрями): тёмная полость + язык + верхние зубки
  const mouthG = new THREE.Group(); mouthG.position.set(0, .94, .93); body.add(mouthG);
  const mouth = add(new THREE.SphereGeometry(.17, 24, 16), SM('#5a1626', { roughness: .8 }), 0, 0, 0, mouthG); mouth.scale.set(1.3, .25, .45);
  const tongue = add(new THREE.SphereGeometry(.1, 16, 12), SM('#e8607a'), 0, -.05, .03, mouthG); tongue.scale.set(1.3, .5, .6);
  const teeth = add(new THREE.BoxGeometry(.18, .045, .04), SM('#ffffff'), 0, .03, .07, mouthG);
  const smileM = SM('#5a1626');
  const smile = add(new THREE.TorusGeometry(.16, .028, 8, 24, Math.PI), smileM, 0, .06, .02, mouthG); smile.rotation.z = Math.PI;
  // халат: белая «юбка» с запахом, лацканы, пуговицы, карман с ручкой, бейдж
  const coatM = SM('#f7f8fb', { roughness: .65 }), coatShade = SM('#e3e7ef');
  const coatProf = [[.7, .26], [.95, .48], [1.05, .68], [1.07, .76]].map(([r, h]) => new THREE.Vector2(r, h));
  const coat = add(new THREE.LatheGeometry(new THREE.SplineCurve(coatProf).getPoints(20), 64, Math.PI * .5 + .32, Math.PI * 2 - .64), coatM, 0, 0, 0, body);
  coat.scale.z = .95; coat.material.side = THREE.DoubleSide;
  // открытая часть спереди — видна «майка»: голубой
  const shirtProf = [[.66, .28], [.92, .5], [1.02, .7], [1.04, .74]].map(([r, h]) => new THREE.Vector2(r - .03, h));
  add(new THREE.LatheGeometry(new THREE.SplineCurve(shirtProf).getPoints(16), 16, Math.PI * .5 - .34, .68), SM('#7cc6f0'), 0, 0, 0, body);
  // воротник
  const collar = add(new THREE.TorusGeometry(1.06, .07, 10, 48, Math.PI * 2 - .7), coatShade, 0, .77, 0, body); collar.rotation.x = Math.PI / 2; collar.rotation.z = -Math.PI / 2 + .35; collar.scale.y = .95;
  for (const yy of [.56, .4]) add(new THREE.CylinderGeometry(.04, .04, .03, 12), SM('#2f6fd6'), .3, yy, .98, body).rotation.x = Math.PI / 2;
  const badge = add(new THREE.BoxGeometry(.26, .16, .03), SM('#2f6fd6'), -.58, .6, .86, body); badge.rotation.y = -.5;
  add(new THREE.BoxGeometry(.18, .03, .035), SM('#ffffff'), -.58, .62, .87, body).rotation.y = -.5;
  // ножки и ботиночки
  const shoeM = SM('#3a7bd5');
  for (const s of [-1, 1]) {
    add(new THREE.CylinderGeometry(.11, .11, .3, 12), skin, s * .32, .2, 0, root);
    add(new THREE.SphereGeometry(.2, 20, 14), shoeM, s * .32, .07, .08, root).scale.set(1, .55, 1.4);
  }
  // руки: плечо в рукаве халата + кисть-перчатка. Правая держит указку.
  function arm(s) {
    const sh = new THREE.Group(); sh.position.set(s * 1.0, .82, .05); body.add(sh);
    const up = add(new THREE.CapsuleGeometry(.11, .42, 6, 12), coatM, 0, -.28, 0, sh);
    const fore = new THREE.Group(); fore.position.set(0, -.55, 0); sh.add(fore);
    add(new THREE.CapsuleGeometry(.09, .3, 6, 12), skin, 0, -.18, 0, fore);
    const hand = add(new THREE.SphereGeometry(.14, 16, 12), SM('#ffffff'), 0, -.4, 0, fore);
    return { sh, fore, hand };
  }
  const aL = arm(-1), aR = arm(1);
  const stick = new THREE.Group(); stick.position.set(0, -.42, .04); aR.fore.add(stick);
  add(new THREE.CylinderGeometry(.025, .025, 1.1, 8), SM('#3b2a1e'), 0, -.05, .45, stick).rotation.x = Math.PI / 2;
  add(new THREE.SphereGeometry(.06, 12, 10), SM('#ff3b3b', { emissive: '#ff2020', emissiveIntensity: .6 }), 0, -.05, 1.0, stick);
  // микроскоп в левой руке (маленький)
  const mic = new THREE.Group(); mic.position.set(0, -.5, .1); aL.fore.add(mic); mic.scale.setScalar(.55);
  add(new THREE.BoxGeometry(.4, .06, .3), SM('#2b2f3a'), 0, -.1, 0, mic);
  add(new THREE.BoxGeometry(.08, .45, .08), SM('#2b2f3a'), 0, .12, -.1, mic);
  const tube = add(new THREE.CylinderGeometry(.06, .07, .4, 12), SM('#d9dde6', { metalness: .6, roughness: .3 }), 0, .3, .02, mic); tube.rotation.x = .5;

  return {
    root, body,
    head: [0, 2.2, 0],
    update(t, f, me) {
      const ls = me.ls ?? 9; // время от начала своей реплики
      let bounce = Math.abs(Math.sin(t * 2.1)) * .03, tiltZ = Math.sin(t * 1.3) * .03, tiltX = 0, spin = 0;
      let eo = 1, happy = 0, browUp = 0, browAng = 0, lx = 0, ly = 0;
      let aLr = .25, aLe = .3, aRr = .35, aRe = .6, aRf = 0, mouthOpenAdd = 0, smileOn = 0;
      const talking = me.m > .05;
      switch (me.mood) {
        case 'shock': { // подпрыгнул, глаза огромные, брови вверх
          const k = Math.exp(-Math.max(0, ls) * 2.2);
          bounce = Math.abs(Math.sin(ls * 9)) * .35 * k + .02; eo = 1.25; browUp = .14; tiltX = -.08;
          aLr = 1.6; aLe = .9; aRr = 1.9; aRe = .4; aRf = -.4; mouthOpenAdd = .25; break;
        }
        case 'startle': { // реакция на чих (без реплики): вздрогнул в момент чиха
          const at = me.at ?? 1; const d = ls - at; const k = d > 0 ? Math.exp(-d * 2.5) : 0;
          bounce = .02 + (d > 0 && d < .5 ? Math.sin(d / .5 * Math.PI) * .45 : 0); tiltX = -.15 * k; eo = d > 0 ? 1.25 : 1; browUp = d > 0 ? .14 * Math.max(.4, k) : 0;
          aLr = .25 + 1.3 * k; aRr = .35 + 1.5 * k; mouthOpenAdd = .35 * k; lx = .35; break;
        }
        case 'smile': happy = .7; smileOn = 1; tiltZ = -.07 + Math.sin(t * 1.4) * .03; aRr = .8; aRe = 1.3; aRf = .5; break;
        case 'excited': bounce = Math.abs(Math.sin(t * 6)) * .14; happy = .3; browUp = .08; aRr = 2.7; aRe = .2; aRf = -.2; aLr = .9; aLe = 1.0; tiltX = -.06; break;
        case 'point': aRr = 1.5; aRe = .25; aRf = -.6; browUp = .05; tiltZ = .06; lx = -.15; break;
        case 'ask': tiltZ = .14 + Math.sin(t * 1.1) * .03; browUp = .04; browAng = .25; aLr = .9; aLe = 1.9; aRr = .5; aRe = .7; happy = .25; break;
        case 'wave': aLr = 2.6 + Math.sin(t * 9) * .35; aLe = .4; happy = .5; smileOn = .6; bounce = Math.abs(Math.sin(t * 4)) * .06; break;
        case 'talk': aRr = .6 + Math.sin(t * 2.3) * .25; aRe = .9 + Math.sin(t * 3.1) * .3; aLr = .4 + Math.sin(t * 1.9 + 1) * .2; aLe = .6; browUp = me.m * .05; break;
        case 'idle2': lx = .35; break;
      }
      if (talking && me.mood !== 'shock') { tiltX += Math.sin(t * 7) * .02 * me.m; bounce += me.m * .03 }
      body.position.y = bounce; body.rotation.z = tiltZ; body.rotation.x = tiltX; body.rotation.y = spin;
      // моргание
      const bt = (t + root.position.x * .37) % 3.4, blink = bt > 3.25 ? .05 : 1;
      eyes.forEach(e => e.set(Math.min(eo, blink * eo), lx, ly, happy));
      brows.forEach((b, i) => { b.position.y = 2.68 + browUp; b.rotation.z = Math.PI / 2 + (i ? -1 : 1) * browAng });
      // рот
      const mo = Math.min(1.3, me.m * 1.4 + mouthOpenAdd);
      mouth.scale.set(1.3 + mo * .25, .25 + mo * 1.6, .45);
      tongue.visible = mo > .15; teeth.visible = mo > .1;
      smile.visible = mo < .12 && (smileOn > 0 || me.mood === 'idle' || me.mood === 'idle2' || me.mood === 'excited');
      mouth.visible = !smile.visible;
      // ноздри «дышат»
      nostrils.forEach(n => n.scale.x = 1.25 + Math.sin(t * 2.4) * .08);
      // руки
      aL.sh.rotation.z = -aLr; aL.fore.rotation.z = -aLe * .3; aL.fore.rotation.x = -aLe;
      aR.sh.rotation.z = aRr; aR.fore.rotation.x = -aRe; aR.fore.rotation.z = aRf * .3;
      stick.rotation.x = aRf;
    },
  };
};

// ---------------- АДАМ (человек, который чихает) ----------------
// настроения: idle, sneeze (me.at — момент «апчхи» от начала реплики), relief
HEROES.human = function ({ x = 0, y = 0, z = 0, turn = 0 } = {}) {
  const root = new THREE.Group(); root.position.set(x, y, z); root.rotation.y = turn; S.add(root);
  const skinC = '#f2c6a2', skin = SM(skinC, { emissive: '#4a2a18', emissiveIntensity: .25 });
  const hoodie = SM('#4f8fe6'), hoodD = SM('#3a74c4'), pants = SM('#2c3446'), shoe = SM('#f5f5f5');
  for (const s of [-1, 1]) {
    add(new THREE.CapsuleGeometry(.26, 1.1, 6, 12), pants, s * .3, .85, 0, root);
    add(new THREE.SphereGeometry(.3, 20, 14), shoe, s * .3, .15, .12, root).scale.set(1, .55, 1.5);
  }
  const torsoG = new THREE.Group(); torsoG.position.set(0, 1.55, 0); root.add(torsoG);
  const torso = add(new THREE.CapsuleGeometry(.72, .9, 8, 24), hoodie, 0, .65, 0, torsoG); torso.scale.z = .75;
  add(new THREE.TorusGeometry(.42, .1, 10, 28), hoodD, 0, 1.55, -.08, torsoG).rotation.x = Math.PI / 2 - .2;
  add(new THREE.BoxGeometry(.7, .32, .1), hoodD, 0, .3, .52, torsoG); // карман
  for (const s of [-1, 1]) { const c = add(new THREE.CylinderGeometry(.02, .02, .35, 6), SM('#ffffff'), s * .14, 1.2, .55, torsoG); }
  const arms = [-1, 1].map(s => {
    const sh = new THREE.Group(); sh.position.set(s * .82, 1.25, 0); torsoG.add(sh);
    add(new THREE.CapsuleGeometry(.2, .75, 6, 12), hoodie, 0, -.45, 0, sh);
    const hand = add(new THREE.SphereGeometry(.19, 16, 12), skin, 0, -.98, .02, sh);
    return { sh, hand };
  });
  const head = new THREE.Group(); head.position.set(0, 2.55, 0); torsoG.add(head);
  add(new THREE.SphereGeometry(.88, 48, 36), skin, 0, .55, 0, head).scale.set(.95, 1.02, .95);
  // волосы: шапочка + чёлка
  const hairM = SM('#3a2418', { roughness: .8 });
  const hair = add(new THREE.SphereGeometry(.93, 48, 24, 0, Math.PI * 2, 0, Math.PI * .48), hairM, 0, .6, -.04, head); hair.rotation.x = -.35; hair.scale.set(.97, 1.02, .98);
  for (let i = 0; i < 5; i++) { const q = add(new THREE.SphereGeometry(.22, 12, 10), hairM, -.45 + i * .22, 1.2 - Math.abs(i - 2) * .03, .6, head); q.scale.set(1, .6, .7) }
  for (const s of [-1, 1]) add(new THREE.SphereGeometry(.17, 12, 10), skin, s * .86, .5, 0, head).scale.set(.5, 1, .8); // уши
  const eyes = [makeEye(head, -.3, .62, .72, .17, '#3b2a1e', skinC), makeEye(head, .3, .62, .72, .17, '#3b2a1e', skinC)];
  const brows = [-1, 1].map(s => { const b = add(new THREE.CapsuleGeometry(.04, .17, 4, 8), hairM, s * .3, .88, .78, head); b.rotation.z = Math.PI / 2; return b });
  const noseM = SM('#f0b090', { emissive: '#4a2a18', emissiveIntensity: .2 });
  const nose = add(new THREE.SphereGeometry(.16, 20, 14), noseM, 0, .42, .9, head); nose.scale.set(1, .9, .9);
  const mouthG = new THREE.Group(); mouthG.position.set(0, .12, .82); head.add(mouthG);
  const mouth = add(new THREE.SphereGeometry(.14, 20, 14), SM('#5a1626'), 0, 0, 0, mouthG); mouth.scale.set(1.2, .2, .4);
  const blushM = new THREE.MeshStandardMaterial({ color: '#ff8a8a', transparent: true, opacity: 0, roughness: .8 });
  for (const s of [-1, 1]) add(new THREE.SphereGeometry(.14, 12, 10), blushM, s * .52, .3, .7, head).scale.set(1.2, .7, .3);
  // брызги чиха
  const spray = new THREE.Group(); spray.position.set(0, .3, .95); head.add(spray);
  const drops = [], r = rnd(17);
  const dropM = new THREE.MeshStandardMaterial({ color: '#cfefff', transparent: true, opacity: .85, roughness: .1, emissive: '#bfe8ff', emissiveIntensity: .3 });
  for (let i = 0; i < 70; i++) {
    const d = add(new THREE.SphereGeometry(.03 + r() * .05, 8, 6), dropM, 0, 0, 0, spray); d.castShadow = false;
    drops.push({ d, v: new THREE.Vector3((r() - .5) * 2.2, (r() - .35) * 1.4, 2 + r() * 3.5) });
  }
  const puffM = new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0, roughness: 1 });
  const puffs = []; for (let i = 0; i < 7; i++) { const p = add(new THREE.SphereGeometry(.25 + r() * .2, 14, 10), puffM, (r() - .5) * .6, (r() - .5) * .4, .2 + i * .25, spray); p.castShadow = false; puffs.push(p) }
  return {
    root, head,
    update(t, f, me) {
      const ls = me.ls ?? 99, at = me.at ?? 1;
      let back = 0, fwd = 0, eo = 1, browUp = 0, mo = me.m * .4, blush = 0, sprayT = -1, nostril = 1;
      const br = Math.sin(t * 2) * .02;
      if (me.mood === 'sneeze') {
        const w = clamp01((ls + .1) / at); // замах
        const d = ls - at;
        if (d < 0) { back = ease(w) * .45; eo = 1 - ease(w) * .7; browUp = ease(w) * .1; mo = .3 + w * .5; nostril = 1 + w * .5; blush = w * .5 }
        else { const k = Math.exp(-d * 3); back = -.35 * Math.sin(Math.min(1, d / .18) * Math.PI / 2) * (d < .5 ? 1 : Math.exp(-(d - .5) * 4)); eo = d < .6 ? .02 : .02 + clamp01((d - .6) * 2); mo = .9 * k + me.m * .3; sprayT = d; blush = .6 * k; nostril = 1.3 }
      }
      if (me.mood === 'relief') { eo = .6; mo = .1 }
      torsoG.rotation.x = -back * .45 + br; head.rotation.x = -back * .8;
      const blink = ((t + 1.3) % 3.9) > 3.75 ? .05 : 1;
      eyes.forEach(e => e.set(Math.min(eo, blink), 0, 0, me.mood === 'sneeze' && ls < at ? .4 : 0));
      brows.forEach((b, i) => { b.position.y = .88 + browUp; b.rotation.z = Math.PI / 2 + (i ? 1 : -1) * browUp * 2.5 });
      mouth.scale.set(1.2 + mo * .2, .2 + mo * 1.8, .4);
      nose.scale.set(nostril, .9, .9);
      blushM.opacity = blush * .7;
      arms[0].sh.rotation.z = -.12; arms[1].sh.rotation.z = .12;
      arms.forEach(a => a.sh.rotation.x = -back * .9);
      // брызги
      const on = sprayT >= 0 && sprayT < 1.4;
      spray.visible = on;
      if (on) {
        const s = sprayT;
        drops.forEach(o => { o.d.position.set(o.v.x * s, o.v.y * s - 1.6 * s * s, o.v.z * s); o.d.scale.setScalar(Math.max(.01, 1 - s * .6)) });
        dropM.opacity = .85 * clamp01(1.4 - s);
        puffs.forEach((p, i) => { p.position.z = .2 + i * .25 + s * (1.5 + i * .4); p.scale.setScalar(.5 + s * 2.2); });
        puffM.opacity = .3 * clamp01(1 - s * .9);
      }
    },
  };
};

// ---------------- МИ (мозг в круглых очках) ----------------
// настроения: idle, talk, smile, flash (рефлекс: светится и мигает)
HEROES.brain = function ({ x = 0, y = 0, z = 0, turn = 0, size = 1 } = {}) {
  const root = new THREE.Group(); root.position.set(x, y, z); root.rotation.y = turn; root.scale.setScalar(size); S.add(root);
  const body = new THREE.Group(); root.add(body);
  const brainM = SM('#f59ab8', { emissive: '#ff4f8f', emissiveIntensity: .12, roughness: .45 });
  // полушария со складками (извилины — смещение вершин)
  for (const s of [-1, 1]) {
    const g = new THREE.SphereGeometry(1, 128, 96), p = g.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const n = Math.sin(v.x * 9 + Math.sin(v.y * 6) * 2.2) * Math.sin(v.y * 8 + Math.sin(v.z * 7) * 2) + Math.sin(v.z * 10 + v.x * 4) * .5;
      const fold = Math.abs(n) < .18 ? -.06 : .0;
      v.multiplyScalar(1 + fold + n * .012);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    const h = add(g, brainM, s * .52, 0, 0, body); h.scale.set(.62, .82, 1.0);
  }
  // мозжечок и ствол
  add(new THREE.SphereGeometry(.42, 32, 24), SM('#e47ea2'), 0, -.62, -.45, body).scale.set(1.3, .7, .8);
  add(new THREE.CylinderGeometry(.18, .12, .9, 16), SM('#e47ea2'), 0, -1.05, -.2, body);
  // лицо спереди
  const eyes = [makeEye(body, -.33, .12, .84, .2, '#3a6fd6', '#f59ab8'), makeEye(body, .33, .12, .84, .2, '#3a6fd6', '#f59ab8')];
  // очки
  const glassM = SM('#2a2440', { roughness: .3, metalness: .4 });
  for (const s of [-1, 1]) {
    add(new THREE.TorusGeometry(.27, .035, 10, 32), glassM, s * .34, .12, 1.0, body);
    add(new THREE.CircleGeometry(.26, 32), new THREE.MeshStandardMaterial({ color: '#cfe8ff', transparent: true, opacity: .18, roughness: .05 }), s * .34, .12, 1.0, body);
  }
  add(new THREE.BoxGeometry(.16, .035, .035), glassM, 0, .16, 1.02, body);
  const brows = [-1, 1].map(s => { const b = add(new THREE.CapsuleGeometry(.035, .17, 4, 8), SM('#9c3c62'), s * .34, .5, .95, body); b.rotation.z = Math.PI / 2 + s * -.1; return b });
  const mouthG = new THREE.Group(); mouthG.position.set(0, -.33, .9); body.add(mouthG);
  const mouth = add(new THREE.SphereGeometry(.13, 20, 14), SM('#6a1636'), 0, 0, 0, mouthG); mouth.scale.set(1.3, .2, .4);
  const smile = add(new THREE.TorusGeometry(.12, .025, 8, 24, Math.PI), SM('#6a1636'), 0, .04, 0, mouthG); smile.rotation.z = Math.PI;
  // молния-вспышка «рефлекс»
  const boltS = new THREE.Shape(); [[0, .6], [-.25, 0], [-.02, 0], [-.2, -.6], [.28, .12], [.04, .12], [.2, .6]].forEach(([a, b], i) => i ? boltS.lineTo(a, b) : boltS.moveTo(a, b));
  const boltM = new THREE.MeshBasicMaterial({ color: '#ffe14d', transparent: true, opacity: 0 });
  const bolts = [-1, 1].map(s => { const b = add(new THREE.ExtrudeGeometry(boltS, { depth: .06, bevelEnabled: false }), boltM, s * 1.35, .55, .2, body); b.rotation.z = s * -.4; b.castShadow = false; return b });
  const glow = new THREE.PointLight('#ff7fb0', 0, 8, 1.5); glow.position.set(0, 0, 1.6); root.add(glow);
  return {
    root, body,
    update(t, f, me) {
      const ls = me.ls ?? 9;
      body.position.y = Math.sin(t * 1.6) * .08; body.rotation.z = Math.sin(t * 1.1) * .04; body.rotation.y = Math.sin(t * .7) * .06;
      let eo = 1, happy = 0, fl = 0, browUp = 0;
      if (me.mood === 'smile') happy = .6;
      if (me.mood === 'talk') { body.rotation.x = Math.sin(t * 5) * .02 * me.m; browUp = me.m * .04 }
      if (me.mood === 'flash') { fl = .5 + .5 * Math.sin(ls * 18); eo = 1.25; browUp = .1; body.position.y += Math.abs(Math.sin(ls * 12)) * .06 }
      const blink = ((t + .7) % 4.1) > 3.95 ? .05 : 1;
      eyes.forEach(e => e.set(Math.min(eo, blink * eo), 0, 0, happy));
      brows.forEach(b => b.position.y = .5 + browUp);
      brainM.emissiveIntensity = .12 + fl * .9; glow.intensity = fl * 30;
      boltM.opacity = fl > 0 ? .4 + fl * .6 : 0; bolts.forEach(b => b.scale.setScalar(.8 + fl * .4));
      const mo = Math.min(1.2, me.m * 1.4);
      mouth.scale.set(1.3 + mo * .2, .2 + mo * 1.6, .4);
      smile.visible = mo < .1; mouth.visible = !smile.visible;
    },
  };
};
