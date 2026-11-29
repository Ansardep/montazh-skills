// Адамдар: Pixar-ға жақын қарапайым кейіпкерлер. person({...}) — киім, бас киім, сақал, отыру.
const SM = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: .55, metalness: 0 }, o));
const clamp01 = v => Math.max(0, Math.min(1, v));
const ease = v => { v = clamp01(v); return v * v * (3 - 2 * v) };
function makeEye(parent, x, y, z, r, iris, lidColor) {
  const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g);
  add(new THREE.SphereGeometry(r, 24, 18), SM('#ffffff', { roughness: .3 }), 0, 0, 0, g);
  const look = new THREE.Group(); g.add(look);
  const ir = add(new THREE.SphereGeometry(r * .55, 18, 12), SM(iris, { roughness: .25 }), 0, 0, r * .8, look); ir.scale.z = .42;
  const pu = add(new THREE.SphereGeometry(r * .3, 12, 10), SM('#111018', { roughness: .2 }), 0, 0, r * .95, look); pu.scale.z = .35;
  add(new THREE.SphereGeometry(r * .13, 8, 6), new THREE.MeshBasicMaterial({ color: '#fff' }), r * .2, r * .22, r * 1.03, look);
  const lidM = SM(lidColor);
  const top = add(new THREE.SphereGeometry(r * 1.06, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), lidM, 0, 0, 0, g);
  const bot = add(new THREE.SphereGeometry(r * 1.05, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), lidM, 0, 0, 0, g);
  return { set(open, happy = 0) { const o = clamp01(open); top.rotation.x = -.95 + (1 - o) * 2.45; bot.rotation.x = Math.PI + .95 - happy * 1.45 } };
}

// opts: skin, top (киім түсі), top2, pants, hat: 'kalpak' | 'kimeshek' | 'cap' | 'tub' (тақия) | 'hair' | 'none', hair, beard, apron, sitting, scale
HEROES.person = function (o = {}) {
  const { x = 0, y = 0, z = 0, turn = 0, scale = 1, skin = '#e9b48e', top = '#4f8fe6', top2 = '#3a74c4', pants = '#2c3446', hat = 'hair', hair = '#2a1a12',
    beard = null, apron = false, sitting = false, female = false, pose = 'idle', seed = 1 } = o;
  const root = new THREE.Group(); root.position.set(x, y, z); root.rotation.y = turn; root.scale.setScalar(scale); PARENT.add(root);
  const skinM = SM(skin, { emissive: '#4a2a18', emissiveIntensity: .2 }), topM = SM(top), top2M = SM(top2), pantsM = SM(pants);
  if (!sitting) {
    for (const s of [-1, 1]) {
      add(new THREE.CapsuleGeometry(.24, 1.0, 6, 10), pantsM, s * .28, .8, 0, root);
      add(new THREE.SphereGeometry(.28, 16, 12), SM('#3a2a20'), s * .28, .14, .1, root).scale.set(1, .55, 1.4);
    }
  } else {
    for (const s of [-1, 1]) { const l = add(new THREE.CapsuleGeometry(.24, .8, 6, 10), pantsM, s * .3, .25, .45, root); l.rotation.x = Math.PI / 2 }
  }
  const body = new THREE.Group(); body.position.set(0, sitting ? .2 : 1.45, 0); root.add(body);
  const torso = add(new THREE.CapsuleGeometry(.66, .85, 8, 20), topM, 0, .62, 0, body); torso.scale.z = .75;
  if (female) { const sk = add(new THREE.CylinderGeometry(.62, .9, .9, 24), topM, 0, sitting ? .1 : -.25, 0, body); }
  add(new THREE.BoxGeometry(.18, 1.2, .08), top2M, 0, .62, .5, body); // шапан жиегі / өрнек жолақ
  if (apron) add(new THREE.BoxGeometry(.9, 1.1, .06), SM('#f4f1ea'), 0, .35, .52, body);
  const arms = [-1, 1].map(s => {
    const sh = new THREE.Group(); sh.position.set(s * .78, 1.2, 0); body.add(sh);
    add(new THREE.CapsuleGeometry(.19, .7, 6, 10), topM, 0, -.42, 0, sh);
    const hand = add(new THREE.SphereGeometry(.18, 14, 10), skinM, 0, -.92, .02, sh);
    return { sh, hand };
  });
  const head = new THREE.Group(); head.position.set(0, 2.42, 0); body.add(head);
  add(new THREE.SphereGeometry(.82, 40, 30), skinM, 0, .5, 0, head).scale.set(.95, 1.02, .95);
  for (const s of [-1, 1]) add(new THREE.SphereGeometry(.16, 12, 10), skinM, s * .8, .45, 0, head).scale.set(.5, 1, .8);
  const hairM = SM(hair, { roughness: .8 });
  if (hat === 'hair' || hat === 'tub') { const h = add(new THREE.SphereGeometry(.87, 40, 20, 0, Math.PI * 2, 0, Math.PI * .46), hairM, 0, .56, -.04, head); h.rotation.x = -.35 }
  if (hat === 'tub') { add(new THREE.CylinderGeometry(.62, .66, .32, 24), SM('#1d1d24'), 0, 1.25, -.05, head); add(new THREE.TorusGeometry(.64, .03, 6, 24), SM('#e8c25a', { metalness: .5, roughness: .4 }), 0, 1.12, -.05, head).rotation.x = Math.PI / 2 }
  if (hat === 'kalpak') {
    const kp = add(new THREE.ConeGeometry(.82, 1.25, 4, 1), SM('#f3efe4', { roughness: .9 }), 0, 1.5, -.05, head); kp.rotation.y = Math.PI / 4;
    add(new THREE.CylinderGeometry(.92, .92, .14, 4, 1, true), SM('#1d1d24', { side: THREE.DoubleSide }), 0, .98, -.05, head).rotation.y = Math.PI / 4;
  }
  if (hat === 'kimeshek') {
    const km = add(new THREE.SphereGeometry(.98, 40, 30), SM('#f6f4ee', { roughness: .9, side: THREE.DoubleSide }), 0, .55, -.08, head); km.scale.set(1.0, 1.08, 1.0);
    // бетті ашатын тесік — алдыңғы жақты кесу орнына бетті алға шығарамыз
    km.geometry = (() => { const g = new THREE.SphereGeometry(.98, 40, 30), p = g.attributes.position, idx = g.index.array, keep = [];
      for (let i = 0; i < idx.length; i += 3) { let cx = 0, cy = 0, cz = 0; for (let k = 0; k < 3; k++) { cx += p.getX(idx[i + k]); cy += p.getY(idx[i + k]); cz += p.getZ(idx[i + k]) } cx /= 3; cy /= 3; cz /= 3;
        if (!(cz > .25 && (cx / .62) ** 2 + ((cy + .02) / .72) ** 2 < 1)) keep.push(idx[i], idx[i + 1], idx[i + 2]) } g.setIndex(keep); g.computeVertexNormals(); return g })();
    add(new THREE.TorusGeometry(.95, .06, 8, 40), SM('#c23a3a'), 0, 1.18, -.1, head).rotation.x = Math.PI / 2 - .3;
  }
  if (hat === 'cap') add(new THREE.CylinderGeometry(.7, .75, .55, 24), SM('#ffffff'), 0, 1.3, -.05, head);
  const eyes = [makeEye(head, -.28, .6, .66, .16, '#3b2a1e', skin), makeEye(head, .28, .6, .66, .16, '#3b2a1e', skin)];
  const browM = SM(beard ? '#d8d4cc' : hair);
  for (const s of [-1, 1]) { const b = add(new THREE.CapsuleGeometry(.035, .16, 4, 8), browM, s * .28, .84, .72, head); b.rotation.z = Math.PI / 2 }
  add(new THREE.SphereGeometry(.15, 16, 12), SM(skin, { emissive: '#4a2a18', emissiveIntensity: .25 }), 0, .4, .84, head);
  const mouth = add(new THREE.SphereGeometry(.12, 16, 12), SM('#5a1626'), 0, .14, .78, head); mouth.scale.set(1.2, .2, .4);
  const smile = add(new THREE.TorusGeometry(.12, .022, 8, 20, Math.PI), SM('#5a1626'), 0, .18, .8, head); smile.rotation.z = Math.PI;
  for (const s of [-1, 1]) add(new THREE.SphereGeometry(.12, 10, 8), new THREE.MeshStandardMaterial({ color: '#ff8a8a', transparent: true, opacity: .45 }), s * .5, .3, .66, head).scale.set(1.2, .7, .3);
  if (beard) { const bd = add(new THREE.SphereGeometry(.42, 20, 16), SM(beard, { roughness: .9 }), 0, -.12, .52, head); bd.scale.set(1, 1.15, .7);
    add(new THREE.CapsuleGeometry(.05, .3, 4, 8), SM(beard), -.15, .28, .82, head).rotation.z = Math.PI / 2 - .3; add(new THREE.CapsuleGeometry(.05, .3, 4, 8), SM(beard), .15, .28, .82, head).rotation.z = Math.PI / 2 + .3; smile.position.y = .05; smile.position.z = .86 }
  const prop = new THREE.Group(); arms[1].hand.add(prop);
  return {
    root, head, prop, arms,
    update(t, me) {
      const ph = t + seed * 1.7;
      body.rotation.x = Math.sin(ph * 1.6) * .015; head.rotation.y = Math.sin(ph * .6) * .12; head.rotation.z = Math.sin(ph * .9) * .03;
      const blink = (ph % 3.6) > 3.45 ? .05 : 1; eyes.forEach(e => e.set(blink, me.happy ?? .5));
      const talk = me.talk ? Math.abs(Math.sin(t * 11)) * .6 : 0;
      mouth.visible = talk > .1; smile.visible = !mouth.visible; mouth.scale.y = .2 + talk * 1.5;
      arms[0].sh.rotation.set(0, 0, -.1); arms[1].sh.rotation.set(0, 0, .1);
      const p = me.pose || pose, u = me.u ?? 0;
      if (p === 'offer') { const k = ease(u * 2.5); arms[1].sh.rotation.set(-1.25 * k, 0, .15); body.rotation.x = .08 * k }
      if (p === 'pour') { arms[1].sh.rotation.set(-1.0, 0, .35 + Math.sin(t * 1.2) * .05); arms[0].sh.rotation.set(-.9, 0, -.3); head.rotation.x = .25 }
      if (p === 'receive') { arms[0].sh.rotation.set(-1.0, 0, -.25); arms[1].sh.rotation.set(-1.0, 0, .25) }
      if (p === 'slap') { const s = (Math.sin(t * 3.2) + 1) / 2; arms[1].sh.rotation.set(-1.1 - s * .5, 0, .2); body.rotation.x = .12 }
      if (p === 'laugh') { body.position.y = (sitting ? .2 : 1.45) + Math.abs(Math.sin(t * 8)) * .04; head.rotation.x = -.1 + Math.sin(t * 8) * .05; mouth.visible = true; smile.visible = false; mouth.scale.y = 1.4; eyes.forEach(e => e.set(blink, 1)) }
      if (p === 'wave') arms[0].sh.rotation.set(0, 0, -2.6 + Math.sin(t * 8) * .3);
      if (p === 'look') { head.rotation.y = .0; head.rotation.x = -.15 }
    },
  };
};
