/* Rooms3d.js v7 (2026-12-08) 점프·달리기·시점 버튼·단서 이야기·이모티콘·친구 아바타 */
/* rooms3d.js — 탈출 아카데미: 벽의 문양을 만지면 문제가 열리는 3D 방 5개
   사용법
     Rooms3D.mount(상자요소)                 처음 한 번(또는 상자를 바꿀 때) 호출
     Rooms3D.enter(방번호0~4, {figure:"3d:pyramid(4)", onTap:함수, noTarget:true/false, glyphDeg:신탁 위치 각도})
     (noTarget:false 이면 캐릭터를 움직여 방 안의 '신탁'에 다가가 만지면 onTap 이 불립니다)
     Rooms3D.panelOpen(true/false)           문제 카드를 열고 닫을 때 알려 주기
     Rooms3D.solve()                         정답을 맞혔을 때(문양이 초록색)
     Rooms3D.openDoor()                      왕의 문이 열리는 모습
     Rooms3D.pause(true/false)               화면 그리기를 멈추기/다시 하기
*/
window.Rooms3D = (function () {
  "use strict";
  if (!window.THREE) { return { mount: function () { }, enter: function () { }, panelOpen: function () { }, solve: function () { }, openDoor: function () { }, pause: function () { }, ok: false } }
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var view = null, renderer = null, chip = null, scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(72, 1, 0.1, 60);
  camera.position.set(0, 1.6, 0); camera.rotation.order = 'YXZ';
  var yaw = 0, pitch = 0.02, drag = false, lx = 0, ly = 0, touched = false, dn = { x: 0, y: 0 };
  var target = null, focusing = false, roomT0 = 0, ray = new THREE.Raycaster(), figSpec = null;
  var lastPed = null, fx = null, cur = null, curIdx = -1, startT = performance.now(), panel = false, paused = false, opts = {}, chipTxt = '';

  /* ---------- 재료 ---------- */
  function brickTex(base, mortar, rows, cols, rep) {
    var c = document.createElement('canvas'); c.width = c.height = 256; var x = c.getContext('2d');
    x.fillStyle = mortar; x.fillRect(0, 0, 256, 256);
    var rh = 256 / rows, bw = 256 / cols;
    for (var r = 0; r < rows; r++) {
      for (var k = -1; k < cols; k++) {
        var off = (r % 2) ? bw / 2 : 0, v = (Math.sin(r * 12.9 + k * 78.2) * 43758) % 1, s = Math.abs(v) * 30 - 15;
        x.fillStyle = 'rgb(' + Math.max(0, Math.min(255, base[0] + s)) + ',' + Math.max(0, Math.min(255, base[1] + s)) + ',' + Math.max(0, Math.min(255, base[2] + s)) + ')';
        x.fillRect(k * bw + off + 2, r * rh + 2, bw - 4, rh - 4);
      }
    }
    var t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); return t;
  }
  function glyphTex(bg, fg) {
    var c = document.createElement('canvas'); c.width = 128; c.height = 160; var x = c.getContext('2d');
    x.fillStyle = bg; x.fillRect(0, 0, 128, 160); x.strokeStyle = fg; x.fillStyle = fg; x.lineWidth = 5; x.lineCap = 'round';
    x.strokeRect(8, 8, 112, 144);
    x.beginPath(); x.ellipse(64, 42, 30, 16, 0, 0, 6.3); x.stroke(); x.beginPath(); x.arc(64, 42, 7, 0, 6.3); x.fill();
    x.beginPath(); x.moveTo(64, 66); x.lineTo(64, 82); x.stroke();
    x.beginPath(); x.arc(64, 98, 12, 0, 6.3); x.stroke(); x.beginPath(); x.moveTo(64, 110); x.lineTo(64, 146); x.moveTo(48, 124); x.lineTo(80, 124); x.stroke();
    return new THREE.CanvasTexture(c);
  }
  function mat(color, o) { o = o || {}; return new THREE.MeshStandardMaterial(Object.assign({ color: color, roughness: .8, metalness: .05 }, o)) }
  function place(o, deg, R, y) { var t = deg * Math.PI / 180; o.position.set(R * Math.sin(t), y || 0, -R * Math.cos(t)); o.lookAt(0, o.position.y, 0); return o }
  function chamber(wallBase, mortar, floorMat, ceilCol, wallRep) {
    var g = new THREE.Group();
    var wall = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 6.4, 40, 1, true), new THREE.MeshStandardMaterial({ map: brickTex(wallBase, mortar, 8, 5, [wallRep || 7, 1]), side: THREE.BackSide, roughness: .9 }));
    wall.position.y = 3.2; g.add(wall);
    var fl = new THREE.Mesh(new THREE.CircleGeometry(9, 40), floorMat); fl.rotation.x = -Math.PI / 2; g.add(fl);
    var ce = new THREE.Mesh(new THREE.CircleGeometry(9, 40), new THREE.MeshStandardMaterial({ color: ceilCol, roughness: 1 })); ce.rotation.x = Math.PI / 2; ce.position.y = 6.4; g.add(ce);
    return g;
  }
  function flame(h, color) { var m = new THREE.Mesh(new THREE.ConeGeometry(h * .28, h, 10), new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: .92 })); m.position.y = h / 2; return m }
  function torch(deg, R, flames) {
    var g = new THREE.Group();
    var p = new THREE.Mesh(new THREE.CylinderGeometry(.05, .07, 1.3, 8), mat(0x5a3a18)); p.position.y = .65; g.add(p);
    var f = flame(.5, 0xffa21f); f.position.y = 1.5; g.add(f); flames.push(f);
    place(g, deg, R - .4, 1.2); g.rotation.set(0, 0, 0); return g;
  }
  function embers(n, color, spread, top) {
    var pos = new Float32Array(n * 3), i; for (i = 0; i < n; i++) { pos[i * 3] = (Math.random() - .5) * spread; pos[i * 3 + 1] = Math.random() * top; pos[i * 3 + 2] = (Math.random() - .5) * spread }
    var geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    var pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: color, size: .07, transparent: true, opacity: .85, blending: THREE.AdditiveBlending, depthWrite: false }));
    pts.userData = { n: n, top: top }; return pts;
  }
  function stepEmbers(p, dt, speed) { var a = p.geometry.attributes.position, i; for (i = 0; i < p.userData.n; i++) { var y = a.getY(i) + dt * speed * (0.5 + ((i * 37) % 10) / 10); if (y > p.userData.top) y = 0; a.setY(i, y) } a.needsUpdate = true }
  function shaft(x, z, color, h) { var m = new THREE.Mesh(new THREE.CylinderGeometry(.35, .9, h || 6.4, 16, 1, true), new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: .1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); m.position.set(x, (h || 6.4) / 2, z); return m }

  /* ---------- 받침대와 떠 있는 입체도형 ---------- */
  function polyGroup(kind, n, color) {
    var R = 1.0, h = 1.5, r2 = .55, off = -Math.PI / 2, V = [], F = [], i;
    function ring(rad, y) { var a = []; for (var k = 0; k < n; k++) { var t = 2 * Math.PI * k / n + off; a.push(new THREE.Vector3(rad * Math.cos(t), y, rad * Math.sin(t))) } return a }
    var bot = ring(R, -h / 2);
    if (kind === 'pyramid') { V = bot.concat([new THREE.Vector3(0, h / 2, 0)]); var b0 = []; for (i = 0; i < n; i++)b0.push(i); F.push(b0); for (i = 0; i < n; i++)F.push([i, (i + 1) % n, n]) }
    else { V = bot.concat(ring(kind === 'prism' ? R : r2, h / 2)); var bb = [], tt = []; for (i = 0; i < n; i++) { bb.push(i); tt.push(n + i) } F.push(bb); F.push(tt); for (i = 0; i < n; i++)F.push([i, (i + 1) % n, n + (i + 1) % n, n + i]) }
    var g = new THREE.Group(), lp = [];
    F.forEach(function (f) {
      var pos = []; for (var k = 1; k < f.length - 1; k++) { [f[0], f[k], f[k + 1]].forEach(function (ix) { pos.push(V[ix].x, V[ix].y, V[ix].z) }) }
      var geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.computeVertexNormals();
      g.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: color, roughness: .4, emissive: color, emissiveIntensity: .25, flatShading: true, side: THREE.DoubleSide, transparent: true, opacity: .92 })));
      f.forEach(function (a, k) { var c = f[(k + 1) % f.length]; lp.push(V[a].x, V[a].y, V[a].z, V[c].x, V[c].y, V[c].z) })
    });
    var lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
    g.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0xfff2c0 })));
    return g;
  }
  function pedestal(kind, n, color, glow) {
    if (figSpec) { kind = figSpec.kind; n = figSpec.n }
    var g = new THREE.Group();
    var base = new THREE.Mesh(new THREE.CylinderGeometry(.75, .95, 1.1, 24), mat(0x8a7350, { roughness: .7 })); base.position.y = .55; g.add(base);
    var top = new THREE.Mesh(new THREE.CylinderGeometry(.85, .85, .1, 24), mat(0xd8b24a, { metalness: .8, roughness: .3 })); top.position.y = 1.15; g.add(top);
    var ring = new THREE.Mesh(new THREE.TorusGeometry(.95, .03, 8, 40), new THREE.MeshBasicMaterial({ color: glow })); ring.rotation.x = Math.PI / 2; ring.position.y = 1.2; g.add(ring);
    var s = polyGroup(kind, n, color); s.position.y = 1.95; s.scale.setScalar(.7); g.add(s);
    var pl = new THREE.PointLight(glow, .9, 6); pl.position.y = 2.3; g.add(pl);
    g.position.set(0, 0, -3.4);
    lastPed = { obj: g, spin: s, ring: ring, light: pl };
    return lastPed;
  }

  /* ---------- 방 5개 ---------- */
  var ROOMS = [
    { gdeg: 72, name: '모래시계의 방', fog: 0x2a1c0a, amb: 0xffe2a8, build: buildSand },
    { gdeg: -78, name: '거울의 방', fog: 0x08242b, amb: 0xbfeaf2, build: buildMirror },
    { gdeg: 84, name: '불꽃의 방', fog: 0x2a0c08, amb: 0xffb08a, build: buildFire },
    { gdeg: -72, name: '보물의 방', fog: 0x14122e, amb: 0xe8e0ff, build: buildTreasure },
    { gdeg: 0, king: true, name: '왕의 문', fog: 0x1a1206, amb: 0xffeaa0, build: buildKing }
  ];

  function buildSand() {
    var g = new THREE.Group(), up = [], flames = [];
    var sand = new THREE.CanvasTexture((function () { var c = document.createElement('canvas'); c.width = c.height = 128; var x = c.getContext('2d'); x.fillStyle = '#d9b66a'; x.fillRect(0, 0, 128, 128); for (var i = 0; i < 900; i++) { x.fillStyle = 'rgba(' + (150 + Math.random() * 80 | 0) + ',' + (110 + Math.random() * 60 | 0) + ',60,.35)'; x.fillRect(Math.random() * 128, Math.random() * 128, 2, 2) } return c })());
    sand.wrapS = sand.wrapT = THREE.RepeatWrapping; sand.repeat.set(6, 6);
    g.add(chamber([205, 170, 110], '#7a5a2a', new THREE.MeshStandardMaterial({ map: sand, roughness: 1 }), 0x3a2a12));
    // 모래언덕
    [[20, 7.4], [80, 7.8], [140, 7.5], [200, 7.6], [260, 7.7], [320, 7.4]].forEach(function (p) { var d = new THREE.Mesh(new THREE.SphereGeometry(2.4, 18, 10), new THREE.MeshStandardMaterial({ color: 0xd2a95a, roughness: 1 })); d.scale.set(1.2, .3, 1); place(d, p[0], p[1], 0); g.add(d) });
    // 상형문자 판
    [-150, -100, -40, 40, 100, 150, 180].forEach(function (a) { var m = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2), new THREE.MeshStandardMaterial({ map: glyphTex('#8a6a38', '#ffd98a'), roughness: .9 })); place(m, a, 8.85, 3.2); g.add(m) });
    // 횃불
    [-20, 20, -120, 120].forEach(function (a) { g.add(torch(a, 8.7, flames)) });
    var l1 = new THREE.PointLight(0xffa24a, 1.1, 14); l1.position.set(0, 3.6, 0); g.add(l1);
    // 큰 모래시계
    var hg = new THREE.Group();
    var glass = new THREE.MeshStandardMaterial({ color: 0xcfeaf5, transparent: true, opacity: .28, roughness: .1, metalness: .1, side: THREE.DoubleSide });
    var gold = mat(0xd8b24a, { metalness: .8, roughness: .3 });
    [.1, 3.2].forEach(function (y) { var d = new THREE.Mesh(new THREE.CylinderGeometry(.95, .95, .2, 24), gold); d.position.y = y; hg.add(d) });
    [0, 2.1, 4.2].forEach(function (a) { var p = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 3.1, 8), gold); p.position.set(.8 * Math.cos(a), 1.65, .8 * Math.sin(a)); hg.add(p) });
    var uc = new THREE.Mesh(new THREE.ConeGeometry(.78, 1.4, 24, 1, true), glass); uc.rotation.x = Math.PI; uc.position.y = 2.4; hg.add(uc);
    var lc = new THREE.Mesh(new THREE.ConeGeometry(.78, 1.4, 24, 1, true), glass); lc.position.y = .9; hg.add(lc);
    var sm = new THREE.MeshStandardMaterial({ color: 0xe9c46a, roughness: 1 });
    var us = new THREE.Mesh(new THREE.ConeGeometry(.7, 1.2, 20), sm); us.rotation.x = Math.PI; us.position.y = 2.45; hg.add(us);
    var ls = new THREE.Mesh(new THREE.ConeGeometry(.6, .9, 20), sm); ls.position.y = .65; hg.add(ls);
    var st = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, 1.25, 6), sm); st.position.y = 1.65; hg.add(st);
    place(hg, -62, 6.2, 0); g.add(hg);
    var ped = pedestal('pyramid', 4, 0x1f4fa0, 0xffd98a); g.add(ped.obj);
    return {
      group: g, update: function (t, dt) {
        var f = (t % 8) / 8; us.scale.set(1 - f * .8, 1 - f * .95, 1 - f * .8); us.position.y = 2.45 - (f * .5); ls.scale.set(.4 + f * .6, .3 + f * .7, .4 + f * .6);
        flames.forEach(function (m, i) { m.scale.set(1, .85 + .3 * Math.sin(t * 14 + i * 2), 1) });
        ped.spin.rotation.y += dt * .8; ped.ring.rotation.z += dt;
      }
    };
  }

  function buildMirror() {
    var g = new THREE.Group(), mirrors = [], crystals = [];
    var floor = new THREE.MeshStandardMaterial({ color: 0x14515d, roughness: .12, metalness: .6 });
    g.add(chamber([30, 95, 108], '#0c2a30', floor, 0x061a1f, 6));
    g.add(new THREE.AmbientLight(0x9fe8f5, .0));
    var tex = (function () { var c = document.createElement('canvas'); c.width = 64; c.height = 128; var x = c.getContext('2d'); var gr = x.createLinearGradient(0, 0, 64, 128); gr.addColorStop(0, '#e8fdff'); gr.addColorStop(.5, '#6fd0e0'); gr.addColorStop(1, '#2a8aa0'); x.fillStyle = gr; x.fillRect(0, 0, 64, 128); x.strokeStyle = 'rgba(255,255,255,.7)'; x.lineWidth = 5; x.beginPath(); x.moveTo(8, 110); x.lineTo(46, 14); x.stroke(); return new THREE.CanvasTexture(c) })();
    for (var k = 0; k < 7; k++) {
      var a = k * (360 / 7) + 25, gm = new THREE.Group();
      var fr = new THREE.Mesh(new THREE.TorusGeometry(.95, .09, 10, 40), mat(0xd8b24a, { metalness: .85, roughness: .3 })); fr.scale.set(1, 1.55, 1); gm.add(fr);
      var mi = new THREE.Mesh(new THREE.CircleGeometry(.95, 40), new THREE.MeshStandardMaterial({ map: tex, emissive: 0x2aa0b8, emissiveIntensity: .5, roughness: .1, metalness: .3 })); mi.scale.set(1, 1.55, 1); gm.add(mi);
      place(gm, a, 7.6, 2.4); gm.userData.y0 = 2.4; gm.userData.k = k; g.add(gm); mirrors.push(gm);
    }
    [[-3, -5], [3.4, -4.6], [5, 1], [-5.2, 1.5], [0, 5.5], [-2.6, 4.2], [3, 4.4]].forEach(function (p, i) { g.add(shaft(p[0], p[1], 0x7fe3ef, 6.4)) });
    for (var j = 0; j < 9; j++) { var cr = new THREE.Mesh(new THREE.OctahedronGeometry(.22 + .06 * (j % 3)), new THREE.MeshStandardMaterial({ color: 0xaaf2ff, emissive: 0x40c8e0, emissiveIntensity: .8, roughness: .1, flatShading: true })); var an = j * 40 * Math.PI / 180; cr.position.set(5.2 * Math.sin(an), 1.2 + (j % 4) * .5, -5.2 * Math.cos(an)); cr.userData.p = j; g.add(cr); crystals.push(cr) }
    var l = new THREE.PointLight(0x7fe3ef, 1.2, 16); l.position.set(0, 4.5, 0); g.add(l);
    var ped = pedestal('frustum', 4, 0x13807f, 0x9ff3ff); g.add(ped.obj);
    return {
      group: g, update: function (t, dt) {
        mirrors.forEach(function (m) { m.position.y = m.userData.y0 + Math.sin(t * .9 + m.userData.k) * .12 });
        crystals.forEach(function (c) { c.rotation.y += dt; c.rotation.x += dt * .6; c.position.y += Math.sin(t * 1.4 + c.userData.p) * .002 });
        ped.spin.rotation.y += dt * .8; ped.ring.rotation.z += dt;
      }
    };
  }

  function buildFire() {
    var g = new THREE.Group(), flames = [];
    var lava = new THREE.CanvasTexture((function () { var c = document.createElement('canvas'); c.width = c.height = 256; var x = c.getContext('2d'); x.fillStyle = '#2a0a04'; x.fillRect(0, 0, 256, 256); for (var i = 0; i < 46; i++) { var gr = x.createRadialGradient(0, 0, 2, 0, 0, 40); gr.addColorStop(0, '#ffd23a'); gr.addColorStop(.5, '#ff5a14'); gr.addColorStop(1, 'rgba(180,20,0,0)'); x.save(); x.translate(Math.random() * 256, Math.random() * 256); x.fillStyle = gr; x.beginPath(); x.arc(0, 0, 22 + Math.random() * 26, 0, 6.3); x.fill(); x.restore() } return c })());
    lava.wrapS = lava.wrapT = THREE.RepeatWrapping; lava.repeat.set(3, 3);
    var fl = new THREE.MeshStandardMaterial({ map: lava, emissive: 0xff4a10, emissiveMap: lava, emissiveIntensity: 1, roughness: .6 });
    g.add(chamber([70, 28, 24], '#120504', fl, 0x140403, 7));
    // 바위 길(받침대 쪽)
    var path = new THREE.Mesh(new THREE.CircleGeometry(2.6, 32), mat(0x2a1812, { roughness: .9 })); path.rotation.x = -Math.PI / 2; path.position.set(0, .02, -3.4); g.add(path);
    for (var k = 0; k < 7; k++) {
      var a = k * (360 / 7) + 20, gp = new THREE.Group();
      var p = new THREE.Mesh(new THREE.CylinderGeometry(.5, .7, 2.6, 10), mat(0x1c0f0a, { roughness: .9 })); p.position.y = 1.3; gp.add(p);
      var f = flame(1.4, 0xff7a1a); f.position.y = 3.3; gp.add(f); flames.push(f);
      var f2 = flame(.8, 0xffd23a); f2.position.y = 3.0; gp.add(f2); flames.push(f2);
      place(gp, a, 7, 0); gp.rotation.set(0, 0, 0); g.add(gp);
    }
    var em = embers(160, 0xffa33a, 16, 6); em.position.set(0, 0, 0); g.add(em);
    var l1 = new THREE.PointLight(0xff5a1a, 1.6, 16); l1.position.set(0, 2.4, 0); g.add(l1);
    var ped = pedestal('prism', 6, 0xb5432f, 0xffb870); g.add(ped.obj);
    return {
      group: g, update: function (t, dt) {
        lava.offset.x = t * .02; lava.offset.y = t * .015;
        flames.forEach(function (m, i) { m.scale.set(1 + .1 * Math.sin(t * 9 + i), .8 + .35 * Math.sin(t * 13 + i * 1.7), 1) });
        l1.intensity = 1.4 + .4 * Math.sin(t * 11); stepEmbers(em, dt, .7);
        ped.spin.rotation.y += dt * .8; ped.ring.rotation.z += dt;
      }
    };
  }

  function buildTreasure() {
    var g = new THREE.Group(), gems = [];
    var fl = new THREE.MeshStandardMaterial({ color: 0x6a5120, roughness: .5, metalness: .5 });
    g.add(chamber([60, 52, 110], '#1a1740', fl, 0x0c0a22, 6));
    var gold = mat(0xf1c232, { metalness: .9, roughness: .25, emissive: 0x5a3c00, emissiveIntensity: .35 });
    // 금화 더미
    [[-70, 6.6, 1.6], [-20, 7.4, 1.3], [48, 6.8, 1.7], [105, 7.2, 1.4], [160, 6.6, 1.8], [215, 7, 1.5], [270, 6.8, 1.6]].forEach(function (p) {
      var pile = new THREE.Group(); var cone = new THREE.Mesh(new THREE.ConeGeometry(p[2], p[2] * 1.2, 16), gold); cone.position.y = p[2] * .6; pile.add(cone);
      for (var i = 0; i < 14; i++) { var s = new THREE.Mesh(new THREE.SphereGeometry(.14 + Math.random() * .1, 8, 6), gold); var an = Math.random() * 6.28, r = Math.random() * p[2] * .9; s.position.set(r * Math.cos(an), .1 + Math.random() * .5, r * Math.sin(an)); pile.add(s) }
      place(pile, p[0], p[1], 0); pile.rotation.set(0, 0, 0); g.add(pile)
    });
    // 보물상자
    [[-100, 6.2], [0, 7.6], [75, 6.4], [190, 6.5], [250, 7.5]].forEach(function (p) {
      var ch = new THREE.Group(); var b = new THREE.Mesh(new THREE.BoxGeometry(1.3, .7, .8), mat(0x7a4a1c, { roughness: .7 })); b.position.y = .35; ch.add(b);
      var lid = new THREE.Mesh(new THREE.CylinderGeometry(.4, .4, 1.3, 12, 1, false, 0, Math.PI), mat(0x7a4a1c, { roughness: .7 })); lid.rotation.z = Math.PI / 2; lid.rotation.y = Math.PI / 2; lid.position.y = .7; ch.add(lid);
      var band = new THREE.Mesh(new THREE.BoxGeometry(1.34, .12, .84), gold); band.position.y = .5; ch.add(band);
      var glow = new THREE.Mesh(new THREE.SphereGeometry(.38, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffe27a })); glow.position.y = .78; glow.scale.set(1.4, .35, .9); ch.add(glow);
      place(ch, p[0], p[1], 0); g.add(ch)
    });
    // 보석
    var cols = [0xff4a6a, 0x4aa8ff, 0x6aff9a, 0xc46aff, 0xffd23a];
    for (var j = 0; j < 10; j++) { var gm = new THREE.Mesh(j % 2 ? new THREE.OctahedronGeometry(.3) : new THREE.IcosahedronGeometry(.26), new THREE.MeshStandardMaterial({ color: cols[j % 5], emissive: cols[j % 5], emissiveIntensity: .7, roughness: .15, flatShading: true })); var an = (j * 36 + 10) * Math.PI / 180; gm.position.set(5.4 * Math.sin(an), 1.4 + (j % 3) * .55, -5.4 * Math.cos(an)); gm.userData.p = j; g.add(gm); gems.push(gm) }
    [[-4, -4], [4.5, -3], [0, 5.6], [-5, 2]].forEach(function (p) { g.add(shaft(p[0], p[1], 0xffe27a, 6.4)) });
    var l = new THREE.PointLight(0xffd070, 1.3, 16); l.position.set(0, 4, 0); g.add(l);
    var ped = pedestal('pyramid', 6, 0x8a5a1a, 0xffe27a); g.add(ped.obj);
    return {
      group: g, update: function (t, dt) {
        gems.forEach(function (m) { m.rotation.y += dt * 1.2; m.position.y += Math.sin(t * 1.6 + m.userData.p) * .003 });
        ped.spin.rotation.y += dt * .8; ped.ring.rotation.z += dt;
      }
    };
  }

  function buildKing() {
    var g = new THREE.Group(), flames = [];
    var fl = new THREE.MeshStandardMaterial({ color: 0x3a2a10, roughness: .5, metalness: .4 });
    g.add(chamber([150, 120, 60], '#3a280c', fl, 0x1a1206, 6));
    var gold = mat(0xf1c232, { metalness: .9, roughness: .25, emissive: 0x6a4800, emissiveIntensity: .45 });
    var door = new THREE.Group();
    var light = new THREE.Mesh(new THREE.CircleGeometry(3.1, 40), new THREE.MeshBasicMaterial({ color: 0xfff2b0, transparent: true, opacity: .0 })); light.position.set(0, 2.9, -.2); door.add(light);
    var frame = new THREE.Mesh(new THREE.BoxGeometry(5.6, 6, .5), mat(0x2a1d0e, { roughness: .7 })); frame.position.set(0, 3, -.35); door.add(frame);
    var dl = new THREE.Group(), dr = new THREE.Group();
    function leaf(side) {
      var m = new THREE.Mesh(new THREE.BoxGeometry(2.5, 5.4, .3), gold); m.position.set(side * 1.25, 2.9, 0);
      var e = new THREE.Mesh(new THREE.BoxGeometry(2.1, 5, .06), mat(0xc99a2e, { metalness: .8, roughness: .4 })); e.position.set(side * 1.25, 2.9, .16); var gp = new THREE.Group(); gp.add(m); gp.add(e); return gp
    }
    dl.add(leaf(-1)); dr.add(leaf(1)); dl.position.x = -0; dr.position.x = 0; door.add(dl); door.add(dr);
    var rings = [];[.95, .7, .45].forEach(function (r, i) { var t = new THREE.Mesh(new THREE.TorusGeometry(r, .07, 10, 40), mat(i % 2 ? 0xfff2b0 : 0xd8b24a, { metalness: .8, roughness: .3 })); t.position.set(0, 2.9, .25); door.add(t); rings.push(t) });
    var kh = new THREE.Mesh(new THREE.CircleGeometry(.14, 16), new THREE.MeshBasicMaterial({ color: 0x120a02 })); kh.position.set(0, 2.9, .3); door.add(kh);
    door.position.set(0, 0, -8.2); g.add(door);
    [-15, 15, -55, 55].forEach(function (a) { g.add(torch(a, 8.4, flames)) });
    var l = new THREE.PointLight(0xffd070, 1.4, 16); l.position.set(0, 4, -2); g.add(l);
    var open = 0, target = 0;
    return {
      group: g, openDoor: function () { target = 1 }, reset: function () { target = 0 }, update: function (t, dt) {
        open += (target - open) * Math.min(1, dt * 1.8); dl.position.x = -open * 2.6; dr.position.x = open * 2.6; light.material.opacity = open * .9;
        rings.forEach(function (r, i) { r.rotation.z += dt * (i % 2 ? -.8 : .8) * (1 - open * .8) });
        flames.forEach(function (m, i) { m.scale.set(1, .85 + .3 * Math.sin(t * 14 + i * 2), 1) });
      }
    };
  }



  /* ============ 두 번째 시나리오: 타임머신 연구소 (톱니바퀴 / 얼음 동굴 / 네온 서버 / 별 / 시간의 문) ============ */
  function cvTex(w, h, fn, rep) { var c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); var t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (rep) t.repeat.set(rep[0], rep[1]); return t }
  function clockTex(bg, fg) {
    return cvTex(256, 256, function (x, w, h) {
      x.fillStyle = bg; x.beginPath(); x.arc(128, 128, 124, 0, 6.3); x.fill(); x.strokeStyle = fg; x.lineWidth = 8; x.beginPath(); x.arc(128, 128, 116, 0, 6.3); x.stroke();
      x.fillStyle = fg; x.font = 'bold 26px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      for (var k = 1; k <= 12; k++) { var a = k * Math.PI / 6 - Math.PI / 2; x.fillText(String(k), 128 + Math.cos(a) * 92, 128 + Math.sin(a) * 92) }
      for (k = 0; k < 60; k++) { var b = k * Math.PI / 30; x.lineWidth = k % 5 ? 2 : 4; x.beginPath(); x.moveTo(128 + Math.cos(b) * (k % 5 ? 108 : 102), 128 + Math.sin(b) * (k % 5 ? 108 : 102)); x.lineTo(128 + Math.cos(b) * 114, 128 + Math.sin(b) * 114); x.stroke() }
    })
  }
  function gear(r, n, th, color) {
    var g = new THREE.Group(), m = mat(color, { metalness: .75, roughness: .35 });
    var body = new THREE.Mesh(new THREE.CylinderGeometry(r, r, th, 36), m); body.rotation.x = Math.PI / 2; g.add(body);
    for (var k = 0; k < n; k++) { var a = k * 2 * Math.PI / n, t = new THREE.Mesh(new THREE.BoxGeometry(r * .3, r * .2, th), m); t.position.set(Math.cos(a) * r * 1.06, Math.sin(a) * r * 1.06, 0); t.rotation.z = a; g.add(t) }
    var dk = mat(0x1a1208, { metalness: .5, roughness: .6 });
    for (k = 0; k < 3; k++) { var sp = new THREE.Mesh(new THREE.BoxGeometry(r * 1.5, r * .34, th * 1.06), dk); sp.rotation.z = k * Math.PI / 3; g.add(sp) }
    var hub = new THREE.Mesh(new THREE.CylinderGeometry(r * .24, r * .24, th * 1.5, 16), m); hub.rotation.x = Math.PI / 2; g.add(hub);
    return g;
  }
  function buildGear() {
    var g = new THREE.Group(), gears = [], hands = [];
    var wallT = cvTex(256, 256, function (x, w, h) { x.fillStyle = '#3a2a14'; x.fillRect(0, 0, w, h); for (var r = 0; r < 8; r++) { x.fillStyle = r % 2 ? '#4a3518' : '#44301a'; x.fillRect(0, r * 32 + 2, w, 28); x.fillStyle = '#c9a24a'; for (var q = 0; q < 8; q++) { x.beginPath(); x.arc(q * 32 + 16, r * 32 + 16, 2.4, 0, 6.3); x.fill() } } }, [6, 1]);
    var wall = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 6.4, 40, 1, true), new THREE.MeshStandardMaterial({ map: wallT, side: THREE.BackSide, roughness: .7, metalness: .3 })); wall.position.y = 3.2; g.add(wall);
    var floorT = cvTex(256, 256, function (x, w, h) { x.fillStyle = '#2a1c0c'; x.fillRect(0, 0, w, h); for (var i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#3a2810' : '#33230e'; x.fillRect(i * 32, 0, 30, h) } }, [6, 6]);
    var fl = new THREE.Mesh(new THREE.CircleGeometry(9, 40), new THREE.MeshStandardMaterial({ map: floorT, roughness: .5, metalness: .35 })); fl.rotation.x = -Math.PI / 2; g.add(fl);
    var ce = new THREE.Mesh(new THREE.CircleGeometry(9, 40), new THREE.MeshStandardMaterial({ color: 0x1a1208, roughness: 1 })); ce.rotation.x = Math.PI / 2; ce.position.y = 6.4; g.add(ce);
    var cols = [0xc9a24a, 0xa8792a, 0xd8b24a, 0x8a5a1a];
    [[-150, 3.6, 2.4, 18], [-95, 2.2, 1.6, 12], [-40, 4.2, 2.0, 16], [30, 3.0, 2.8, 20], [85, 4.4, 1.7, 12], [140, 2.6, 2.2, 16], [190, 4.0, 1.5, 10], [-20, 1.6, 1.1, 9], [115, 1.4, 1.2, 10]].forEach(function (p, i) {
      var w = new THREE.Group(), gr = gear(p[2], p[3], .35, cols[i % 4]); w.add(gr); place(w, p[0], 8.6, p[1]); g.add(w); gears.push({ g: gr, s: (i % 2 ? 1 : -1) * (.5 / p[2]), a: i })
    });
    [-62, 160, -130].forEach(function (a, i) {
      var w = new THREE.Group(), f = new THREE.Mesh(new THREE.CircleGeometry(1.2, 40), new THREE.MeshStandardMaterial({ map: clockTex('#f3e2b0', '#4a3414'), roughness: .5 })); w.add(f);
      var hm = mat(0x1a1208), h1 = new THREE.Mesh(new THREE.BoxGeometry(.07, .7, .03), hm), h2 = new THREE.Mesh(new THREE.BoxGeometry(.05, .95, .03), hm);
      h1.geometry.translate(0, .3, 0); h2.geometry.translate(0, .42, 0); var hp = new THREE.Group(); hp.position.z = .04; hp.add(h1); hp.add(h2); w.add(hp); hands.push({ a: h1, b: h2, k: i });
      var rm = new THREE.Mesh(new THREE.TorusGeometry(1.2, .09, 8, 36), mat(0xd8b24a, { metalness: .8, roughness: .3 })); w.add(rm);
      place(w, a, 8.7, 4.6 - i * .4); g.add(w)
    });
    var pend = new THREE.Group(), rod = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, 4.4, 8), mat(0xd8b24a, { metalness: .8 })); rod.position.y = -2.2; pend.add(rod);
    var bob = new THREE.Mesh(new THREE.CylinderGeometry(.7, .7, .2, 28), mat(0xd8b24a, { metalness: .85, roughness: .25 })); bob.rotation.x = Math.PI / 2; bob.position.y = -4.5; pend.add(bob);
    var pw = new THREE.Group(); pw.add(pend); place(pw, -72, 7.2, 6.2); g.add(pw);
    var l = new THREE.PointLight(0xffc870, 2.2, 22); l.position.set(0, 4.4, 0); g.add(l); var l2 = new THREE.PointLight(0xffa850, 1.2, 16); l2.position.set(0, 2, 6); g.add(l2);
    var dust = embers(70, 0xffe2a0, 14, 5.5); g.add(dust);
    var ped = pedestal('pyramid', 4, 0xc9a24a, 0xffe090); g.add(ped.obj);
    return {
      group: g, update: function (t, dt) {
        gears.forEach(function (q) { q.g.rotation.z += dt * q.s });
        hands.forEach(function (q) { q.a.rotation.z = -t * (.6 + q.k * .2); q.b.rotation.z = -t * (.05 + q.k * .02) });
        pend.rotation.z = Math.sin(t * 1.6) * .35; stepEmbers(dust, dt, .12);
        ped.spin.rotation.y += dt * .8; ped.ring.rotation.z += dt;
      }
    };
  }
  function buildIce() {
    var g = new THREE.Group(), crys = [], snow;
    var wallT = brickTex([110, 160, 190], '#2b5a78', 8, 5, [7, 1]);
    var wall = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 6.4, 40, 1, true), new THREE.MeshStandardMaterial({ map: wallT, side: THREE.BackSide, roughness: .35, metalness: .15 })); wall.position.y = 3.2; g.add(wall);
    var fl = new THREE.Mesh(new THREE.CircleGeometry(9, 40), new THREE.MeshStandardMaterial({ color: 0x9fd8ee, roughness: .08, metalness: .55 })); fl.rotation.x = -Math.PI / 2; g.add(fl);
    var ce = new THREE.Mesh(new THREE.CircleGeometry(9, 40), new THREE.MeshStandardMaterial({ color: 0x2a5a78, roughness: .6 })); ce.rotation.x = Math.PI / 2; ce.position.y = 6.4; g.add(ce);
    var ice = new THREE.MeshStandardMaterial({ color: 0xbfeeff, roughness: .08, metalness: .1, transparent: true, opacity: .72, flatShading: true });
    for (var k = 0; k < 16; k++) { var h = 1.2 + (k * 37 % 10) * .28, cn = new THREE.Mesh(new THREE.ConeGeometry(.45 + (k % 3) * .18, h, 6), ice); cn.position.y = h / 2; place(cn, k * 22.5 + 7, 7 + ((k * 13) % 7) * .15, 0); cn.rotation.set(0, k, 0); cn.position.y = h / 2; g.add(cn) }
    for (k = 0; k < 14; k++) { var h2 = 1 + (k * 29 % 7) * .3, ic = new THREE.Mesh(new THREE.ConeGeometry(.28, h2, 6), ice); ic.rotation.x = Math.PI; place(ic, k * 25.7 + 4, 6.4 - ((k * 11) % 5) * .25, 0); ic.rotation.set(Math.PI, 0, 0); ic.position.y = 6.4 - h2 / 2; g.add(ic) }
    [[-60, 6.6], [75, 6.2], [165, 6.9]].forEach(function (p, i) {
      var blk = new THREE.Group(), bx = new THREE.Mesh(new THREE.BoxGeometry(2, 2.4, 1.2), ice); bx.position.y = 1.2; blk.add(bx);
      var cf = new THREE.Mesh(new THREE.CircleGeometry(.7, 32), new THREE.MeshBasicMaterial({ map: clockTex('#d8f6ff', '#1f5a78') })); cf.position.set(0, 1.2, .35); blk.add(cf);
      place(blk, p[0], p[1], 0); g.add(blk); crys.push(blk)
    });
    [[-3, -5], [3.4, -4.6], [5, 1], [-5.2, 1.5], [0, 5.5]].forEach(function (p) { g.add(shaft(p[0], p[1], 0x9fe8ff, 6.4)) });
    var N = 260, pos = new Float32Array(N * 3); for (var i = 0; i < N; i++) { pos[i * 3] = (Math.random() - .5) * 16; pos[i * 3 + 1] = Math.random() * 6.2; pos[i * 3 + 2] = (Math.random() - .5) * 16 }
    var sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    snow = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: .07, transparent: true, opacity: .9, depthWrite: false })); g.add(snow);
    var l = new THREE.PointLight(0x9fe8ff, 1.3, 16); l.position.set(0, 4.4, 0); g.add(l);
    var ped = pedestal('frustum', 4, 0x4ab8e0, 0xbff4ff); g.add(ped.obj);
    return {
      group: g, update: function (t, dt) {
        var a = snow.geometry.attributes.position; for (var i = 0; i < N; i++) { var y = a.getY(i) - dt * (.5 + ((i * 31) % 10) / 14); if (y < 0) y = 6.2; a.setY(i, y); a.setX(i, a.getX(i) + Math.sin(t + i) * .002) } a.needsUpdate = true;
        crys.forEach(function (c, i) { c.position.y = Math.sin(t * .8 + i) * .08 });
        ped.spin.rotation.y += dt * .8; ped.ring.rotation.z += dt;
      }
    };
  }
  function buildNeon() {
    var g = new THREE.Group(), leds = [], holo;
    var gridT = cvTex(256, 256, function (x, w, h) { x.fillStyle = '#08051a'; x.fillRect(0, 0, w, h); x.strokeStyle = '#ff4ad0'; x.lineWidth = 3; x.shadowColor = '#ff4ad0'; x.shadowBlur = 10; for (var i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(i * 64, 0); x.lineTo(i * 64, h); x.stroke(); x.beginPath(); x.moveTo(0, i * 64); x.lineTo(w, i * 64); x.stroke() } }, [8, 8]);
    var fl = new THREE.Mesh(new THREE.CircleGeometry(9, 40), new THREE.MeshStandardMaterial({ map: gridT, emissive: 0xff4ad0, emissiveMap: gridT, emissiveIntensity: .55, roughness: .3, metalness: .5 })); fl.rotation.x = -Math.PI / 2; g.add(fl);
    var wallT = cvTex(256, 256, function (x, w, h) { x.fillStyle = '#120a2c'; x.fillRect(0, 0, w, h); x.strokeStyle = '#19e6ff'; x.lineWidth = 2; x.shadowColor = '#19e6ff'; x.shadowBlur = 8; for (var r = 0; r < 4; r++) { x.strokeRect(6, r * 64 + 6, w - 12, 52) } x.fillStyle = '#19e6ff'; for (var q = 0; q < 10; q++)x.fillRect(14 + q * 24, r * 0 + 20 + ((q * 37) % 3) * 64, 10, 4) }, [6, 1]);
    var wall = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 6.4, 40, 1, true), new THREE.MeshStandardMaterial({ map: wallT, side: THREE.BackSide, roughness: .5, metalness: .4, emissive: 0x19e6ff, emissiveMap: wallT, emissiveIntensity: .35 })); wall.position.y = 3.2; g.add(wall);
    var ce = new THREE.Mesh(new THREE.CircleGeometry(9, 40), new THREE.MeshStandardMaterial({ color: 0x0a0620, roughness: .8 })); ce.rotation.x = Math.PI / 2; ce.position.y = 6.4; g.add(ce);
    for (var k = 0; k < 9; k++) {
      var rk = new THREE.Group(), body = new THREE.Mesh(new THREE.BoxGeometry(1.3, 3.4, .9), mat(0x1a1236, { metalness: .7, roughness: .35 })); body.position.y = 1.7; rk.add(body);
      for (var q = 0; q < 14; q++) { var c = [0x19e6ff, 0xff4ad0, 0x7aff9a][(k + q) % 3], lm = new THREE.Mesh(new THREE.PlaneGeometry(.12, .08), new THREE.MeshBasicMaterial({ color: c })); lm.position.set(-.45 + (q % 4) * .3, .6 + Math.floor(q / 4) * .7, .46); rk.add(lm); leds.push({ m: lm, s: k * 3.1 + q * 1.7 }) }
      place(rk, k * 40 + 10, 7.6, 0); g.add(rk)
    }
    holo = new THREE.Group();[1.1, .8, .5].forEach(function (r, i) { var rg = new THREE.Mesh(new THREE.TorusGeometry(r, .025, 8, 48), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xff4ad0 : 0x19e6ff })); rg.rotation.x = i * .9; holo.add(rg) });
    holo.position.set(0, 4.6, 0); g.add(holo);
    var cubes = []; for (k = 0; k < 8; k++) { var cb = new THREE.Mesh(new THREE.BoxGeometry(.2, .2, .2), new THREE.MeshBasicMaterial({ color: k % 2 ? 0xff4ad0 : 0x19e6ff, wireframe: true })); cb.userData.p = k; g.add(cb); cubes.push(cb) }
    var l1 = new THREE.PointLight(0xff4ad0, 1.2, 14); l1.position.set(-3, 3.6, 2); g.add(l1); var l2 = new THREE.PointLight(0x19e6ff, 1.2, 14); l2.position.set(3, 3.6, -2); g.add(l2);
    var ped = pedestal('prism', 5, 0xff4ad0, 0x9ff3ff); g.add(ped.obj);
    return {
      group: g, update: function (t, dt) {
        leds.forEach(function (q) { q.m.visible = Math.sin(t * 3 + q.s) > -.2 });
        holo.rotation.y += dt * .7; holo.children.forEach(function (r, i) { r.rotation.z += dt * (i + 1) * .4 });
        cubes.forEach(function (c) { var p = c.userData.p; c.position.set(Math.cos(t * .5 + p) * 5, 2 + Math.sin(t * .9 + p * 2) * 1.1, Math.sin(t * .5 + p) * 5); c.rotation.x += dt; c.rotation.y += dt * 1.3 });
        ped.spin.rotation.y += dt * .8; ped.ring.rotation.z += dt;
      }
    };
  }
  function buildStarRoom() {
    var g = new THREE.Group(), rings = [], planets = [];
    var skyT = cvTex(1024, 512, function (x, w, h) {
      x.fillStyle = '#04061a'; x.fillRect(0, 0, w, h); var gr = x.createLinearGradient(0, h * .3, w, h * .7); gr.addColorStop(0, 'rgba(80,60,160,0)'); gr.addColorStop(.5, 'rgba(120,100,220,.35)'); gr.addColorStop(1, 'rgba(80,60,160,0)'); x.fillStyle = gr; x.fillRect(0, 0, w, h);
      for (var i = 0; i < 900; i++) { var s = Math.random(); x.fillStyle = 'rgba(255,' + (235 + Math.random() * 20 | 0) + ',' + (200 + Math.random() * 55 | 0) + ',' + (.4 + s * .6) + ')'; x.beginPath(); x.arc(Math.random() * w, Math.random() * h, .5 + s * s * 1.8, 0, 6.3); x.fill() }
    });
    var sky = new THREE.Mesh(new THREE.SphereGeometry(30, 40, 20), new THREE.MeshBasicMaterial({ map: skyT, side: THREE.BackSide, fog: false })); g.add(sky);
    var fl = new THREE.Mesh(new THREE.CircleGeometry(9.4, 48), new THREE.MeshStandardMaterial({ color: 0x1a2260, roughness: .3, metalness: .6 })); fl.rotation.x = -Math.PI / 2; g.add(fl);
    var rim = new THREE.Mesh(new THREE.TorusGeometry(9.2, .14, 8, 64), new THREE.MeshBasicMaterial({ color: 0x9fb4ff })); rim.rotation.x = Math.PI / 2; rim.position.y = .1; g.add(rim);
    for (var k = 0; k < 12; k++) {
      var pl = new THREE.Mesh(new THREE.CylinderGeometry(.22, .3, 5, 10), mat(0x2a2f6a, { metalness: .5, roughness: .4 })); pl.position.y = 2.5; place(pl, k * 30, 9, 0); pl.position.y = 2.5; pl.rotation.set(0, 0, 0); g.add(pl);
      var tip = new THREE.Mesh(new THREE.SphereGeometry(.2, 12, 10), new THREE.MeshBasicMaterial({ color: 0x9fb4ff })); place(tip, k * 30, 9, 5.1); g.add(tip)
    }
    var ar = new THREE.Group();[[2.2, 0], [1.8, .9], [1.4, 1.7], [1.0, 2.5]].forEach(function (r, i) { var t = new THREE.Mesh(new THREE.TorusGeometry(r[0], .05, 8, 60), mat(0xd8b24a, { metalness: .9, roughness: .25 })); t.rotation.set(r[1], i * .7, 0); ar.add(t); rings.push(t) });
    var core = new THREE.Mesh(new THREE.SphereGeometry(.45, 20, 16), new THREE.MeshBasicMaterial({ color: 0xffe9a0 })); ar.add(core);
    [[0xff7a5a, .2, 3], [0x6ab0ff, .28, 4], [0xb86aff, .18, 5]].forEach(function (p, i) { var pm = new THREE.Mesh(new THREE.SphereGeometry(p[1], 14, 10), new THREE.MeshStandardMaterial({ color: p[0], emissive: p[0], emissiveIntensity: .4 })); ar.add(pm); planets.push({ m: pm, r: p[2] * .5 + .7, s: .5 - i * .12, a: i * 2 }) });
    place(ar, -70, 6.3, 3.2); g.add(ar);
    var N = 7; var shoot = []; for (k = 0; k < N; k++) { var sh = new THREE.Mesh(new THREE.CylinderGeometry(.01, .05, 1.4, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .9 })); sh.userData = { x: Math.random() * 20 - 10, y: 3 + Math.random() * 3, z: Math.random() * -12, v: 3 + Math.random() * 3, w: Math.random() * 3 }; g.add(sh); shoot.push(sh) }
    var l = new THREE.PointLight(0x9fb4ff, 2.0, 22); l.position.set(0, 4.2, 0); g.add(l); var l2 = new THREE.PointLight(0x6a7aff, 1.0, 16); l2.position.set(0, 2, 6); g.add(l2);
    var ped = pedestal('prism', 3, 0x6a7aff, 0xc8d4ff); g.add(ped.obj);
    return {
      group: g, update: function (t, dt) {
        rings.forEach(function (r, i) { r.rotation.y += dt * (.3 + i * .15); r.rotation.x += dt * .1 });
        planets.forEach(function (p) { p.a += dt * p.s; p.m.position.set(Math.cos(p.a) * p.r * 1.6, Math.sin(p.a * 1.3) * .6, Math.sin(p.a) * p.r * 1.6) });
        shoot.forEach(function (s) { var u = s.userData; u.w -= dt; if (u.w > 0) { s.visible = false; return } s.visible = true; u.x += u.v * dt; u.y -= u.v * dt * .5; s.position.set(u.x, u.y, u.z - 14); s.rotation.z = Math.PI / 2 + .5; if (u.x > 14) { u.x = -14; u.y = 4 + Math.random() * 3; u.w = 2 + Math.random() * 4 } });
        ped.spin.rotation.y += dt * .8; ped.ring.rotation.z += dt;
      }
    };
  }
  function buildTimeKing() {
    var g = new THREE.Group();
    var wallT = cvTex(256, 256, function (x, w, h) { x.fillStyle = '#10142a'; x.fillRect(0, 0, w, h); x.strokeStyle = '#6af0ff'; x.lineWidth = 2; x.shadowColor = '#6af0ff'; x.shadowBlur = 8; for (var r = 0; r < 4; r++)x.strokeRect(6, r * 64 + 6, w - 12, 52) }, [6, 1]);
    var wall = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 6.4, 40, 1, true), new THREE.MeshStandardMaterial({ map: wallT, side: THREE.BackSide, roughness: .5, metalness: .4, emissive: 0x6af0ff, emissiveMap: wallT, emissiveIntensity: .3 })); wall.position.y = 3.2; g.add(wall);
    var fl = new THREE.Mesh(new THREE.CircleGeometry(9, 40), new THREE.MeshStandardMaterial({ color: 0x151a3a, roughness: .25, metalness: .7 })); fl.rotation.x = -Math.PI / 2; g.add(fl);
    var ce = new THREE.Mesh(new THREE.CircleGeometry(9, 40), new THREE.MeshStandardMaterial({ color: 0x0a0e24, roughness: 1 })); ce.rotation.x = Math.PI / 2; ce.position.y = 6.4; g.add(ce);
    var door = new THREE.Group();
    var swirl = new THREE.Mesh(new THREE.CircleGeometry(2.6, 48), new THREE.MeshBasicMaterial({ map: cvTex(256, 256, function (x, w, h) { var gr = x.createRadialGradient(128, 128, 4, 128, 128, 126); gr.addColorStop(0, '#ffffff'); gr.addColorStop(.35, '#9ff6ff'); gr.addColorStop(.7, '#3a6aff'); gr.addColorStop(1, '#10142a'); x.fillStyle = gr; x.fillRect(0, 0, w, h); x.strokeStyle = 'rgba(255,255,255,.6)'; x.lineWidth = 4; for (var k = 0; k < 5; k++) { x.beginPath(); for (var a = 0; a < 6.3 * 1.6; a += .1) { var r = 6 + a * 18; x.lineTo(128 + Math.cos(a + k * 1.256) * r, 128 + Math.sin(a + k * 1.256) * r) } x.stroke() } }), transparent: true, opacity: 0 })); swirl.position.set(0, 2.9, -.1); door.add(swirl);
    var rings = [];[3.0, 2.7, 2.35].forEach(function (r, i) { var t = new THREE.Mesh(new THREE.TorusGeometry(r, .1, 10, 64), mat(i % 2 ? 0x6af0ff : 0xd8b24a, { metalness: .85, roughness: .3, emissive: i % 2 ? 0x1a8aa0 : 0x4a3000, emissiveIntensity: .5 })); t.position.set(0, 2.9, .1); door.add(t); rings.push(t) });
    var tick = new THREE.Mesh(new THREE.CircleGeometry(2.3, 48), new THREE.MeshBasicMaterial({ map: clockTex('rgba(10,14,40,.0)', '#6af0ff'), transparent: true, opacity: .0 })); tick.position.set(0, 2.9, .15); door.add(tick);
    var sh = mat(0x1a2244, { metalness: .8, roughness: .35, emissive: 0x0a1a3a, emissiveIntensity: .5 });
    var dl = new THREE.Mesh(new THREE.CircleGeometry(2.4, 40, Math.PI / 2, Math.PI), sh), dr = new THREE.Mesh(new THREE.CircleGeometry(2.4, 40, -Math.PI / 2, Math.PI), sh);
    dl.position.set(0, 2.9, .2); dr.position.set(0, 2.9, .2); door.add(dl); door.add(dr);
    var seam = new THREE.Mesh(new THREE.BoxGeometry(.06, 4.8, .05), new THREE.MeshBasicMaterial({ color: 0x6af0ff })); seam.position.set(0, 2.9, .25); door.add(seam);
    door.position.set(0, 0, -8.2); g.add(door);
    [-15, 15, -55, 55].forEach(function (a) { var pl = new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, 3.4, 8), new THREE.MeshBasicMaterial({ color: 0x6af0ff })); place(pl, a, 8.5, 1.7); pl.rotation.set(0, 0, 0); g.add(pl) });
    var l = new THREE.PointLight(0x6af0ff, 1.4, 16); l.position.set(0, 4, -2); g.add(l);
    var open = 0, target = 0;
    return {
      group: g, openDoor: function () { target = 1 }, reset: function () { target = 0 }, update: function (t, dt) {
        open += (target - open) * Math.min(1, dt * 1.8); dl.position.x = -open * 2.6; dr.position.x = open * 2.6; swirl.material.opacity = open * .95; swirl.rotation.z += dt * (1 + open * 3); seam.visible = open < .05;
        rings.forEach(function (r, i) { r.rotation.z += dt * (i % 2 ? -.8 : .8) * (1 - open * .8) });
      }
    };
  }
  var ROOMS_LAB = [
    { gdeg: 72, name: '톱니바퀴의 방', fog: 0x1a1206, amb: 0xffe2a8, build: buildGear },
    { gdeg: -78, name: '얼음 동굴의 방', fog: 0x0a2434, amb: 0xcfeeff, build: buildIce },
    { gdeg: 84, name: '네온 서버의 방', fog: 0x0a0620, amb: 0xc8a8ff, build: buildNeon },
    { gdeg: -72, name: '별의 방', fog: 0x04061a, amb: 0xb8c8ff, build: buildStarRoom },
    { gdeg: 0, king: true, name: '시간의 문', fog: 0x080a1c, amb: 0xa8e8ff, build: buildTimeKing }
  ];

  /* 연구소 방의 '문제 상자'와 '단서' */
  function buildOracleLab(i) {
    var g = new THREE.Group(), prop = new THREE.Group(), ups = [], col = 0xffe27a;
    var metal = mat(0x3a3f55, { metalness: .7, roughness: .35 }), brass = mat(0xd8b24a, { metalness: .85, roughness: .3 });
    if (i === 0) { /* 큰 시계 문자판 */
      var b = new THREE.Mesh(new THREE.CylinderGeometry(.5, .7, .9, 16), brass); b.position.y = .45; prop.add(b);
      var cf = new THREE.Mesh(new THREE.CircleGeometry(.85, 40), new THREE.MeshBasicMaterial({ map: clockTex('#f3e2b0', '#4a3414') })); cf.position.set(0, 1.8, .05); prop.add(cf);
      var rm = new THREE.Mesh(new THREE.TorusGeometry(.88, .07, 8, 40), brass); rm.position.set(0, 1.8, .05); prop.add(rm);
      var h1 = new THREE.Mesh(new THREE.BoxGeometry(.06, .6, .03), mat(0x1a1208)); h1.geometry.translate(0, .25, 0); var h2 = h1.clone(); h2.geometry = new THREE.BoxGeometry(.04, .45, .03); h2.geometry.translate(0, .18, 0);
      var hp = new THREE.Group(); hp.position.set(0, 1.8, .12); hp.add(h1); hp.add(h2); prop.add(hp); ups.push(function (t) { h1.rotation.z = -t * 1.4; h2.rotation.z = -t * .12 }); col = 0xffcf6a;
    } else if (i === 1) { /* 얼음 속 시계 */
      var ib = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.8, .9), new THREE.MeshStandardMaterial({ color: 0xbfeeff, roughness: .08, transparent: true, opacity: .62, flatShading: true })); ib.position.y = 1.0; prop.add(ib);
      var ck = new THREE.Mesh(new THREE.CircleGeometry(.5, 32), new THREE.MeshBasicMaterial({ map: clockTex('#e8fbff', '#1f5a78') })); ck.position.set(0, 1.1, .2); prop.add(ck);
      var gl = new THREE.PointLight(0x9fe8ff, 1.2, 5); gl.position.set(0, 1.1, .8); prop.add(gl); ups.push(function (t) { gl.intensity = 1 + .4 * Math.sin(t * 3) }); col = 0x9fe8ff;
    } else if (i === 2) { /* 홀로그램 단말기 */
      var cs = new THREE.Mesh(new THREE.BoxGeometry(1.3, .9, .8), metal); cs.position.y = .45; prop.add(cs);
      var sc = new THREE.Mesh(new THREE.PlaneGeometry(1.0, .55), new THREE.MeshBasicMaterial({ color: 0x19e6ff })); sc.position.set(0, .95, .28); sc.rotation.x = -.5; prop.add(sc);
      var hc = new THREE.Mesh(new THREE.OctahedronGeometry(.4), new THREE.MeshBasicMaterial({ color: 0xff4ad0, wireframe: true })); hc.position.y = 1.9; prop.add(hc); ups.push(function (t) { hc.rotation.y = t * 1.2; hc.rotation.x = t * .7; hc.position.y = 1.9 + Math.sin(t * 2) * .08 }); col = 0xff6ad5;
    } else { /* 별 망원경 */
      var tp = new THREE.Mesh(new THREE.CylinderGeometry(.05, .12, 1.5, 6), metal); tp.position.y = .75; prop.add(tp);
      var tube = new THREE.Mesh(new THREE.CylinderGeometry(.24, .32, 1.6, 16), mat(0xd8b24a, { metalness: .85, roughness: .3 })); tube.position.y = 1.7; tube.rotation.z = .8; prop.add(tube);
      var lens = new THREE.Mesh(new THREE.SphereGeometry(.28, 16, 12), new THREE.MeshBasicMaterial({ color: 0xc8d4ff })); lens.position.set(.62, 2.28, 0); prop.add(lens);
      var orb = embers(26, 0xc8d4ff, 1.2, 1.8); orb.position.set(0, 1.4, 0); prop.add(orb); ups.push(function (t, dt) { stepEmbers(orb, dt, .5); lens.scale.setScalar(1 + .15 * Math.sin(t * 4)) }); col = 0x9fb4ff;
    }
    g.add(prop); g.add(glowRing(col)); g.add(beam(col));
    var hit = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 2.6, 12), new THREE.MeshBasicMaterial({ visible: false })); hit.position.y = 1.3; g.add(hit);
    var halo = new THREE.Mesh(new THREE.CircleGeometry(.9, 28), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })); halo.rotation.x = -Math.PI / 2; halo.position.y = .05; g.add(halo);
    return { group: g, hit: hit, ups: ups, ring: g.children[1], beam: g.children[2], col: col, prop: prop, solved: false };
  }
  function buildClueLab(i) {
    var g = new THREE.Group(), ups = [], col = 0xffe27a, brass = mat(0xd8b24a, { metalness: .85, roughness: .3 });
    if (i === 0) { /* 태엽 열쇠 */
      var ring = new THREE.Mesh(new THREE.TorusGeometry(.28, .07, 8, 24), brass); ring.position.y = .9; g.add(ring);
      var shaft2 = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, .8, 8), brass); shaft2.position.y = .45; g.add(shaft2);
      var tooth = new THREE.Mesh(new THREE.BoxGeometry(.28, .08, .08), brass); tooth.position.set(.14, .1, 0); g.add(tooth);
      ups.push(function (t) { g.children[0].rotation.y = t * 2; shaft2.rotation.y = t * 2; tooth.rotation.y = t * 2 }); col = 0xffcf6a;
    } else if (i === 1) { /* 얼음 덩어리 */
      var ic = new THREE.Mesh(new THREE.OctahedronGeometry(.55), new THREE.MeshStandardMaterial({ color: 0xbfeeff, roughness: .08, transparent: true, opacity: .7, flatShading: true })); ic.position.y = .7; g.add(ic);
      var gm = new THREE.Mesh(new THREE.SphereGeometry(.18, 12, 10), new THREE.MeshBasicMaterial({ color: 0x7fe3ff })); gm.position.y = .7; g.add(gm);
      ups.push(function (t) { gm.scale.setScalar(1 + .25 * Math.sin(t * 4)); ic.rotation.y = t * .5 }); col = 0x9fe8ff;
    } else if (i === 2) { /* 작은 단말기 */
      var cs = new THREE.Mesh(new THREE.BoxGeometry(.8, .5, .6), mat(0x3a3f55, { metalness: .7, roughness: .35 })); cs.position.y = .25; g.add(cs);
      var sc = new THREE.Mesh(new THREE.PlaneGeometry(.6, .3), new THREE.MeshBasicMaterial({ color: 0x7aff9a })); sc.position.set(0, .6, .18); sc.rotation.x = -.9; g.add(sc);
      ups.push(function (t) { sc.material.color.setHex(Math.sin(t * 6) > 0 ? 0x7aff9a : 0x19e6ff) }); col = 0xff6ad5;
    } else { /* 별 렌즈 */
      var st = new THREE.Mesh(new THREE.CylinderGeometry(.18, .28, .5, 10), mat(0x3a3f6a, { metalness: .6 })); st.position.y = .25; g.add(st);
      var ls = new THREE.Mesh(new THREE.SphereGeometry(.34, 18, 14), new THREE.MeshStandardMaterial({ color: 0xc8d4ff, emissive: 0x6a7aff, emissiveIntensity: .8, roughness: .1 })); ls.position.y = .9; g.add(ls);
      var mini = [0, 1, 2].map(function (k) { var m = new THREE.Mesh(new THREE.OctahedronGeometry(.07), new THREE.MeshBasicMaterial({ color: 0xffffff })); g.add(m); return m });
      ups.push(function (t) { mini.forEach(function (m, k) { m.position.set(Math.cos(t * 1.5 + k * 2.1) * .6, .9 + Math.sin(t * 1.1 + k) * .2, Math.sin(t * 1.5 + k * 2.1) * .6) }) }); col = 0x9fb4ff;
    }
    g.add(glowRing(col)); var b = beam(col); b.scale.set(.6, .55, .6); b.position.y = 1.7; g.add(b);
    return { group: g, ups: ups, ring: g.children[g.children.length - 2], beam: b, col: col, done: false, i: i };
  }

  /* ---------- 만지면 문제가 나오는 문양 ---------- */
  function haloTex() { var c = document.createElement('canvas'); c.width = c.height = 128; var x = c.getContext('2d'); var g = x.createRadialGradient(64, 64, 6, 64, 64, 62); g.addColorStop(0, 'rgba(255,235,150,.95)'); g.addColorStop(.5, 'rgba(255,200,70,.45)'); g.addColorStop(1, 'rgba(255,200,70,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c) }
  function wrap(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a }
  function sway(t) { return Math.sin(t * .35) * .55 }

  /* ---------- 캐릭터(아바타) ---------- */
  var av = null, joy = { x: 0, y: 0 }, keys = {}, camTh = 0, camP = .25, orc = null, clue = null, stage = 'clue', cine = null, near = false, hintOver = '', hintT = 0, joyEl = null, avOn = false, avSpd = 0;
  function SFX(n, o) { try { if (window.Sfx) Sfx.play(n, o) } catch (e) { } }
  var WSND = { pyramid: ['dig', 'wipe', 'blow', 'clank'], lab: ['ratchet', 'ice', 'beep', 'lens'], ocean: ['bubble', 'clank', 'blow', 'beep'], space: ['beep', 'zap', 'lens', 'zap'], magic: ['magic', 'bubble', 'magic', 'whoosh'] };
  function workSnd() { var a = WSND[SCN] || WSND.pyramid; return a[Math.min(curIdx, 3)] }
  var stepT = 0, portal = null, arriveH = null, fin = null, SCN = 'pyramid', dev = null, K = 2.175, KS = 1, world = null, plats = [], star = null, gnd = 0, busy = null, runOn = false, vy = 0, jy = 0, camDir = 0, toastEl = null, toastT = 0, btnAct = null, btnRun = null, palEl = null, meSay = null, meSayT = 0, danceT = 0, remotes = {}, stT = 0, lastSent = '', orcRise = -1, burst = null;
  var AVCOL = [0x2b6fd6, 0xd6452b, 0x2ba85a, 0x8a4ad6, 0xd6a82b, 0x2bb5c9, 0xd62b8a, 0x6a7a2b];
  function colOf(id) { var h = 0, i; id = String(id || ''); for (i = 0; i < id.length; i++)h = (h * 31 + id.charCodeAt(i)) >>> 0; return AVCOL[h % AVCOL.length] }
  function textSprite(txt, fg, bg, fs) {
    var c = document.createElement('canvas'), x = c.getContext('2d'); fs = fs || 34; x.font = 'bold ' + fs + 'px "맑은 고딕",sans-serif';
    var w = Math.ceil(x.measureText(txt).width) + 36, h = fs + 22; c.width = w; c.height = h;
    x = c.getContext('2d'); x.font = 'bold ' + fs + 'px "맑은 고딕",sans-serif';
    x.fillStyle = bg; var r = h / 2; x.beginPath(); x.moveTo(r, 0); x.lineTo(w - r, 0); x.arc(w - r, r, r, -Math.PI / 2, Math.PI / 2); x.lineTo(r, h); x.arc(r, r, r, Math.PI / 2, Math.PI * 1.5); x.fill();
    x.fillStyle = fg; x.textBaseline = 'middle'; x.textAlign = 'center'; x.fillText(txt, w / 2, h / 2 + 2);
    var t = new THREE.CanvasTexture(c); var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false }));
    sp.scale.set(w / h * .42, .42, 1); sp.renderOrder = 10; return sp;
  }
  var FACE_TEX = null;
  function faceTex() {
    if (FACE_TEX) return FACE_TEX;
    var c = document.createElement('canvas'); c.width = c.height = 128; var x = c.getContext('2d');
    x.fillStyle = '#1a1a1a';
    x.beginPath(); x.ellipse(40, 52, 8, 13, 0, 0, 6.3); x.fill(); x.beginPath(); x.ellipse(88, 52, 8, 13, 0, 0, 6.3); x.fill();
    x.fillStyle = '#fff'; x.beginPath(); x.arc(43, 47, 3, 0, 6.3); x.fill(); x.beginPath(); x.arc(91, 47, 3, 0, 6.3); x.fill();
    x.strokeStyle = '#5a2a1a'; x.lineWidth = 6; x.lineCap = 'round'; x.beginPath(); x.arc(64, 66, 30, .25, Math.PI - .25); x.stroke();
    x.fillStyle = 'rgba(255,120,120,.35)'; x.beginPath(); x.ellipse(22, 74, 9, 6, 0, 0, 6.3); x.fill(); x.beginPath(); x.ellipse(106, 74, 9, 6, 0, 0, 6.3); x.fill();
    FACE_TEX = new THREE.CanvasTexture(c); return FACE_TEX;
  }
  var SKINS = [0xf6d2a8, 0xe8b98a, 0xc98e60, 0xf2c9a0, 0xffdcb8], HAIRC = [0x2a1a0e, 0x4a2a12, 0x111111, 0x7a4a1a, 0xb0802a, 0x6a2a2a], PANTS = [0x1c2038, 0x2a2a2a, 0x1f3a2a, 0x3a1f1f, 0x1c2f4a];
  /* 새 캐릭터 '모찌 탐험가': 동글동글한 몸 + 큰 머리 + 짧은 팔다리. 사람 모양 블록 캐릭터가 아니라 귀·머리띠·꼬리가 달린 작은 탐험 친구. */
  var FACE2 = null;
  function faceTex2() {
    if (FACE2) return FACE2;
    var c = document.createElement('canvas'); c.width = c.height = 128; var x = c.getContext('2d');
    [36, 92].forEach(function (cx) {
      x.fillStyle = '#17202e'; x.beginPath(); x.ellipse(cx, 54, 15, 19, 0, 0, 6.3); x.fill();
      x.fillStyle = '#fff'; x.beginPath(); x.arc(cx + 5, 46, 6.5, 0, 6.3); x.fill(); x.beginPath(); x.arc(cx - 5, 62, 3, 0, 6.3); x.fill();
    });
    x.strokeStyle = '#5a2a2a'; x.lineWidth = 5; x.lineCap = 'round'; x.beginPath(); x.arc(52, 82, 10, .1, Math.PI - .1); x.stroke(); x.beginPath(); x.arc(76, 82, 10, .1, Math.PI - .1); x.stroke();
    x.fillStyle = 'rgba(255,110,130,.45)'; x.beginPath(); x.ellipse(14, 82, 11, 7, 0, 0, 6.3); x.fill(); x.beginPath(); x.ellipse(114, 82, 11, 7, 0, 0, 6.3); x.fill();
    FACE2 = new THREE.CanvasTexture(c); return FACE2;
  }
  function makeAvatar(col, name) {
    var g = new THREE.Group();
    var h = (function () { var q = 0, i, id = String(col) + String(name || ''); for (i = 0; i < id.length; i++)q = (q * 31 + id.charCodeAt(i)) >>> 0; return q })();
    var base = new THREE.Color(col || 0x2b6fd6), light = base.clone().lerp(new THREE.Color(0xffffff), .5), dark = base.clone().multiplyScalar(.62);
    function em(c, r) { return mat(c, { roughness: r, emissive: c, emissiveIntensity: .3 }) }
    var M = em(base.getHex(), .5), L = em(light.getHex(), .55), D = em(dark.getHex(), .6), W = mat(0xffffff, { roughness: .6 }), shoe = mat(0x4a3426, { roughness: .6 });
    var accC = [0xffd23a, 0xff7ab0, 0x6aff9a, 0x5ac8ff][h % 4], acc = em(accC, .4), style = (h >> 2) % 4;
    /* 몸: 둥근 알 모양 + 배 + 스카프 + 둥근 가방 + 솜뭉치 꼬리 */
    var body = new THREE.Group(); body.position.y = .97; g.add(body);
    var tor = new THREE.Mesh(new THREE.SphereGeometry(.44, 24, 18), M); tor.scale.set(1, 1.05, .9); tor.position.y = -.1; body.add(tor);
    var belly = new THREE.Mesh(new THREE.SphereGeometry(.3, 20, 14), L); belly.scale.set(1, 1.1, .5); belly.position.set(0, -.13, .31); body.add(belly);
    var scarf = new THREE.Mesh(new THREE.TorusGeometry(.3, .07, 10, 24), acc); scarf.rotation.x = Math.PI / 2; scarf.position.y = .3; body.add(scarf);
    var pack = new THREE.Mesh(new THREE.SphereGeometry(.2, 14, 12), D); pack.scale.set(1, 1.1, .8); pack.position.set(0, -.05, -.4); body.add(pack);
    var flap = new THREE.Mesh(new THREE.SphereGeometry(.13, 12, 10), acc); flap.scale.set(1, .6, .6); flap.position.set(0, .06, -.5); body.add(flap);
    var tail = new THREE.Mesh(new THREE.SphereGeometry(.11, 12, 10), W); tail.position.set(0, -.38, -.4); body.add(tail);
    /* 머리: 큰 둥근 머리 + 얼굴 + 머리띠 + 귀(4가지 중 하나) */
    var head = new THREE.Group(); head.position.y = 1.5; g.add(head);
    var hm = new THREE.Mesh(new THREE.SphereGeometry(.4, 28, 20), L); hm.scale.set(1.05, .94, .98); head.add(hm);
    var fc = new THREE.Mesh(new THREE.PlaneGeometry(.58, .58), new THREE.MeshBasicMaterial({ map: faceTex2(), transparent: true })); fc.position.set(0, -.02, .385); head.add(fc);
    var band = new THREE.Mesh(new THREE.TorusGeometry(.39, .035, 8, 28), acc); band.rotation.x = Math.PI / 2; band.position.y = .17; head.add(band);
    if (style === 0) { [-1, 1].forEach(function (sx) { var e = new THREE.Mesh(new THREE.SphereGeometry(.14, 14, 12), M); e.position.set(sx * .27, .34, 0); head.add(e); var e2 = new THREE.Mesh(new THREE.SphereGeometry(.08, 12, 10), D); e2.position.set(sx * .27, .34, .08); head.add(e2) }) }
    else if (style === 1) { [-1, 1].forEach(function (sx) { var e = new THREE.Mesh(new THREE.CylinderGeometry(.075, .095, .5, 12), M); e.position.set(sx * .17, .55, 0); e.rotation.z = -sx * .2; head.add(e); var ec = new THREE.Mesh(new THREE.SphereGeometry(.095, 12, 10), M); ec.position.set(sx * .17 + (-sx * -.05), .8, 0); head.add(ec); var ei = new THREE.Mesh(new THREE.CylinderGeometry(.04, .055, .38, 10), W); ei.position.set(sx * .17, .55, .05); ei.rotation.z = -sx * .2; head.add(ei) }) }
    else if (style === 2) { var an = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, .34, 8), W); an.position.y = .53; head.add(an); var bulb = new THREE.Mesh(new THREE.SphereGeometry(.09, 12, 10), new THREE.MeshBasicMaterial({ color: accC })); bulb.position.y = .74; head.add(bulb) }
    else { var st2 = new THREE.Mesh(new THREE.CylinderGeometry(.025, .03, .22, 8), D); st2.position.y = .46; head.add(st2);[-1, 1].forEach(function (sx) { var lf = new THREE.Mesh(new THREE.SphereGeometry(.11, 12, 10), em(0x6adf7a, .5)); lf.scale.set(1.5, .5, 1); lf.position.set(sx * .14, .6, 0); lf.rotation.z = sx * .5; head.add(lf) }) }
    /* 팔·다리: 짧고 통통한 원통 + 둥근 손발 */
    var legs = [], arms = [];
    [-1, 1].forEach(function (sx) {
      var lgp = new THREE.Group(); lgp.position.set(sx * .2, .56, 0);
      var l = new THREE.Mesh(new THREE.CylinderGeometry(.12, .13, .3, 12), D); l.position.y = -.15; lgp.add(l);
      var ft = new THREE.Mesh(new THREE.SphereGeometry(.16, 14, 10), shoe); ft.scale.set(1, .65, 1.35); ft.position.set(0, -.34, .06); lgp.add(ft); g.add(lgp); legs.push(lgp);
      var ar = new THREE.Group(); ar.position.set(sx * .47, 1.06, 0);
      var a1 = new THREE.Mesh(new THREE.CylinderGeometry(.085, .1, .32, 12), M); a1.position.y = -.16; ar.add(a1);
      var a2 = new THREE.Mesh(new THREE.SphereGeometry(.12, 12, 10), L); a2.position.y = -.37; ar.add(a2); g.add(ar); arms.push(ar);
    });
    var sh = new THREE.Mesh(new THREE.CircleGeometry(.5, 20), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .35, depthWrite: false })); sh.rotation.x = -Math.PI / 2; sh.position.y = .015; g.add(sh);
    g.userData = { legs: legs, arms: arms, body: body, head: head, shadow: sh, bubble: null, bubbleT: 0, wave: 0, dance: 0 };
    if (name) { var nt = textSprite(name, '#ffffff', 'rgba(20,20,30,.62)', 30); nt.position.y = 2.35; nt.scale.multiplyScalar(.8); g.add(nt) }
    return g;
  }
  function say(g, txt, sec) {
    var u = g.userData; if (u.bubble) { g.remove(u.bubble); if (u.bubble.material.map) u.bubble.material.map.dispose(); u.bubble.material.dispose(); u.bubble = null }
    var sp = textSprite(txt, '#2a1a02', 'rgba(255,248,220,.96)', /^[^A-Za-z0-9가-힣]+$/.test(txt) ? 54 : 34); sp.position.y = 2.8; g.add(sp); u.bubble = sp; u.bubbleT = sec || 3.2;
  }
  function animAvatar(g, t, dt, spd, run, jump) {
    var u = g.userData, f = run ? 15 : 10, sw = Math.sin(t * f) * (run ? .95 : .7) * spd;
    u.legs[0].rotation.x = sw; u.legs[1].rotation.x = -sw; u.arms[0].rotation.x = -sw * .8; u.arms[1].rotation.x = sw * .8;
    if (jump) { u.legs[0].rotation.x = -.5; u.legs[1].rotation.x = .3; u.arms[0].rotation.x = -2.6; u.arms[1].rotation.x = -2.6 }
    if (u.wave > 0) { u.wave -= dt; u.arms[1].rotation.x = -2.7; u.arms[1].rotation.z = Math.sin(t * 14) * .6 } else u.arms[1].rotation.z = 0;
    if (u.dance > 0) { u.dance -= dt; u.arms[0].rotation.x = -2.5 + Math.sin(t * 9) * .5; u.arms[1].rotation.x = -2.5 - Math.sin(t * 9) * .5; u.legs[0].rotation.x = Math.sin(t * 9) * .6; u.legs[1].rotation.x = -Math.sin(t * 9) * .6; g.rotation.y += dt * 5; g.userData.body.rotation.z = Math.sin(t * 9) * .15 } else g.userData.body.rotation.z = 0;
    if (u.bubble) { u.bubbleT -= dt; if (u.bubbleT <= 0) { g.remove(u.bubble); u.bubble.material.map.dispose(); u.bubble.material.dispose(); u.bubble = null } else u.bubble.position.y = 2.8 + Math.sin(t * 3) * .03 }
  }
  function doEmote(code, txt) {
    if (!av) return;
    SFX(code === 'dance' ? 'dance' : 'hello'); say(av, txt, 3.4); if (code === 'dance') av.userData.dance = 3; if (code === 'wave') av.userData.wave = 2.2;
    meSay = txt; meSayT = Date.now(); if (code === 'dance') meSay = '💃'; if (code === 'wave') meSay = '👋 안녕!';
    meSay = (code === 'dance' ? '💃' : (code === 'wave' && txt === '👋' ? '👋' : txt));
    lastSent = '';
  }
  /* 다른 학생(원격) 아바타 */
  function setRemote(id, d) {
    if (!cur) return;
    var r = remotes[id];
    if (!d) { if (r) { world.remove(r.obj); delete remotes[id] } return }
    if (!r) { var o = makeAvatar(colOf(id), d.n || '친구'); o.position.set(d.x || 0, 0, d.z || 0); o.rotation.y = d.ry || 0; world.add(o); r = { obj: o, tx: d.x || 0, tz: d.z || 0, try_: d.ry || 0, sayT: 0, pt: 0, px: d.x || 0, pz: d.z || 0 }; remotes[id] = r }
    r.tx = d.x || 0; r.tz = d.z || 0; r.try_ = d.ry || 0; r.run = !!d.run; r.jmp = d.j || 0; r.y = d.y || 0; r.rd = d.rd || 0;
    if (d.sayT && d.sayT !== r.sayT) { r.sayT = d.sayT; if (d.say) { var sv = String(d.say); if (sv === '💃') { r.obj.userData.dance = 3 } if (sv === '👋') { r.obj.userData.wave = 2.2 } say(r.obj, sv, 3.4) } }
  }
  function stepRemotes(t, dt) {
    for (var id in remotes) {
      var r = remotes[id], o = r.obj, k = Math.min(1, dt * 8);
      var ox = o.position.x, oz = o.position.z; o.position.x += (r.tx - ox) * k; o.position.z += (r.tz - oz) * k;
      var sp = Math.min(1, Math.hypot(r.tx - o.position.x, r.tz - o.position.z) * 3);
      if (!(o.userData.dance > 0)) o.rotation.y += wrap(r.try_ - o.rotation.y) * Math.min(1, dt * 10);
      o.position.y = r.y ? r.y : (r.jmp ? .5 : 0); animAvatar(o, t + id.length, dt, sp, r.run, r.jmp);
    }
  }

  /* ---------- 신탁: 방마다 다른 '문제 상자' ---------- */
  function glowRing(col) { var m = new THREE.Mesh(new THREE.RingGeometry(.95, 1.25, 40), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .7, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = .03; return m }
  function beam(col) { var m = new THREE.Mesh(new THREE.CylinderGeometry(.3, .5, 6.2, 16, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); m.position.y = 3.1; return m }
  function buildOracle(i) {
    var g = new THREE.Group(), prop = new THREE.Group(), ups = [], col = 0xffe27a, lt = null;
    var stone = mat(0x6b5a40, { roughness: .9 }), gold = mat(0xd8b24a, { metalness: .8, roughness: .3 });
    if (i === 0) { /* 모래시계의 방: 모래가 흐르는 석판 */
      var pl = new THREE.Mesh(new THREE.BoxGeometry(1.3, .8, .8), stone); pl.position.y = .4; prop.add(pl);
      var tb = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.5, .16), mat(0x8a7350, { roughness: .8 })); tb.position.set(0, 1.55, 0); tb.rotation.x = -.12; prop.add(tb);
      var gp = new THREE.Mesh(new THREE.PlaneGeometry(.95, 1.2), new THREE.MeshBasicMaterial({ map: glyphTex('#4a3414', '#fff0b0') })); gp.position.set(0, 1.55, .09); gp.rotation.x = -.12; prop.add(gp);
      var sand = embers(40, 0xf0cf80, .5, 1.6); sand.position.set(0, .2, .1); prop.add(sand); ups.push(function (t, dt) { stepEmbers(sand, dt, -.5) });
      col = 0xffd98a;
    } else if (i === 1) { /* 거울의 방: 서 있는 거울 */
      var fr = new THREE.Mesh(new THREE.TorusGeometry(.8, .08, 10, 40), mat(0x9ff3ff, { metalness: .9, roughness: .2, emissive: 0x2a8aa0, emissiveIntensity: .6 })); fr.scale.y = 1.45; fr.position.y = 1.9; prop.add(fr);
      var gl = new THREE.Mesh(new THREE.CircleGeometry(.78, 32), new THREE.MeshStandardMaterial({ color: 0xb8f4ff, metalness: .95, roughness: .05, emissive: 0x2a9cb0, emissiveIntensity: .5 })); gl.scale.y = 1.45; gl.position.set(0, 1.9, .01); prop.add(gl);
      var ft = new THREE.Mesh(new THREE.CylinderGeometry(.12, .3, .7, 10), mat(0x1a4a55, { metalness: .5, roughness: .4 })); ft.position.y = .35; prop.add(ft);
      ups.push(function (t) { gl.material.emissiveIntensity = .45 + .3 * Math.sin(t * 2.4) }); col = 0x9ff3ff;
    } else if (i === 2) { /* 불꽃의 방: 타오르는 화로 */
      var bw = new THREE.Mesh(new THREE.CylinderGeometry(.75, .42, .42, 16), mat(0x2a2020, { metalness: .7, roughness: .5 })); bw.position.y = 1.05; prop.add(bw);
      for (var k = 0; k < 3; k++) { var a = k * 2.094, lg = new THREE.Mesh(new THREE.CylinderGeometry(.06, .07, 1, 6), mat(0x2a2020)); lg.position.set(Math.sin(a) * .38, .5, Math.cos(a) * .38); prop.add(lg) }
      var fl = [];[[0, .9], [.25, .6], [-.25, .65]].forEach(function (p, n) { var f = flame(p[1] + .4, n ? 0xffd23a : 0xff7a1a); f.position.set(p[0], 1.25, n ? .1 : 0); prop.add(f); fl.push(f) });
      lt = new THREE.PointLight(0xff7a2a, 1.6, 7); lt.position.y = 2.1; prop.add(lt);
      ups.push(function (t) { fl.forEach(function (f, n) { f.scale.set(1 + .15 * Math.sin(t * 11 + n), 1 + .3 * Math.sin(t * 9 + n * 2), 1 + .15 * Math.sin(t * 10 + n)); }); lt.intensity = 1.5 + .5 * Math.sin(t * 13) }); col = 0xff9a3a;
    } else { /* 보물의 방: 열린 보물 상자 */
      var wood = mat(0x7a4a1e, { roughness: .7 });
      var bs = new THREE.Mesh(new THREE.BoxGeometry(1.4, .65, .9), wood); bs.position.y = .33; prop.add(bs);
      [-.45, .45].forEach(function (x) { var bd = new THREE.Mesh(new THREE.BoxGeometry(.12, .68, .94), gold); bd.position.set(x, .33, 0); prop.add(bd) });
      var lp = new THREE.Group(); lp.position.set(0, .66, -.45); lp.rotation.x = -1.15; prop.add(lp);
      var ld = new THREE.Mesh(new THREE.CylinderGeometry(.45, .45, 1.4, 14, 1, false, 0, Math.PI), wood); ld.rotation.z = Math.PI / 2; ld.rotation.y = Math.PI / 2; ld.position.set(0, 0, .45); lp.add(ld);
      var gw = new THREE.Mesh(new THREE.PlaneGeometry(1.2, .7), new THREE.MeshBasicMaterial({ map: haloTex(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); gw.rotation.x = -Math.PI / 2; gw.position.set(0, .72, 0); prop.add(gw);
      var gems = embers(30, 0xffe27a, .9, 1.6); gems.position.set(0, .7, 0); prop.add(gems); ups.push(function (t, dt) { stepEmbers(gems, dt, .6); gw.material.opacity = .7 + .3 * Math.sin(t * 3) });
      col = 0xffe27a;
    }
    g.add(prop); g.add(glowRing(col)); g.add(beam(col));
    var hit = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 2.6, 12), new THREE.MeshBasicMaterial({ visible: false })); hit.position.y = 1.3; g.add(hit);
    var halo = new THREE.Mesh(new THREE.CircleGeometry(.9, 28), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })); halo.rotation.x = -Math.PI / 2; halo.position.y = .05; g.add(halo);
    return { group: g, hit: hit, ups: ups, ring: g.children[1], beam: g.children[2], col: col, prop: prop, solved: false };
  }
  /* ---------- 단서(무엇을 해야 문제가 나타날까) ---------- */
  var STORY_PYR = {
    enter: [
      ['모래 먼지가 자욱한 방… 어디선가 모래가 흘러내리는 소리가 들립니다. 바닥에 반짝이는 것이 없는지 찾아보세요.',
        '천장의 거대한 모래시계가 멈춰 있습니다. 쌓인 모래 아래에서 희미한 빛이 새어 나와요.',
        '벽의 상형문자가 말합니다. "시간은 모래처럼 흐른다." 모래 더미 속을 살펴보세요.'],
      ['사방이 거울로 가득한 방. 깨진 거울 조각 하나가 바닥에서 희미하게 빛납니다.',
        '거울마다 다른 방이 비칩니다. 그중 하나만 진짜 빛을 내고 있어요. 바닥의 조각을 찾아보세요.',
        '거울 속의 내가 먼저 손짓합니다. 바닥에서 반짝이는 거울 조각을 닦아 보세요.'],
      ['숨 막히는 열기가 느껴집니다. 꺼져 가는 불씨가 어딘가에 남아 있을 거예요.',
        '용암 위로 불꽃 기둥이 솟습니다. 꺼져 가는 화로 하나가 신호를 보내고 있어요.',
        '뜨거운 바람 속에서 작은 불씨가 깜박입니다. 불씨를 살려야 길이 열려요.'],
      ['금은보화가 가득한 방. 낡은 손잡이가 어딘가 숨어 있다는 소문이 있습니다.',
        '금화 더미 사이에 가짜 보물이 섞여 있다는 소문이 있어요. 진짜는 낡은 손잡이 뒤에!',
        '보물 상자는 전부 비어 보이는데… 하나만 덜컹거립니다. 손잡이를 찾아보세요.']
    ],
    again: [['또 다른 모래 더미가 반짝입니다. 찾아보세요!', '모래 속에서 또 빛이 새어 나옵니다.'], ['새 거울 조각이 빛나고 있어요.', '다른 거울이 희미하게 떨립니다.'], ['불씨가 다시 깜박입니다.', '또 하나의 화로가 신호를 보냅니다.'], ['또 다른 손잡이가 보입니다.', '다른 상자가 덜컹거립니다.']],
    label: ['⛏ 모래 파기', '🧽 닦아 보기', '💨 불씨 살리기', '🔧 손잡이 당기기'],
    work: ['영차영차… 모래를 파헤칩니다!', '소매로 조각을 쓱쓱 닦아 봅니다…', '후우—! 불씨에 숨을 불어 넣습니다…', '으랏차! 녹슨 손잡이를 힘껏 당깁니다!'],
    found: [['모래 속에서 오래된 석판이 솟아올랐습니다! 그 위에 문제가 새겨져 있어요.', '모래가 갈라지며 숨은 석판이 드러납니다! 문제가 새겨져 있어요.'],
    ['조각이 눈부시게 빛나며 거울 속에 문제가 떠올랐습니다!', '거울이 파도처럼 일렁이더니 문제가 나타납니다!'],
    ['화르륵! 화로에 불이 붙고 불길 속에 문제가 나타났습니다!', '불꽃이 글자 모양으로 타오릅니다. 문제가 나타났어요!'],
    ['철컹! 보물 상자가 활짝 열리고 문제 두루마리가 빛납니다!', '딸깍! 숨은 서랍이 열리고 두루마리가 굴러 나옵니다!']]
  };
  var STORY_LAB = {
    enter: [
      ['시계탑 안. 거대한 톱니바퀴들이 멈춰 선 채 삐걱입니다. 틈에 끼어 반짝이는 태엽 열쇠를 찾아보세요.',
        '째깍… 째깍… 시계 소리가 불규칙합니다. 어딘가에서 태엽이 풀려 있어요.',
        '멈춰 버린 진자가 한쪽으로 기울어 있습니다. 그 아래 반짝이는 것을 살펴보세요.'],
      ['빙하기의 얼음 동굴. 얼음 속에 갇힌 시계가 푸르스름하게 빛납니다.',
        '숨이 하얗게 얼어붙습니다. 얼음 기둥 하나만 안쪽에서 빛이 새어 나와요.',
        '발밑의 얼음 아래로 무언가 보입니다. 단단한 얼음 속 시계를 깨뜨려 보세요.'],
      ['2150년 네온 서버실. 서버 랙마다 경고등이 깜박입니다. 켜져 있는 단말기를 찾아보세요.',
        '홀로그램 바닥이 갑자기 꺼졌다 켜집니다. 접속 가능한 단말기가 어딘가 있어요.',
        '"접근 거부" 메시지가 반복됩니다. 단 하나, 암호가 풀린 단말기를 찾아보세요.'],
      ['시간의 끝, 별의 방. 천체 모형이 천천히 돌고 있습니다. 반짝이는 별 렌즈를 찾아보세요.',
        '별들이 거꾸로 흐릅니다. 별자리 하나만 제 위치를 잃었어요. 렌즈를 맞춰 보세요.',
        '우주의 정적 속에서 작은 별빛이 깜박입니다. 망원경 렌즈를 돌려 보세요.']
    ],
    again: [['또 다른 태엽이 풀려 있어요.', '다른 톱니바퀴가 삐걱거립니다.'], ['새 얼음 기둥이 빛나고 있어요.', '다른 얼음 속 시계가 깜박입니다.'], ['다른 단말기가 켜졌습니다.', '경고등이 또 깜박입니다.'], ['별빛이 또 흔들립니다.', '다른 별자리가 어긋나 있어요.']],
    label: ['🔧 태엽 감기', '🧊 얼음 깨기', '⌨ 접속하기', '🔭 별빛 맞추기'],
    work: ['끼릭끼릭… 태엽을 힘껏 감습니다!', '쩡! 얼음을 두드려 깨뜨립니다…', '삐빅… 단말기에 접속을 시도합니다!', '렌즈를 돌려 별빛을 맞춰 봅니다…'],
    found: [['째깍! 시계탑 문자판이 열리며 문제가 나타났습니다!', '톱니바퀴가 맞물리며 문제가 새겨진 판이 올라옵니다!'],
    ['얼음이 갈라지며 푸른 빛 속에 문제가 떠올랐습니다!', '얼음 조각이 흩어지며 안쪽의 문제가 드러납니다!'],
    ['화면이 켜지며 홀로그램 문제가 떠올랐습니다!', '"접속 성공" — 허공에 문제가 나타납니다!'],
    ['별빛이 모여 문제가 별자리처럼 나타났습니다!', '별들이 이어지며 문제가 그려집니다!']]
  };
  /* =====================================================================
     추가 시나리오 3종: 심해 잠수기지(ocean) · 우주정거장(space) · 마법학교(magic)
     ===================================================================== */
  var TH = {};
  function isTech() { return SCN !== 'pyramid' }
  function accCol() { return SCN === 'lab' ? 0x6af0ff : (TH[SCN] ? TH[SCN].acc : 0xffd23a) }
  function rnd(a) { return a[Math.floor(Math.random() * a.length)] }
  function glowMat(c, o) { return new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: o || .9, roughness: .3 }) }
  function addP(g, m, x, y, z) { m.position.set(x, y, z); g.add(m); return m }
  function ringsAround(g, fn, n, r0, jit) { for (var k = 0; k < n; k++) { var a = (k / n) * 360 + (jit || 0) * Math.sin(k * 7.3); var o = fn(k); if (!o) continue; place(o, a, r0 + ((k * 13) % 7) * .18, 0); g.add(o) } }

  /* ----- 방 안 장식(소품) ----- */
  var PROPS = {
    kelp: function (g, up) {
      ringsAround(g, function (k) {
        var o = new THREE.Group(), h = 2 + (k % 4) * .9, m = mat(k % 2 ? 0x1fa05a : 0x2fc07a, { roughness: .6, emissive: 0x0a4a2a, emissiveIntensity: .4 });
        for (var j = 0; j < 3; j++) { var c = new THREE.Mesh(new THREE.CylinderGeometry(.06, .1, h, 6), m); c.position.set((j - 1) * .2, h / 2, 0); o.add(c); (function (c, j) { up.push(function (t) { c.rotation.z = Math.sin(t * 1.2 + k + j) * .12 }) })(c, j) }
        return o
      }, 18, 7.4, 6)
    },
    coral: function (g, up) {
      ringsAround(g, function (k) {
        var o = new THREE.Group(), col = [0xff6a8a, 0xff9a4a, 0xc86aff, 0xffd24a][k % 4], m = glowMat(col, .35);
        for (var j = 0; j < 4; j++) { var c = new THREE.Mesh(new THREE.ConeGeometry(.2, .9 + j * .3, 6), m); c.position.set((j - 1.5) * .28, (.45 + j * .15), 0); c.rotation.z = (j - 1.5) * .15; o.add(c) } return o
      }, 14, 6.8, 4)
    },
    wreck: function (g, up) {
      ringsAround(g, function (k) {
        var o = new THREE.Group(), m = mat(0x5a4326, { roughness: .9 });
        var b = new THREE.Mesh(new THREE.BoxGeometry(.3, 1.6 + (k % 3) * .7, .9), m); b.position.y = .8; b.rotation.z = (k % 3 - 1) * .35; o.add(b);
        if (k % 3 === 0) { var br = new THREE.Mesh(new THREE.CylinderGeometry(.35, .35, .6, 10), mat(0x7a5a2a, { roughness: .8 })); br.position.set(.8, .3, .3); o.add(br) } return o
      }, 12, 7.2, 6)
    },
    vent: function (g, up) {
      ringsAround(g, function (k) {
        var o = new THREE.Group(); var c = new THREE.Mesh(new THREE.ConeGeometry(.7, 1.8 + (k % 3) * .5, 9), mat(0x3a2a24, { roughness: 1 })); c.position.y = .9; o.add(c);
        var gl = new THREE.Mesh(new THREE.SphereGeometry(.28, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff6a2a })); gl.position.y = 1.8 + (k % 3) * .5; o.add(gl); return o
      }, 9, 7.2, 10);
      var em = embers(50, 0xff9a4a, 16, 6); em.position.y = 0; g.add(em); up.push(function (t, dt) { stepEmbers(em, dt, 1.2) })
    },
    jelly: function (g, up) {
      ringsAround(g, function (k) {
        var o = new THREE.Group(), col = [0x6a8aff, 0xff6ad5, 0x6affea][k % 3];
        var d = new THREE.Mesh(new THREE.SphereGeometry(.45, 14, 10, 0, Math.PI * 2, 0, Math.PI * .6), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); o.add(d);
        for (var j = 0; j < 4; j++) { var tn = new THREE.Mesh(new THREE.CylinderGeometry(.015, .015, .8, 4), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .5 })); tn.position.set((j - 1.5) * .16, -.35, 0); o.add(tn) }
        o.userData.b = k; up.push(function (t) { o.position.y = 2.4 + Math.sin(t * .8 + k) * .4 + ((k * 7) % 5) * .3; o.rotation.y = t * .3 }); return o
      }, 14, 6.8, 12)
    },
    dome: function (g, up) {
      ringsAround(g, function (k) {
        var o = new THREE.Group(); var gl = new THREE.Mesh(new THREE.SphereGeometry(.8, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xaaffcc, transparent: true, opacity: .28, roughness: .1 })); o.add(gl);
        var pl = new THREE.Mesh(new THREE.ConeGeometry(.22, .8, 7), glowMat(0x4af080, .6)); pl.position.y = .4; o.add(pl); var bs = new THREE.Mesh(new THREE.CylinderGeometry(.85, .9, .22, 14), mat(0xcfd8e0, { metalness: .6, roughness: .4 })); bs.position.y = .1; o.add(bs);
        up.push(function (t) { pl.scale.y = 1 + .1 * Math.sin(t * 2 + k) }); return o
      }, 10, 7.0, 0)
    },
    core: function (g, up) {
      var c = new THREE.Mesh(new THREE.CylinderGeometry(.9, .9, 5.6, 20), glowMat(0xff9a3a, .9)); c.position.set(0, 2.8, 0); c.visible = false;
      ringsAround(g, function (k) {
        var o = new THREE.Group(), m = mat(0x3a3f55, { metalness: .7, roughness: .35, emissive: 0x2a1000, emissiveIntensity: .5 }); var p = new THREE.Mesh(new THREE.CylinderGeometry(.35, .4, 3.2, 10), m); p.position.y = 1.6; o.add(p);
        var l = new THREE.Mesh(new THREE.TorusGeometry(.42, .05, 6, 16), new THREE.MeshBasicMaterial({ color: 0xffb04a })); l.rotation.x = Math.PI / 2; l.position.y = 2.2 + (k % 3) * .4; o.add(l); up.push(function (t) { l.position.y = 2 + ((t * .6 + k * .3) % 1.2) }); return o
      }, 12, 7.4, 6)
    },
    window: function (g, up) {
      var pl = new THREE.Mesh(new THREE.SphereGeometry(2.6, 24, 18), new THREE.MeshStandardMaterial({ color: 0x3a7ad0, emissive: 0x1a3a8a, emissiveIntensity: .5, roughness: .8 })); pl.position.set(-4, 3.6, -8.2); g.add(pl);
      var rg = new THREE.Mesh(new THREE.TorusGeometry(3.8, .1, 6, 48), new THREE.MeshBasicMaterial({ color: 0xd8c8a0, transparent: true, opacity: .7 })); rg.position.copy(pl.position); rg.rotation.x = 1.2; g.add(rg); up.push(function (t) { pl.rotation.y = t * .1; rg.rotation.z = t * .05 });
      ringsAround(g, function (k) { var o = new THREE.Mesh(new THREE.BoxGeometry(1.3, .8, .6), mat(0x2a3050, { metalness: .6, roughness: .4 })); o.position.y = .4; return o }, 8, 7.4, 0)
    },
    rocks: function (g, up) { ringsAround(g, function (k) { var o = new THREE.Mesh(new THREE.DodecahedronGeometry(.5 + (k % 4) * .25, 0), mat(0x6a6a78, { roughness: .95, flatShading: true })); var by = 1.2 + ((k * 37) % 10) * .4; up.push(function (t) { o.rotation.x = t * .3 + k; o.rotation.y = t * .2; o.position.y = by + Math.sin(t * .6 + k) * .25 }); return o }, 16, 6.9, 12) },
    shelves: function (g, up) {
      ringsAround(g, function (k) {
        var o = new THREE.Group(), w = mat(0x4a2c18, { roughness: .8 }); var b = new THREE.Mesh(new THREE.BoxGeometry(1.8, 4.2, .5), w); b.position.y = 2.1; o.add(b);
        var cs = [0xa83a3a, 0x3a6aa8, 0x3aa86a, 0xc8a83a, 0x8a3aa8]; for (var r = 0; r < 4; r++)for (var j = 0; j < 6; j++) { var bk = new THREE.Mesh(new THREE.BoxGeometry(.16, .7, .34), mat(cs[(r + j + k) % 5], { roughness: .7 })); bk.position.set(-.7 + j * .27, .8 + r * .95, .12); bk.rotation.z = ((j * r + k) % 5 - 2) * .04; o.add(bk) }
        return o
      }, 9, 8.2, 0);
      var em = embers(40, 0xe8c8ff, 12, 5); g.add(em); up.push(function (t, dt) { stepEmbers(em, dt, .35) })
    },
    cauldron: function (g, up) {
      ringsAround(g, function (k) {
        var o = new THREE.Group(); var c = new THREE.Mesh(new THREE.SphereGeometry(.7, 14, 10, 0, Math.PI * 2, Math.PI * .2, Math.PI * .8), mat(0x1a1a1f, { metalness: .5, roughness: .5 })); c.position.y = .8; o.add(c);
        var li = new THREE.Mesh(new THREE.CircleGeometry(.5, 16), new THREE.MeshBasicMaterial({ color: k % 2 ? 0x6aff8a : 0xc86aff })); li.rotation.x = -Math.PI / 2; li.position.y = 1.15; o.add(li);
        var bb = embers(10, k % 2 ? 0x6aff8a : 0xc86aff, .6, 1.8); bb.position.y = 1.2; o.add(bb); up.push(function (t, dt) { stepEmbers(bb, dt, .6) }); return o
      }, 7, 7.0, 6)
    },
    plants: function (g, up) {
      ringsAround(g, function (k) {
        var o = new THREE.Group(), col = [0xff6ab0, 0xffd24a, 0x8a6aff, 0x6affc0][k % 4];
        var st = new THREE.Mesh(new THREE.CylinderGeometry(.05, .07, 1.4 + (k % 3) * .5, 6), mat(0x2a8a3a)); st.position.y = .8; o.add(st);
        for (var j = 0; j < 6; j++) { var pt = new THREE.Mesh(new THREE.ConeGeometry(.14, .5, 5), glowMat(col, .5)); pt.position.set(Math.cos(j) * .25, 1.55 + (k % 3) * .5, Math.sin(j) * .25); pt.rotation.set(Math.sin(j) * .9, 0, -Math.cos(j) * .9); o.add(pt) }
        up.push(function (t) { o.rotation.z = Math.sin(t + k) * .05 }); return o
      }, 16, 6.8, 6)
    },
    armil: function (g, up) {
      var rs = [];[[2.4, 0], [2.0, 1.1], [1.6, 2.2]].forEach(function (p, i) { var r = new THREE.Mesh(new THREE.TorusGeometry(p[0], .05, 8, 48), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xffe27a : 0xc8d4ff })); r.position.set(0, 4.2, -6); r.rotation.set(p[1], 0, 0); g.add(r); rs.push(r) });
      up.push(function (t) { rs.forEach(function (r, i) { r.rotation.y = t * (.3 + i * .15) }) });
      var sd = embers(70, 0xfff2c0, 16, 6); g.add(sd); up.push(function (t, dt) { stepEmbers(sd, dt, .15) });
      ringsAround(g, function (k) { var o = new THREE.Mesh(new THREE.CylinderGeometry(.25, .3, 2.4 + (k % 3) * .4, 8), mat(0x3a3f6a, { metalness: .5, roughness: .5 })); o.position.y = 1.3; return o }, 8, 7.6, 0)
    }
  };
  /* 시나리오별 오브젝트 사용 */
  function thRoom(i) {
    var T = TH[SCN], R = T.rooms[i], g = new THREE.Group(), up = [];
    var wallT = brickTex(R.wall, R.mortar, 8, 5, [7, 1]);
    var wall = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 6.4, 40, 1, true), new THREE.MeshStandardMaterial({ map: wallT, side: THREE.BackSide, roughness: R.rough || .7, metalness: R.metal || .1, emissive: R.emit || 0x000000, emissiveIntensity: .25 })); wall.position.y = 3.2; g.add(wall);
    var fl = new THREE.Mesh(new THREE.CircleGeometry(9, 40), new THREE.MeshStandardMaterial({ color: R.floor, roughness: R.frough || .5, metalness: R.fmetal || .2 })); fl.rotation.x = -Math.PI / 2; g.add(fl);
    var ce = new THREE.Mesh(new THREE.CircleGeometry(9, 40), new THREE.MeshStandardMaterial({ color: R.ceil, roughness: 1 })); ce.rotation.x = Math.PI / 2; ce.position.y = 6.4; g.add(ce);
    PROPS[R.props](g, up);
    [[-3, -5], [3.4, -4.6], [5, 1], [-5.2, 1.5], [0, 5.5]].forEach(function (p) { g.add(shaft(p[0], p[1], R.beamc || R.light, 6.4)) });
    var N = R.pn || 160, pos = new Float32Array(N * 3), q; for (q = 0; q < N; q++) { pos[q * 3] = (Math.random() - .5) * 16; pos[q * 3 + 1] = Math.random() * 6.2; pos[q * 3 + 2] = (Math.random() - .5) * 16 }
    var pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    var pts = new THREE.Points(pg, new THREE.PointsMaterial({ color: R.pc || 0xffffff, size: R.ps || .07, transparent: true, opacity: .85, blending: THREE.AdditiveBlending, depthWrite: false })); g.add(pts);
    var l = new THREE.PointLight(R.light, 1.3, 16); l.position.set(0, 4.4, 0); g.add(l);
    var pd = R.ped, ped = pedestal(pd[0], pd[1], pd[2], pd[3]); g.add(ped.obj);
    var dir = R.pdir || 1;
    return {
      group: g, update: function (t, dt) {
        var a = pg.attributes.position; for (var j = 0; j < N; j++) { var y = a.getY(j) + dir * dt * (.3 + ((j * 31) % 10) / 16); if (y < 0) y = 6.2; if (y > 6.2) y = 0; a.setY(j, y); a.setX(j, a.getX(j) + Math.sin(t + j) * .002) } a.needsUpdate = true;
        for (var u = 0; u < up.length; u++)up[u](t, dt); ped.spin.rotation.y += dt * .8; ped.ring.rotation.z += dt
      }
    };
  }
  function thKing() {
    var T = TH[SCN], g = buildTimeKing(), ac = T.acc, up = [];
    g.group.traverse(function (o) {
      var m = o.material; if (!m) return;
      if (m.color && m.color.getHex() === 0x6af0ff) m.color.setHex(ac);
      if (m.emissive && m.emissive.getHex() === 0x6af0ff) m.emissive.setHex(ac);
      if (m.emissive && m.emissive.getHex() === 0x1a8aa0) m.emissive.setHex(ac);
      if (o.isPointLight) o.color.setHex(ac)
    });
    PROPS[T.kingProps](g.group, up);
    var base = g.update;
    return { group: g.group, openDoor: g.openDoor, reset: g.reset, update: function (t, dt) { base(t, dt); for (var u = 0; u < up.length; u++)up[u](t, dt) } };
  }
  /* ----- 문제 상자(oracle)와 단서(clue) ----- */
  function finOracle(prop, ups, col) {
    var g = new THREE.Group(); g.add(prop); g.add(glowRing(col)); g.add(beam(col));
    var hit = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 2.6, 12), new THREE.MeshBasicMaterial({ visible: false })); hit.position.y = 1.3; g.add(hit);
    var halo = new THREE.Mesh(new THREE.CircleGeometry(.9, 28), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })); halo.rotation.x = -Math.PI / 2; halo.position.y = .05; g.add(halo);
    return { group: g, hit: hit, ups: ups, ring: g.children[1], beam: g.children[2], col: col, prop: prop, solved: false };
  }
  var ORC_TH = {
    ocean: [
      function (p, u) {
        var sh = mat(0xf0d8c8, { roughness: .4 }); var a = new THREE.Mesh(new THREE.SphereGeometry(.9, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), sh), b = new THREE.Mesh(new THREE.SphereGeometry(.9, 16, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), sh); a.position.y = .9; b.position.y = .9; p.add(a); p.add(b);
        var pr = new THREE.Mesh(new THREE.SphereGeometry(.3, 14, 12), glowMat(0xffffff, .9)); pr.position.y = 1.0; p.add(pr); u.push(function (t) { a.rotation.x = -.5 - .3 * Math.sin(t * 1.5) }); return 0x7fffe0
      },
      function (p, u) {
        var w = new THREE.Group(); var r = new THREE.Mesh(new THREE.TorusGeometry(.8, .09, 8, 28), mat(0x7a5a2a, { roughness: .7 })); w.add(r); for (var k = 0; k < 8; k++) { var s = new THREE.Mesh(new THREE.BoxGeometry(.06, 1.8, .06), mat(0x7a5a2a)); s.rotation.z = k * Math.PI / 8; w.add(s) } w.position.y = 1.7; p.add(w);
        var bs = new THREE.Mesh(new THREE.BoxGeometry(.3, 1.5, .3), mat(0x5a4326)); bs.position.y = .75; p.add(bs); u.push(function (t) { w.rotation.z = t * .8 }); return 0xe8d27a
      },
      function (p, u) {
        var c = new THREE.Mesh(new THREE.ConeGeometry(.9, 1.8, 8), mat(0x3a2a24, { roughness: 1 })); c.position.y = .9; p.add(c); var g2 = new THREE.Mesh(new THREE.SphereGeometry(.34, 12, 10), new THREE.MeshBasicMaterial({ color: 0xff7a2a })); g2.position.y = 1.9; p.add(g2);
        var em = embers(24, 0xff9a4a, .8, 2.2); em.position.y = 1.9; p.add(em); u.push(function (t, dt) { stepEmbers(em, dt, .9); g2.scale.setScalar(1 + .2 * Math.sin(t * 5)) }); return 0xff8a4a
      },
      function (p, u) {
        var h = new THREE.Mesh(new THREE.SphereGeometry(.6, 16, 12), mat(0x1a1f3a, { roughness: .5 })); h.position.y = .8; p.add(h); var st = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 1.0, 5), mat(0x1a1f3a)); st.position.set(.2, 1.5, 0); st.rotation.z = -.5; p.add(st);
        var lt = new THREE.Mesh(new THREE.SphereGeometry(.17, 10, 8), new THREE.MeshBasicMaterial({ color: 0x9fd0ff })); lt.position.set(.7, 2.0, 0); p.add(lt); u.push(function (t) { lt.scale.setScalar(1 + .3 * Math.sin(t * 4)) }); return 0x6a8aff
      }],
    space: [
      function (p, u) {
        var gl = new THREE.Mesh(new THREE.SphereGeometry(.95, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xaaffcc, transparent: true, opacity: .3, roughness: .1 })); gl.position.y = .2; p.add(gl);
        var bs = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.05, .4, 16), mat(0xcfd8e0, { metalness: .6, roughness: .4 })); bs.position.y = .2; p.add(bs); var pl = new THREE.Mesh(new THREE.ConeGeometry(.3, 1.0, 8), glowMat(0x4af080, .7)); pl.position.y = .9; p.add(pl); u.push(function (t) { pl.rotation.y = t; pl.scale.y = 1 + .1 * Math.sin(t * 2) }); return 0x9fffa0
      },
      function (p, u) {
        var c = new THREE.Mesh(new THREE.CylinderGeometry(.5, .5, 2.0, 16), glowMat(0xff9a3a, 1)); c.position.y = 1.3; p.add(c); var rs = [0, 1].map(function (i) { var r = new THREE.Mesh(new THREE.TorusGeometry(.8 + i * .2, .06, 8, 28), mat(0xd8b24a, { metalness: .8, roughness: .3 })); r.position.y = 1.3; p.add(r); return r });
        u.push(function (t) { rs[0].rotation.x = t * 1.2; rs[1].rotation.y = t * 1.5 }); return 0xffb04a
      },
      function (p, u) {
        var cs = new THREE.Mesh(new THREE.BoxGeometry(1.4, .8, .8), mat(0x2a3050, { metalness: .6, roughness: .4 })); cs.position.y = .4; p.add(cs); var pl = new THREE.Mesh(new THREE.SphereGeometry(.55, 18, 14), new THREE.MeshStandardMaterial({ color: 0x4a8ae0, emissive: 0x1a3a8a, emissiveIntensity: .5 })); pl.position.y = 1.8; p.add(pl);
        var rg = new THREE.Mesh(new THREE.TorusGeometry(.9, .04, 6, 32), new THREE.MeshBasicMaterial({ color: 0xd8c8a0 })); rg.position.y = 1.8; rg.rotation.x = 1.2; p.add(rg); u.push(function (t) { pl.rotation.y = t * .8 }); return 0x8ac0ff
      },
      function (p, u) {
        var cr = new THREE.Mesh(new THREE.OctahedronGeometry(.5), glowMat(0xd0d8ff, .9)); cr.position.y = 1.6; p.add(cr); var rk = [0, 1, 2, 3].map(function (k) { var o = new THREE.Mesh(new THREE.DodecahedronGeometry(.18, 0), mat(0x6a6a78, { flatShading: true })); p.add(o); return o });
        u.push(function (t) { cr.rotation.y = t; rk.forEach(function (o, k) { o.position.set(Math.cos(t * 1.2 + k * 1.6) * .9, 1.6 + Math.sin(t + k) * .2, Math.sin(t * 1.2 + k * 1.6) * .9) }) }); return 0xd0d8ff
      }],
    magic: [
      function (p, u) {
        var l = new THREE.Mesh(new THREE.BoxGeometry(.9, 1.1, .7), mat(0x4a2c18)); l.position.y = .55; p.add(l); var a = new THREE.Mesh(new THREE.PlaneGeometry(.55, .7), new THREE.MeshBasicMaterial({ color: 0xf8ecd0, side: THREE.DoubleSide })); a.position.set(-.28, 1.3, 0); a.rotation.set(-.9, .25, 0); p.add(a);
        var b = a.clone(); b.position.x = .28; b.rotation.y = -.25; p.add(b); var em = embers(30, 0xe8c8ff, .9, 2); em.position.y = 1.3; p.add(em); u.push(function (t, dt) { stepEmbers(em, dt, .5) }); return 0xd6a8ff
      },
      function (p, u) {
        var c = new THREE.Mesh(new THREE.SphereGeometry(.85, 16, 12, 0, Math.PI * 2, Math.PI * .2, Math.PI * .8), mat(0x1a1a1f, { metalness: .5, roughness: .5 })); c.position.y = 1; p.add(c); var li = new THREE.Mesh(new THREE.CircleGeometry(.62, 18), new THREE.MeshBasicMaterial({ color: 0x6aff8a })); li.rotation.x = -Math.PI / 2; li.position.y = 1.4; p.add(li);
        var bb = embers(22, 0x8affb0, .8, 2.4); bb.position.y = 1.4; p.add(bb); u.push(function (t, dt) { stepEmbers(bb, dt, .7); li.scale.setScalar(1 + .05 * Math.sin(t * 5)) }); return 0x8affb0
      },
      function (p, u) {
        var st = new THREE.Mesh(new THREE.CylinderGeometry(.08, .1, 1.9, 8), mat(0x2a8a3a)); st.position.y = .95; p.add(st); var ps = []; for (var j = 0; j < 8; j++) { var pt = new THREE.Mesh(new THREE.ConeGeometry(.2, .8, 6), glowMat(0xff6ab0, .6)); pt.position.set(Math.cos(j * .785) * .4, 2.0, Math.sin(j * .785) * .4); pt.rotation.set(Math.sin(j * .785) * 1.2, 0, -Math.cos(j * .785) * 1.2); p.add(pt); ps.push(pt) }
        var ct = new THREE.Mesh(new THREE.SphereGeometry(.2, 10, 8), glowMat(0xffe27a, 1)); ct.position.y = 2.0; p.add(ct); u.push(function (t) { ps.forEach(function (q, j) { q.scale.y = 1 + .15 * Math.sin(t * 2 + j) }) }); return 0xff8ad0
      },
      function (p, u) {
        var rs = [0, 1, 2].map(function (i) { var r = new THREE.Mesh(new THREE.TorusGeometry(.7 + i * .2, .04, 8, 36), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xffe27a : 0xc8d4ff })); r.position.y = 1.5; r.rotation.x = i * 1.0; p.add(r); return r }); var st = new THREE.Mesh(new THREE.OctahedronGeometry(.22), glowMat(0xffe27a, 1)); st.position.y = 1.5; p.add(st);
        var bs = new THREE.Mesh(new THREE.CylinderGeometry(.15, .3, 1.0, 8), mat(0x3a3f6a)); bs.position.y = .5; p.add(bs); u.push(function (t) { rs.forEach(function (r, i) { r.rotation.y = t * (.5 + i * .3) }); st.rotation.y = t * 2 }); return 0xffe27a
      }]
  };
  function buildOracleTh(i) { var p = new THREE.Group(), u = [], col = ORC_TH[SCN][i](p, u); return finOracle(p, u, col) }
  var CLUE_TH = {
    ocean: [
      function (g, u) { var a = new THREE.Mesh(new THREE.SphereGeometry(.4, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xf0d8c8)); a.position.y = .4; g.add(a); var pr = new THREE.Mesh(new THREE.SphereGeometry(.18, 12, 10), glowMat(0xffffff, 1)); pr.position.y = .5; g.add(pr); u.push(function (t) { pr.scale.setScalar(1 + .2 * Math.sin(t * 4)) }); return 0x7fffe0 },
      function (g, u) { var r = new THREE.Mesh(new THREE.TorusGeometry(.26, .06, 8, 20), mat(0xd8b24a, { metalness: .8, roughness: .3 })); r.position.y = .95; g.add(r); var s = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, .8, 8), mat(0xd8b24a, { metalness: .8 })); s.position.y = .45; g.add(s); u.push(function (t) { r.rotation.y = t * 2; s.rotation.y = t * 2 }); return 0xe8d27a },
      function (g, u) { var c = new THREE.Mesh(new THREE.ConeGeometry(.3, .9, 6), glowMat(0xff7a3a, .9)); c.position.y = .5; g.add(c); u.push(function (t) { c.rotation.y = t * 1.5 }); return 0xff8a4a },
      function (g, u) { var o = new THREE.Mesh(new THREE.SphereGeometry(.3, 14, 10), glowMat(0x9fd0ff, 1)); o.position.y = .9; g.add(o); u.push(function (t) { o.position.y = .9 + Math.sin(t * 3) * .08 }); return 0x6a8aff }],
    space: [
      function (g, u) { var o = new THREE.Mesh(new THREE.SphereGeometry(.3, 12, 10), glowMat(0x4af080, .9)); o.scale.y = 1.3; o.position.y = .8; g.add(o); u.push(function (t) { o.rotation.y = t * 2 }); return 0x9fffa0 },
      function (g, u) { var c = new THREE.Mesh(new THREE.CylinderGeometry(.22, .22, .8, 12), glowMat(0xff9a3a, 1)); c.position.y = .6; g.add(c); u.push(function (t) { c.rotation.y = t * 2; c.scale.setScalar(1 + .08 * Math.sin(t * 5)) }); return 0xffb04a },
      function (g, u) { var b = new THREE.Mesh(new THREE.BoxGeometry(.5, .12, .4), mat(0x2a3050, { metalness: .6 })); b.position.y = .7; g.add(b); var l = new THREE.Mesh(new THREE.BoxGeometry(.4, .02, .3), new THREE.MeshBasicMaterial({ color: 0x6aff9a })); l.position.set(0, .77, 0); g.add(l); u.push(function (t) { b.position.y = .7 + Math.sin(t * 3) * .08; l.position.y = b.position.y + .07; b.rotation.y = t }); return 0x8ac0ff },
      function (g, u) { var o = new THREE.Mesh(new THREE.OctahedronGeometry(.35), glowMat(0xd0d8ff, .8)); o.position.y = .8; g.add(o); u.push(function (t) { o.rotation.set(t, t * 1.3, 0) }); return 0xd0d8ff }],
    magic: [
      function (g, u) { var b = new THREE.Mesh(new THREE.BoxGeometry(.6, .14, .45), mat(0x5a2a8a, { roughness: .5, emissive: 0x2a0a4a, emissiveIntensity: .6 })); b.position.y = .75; g.add(b); var r = new THREE.Mesh(new THREE.CircleGeometry(.1, 12), new THREE.MeshBasicMaterial({ color: 0xffe27a })); r.rotation.x = -Math.PI / 2; r.position.y = .83; g.add(r); u.push(function (t) { b.position.y = .75 + Math.sin(t * 2.5) * .08; r.position.y = b.position.y + .08; b.rotation.y = t * .8 }); return 0xd6a8ff },
      function (g, u) { var b = new THREE.Mesh(new THREE.SphereGeometry(.26, 14, 10), new THREE.MeshStandardMaterial({ color: 0x6aff8a, emissive: 0x2aaa4a, emissiveIntensity: .8, transparent: true, opacity: .85 })); b.position.y.valueOf; b.position.y = .7; g.add(b); var n = new THREE.Mesh(new THREE.CylinderGeometry(.08, .1, .28, 8), mat(0xc8b090)); n.position.y = 1.0; g.add(n); u.push(function (t) { b.scale.setScalar(1 + .08 * Math.sin(t * 4)) }); return 0x8affb0 },
      function (g, u) { var s = new THREE.Mesh(new THREE.SphereGeometry(.26, 12, 10), glowMat(0xff6ab0, .9)); s.position.y = .85; g.add(s); var st = new THREE.Mesh(new THREE.CylinderGeometry(.04, .05, .7, 6), mat(0x2a8a3a)); st.position.y = .35; g.add(st); u.push(function (t) { s.scale.setScalar(1 + .15 * Math.sin(t * 3)) }); return 0xff8ad0 },
      function (g, u) { var w = new THREE.Mesh(new THREE.CylinderGeometry(.03, .05, 1.0, 6), mat(0x6a4a2a)); w.position.y = .6; w.rotation.z = .4; g.add(w); var s = new THREE.Mesh(new THREE.OctahedronGeometry(.2), glowMat(0xffe27a, 1)); s.position.set(.2, 1.15, 0); g.add(s); u.push(function (t) { s.rotation.y = t * 3; s.position.y = 1.15 + Math.sin(t * 3) * .06 }); return 0xffe27a }]
  };
  function buildClueTh(i) {
    var g = new THREE.Group(), u = [], col = CLUE_TH[SCN][i](g, u);
    g.add(glowRing(col)); var b = beam(col); b.scale.set(.6, .55, .6); b.position.y = 1.7; g.add(b);
    return { group: g, ups: u, ring: g.children[g.children.length - 2], beam: b, col: col, done: false, i: i };
  }
  /* ----- 시나리오별 방 목록 ----- */
  TH.ocean = {
    acc: 0x3affc8, kingProps: 'kelp',
    rooms: [
      { name: '산호초의 방', gdeg: 72, fog: 0x06303a, amb: 0xaaf0ff, wall: [40, 120, 130], mortar: '#14505a', floor: 0x1f6a7a, ceil: 0x0a3a4a, light: 0x7fffe0, props: 'coral', pc: 0xaaffff, ped: ['pyramid', 4, 0x1f9a8f, 0xaaffee], pdir: 1 },
      { name: '난파선의 방', gdeg: -78, fog: 0x14180c, amb: 0xe8dcb0, wall: [90, 70, 40], mortar: '#3a2a14', floor: 0x4a3a22, ceil: 0x2a2010, light: 0xe8d27a, props: 'wreck', pc: 0xe8e0a0, ped: ['prism', 5, 0x7a5a2a, 0xffe090], pdir: -1 },
      { name: '해저 화산의 방', gdeg: 84, fog: 0x2a0c08, amb: 0xffb08a, wall: [90, 40, 30], mortar: '#3a1008', floor: 0x3a1a14, ceil: 0x2a0c08, light: 0xff8a4a, props: 'vent', pc: 0xff9a4a, ped: ['prism', 6, 0xb5432f, 0xffb870], pdir: 1 },
      { name: '심해의 방', gdeg: -72, fog: 0x020618, amb: 0x9ab0ff, wall: [20, 30, 80], mortar: '#0a1040', floor: 0x0a1030, ceil: 0x050a28, light: 0x6a8aff, props: 'jelly', pc: 0xaabbff, ped: ['frustum', 4, 0x4a5ad0, 0xc8d4ff], pdir: 1, pn: 220 }
    ]
  };
  TH.space = {
    acc: 0xff9a3a, kingProps: 'rocks',
    rooms: [
      { name: '무중력 온실', gdeg: 72, fog: 0x06200f, amb: 0xc8ffd0, wall: [160, 180, 170], mortar: '#8a9a90', floor: 0xb8c8c0, fmetal: .4, ceil: 0x2a4a38, light: 0x9fffa0, props: 'dome', pc: 0xccffcc, ped: ['pyramid', 4, 0x2a9a5a, 0xbfffcf], metal: .4, rough: .5 },
      { name: '반응로의 방', gdeg: -78, fog: 0x1a0a04, amb: 0xffc890, wall: [90, 70, 60], mortar: '#2a1a10', floor: 0x2a2a30, fmetal: .6, ceil: 0x1a1218, light: 0xffb04a, props: 'core', pc: 0xffc07a, ped: ['prism', 6, 0xc8602a, 0xffd090], pdir: 1, metal: .5 },
      { name: '전망대의 방', gdeg: 84, fog: 0x04061a, amb: 0xb0c8ff, wall: [40, 50, 90], mortar: '#1a2250', floor: 0x1a2040, fmetal: .5, ceil: 0x0a0e28, light: 0x8ac0ff, props: 'window', pc: 0xffffff, ped: ['frustum', 4, 0x3a5ac0, 0xc0d8ff], pn: 260 },
      { name: '소행성대의 방', gdeg: -72, fog: 0x08080e, amb: 0xd0d8ff, wall: [60, 60, 76], mortar: '#2a2a38', floor: 0x20202c, fmetal: .3, ceil: 0x101018, light: 0xd0d8ff, props: 'rocks', pc: 0xe0e8ff, ped: ['prism', 3, 0x6a7aff, 0xc8d4ff], pdir: -1 }
    ]
  };
  TH.magic = {
    acc: 0xc58aff, kingProps: 'armil',
    rooms: [
      { name: '비밀 도서관', gdeg: 72, fog: 0x140a20, amb: 0xe8d0ff, wall: [100, 60, 120], mortar: '#3a1a50', floor: 0x3a2a1a, ceil: 0x1a0a28, light: 0xd6a8ff, props: 'shelves', pc: 0xe8c8ff, ped: ['pyramid', 4, 0x7a3ac0, 0xe8c8ff], pdir: 1 },
      { name: '연금술실', gdeg: -78, fog: 0x08180e, amb: 0xc8ffd8, wall: [50, 90, 70], mortar: '#1a4a30', floor: 0x2a3a2a, ceil: 0x0a2014, light: 0x8affb0, props: 'cauldron', pc: 0xaaffcc, ped: ['prism', 5, 0x2aa85a, 0xaaffcc], pdir: 1 },
      { name: '마법 온실', gdeg: 84, fog: 0x1a0818, amb: 0xffc8ec, wall: [120, 50, 100], mortar: '#4a1a40', floor: 0x3a2a30, ceil: 0x2a0a24, light: 0xff8ad0, props: 'plants', pc: 0xffaadd, ped: ['frustum', 4, 0xc0409a, 0xffc0e8] },
      { name: '천문탑의 방', gdeg: -72, fog: 0x04061a, amb: 0xfff0c0, wall: [40, 40, 90], mortar: '#1a1a50', floor: 0x1a1a3a, ceil: 0x0a0a28, light: 0xffe27a, props: 'armil', pc: 0xfff2c0, ped: ['prism', 3, 0x6a7aff, 0xffe27a], pn: 220 }
    ]
  };
  Object.keys(TH).forEach(function (k) {
    var T = TH[k]; T.list = T.rooms.map(function (r, i) { return { gdeg: r.gdeg, name: r.name, fog: r.fog, amb: r.amb, build: (function (i) { return function () { return thRoom(i) } })(i) } });
    T.list.push({ gdeg: 0, king: true, name: T.rooms.length ? (k === 'ocean' ? '비상 해치' : (k === 'space' ? '탈출 도킹베이' : '금서의 문')) : '', fog: 0x080a1c, amb: 0xffffff, build: thKing })
  });
  /* ----- 시나리오별 이야기 ----- */
  function mkStory(enter, again, label, work, found) { return { enter: enter, again: again, label: label, work: work, found: found } }
  TH.ocean.story = mkStory(
    [['산호초 사이로 물고기 떼가 스쳐 갑니다. 열린 조개 속에서 진주가 반짝이는 곳을 찾아보세요.', '산호가 숨을 쉬듯 빛납니다. 조개 하나만 입을 벌리고 있어요. 진주를 찾아보세요.', '부글부글 거품 사이로 하얀 빛이 새어 나옵니다. 바닥의 진주를 찾아보세요.'],
    ['기울어진 난파선 안. 녹슨 키 하나가 아직 반짝입니다. 바닥의 열쇠를 찾아보세요.', '삐걱… 배가 흔들립니다. 선장의 닻 열쇠가 어딘가에 떨어져 있어요.', '난파선 갑판 위로 물결이 일렁입니다. 반짝이는 열쇠를 찾아보세요.'],
    ['쿠르릉! 바닥이 뜨겁습니다. 열수구 틈에서 결정 하나가 붉게 빛나고 있어요.', '검은 연기 기둥이 솟는 해저 화산. 식어 가는 결정을 찾아보세요.', '뜨거운 물줄기 사이로 붉은 빛이 깜박입니다. 결정을 찾아 보세요.'],
    ['아무것도 보이지 않는 심해. 멀리서 작은 푸른 등불이 흔들립니다. 그 빛을 찾아보세요.', '심해어의 등불이 길을 안내합니다. 반짝이는 불빛 쪽으로 가 보세요.', '어둠 속에서 해파리들이 춤춥니다. 푸른 등불을 찾아보세요.']],
    [['또 다른 진주가 반짝입니다!', '다른 조개가 입을 벌렸어요.'], ['새 열쇠가 반짝이고 있어요.', '다른 갑판에서 빛이 납니다.'], ['다른 결정이 붉게 빛나요.', '또 다른 열수구에서 빛이 새어 나와요.'], ['다른 등불이 흔들리고 있어요.', '또 다른 푸른 빛이 보입니다.']],
    ['🐚 조개 열기', '⚓ 열쇠 돌리기', '💎 결정 캐기', '🔦 등불 켜기'],
    ['딸깍… 조개를 조심스럽게 엽니다!', '끼익… 녹슨 열쇠를 돌립니다…', '콩콩! 결정을 캐냅니다!', '등불을 힘껏 밝혀 봅니다…'],
    [['조개가 활짝 열리며 진주 속에 문제가 떠올랐습니다!', '진주가 빛나며 물방울 속에 문제가 나타납니다!'], ['끼릭! 선장 상자가 열리며 문제 두루마리가 떠오릅니다!', '키가 돌아가자 물속에 문제가 나타났습니다!'], ['결정이 깨지며 붉은 빛 속에 문제가 드러났습니다!', '열수 속에서 문제가 떠오릅니다!'], ['등불이 환하게 켜지며 어둠 속에 문제가 나타났습니다!', '해파리 빛이 모여 문제를 그립니다!']]);
  TH.space.story = mkStory(
    [['무중력 온실. 둥둥 떠다니는 화분 사이에서 빛나는 씨앗을 찾아보세요.', '잎사귀가 천천히 흔들립니다. 씨앗 하나만 환하게 빛나고 있어요.', '물방울이 공중에 떠 있습니다. 반짝이는 씨앗 주머니를 찾아보세요.'],
    ['반응로가 불안정하게 웅웅댑니다. 빠져나온 동력 전지를 찾아보세요.', '경고등이 빙글빙글 돕니다. 바닥의 전지 하나가 아직 살아 있어요.', '뜨거운 열기 속, 반짝이는 동력 전지를 찾아 반응로에 꽂아야 해요.'],
    ['거대한 창밖으로 푸른 행성이 보입니다. 콘솔 위 데이터 칩을 찾아보세요.', '전망대 콘솔이 깜박입니다. 데이터 칩 하나가 떠다니고 있어요.', '행성 빛에 반짝이는 칩을 찾아 콘솔에 꽂아 보세요.'],
    ['소행성들이 천천히 떠다닙니다. 그중 하나가 푸르게 빛나고 있어요. 파편을 찾아보세요.', '어둠 속에서 암석이 부딪힙니다. 빛나는 파편 하나를 찾아보세요.', '소행성대의 정적. 작은 별빛이 깜박이는 파편을 찾아보세요.']],
    [['또 다른 씨앗이 빛나고 있어요.', '다른 화분에서 반짝여요.'], ['새 전지가 빛나요.', '다른 곳에서 전류가 흘러요.'], ['다른 칩이 깜박입니다.', '또 다른 콘솔이 켜졌어요.'], ['다른 파편이 빛나요.', '또 다른 암석이 반짝입니다.']],
    ['🌱 씨앗 심기', '🔋 전지 꽂기', '💾 칩 꽂기', '🛰 파편 회수'],
    ['씨앗을 화분에 살포시 심습니다…', '찰칵! 전지를 슬롯에 밀어 넣습니다!', '칩을 콘솔에 꽂아 봅니다…', '로봇 팔로 파편을 붙잡습니다!'],
    [['싹이 쑥쑥 자라며 잎 위에 문제가 새겨졌습니다!', '씨앗이 터지며 문제가 떠올랐습니다!'], ['반응로가 환하게 켜지며 문제가 나타납니다!', '전류가 글자를 그리며 문제가 떠올랐습니다!'], ['화면이 켜지며 행성 위에 문제가 나타났습니다!', '"데이터 복구 완료" — 문제가 떠오릅니다!'], ['파편이 빛나며 별자리처럼 문제가 나타났습니다!', '소행성 표면에 문제가 비춰집니다!']]);
  TH.magic.story = mkStory(
    [['먼지 쌓인 서가. 책 한 권이 혼자 떠올라 빛납니다. 반짝이는 마법서를 찾아보세요.', '책장들이 속삭입니다. 한 권만 보랏빛으로 빛나고 있어요.', '펼쳐진 책에서 글자들이 날아다녀요. 바닥의 마법서를 찾아보세요.'],
    ['보글보글 연금술실. 솥 옆에서 초록 물약병이 빛납니다. 물약을 찾아보세요.', '약병들이 저절로 흔들립니다. 하나만 초록빛으로 빛나요.', '진한 초록 연기 속에서 빛나는 물약을 찾아보세요.'],
    ['마법 온실. 꽃들이 노래합니다. 오직 한 송이만 환하게 피어 있어요. 꽃봉오리를 찾아보세요.', '덩굴이 꿈틀거립니다. 분홍 꽃봉오리 하나가 빛나고 있어요.', '향기로운 바람 속에서 빛나는 꽃봉오리를 찾아보세요.'],
    ['별이 가장 가까운 천문탑. 마법 지팡이 하나가 별빛에 반응합니다. 지팡이를 찾아보세요.', '별자리가 천장에서 빙글빙글 돕니다. 빛나는 지팡이를 찾아보세요.', '밤하늘이 열렸어요. 별빛을 모으는 지팡이를 찾아보세요.']],
    [['또 다른 마법서가 빛나요.', '다른 책이 떠올랐어요.'], ['다른 물약이 반짝여요.', '또 다른 약병이 흔들려요.'], ['다른 꽃봉오리가 피어납니다.', '또 다른 꽃이 빛나요.'], ['다른 지팡이가 빛나요.', '별빛이 또 다른 곳을 가리켜요.']],
    ['📖 책 펼치기', '⚗️ 물약 섞기', '🌺 꽃 피우기', '🪄 지팡이 휘두르기'],
    ['책장을 조심스럽게 넘깁니다…', '부글부글… 물약을 휘젓습니다!', '주문을 외워 꽃봉오리를 틔웁니다…', '지팡이를 별빛에 휘두릅니다!'],
    [['책이 활짝 펼쳐지며 글자들이 모여 문제가 되었습니다!', '마법서에서 빛이 터지며 문제가 떠올랐습니다!'], ['솥이 펑! 하고 터지며 연기가 문제 모양이 되었습니다!', '물약이 빛나며 유리병 속에 문제가 나타났습니다!'], ['꽃이 활짝 피며 꽃잎 위에 문제가 새겨졌습니다!', '꽃가루가 빛나며 문제가 떠올랐습니다!'], ['별빛이 모여 하늘에 문제가 그려졌습니다!', '지팡이 끝에서 빛이 쏟아지며 문제가 나타났습니다!']]);
  /* ----- 시나리오별 장애물 ----- */
  TH.ocean.obs = function (grp, spot, add, K) {
    var i, p;
    for (i = 0; i < 5; i++) { p = spot(.8, 2.6, 6.9); if (!p) continue; var c = new THREE.Group();[0, 1, 2].forEach(function (j) { var cn = new THREE.Mesh(new THREE.ConeGeometry(.25, 1.8 - j * .4, 7), glowMat([0xff6a8a, 0xff9a4a, 0xc86aff][(i + j) % 3], .35)); cn.position.set((j - 1) * .3, (1.8 - j * .4) / 2, 0); c.add(cn) }); c.position.set(p.x, 0, p.z); grp.add(c); add({ x: p.x, z: p.z, r: .8, h: 9 }) }
    for (i = 0; i < 3; i++) { p = spot(.7, 2.4, 7); if (!p) continue; var u = new THREE.Mesh(new THREE.IcosahedronGeometry(.45, 0), mat(0x2a1a3a, { roughness: .8, flatShading: true })); u.position.set(p.x, .4, p.z); grp.add(u); for (var k = 0; k < 8; k++) { var sp = new THREE.Mesh(new THREE.ConeGeometry(.05, .5, 4), mat(0xc86aff)); sp.position.set(p.x + Math.cos(k * .8) * .4, .5, p.z + Math.sin(k * .8) * .4); sp.rotation.z = Math.cos(k * .8) * -1.2; sp.rotation.x = Math.sin(k * .8) * 1.2; grp.add(sp) } add({ x: p.x, z: p.z, r: .75, h: .7 }) }
    [0, 1].forEach(function (i) {
      var dr = new THREE.Group(); var d = new THREE.Mesh(new THREE.SphereGeometry(.55, 14, 10, 0, Math.PI * 2, 0, Math.PI * .6), new THREE.MeshBasicMaterial({ color: i ? 0xff6ad5 : 0x6affea, transparent: true, opacity: .7, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); dr.add(d); dr.position.y = .9; grp.add(dr);
      var a0 = Math.random() * 6.28, R0 = (3.8 + i * 2.2) * K, sp = (i ? -1 : 1) * (.3 + Math.random() * .1); add({ x: 0, z: 0, r: .9, h: 9, push: 1, m: dr, mv: function (o, t) { var a = a0 + sp * t; o.x = R0 * Math.sin(a); o.z = -R0 * Math.cos(a) * .9 - 1.2 * K; o.m.position.set(o.x, .9 + Math.sin(t * 2 + i) * .25, o.z); o.m.rotation.y = t } })
    })
  };
  TH.space.obs = function (grp, spot, add, K) {
    var i, p;
    for (i = 0; i < 4; i++) { p = spot(1.0, 2.8, 6.9); if (!p) continue; var b = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.6, 1.5), mat(0xb8c0cc, { metalness: .5, roughness: .45 })); b.position.set(p.x, .8, p.z); b.rotation.y = Math.random() * 3; grp.add(b); var st = new THREE.Mesh(new THREE.BoxGeometry(1.52, .2, 1.52), mat(0xff9a3a, { emissive: 0xff6a1a, emissiveIntensity: .4 })); st.position.set(p.x, 1.0, p.z); st.rotation.y = b.rotation.y; grp.add(st); add({ x: p.x, z: p.z, r: 1.05, h: 9 }) }
    for (i = 0; i < 3; i++) { p = spot(.7, 2.4, 7); if (!p) continue; var m = new THREE.Mesh(new THREE.SphereGeometry(.4, 10, 8), mat(0x3a3a44, { metalness: .6 })); m.position.set(p.x, .5, p.z); grp.add(m); var lt = new THREE.Mesh(new THREE.SphereGeometry(.12, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff3a3a })); lt.position.set(p.x, .95, p.z); grp.add(lt); add({ x: p.x, z: p.z, r: .7, h: .8 }) }
    [0, 1, 2].forEach(function (i) {
      var dr = new THREE.Group(); var d = new THREE.Mesh(new THREE.BoxGeometry(.7, .35, .7), mat(0xe0e4ee, { metalness: .7, roughness: .3 })); dr.add(d); var ey = new THREE.Mesh(new THREE.BoxGeometry(.3, .1, .05), new THREE.MeshBasicMaterial({ color: 0xff3a3a })); ey.position.set(0, 0, .36); dr.add(ey); dr.position.y = .9; grp.add(dr);
      var a0 = Math.random() * 6.28, R0 = (3.3 + i * 1.7) * K, sp = (i % 2 ? -1 : 1) * (.25 + i * .08); add({ x: 0, z: 0, r: .85, h: 9, push: 1, m: dr, mv: function (o, t) { var a = a0 + sp * t; o.x = R0 * Math.sin(a); o.z = -R0 * Math.cos(a) * .9 - 1.2 * K; o.m.position.set(o.x, .9, o.z); o.m.rotation.y = -a } })
    })
  };
  TH.magic.obs = function (grp, spot, add, K) {
    var i, p;
    for (i = 0; i < 4; i++) { p = spot(.7, 2.6, 6.9); if (!p) continue; var c = new THREE.Mesh(new THREE.CylinderGeometry(.4, .45, 2.6, 10), mat(0xa89ab8, { roughness: .8 })); c.position.set(p.x, 1.3, p.z); grp.add(c); var fl = new THREE.Mesh(new THREE.ConeGeometry(.1, .35, 6), new THREE.MeshBasicMaterial({ color: 0xffc84a })); fl.position.set(p.x, 2.9, p.z); grp.add(fl); add({ x: p.x, z: p.z, r: .72, h: 9 }) }
    for (i = 0; i < 5; i++) { p = spot(.7, 2.4, 7); if (!p) continue; var s = new THREE.Group(); for (var j = 0; j < 4; j++) { var bk = new THREE.Mesh(new THREE.BoxGeometry(.8 - j * .08, .18, .55), mat([0xa83a3a, 0x3a6aa8, 0x3aa86a, 0xc8a83a][j], { roughness: .7 })); bk.position.set((j % 2) * .06, .1 + j * .18, 0); bk.rotation.y = j * .4; s.add(bk) } s.position.set(p.x, 0, p.z); grp.add(s); add({ x: p.x, z: p.z, r: .7, h: .7 }) }
    [0, 1].forEach(function (i) {
      var gh = new THREE.Group(); var b = new THREE.Mesh(new THREE.SphereGeometry(.4, 12, 10), new THREE.MeshBasicMaterial({ color: 0xcfd8ff, transparent: true, opacity: .6, blending: THREE.AdditiveBlending, depthWrite: false })); gh.add(b); var t = new THREE.Mesh(new THREE.ConeGeometry(.4, .9, 10), new THREE.MeshBasicMaterial({ color: 0xcfd8ff, transparent: true, opacity: .35, blending: THREE.AdditiveBlending, depthWrite: false })); t.position.y = -.6; t.rotation.x = Math.PI; gh.add(t); gh.position.y = 1; grp.add(gh);
      var a0 = Math.random() * 6.28, R0 = (3.6 + i * 2.3) * K, sp = (i ? -1 : 1) * (.28 + Math.random() * .1); add({ x: 0, z: 0, r: .85, h: 9, push: 1, m: gh, mv: function (o, t) { var a = a0 + sp * t; o.x = R0 * Math.sin(a); o.z = -R0 * Math.cos(a) * .9 - 1.2 * K; o.m.position.set(o.x, 1 + Math.sin(t * 2.4 + i) * .3, o.z); o.m.rotation.y = -a } })
    })
  };

  function ST() { return TH[SCN] ? TH[SCN].story : (SCN === 'lab' ? STORY_LAB : STORY_PYR) }
  function pickV(arr, k) { return arr[(k || 0) % arr.length] }
  var DEV_TXT = {
    jump: function (n) { return n + ': 높은 곳에서 ⭐이 빛나요. 발판을 타고 올라가 점프로 잡아 보세요!' },
    shards: function (n) { return n + ': 흩어진 빛 조각 3개를 모으세요! 하나는 높은 곳에 있어요 (점프!)' },
    plates: function (n) { return n + ': 바닥 룬 발판이 켜지는 순서를 잘 보고, 똑같이 밟아 보세요!' },
    sequence: function (n) { return n + ': 빛나는 순서를 기억했다가, 같은 순서로 발판을 밟으세요!' },
    coinrun: function (n) { return n + ': 금화 5개를 모으세요! 돌아다니는 빨간 위험체에 닿으면 처음부터예요.' },
    charge: function (n) { return n + ': 빛나는 원 위에 서서 에너지를 3번 충전하세요!' },
    wisp: function (n) { return n + ': 도망 다니는 빛의 정령을 3번 붙잡으세요! (달리기 버튼이 도움이 돼요)' },
    relay: function (n) { return n + ': 바닥의 빛 고리 4개를 제한 시간 안에 모두 밟아 켜세요!' },
    torches: function (n) { return n + ': 횃불 4개를 1번부터 4번까지 순서대로 가까이 가서 밝히세요!' },
    freeze: function (n) { return n + ': 감시자의 눈이 초록일 때만 달리세요! 빨간색일 때 움직이면 처음으로 돌아가요.' },
    trail: function (n) { return n + ': 한 걸음씩 나타나는 빛나는 발자국을 따라 끝까지 가세요!' },
    sweeper: function (n) { return n + ': 노란 원 안에서 7초 동안 버티세요! 돌아가는 가시덩굴은 점프로 넘어요.' },
    balloons: function (n) { return n + ': 빛기둥 아래 떠 있는 풍선 4개를 점프해서 터뜨리세요!' },
    courier: function (n) { return n + ': 빛나는 짐을 집어 파란 고리까지 3번 배달하세요!' },
    spotlight: function (n) { return n + ': 움직이는 빛줄기 안에 7초 동안 서 있으세요! 빛을 따라가야 해요.' },
    herd: function (n) { return n + ': 가까이 가면 도망가는 빛 양 3마리를 울타리가 있는 초록 우리에 몰아넣으세요!' },
    colorpick: function (n) { return n + ': 위에 뜬 큰 구슬과 같은 색의 발판을 밟으세요! 3번 맞히면 돼요.' },
    counting: function (n) { return n + ': 위의 등이 몇 번 깜빡이는지 세고, 같은 숫자의 발판을 밟으세요!' },
    boxpush: function (n) { return n + ': 상자를 몸으로 밀어서 초록 고리 안에 넣으세요!' },
    numline: function (n) { return n + ': 식을 풀어 알맞은 눈금 위에 1초 서 있으세요. 2문제예요.' },
    sorting: function (n) { return n + ': 빛 구슬을 주워 같은 색 고리까지 옮기세요. 3개 모두!' },
    lightsout: function (n) { return n + ': 칸을 밟으면 그 칸과 상하좌우 칸의 불이 바뀌어요. 9칸을 모두 켜세요!' },
    memory: function (n) { return n + ': 칸을 밟아 그림을 확인하고, 같은 그림 짝 3쌍을 찾으세요!' },
    oddone: function (n) { return n + ': 다섯 개 중 다른 하나를 3번 찾아내세요. (색 → 모양 → 높이)' },
    scale: function (n) { return n + ': 추를 주워 가운데 고리에 올려 왼쪽 무게와 똑같이 맞추세요!' },
    shellgame: function (n) { return n + ': 구슬이 든 컵을 눈으로 따라가다가, 멈추면 그 컵 앞에 서세요. 2번!' },
    measure: function (n) { return n + ': 3L, 5L 통만 써서 5L 통에 정확히 4L의 물을 만드세요!' },
    ferry: function (n) { return n + ': 오가는 배에 올라타 강 건너편 노란 고리까지 가세요. 물에 빠지면 처음으로!' },
    rhythm: function (n) { return n + ': 가운데 원에서 줄어드는 고리가 초록 선에 닿을 때 점프! 4번 연속 맞추세요.' },
    tightrope: function (n) { return n + ': 빛나는 외줄 위로만 걸어 노란 고리까지 가세요. 벗어나면 처음부터!' },
    bounce: function (n) { return n + ': 분홍 원 안에서 식이 알려 주는 횟수만큼 점프하세요!' },
    mixcolor: function (n) { return n + ': 위의 구슬과 같은 색이 되도록 물감 발판 두 개를 밟고 솥에 들어가세요. 2번!' },
    meteor: function (n) { return n + ': 운석 그림자를 피하며 주황 원 안에서 10초를 버티세요!' },
    allon: function (n) { return n + ': 스위치는 4초만 켜져요. 세 개를 한꺼번에 켜세요!' },
    starfall: function (n) { return n + ': 별똥별 그림자 위로 달려가 6개를 받으세요!' },
    searchlight: function (n) { return n + ': 파란 고리에서 출발해 탐조등에 들키지 않고 가운데 탑까지 가세요!' },
    windstorm: function (n) { return n + ': 돌풍에 밀려 구덩이에 빠지지 않게 버티며 건너편까지 가세요!' },
    treadmill: function (n) { return n + ': 컨베이어가 잠깐 쉬는 틈에 달려서 건너편 노란 고리까지 가세요!' },
    sumpad: function (n) { return n + ': 위에 적힌 계산을 풀고, 답이 적힌 발판을 밟으세요! 3번 맞히면 돼요.' },
    hoops: function (n) { return n + ': 떠 있는 고리 4개를 번호 순서대로 점프해서 통과하세요!' },
    dash: function (n) { return n + ': 파란 출발 고리를 밟고 제한 시간 안에 노란 도착 고리까지 달리세요!' },
    minefield: function (n) { return n + ': 바닥 칸이 빨갛게 변하면 위험해요! 점프하거나 피해서 노란 고리까지 건너세요.' },
    hotcold: function (n) { return n + ': 숨은 보물 2개를 찾으세요! 화면 아래 글이 차갑다/뜨겁다로 알려 줘요.' },
    pillars: function (n) { return n + ': 기둥 4개를 가장 낮은 것부터 높은 순서로 만져 보세요!' },
    ascend: function (n) { return n + ': 발판에 적힌 수를 작은 수부터 큰 수 순서로 밟으세요! (음수도 있어요)' },
    orbit: function (n) { return n + ': 빙글빙글 도는 빛 구슬 4개에 닿아 붙잡으세요!' },
    whack: function (n) { return n + ': 빛나며 솟아오르는 기둥에 얼른 닿으세요! 6번이면 돼요.' },
    guide: function (n) { return n + ': 노란 빛 안내자를 따라가세요! 가는 길이 노란 선으로 보여요. 3곳을 지나면 끝!' },
    ladder: function (n) { return n + ': ' + (SCN === 'lab' ? (curIdx === 1 ? '빛나는 얼음을 깨 보세요. 얼음 속에 묻힌' : '빛나는 곳의 장치를 작동해 보세요. 숨겨져 있던') + ' 사다리로 높은 곳에 올라가 문제를 찾아요!' : '빛나는 땅을 파 보세요. 묻혀 있는 사다리로 높은 곳에 올라가 문제를 찾아요!') }
  };
  function buildClue(i) {
    var g = new THREE.Group(), ups = [], col = 0xffe27a;
    if (i === 0) {
      var m = new THREE.Mesh(new THREE.ConeGeometry(1.0, .55, 18), mat(0xe9c46a, { roughness: 1 })); m.position.y = .27; g.add(m);
      var gl = embers(26, 0xfff2b0, 1.1, 1.0); gl.position.y = .3; g.add(gl); ups.push(function (t, dt) { stepEmbers(gl, dt, .4) }); col = 0xffe27a;
    } else if (i === 1) {
      var sh = new THREE.Mesh(new THREE.ConeGeometry(.28, 1.0, 5), new THREE.MeshStandardMaterial({ color: 0xcff8ff, emissive: 0x2ab8d0, emissiveIntensity: .9, metalness: .9, roughness: .1 })); sh.position.y = .9; sh.rotation.z = .35; g.add(sh);
      ups.push(function (t) { sh.position.y = .9 + Math.sin(t * 2) * .12; sh.rotation.y = t * 1.4 }); col = 0x9ff3ff;
    } else if (i === 2) {
      var rk = new THREE.Mesh(new THREE.DodecahedronGeometry(.45), mat(0x2a1a14, { roughness: .9 })); rk.position.y = .35; g.add(rk);
      var em = new THREE.Mesh(new THREE.SphereGeometry(.2, 12, 10), new THREE.MeshBasicMaterial({ color: 0xff6a1a })); em.position.y = .7; g.add(em);
      var pe = embers(24, 0xff9a3a, .7, 1.6); pe.position.y = .5; g.add(pe); ups.push(function (t, dt) { stepEmbers(pe, dt, .7); em.scale.setScalar(.8 + .3 * Math.sin(t * 7)) }); col = 0xff9a3a;
    } else {
      var bs = new THREE.Mesh(new THREE.BoxGeometry(.8, .35, .8), mat(0x6b5a40, { roughness: .9 })); bs.position.y = .18; g.add(bs);
      var rod = new THREE.Group(); rod.position.set(0, .4, 0); var st = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 1.2, 8), mat(0x9a6a2a, { metalness: .6, roughness: .4 })); st.position.y = .6; rod.add(st);
      var kn = new THREE.Mesh(new THREE.SphereGeometry(.16, 12, 10), new THREE.MeshStandardMaterial({ color: 0xd6452b, emissive: 0x802010, emissiveIntensity: .6 })); kn.position.y = 1.25; rod.add(kn); rod.rotation.x = -.5; g.add(rod);
      ups.push(function (t) { kn.material.emissiveIntensity = .5 + .4 * Math.sin(t * 4) }); col = 0xffe27a; g.userData.rod = rod;
    }
    g.add(glowRing(col)); var b = beam(col); b.scale.set(.6, .55, .6); b.position.y = 1.7; g.add(b);
    return { group: g, ups: ups, ring: g.children[g.children.length - 2], beam: b, col: col, done: false, i: i };
  }
  function toast(txt, sec) {
    if (!toastEl) return; SFX('toast'); toastEl.textContent = sk(txt); toastEl.style.opacity = '1'; toastEl.style.transform = 'translateX(-50%) translateY(0)'; toastT = performance.now() + (sec || 5) * 1000;
  }
  /* ---------- 점프 코스: 발판을 타고 올라가 꼭대기 별(⭐)을 잡으면 문제가 나타난다 ---------- */
  function buildCourse(sg, col) {
    plats = []; star = null;
    var tops = [.5, 1.1, 1.7], CR = 5.4 * K, dg = 2.06 / CR * 180 / Math.PI, angs = [108, 108 + dg, 108 + 2 * dg], i;
    var grp = new THREE.Group();
    tops.forEach(function (tp, k) {
      var a = sg * angs[k] * Math.PI / 180, x = CR * Math.sin(a), z = -CR * Math.cos(a);
      var st = new THREE.Mesh(new THREE.CylinderGeometry(.8, .88, tp, 24), mat(0x8a7350, { roughness: .85 })); st.position.set(x, tp / 2, z); grp.add(st);
      var top = new THREE.Mesh(new THREE.CylinderGeometry(.74, .74, .05, 24), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: .55, roughness: .4 })); top.position.set(x, tp + .02, z); grp.add(top);
      var rg = new THREE.Mesh(new THREE.TorusGeometry(.8, .035, 8, 32), new THREE.MeshBasicMaterial({ color: col })); rg.rotation.x = Math.PI / 2; rg.position.set(x, tp + .04, z); grp.add(rg);
      plats.push({ x: x, z: z, r: .8, top: tp });
    });
    var L = plats[2], sm = new THREE.Group(), shape = new THREE.Shape(), n = 5, j;
    for (j = 0; j < n * 2; j++) { var rr = j % 2 ? .17 : .4, an = Math.PI / 2 + j * Math.PI / n; if (j) shape.lineTo(rr * Math.cos(an), rr * Math.sin(an)); else shape.moveTo(rr * Math.cos(an), rr * Math.sin(an)) }
    shape.closePath();
    var sg2 = new THREE.ExtrudeGeometry(shape, { depth: .12, bevelEnabled: false }); sg2.translate(0, 0, -.06);
    var sm1 = new THREE.Mesh(sg2, new THREE.MeshStandardMaterial({ color: 0xffd23a, emissive: 0xffb400, emissiveIntensity: .9, roughness: .3, metalness: .5 })); sm.add(sm1);
    var hl = new THREE.Mesh(new THREE.SphereGeometry(.62, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: .22, blending: THREE.AdditiveBlending, depthWrite: false })); sm.add(hl);
    var bm = beam(0xffe27a); bm.scale.set(.5, .6, .5); bm.position.y = -.2; sm.add(bm);
    sm.position.set(L.x, L.top + 1.15, L.z); grp.add(sm);
    star = { obj: sm, x: L.x, z: L.z, y: L.top + 1.15, top: L.top, t: 0, done: false, spin: sm1 };
    world.add(grp); star.grp = grp;
  }
  function collectStar() {
    if (!star || star.done || stage !== 'clue') return;
    star.done = true; SFX('star'); toast('⭐ 점프 성공! 높은 곳에 숨은 별을 잡았어요!', 3);
    clue.done = true; busy = null; finishClue(); updateChip(true);
  }

  /* ---------- 장치(문제 상자를 나타나게 하는 방법) 여러 가지 ----------
     dig    : 빛나는 곳에 다가가 버튼을 눌러 단서를 파낸다 (방마다 모양이 다름)
     jump   : 발판을 타고 올라가 꼭대기 ⭐을 잡는다
     shards : 흩어진 빛 조각 3개를 모은다 (하나는 높은 곳)
     plates : 룬 발판이 켜지는 순서를 보고 같은 순서로 밟는다 */
  function hideClue() { clue.group.visible = false; clue.pos.set(999, 0, 999) }
  function completeDev(msg) {
    SFX('chime');
    if (!clue || stage !== 'clue') return;
    if (msg) toast(msg, 2.6);
    clue.done = true; busy = null; finishClue(); updateChip(true);
  }
  function startDevice(dv, deg, col) {
    dev = null; plats = []; star = null;
    var sg = deg > 0 ? 1 : -1;
    if (dv === 'jump') { buildCourse(sg, col); dev = { type: 'jump', hint: function () { return '⭐ 높은 곳에 단서가! 점프 버튼으로 발판을 올라가 보세요' } }; hideClue() }
    else if (dv === 'shards') { dev = buildShards(col); hideClue() }
    else if (dv === 'plates') { dev = buildPlates(sg, col); hideClue() }
    else if (dv === 'wisp') { dev = buildWisp(col); hideClue() }
    else if (dv === 'sequence') { dev = buildSequence(col); hideClue() }
    else if (dv === 'coinrun') { dev = buildCoinrun(col); hideClue() }
    else if (dv === 'charge') { dev = buildCharge(col); hideClue() }
    else if (dv === 'relay') { dev = buildRelay(col); hideClue() }
    else if (dv === 'ladder') { dev = buildLadder(col) }
    else if (ND[dv]) { dev = ND[dv](col); hideClue() }
    curDev = dv;
  }

  /* ======================================================================
     새 장치 20종 + 이야기 연결 (장치가 서로 물건으로 이어진다)
     - 모든 장치는 '필요한 물건(n)'을 쓰고 '얻는 물건(g)'을 남긴다.
     - 한 장치에서 얻은 물건이 바로 다음 장치의 '필요한 물건'이 되도록 순서를 짠다. (chainDev)
     ====================================================================== */
  var ITEMS = { M: '🗺️', K: '🗝️', L: '🔦', G: '⚙️', W: '💧', R: '🪢', C: '💎', D: '🔢', P: '⚡', S: '🌱' };
  var ITEMN = {
    pyramid: { M: '낡은 파피루스 지도', K: '황금 열쇠', L: '성스러운 횃불빛', G: '청동 톱니', W: '나일의 물병', R: '낙타 가죽 밧줄', C: '호루스의 수정', D: '상형문자 암호', P: '태양의 힘', S: '신성한 씨앗' },
    lab: { M: '연구소 도면', K: '보안 카드', L: '비상 손전등', G: '정밀 기어', W: '증류수 병', R: '고강도 케이블', C: '시약 결정', D: '접속 코드', P: '고용량 배터리', S: '배양 샘플' },
    ocean: { M: '낡은 해도', K: '산호 열쇠', L: '발광 해파리 불빛', G: '잠수정 톱니', W: '맑은 샘물', R: '튼튼한 닻줄', C: '진주 수정', D: '소라 암호', P: '전기뱀장어의 힘', S: '해초 씨앗' },
    space: { M: '낡은 성도', K: '에너지 키', L: '비상 조명탄', G: '추진기 톱니', W: '냉각수', R: '안전 로프', C: '우주 결정', D: '항법 코드', P: '핵융합 전력', S: '외계 씨앗' },
    magic: { M: '마법 지도', K: '마법 열쇠', L: '요정의 등불', G: '시계탑 톱니', W: '생명의 물', R: '덩굴 밧줄', C: '마력 수정', D: '룬 암호', P: '마나의 힘', S: '마법 씨앗' }
  };
  function itemName(k) { var t = ITEMN[SCN] || ITEMN.pyramid; return (ITEMS[k] || '') + ' ' + (t[k] || '') }
  /* n=필요한 물건, g=얻는 물건, u=그 물건으로 하는 일 */
  var DEVINFO = {
    dig: { n: 'M', g: 'K', u: '지도에 표시된 땅을 파서 묻힌 것을 찾아요' },
    trail: { n: 'M', g: 'D', u: '지도에 그려진 발자국 길을 따라가요' },
    hotcold: { n: 'M', g: 'C', u: '지도 속 숨은 보물을 차갑고 뜨거운 느낌으로 찾아요' },
    plates: { n: 'K', g: 'L', u: '열쇠로 룬 발판의 잠금을 풀고 불빛 순서대로 밟아요' },
    pillars: { n: 'K', g: 'G', u: '열쇠구멍이 있는 기둥을 낮은 것부터 차례로 열어요' },
    courier: { n: 'K', g: 'W', u: '열쇠로 연 상자의 짐을 정해진 곳으로 배달해요' },
    torches: { n: 'L', g: 'M', u: '불빛으로 어둠 속 횃불 4개를 1번부터 밝혀요' },
    shards: { n: 'L', g: 'R', u: '불빛을 비춰 흩어진 빛 조각 3개를 모아요' },
    balloons: { n: 'L', g: 'P', u: '불빛에 반짝이는 높은 풍선을 점프로 터뜨려요' },
    ladder: { n: 'G', g: 'S', u: '톱니로 땅속 장치를 돌려 사다리를 꺼내요' },
    whack: { n: 'G', g: 'K', u: '톱니 장치가 돌며 솟는 기둥을 두드려요' },
    hoops: { n: 'G', g: 'D', u: '톱니가 돌아 열리는 고리를 차례로 통과해요' },
    coinrun: { n: 'W', g: 'C', u: '물에 씻겨 드러난 금화를 모아요' },
    herd: { n: 'W', g: 'S', u: '물을 찾아 도망 다니는 빛 양을 우리에 몰아요' },
    spotlight: { n: 'W', g: 'M', u: '물 위에 비친 움직이는 빛줄기를 따라 서 있어요' },
    jump: { n: 'R', g: 'G', u: '밧줄을 타고 높은 곳의 별을 잡아요' },
    freeze: { n: 'R', g: 'L', u: '밧줄 다리를 감시자의 눈치를 보며 건너요' },
    minefield: { n: 'R', g: 'K', u: '밧줄을 잡고 위험한 바닥을 건너요' },
    relay: { n: 'C', g: 'P', u: '수정의 빛으로 빛 고리 4개를 시간 안에 밟아요' },
    orbit: { n: 'C', g: 'W', u: '수정 둘레를 도는 빛 구슬을 붙잡아요' },
    colorpick: { n: 'C', g: 'R', u: '수정이 알려 주는 색의 발판을 찾아요' },
    sequence: { n: 'D', g: 'G', u: '암호대로 빛나는 순서를 기억해 밟아요' },
    counting: { n: 'D', g: 'M', u: '암호 신호의 깜빡임 횟수를 세어 맞는 숫자를 밟아요' },
    ascend: { n: 'D', g: 'S', u: '암호 숫자를 작은 것부터 차례로 밟아요' },
    charge: { n: 'P', g: 'D', u: '에너지를 받아 충전 지점 3곳에서 기다려요' },
    wisp: { n: 'P', g: 'W', u: '에너지에 이끌린 빛의 정령을 붙잡아요' },
    guide: { n: 'P', g: 'C', u: '에너지가 밝혀 주는 안내자를 따라가요' },
    sweeper: { n: 'S', g: 'L', u: '씨앗이 자라는 동안 돌아가는 가시덩굴을 피해 버텨요' },
    sumpad: { n: 'S', g: 'R', u: '씨앗 상자에 적힌 계산의 답 발판을 밟아요' },
    dash: { n: 'S', g: 'P', u: '씨앗이 시들기 전에 끝까지 달려가요' },
    boxpush: { n: 'M', g: 'S', u: '지도에 표시된 자리까지 무거운 상자를 밀어 옮겨요' },
    numline: { n: 'M', g: 'L', u: '지도의 눈금(수직선) 위 알맞은 자리에 서요' },
    sorting: { n: 'K', g: 'C', u: '열쇠로 연 상자 속 빛 구슬을 같은 색 고리로 옮겨요' },
    lightsout: { n: 'K', g: 'R', u: '열쇠로 열린 9칸 불빛 판을 모두 켜요' },
    memory: { n: 'L', g: 'D', u: '불빛으로 비춰 숨은 그림 짝을 찾아요' },
    oddone: { n: 'L', g: 'W', u: '불빛으로 비춰 다른 하나를 찾아내요' },
    scale: { n: 'G', g: 'M', u: '톱니 저울에 추를 올려 무게를 맞춰요' },
    shellgame: { n: 'G', g: 'P', u: '돌아가는 톱니 컵 중 구슬이 든 컵을 맞혀요' },
    measure: { n: 'W', g: 'K', u: '물통의 물로 정확한 양을 재요' },
    ferry: { n: 'W', g: 'G', u: '물길 위를 오가는 배를 타고 건너요' },
    rhythm: { n: 'R', g: 'C', u: '밧줄이 흔들리는 박자에 맞춰 뛰어요' },
    tightrope: { n: 'R', g: 'S', u: '밧줄을 걸쳐 놓은 외줄 위를 건너요' },
    bounce: { n: 'C', g: 'M', u: '수정이 알려 준 횟수만큼 통통 튀어요' },
    mixcolor: { n: 'C', g: 'D', u: '수정 가루로 목표 색을 섞어요' },
    meteor: { n: 'D', g: 'P', u: '암호 신호가 알려 주는 운석 그림자를 피해요' },
    allon: { n: 'D', g: 'L', u: '암호 스위치 세 개를 한꺼번에 켜요' },
    starfall: { n: 'P', g: 'R', u: '에너지에 이끌려 떨어지는 별똥별을 받아요' },
    searchlight: { n: 'P', g: 'K', u: '에너지 차단으로 어두워진 틈에 탐조등을 피해 숨어들어요' },
    windstorm: { n: 'S', g: 'W', u: '씨앗이 날아가지 않게 돌풍을 버티며 건너요' },
    treadmill: { n: 'S', g: 'G', u: '씨앗을 안고 거꾸로 도는 컨베이어를 달려 올라가요' }
  };
  function chainDev(scn, room, n) {
    var ids = Object.keys(DEVINFO), item = 'M', used = [], seed = 7, i, k, out = 'dig', s = String(scn) + ':' + room;
    for (i = 0; i < s.length; i++) seed = (seed * 31 + s.charCodeAt(i)) >>> 0;
    function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }
    for (k = 0; k <= n; k++) {
      var c = ids.filter(function (id) { return DEVINFO[id].n === item && used.slice(-5).indexOf(id) < 0 && (id !== 'ladder' || k % 2 === 1) });
      if (!c.length) c = ids.filter(function (id) { return DEVINFO[id].n === item && (id !== 'ladder' || k % 2 === 1) });
      if (!c.length) c = ids.filter(function (id) { return DEVINFO[id].n === item });
      out = c[Math.floor(rnd() * c.length)]; used.push(out); item = DEVINFO[out].g;
    }
    return out;
  }
  function devTxt(dv, nm) { return DEV_TXT[dv] ? DEV_TXT[dv](nm || '').replace(/^: /, '') : '' }
  function useLine(dv) { var d = DEVINFO[dv]; return d ? '🎒 [' + itemName(d.n) + '] 사용 → ' + d.u + '. ' : '' }
  function gainLine(dv) { var d = DEVINFO[dv]; return d ? '🎁 획득: [' + itemName(d.g) + ']' : '' }

  /* ======================================================================
     이야기 카드 · 가방 · 얻은 물건 보여 주기
     - 방/문제가 바뀔 때마다 '가진 물건 → 무엇을 해야 문제를 얻는지' 카드가 나오고, 읽고 버튼을 눌러야 시작한다.
     - 장치를 풀어 얻은 물건은 3D로 떠오르고, 화면 오른쪽 '가방'에 쌓인다.
     - 📜 버튼으로 지금까지의 이야기와 모은 물건을 언제든 다시 볼 수 있다.
     ====================================================================== */
  var bag = [], storyLog = [], cardEl = null, bagEl = null, logBtn = null, giftEl = null, gift3d = null, cardAfter = null;
  function itemOnly(k) { var t = ITEMN[SCN] || ITEMN.pyramid; return t[k] || '' }
  function mkEl(tag, css, txt) { var e = document.createElement(tag); if (css) e.style.cssText = css; if (txt != null) e.textContent = txt; return e }
  function bagAdd(k) { if (!k) return; var i = bag.indexOf(k); if (i >= 0) bag.splice(i, 1); bag.push(k) }
  function drawBag(hot) {
    if (!view) return;
    if (!bagEl) bagEl = mkEl('div', 'position:absolute;right:16px;top:142px;display:flex;flex-direction:column;gap:6px;z-index:5;pointer-events:none');
    if (bagEl.parentNode !== view) view.appendChild(bagEl);
    bagEl.innerHTML = '';
    bag.slice(-5).forEach(function (k) {
      var on = (k === hot), d = mkEl('div', 'width:64px;padding:3px 2px 4px;border-radius:12px;background:rgba(25,16,6,.8);border:2px solid ' + (on ? '#ffe27a' : 'rgba(255,226,140,.4)') + ';text-align:center;color:#ffeec0;font-size:10px;line-height:1.15;font-weight:700' + (on ? ';box-shadow:0 0 14px #ffe27a' : ''));
      d.dataset.k = k; d.appendChild(mkEl('div', 'font-size:28px;line-height:32px', ITEMS[k])); d.appendChild(mkEl('div', '', itemOnly(k))); bagEl.appendChild(d);
    });
    bagEl.style.display = (opts.lobby || opts.noTarget || !bag.length) ? 'none' : 'flex';
  }
  function ensureLogBtn() {
    if (!view) return;
    if (!logBtn) {
      logBtn = mkEl('div', 'position:absolute;right:19px;top:82px;width:52px;height:52px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:26px;background:rgba(25,16,6,.85);border:2px solid rgba(255,226,140,.8);box-shadow:0 2px 8px rgba(0,0,0,.5);z-index:5;cursor:pointer;pointer-events:auto;user-select:none', '📜');
      ['pointerdown', 'pointerup', 'pointermove'].forEach(function (n) { logBtn.addEventListener(n, function (e) { e.stopPropagation() }) });
      logBtn.addEventListener('click', function (e) { e.stopPropagation(); if (panel || cardEl) return; openMission({ log: true }) });
    }
    if (logBtn.parentNode !== view) view.appendChild(logBtn);
    logBtn.style.display = (opts.lobby || opts.noTarget) ? 'none' : 'flex';
  }
  function logPush(t) { if (t && storyLog.indexOf(t) < 0) storyLog.push(t) }
  function closeMission() {
    if (!cardEl) return; var a = cardAfter; cardAfter = null;
    if (cardEl.parentNode) cardEl.parentNode.removeChild(cardEl); cardEl = null;
    panel = false; if (joyEl && avOn) joyEl.style.display = 'block'; updateChip(true);
    if (a) a();
  }
  function itemTile(k, label, unknown) {
    var t = mkEl('div', 'flex:0 0 auto;width:104px;padding:5px 3px;border-radius:14px;text-align:center;background:' + (unknown ? 'rgba(255,255,255,.06)' : 'radial-gradient(circle,rgba(255,226,140,.35),rgba(255,226,140,.08))') + ';border:2px ' + (unknown ? 'dashed rgba(255,226,140,.5)' : 'solid rgba(255,226,140,.85)'));
    t.appendChild(mkEl('div', 'font-size:12px;color:#ffd978;font-weight:800', label));
    t.appendChild(mkEl('div', 'font-size:40px;line-height:48px;' + (unknown ? 'opacity:.55' : 'filter:drop-shadow(0 0 10px #ffd54a)'), unknown ? '❓' : ITEMS[k]));
    t.appendChild(mkEl('div', 'font-size:14px;font-weight:800;color:#fff3c8', unknown ? '장치를 풀면 알 수 있어요' : itemOnly(k)));
    return t;
  }
  /* m: {arrive[], quest, dv(지금 쓸 장치), gain(방금 얻은 물건 장치), final, log, title, after} */
  function openMission(m) {
    if (!view) { if (m.after) m.after(); return }
    if (cardEl && cardEl.parentNode) cardEl.parentNode.removeChild(cardEl);
    var d = m.dv ? DEVINFO[m.dv] : null, ov = mkEl('div', 'position:absolute;inset:0;z-index:8;background:rgba(8,5,2,.72);display:flex;align-items:center;justify-content:center;padding:10px;pointer-events:auto');
    ['pointerdown', 'pointerup', 'pointermove', 'click'].forEach(function (n) { ov.addEventListener(n, function (e) { e.stopPropagation() }) });
    var wrap = mkEl('div', 'width:100%;max-width:600px;max-height:97%;display:flex;flex-direction:column;box-sizing:border-box;padding:12px 16px;border-radius:18px;background:linear-gradient(#2a1c0a,#1a1105);border:2px solid rgba(255,226,140,.7);box-shadow:0 8px 30px rgba(0,0,0,.6)');
    var box = mkEl('div', 'flex:1 1 auto;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;box-sizing:border-box;padding:0 2px;border-radius:18px;color:#ffeec0;font-size:16px;line-height:1.5');
    box.appendChild(mkEl('div', 'font-size:20px;font-weight:900;color:#ffe27a;margin-bottom:8px', m.log ? '📜 지금까지의 이야기' : (m.title || ('📜 ' + (opts.roomName || '새로운 방')))));
    var lines = m.log ? storyLog : (m.arrive || []);
    lines.forEach(function (t) { box.appendChild(mkEl('div', 'margin:3px 0;font-weight:600', sk(t))) });
    if (!m.log && m.quest) box.appendChild(mkEl('div', 'margin:8px 0 2px;padding:8px 10px;border-radius:10px;background:rgba(255,226,140,.12);font-weight:800;color:#fff3c8', '🧭 ' + sk(m.quest)));
    if (m.log) {
      if (bag.length) {
        box.appendChild(mkEl('div', 'margin:10px 0 4px;font-weight:900;color:#ffd978', '🎒 지금까지 모은 물건'));
        var br = mkEl('div', 'display:flex;gap:8px;flex-wrap:wrap'); bag.forEach(function (k) { br.appendChild(itemTile(k, '', false)) }); box.appendChild(br);
      }
      if (curTask) { box.appendChild(mkEl('div', 'margin:10px 0 4px;font-weight:900;color:#ffd978', '👉 지금 할 일')); curTask.forEach(function (t) { box.appendChild(mkEl('div', 'margin:3px 0;font-weight:700', sk(t))) }) }
    } else if (d) {
      var sit = mkEl('div', 'margin:8px 0;padding:10px 12px;border-radius:12px;background:rgba(255,120,80,.12);border:1px solid rgba(255,160,110,.5);font-weight:800;color:#ffd9c0', '⚠️ ' + (SIT[d.n] || ''));
      box.appendChild(sit);
      var how = mkEl('div', 'margin:6px 0;padding:10px 12px;border-radius:12px;background:rgba(255,226,140,.1);border:1px solid rgba(255,226,140,.4)');
      how.appendChild(mkEl('div', 'font-weight:900;color:#ffd978;margin-bottom:4px', '👉 문제를 얻는 방법'));
      how.appendChild(mkEl('div', 'font-weight:700', '① 가방에서 이 상황을 해결할 물건을 스스로 골라 써 보세요.'));
      how.appendChild(mkEl('div', 'font-weight:700', '② 알맞게 쓰면 장치가 깨어나요. 장치를 풀면 새 물건을 얻고, 빛나는 제단이 나타나요.'));
      how.appendChild(mkEl('div', 'font-weight:700', '③ 제단에 가까이 가서 ✋ 버튼을 눌러 문제를 열어요.'));
      box.appendChild(how);
      var row = mkEl('div', 'display:flex;align-items:center;justify-content:center;gap:8px;margin:8px 0 6px;flex-wrap:wrap');
      if (m.gain && DEVINFO[m.gain]) { row.appendChild(itemTile(DEVINFO[m.gain].g, '방금 얻은 물건', false)) }
      else bag.slice(-4).forEach(function (k) { row.appendChild(itemTile(k, '가방 속 물건', false)) });
      box.appendChild(row);
      curTask = ['⚠️ ' + (SIT[d.n] || ''), '가방에서 알맞은 물건을 골라 쓰면 장치가 깨어나요.'];
    } else if (m.final) {
      var fh = mkEl('div', 'margin:8px 0;padding:10px 12px;border-radius:12px;background:rgba(255,226,140,.1);border:1px solid rgba(255,226,140,.4);font-weight:700', '🔒 빛나는 장치 네 곳에 차례로 다가가 오른쪽 아래 버튼을 누르고 숫자를 넣으세요. 네 곳이 모두 열리면 문이 열려요!');
      box.appendChild(fh); curTask = ['🔒 빛나는 장치 네 곳에 숫자를 넣으면 문이 열려요.'];
    }
    var go = mkEl('div', 'flex:0 0 auto;margin:10px auto 0;width:78%;text-align:center;padding:12px 0;border-radius:40px;font-size:20px;font-weight:900;color:#2a1a02;background:linear-gradient(#ffe27a,#e0a92a);cursor:pointer;user-select:none', m.log ? '닫기' : '알겠어요! 시작하기 ▶');
    go.addEventListener('click', function (e) { e.stopPropagation(); closeMission() });
    wrap.appendChild(box); wrap.appendChild(go); ov.appendChild(wrap); view.appendChild(ov);
    try { if (box.scrollHeight > box.clientHeight + 4) { var mr = mkEl('div', 'flex:0 0 auto;text-align:center;font-size:13px;font-weight:800;color:#ffd978;margin-top:4px', '⬇ 아래로 밀면 더 있어요'); wrap.insertBefore(mr, go) } } catch (x) { } cardEl = ov; cardAfter = m.after || null;
    panel = true; endJoy(); lookId = null; drag = false; if (joyEl) { joy.x = joy.y = 0; joyEl.style.display = 'none' } if (toastEl) { toastEl.style.opacity = '0'; toastT = 0 } updateChip(true);
    try { SFX('toast') } catch (x) { }
  }
  var curTask = null;
  /* ----- 아이템 사용: 상황 힌트를 읽고 가방에서 알맞은 물건을 직접 골라 쓴다 ----- */
  var SIT = {
    M: '어디로 가야 할지 알 수 없어요. 길을 알려 줄 물건이 필요해요.',
    K: '단단히 잠겨 있어요. 열 수 있는 물건이 필요해요.',
    L: '사방이 너무 어두워요. 앞을 밝혀 줄 물건이 필요해요.',
    G: '장치가 멈춰 있어요. 다시 돌아가게 해 줄 부품이 필요해요.',
    W: '바짝 말라 있어요. 촉촉하게 적셔 줄 물건이 필요해요.',
    R: '건너거나 올라가야 해요. 몸을 붙잡아 줄 물건이 필요해요.',
    C: '신비한 힘이 흩어져 있어요. 그 힘을 모아 줄 물건이 필요해요.',
    D: '알 수 없는 신호가 깜빡여요. 풀어 읽을 물건이 필요해요.',
    P: '전기가 끊겨 있어요. 힘을 불어넣어 줄 물건이 필요해요.',
    S: '아무것도 자라지 않아요. 생명을 틔울 물건이 필요해요.'
  };
  var DECOY = [['🧢', '낡은 모자'], ['🍎', '간식 사과'], ['📒', '접힌 수첩'], ['🧦', '양말 한 짝'], ['🪁', '작은 연']];
  var useEl = null, useAfter = null, useBusy = false, use3d = null, useT = null;
  function closeUse(silent) {
    clearTimeout(useT); useBusy = false;
    if (useEl && useEl.parentNode) useEl.parentNode.removeChild(useEl); useEl = null;
    if (!silent) { panel = false; if (joyEl && avOn) joyEl.style.display = 'block'; updateChip(true) }
  }
  function launchUse(k) {                      // 3D: 물건이 아바타에서 장치로 날아가 빛을 터뜨린다
    try {
      if (!world || !av || !clue) return;
      var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: itemTex(k), transparent: true, depthTest: false })); sp.scale.setScalar(1.3); sp.renderOrder = 20; world.add(sp);
      use3d = { sp: sp, t: 0, a: av.position.clone(), b: clue.pos.clone(), pts: null, vel: null };
    } catch (e) { }
  }
  function openUse(dv, after) {
    var d = DEVINFO[dv];
    if (!d || !view || opts.again === 'skip') { if (after) after(); return }
    closeUse(true);
    var ch = [{ k: d.n, e: ITEMS[d.n], n: itemOnly(d.n) }], others = bag.filter(function (k) { return k !== d.n });
    others.sort(function () { return Math.random() - .5 }); others.slice(0, 2).forEach(function (k) { ch.push({ k: k, e: ITEMS[k], n: itemOnly(k) }) });
    var dc = DECOY.slice().sort(function () { return Math.random() - .5 }), q = 0; while (ch.length < 4 && q < dc.length) { ch.push({ k: '', e: dc[q][0], n: dc[q][1] }); q++ }
    ch.sort(function () { return Math.random() - .5 });
    var ov = mkEl('div', 'position:absolute;inset:0;z-index:8;background:rgba(8,5,2,.72);display:flex;align-items:center;justify-content:center;padding:10px;pointer-events:auto');
    ['pointerdown', 'pointerup', 'pointermove', 'click'].forEach(function (n) { ov.addEventListener(n, function (e) { e.stopPropagation() }) });
    var box = mkEl('div', 'width:100%;max-width:600px;max-height:97%;overflow-y:auto;box-sizing:border-box;padding:14px 16px;border-radius:18px;background:linear-gradient(#2a1c0a,#1a1105);border:2px solid rgba(255,226,140,.7);box-shadow:0 8px 30px rgba(0,0,0,.6);color:#ffeec0;text-align:center');
    box.appendChild(mkEl('div', 'font-size:20px;font-weight:900;color:#ffe27a', '🎒 어떤 물건을 써야 할까요?'));
    box.appendChild(mkEl('div', 'margin:8px 0;padding:9px 12px;border-radius:12px;background:rgba(255,120,80,.12);border:1px solid rgba(255,160,110,.5);font-size:17px;font-weight:800;color:#ffd9c0', '⚠️ ' + (SIT[d.n] || '')));
    var row = mkEl('div', 'display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin:8px 0'), tiles = [], wrong = 0, msg = mkEl('div', 'margin-top:12px;min-height:44px;font-size:16px;font-weight:700;line-height:1.4');
    ch.forEach(function (it) {
      var t = mkEl('div', 'width:116px;padding:8px 4px;border-radius:14px;cursor:pointer;user-select:none;background:rgba(255,226,140,.12);border:2px solid rgba(255,226,140,.7);transition:transform .15s');
      t.appendChild(mkEl('div', 'font-size:44px;line-height:52px', it.e)); t.appendChild(mkEl('div', 'font-size:14px;font-weight:800;color:#fff3c8', it.n)); t._it = it; tiles.push(t);
      t.addEventListener('click', function (e) {
        e.stopPropagation(); if (useBusy) return;
        if (it.k === d.n) {                                   // 정답: 사용 장면
          useBusy = true; SFX('found');
          tiles.forEach(function (x) { x.style.opacity = x === t ? '1' : '.25'; x.style.pointerEvents = 'none' }); t.style.transform = 'scale(1.18)'; t.style.boxShadow = '0 0 30px #ffd54a'; t.style.background = 'rgba(255,226,140,.45)';
          msg.style.color = '#fff3c8'; msg.textContent = '✨ ' + it.n + josa(it.n, '을') + ' 꺼내 사용했어요! ' + sk(d.u) + '.';
          bagAdd(d.n); drawBag(d.n); curTask = ['🎒 ' + it.n + ' → ' + sk(d.u) + '.', '장치를 풀면 ' + itemOnly(d.g) + josa(itemOnly(d.g), '을') + ' 얻고, 제단에서 ✋ 문제를 열 수 있어요.'];
          useT = setTimeout(function () { finishUse() }, 2600);
        } else {                                              // 오답: 감점 없이 힌트
          wrong++; SFX('wrong'); t.style.opacity = '.35'; t.style.pointerEvents = 'none'; msg.style.color = '#ffb4a0';
          msg.textContent = '🤔 ' + it.n + '(으)로는 해결이 안 될 것 같아요. 상황을 다시 읽어 보세요.' + (wrong >= 2 ? '  💡 힌트: ' + sk(d.u) + '.' : '');
          if (wrong >= 3) tiles.forEach(function (x) { if (x._it.k === d.n) { x.style.boxShadow = '0 0 18px #ffd54a'; x.style.borderColor = '#ffe27a' } });
        }
      });
      row.appendChild(t);
    });
    box.appendChild(row); box.appendChild(msg); ov.appendChild(box); view.appendChild(ov); useEl = ov; useAfter = after; useBusy = false;
    panel = true; endJoy(); lookId = null; drag = false; if (joyEl) { joy.x = joy.y = 0; joyEl.style.display = 'none' } if (toastEl) { toastEl.style.opacity = '0'; toastT = 0 } updateChip(true);
    function finishUse() { var a = useAfter; useAfter = null; closeUse(); launchUse(d.n); if (a) a() }
    ov._finish = finishUse;
  }
  function itemTex(k) {
    var c = document.createElement('canvas'); c.width = c.height = 256; var g = c.getContext('2d'), gr = g.createRadialGradient(128, 128, 8, 128, 128, 124);
    gr.addColorStop(0, 'rgba(255,244,180,.95)'); gr.addColorStop(.5, 'rgba(255,214,100,.5)'); gr.addColorStop(1, 'rgba(255,214,100,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    g.font = '120px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ITEMS[k], 128, 136); return new THREE.CanvasTexture(c);
  }
  /* 장치를 풀어 물건을 얻었을 때: 3D로 떠오르고, 화면 가운데에 크게 보였다가 가방으로 들어간다 */
  function giveItem(dv) {
    var d = DEVINFO[dv]; if (!d) return; bagAdd(d.g); drawBag(d.g);
    try {
      if (world && orc) { var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: itemTex(d.g), transparent: true, depthTest: false })); sp.scale.setScalar(.5); sp.position.set(orc.pos.x, 1.0, orc.pos.z); sp.renderOrder = 20; world.add(sp); gift3d = { sp: sp, t: 0, x: orc.pos.x, z: orc.pos.z } }
    } catch (e) { }
    if (!view) return;
    if (giftEl && giftEl.parentNode) giftEl.parentNode.removeChild(giftEl);
    var g = mkEl('div', 'position:absolute;left:50%;top:44%;transform:translate(-50%,-50%) scale(.3);opacity:0;z-index:7;text-align:center;pointer-events:none;transition:transform .5s cubic-bezier(.2,1.6,.4,1),opacity .4s;color:#fff3c8;font-weight:900;text-shadow:0 2px 8px #000');
    g.appendChild(mkEl('div', 'font-size:22px;color:#ffd978', '🎁 물건을 얻었어요!'));
    g.appendChild(mkEl('div', 'font-size:96px;line-height:112px;filter:drop-shadow(0 0 22px #ffd54a)', ITEMS[d.g]));
    g.appendChild(mkEl('div', 'font-size:22px', itemOnly(d.g)));
    view.appendChild(g); giftEl = g;
    setTimeout(function () { g.style.opacity = '1'; g.style.transform = 'translate(-50%,-50%) scale(1)' }, 30);
    setTimeout(function () {
      var tile = bagEl && bagEl.querySelector('[data-k="' + d.g + '"]'), vr = view.getBoundingClientRect(), tr = tile ? tile.getBoundingClientRect() : null;
      var gx = tr ? (tr.left + tr.width / 2 - vr.left) : vr.width - 40, gy = tr ? (tr.top + tr.height / 2 - vr.top) : 90;
      g.style.transition = 'left .8s ease-in,top .8s ease-in,transform .8s ease-in,opacity .8s'; g.style.left = gx + 'px'; g.style.top = gy + 'px'; g.style.transform = 'translate(-50%,-50%) scale(.15)'; g.style.opacity = '.2';
    }, 2600);
    setTimeout(function () { if (g.parentNode) g.parentNode.removeChild(g) }, 3500);
  }

  /* ---------- 시나리오마다 장치의 이름을 이야기에 맞게 바꾼다 (같은 장치라도 피라미드에서는 '황금 기름 방울', 해저에서는 '공기방울') ---------- */
  var SKIN = {"pyramid": [["풍선", "황금 기름 방울"], ["🎈", "🪔"], ["빛 양", "신성한 양"], ["🐑", "🐏"], ["룬 발판", "룬 석판"], ["발판", "석판"], ["감시자", "스핑크스"]], "lab": [["빛 양 3마리", "탈주 로봇 3대"], ["빨간 위험체", "붉은 스파크"], ["위험체", "스파크"], ["풍선", "압력 캡슐"], ["🎈", "🧪"], ["빛 양", "탈주 로봇"], ["🐑", "🤖"], ["룬 발판", "전원 패널"], ["발판", "패널"], ["횃불", "경광등"], ["가시덩굴", "레이저 빔"], ["금화", "데이터 칩"], ["🪙", "💾"], ["정령", "보안 드론"], ["빛 구슬", "에너지 셀"], ["구슬", "에너지 셀"], ["빛 고리", "레이저 게이트"], ["고리", "게이트"], ["우리", "격리 구역"], ["기둥", "냉각탑"], ["감시자", "감시 카메라"], ["보물", "시료"], ["짐", "시료 상자"]], "ocean": [["빛 양 3마리", "빛 해파리 3마리"], ["빨간 위험체", "붉은 독해파리"], ["위험체", "독해파리"], ["풍선", "공기방울"], ["🎈", "🫧"], ["빛 양", "빛 해파리"], ["🐑", "🪼"], ["룬 발판", "산호 발판"], ["발판", "산호 발판"], ["횃불", "발광 산호"], ["가시덩굴", "독 촉수"], ["금화", "진주"], ["🪙", "🦪"], ["정령", "물의 정령"], ["빛 구슬", "진주 구슬"], ["구슬", "진주 구슬"], ["빛 고리", "물살 고리"], ["고리", "물살 고리"], ["우리", "산호 우리"], ["기둥", "산호 기둥"], ["감시자", "거대 문어"], ["보물", "조개 속 진주"], ["짐", "물자 상자"]], "space": [["빛 양 3마리", "정찰 드론 3대"], ["빨간 위험체", "붉은 운석 파편"], ["위험체", "운석 파편"], ["풍선", "보급 캡슐"], ["🎈", "📦"], ["빛 양", "정찰 드론"], ["🐑", "🛸"], ["룬 발판", "도킹 패널"], ["발판", "패널"], ["횃불", "신호등"], ["가시덩굴", "레이저 그물"], ["금화", "에너지 셀"], ["🪙", "🔋"], ["정령", "구조 드론"], ["빛 구슬", "에너지 구체"], ["구슬", "에너지 구체"], ["빛 고리", "궤도 링"], ["고리", "궤도 링"], ["우리", "격납고"], ["기둥", "안테나"], ["감시자", "경비 AI"], ["보물", "비상 물자"], ["짐", "보급 상자"]], "magic": [["빛 양 3마리", "마법 양 3마리"], ["빨간 위험체", "저주 불꽃"], ["위험체", "저주 불꽃"], ["풍선", "마법 비눗방울"], ["🎈", "🫧"], ["빛 양", "마법 양"], ["룬 발판", "마법진"], ["발판", "마법진"], ["횃불", "요정 등불"], ["가시덩굴", "저주 덩굴"], ["금화", "마법 금화"], ["정령", "빛의 요정"], ["빛 구슬", "마력 구슬"], ["구슬", "마력 구슬"], ["빛 고리", "마법 고리"], ["고리", "마법 고리"], ["우리", "마법 울타리"], ["기둥", "마력 기둥"], ["감시자", "눈 달린 석상"], ["보물", "숨은 마법 책"], ["짐", "마법 상자"]]};
  var skinRe = {};
  function jongOf(w) { var c = w.charCodeAt(w.length - 1); return (c >= 0xAC00 && c <= 0xD7A3) ? (c - 0xAC00) % 28 : 0 }
  function josa(w, p) {                           // 바뀐 낱말 끝소리에 맞게 조사를 고친다 (을/를, 이/가, 은/는, 과/와, 으로/로)
    var j = jongOf(w), has = j > 0;
    if (p === '을' || p === '를') return has ? '을' : '를';
    if (p === '이' || p === '가') return has ? '이' : '가';
    if (p === '은' || p === '는') return has ? '은' : '는';
    if (p === '과' || p === '와') return has ? '과' : '와';
    return (has && j !== 8) ? '으로' : '로';
  }
  function sk(t) {
    var tb = SKIN[SCN]; if (!tb || !t) return t;
    var re = skinRe[SCN];
    if (!re) {
      var map = { '빛기둥': '빛기둥' }; tb.forEach(function (p) { map[p[0]] = p[1] });
      var keys = Object.keys(map).sort(function (a, b) { return b.length - a.length });
      re = skinRe[SCN] = { map: map, rx: new RegExp('(' + keys.join('|') + ')(?:(을|를|이|가|은|는|과|와|으로|로)(?![가-힣]))?', 'g') };
    }
    return String(t).replace(re.rx, function (m, w, p) { var n = re.map[w]; return p ? n + josa(n, p) : n });
  }

  /* ---------- 새 장치용 도우미 ---------- */
  var ND = {}, curDev = 'dig';
  function ndAdd(type, grp, o) { world.add(grp); o.type = type; o.grp = grp; o.hide = function () { grp.visible = false }; return o }
  function ndDisc(x, z, r0, r1, c, op) {
    var m = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op == null ? .7 : op, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
    var g = new THREE.Mesh(r0 > 0 ? new THREE.RingGeometry(r0, r1, 40) : new THREE.CircleGeometry(r1, 40), m); g.rotation.x = -Math.PI / 2; g.position.set(x, .05, z); return g;
  }
  function ndPole(x, z, c, h, r, op) {
    var m = new THREE.Mesh(new THREE.CylinderGeometry(r || .5, r || .5, h || 4, 16, 1, true), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op == null ? .14 : op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    m.position.set(x, (h || 4) / 2, z); return m;
  }
  function ndOrb(c, r) {
    var g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: c, emissiveIntensity: 1.3, roughness: .2 })));
    g.add(new THREE.Mesh(new THREE.SphereGeometry(r * 2.2, 14, 10), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .25, blending: THREE.AdditiveBlending, depthWrite: false })));
    return g;
  }
  function ndLab(txt, bg, sc, fg) { var s = textSprite(String(txt), fg || '#2a1a02', bg || '#ffe27a', 46); s.scale.multiplyScalar(sc || 2.4); return s }
  function ndBound(o, R) { var rr = Math.hypot(o.x, o.z); if (rr > R) { o.x *= R / rr; o.z *= R / rr } }
  var NDCOL = [0xff4a4a, 0x4a8aff, 0x4aff7a, 0xffd24a], NDCN = ['빨강', '파랑', '초록', '노랑'];
  function ndPad(grp, s, c, lab) {
    var m = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .45, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
    var rg = new THREE.Mesh(new THREE.CircleGeometry(1.1, 32), m); rg.rotation.x = -Math.PI / 2; rg.position.set(s.x, .04, s.z); grp.add(rg);
    grp.add(ndPole(s.x, s.z, c, 3, 1, .08));
    if (lab != null) { var l = ndLab(lab); l.position.set(s.x, 1.9, s.z); grp.add(l) }
    return m;
  }

  /* 1. 횃불: 번호 순서대로 밝힌다 */
  ND.torches = function (col) {
    var grp = new THREE.Group(), sp = [], T = [], nxt = 0, done = false, cool = 0, i;
    for (i = 0; i < 4; i++) {
      var s = rspot(sp, 6); sp.push(s);
      var g = new THREE.Group();
      var post = new THREE.Mesh(new THREE.CylinderGeometry(.1, .14, 1.3, 8), mat(0x6a5236)); post.position.y = .65; g.add(post);
      var bowl = new THREE.Mesh(new THREE.CylinderGeometry(.34, .18, .24, 12), mat(0x4a3a28)); bowl.position.y = 1.4; g.add(bowl);
      var fm = new THREE.MeshBasicMaterial({ color: 0x667788, transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false });
      var fl = new THREE.Mesh(new THREE.ConeGeometry(.28, .8, 10), fm); fl.position.y = 1.95; g.add(fl);
      var lb = ndLab(i + 1); lb.position.y = 2.9; g.add(lb);
      g.position.set(s.x, 0, s.z); grp.add(g); T.push({ x: s.x, z: s.z, on: false, fm: fm, fl: fl });
    }
    function reset() { T.forEach(function (q) { q.on = false }); nxt = 0 }
    return ndAdd('torches', grp, {
      pads: T,
      hint: function () { return '🔥 횃불 ' + nxt + '/4 — 1번부터 순서대로 가까이 가서 밝히세요' },
      update: function (t, dt, p) {
        T.forEach(function (q, k) {
          q.fl.scale.set(1, q.on ? 1 + .15 * Math.sin(t * 9 + k) : .5, 1); q.fm.color.setHex(q.on ? 0xffa23a : 0x667788); q.fm.opacity = q.on ? .85 : .45;
          if (!done && !q.on && t > cool && Math.hypot(p.x - q.x, p.z - q.z) < 1.2 && jy < 1.3) {
            if (k === nxt) { q.on = true; nxt++; SFX('ring'); if (nxt >= 4) { done = true; setTimeout(function () { completeDev('🔥 횃불 4개를 모두 밝혔어요!') }, 500) } else { toast('🔥 ' + nxt + '번 횃불 점화! 다음은 ' + (nxt + 1) + '번', 1.6); updateChip(true) } }
            else { toast('❌ 번호 순서가 달라요! 1번부터 다시', 2); reset(); cool = t + 1; updateChip(true) }
          }
        });
      }
    });
  };

  /* 2. 얼음땡: 눈이 빨갛게 변할 때 움직이면 처음으로 */
  ND.freeze = function (col) {
    var grp = new THREE.Group(), goal, tr = 0, lx = null, lz = 0, grace = 0, done = false, state = 'g';
    do { goal = rspot([], 1); tr++ } while (Math.hypot(goal.x, goal.z - 4.4 * K) < 10 && tr < 40);
    grp.add(ndDisc(goal.x, goal.z, 0, 1.3, 0x6aff9a, .5)); grp.add(ndDisc(goal.x, goal.z, 1.3, 1.6, 0xffe27a, .9)); grp.add(ndPole(goal.x, goal.z, 0x6aff9a, 5, .9, .2));
    var eye = new THREE.Group(), em = new THREE.MeshBasicMaterial({ color: 0x4aff7a, transparent: true, opacity: .9 });
    eye.add(new THREE.Mesh(new THREE.SphereGeometry(.8, 18, 14), em)); var pu = new THREE.Mesh(new THREE.SphereGeometry(.3, 12, 10), new THREE.MeshBasicMaterial({ color: 0x111111 })); pu.position.z = .62; eye.add(pu);
    eye.add(new THREE.Mesh(new THREE.TorusGeometry(1.1, .06, 8, 32), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .6 })));
    eye.position.set(0, 3.6, -1.2 * K); grp.add(eye);
    return ndAdd('freeze', grp, {
      keep: function () { return [[goal.x, goal.z, 2.4]] }, dbg: function () { return { goal: [goal.x, goal.z], st: state } },
      hint: function () { return (state === 'r' ? '🔴 멈춰요! 움직이면 처음으로 돌아가요' : (state === 'y' ? '🟡 곧 멈춰야 해요!' : '🟢 지금 달려요!')) + ' — 빛나는 초록 원까지 가세요' },
      update: function (t, dt, p) {
        var ph = t % 5; state = ph < 2.8 ? 'g' : (ph < 3.4 ? 'y' : 'r');
        em.color.setHex(state === 'g' ? 0x4aff7a : (state === 'y' ? 0xffd24a : 0xff3a3a)); eye.rotation.y = Math.sin(t * .8) * .6; eye.lookAt(p.x, 2, p.z);
        if (lx === null) { lx = p.x; lz = p.z }
        var mv = Math.hypot(p.x - lx, p.z - lz) / Math.max(dt, .001); lx = p.x; lz = p.z;
        if (!done && state === 'r' && t > grace && (mv > .8 || jy > .15)) { p.x = 0; p.z = 4.4 * K; lx = p.x; lz = p.z; grace = t + 1.2; toast('🔴 움직였어요! 처음 자리로 돌아갑니다', 2); updateChip(true) }
        if (!done && Math.hypot(p.x - goal.x, p.z - goal.z) < 1.4) { done = true; completeDev('🟢 감시자의 눈을 피해 도착했어요!') }
      }
    });
  };

  /* 3. 발자국: 한 걸음씩 나타나는 길을 따라간다 */
  ND.trail = function (col) {
    var grp = new THREE.Group(), pts = [rspot([], 1)], k, idx = 0, done = false, F = [];
    var ang = Math.atan2(-pts[0].x, pts[0].z + 3 * K) + Math.PI;
    for (k = 1; k < 6; k++) {
      var prev = pts[k - 1], c = null, tr;
      for (tr = 0; tr < 14 && !c; tr++) {
        var a = ang + (Math.random() - .5) * (tr < 8 ? 1.4 : 6.28), x = prev.x + 3.4 * Math.sin(a), z = prev.z - 3.4 * Math.cos(a);
        if (Math.hypot(x, z) < 13 && Math.hypot(x, z + 3.4 * K) > 5.4 && Math.hypot(x, z - 4.4 * K) > 3.2) { c = { x: x, z: z }; ang = a }
      }
      if (!c) { c = { x: prev.x * .8, z: prev.z * .8 } }
      pts.push(c);
    }
    pts.forEach(function (q, i) {
      var m = new THREE.MeshBasicMaterial({ color: 0x88ccff, transparent: true, opacity: .05, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
      var d = new THREE.Mesh(new THREE.CircleGeometry(.55, 20), m); d.rotation.x = -Math.PI / 2; d.position.set(q.x, .05, q.z); grp.add(d);
      var pl = ndPole(q.x, q.z, 0xffe27a, 3.2, .35, .0); grp.add(pl); F.push({ x: q.x, z: q.z, m: m, pl: pl });
    });
    return ndAdd('trail', grp, {
      pads: F, hint: function () { return '👣 발자국 ' + idx + '/6 — 새로 나타나는 빛나는 발자국을 따라가세요' },
      update: function (t, dt, p) {
        F.forEach(function (q, i) {
          var on = i === idx, seen = i < idx;
          q.m.opacity = seen ? .22 : (on ? .55 + .3 * Math.sin(t * 6) : 0); q.m.color.setHex(seen ? 0x6aff9a : 0xffe27a); q.pl.material.opacity = on ? .22 : 0;
        });
        if (!done && idx < 6 && Math.hypot(p.x - F[idx].x, p.z - F[idx].z) < 1.1) { idx++; SFX('ring'); if (idx >= 6) { done = true; setTimeout(function () { completeDev('👣 발자국 길 끝에 도착했어요!') }, 400) } else updateChip(true) }
      }
    });
  };

  /* 4. 회전 가시덩굴: 정해진 시간 동안 원 안에서 버틴다 (점프로 넘기) */
  ND.sweeper = function (col) {
    var grp = new THREE.Group(), pv = rspot([], 1), a = 0, ok = 0, done = false, hitT = 0, NEED = 7;
    ndBound(pv, 8.5 * KS);
    grp.add(ndDisc(pv.x, pv.z, 4.2, 4.6, 0xffe27a, .85)); grp.add(ndDisc(pv.x, pv.z, 0, 4.2, 0x6aff9a, .1));
    var arms = new THREE.Group(), am = new THREE.MeshStandardMaterial({ color: 0xff4a5a, emissive: 0xff1a2a, emissiveIntensity: .8, roughness: .4 });
    var bar = new THREE.Mesh(new THREE.BoxGeometry(8.4, .5, .4), am); bar.position.y = .3; arms.add(bar);
    var hub = new THREE.Mesh(new THREE.CylinderGeometry(.5, .6, .7, 14), mat(0x4a3a28)); hub.position.y = .35; arms.add(hub); arms.position.set(pv.x, 0, pv.z); grp.add(arms);
    return ndAdd('sweeper', grp, {
      keep: function () { return [[pv.x, pv.z, 5.2]] }, dbg: function () { return { hub: [pv.x, pv.z], ok: ok, a: a } },
      hint: function () { return '🌿 원 안에서 ' + Math.floor(ok) + '/' + NEED + '초 — 돌아가는 가시덩굴은 점프로 넘어요!' },
      update: function (t, dt, p) {
        a += dt * .95; arms.rotation.y = a; var dx = p.x - pv.x, dz = p.z - pv.z, inz = Math.hypot(dx, dz) < 4.4;
        var u = dx * Math.cos(a) - dz * Math.sin(a), v = dx * Math.sin(a) + dz * Math.cos(a);
        if (t > hitT && jy < .7 && Math.abs(u) < 4.2 && Math.abs(v) < .55) { hitT = t + 1.2; ok = 0; toast('🌿 가시덩굴에 닿았어요! 처음부터', 1.8); var d = Math.hypot(dx, dz) || 1; p.x += dx / d * 1.6; p.z += dz / d * 1.6; updateChip(true) }
        else if (inz && !done) { ok += dt; if (ok >= NEED) { done = true; completeDev('🌿 끝까지 버텼어요!') } }
        else if (!inz) ok = Math.max(0, ok - dt * .5);
      }
    });
  };

  /* 5. 풍선: 높이 뜬 풍선을 점프로 터뜨린다 */
  ND.balloons = function (col) {
    var N = 4, grp = new THREE.Group(), B = [], sp = [], got = 0, i, cols = [0xff6a6a, 0x6ab0ff, 0x6aff9a, 0xffd24a];
    for (i = 0; i < N; i++) {
      var s = rspot(sp, 4); sp.push(s); var g = new THREE.Group();
      var bl = new THREE.Mesh(new THREE.SphereGeometry(.7, 16, 12), new THREE.MeshStandardMaterial({ color: cols[i], emissive: cols[i], emissiveIntensity: .8, roughness: .3 })); bl.scale.y = 1.15; g.add(bl);
      var st = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, 1.0, 4), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .6 })); st.position.y = -.9; g.add(st);
      g.position.set(s.x, 1.7, s.z); grp.add(g);
      var pl = ndPole(s.x, s.z, cols[i], 7, .3, .1); pl.position.set(s.x, 3.5, s.z); grp.add(pl);
      grp.add(ndDisc(s.x, s.z, 1.0, 1.5, cols[i], .5));
      B.push({ g: g, x: s.x, z: s.z, got: false, ph: i });
    }
    return ndAdd('balloons', grp, {
      pads: B, hint: function () { return '🎈 풍선 ' + got + '/' + N + ' — 빛기둥이 있는 곳의 풍선 아래에서 점프하면 터져요!' },
      update: function (t, dt, p) {
        B.forEach(function (q) {
          if (q.got) return; q.g.position.y = 1.7 + Math.sin(t * 2 + q.ph) * .12;
          if (Math.hypot(p.x - q.x, p.z - q.z) < 1.7 && jy > .3) { q.got = true; q.g.visible = false; got++; SFX('coin'); if (got >= N) completeDev('🎈 풍선을 모두 터뜨렸어요!'); else { toast('🎈 ' + got + '/' + N, 1.2); updateChip(true) } }
        });
      }
    });
  };

  /* 6. 배달: 짐을 들고 파란 고리까지 3번 */
  ND.courier = function (col) {
    var grp = new THREE.Group(), A = rspot([], 1), B = rspot([A], 10), carry = false, n = 0, done = false;
    var box = new THREE.Group(); box.add(new THREE.Mesh(new THREE.BoxGeometry(.7, .7, .7), glowMat(0xffd23a, .8)));
    box.add(new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffd23a, transparent: true, opacity: .15, blending: THREE.AdditiveBlending, depthWrite: false }))); grp.add(box);
    var pole = ndPole(A.x, A.z, 0xffd23a, 5, .5, .2); grp.add(pole);
    var dm = new THREE.MeshBasicMaterial({ color: 0x66aaff, transparent: true, opacity: .5, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
    var dr = new THREE.Mesh(new THREE.RingGeometry(.9, 1.6, 36), dm); dr.rotation.x = -Math.PI / 2; dr.position.set(B.x, .05, B.z); grp.add(dr);
    var dp = ndPole(B.x, B.z, 0x66aaff, 4, 1.2, .12); grp.add(dp);
    function place() { box.position.set(A.x, 1.0, A.z); pole.position.set(A.x, 2.5, A.z); dr.position.set(B.x, .05, B.z); dp.position.set(B.x, 2, B.z) } place();
    return ndAdd('courier', grp, {
      keep: function () { return [[A.x, A.z, 2.2], [B.x, B.z, 2.4]] }, dbg: function () { return { a: [A.x, A.z], b: [B.x, B.z], carry: carry } },
      hint: function () { return '📦 배달 ' + n + '/3 — ' + (carry ? '파란 고리로 짐을 가져가세요!' : '빛나는 짐을 집어 드세요') },
      update: function (t, dt, p) {
        pole.visible = !carry; dm.opacity = carry ? .8 : .3; dr.rotation.z = t;
        if (carry) { box.position.set(p.x, jy + 2.3 + Math.sin(t * 4) * .06, p.z); if (Math.hypot(p.x - B.x, p.z - B.z) < 1.6) { carry = false; n++; SFX('chime'); if (n >= 3) { if (!done) { done = true; box.visible = false; completeDev('📦 짐을 모두 배달했어요!') } } else { A = rspot([{ x: p.x, z: p.z }], 6); B = rspot([A], 10); place(); toast('📦 배달 완료! 다음 짐이 나타났어요 ' + n + '/3', 2); updateChip(true) } } }
        else { box.position.y = 1.0 + Math.sin(t * 3) * .12; box.rotation.y = t; if (!done && Math.hypot(p.x - A.x, p.z - A.z) < 1.2) { carry = true; SFX('catch'); toast('📦 짐을 들었어요!', 1.2); updateChip(true) } }
      }
    });
  };

  /* 7. 스포트라이트: 움직이는 빛줄기 안에 서 있는다 */
  ND.spotlight = function (col) {
    var grp = new THREE.Group(), ok = 0, NEED = 7, done = false, pos = { x: 0, z: 1 };
    var disc = ndDisc(0, 0, 0, 1.8, 0xffe27a, .35), ring = ndDisc(0, 0, 1.8, 2.1, 0xffffff, .8), pl = ndPole(0, 0, 0xffe27a, 6, 1.7, .12); grp.add(disc); grp.add(ring); grp.add(pl);
    return ndAdd('spotlight', grp, {
      dbg: function () { return { x: pos.x, z: pos.z, ok: ok } },
      hint: function () { return '💡 빛줄기 안에 ' + Math.floor(ok) + '/' + NEED + '초 — 움직이는 빛을 따라가 서 있으세요' },
      update: function (t, dt, p) {
        pos.x = 7 * Math.sin(.31 * t); pos.z = 1 + 4 * Math.sin(.21 * t + 1.1);
        disc.position.set(pos.x, .05, pos.z); ring.position.set(pos.x, .06, pos.z); pl.position.set(pos.x, 3, pos.z);
        var inside = Math.hypot(p.x - pos.x, p.z - pos.z) < 1.8;
        disc.material.opacity = inside ? .6 : .3; ok = inside ? Math.min(NEED, ok + dt) : Math.max(0, ok - dt * .5);
        if (!done && ok >= NEED) { done = true; completeDev('💡 빛줄기를 끝까지 지켰어요!') }
      }
    });
  };

  /* 8. 몰이: 도망가는 빛 동물 3마리를 우리에 몰아넣는다 */
  function ndAnimal(c, kind) {
    if (kind === 'jelly' || kind === 'drone') {
      var q = new THREE.Group(), glow = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .13, blending: THREE.AdditiveBlending, depthWrite: false });
      if (kind === 'jelly') {
        var dome = new THREE.Mesh(new THREE.SphereGeometry(.5, 16, 10, 0, 6.283, 0, 1.7), new THREE.MeshStandardMaterial({ color: 0xbff8ff, emissive: c, emissiveIntensity: .6, transparent: true, opacity: .85, roughness: .3, side: THREE.DoubleSide })); dome.position.y = 1.0; q.add(dome);
        for (var k = 0; k < 6; k++) { var a2 = k / 6 * 6.283, tn = new THREE.Mesh(new THREE.CylinderGeometry(.025, .015, .7, 5), new THREE.MeshBasicMaterial({ color: 0xbff8ff, transparent: true, opacity: .7 })); tn.position.set(Math.cos(a2) * .28, .62, Math.sin(a2) * .28); q.add(tn) }
        var eye = new THREE.Mesh(new THREE.SphereGeometry(.07, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff })); eye.position.set(.3, .95, .12); q.add(eye); var eye2 = eye.clone(); eye2.position.z = -.12; q.add(eye2);
      } else {
        var body = new THREE.Mesh(new THREE.SphereGeometry(.38, 14, 10), new THREE.MeshStandardMaterial({ color: 0xcfd6e0, metalness: .6, roughness: .35, emissive: 0x101820 })); body.position.y = .9; q.add(body);
        var rg = new THREE.Mesh(new THREE.TorusGeometry(.55, .05, 8, 24), new THREE.MeshStandardMaterial({ color: 0x8a96a8, metalness: .7, roughness: .3, emissive: c, emissiveIntensity: .5 })); rg.rotation.x = Math.PI / 2; rg.position.y = .9; q.add(rg);
        var lens = new THREE.Mesh(new THREE.SphereGeometry(.12, 10, 8), new THREE.MeshBasicMaterial({ color: c })); lens.position.set(.36, .92, 0); q.add(lens);
        var an = new THREE.Mesh(new THREE.CylinderGeometry(.015, .015, .4, 5), new THREE.MeshBasicMaterial({ color: 0x8a96a8 })); an.position.set(0, 1.4, 0); q.add(an);
      }
      var hl = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), glow); hl.position.y = .9; q.add(hl);
      return q;
    }
    var g = new THREE.Group(), wool = new THREE.MeshStandardMaterial({ color: 0xfff6d8, emissive: c, emissiveIntensity: .45, roughness: .8 }), dark = new THREE.MeshStandardMaterial({ color: 0x3a2a1a, roughness: .7 });
    var body = new THREE.Mesh(new THREE.SphereGeometry(.45, 14, 10), wool); body.scale.set(1.25, .95, .95); body.position.y = .55; g.add(body);
    var head = new THREE.Mesh(new THREE.SphereGeometry(.22, 12, 10), dark); head.position.set(.62, .72, 0); g.add(head);
    [-1, 1].forEach(function (sd) {
      var ear = new THREE.Mesh(new THREE.SphereGeometry(.09, 8, 6), dark); ear.scale.set(1.6, .6, .8); ear.position.set(.58, .84, sd * .2); g.add(ear);
      var eye = new THREE.Mesh(new THREE.SphereGeometry(.04, 6, 6), new THREE.MeshBasicMaterial({ color: 0xffffff })); eye.position.set(.8, .77, sd * .09); g.add(eye);
      [-.3, .3].forEach(function (fx) { var lg = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, .35, 6), dark); lg.position.set(fx, .17, sd * .2); g.add(lg) });
    });
    var tail = new THREE.Mesh(new THREE.SphereGeometry(.1, 8, 6), wool); tail.position.set(-.55, .6, 0); g.add(tail);
    g.add(new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .13, blending: THREE.AdditiveBlending, depthWrite: false })));
    return g;
  }
  ND.herd = function (col) {
    var grp = new THREE.Group(), pen = rspot([], 1), H = [], sp = [pen], i, t0 = null, done = false;
    ndBound(pen, 10 * KS);
    grp.add(ndDisc(pen.x, pen.z, 1.5, 1.9, 0xffe27a, .9)); grp.add(ndDisc(pen.x, pen.z, 0, 1.5, 0x6aff9a, .2)); grp.add(ndPole(pen.x, pen.z, 0x6aff9a, 3.5, 1.2, .12));
    for (i = 0; i < 12; i++) { var fa = i / 12 * Math.PI * 2, fp = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, .9, 6), new THREE.MeshStandardMaterial({ color: 0x8a5a2a })); fp.position.set(pen.x + Math.cos(fa) * 1.7, .45, pen.z + Math.sin(fa) * 1.7); grp.add(fp) }
    for (i = 0; i < 3; i++) {
      var s = rspot(sp, 5); sp.push(s); var o = ndAnimal(0xffd24a, SCN === 'ocean' ? 'jelly' : (SCN === 'lab' || SCN === 'space') ? 'drone' : 'sheep'); o.position.set(s.x, 0, s.z); grp.add(o); H.push({ g: o, x: s.x, z: s.z, in: false });
    }
    return ndAdd('herd', grp, {
      keep: function () { return [[pen.x, pen.z, 2.6]] }, dbg: function () { return { pen: [pen.x, pen.z], h: H.map(function (q) { return [q.x, q.z, q.in] }) } },
      hint: function () { var n = H.filter(function (q) { return q.in }).length; return '🐑 빛 양 ' + n + '/3 — 빛 양에게 다가가면 도망가요! 울타리 있는 초록 우리로 몰아넣으세요' },
      update: function (t, dt, p) {
        if (t0 === null) t0 = t; var mercy = t - t0 > 50, n = 0;
        H.forEach(function (q) {
          if (q.in) { n++; return }
          var dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz) || 1, vx = 0, vz = 0;
          if (mercy) { var ex = pen.x - q.x, ez = pen.z - q.z, ed = Math.hypot(ex, ez) || 1; vx = ex / ed * 1.4; vz = ez / ed * 1.4 }
          else if (d < 4.4) { var sp2 = (4.4 - d) / 4.4 * 4.2 + .8; vx = dx / d * sp2; vz = dz / d * sp2; var rr = Math.hypot(q.x, q.z); if (rr > 11.5 * KS && (q.x * vx + q.z * vz) > 0) { var tx = -q.z / rr, tz = q.x / rr, sg = (vx * tx + vz * tz) >= 0 ? 1 : -1; vx = tx * sg * sp2; vz = tz * sg * sp2 } }
          q.x += vx * dt; q.z += vz * dt; ndBound(q, 12.6 * KS);
          var pd = Math.hypot(q.x, q.z + 3.4 * K); if (pd < 3.6 && pd > 0) { q.x = q.x / pd * 3.6; q.z = (q.z + 3.4 * K) / pd * 3.6 - 3.4 * K }
          q.g.position.set(q.x, Math.abs(Math.sin(t * 6 + q.x)) * (vx || vz ? .18 : .03), q.z);
          if (vx || vz) q.g.rotation.y = -Math.atan2(vz, vx);
          if (Math.hypot(q.x - pen.x, q.z - pen.z) < 1.5) { q.in = true; SFX('catch'); toast('🐑 우리에 들어갔어요!', 1.2); updateChip(true) }
        });
        if (!done && H.every(function (q) { return q.in })) { done = true; completeDev('🐑 빛 양을 모두 우리에 넣었어요!') }
      }
    });
  };

  /* 9. 색 고르기: 구슬과 같은 색 발판을 밟는다 (3번) */
  ND.colorpick = function (col) {
    var grp = new THREE.Group(), sp = [], P = [], i, rnd = 0, order = [0, 1, 2, 3].sort(function () { return Math.random() - .5 }), cool = 0, done = false;
    for (i = 0; i < 4; i++) { var s = rspot(sp, 6); sp.push(s); var m = ndPad(grp, s, NDCOL[i]); P.push({ x: s.x, z: s.z, m: m, c: i }) }
    var big = ndOrb(NDCOL[order[0]], .9); big.position.set(0, 3.8, -1.0 * K); grp.add(big);
    return ndAdd('colorpick', grp, {
      pads: P, dbg: function () { return { target: order[rnd], pads: P.map(function (q) { return [q.x, q.z] }) } },
      hint: function () { return '🎨 위의 큰 구슬은 ' + NDCN[order[rnd]] + '색! 같은 색 발판을 밟으세요 (' + rnd + '/3)' },
      update: function (t, dt, p) {
        big.rotation.y = t; big.children[0].material.emissive.setHex(NDCOL[order[rnd] == null ? 0 : order[rnd]]); big.children[1].material.color.setHex(NDCOL[order[rnd] == null ? 0 : order[rnd]]);
        P.forEach(function (q) { q.m.opacity = .35 + .15 * Math.sin(t * 4 + q.c) });
        if (done || t < cool) return;
        P.forEach(function (q) {
          if (Math.hypot(p.x - q.x, p.z - q.z) < 1.0 && jy < .6) {
            cool = t + .9;
            if (q.c === order[rnd]) { rnd++; SFX('ring'); if (rnd >= 3) { done = true; setTimeout(function () { completeDev('🎨 색을 모두 맞췄어요!') }, 400) } else { toast('🎨 정답! 다음 색을 보세요 ' + rnd + '/3', 1.6); updateChip(true) } }
            else { toast('❌ 구슬은 ' + NDCN[order[rnd]] + '색이에요', 1.6) }
          }
        });
      }
    });
  };

  /* 10. 세어 보기: 깜빡임 횟수를 세어 맞는 숫자 발판을 밟는다 */
  ND.counting = function (col) {
    var grp = new THREE.Group(), sp = [], P = [], i, rnd = 0, N = 2, done = false, cool = 0, t0 = null, phase = 'show', nums = [];
    function newRound(t) { N = 2 + Math.floor(Math.random() * 4); var set = [N]; while (set.length < 4) { var v = 1 + Math.floor(Math.random() * 7); if (set.indexOf(v) < 0) set.push(v) } nums = set.sort(function () { return Math.random() - .5 }); P.forEach(function (q, k) { q.n = nums[k]; if (q.lab) grp.remove(q.lab); q.lab = ndLab(q.n); q.lab.position.set(q.x, 1.9, q.z); grp.add(q.lab) }); t0 = t; phase = 'show' }
    for (i = 0; i < 4; i++) { var s = rspot(sp, 6); sp.push(s); var m = ndPad(grp, s, 0x88ccff); P.push({ x: s.x, z: s.z, m: m, n: 0, lab: null }) }
    var lamp = ndOrb(0xffe27a, .7); lamp.position.set(0, 3.4, -1.0 * K); grp.add(lamp);
    return ndAdd('counting', grp, {
      pads: P, dbg: function () { return { N: N, phase: phase, pads: P.map(function (q) { return [q.x, q.z, q.n] }) } },
      hint: function () { return phase === 'show' ? '👀 위의 등이 몇 번 깜빡이는지 세어 보세요!' : '🔢 깜빡인 횟수와 같은 숫자 발판을 밟으세요 (' + rnd + '/3)' },
      update: function (t, dt, p) {
        if (t0 === null) newRound(t);
        var e = t - t0, showLen = N * .9 + 1.0, on = phase === 'show' && e > .8 && e < .8 + N * .9 && ((e - .8) % .9) < .55;
        lamp.scale.setScalar(on ? 1.25 : .55); lamp.children[0].material.emissiveIntensity = on ? 2.2 : .15; lamp.children[1].material.opacity = on ? .5 : .05;
        if (phase === 'show' && e > showLen) { phase = 'pick'; updateChip(true) }
        if (phase === 'pick' && e > showLen + 14) { toast('⏱ 다시 보여 줄게요', 1.6); t0 = t; phase = 'show'; updateChip(true) }
        if (phase !== 'pick' || done || t < cool) return;
        P.forEach(function (q) {
          if (Math.hypot(p.x - q.x, p.z - q.z) < 1.0 && jy < .6) {
            cool = t + .9;
            if (q.n === N) { rnd++; SFX('ring'); if (rnd >= 3) { done = true; setTimeout(function () { completeDev('🔢 모두 정확히 세었어요!') }, 400) } else { toast('🔢 정답! 다음 문제 ' + rnd + '/3', 1.6); newRound(t + 1.2); updateChip(true) } }
            else { toast('❌ 다시 한 번 세어 볼까요?', 1.8); t0 = t + .8; phase = 'show'; updateChip(true) }
          }
        });
      }
    });
  };

  /* 11. 계산 발판: 문제의 답이 적힌 발판을 밟는다 (3번) */
  ND.sumpad = function (col) {
    var grp = new THREE.Group(), sp = [], P = [], i, rnd = 0, ans = 0, done = false, cool = 0, sign = null;
    function newRound() {
      var a = 2 + Math.floor(Math.random() * 8), b = 2 + Math.floor(Math.random() * 8), op = Math.floor(Math.random() * 3), txt;
      if (op === 0) { ans = a + b; txt = a + ' + ' + b + ' = ?' } else if (op === 1) { if (b > a) { var x = a; a = b; b = x } ans = a - b; txt = a + ' − ' + b + ' = ?' } else { a = 2 + Math.floor(Math.random() * 5); b = 2 + Math.floor(Math.random() * 5); ans = a * b; txt = a + ' × ' + b + ' = ?' }
      var set = [ans]; while (set.length < 4) { var v = ans + (Math.floor(Math.random() * 9) - 4); if (v >= 0 && set.indexOf(v) < 0) set.push(v) }
      set.sort(function () { return Math.random() - .5 });
      P.forEach(function (q, k) { q.n = set[k]; if (q.lab) grp.remove(q.lab); q.lab = ndLab(q.n); q.lab.position.set(q.x, 1.9, q.z); grp.add(q.lab) });
      if (sign) grp.remove(sign); sign = ndLab(txt, '#2a4a8a', 3.2, '#ffffff'); sign.position.set(0, 3.8, -1.0 * K); grp.add(sign);
    }
    for (i = 0; i < 4; i++) { var s = rspot(sp, 6); sp.push(s); var m = ndPad(grp, s, 0xffd24a); P.push({ x: s.x, z: s.z, m: m, n: 0, lab: null }) }
    newRound();
    return ndAdd('sumpad', grp, {
      pads: P, dbg: function () { return { ans: ans, pads: P.map(function (q) { return [q.x, q.z, q.n] }) } },
      hint: function () { return '➕ 위 계산의 답이 적힌 발판을 밟으세요 (' + rnd + '/3)' },
      update: function (t, dt, p) {
        if (done || t < cool) return;
        P.forEach(function (q) {
          if (Math.hypot(p.x - q.x, p.z - q.z) < 1.0 && jy < .6) {
            cool = t + .9;
            if (q.n === ans) { rnd++; SFX('ring'); if (rnd >= 3) { done = true; setTimeout(function () { completeDev('➕ 계산을 모두 맞혔어요!') }, 400) } else { toast('➕ 정답! 다음 계산 ' + rnd + '/3', 1.6); newRound(); updateChip(true) } }
            else toast('❌ 다시 계산해 보세요', 1.6)
          }
        });
      }
    });
  };

  /* 12. 고리 통과: 떠 있는 고리를 번호 순서대로 점프해서 통과 */
  ND.hoops = function (col) {
    var grp = new THREE.Group(), sp = [], Hh = [], i, idx = 0, done = false;
    for (i = 0; i < 4; i++) {
      var s = rspot(sp, 5); sp.push(s); var g = new THREE.Group();
      var hm = new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: .4, blending: THREE.AdditiveBlending, depthWrite: false });
      var tor = new THREE.Mesh(new THREE.TorusGeometry(.8, .08, 10, 28), hm); tor.position.y = 1.5; tor.rotation.y = Math.atan2(-s.x, s.z); g.add(tor);
      var lb = ndLab(i + 1); lb.position.y = 2.9; g.add(lb); g.position.set(s.x, 0, s.z); grp.add(g); Hh.push({ x: s.x, z: s.z, m: hm, tor: tor });
    }
    return ndAdd('hoops', grp, {
      pads: Hh, hint: function () { return '⭕ 고리 ' + idx + '/4 — ' + (idx + 1) + '번 고리를 점프해서 통과하세요!' },
      update: function (t, dt, p) {
        Hh.forEach(function (q, k) { q.m.opacity = k < idx ? .12 : (k === idx ? .7 + .25 * Math.sin(t * 6) : .3); q.m.color.setHex(k < idx ? 0x6aff9a : 0xffe27a); q.tor.rotation.z = t * (k === idx ? 1.5 : .3) });
        if (!done && idx < 4 && Math.hypot(p.x - Hh[idx].x, p.z - Hh[idx].z) < 1.0 && jy > .5) { idx++; SFX('ring'); if (idx >= 4) { done = true; setTimeout(function () { completeDev('⭕ 고리를 모두 통과했어요!') }, 400) } else { toast('⭕ 통과! 다음은 ' + (idx + 1) + '번', 1.4); updateChip(true) } }
      }
    });
  };

  /* 13. 전력 질주: 출발 고리에서 도착 고리까지 제한 시간 안에 */
  ND.dash = function (col) {
    var grp = new THREE.Group(), z0 = -1 + Math.random() * 5, sg = Math.random() < .5 ? 1 : -1, S = { x: 6.6 * sg, z: z0 }, F = { x: -6.6 * sg, z: z0 + (Math.random() - .5) * 2 }, run = false, st = 0, LIM = 6.5, done = false, cool = 0;
    var sm = new THREE.MeshBasicMaterial({ color: 0x66aaff, transparent: true, opacity: .6, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
    var sr = new THREE.Mesh(new THREE.RingGeometry(.9, 1.5, 32), sm); sr.rotation.x = -Math.PI / 2; sr.position.set(S.x, .05, S.z); grp.add(sr); grp.add(ndPole(S.x, S.z, 0x66aaff, 4, 1.1, .14));
    var fm = new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: .8, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
    var fr = new THREE.Mesh(new THREE.RingGeometry(.9, 1.5, 32), fm); fr.rotation.x = -Math.PI / 2; fr.position.set(F.x, .05, F.z); grp.add(fr); grp.add(ndPole(F.x, F.z, 0xffe27a, 6, 1.1, .2));
    return ndAdd('dash', grp, {
      keep: function () { return [[S.x, S.z, 2.2], [F.x, F.z, 2.2]] }, dbg: function () { return { s: [S.x, S.z], f: [F.x, F.z], run: run } },
      hint: function () { return run ? '🏃 달려요! 노란 도착 고리까지 ' + Math.max(0, LIM - (curT0 - st)).toFixed(1) + '초' : '🏃 파란 출발 고리를 밟으면 시작! (달리기 버튼이 도움돼요)' },
      update: function (t, dt, p) {
        curT0 = t; sr.rotation.z = t; fr.rotation.z = -t;
        if (!run && !done && t > cool && Math.hypot(p.x - S.x, p.z - S.z) < 1.3) { run = true; st = t; toast('🏃 출발! ' + LIM + '초 안에 도착하세요', 1.6); updateChip(true) }
        if (run) {
          if (Math.hypot(p.x - F.x, p.z - F.z) < 1.4) { run = false; done = true; completeDev('🏃 제한 시간 안에 도착했어요!') }
          else if (t - st > LIM) { run = false; cool = t + 1; toast('⏱ 시간 초과! 출발 고리로 다시', 2); updateChip(true) }
        }
      }
    });
  };
  var curT0 = 0;

  /* 14. 지뢰밭: 번쩍이는 위험 칸을 피해 건넌다 (점프하면 안전) */
  ND.minefield = function (col) {
    var grp = new THREE.Group(), C = { x: 0, z: .5 }, T = [], r, c, st = { x: -6.4, z: C.z }, gl = { x: 6.4, z: C.z }, done = false, grace = 0, ph = 'clear', cyc = null;
    for (c = 0; c < 4; c++) for (r = 0; r < 3; r++) {
      var m = new THREE.MeshBasicMaterial({ color: 0x4a8a6a, transparent: true, opacity: .3, blending: THREE.AdditiveBlending, depthWrite: false });
      var tl = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7), m); tl.rotation.x = -Math.PI / 2; var x = C.x + (c - 1.5) * 1.8, z = C.z + (r - 1) * 1.8; tl.position.set(x, .04, z); grp.add(tl); T.push({ x: x, z: z, m: m, bad: false });
    }
    grp.add(ndDisc(st.x, st.z, .9, 1.5, 0x66aaff, .7)); grp.add(ndDisc(gl.x, gl.z, .9, 1.5, 0xffe27a, .85)); grp.add(ndPole(gl.x, gl.z, 0xffe27a, 6, 1.1, .2));
    function pick() { var k = []; while (k.length < 5) { var v = Math.floor(Math.random() * 12); if (k.indexOf(v) < 0) k.push(v) } T.forEach(function (q, i) { q.bad = k.indexOf(i) >= 0 }) }
    return ndAdd('minefield', grp, {
      keep: function () { return [[0, C.z, 7]] }, dbg: function () { return { ph: ph, st: [st.x, st.z], gl: [gl.x, gl.z], bad: T.map(function (q) { return q.bad }), tiles: T.map(function (q) { return [q.x, q.z] }) } },
      hint: function () { return (ph === 'act' ? '🔴 지금 빨간 칸은 위험해요! (점프하면 안전)' : (ph === 'warn' ? '🟠 곧 위험해질 칸이 깜빡여요' : '🟢 지금은 안전해요')) + ' — 노란 고리까지 건너세요' },
      update: function (t, dt, p) {
        if (cyc === null) { cyc = t; pick() }
        var e = (t - cyc) % 3.6; if (e < 1.0) { ph = 'warn' } else if (e < 2.6) { ph = 'act' } else { ph = 'clear' }
        if (e < .05 && (t - cyc) > 1) { pick() }
        T.forEach(function (q) { q.m.color.setHex(ph === 'act' && q.bad ? 0xff3a3a : (ph === 'warn' && q.bad ? 0xffb02a : 0x4a8a6a)); q.m.opacity = (ph !== 'clear' && q.bad) ? .75 : .3 });
        if (done) return;
        if (ph === 'act' && t > grace && jy < .5) { T.forEach(function (q) { if (q.bad && Math.abs(p.x - q.x) < .85 && Math.abs(p.z - q.z) < .85) { p.x = st.x; p.z = st.z; grace = t + 1.2; toast('💥 위험한 칸을 밟았어요! 출발선으로', 2); updateChip(true) } }) }
        if (Math.hypot(p.x - gl.x, p.z - gl.z) < 1.4) { done = true; completeDev('✅ 위험한 바닥을 무사히 건넜어요!') }
      }
    });
  };

  /* 15. 뜨겁다 차갑다: 숨은 보물을 거리 느낌으로 찾는다 (2번) */
  ND.hotcold = function (col) {
    var grp = new THREE.Group(), tg = rspot([], 1), n = 0, done = false, lp = { x: 0, z: 4.4 * K }, tr = 0;
    while (Math.hypot(tg.x - lp.x, tg.z - lp.z) < 8 && tr++ < 40) tg = rspot([], 1);
    var sm = new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
    var sd = new THREE.Mesh(new THREE.CircleGeometry(1.0, 24), sm); sd.rotation.x = -Math.PI / 2; grp.add(sd);
    var orb = ndOrb(0xffd24a, .35); orb.visible = false; grp.add(orb);
    function put() { sd.position.set(tg.x, .05, tg.z); orb.position.set(tg.x, 1, tg.z) } put();
    return ndAdd('hotcold', grp, {
      keep: function () { return [[tg.x, tg.z, 2.4]] }, dbg: function () { return { t: [tg.x, tg.z], n: n } },
      hint: function () { var d = Math.hypot(lp.x - tg.x, lp.z - tg.z); return '🧭 보물 ' + n + '/2 — ' + (d > 12 ? '🧊 꽁꽁 얼었어요' : d > 8 ? '❄️ 차가워요' : d > 5 ? '🌤️ 미지근해요' : d > 3 ? '🌡️ 따뜻해요' : '🔥 아주 뜨거워요!') },
      update: function (t, dt, p) {
        lp.x = p.x; lp.z = p.z; var d = Math.hypot(p.x - tg.x, p.z - tg.z); sm.opacity = Math.max(0, (3.2 - d) / 3.2) * .7;
        if (!done && d < 1.3) { n++; SFX('coin'); if (n >= 2) { done = true; orb.visible = true; sm.opacity = 0; setTimeout(function () { completeDev('🧭 숨은 보물을 모두 찾았어요!') }, 500) } else { toast('🧭 첫 번째 보물 발견! 하나 더 있어요', 2); var q = rspot([{ x: tg.x, z: tg.z }], 8), k = 0; while (Math.hypot(q.x - p.x, q.z - p.z) < 8 && k++ < 30) q = rspot([{ x: tg.x, z: tg.z }], 8); tg = q; put(); updateChip(true) } }
      }
    });
  };

  /* ======================================================================
     새 장치 20종 (2차) — 이전 장치와 겹치지 않는 완전히 새로운 방식
     ====================================================================== */
  function ndTile(grp, x, z, w, c, op) {
    var m = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op == null ? .4 : op, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
    var t = new THREE.Mesh(new THREE.PlaneGeometry(w, w), m); t.rotation.x = -Math.PI / 2; t.position.set(x, .045, z); grp.add(t); return m;
  }
  function ndEnter() { var cur = -2; return function (i) { var e = i >= 0 && i !== cur; cur = i; return e } }
  function ndIdx(L, p, r) { for (var i = 0; i < L.length; i++) if (Math.hypot(p.x - L[i].x, p.z - L[i].z) < r) return i; return -1 }
  function ndDist(p, x, z) { return Math.hypot(p.x - x, p.z - z) }
  function ndShuf(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t } return a }
  function ndClear(g) { while (g.children.length) g.remove(g.children[0]) }
  function ndFan(r, w, c, op) {
    var pos = [], N = 12, i;
    for (i = 0; i < N; i++) { var a0 = -w + 2 * w * i / N, a1 = -w + 2 * w * (i + 1) / N; pos.push(0, .06, 0, r * Math.cos(a0), .06, r * Math.sin(a0), r * Math.cos(a1), .06, r * Math.sin(a1)) }
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
  }
  var NDRED = 0xff4a4a, NDBLU = 0x4a8aff, NDYEL = 0xffd24a;

  /* 1. 상자 밀기 */
  ND.boxpush = function (col) {
    var grp = new THREE.Group(), a = Math.random() * 6.283, cr = { x: 4.5 * Math.cos(a), z: 4.5 * Math.sin(a) }, tg = { x: -4.5 * Math.cos(a), z: -4.5 * Math.sin(a) }, done = false;
    var crate = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.3, 1.3), mat(0xb98a4a, { emissive: 0x3a2208, emissiveIntensity: .5 })); grp.add(crate);
    var sq = new THREE.Mesh(new THREE.BoxGeometry(1.4, .12, 1.4), glowMat(0xffd23a, .6)); sq.position.y = .66; crate.add(sq);
    grp.add(ndDisc(tg.x, tg.z, 0, 1.2, 0x66ff99, .6)); grp.add(ndDisc(tg.x, tg.z, 1.2, 1.45, 0xffffff, .8)); grp.add(ndPole(tg.x, tg.z, 0x66ff99, 4, 1.1, .14));
    return ndAdd('boxpush', grp, {
      keep: function () { return [[0, 0, 9]] }, dbg: function () { return { c: [cr.x, cr.z], t: [tg.x, tg.z] } },
      hint: function () { return '📦 상자를 몸으로 밀어 초록 고리 안에 넣으세요' },
      update: function (t, dt, p) {
        var dx = cr.x - p.x, dz = cr.z - p.z, d = Math.hypot(dx, dz);
        if (!done && d < 1.3 && d > .01) { cr.x = p.x + dx / d * 1.3; cr.z = p.z + dz / d * 1.3 }
        ndBound(cr, 9); crate.position.set(cr.x, .65, cr.z);
        if (!done && Math.hypot(cr.x - tg.x, cr.z - tg.z) < .9) { done = true; completeDev('📦 상자를 목표 자리에 밀어 넣었어요!') }
      }
    });
  };

  /* 2. 수직선 위에 서기 */
  ND.numline = function (col) {
    var grp = new THREE.Group(), T = [], i, round = 0, hold = 0, last = -1, lock = 0, eq = '', ans = 0, done = false;
    for (i = 0; i < 7; i++) { var x = (i - 3) * 1.9; T.push({ x: x, z: 0, v: i, m: ndTile(grp, x, 0, 1.5, 0x66aaff, .35) }); var lb = ndLab(i, '#cfe6ff', .85); lb.position.set(x, 1.2, 0); grp.add(lb) }
    var bar = new THREE.Mesh(new THREE.BoxGeometry(13, .08, .2), glowMat(0x66aaff, .6)); bar.position.set(0, .08, -1.1); grp.add(bar);
    function newEq() { var a = 2 + Math.floor(Math.random() * 2), v = 1 + Math.floor(Math.random() * 5), b = 1 + Math.floor(Math.random() * 4); ans = v; eq = a + 'x + ' + b + ' = ' + (a * v + b) }
    newEq();
    return ndAdd('numline', grp, {
      keep: function () { return [[0, 0, 8]] }, dbg: function () { return { pads: T.map(function (q) { return [q.x, q.z, q.v] }), ans: ans } },
      hint: function () { return '📏 ' + (round + 1) + '/2 — ' + eq + ' 일 때 x의 눈금 위에 1초 동안 서 있으세요' },
      update: function (t, dt, p) {
        if (done) return; var k = ndIdx(T, p, .95);
        T.forEach(function (q, j) { q.m.opacity = j === k ? .75 : .35 });
        if (k >= 0 && t > lock) { if (k === last) hold += dt; else { last = k; hold = 0 } } else { hold = 0; last = -1 }
        if (hold > 1.0) {
          hold = 0; last = -1;
          if (T[k].v === ans) { round++; SFX('chime'); if (round >= 2) { done = true; completeDev('📏 수직선에서 답을 정확히 찾았어요!') } else { toast('📏 정답! 한 문제 더', 1.6); newEq(); lock = t + 1.2 } }
          else { toast('📏 그 눈금이 아니에요. 다시 계산해 보세요', 1.8); SFX('wrong'); lock = t + 1.2 }
        }
      }
    });
  };

  /* 3. 색 맞춰 나르기 */
  ND.sorting = function (col) {
    var grp = new THREE.Group(), G = [], P = [], carry = -1, n = 0, done = false, lock = 0, i, perm = ndShuf([0, 1, 2]);
    for (i = 0; i < 3; i++) {
      var a = 1.571 + i * 2.094, o = ndOrb(NDCOL[i], .4); G.push({ x: 2.4 * Math.cos(a), z: 2.4 * Math.sin(a), hx: 2.4 * Math.cos(a), hz: 2.4 * Math.sin(a), c: i, st: 0, o: o }); grp.add(o);
      var b = .52 + i * 2.094, c = perm[i]; P.push({ x: 7 * Math.cos(b), z: 7 * Math.sin(b), c: c }); ndPad(grp, P[i], NDCOL[c]); grp.add(ndDisc(P[i].x, P[i].z, 0, 1.3, NDCOL[c], .5));
    }
    return ndAdd('sorting', grp, {
      keep: function () { return [[0, 0, 9.5]] }, dbg: function () { return { g: G.map(function (q) { return [q.x, q.z, q.c, q.st] }), pads: P.map(function (q) { return [q.x, q.z, q.c] }), carry: carry } },
      hint: function () { return '🎨 ' + n + '/3 — 빛 구슬을 주워 같은 색 고리로 옮기세요' + (carry >= 0 ? ' (' + NDCN[G[carry].c] + ' 구슬을 들고 있어요)' : '') },
      update: function (t, dt, p) {
        G.forEach(function (q, j) { q.o.position.set(q.x, (j === carry ? jy + 2.3 : 1.0) + Math.sin(t * 3 + j) * .08, q.z); q.o.visible = true; if (j === carry) { q.x = p.x; q.z = p.z } });
        if (done) return;
        if (carry < 0) { for (i = 0; i < 3; i++)if (G[i].st === 0 && t > lock && ndDist(p, G[i].x, G[i].z) < 1.2) { carry = i; SFX('catch'); toast('🎨 ' + NDCN[i] + ' 구슬을 들었어요!', 1.2); updateChip(true); break } }
        else { var k = ndIdx(P, p, 1.5); if (k >= 0) { var g = G[carry]; if (P[k].c === g.c) { g.st = 1; g.x = P[k].x; g.z = P[k].z; carry = -1; n++; SFX('chime'); updateChip(true); if (n >= 3) { done = true; completeDev('🎨 구슬을 모두 제 색깔 자리에 놓았어요!') } } else { toast('🎨 색이 달라요! 구슬이 제자리로 돌아가요', 1.8); SFX('wrong'); g.x = g.hx; g.z = g.hz; carry = -1; lock = t + 1.2 } } }
      }
    });
  };

  /* 4. 불 켜기 퍼즐 (라이츠 아웃) */
  ND.lightsout = function (col) {
    var grp = new THREE.Group(), T = [], on = [], r, c, i, done = false, en = ndEnter(), sol = [];
    for (r = 0; r < 3; r++) for (c = 0; c < 3; c++) { var x = (c - 1) * 2.5, z = (r - 1) * 2.5; T.push({ x: x, z: z, r: r, c: c, m: ndTile(grp, x, z, 1.8, 0xffd24a, .3) }); on.push(true) }
    function press(k) { T.forEach(function (q, j) { if (j === k || (q.r === T[k].r && Math.abs(q.c - T[k].c) === 1) || (q.c === T[k].c && Math.abs(q.r - T[k].r) === 1)) on[j] = !on[j] }) }
    do { on = on.map(function () { return true }); sol = ndShuf([0, 1, 2, 3, 4, 5, 6, 7, 8]).slice(0, 3); sol.forEach(press) } while (on.every(function (v) { return v }));
    function idx(p) { for (var j = 0; j < 9; j++)if (Math.abs(p.x - T[j].x) < .9 && Math.abs(p.z - T[j].z) < .9) return j; return -1 }
    return ndAdd('lightsout', grp, {
      keep: function () { return [[0, 0, 6]] }, dbg: function () { return { pads: T.map(function (q) { return [q.x, q.z] }), on: on.slice(), sol: sol.slice() } },
      hint: function () { return '💡 칸을 밟으면 그 칸과 위·아래·양옆 칸의 불이 바뀌어요 — 9칸을 모두 켜세요 (' + on.filter(function (v) { return v }).length + '/9)' },
      update: function (t, dt, p) {
        T.forEach(function (q, j) { q.m.color.setHex(on[j] ? 0xffd24a : 0x445566); q.m.opacity = on[j] ? .8 : .35 });
        var k = idx(p); if (en(k) && !done) { press(k); SFX('ring'); if (on.every(function (v) { return v })) { done = true; completeDev('💡 9칸의 불을 모두 켰어요!') } }
      }
    });
  };

  /* 5. 짝 맞추기 */
  ND.memory = function (col) {
    var grp = new THREE.Group(), T = [], i, sy = ndShuf(['🍎', '🍎', '⭐', '⭐', '🌙', '🌙']), first = -1, hideAt = 0, pend = [], n = 0, done = false, en = ndEnter();
    for (i = 0; i < 6; i++) {
      var x = ((i % 3) - 1) * 2.8, z = (Math.floor(i / 3) - .5) * 2.8, m = ndTile(grp, x, z, 2.0, 0x66aaff, .35), lb = ndLab(sy[i], '#ffffff', 1.1); lb.position.set(x, 1.3, z); lb.visible = false; grp.add(lb);
      T.push({ x: x, z: z, s: sy[i], m: m, lb: lb, up: false, ok: false });
    }
    function idx(p) { for (var j = 0; j < 6; j++)if (Math.abs(p.x - T[j].x) < .95 && Math.abs(p.z - T[j].z) < .95) return j; return -1 }
    return ndAdd('memory', grp, {
      keep: function () { return [[0, 0, 7]] }, dbg: function () { return { pads: T.map(function (q) { return [q.x, q.z, q.s] }) } },
      hint: function () { return '🃏 칸을 밟으면 그림이 보여요 — 같은 그림 짝 ' + n + '/3' },
      update: function (t, dt, p) {
        if (pend.length && t > hideAt) { pend.forEach(function (j) { T[j].up = false }); pend = [] }
        T.forEach(function (q) { q.lb.visible = q.up || q.ok; q.m.color.setHex(q.ok ? 0x66ff99 : (q.up ? 0xffe27a : 0x66aaff)); q.m.opacity = q.ok || q.up ? .7 : .35 });
        var k = idx(p); if (en(k) && !done && !pend.length && !T[k].up && !T[k].ok) {
          T[k].up = true; SFX('ring');
          if (first < 0) first = k;
          else { var a = first; first = -1; if (T[a].s === T[k].s) { T[a].ok = T[k].ok = true; n++; SFX('chime'); if (n >= 3) { done = true; completeDev('🃏 짝을 모두 맞췄어요!') } } else { pend = [a, k]; hideAt = t + 1.0; SFX('wrong') } }
        }
      }
    });
  };

  /* 6. 다른 하나 찾기 */
  ND.oddone = function (col) {
    var grp = new THREE.Group(), S = [], odd = 0, round = 0, lock = 0, done = false;
    function build() {
      ndClear(grp); S = []; odd = Math.floor(Math.random() * 5); var base = [0x5ab86a, 0x6a8aff, 0xe0a050][round];
      for (var i = 0; i < 5; i++) {
        var a = i * 1.2566 + .4, x = 4.6 * Math.cos(a), z = 4.6 * Math.sin(a), g = new THREE.Group(), isO = i === odd, ge, h = 1.4;
        if (round === 0) ge = new THREE.SphereGeometry(.7, 16, 12); else if (round === 1) ge = isO ? new THREE.BoxGeometry(1.2, 1.2, 1.2) : new THREE.SphereGeometry(.7, 16, 12); else { ge = new THREE.SphereGeometry(.7, 16, 12); }
        var cc = (round === 0 && isO) ? 0xff5a5a : base, m = new THREE.Mesh(ge, new THREE.MeshStandardMaterial({ color: cc, emissive: cc, emissiveIntensity: .35, roughness: .4 })); if (round === 2 && isO) h = 2.0; m.position.y = h; g.add(m);
        var post = new THREE.Mesh(new THREE.CylinderGeometry(.18, .26, h, 10), mat(0x6a5a46)); post.position.y = h / 2; g.add(post);
        g.position.set(x, 0, z); grp.add(g); S.push({ x: x, z: z });
      }
    }
    build();
    return ndAdd('oddone', grp, {
      keep: function () { return [[0, 0, 7]] }, dbg: function () { return { odd: [S[odd].x, S[odd].z], round: round } },
      hint: function () { return '🔎 ' + (round + 1) + '/3 — 다섯 개 중 하나만 달라요. 다른 하나에 다가가세요 (' + ['색', '모양', '높이'][round] + ')' },
      update: function (t, dt, p) {
        if (done || t < lock) return; var k = ndIdx(S, p, 1.3); if (k < 0) return;
        if (k === odd) { round++; SFX('chime'); if (round >= 3) { done = true; completeDev('🔎 다른 하나를 모두 찾았어요!') } else { toast('🔎 정답! 이번에는 다른 점이 달라요', 1.8); build(); lock = t + 1.0 } }
        else { toast('🔎 그건 같은 모양이에요. 다시!', 1.4); SFX('wrong'); lock = t + 1.2 }
      }
    });
  };

  /* 7. 양팔저울 */
  ND.scale = function (col) {
    var grp = new THREE.Group(), vals = ndShuf([1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, 5), W = vals[0] + vals[1], St = [], i, carry = -1, sum = 0, done = false, lock = 0, pan = { x: 0, z: 0 };
    ndShuf(vals);
    for (i = 0; i < 5; i++) {
      var a = .6 + i * 1.2566, x = 6.5 * Math.cos(a), z = 6.5 * Math.sin(a), g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.CylinderGeometry(.55, .65, .7, 14), mat(0x8a929e, { emissive: 0x20242a, metalness: .5 })));
      var lb = ndLab(vals[i], '#ffe27a', 1.1); lb.position.y = 1.1; g.add(lb); g.position.set(x, .35, z); grp.add(g); St.push({ x: x, z: z, hx: x, hz: z, v: vals[i], st: 0, g: g });
    }
    grp.add(ndDisc(0, 0, 0, 1.6, 0x66aaff, .5)); grp.add(ndDisc(0, 0, 1.6, 1.85, 0xffffff, .7));
    var beam = new THREE.Group(), bar = new THREE.Mesh(new THREE.BoxGeometry(6, .2, .3), mat(0xb0b8c4)); beam.add(bar); beam.position.set(0, 4.2, -3); grp.add(beam);
    var post = new THREE.Mesh(new THREE.CylinderGeometry(.12, .12, 4.2, 8), mat(0x8a929e)); post.position.set(0, 2.1, -3); grp.add(post);
    var wl = ndLab('무게 ' + W, '#ffb08a', 1.3); wl.position.set(-2.5, -.9, 0); beam.add(wl); var sl = ndLab('0', '#cfe6ff', 1.3); sl.position.set(2.5, -.9, 0); beam.add(sl);
    function mid(w) { return w }
    return ndAdd('scale', grp, {
      keep: function () { return [[0, 0, 9]] }, dbg: function () { return { W: W, pan: [0, 0], st: St.map(function (q) { return [q.x, q.z, q.v, q.st] }), sum: sum } },
      hint: function () { return '⚖️ 왼쪽 무게 ' + W + ' — 추를 주워 가운데 파란 고리에 올려 합을 ' + W + '로 맞추세요 (지금 ' + sum + ')' },
      update: function (t, dt, p) {
        St.forEach(function (q, j) { if (j === carry) { q.x = p.x; q.z = p.z; q.g.position.set(q.x, jy + 2.0, q.z) } else q.g.position.set(q.x, q.st === 1 ? -9 : .35, q.z) });
        beam.rotation.z = Math.max(-.35, Math.min(.35, (sum - W) * .05)); if (done) return;
        if (carry < 0) { for (i = 0; i < 5; i++)if (St[i].st === 0 && t > lock && ndDist(p, St[i].x, St[i].z) < 1.2) { carry = i; SFX('catch'); updateChip(true); break } }
        else if (ndDist(p, 0, 0) < 1.7) {
          var s = St[carry]; s.st = 1; sum += s.v; carry = -1; SFX('ring');
          if (sum === W) { done = true; beam.rotation.z = 0; completeDev('⚖️ 저울이 딱 맞게 평평해졌어요!') }
          else if (sum > W) { toast('⚖️ 너무 무거워요! 추들이 제자리로 돌아가요', 2); SFX('wrong'); St.forEach(function (q) { q.st = 0; q.x = q.hx; q.z = q.hz }); sum = 0; lock = t + 1.2 }
          else toast('⚖️ 아직 가벼워요 (' + sum + '/' + W + ')', 1.4);
        }
      }
    });
  };

  /* 8. 야바위 (컵 속 구슬 찾기) */
  ND.shellgame = function (col) {
    var grp = new THREE.Group(), C = [], i, ph = 'show', until = 0, ball = 1, round = 0, nsw = 0, sw = null, done = false, lock = 0, slotX = [-4.2, 0, 4.2], bm = ndOrb(0xffd24a, .35);
    for (i = 0; i < 3; i++) {
      var g = new THREE.Group(), cup = new THREE.Mesh(new THREE.CylinderGeometry(.6, 1.0, 1.4, 20, 1, true), new THREE.MeshStandardMaterial({ color: [0xff6a6a, 0x6a9aff, 0x6aff9a][i], emissive: 0x201010, side: THREE.DoubleSide, roughness: .5 })); cup.position.y = .7; g.add(cup);
      var top = new THREE.Mesh(new THREE.CircleGeometry(.6, 20), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .5 })); top.rotation.x = -Math.PI / 2; top.position.y = 1.4; g.add(top);
      grp.add(g); C.push({ s: i, x: slotX[i], z: 0, g: g, lift: 1 }); grp.add(ndDisc(slotX[i], 0, 0, 1.3, 0x66aaff, .25));
    }
    grp.add(bm); ball = Math.floor(Math.random() * 3);
    function startRound() { ph = 'show'; until = -1; ball = Math.floor(Math.random() * 3); nsw = 0; sw = null; C.forEach(function (q) { q.lift = 1 }) }
    return ndAdd('shellgame', grp, {
      keep: function () { return [[0, 0, 7]] }, dbg: function () { return { ph: ph, cups: C.map(function (q, j) { return [q.x, q.z, j === ball] }) } },
      hint: function () { return '🥤 ' + (round + 1) + '/2 — ' + (ph === 'show' ? '구슬이 어느 컵 밑에 있는지 잘 보세요' : ph === 'shuf' ? '컵이 섞여요… 눈으로 따라가세요!' : '구슬이 든 컵 앞에 서세요') },
      update: function (t, dt, p) {
        if (until < 0) until = t + 1.8;
        if (ph === 'show' && t > until) { ph = 'shuf'; C.forEach(function (q) { q.lift = 0 }) }
        if (ph === 'shuf') {
          if (!sw) { if (nsw >= (round === 0 ? 6 : 9)) { ph = 'pick'; lock = t + .4 } else { var a = Math.floor(Math.random() * 3), b = (a + 1 + Math.floor(Math.random() * 2)) % 3, ca = C.filter(function (q) { return q.s === a })[0], cb = C.filter(function (q) { return q.s === b })[0]; sw = { a: ca, b: cb, t0: t, d: round === 0 ? .55 : .38, xa: slotX[a], xb: slotX[b] }; nsw++ } }
          if (sw) { var e = Math.min(1, (t - sw.t0) / sw.d); sw.a.x = sw.xa + (sw.xb - sw.xa) * e; sw.b.x = sw.xb + (sw.xa - sw.xb) * e; sw.a.z = Math.sin(e * 3.1416) * 1.3; sw.b.z = -Math.sin(e * 3.1416) * 1.3; if (e >= 1) { var ts = sw.a.s; sw.a.s = sw.b.s; sw.b.s = ts; sw.a.z = sw.b.z = 0; sw = null } }
        }
        C.forEach(function (q) { q.g.position.set(q.x, q.lift * 1.3, q.z) });
        var bc = C[ball]; bm.position.set(bc.x, .5, bc.z); bm.visible = (ph === 'show') || (ph === 'done');
        if (ph === 'pick' && !done && t > lock) { var k = ndIdx(C, p, 1.2); if (k >= 0) { if (C[k] === bc) { round++; SFX('chime'); C.forEach(function (q) { q.lift = 1 }); if (round >= 2) { done = true; ph = 'done'; completeDev('🥤 구슬이 든 컵을 맞혔어요!') } else { toast('🥤 정답! 이번엔 더 빨라요', 1.6); startRound() } } else { toast('🥤 빈 컵이에요! 다시 보여 줄게요', 1.8); SFX('wrong'); startRound() } } }
      }
    });
  };

  /* 9. 물 계량 퀴즈 (3L, 5L 통으로 4L 만들기) */
  ND.measure = function (col) {
    var grp = new THREE.Group(), kinds = [['f3', '3L 채우기'], ['f5', '5L 채우기'], ['p35', '3→5 붓기'], ['p53', '5→3 붓기'], ['e3', '3L 비우기'], ['e5', '5L 비우기']], P = [], i, a = 0, b = 0, done = false, en = ndEnter();
    for (i = 0; i < 6; i++) { var x = ((i % 3) - 1) * 3.4, z = (Math.floor(i / 3) ? 2.4 : 0.2); P.push({ x: x, z: z, k: kinds[i][0] }); ndPad(grp, P[i], 0x66aaff, kinds[i][1]); P[i].lb = null }
    function jug(x, h, c) { var g = new THREE.Group(), gl = new THREE.Mesh(new THREE.CylinderGeometry(.9, .9, h, 18, 1, true), new THREE.MeshStandardMaterial({ color: 0xcfe8ff, transparent: true, opacity: .25, side: THREE.DoubleSide })); gl.position.y = h / 2; g.add(gl); var w = new THREE.Mesh(new THREE.CylinderGeometry(.82, .82, 1, 18), new THREE.MeshStandardMaterial({ color: 0x3a9aff, emissive: 0x1a5aaa, emissiveIntensity: .5, transparent: true, opacity: .8 })); g.add(w); var lb = ndLab(c, '#cfe6ff', 1.1); lb.position.y = h + .8; g.add(lb); g.position.set(x, 0, -3.4); grp.add(g); return { w: w, h: h } }
    var J3 = jug(-2.2, 1.8, '3L 통'), J5 = jug(2.2, 3.0, '5L 통');
    function sync() { J3.w.scale.y = Math.max(.001, a / 3 * J3.h); J3.w.position.y = a / 3 * J3.h / 2; J5.w.scale.y = Math.max(.001, b / 5 * J5.h); J5.w.position.y = b / 5 * J5.h / 2 } sync();
    function act(k) { var m; if (k === 'f3') a = 3; else if (k === 'f5') b = 5; else if (k === 'e3') a = 0; else if (k === 'e5') b = 0; else if (k === 'p35') { m = Math.min(a, 5 - b); a -= m; b += m } else { m = Math.min(b, 3 - a); b -= m; a += m } }
    return ndAdd('measure', grp, {
      keep: function () { return [[0, -1, 8]] }, dbg: function () { return { pads: P.map(function (q) { return [q.x, q.z, q.k] }), a: a, b: b } },
      hint: function () { return '🧪 3L통 ' + a + 'L / 5L통 ' + b + 'L — 5L 통에 물이 정확히 4L가 되게 하세요 (발판을 밟으면 그 일을 해요)' },
      update: function (t, dt, p) { var k = ndIdx(P, p, 1.2); if (en(k) && !done) { act(P[k].k); sync(); SFX('ring'); if (b === 4) { done = true; completeDev('🧪 정확히 4L를 만들었어요!') } } }
    });
  };

  /* 10. 나룻배 타고 강 건너기 */
  ND.ferry = function (col) {
    var grp = new THREE.Group(), fx = 0, fdx = 0, armed = false, done = false, st = { x: -7.2, z: 0 }, gl = { x: 7.2, z: 0 }, lastFx = 0;
    var wm = new THREE.MeshBasicMaterial({ color: 0x2a7acc, transparent: true, opacity: .5, side: THREE.DoubleSide, depthWrite: false }), w = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 6.4), wm); w.rotation.x = -Math.PI / 2; w.position.y = .05; grp.add(w);
    var boat = new THREE.Group(), bd = new THREE.Mesh(new THREE.BoxGeometry(2.8, .35, 2.8), mat(0x9a6a3a)); bd.position.y = .1; boat.add(bd); var tr = new THREE.Mesh(new THREE.BoxGeometry(2.8, .35, .2), mat(0xc08a50)); tr.position.set(0, .4, 1.3); boat.add(tr); grp.add(boat);
    grp.add(ndDisc(st.x, st.z, 0, 1.3, 0x66aaff, .6)); grp.add(ndDisc(gl.x, gl.z, 0, 1.3, 0xffe27a, .8)); grp.add(ndPole(gl.x, gl.z, 0xffe27a, 6, 1.1, .2));
    return ndAdd('ferry', grp, {
      keep: function () { return [[0, 0, 9]] }, dbg: function () { return { fx: fx, fdx: fdx, st: [st.x, st.z], gl: [gl.x, gl.z] } },
      hint: function () { return '⛵ 물에 빠지면 처음으로 돌아가요 — 오가는 배를 타고 건너편 노란 고리까지!' },
      update: function (t, dt, p) {
        lastFx = fx; fx = 4.6 * Math.sin(.5 * t); fdx = fx - lastFx; boat.position.set(fx, jy * 0 + .0, 0); boat.position.y = .0 + Math.sin(t * 2) * .03;
        if (done) return; if (ndDist(p, st.x, st.z) < 1.5) armed = true;
        var on = Math.abs(p.x - fx) < 1.4 && Math.abs(p.z) < 1.4 && jy < .6;
        if (on) { p.x += fdx }
        else if (armed && jy < .3 && Math.abs(p.x) < 4.8 && Math.abs(p.z) < 3.2) { p.x = st.x; p.z = st.z; toast('💦 풍덩! 처음 자리로 돌아가요', 1.8); SFX('wrong'); updateChip(true) }
        if (ndDist(p, gl.x, gl.z) < 1.4) { done = true; completeDev('⛵ 강을 무사히 건넜어요!') }
      }
    });
  };

  /* 11. 박자 맞춰 점프 */
  ND.rhythm = function (col) {
    var grp = new THREE.Group(), n = 0, done = false, ring = new THREE.Mesh(new THREE.RingGeometry(.96, 1.0, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .9, side: THREE.DoubleSide, depthWrite: false })), rr = 3, prevG = true, lastC = -1;
    ring.rotation.x = -Math.PI / 2; ring.position.y = .06; grp.add(ring);
    grp.add(ndDisc(0, 0, 0, 1.5, 0xffd24a, .35)); var tg = new THREE.Mesh(new THREE.RingGeometry(1.45, 1.6, 48), new THREE.MeshBasicMaterial({ color: 0x66ff99, transparent: true, opacity: .9, side: THREE.DoubleSide, depthWrite: false })); tg.rotation.x = -Math.PI / 2; tg.position.y = .07; grp.add(tg);
    return ndAdd('rhythm', grp, {
      keep: function () { return [[0, 0, 5]] }, dbg: function () { return { r: rr, n: n, pad: [0, 0] } },
      hint: function () { return '🥁 ' + n + '/4 — 가운데 원 위에서, 줄어드는 흰 고리가 초록 선에 닿을 때 점프! (연속 4번)' },
      update: function (t, dt, p) {
        var f = (t % 1.7) / 1.7; rr = 3.4 - 2.7 * f; ring.scale.set(rr, rr, 1); if (done) return;
        var g = jy <= gnd + .01, js = prevG && !g && vy > 0; prevG = g;
        if (js && ndDist(p, 0, 0) < 1.7) { if (rr < 1.55 && rr > .65) { n++; SFX('coin'); tg.material.color.setHex(0xffffff); if (n >= 4) { done = true; completeDev('🥁 박자에 딱 맞게 뛰었어요!') } } else { if (n > 0) toast('🥁 박자가 어긋났어요. 처음부터!', 1.4); n = 0; SFX('wrong') } updateChip(true) }
        tg.material.color.lerp(new THREE.Color(0x66ff99), .1);
      }
    });
  };

  /* 12. 외줄 건너기 */
  ND.tightrope = function (col) {
    var grp = new THREE.Group(), S = [], i, armed = false, done = false;
    for (i = 0; i <= 40; i++) { var x = -8 + i * .4; S.push({ x: x, z: 3 * Math.sin(x * .5) }) }
    var st = S[0], gl = S[40];
    var ab = new THREE.Mesh(new THREE.CircleGeometry(11, 40), new THREE.MeshBasicMaterial({ color: 0x14081a, transparent: true, opacity: .55, depthWrite: false })); ab.rotation.x = -Math.PI / 2; ab.position.y = .03; grp.add(ab);
    S.forEach(function (q) { ndTile(grp, q.x, q.z, .95, 0x66ffcc, .55) });
    grp.add(ndDisc(st.x, st.z, 0, 1.3, 0x66aaff, .6)); grp.add(ndDisc(gl.x, gl.z, 0, 1.3, 0xffe27a, .8)); grp.add(ndPole(gl.x, gl.z, 0xffe27a, 6, 1.1, .2));
    return ndAdd('tightrope', grp, {
      keep: function () { return [[0, 0, 12]] }, dbg: function () { return { path: S.map(function (q) { return [q.x, q.z] }) } },
      hint: function () { return '🪢 빛나는 외줄 위만 걸으세요! 벗어나면 처음으로 — 노란 고리까지' },
      update: function (t, dt, p) {
        if (done) return; if (ndDist(p, st.x, st.z) < 1.4) armed = true;
        if (armed && jy < .3) { var md = 99, j; for (j = 0; j < S.length; j++) { var d = ndDist(p, S[j].x, S[j].z); if (d < md) md = d }
          if (md > 1.0) { p.x = st.x; p.z = st.z; toast('😱 줄에서 떨어졌어요! 처음으로', 1.8); SFX('wrong'); updateChip(true) } }
        if (ndDist(p, gl.x, gl.z) < 1.4) { done = true; completeDev('🪢 외줄을 끝까지 건넜어요!') }
      }
    });
  };

  /* 13. 정해진 횟수만큼 통통 */
  ND.bounce = function (col) {
    var grp = new THREE.Group(), a = 2 + Math.floor(Math.random() * 2), b = 2 + Math.floor(Math.random() * 2), c = Math.floor(Math.random() * 2), N = a * b - c, n = 0, done = false, prevAir = false, i;
    grp.add(ndDisc(0, 0, 0, 1.6, 0xff9ad0, .45)); grp.add(ndDisc(0, 0, 1.6, 1.85, 0xffffff, .8));
    var lb = ndLab(a + '×' + b + (c ? '−' + c : '') + ' 번', '#ffd0ea', 1.6); lb.position.set(0, 3.4, 0); grp.add(lb);
    var cnt = []; for (i = 0; i < N; i++) { var o = new THREE.Mesh(new THREE.SphereGeometry(.18, 10, 8), glowMat(0x445566, .3)); o.position.set((i - (N - 1) / 2) * .55, 2.4, 0); grp.add(o); cnt.push(o) }
    return ndAdd('bounce', grp, {
      keep: function () { return [[0, 0, 5]] }, dbg: function () { return { N: N, n: n, pad: [0, 0] } },
      hint: function () { return '🦘 분홍 원 위에서 ' + a + '×' + b + (c ? '−' + c : '') + '번 점프하세요 (' + n + '/' + N + ') — 원 밖에 착지하면 처음부터' },
      update: function (t, dt, p) {
        cnt.forEach(function (o, j) { o.material.color.setHex(j < n ? 0xffd24a : 0x445566); o.material.emissive.setHex(j < n ? 0xffd24a : 0x445566) });
        var air = jy > gnd + .02; if (done) { prevAir = air; return }
        if (prevAir && !air) { if (ndDist(p, 0, 0) < 1.85) { n++; SFX('coin'); updateChip(true); if (n >= N) { done = true; completeDev('🦘 정확한 횟수만큼 뛰었어요!') } } else if (n > 0) { n = 0; toast('🦘 원 밖에 착지했어요. 처음부터!', 1.5); SFX('wrong') } }
        prevAir = air;
      }
    });
  };

  /* 14. 물감 섞기 */
  ND.mixcolor = function (col) {
    var grp = new THREE.Group(), PC = [0xff3a3a, 0x3a7aff, 0xffe23a], PN = ['빨강', '파랑', '노랑'], P = [], sel = [false, false, false], i, en = ndEnter(), round = 0, done = false, tgt = [], mixes = { '01': [0xb03aff, '보라'], '12': [0x3aff6a, '초록'], '02': [0xff8a2a, '주황'] }, keys = ['01', '12', '02'], hist = ndShuf([0, 1, 2]);
    for (i = 0; i < 3; i++) { var a = 1.571 + i * 2.094; P.push({ x: 4.2 * Math.cos(a), z: 4.2 * Math.sin(a), i: i }); ndPad(grp, P[i], PC[i], PN[i]); grp.add(ndDisc(P[i].x, P[i].z, 0, 1.2, PC[i], .5)) }
    var cau = new THREE.Mesh(new THREE.CylinderGeometry(1.1, .9, .9, 20), mat(0x3a3a46, { metalness: .6 })); cau.position.y = .45; grp.add(cau);
    var liq = new THREE.Mesh(new THREE.CircleGeometry(.95, 20), new THREE.MeshBasicMaterial({ color: 0x888888 })); liq.rotation.x = -Math.PI / 2; liq.position.y = .92; grp.add(liq);
    var sw = new THREE.Mesh(new THREE.SphereGeometry(.6, 16, 12), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: .5 })); sw.position.y = 3.4; grp.add(sw);
    var sl = ndLab('만들 색', '#ffffff', 1.0); sl.position.y = 4.4; grp.add(sl);
    function newT() { var k = keys[hist[round]]; tgt = [Number(k[0]), Number(k[1])]; sw.material.color.setHex(mixes[k][0]); sw.material.emissive.setHex(mixes[k][0]) } newT();
    function cur() { var s = []; sel.forEach(function (v, j) { if (v) s.push(j) }); return s }
    function tint() { var s = cur(); liq.material.color.setHex(s.length === 1 ? PC[s[0]] : s.length === 2 ? mixes[s.join('')][0] : 0x888888) }
    return ndAdd('mixcolor', grp, {
      keep: function () { return [[0, 0, 7]] }, dbg: function () { return { pads: P.map(function (q) { return [q.x, q.z, q.i] }), cau: [0, 0], tgt: tgt, sel: sel.slice() } },
      hint: function () { return '🎨 ' + (round + 1) + '/2 — 위의 구슬 색을 만들어요: 물감 발판 두 개를 밟고 가운데 솥으로 들어가세요 (밟은 물감: ' + (cur().map(function (j) { return PN[j] }).join('+') || '없음') + ')' },
      update: function (t, dt, p) {
        if (done) return; var k = ndIdx(P.concat([{ x: 0, z: 0 }]), p, 1.2);
        if (en(k)) {
          if (k < 3) { sel[k] = !sel[k]; SFX('ring'); tint() }
          else { var s = cur(); if (s.length === 2 && s[0] === tgt[0] && s[1] === tgt[1]) { round++; SFX('chime'); if (round >= 2) { done = true; completeDev('🎨 목표 색을 만들었어요!') } else { toast('🎨 정답! 다음 색을 만들어 봐요', 1.6); newT() } } else { toast('🎨 색이 달라요. 물감을 다시 골라요', 1.6); SFX('wrong') } sel = [false, false, false]; tint() }
        }
      }
    });
  };

  /* 15. 운석 피하기 */
  ND.meteor = function (col) {
    var grp = new THREE.Group(), M = [], ok = 0, NEED = 10, nextAt = 0, grace = 0, done = false, hz = new THREE.Group(); grp.add(hz);
    grp.add(ndDisc(0, 0, 8, 8.25, 0xff6a3a, .7));
    return ndAdd('meteor', grp, {
      keep: function () { return [[0, 0, 9]] }, dbg: function () { return { sh: M.map(function (m) { return [m.x, m.z, m.at - m.t] }), ok: ok } },
      hint: function () { return '☄️ 운석 그림자가 생기면 피하세요! 주황 원 안에서 ' + Math.floor(ok) + '/' + NEED + '초 버티기' },
      update: function (t, dt, p) {
        if (done) return;
        if (t > nextAt) { nextAt = t + .55; var inside = ndDist(p, 0, 0) < 8, x, z; if (inside && Math.random() < .55) { x = p.x + (Math.random() - .5) * 3; z = p.z + (Math.random() - .5) * 3 } else { var a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * 7.5; x = r * Math.cos(a); z = r * Math.sin(a) }
          var sh = ndDisc(x, z, 0, 1.3, 0xff3a2a, .3), rk = new THREE.Mesh(new THREE.IcosahedronGeometry(.6, 0), glowMat(0xff7a2a, 1)); hz.add(sh); hz.add(rk); M.push({ x: x, z: z, t: t, at: t + 1.1, sh: sh, rk: rk }) }
        for (var i = M.length - 1; i >= 0; i--) {
          var m = M[i], e = (t - m.t) / 1.1; m.sh.material.opacity = .25 + .5 * Math.min(1, e); m.rk.position.set(m.x, Math.max(.4, 12 * (1 - e)), m.z);
          if (t >= m.at) { if (t > grace && jy < 1.0 && ndDist(p, m.x, m.z) < 1.35) { ok = 0; grace = t + .8; toast('☄️ 맞았어요! 다시 버텨요', 1.4); SFX('wrong'); updateChip(true) } SFX('clank'); hz.remove(m.sh); hz.remove(m.rk); M.splice(i, 1) }
        }
        if (ndDist(p, 0, 0) < 8) { ok += dt; if (ok >= NEED) { done = true; completeDev('☄️ 운석 비를 버텨 냈어요!') } }
      }
    });
  };

  /* 16. 세 스위치 한꺼번에 켜기 */
  ND.allon = function (col) {
    var grp = new THREE.Group(), P = [], i, lit = [0, 0, 0], en = ndEnter(), done = false, a0 = Math.random() * 6.283;
    for (i = 0; i < 3; i++) { var a = a0 + i * 2.094, x = 5.2 * Math.cos(a), z = 5.2 * Math.sin(a); P.push({ x: x, z: z, m: ndPad(grp, { x: x, z: z }, 0xffd24a, i + 1) }) }
    return ndAdd('allon', grp, {
      keep: function () { return [[0, 0, 8]] }, dbg: function () { return { pads: P.map(function (q) { return [q.x, q.z] }) } },
      hint: function () { var n = lit.filter(function (v) { return v > 0 }).length; return '🔆 스위치는 밟고 나면 4초만 켜져요 — 세 개가 동시에 켜지게 하세요 (' + n + '/3)' },
      update: function (t, dt, p) {
        if (done) return; var k = ndIdx(P, p, 1.2); if (en(k)) { lit[k] = 4.5; SFX('ring') }
        for (i = 0; i < 3; i++) { lit[i] = Math.max(0, lit[i] - dt); P[i].m.opacity = lit[i] > 0 ? .9 : .3; P[i].m.color.setHex(lit[i] > 0 ? 0xfff2a0 : 0xffd24a) }
        if (lit[0] > 0 && lit[1] > 0 && lit[2] > 0) { done = true; completeDev('🔆 세 스위치를 동시에 켰어요!') }
      }
    });
  };

  /* 17. 별똥별 받기 */
  ND.starfall = function (col) {
    var grp = new THREE.Group(), n = 0, NEED = 6, S = null, next = 0, done = false, star = ndOrb(0xfff2a0, .4), sh = ndDisc(0, 0, 0, 1.3, 0xfff2a0, .3); grp.add(star); grp.add(sh); star.visible = sh.visible = false;
    grp.add(ndDisc(0, 0, 7.8, 8.0, 0xfff2a0, .5));
    return ndAdd('starfall', grp, {
      keep: function () { return [[0, 0, 9]] }, dbg: function () { return { s: S ? [S.x, S.z, S.y] : null, n: n } },
      hint: function () { return '🌠 떨어지는 별똥별의 그림자 위로 가서 받으세요 (' + n + '/' + NEED + ')' },
      update: function (t, dt, p) {
        if (done) return;
        if (!S && t > next) { var a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * 7; S = { x: r * Math.cos(a), z: r * Math.sin(a), t0: t, y: 11 }; star.visible = sh.visible = true }
        if (S) {
          var e = (t - S.t0) / 2.2; S.y = Math.max(.7, 11 * (1 - e) + .7 * e); star.position.set(S.x, S.y, S.z); sh.position.set(S.x, .05, S.z); sh.material.opacity = .15 + .6 * Math.min(1, e);
          if (S.y < 2.2 && ndDist(p, S.x, S.z) < 1.4) { n++; SFX('star'); S = null; star.visible = sh.visible = false; next = t + .3; updateChip(true); if (n >= NEED) { done = true; completeDev('🌠 별똥별을 모두 받았어요!') } }
          else if (e > 1.2) { S = null; star.visible = sh.visible = false; next = t + .4 }
        }
      }
    });
  };

  /* 18. 탐조등 피해 숨어들기 */
  ND.searchlight = function (col) {
    var grp = new THREE.Group(), ba = 0, armed = false, grace = 0, done = false, a0 = Math.random() * 6.283, st = { x: 11 * Math.cos(a0), z: 11 * Math.sin(a0) }, beam = ndFan(12.5, .28, 0xfff2a0, .4);
    grp.add(beam); var tw = new THREE.Mesh(new THREE.CylinderGeometry(.5, .8, 3, 12), mat(0x4a4a5a)); tw.position.y = 1.5; grp.add(tw);
    grp.add(ndDisc(0, 0, 0, 2.0, 0x66ff99, .5)); grp.add(ndDisc(st.x, st.z, 0, 1.5, 0x66aaff, .6)); grp.add(ndPole(0, 0, 0x66ff99, 6, 2, .12));
    return ndAdd('searchlight', grp, {
      keep: function () { return [[0, 0, 13]] }, dbg: function () { return { a: ba, st: [st.x, st.z], tw: [0, 0] } },
      hint: function () { return '🔦 파란 출발 고리를 밟고, 탐조등 빛에 들키지 않게 가운데 탑 초록 원까지 달려가세요' },
      update: function (t, dt, p) {
        ba = t * 1.0; beam.rotation.y = -ba; if (done) return; if (ndDist(p, st.x, st.z) < 1.6) armed = true;
        var r = Math.hypot(p.x, p.z);
        if (r < 2.0 && armed) { done = true; completeDev('🔦 들키지 않고 탑에 도착했어요!'); return }
        if (armed && t > grace && r > 2.2 && r < 12.5) { var d = Math.atan2(p.z, p.x) - ba; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) < .27) { p.x = st.x; p.z = st.z; grace = t + 1.2; toast('🔦 들켰어요! 출발 고리로', 1.8); SFX('wrong'); updateChip(true) } }
      }
    });
  };

  /* 19. 모래바람 건너기 */
  ND.windstorm = function (col) {
    var grp = new THREE.Group(), st = { x: -9, z: 0 }, gl = { x: 9, z: 0 }, armed = false, done = false, dir = 1, ph = 'calm', cyc = -1, arrow;
    var road = new THREE.Mesh(new THREE.PlaneGeometry(20, 6.4), new THREE.MeshBasicMaterial({ color: 0xc9a86a, transparent: true, opacity: .3, depthWrite: false })); road.rotation.x = -Math.PI / 2; road.position.y = .04; grp.add(road);
    [-1, 1].forEach(function (s) { var pit = new THREE.Mesh(new THREE.PlaneGeometry(20, 3), new THREE.MeshBasicMaterial({ color: 0x300808, transparent: true, opacity: .7, depthWrite: false })); pit.rotation.x = -Math.PI / 2; pit.position.set(0, .05, s * 4.9); grp.add(pit) });
    grp.add(ndDisc(st.x, st.z, 0, 1.3, 0x66aaff, .6)); grp.add(ndDisc(gl.x, gl.z, 0, 1.3, 0xffe27a, .8)); grp.add(ndPole(gl.x, gl.z, 0xffe27a, 6, 1.1, .2));
    arrow = ndLab('➡', '#ffe9b0', 2); arrow.position.set(0, 3.6, 0); grp.add(arrow); arrow.visible = false;
    return ndAdd('windstorm', grp, {
      keep: function () { return [[0, 0, 11]] }, dbg: function () { return { st: [st.x, st.z], gl: [gl.x, gl.z], ph: ph, dir: dir } },
      hint: function () { return '🌪️ ' + (ph === 'blow' ? '바람이 불어요! 반대쪽으로 버티세요' : ph === 'warn' ? '곧 돌풍이 불어요' : '바람이 잠잠해요') + ' — 양옆 어두운 구덩이에 빠지지 말고 노란 고리까지' },
      update: function (t, dt, p) {
        var c = Math.floor(t / 4), e = t % 4; if (c !== cyc) { cyc = c; dir = Math.random() < .5 ? -1 : 1 }
        ph = e < 1 ? 'calm' : e < 1.8 ? 'warn' : e < 3.4 ? 'blow' : 'calm'; arrow.visible = ph !== 'calm'; arrow.position.z = dir * 2.2; arrow.material.opacity = 1;
        if (done) return; if (ndDist(p, st.x, st.z) < 1.5) armed = true;
        if (ph === 'blow' && jy < .3 && Math.abs(p.x) < 10.5) p.z += dir * 4.6 * dt;
        if (armed && jy < .3 && Math.abs(p.z) > 3.3 && Math.abs(p.x) < 10) { p.x = st.x; p.z = st.z; toast('🌪️ 구덩이에 빠졌어요! 처음으로', 1.8); SFX('wrong'); updateChip(true) }
        if (ndDist(p, gl.x, gl.z) < 1.4) { done = true; completeDev('🌪️ 돌풍을 뚫고 건넜어요!') }
      }
    });
  };

  /* 20. 거꾸로 도는 컨베이어 */
  ND.treadmill = function (col) {
    var grp = new THREE.Group(), st = { x: -10, z: 0 }, gl = { x: 10, z: 0 }, armed = false, done = false, A = [], i, spd = 0;
    var belt = new THREE.Mesh(new THREE.PlaneGeometry(16, 4.4), new THREE.MeshBasicMaterial({ color: 0x556070, transparent: true, opacity: .55, depthWrite: false })); belt.rotation.x = -Math.PI / 2; belt.position.y = .04; grp.add(belt);
    for (i = 0; i < 8; i++) { var s = ndLab('◀', '#ffb08a', .9); s.position.set(-7 + i * 2, .6, (i % 2 ? .9 : -.9)); grp.add(s); A.push(s) }
    grp.add(ndDisc(st.x, st.z, 0, 1.3, 0x66aaff, .6)); grp.add(ndDisc(gl.x, gl.z, 0, 1.3, 0xffe27a, .8)); grp.add(ndPole(gl.x, gl.z, 0xffe27a, 6, 1.1, .2));
    return ndAdd('treadmill', grp, {
      keep: function () { return [[0, 0, 12]] }, dbg: function () { return { st: [st.x, st.z], gl: [gl.x, gl.z] } },
      hint: function () { return '🏃 컨베이어가 뒤로 밀어요! 쉬는 틈을 타 달려서 노란 고리까지 (점프하면 덜 밀려요)' },
      update: function (t, dt, p) {
        var e = t % 3.4; spd = e < 2.3 ? 3.6 : .6; A.forEach(function (s) { s.position.x -= spd * dt; if (s.position.x < -8) s.position.x += 16 });
        if (done) return; if (ndDist(p, st.x, st.z) < 1.5) armed = true;
        if (armed && jy < .3 && Math.abs(p.x) < 8 && Math.abs(p.z) < 2.2) p.x -= spd * dt;
        if (ndDist(p, gl.x, gl.z) < 1.4) { done = true; completeDev('🏃 컨베이어를 이겨내고 도착했어요!') }
      }
    });
  };

  /* 시나리오마다 '기둥' 모양이 다르다: 실험실=냉각탑, 우주=안테나, 바다=산호, 마법=수정, 피라미드=돌기둥. 원점은 가운데(높이 h의 절반). */
  function pillarColor() { return { lab: 0xc9d1d6, space: 0xaab4c8, ocean: 0xff8a7a, magic: 0xb48aff }[SCN] || 0x8a7350 }
  function pillarModel(h, rb, mt) {
    var g = new THREE.Group(), i, m;
    if (SCN === 'lab') {                                   // 냉각탑: 아래가 넓고 가운데가 잘록한 쌍곡선 모양 + 줄무늬 + 김
      var pts = [], N = 14; for (i = 0; i <= N; i++) { var u = i / N, v = u < .62 ? (.62 - u) / .62 : (u - .62) / .38; pts.push(new THREE.Vector2(rb * (1.1 * (.58 + (u < .62 ? .42 : .2) * v * v)), (u - .5) * h)) }
      m = new THREE.Mesh(new THREE.LatheGeometry(pts, 28), mt); g.add(m);
      var band = new THREE.Mesh(new THREE.TorusGeometry(rb * .72, .045, 8, 28), new THREE.MeshStandardMaterial({ color: 0xd9352b, roughness: .5 })); band.rotation.x = Math.PI / 2; band.position.y = h * .3; g.add(band);
      var band2 = band.clone(); band2.position.y = h * .42; g.add(band2);
      var rim = new THREE.Mesh(new THREE.TorusGeometry(rb * .86, .05, 8, 28), new THREE.MeshStandardMaterial({ color: 0x59636b, roughness: .5 })); rim.rotation.x = Math.PI / 2; rim.position.y = h / 2; g.add(rim);
      for (i = 0; i < 3; i++) { var pf = new THREE.Mesh(new THREE.SphereGeometry(.34 + i * .12, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .55 - i * .12, depthWrite: false })); pf.position.set((i - 1) * .18, h / 2 + .35 + i * .42, (i % 2 ? .12 : -.1)); g.add(pf) }
    } else if (SCN === 'space') {                          // 안테나: 가는 기둥 + 접시 + 끝의 신호등
      var base = new THREE.Mesh(new THREE.CylinderGeometry(.55, .65, .22, 16), mt); base.position.y = -h / 2 + .11; g.add(base);
      var pole = new THREE.Mesh(new THREE.CylinderGeometry(.07, .12, h, 10), mt); g.add(pole);
      var dish = new THREE.Mesh(new THREE.SphereGeometry(.5, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2.4), new THREE.MeshStandardMaterial({ color: 0xe8edf5, side: THREE.DoubleSide, roughness: .4, metalness: .3 })); dish.rotation.x = Math.PI; dish.position.y = h / 2 - .1; dish.rotation.z = .35; g.add(dish);
      var tip = new THREE.Mesh(new THREE.SphereGeometry(.1, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff4a4a })); tip.position.y = h / 2 + .25; g.add(tip);
    } else if (SCN === 'ocean') {                          // 산호: 굵은 줄기 + 갈라진 가지들
      m = new THREE.Mesh(new THREE.CylinderGeometry(.3, .55, h, 10), mt); g.add(m);
      [[.5, .7, .6], [-.5, .5, -.55], [.1, .85, -.7]].forEach(function (b) { var br = new THREE.Mesh(new THREE.CylinderGeometry(.08, .2, h * .5, 8), mt); br.position.set(b[0] * .6, h * (b[1] - .5) * .9, b[2] * .5); br.rotation.z = -b[0] * .9; br.rotation.x = b[2] * .5; g.add(br); var kn = new THREE.Mesh(new THREE.SphereGeometry(.14, 8, 6), mt); kn.position.set(br.position.x + b[0] * .35, br.position.y + h * .22, br.position.z + b[2] * .15); g.add(kn) });
    } else if (SCN === 'magic') {                          // 수정: 육각 기둥 + 뾰족한 끝
      m = new THREE.Mesh(new THREE.CylinderGeometry(.42, .5, h * .78, 6), mt); m.position.y = -h * .11; g.add(m);
      var tp = new THREE.Mesh(new THREE.ConeGeometry(.42, h * .3, 6), mt); tp.position.y = h * .43; g.add(tp);
    } else { m = new THREE.Mesh(new THREE.CylinderGeometry(rb * .83, rb, h, 16), mt); g.add(m) }
    return g;
  }

  /* 16. 기둥 순서: 낮은 기둥부터 높은 기둥 순서로 만진다 */
  /* 기둥 순서 장치: 기둥 4개를 앞쪽 부채꼴에 넓게 벌려 세워 처음부터 한눈에 보이게 한다 */
  function pspot(list, i) {
    var base = [-62, -21, 21, 62][i], t, a, d, x, z, ok, q;
    for (t = 0; t < 60; t++) {
      a = (base + (Math.random() - .5) * 20) * Math.PI / 180; d = (2.0 + Math.random() * 1.8) * K; x = d * Math.sin(a); z = -d * Math.cos(a); ok = true;
      if (Math.hypot(x, z + 3.4 * K) < 1.4 * K) ok = false;
      if (ok && Math.hypot(x - orc.pos.x, z - orc.pos.z) < 3) ok = false;
      if (ok && clue0 && Math.hypot(x - clue0.x, z - clue0.z) < 3) ok = false;
      for (q = 0; q < list.length && ok; q++)if (Math.hypot(x - list[q].x, z - list[q].z) < 4.5) ok = false;
      if (ok) return { x: x, z: z };
    }
    return rspot(list, 6);
  }
  ND.pillars = function (col) {
    var grp = new THREE.Group(), sp = [], Pl = [], FP = KS > 1 ? 1.5 : 1, hs = [1.1, 1.8, 2.5, 3.2].map(function (v) { return v * FP }).sort(function () { return Math.random() - .5 }), i, idx = 0, done = false, cool = 0;
    for (i = 0; i < 4; i++) {
      var s = pspot(sp, i); sp.push(s); var h = hs[i];
      var cm = new THREE.MeshStandardMaterial({ color: pillarColor(), emissive: 0x6a5520, emissiveIntensity: .6, roughness: .6 });
      var pm = pillarModel(h, .85 * FP, cm); pm.position.set(s.x, h / 2, s.z); grp.add(pm);
      var bz = new THREE.Mesh(new THREE.CylinderGeometry(.16, .16, 9, 10, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .28, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); bz.position.set(s.x, 4.5, s.z); grp.add(bz);
      var gr = new THREE.Mesh(new THREE.RingGeometry(1.1 * FP, 1.4 * FP, 32), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .8, side: THREE.DoubleSide })); gr.rotation.x = -Math.PI / 2; gr.position.set(s.x, .04, s.z); grp.add(gr);
      var cap = new THREE.Mesh(new THREE.CylinderGeometry(.58 * FP, .58 * FP, .12, 16), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: .6 })); cap.position.set(s.x, h + .06, s.z); grp.add(cap);
      Pl.push({ x: s.x, z: s.z, h: h, cm: cm, on: false });
    }
    var order = Pl.slice().sort(function (a, b) { return a.h - b.h });
    function reset() { Pl.forEach(function (q) { q.on = false }); idx = 0 }
    return ndAdd('pillars', grp, {
      pads: Pl, dbg: function () { return { order: order.map(function (q) { return [q.x, q.z] }), idx: idx } },
      hint: function () { return '🏛️ 기둥 ' + idx + '/4 — 가장 낮은 기둥부터 높이 순서대로 만지세요' },
      update: function (t, dt, p) {
        Pl.forEach(function (q) { q.cm.emissive.setHex(q.on ? 0x2a8a4a : 0x6a5520) });
        if (done || t < cool) return;
        Pl.forEach(function (q) {
          if (!q.on && Math.hypot(p.x - q.x, p.z - q.z) < 1.2 * FP && jy < 1.2) {
            cool = t + .8;
            if (q === order[idx]) { q.on = true; idx++; SFX('ring'); if (idx >= 4) { done = true; setTimeout(function () { completeDev('🏛️ 기둥을 순서대로 모두 열었어요!') }, 400) } else { toast('🏛️ 좋아요! 다음으로 낮은 기둥', 1.4); updateChip(true) } }
            else { toast('❌ 더 낮은 기둥이 남아 있어요! 처음부터', 2); reset(); updateChip(true) }
          }
        });
      }
    });
  };

  /* 17. 작은 수부터: 발판의 수를 작은 것부터 큰 순서로 밟는다 */
  ND.ascend = function (col) {
    var grp = new THREE.Group(), sp = [], P = [], i, idx = 0, done = false, cool = 0, vals = [], all = [-9, -7, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12];
    while (vals.length < 3) { var v = all[Math.floor(Math.random() * all.length)]; if (vals.indexOf(v) < 0) vals.push(v) }
    var dv = [-4.5, -2.5, -0.5, 0.5, 1.5, 3.5, 6.5][Math.floor(Math.random() * 7)]; if (vals.indexOf(dv) < 0) vals.push(dv); else vals.push(vals[0] + .5);
    vals.sort(function () { return Math.random() - .5 });
    for (i = 0; i < 4; i++) { var s = rspot(sp, 6); sp.push(s); var m = ndPad(grp, s, 0x88ccff, String(vals[i]).replace('-', '−')); P.push({ x: s.x, z: s.z, m: m, v: vals[i], on: false }) }
    var ord = P.slice().sort(function (a, b) { return a.v - b.v });
    function reset() { P.forEach(function (q) { q.on = false }); idx = 0 }
    return ndAdd('ascend', grp, {
      pads: P, dbg: function () { return { order: ord.map(function (q) { return [q.x, q.z, q.v] }), idx: idx } },
      hint: function () { return '🔢 수 발판 ' + idx + '/4 — 가장 작은 수부터 큰 수 순서대로 밟으세요' },
      update: function (t, dt, p) {
        P.forEach(function (q) { q.m.color.setHex(q.on ? 0x6aff9a : 0x88ccff); q.m.opacity = q.on ? .8 : .4 });
        if (done || t < cool) return;
        P.forEach(function (q) {
          if (!q.on && Math.hypot(p.x - q.x, p.z - q.z) < 1.0 && jy < .6) {
            cool = t + .8;
            if (q === ord[idx]) { q.on = true; idx++; SFX('ring'); if (idx >= 4) { done = true; setTimeout(function () { completeDev('🔢 작은 수부터 차례로 밟았어요!') }, 400) } else { toast('🔢 좋아요! 다음으로 작은 수', 1.4); updateChip(true) } }
            else { toast('❌ 더 작은 수가 남아 있어요! 처음부터', 2); reset(); updateChip(true) }
          }
        });
      }
    });
  };

  /* 18. 공전: 빙글빙글 도는 빛 구슬 4개를 붙잡는다 */
  ND.orbit = function (col) {
    var grp = new THREE.Group(), hub = rspot([], 1), O = [], i, got = 0, done = false;
    ndBound(hub, 8.5 * KS);
    grp.add(ndDisc(hub.x, hub.z, 2.1, 2.3, 0xffe27a, .35)); grp.add(ndDisc(hub.x, hub.z, 3.3, 3.5, 0xffe27a, .35)); grp.add(ndPole(hub.x, hub.z, 0xffe27a, 4, .4, .25));
    for (i = 0; i < 4; i++) { var o = ndOrb([0xff6a6a, 0x6ab0ff, 0x6aff9a, 0xffd24a][i], .3); grp.add(o); O.push({ g: o, a0: i * 1.57, R: i % 2 ? 3.4 : 2.2, w: (i % 2 ? -.7 : .9), got: false, x: 0, z: 0 }) }
    return ndAdd('orbit', grp, {
      keep: function () { return [[hub.x, hub.z, 4.6]] }, dbg: function () { return { hub: [hub.x, hub.z], o: O.map(function (q) { return [q.x, q.z, q.got] }) } },
      hint: function () { return '🪐 구슬 ' + got + '/4 — 돌고 있는 빛 구슬에 닿으면 붙잡아요!' },
      update: function (t, dt, p) {
        O.forEach(function (q) {
          if (q.got) return; var a = q.a0 + q.w * t; q.x = hub.x + q.R * Math.sin(a); q.z = hub.z + q.R * Math.cos(a); q.g.position.set(q.x, .9 + Math.sin(t * 3 + q.a0) * .12, q.z);
          if (Math.hypot(p.x - q.x, p.z - q.z) < 1.0 && jy < 1.5) { q.got = true; q.g.visible = false; got++; SFX('catch'); if (got >= 4) { if (!done) { done = true; completeDev('🪐 빛 구슬을 모두 붙잡았어요!') } } else { toast('🪐 ' + got + '/4', 1.2); updateChip(true) } }
        });
      }
    });
  };

  /* 19. 두더지: 번쩍이는 기둥을 시간 안에 두드린다 (6번) */
  ND.whack = function (col) {
    var grp = new THREE.Group(), hub = rspot([], 1), W = [], i, act = -1, tAct = 0, hits = 0, done = false, nextAt = 1;
    ndBound(hub, 8 * KS);
    for (i = 0; i < 6; i++) {
      var a = i * Math.PI / 3, x = hub.x + 3.3 * Math.sin(a), z = hub.z + 3.3 * Math.cos(a);
      var mm = new THREE.MeshStandardMaterial({ color: pillarColor(), emissive: 0x222222, emissiveIntensity: .5, roughness: .6 });
      var pm = pillarModel(.6, .6, mm); pm.position.set(x, .3, z); grp.add(pm); W.push({ x: x, z: z, mm: mm, pm: pm });
    }
    return ndAdd('whack', grp, {
      keep: function () { return [[hub.x, hub.z, 5.2]] }, dbg: function () { return { act: act, w: W.map(function (q) { return [q.x, q.z] }), hits: hits } },
      hint: function () { return '🔨 ' + hits + '/6 — 빛나며 솟아오른 기둥에 얼른 닿으세요!' },
      update: function (t, dt, p) {
        if (done) return;
        if (act < 0 && t > nextAt) { var k; do { k = Math.floor(Math.random() * 6) } while (k === W.lastK); W.lastK = k; act = k; tAct = t }
        if (act >= 0 && t - tAct > 2.6) { act = -1; nextAt = t + .6 }
        W.forEach(function (q, k) { var on = k === act; q.mm.emissive.setHex(on ? 0xffc83a : 0x222222); q.pm.scale.y = on ? 2.6 + .2 * Math.sin(t * 10) : 1; q.pm.position.y = .3 * q.pm.scale.y });
        if (act >= 0 && Math.hypot(p.x - W[act].x, p.z - W[act].z) < 1.15 && jy < 1.2) { hits++; SFX('coin'); act = -1; nextAt = t + .5; if (hits >= 6) { done = true; completeDev('🔨 기둥을 모두 두드렸어요!') } else { toast('🔨 ' + hits + '/6', 1); updateChip(true) } }
      }
    });
  };

  /* 20. 안내자 따라가기: 안내자가 멈추지 않게 가까이서 따라간다 */
  ND.guide = function (col) {
    var grp = new THREE.Group(), WP = [], i, n = 0, done = false, sp = [];
    for (i = 0; i < 4; i++) { var s = rspot(sp, 5), tr = 0; while (i > 0 && tr++ < 80) { var dq = Math.hypot(s.x - WP[i - 1].x, s.z - WP[i - 1].z); if (dq <= 11 && dq >= 5) break; s = rspot(sp, 5) } sp.push(s); WP.push(s) }
    for (i = 1; i < WP.length; i++) { var a0 = WP[i - 1], b0 = WP[i], ln = new THREE.Mesh(new THREE.PlaneGeometry(Math.hypot(b0.x - a0.x, b0.z - a0.z), .5), new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: .22, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })); ln.rotation.order = 'YXZ'; ln.rotation.x = -Math.PI / 2; ln.rotation.y = -Math.atan2(b0.z - a0.z, b0.x - a0.x); ln.position.set((a0.x + b0.x) / 2, .05, (a0.z + b0.z) / 2); grp.add(ln) }
    var g = { x: WP[0].x, z: WP[0].z }, tgt = 1, o = ndOrb(0xffe27a, .35); grp.add(o);
    WP.forEach(function (q, k) { if (k > 0) { grp.add(ndDisc(q.x, q.z, .5, .8, 0xffe27a, .35)) } });
    return ndAdd('guide', grp, {
      pads: WP.slice(1), dbg: function () { return { g: [g.x, g.z], tgt: tgt } },
      hint: function () { return '🏮 안내자 ' + n + '/3 — 노란 빛 안내자를 따라가세요. 너무 멀어지면 기다려 줘요' },
      update: function (t, dt, p) {
        if (done) return; var d = Math.hypot(p.x - g.x, p.z - g.z), near = d < 14, w = WP[tgt], dx = w.x - g.x, dz = w.z - g.z, dd = Math.hypot(dx, dz);
        if (near) { var sp2 = Math.min((d < 3 ? 2.2 : 4.2) * dt, dd); g.x += dx / (dd || 1) * sp2; g.z += dz / (dd || 1) * sp2 }
        if (dd < .6) { n++; SFX('chime'); tgt++; if (tgt >= WP.length) { done = true; completeDev('🏮 안내자를 끝까지 따라갔어요!'); return } updateChip(true) }
        o.position.set(g.x, 1.1 + Math.sin(t * 3) * .15, g.z); o.children[1].material.opacity = near ? .3 : .08 + .08 * Math.sin(t * 6);
      }
    });
  };

  /* ---------- 사다리 장치: 땅을 파면 사다리가 나온다 → 줍는다 → 높은 탑에 세운다 → 타고 올라가 문제를 찾는다 ---------- */
  function mkLadder(col) {
    var g = new THREE.Group(), H = 3.3, W = .5, lab = isTech();
    var wood = lab ? mat(0xa8bad4, { metalness: .7, roughness: .35, emissive: 0x1a4a7a, emissiveIntensity: .55 }) : mat(0xa87432, { roughness: .7, emissive: 0x3a2208, emissiveIntensity: .5 });
    [-1, 1].forEach(function (sd) { var r = new THREE.Mesh(new THREE.BoxGeometry(.09, H, .09), wood); r.position.set(sd * W / 2, H / 2, 0); g.add(r) });
    for (var y = .3; y < H - .1; y += .36) { var rg = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, W, 8), wood); rg.rotation.z = Math.PI / 2; rg.position.set(0, y, 0); g.add(rg) }
    var halo = new THREE.Mesh(new THREE.BoxGeometry(W + .5, H + .3, .5), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .1, blending: THREE.AdditiveBlending, depthWrite: false })); halo.position.y = H / 2; g.add(halo);
    g.userData.halo = halo; g.rotation.order = 'YXZ';
    return g;
  }

  /* ---------- 새 장치 2종 ---------- */
  var clue0 = null, devDeg = 0;
  function rspot(list, sep) {
    var t, x, z, q, ok;
    for (t = 0; t < 120; t++) {
      var a = Math.random() * 6.283, d = (2.6 + Math.random() * 4.3) * K; x = d * Math.sin(a); z = -d * Math.cos(a); ok = true;
      if (Math.hypot(x, z + 3.4 * K) < 2.8 * K) ok = false;
      if (ok && Math.hypot(x - orc.pos.x, z - orc.pos.z) < 3) ok = false;
      if (ok && clue0 && Math.hypot(x - clue0.x, z - clue0.z) < 3) ok = false;
      if (ok && Math.hypot(x, z - 4.4 * K) < 3) ok = false;
      for (q = 0; q < list.length && ok; q++)if (Math.hypot(x - list[q].x, z - list[q].z) < sep) ok = false;
      if (ok) return { x: x, z: z };
    }
    return { x: (Math.random() - .5) * 8, z: (Math.random() - .5) * 8 };
  }
  function buildWisp(col) {
    var grp = new THREE.Group(), got = 0, pos = rspot([], 1), lastT = 0;
    var g = new THREE.Group();
    var core = new THREE.Mesh(new THREE.IcosahedronGeometry(.3, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: col, emissiveIntensity: 1.4, roughness: .2 })); g.add(core);
    var ha = new THREE.Mesh(new THREE.SphereGeometry(.75, 16, 12), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .3, blending: THREE.AdditiveBlending, depthWrite: false })); g.add(ha);
    var tr = new THREE.Mesh(new THREE.TorusGeometry(.5, .03, 6, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .7 })); g.add(tr);
    var sh = new THREE.Mesh(new THREE.CircleGeometry(.4, 16), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .25, depthWrite: false })); sh.rotation.x = -Math.PI / 2;
    grp.add(g); grp.add(sh); world.add(grp);
    return {
      type: 'wisp', wpos: pos, grp: grp, hide: function () { grp.visible = false },
      hint: function () { return '✨ 빛의 정령 ' + got + '/3 — 도망가요! 쫓아가서 붙잡으세요' },
      update: function (t, dt, p) {
        var dx = pos.x - p.x, dz = pos.z - p.z, d = Math.hypot(dx, dz) || 1;
        if (d < 6) { var sp = (d < 3 ? 4.6 : 3.6) * dt, sd = Math.sin(t * .7) > 0 ? 1 : -1; pos.x += (dx / d - dz / d * .7 * sd) * sp; pos.z += (dz / d + dx / d * .7 * sd) * sp }
        var rr = Math.hypot(pos.x, pos.z), RB = 7.2 * K; if (rr > RB) { pos.x *= RB / rr; pos.z *= RB / rr }
        var pd = Math.hypot(pos.x, pos.z + 3.4 * K), PR = 1.6 * K; if (pd < PR && pd > 0) { pos.x = pos.x / pd * PR; pos.z = (pos.z + 3.4 * K) / pd * PR - 3.4 * K }
        for (var i = 0; i < obs.length; i++) { var o = obs[i], ox = pos.x - o.x, oz = pos.z - o.z, od = Math.hypot(ox, oz), R = o.r + .4; if (od < R && od > 0) { pos.x = o.x + ox / od * R; pos.z = o.z + oz / od * R } }
        g.position.set(pos.x, 1.1 + Math.sin(t * 3) * .18, pos.z); sh.position.set(pos.x, .03, pos.z);
        core.rotation.y = t * 3; tr.rotation.x = t * 2; tr.rotation.y = t * 1.3; ha.material.opacity = .25 + .1 * Math.sin(t * 6);
        if (d < 1.15 && jy < 1.4 && t - lastT > .6) {
          lastT = t; got++; SFX('catch');
          if (got >= 3) completeDev('✨ 빛의 정령을 모두 붙잡았어요!');
          else { toast('✨ 붙잡았어요! ' + got + '/3', 1.8); var np = rspot([{ x: p.x, z: p.z }], 8); pos.x = np.x; pos.z = np.z; updateChip(true) }
        }
      }
    };
  }
  function buildRelay(col) {
    var grp = new THREE.Group(), rings = [], sp = [], i, lit0 = -1, fail = 0;
    for (i = 0; i < 4; i++) {
      var s2 = rspot(sp, 6.5); sp.push(s2);
      var m = new THREE.MeshBasicMaterial({ color: 0x667788, transparent: true, opacity: .7, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
      var rg = new THREE.Mesh(new THREE.RingGeometry(.7, 1.15, 36), m); rg.rotation.x = -Math.PI / 2; rg.position.set(s2.x, .04, s2.z); grp.add(rg);
      var pm = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .12, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      var pl = new THREE.Mesh(new THREE.CylinderGeometry(.9, .9, 3.4, 20, 1, true), pm); pl.position.set(s2.x, 1.7, s2.z); grp.add(pl);
      rings.push({ x: s2.x, z: s2.z, on: false, m: m, pm: pm });
    }
    world.add(grp);
    function reset() { rings.forEach(function (r) { r.on = false }); lit0 = -1 }
    return {
      type: 'relay', rings: rings, grp: grp, hide: function () { grp.visible = false },
      hint: function () { var n = rings.filter(function (r) { return r.on }).length; return '⚡ 빛 고리 ' + n + '/4 — ' + (lit0 < 0 ? '아무 고리나 밟아 시작!' : '시간 안에 나머지도 밟으세요!') },
      update: function (t, dt, p) {
        rings.forEach(function (r) {
          if (!r.on && Math.hypot(p.x - r.x, p.z - r.z) < 1.2 && jy < .6) {
            r.on = true; SFX('ring'); if (lit0 < 0) lit0 = t; updateChip(true);
            var n = rings.filter(function (q) { return q.on }).length; if (n >= 4) setTimeout(function () { completeDev('⚡ 모든 고리가 켜졌어요!') }, 500)
          }
        });
        var n2 = rings.filter(function (q) { return q.on }).length;
        if (lit0 >= 0 && n2 < 4 && t - lit0 > 16) { reset(); toast('⏱ 시간 초과! 다시 도전하세요', 2); updateChip(true) }
        var left = lit0 >= 0 ? Math.max(0, 16 - (t - lit0)) : 16;
        rings.forEach(function (r, i) {
          var pu = .5 + .5 * Math.sin(t * 4 + i);
          r.m.color.setHex(r.on ? 0xffe27a : (lit0 >= 0 ? (left < 5 ? 0xff6a6a : 0x88ccff) : 0x667788)); r.m.opacity = r.on ? .95 : .55 + .2 * pu;
          r.pm.opacity = r.on ? .3 : .1 + .05 * pu
        });
      }
    };
  }
  /* ---------- 시나리오 전용 장치 3종 ---------- */
  function buildSequence(col) {
    var grp = new THREE.Group(), pads = [], cols = [0xff4a4a, 0x4a8aff, 0x4aff7a, 0xffd24a], sp = [], i;
    for (i = 0; i < 4; i++) {
      var s = rspot(sp, 6); sp.push(s);
      var m = new THREE.MeshBasicMaterial({ color: cols[i], transparent: true, opacity: .35, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
      var rg = new THREE.Mesh(new THREE.CircleGeometry(1.1, 32), m); rg.rotation.x = -Math.PI / 2; rg.position.set(s.x, .04, s.z); grp.add(rg);
      var pm = new THREE.MeshBasicMaterial({ color: cols[i], transparent: true, opacity: .08, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      var pl = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 4, 18, 1, true), pm); pl.position.set(s.x, 2, s.z); grp.add(pl);
      pads.push({ x: s.x, z: s.z, m: m, pm: pm, lit: 0, c: cols[i] });
    }
    world.add(grp);
    var onK = -1, seq = [], idx = 0, showAt = 2.5, showI = -1, showT = 0, cool = 0, done = false, names = ['빨강', '파랑', '초록', '노랑'];
    function newSeq() { seq = []; var last = -1; for (var k = 0; k < 3; k++) { var n; do { n = Math.floor(Math.random() * 4) } while (n === last); seq.push(n); last = n } idx = 0 }
    newSeq();
    function startShow(t) { showI = 0; showT = t; idx = 0 }
    return {
      type: 'sequence', dbg: function () { return [idx, showI, cool, showAt] }, pads: pads, seq: function () { return seq }, grp: grp, hide: function () { grp.visible = false },
      hint: function () { return showI >= 0 ? '👀 빛나는 순서를 잘 기억하세요!' : '🎵 순서대로 발판을 밟으세요 (' + idx + '/3) — 안 보이면 잠시 기다리면 다시 보여 줘요' },
      update: function (t, dt, p) {
        if (showAt > 0 && t > showAt && showI < 0) { showAt = -1; startShow(t) }
        if (showI >= 0) {
          var e = t - showT, st = Math.floor(e / .9);
          if (st >= seq.length) { showI = -1; idx = 0; updateChip(true) }
          else showI = st;
          pads.forEach(function (q, k) { q.lit = (showI >= 0 && seq[showI] === k && ((e % .9) < .65)) ? 1 : 0 })
        }
        else {
          pads.forEach(function (q) { if (q.lit > 0) q.lit = Math.max(0, q.lit - dt * 1.6) });
          var ck = -1; for (var k = 0; k < 4; k++) { if (Math.hypot(p.x - pads[k].x, p.z - pads[k].z) < 1.0 && jy < .6) { ck = k; break } }
          if (ck !== onK) {
            onK = ck;
            if (ck >= 0 && t > cool) {
              var q = pads[ck]; cool = t + .4; q.lit = 1;
              if (ck === seq[idx]) { SFX('note', { i: idx }); idx++; if (idx >= seq.length) { done = true; setTimeout(function () { completeDev('🎵 순서를 정확히 기억했어요!') }, 500) } else updateChip(true) }
              else { idx = 0; toast('❌ 순서가 틀렸어요! 다시 보여 줄게요', 2); showAt = t + 1.6; showI = -1; updateChip(true) }
            }
          }
        }
        pads.forEach(function (q) { var on = q.lit > 0; q.m.opacity = .3 + .65 * Math.min(1, q.lit); q.pm.opacity = .06 + .3 * Math.min(1, q.lit) })
      }
    };
  }
  function buildCoinrun(col) {
    var grp = new THREE.Group(), coins = [], hz = [], sp = [], i, got = 0;
    for (i = 0; i < 5; i++) {
      var s = rspot(sp, 4.2); sp.push(s);
      var cg = new THREE.Group();
      var c = new THREE.Mesh(new THREE.CylinderGeometry(.42, .42, .1, 20), glowMat(0xffd23a, .9)); c.rotation.x = Math.PI / 2; cg.add(c);
      var h2 = new THREE.Mesh(new THREE.SphereGeometry(.85, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffd23a, transparent: true, opacity: .18, blending: THREE.AdditiveBlending, depthWrite: false })); cg.add(h2);
      var bm = new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, 6, 6, 1, true), new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: .35, blending: THREE.AdditiveBlending, depthWrite: false })); bm.position.y = 2.7; cg.add(bm);
      cg.position.set(s.x, 1.0, s.z); grp.add(cg); coins.push({ g: cg, c: c, x: s.x, z: s.z, got: false });
    }
    for (i = 0; i < 3; i++) {
      var m = new THREE.Group(); var b = new THREE.Mesh(new THREE.IcosahedronGeometry(.5, 0), mat(0xff3a4a, { emissive: 0xff1a2a, emissiveIntensity: .9, flatShading: true })); m.add(b);
      var ha = new THREE.Mesh(new THREE.SphereGeometry(.95, 12, 10), new THREE.MeshBasicMaterial({ color: 0xff3a4a, transparent: true, opacity: .2, blending: THREE.AdditiveBlending, depthWrite: false })); m.add(ha);
      grp.add(m); hz.push({ m: m, b: b, a0: Math.random() * 6.28, R: (2.8 + i * 1.9) * K, sp: (i % 2 ? -1 : 1) * (.34 + i * .07), x: 0, z: 0 });
    }
    world.add(grp); var hitT = 0;
    return {
      type: 'coinrun', coins: coins, grp: grp, hide: function () { grp.visible = false },
      hint: function () { return '🪙 금화 ' + got + '/5 — 빨간 위험체를 피하세요! (닿으면 처음부터)' },
      update: function (t, dt, p) {
        hz.forEach(function (h) {
          var a = h.a0 + h.sp * t; h.x = h.R * Math.sin(a); h.z = -h.R * Math.cos(a) * .9 - 1.2 * K; h.m.position.set(h.x, .9 + Math.sin(t * 3 + h.a0) * .15, h.z); h.b.rotation.x = t * 2; h.b.rotation.y = t * 1.5;
          if (t > hitT && jy < 1.0 && Math.hypot(p.x - h.x, p.z - h.z) < 1.15) {
            hitT = t + 1.2;
            if (got > 0) { got = 0; coins.forEach(function (c) { c.got = false; c.g.visible = true }); toast('💥 위험체에 닿았어요! 금화가 흩어졌어요', 2.2) } else toast('💥 조심하세요!', 1.4); updateChip(true);
            var dx = p.x - h.x, dz = p.z - h.z, d = Math.hypot(dx, dz) || 1; p.x += dx / d * 1.5; p.z += dz / d * 1.5
          }
        });
        coins.forEach(function (c, i) {
          if (c.got) return; c.c.rotation.z = t * 3; c.g.position.y = 1 + Math.sin(t * 3 + i) * .1;
          if (Math.hypot(p.x - c.x, p.z - c.z) < 1.2 && jy < 1.6) {
            c.got = true; c.g.visible = false; got++; SFX('coin');
            if (got >= 5) completeDev('🪙 금화 5개를 모두 모았어요!'); else { toast('🪙 ' + got + '/5', 1.2); updateChip(true) }
          }
        });
      }
    };
  }
  function buildCharge(col) {
    var grp = new THREE.Group(), done = 0, cur = null, pad, prog = 0, last = null;
    var rg = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.5, 40), new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: .85, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })); rg.rotation.x = -Math.PI / 2; rg.position.y = .05; grp.add(rg);
    var fill = new THREE.Mesh(new THREE.CircleGeometry(1.1, 32), new THREE.MeshBasicMaterial({ color: 0x6aff9a, transparent: true, opacity: .5, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })); fill.rotation.x = -Math.PI / 2; fill.position.y = .06; grp.add(fill);
    var bm = new THREE.Mesh(new THREE.CylinderGeometry(.9, 1.1, 5, 18, 1, true), new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: .22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); bm.position.y = 2.5; grp.add(bm);
    world.add(grp);
    function move(avoid) { var l = avoid ? [avoid] : []; pad = rspot(l, 9); rg.position.x = pad.x; rg.position.z = pad.z; fill.position.x = pad.x; fill.position.z = pad.z; bm.position.x = pad.x; bm.position.z = pad.z; prog = 0 }
    move(null);
    return {
      type: 'charge', padf: function () { return [pad.x, pad.z] }, grp: grp, hide: function () { grp.visible = false },
      hint: function () { return '🔋 충전 ' + done + '/3 — 빛나는 원 위에 서서 게이지가 찰 때까지 기다리세요' },
      update: function (t, dt, p) {
        var on = Math.hypot(p.x - pad.x, p.z - pad.z) < 1.3 && jy < .8;
        prog = on ? Math.min(1, prog + dt / 3) : Math.max(0, prog - dt * .6);
        fill.scale.setScalar(Math.max(.01, prog)); fill.material.color.setHex(prog > .66 ? 0x6aff9a : (prog > .33 ? 0xffe27a : 0xffa24a));
        rg.rotation.z = t * .8; bm.material.opacity = .15 + .25 * prog + .05 * Math.sin(t * 4);
        if (prog >= 1) { done++; SFX('charge'); if (done >= 3) { completeDev('🔋 충전이 모두 끝났어요!') } else { toast('🔋 충전 완료! 다음 장소로 이동하세요 ' + done + '/3', 2.2); move({ x: pad.x, z: pad.z }); updateChip(true) } }
      }
    };
  }
  function buildLadder(col) {
    var tx = orc.pos.x, tz = orc.pos.z, TR = 1.35, TOP = 3.0, H = 3.3, lab = isTech();
    var grp = new THREE.Group();
    var tw = new THREE.Mesh(new THREE.CylinderGeometry(TR, TR + .15, TOP, 28), lab ? mat(0x2a3050, { metalness: .5, roughness: .5, emissive: 0x0a1230, emissiveIntensity: .6 }) : mat(0x8a7350, { roughness: .9 })); tw.position.set(tx, TOP / 2, tz); grp.add(tw);
    var tp = new THREE.Mesh(new THREE.CylinderGeometry(TR - .05, TR - .05, .08, 28), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: .5, roughness: .4 })); tp.position.set(tx, TOP + .03, tz); grp.add(tp);
    var tr = new THREE.Mesh(new THREE.TorusGeometry(TR, .05, 8, 40), new THREE.MeshBasicMaterial({ color: col })); tr.rotation.x = Math.PI / 2; tr.position.set(tx, TOP + .06, tz); grp.add(tr);
    var mk = new THREE.Mesh(new THREE.RingGeometry(TR + .45, TR + .7, 40), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })); mk.rotation.x = -Math.PI / 2; mk.position.set(tx, .04, tz); grp.add(mk);
    var mb = beam(col); mb.position.set(tx, 3.1, tz); mb.material.opacity = 0; grp.add(mb);
    var hl = glowRing(col); hl.visible = false; grp.add(hl); var hb = beam(col); hb.visible = false; grp.add(hb);
    var L = mkLadder(col); L.visible = false; grp.add(L);
    world.add(grp); plats.push({ x: tx, z: tz, r: TR, top: TOP });
    orc.group.position.y = TOP;                         // 문제 상자는 탑 꼭대기에 놓인다
    var d = { type: 'ladder', phase: 'dig', grp: grp }, spot = { x: 0, z: 0 }, rt = 0, lean = null, lt = 0, from = null, base = { x: 0, z: 0 }, dir = { x: 0, z: 1 };
    d.label = function () { return d.phase === 'pick' ? '🪜 사다리 줍기' : (d.phase === 'carry' ? '🪜 사다리 세우기' : (d.phase === 'ready' ? '🧗 올라가기' : null)) };
    d.hint = function () { return d.phase === 'rise' ? '🪜 사다리가 올라오고 있어요!' : (d.phase === 'pick' ? '🪜 사다리가 나왔어요! 가까이 가서 주워 보세요' : (d.phase === 'carry' ? '🗼 사다리를 들고 빛나는 높은 탑으로 가 보세요' : (d.phase === 'set' ? '🪜 사다리를 세우는 중…' : (d.phase === 'ready' ? '🧗 사다리 가까이에서 올라가기 버튼을 눌러요' : null)))) };
    d.dug = function () {
      d.phase = 'rise'; rt = 0; SFX(SCN === 'lab' ? 'ice' : 'dig'); spot = { x: clue.pos.x, z: clue.pos.z }; hideClue();
      L.visible = true; L.rotation.set(-Math.PI / 2, .7, 0); L.position.set(spot.x, -1.5, spot.z);
      hl.visible = true; hl.position.x = spot.x; hl.position.z = spot.z; hb.visible = true; hb.position.x = spot.x; hb.position.z = spot.z;
      toast(SCN === 'lab' ? (curIdx === 1 ? '🧊 얼음이 깨지며 무언가 올라와요!' : '✨ 장치가 작동하며 무언가 올라와요!') : '⛏ 땅속에서 무언가 올라와요!', 2.4); updateChip(true);
    };
    d.act = function () {
      if (d.phase === 'pick') { d.phase = 'carry'; SFX('pickup'); hl.visible = false; hb.visible = false; clue.pos.set(tx, 0, tz); toast('🪜 사다리를 얻었어요! 반짝이는 높은 탑으로 가져가세요', 4); updateChip(true); return true }
      if (d.phase === 'carry') {
        var p = av.position, dx = p.x - tx, dz = p.z - tz, l = Math.hypot(dx, dz) || 1; dir = { x: dx / l, z: dz / l };
        base = { x: tx + dir.x * (TR + .22), z: tz + dir.z * (TR + .22) };
        from = { x: L.position.x, y: L.position.y, z: L.position.z, ry: L.rotation.y, rx: L.rotation.x }; lt = 0; d.phase = 'set'; SFX('clank'); updateChip(true); return true
      }
      if (d.phase === 'ready') {
        var cp = av.position;
        busy = {
          t: 0, dur: 2.0, climb: d, done: function () {
            d.phase = 'top'; av.position.set(tx + dir.x * .95, 0, tz + dir.z * .95); jy = TOP; vy = 0; gnd = TOP;
            completeDev('📜 높은 곳에서 문제 상자를 찾았어요!');
          }
        };
        toast('🧗 사다리를 타고 올라가요!', 2); return true
      }
      return false;
    };
    d.climbStep = function (b, p) {
      var k = Math.min(1, b.t / b.dur), k1 = Math.min(1, k / .82), e = k1 * k1 * (3 - 2 * k1);
      var sx = base.x + dir.x * .75, sz = base.z + dir.z * .75, ex = tx + dir.x * (TR + .3), ez = tz + dir.z * (TR + .3);
      if (k < .82) { p.x = sx + (ex - sx) * e; p.z = sz + (ez - sz) * e; jy = (TOP + .1) * e }
      else { var q = (k - .82) / .18; p.x = ex + (tx + dir.x * .95 - ex) * q; p.z = ez + (tz + dir.z * .95 - ez) * q; jy = TOP + .1 - .1 * q }
      av.rotation.y = Math.atan2(-dir.x, -dir.z); vy = 0;
    };
    d.update = function (t, dt, p) {
      var pu = .5 + .5 * Math.sin(t * 3);
      if (d.phase === 'rise') {
        rt += dt; var k = Math.min(1, rt / 1.3), ee = 1 - Math.pow(1 - k, 3); L.position.y = -1.5 + 1.62 * ee;
        if (k >= 1) { d.phase = 'pick'; clue.pos.set(spot.x, 0, spot.z); toast('🪜 사다리가 나왔어요! 가까이 가서 주워 보세요', 4); updateChip(true) }
      } else if (d.phase === 'pick') {
        L.position.y = .12 + Math.sin(t * 3) * .04; hl.material.opacity = near ? .95 : .4 + .3 * pu; hl.scale.setScalar(near ? 1.15 + .1 * pu : 1); hb.material.opacity = .14 + .1 * pu;
      } else if (d.phase === 'carry') {
        L.position.set(p.x, jy + 1.75, p.z); L.rotation.set(-Math.PI / 2, av.rotation.y, 0);
        mk.material.opacity = .35 + .3 * pu; mb.material.opacity = .12 + .12 * pu;
      } else if (d.phase === 'set') {
        lt += dt; var k2 = Math.min(1, lt / .7), e2 = k2 * k2 * (3 - 2 * k2), tilt = Math.atan(.3 / (TOP + .3)), yaw = Math.atan2(dir.x, dir.z), dyaw = wrap(yaw - from.ry);
        L.position.set(from.x + (base.x - from.x) * e2, from.y + (0 - from.y) * e2, from.z + (base.z - from.z) * e2);
        L.rotation.set(from.rx + (-tilt - from.rx) * e2, from.ry + dyaw * e2, 0);
        mk.material.opacity *= .9; mb.material.opacity *= .9;
        if (k2 >= 1) { d.phase = 'ready'; mk.material.opacity = 0; mb.material.opacity = 0; clue.pos.set(base.x, 0, base.z); toast('✅ 사다리를 세웠어요! 올라가기 버튼을 눌러 보세요', 3.5); updateChip(true) }
      } else if (d.phase === 'ready') {
        L.userData.halo.material.opacity = .08 + .08 * pu;
      }
    };
    return d;
  }
  var shardEl = null;
  function buildShards(col) {
    var grp = new THREE.Group(), items = [], got = 0, k, base = Math.random() * 360;
    if (!shardEl) { shardEl = document.createElement('div'); shardEl.style.cssText = 'position:absolute;left:50%;bottom:22px;transform:translateX(-50%);z-index:5;pointer-events:none;display:flex;align-items:center;gap:10px;background:rgba(25,16,6,.78);color:#aeeaff;font-weight:900;font-size:20px;padding:6px 16px;border-radius:30px;border:2px solid #6af0ff'; shardEl.innerHTML = '<span class="sa" style="display:inline-block;font-size:30px;color:#6af0ff;transition:transform .12s">▲</span><span class="st2"></span>' }
    if (view && shardEl.parentNode !== view) view.appendChild(shardEl); shardEl.style.display = 'flex';
    for (k = 0; k < 3; k++) {
      var a = (base + k * 120 + (Math.random() - .5) * 36) * Math.PI / 180, r = (3.8 + Math.random() * 2.8) * K, x = r * Math.sin(a), z = -r * Math.cos(a);
      if (Math.hypot(x, z + 3.4 * K) < 3.6 * K) { a += Math.PI; x = r * Math.sin(a); z = -r * Math.cos(a) }
      var high = (k === 2), y = high ? .9 + 1.05 : .95;
      if (high) {
        var st = new THREE.Mesh(new THREE.CylinderGeometry(.8, .88, .9, 24), mat(0x8a7350, { roughness: .85 })); st.position.set(x, .45, z); grp.add(st);
        var tp = new THREE.Mesh(new THREE.CylinderGeometry(.74, .74, .05, 24), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: .55 })); tp.position.set(x, .92, z); grp.add(tp);
        plats.push({ x: x, z: z, r: .8, top: .9 });
      }
      var g = new THREE.Group();
      var cr = new THREE.Mesh(new THREE.OctahedronGeometry(.34), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: .9, roughness: .2, flatShading: true })); cr.scale.set(1.7, 2.6, 1.7); cr.material.emissiveIntensity = 1.6; g.add(cr);
      var ha = new THREE.Mesh(new THREE.SphereGeometry(1.1, 16, 12), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .28, blending: THREE.AdditiveBlending, depthWrite: false })); g.add(ha);
      var bm = new THREE.Mesh(new THREE.CylinderGeometry(.3, .45, 16, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0x9ff4ff, transparent: true, opacity: .5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); bm.position.y = 8 - y + .3; g.add(bm);
      var rg = new THREE.Mesh(new THREE.RingGeometry(.9, 1.3, 36), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .8, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })); rg.rotation.x = -Math.PI / 2; rg.position.y = -y + .06 + (k === 2 ? .9 : 0); g.add(rg);
      g.position.set(x, y, z); grp.add(g);
      items.push({ g: g, cr: cr, x: x, z: z, y: y, got: false, t: 0, ph: k * 2, rg: rg });
    }
    world.add(grp);
    return {
      type: 'shards', items: items, grp: grp, hide: function () { grp.visible = false; if (shardEl) shardEl.style.display = 'none' },
      hint: function () { return '🔷 빛 조각 ' + got + '/3 — 흩어진 조각을 모으세요' + (items[2].got ? '' : ' (높은 곳은 점프!)') },
      update: function (t, dt, p) {
        var bi = null, bd = 1e9;
        items.forEach(function (it) { if (!it.got) { var dd = Math.hypot(it.x - p.x, it.z - p.z); if (dd < bd) { bd = dd; bi = it } } });
        if (shardEl) {
          if (bi && !panel) {
            shardEl.style.display = 'flex'; var sn = Math.sin(camTh), cs2 = Math.cos(camTh), vx = bi.x - p.x, vz = bi.z - p.z, cr2 = -sn * vz + cs2 * vx, fw = -sn * vx - cs2 * vz;
            shardEl.querySelector('.sa').style.transform = 'rotate(' + Math.round(Math.atan2(cr2, fw) * 180 / Math.PI) + 'deg)';
            shardEl.querySelector('.st2').textContent = '🔷 ' + got + '/3 · ' + Math.round(bd / K * 2) + 'm' + ((bi === items[2]) ? ' · 높은 곳(점프!)' : '')
          }
          else shardEl.style.display = 'none'
        }
        items.forEach(function (it) {
          if (!it.got) it.rg.scale.setScalar(1 + .25 * Math.sin(t * 4 + it.ph));
          if (it.got) { if (it.t < 1) { it.t += dt * 3; it.g.scale.setScalar(Math.max(.001, 1 - it.t)); it.g.position.y = it.y + it.t * .8 } else it.g.visible = false; return }
          it.cr.rotation.y += dt * 2; it.g.position.y = it.y + Math.sin(t * 2.2 + it.ph) * .1;
          if (Math.hypot(p.x - it.x, p.z - it.z) < 1.25 && Math.abs(jy + .9 - it.y) < 1.4) {
            it.got = true; got++; SFX('shard');
            if (got >= 3) { if (shardEl) shardEl.style.display = 'none'; completeDev('✨ 빛 조각 3개를 모두 모았어요!') } else { toast('🔷 빛 조각 ' + got + '/3', 1.8); updateChip(true) }
          }
        });
      }
    };
  }
  function symTex(ch) { var c = document.createElement('canvas'); c.width = c.height = 128; var x = c.getContext('2d'); x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(0, 0, 128, 128); x.strokeStyle = 'rgba(255,255,255,.85)'; x.lineWidth = 6; x.strokeRect(6, 6, 116, 116); x.fillStyle = '#fff'; x.font = 'bold 84px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(ch, 64, 70); return new THREE.CanvasTexture(c) }
  function buildPlates(sg, col) {
    var grp = new THREE.Group(), a = sg * 128 * Math.PI / 180, cx = 5.6 * K * Math.sin(a), cz = -5.6 * K * Math.cos(a);
    var offs = [[-1, -1], [1, -1], [-1, 1], [1, 1]], cols = [0xff5a6a, 0x4aa8ff, 0x6aff9a, 0xffd23a], sym = ['▲', '●', '■', '★'];
    var pl = offs.map(function (o, i) {
      var m = new THREE.MeshStandardMaterial({ color: cols[i], emissive: cols[i], emissiveIntensity: .12, roughness: .4, map: symTex(sym[i]) });
      var mesh = new THREE.Mesh(new THREE.BoxGeometry(1.6, .12, 1.6), m); mesh.position.set(cx + o[0], .06, cz + o[1]); grp.add(mesh);
      return { m: m, x: cx + o[0], z: cz + o[1], lit: 0, col: cols[i], flash: 0 };
    });
    var ring = new THREE.Mesh(new THREE.RingGeometry(2.5, 2.62, 48), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .5, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.set(cx, .03, cz); grp.add(ring);
    world.add(grp);
    var phase = 'wait', seq = [], pos = 0, tm = 0, lastOn = -1, okT = 0;
    function newSeq() { seq = []; var pr = -1; while (seq.length < 3) { var q = Math.floor(Math.random() * 4); if (q !== pr) { seq.push(q); pr = q } } }
    newSeq();
    function startShow() { phase = 'show'; tm = 0; pos = 0 }
    return {
      type: 'plates', pl: pl, seqf: function () { return seq }, grp: grp, hide: function () { grp.visible = false },
      hint: function () { return phase === 'show' ? '👀 룬이 켜지는 순서를 잘 보세요!' : (phase === 'input' ? '🦶 같은 순서로 밟으세요 (' + pos + '/3)' : (phase === 'done' ? '✨ 성공!' : (phase === 'retry' ? '❌ 다시 잘 보세요' : '🔣 바닥의 룬 발판 가까이 가 보세요'))) },
      update: function (t, dt, p) {
        var near = Math.hypot(p.x - cx, p.z - cz) < 4.6;
        if (phase === 'wait' && near) { startShow(); updateChip(true) }
        if (phase === 'show') {
          tm += dt; seq.forEach(function (q, i) { if (tm > i * .9 + .2 && tm < i * .9 + .2 + .6) pl[q].lit = 1 });
          if (tm > seq.length * .9 + .5) { phase = 'input'; pos = 0; lastOn = -1; pl.forEach(function (q, i) { if (Math.abs(p.x - q.x) < .8 && Math.abs(p.z - q.z) < .8) lastOn = i }); updateChip(true) }
        } else if (phase === 'input') {
          var on = -1; pl.forEach(function (q, i) { if (Math.abs(p.x - q.x) < .8 && Math.abs(p.z - q.z) < .8 && jy <= gnd + .3) on = i });
          if (on !== lastOn && on >= 0) {
            if (on === seq[pos]) {
              SFX('note', { i: pos }); pl[on].lit = 1; pos++; updateChip(true);
              if (pos >= seq.length) { phase = 'done'; okT = 0; pl.forEach(function (q) { q.lit = 1 }) }
            }
            else { pl.forEach(function (q) { q.flash = .7 }); SFX('wrong'); toast('❌ 순서가 달라요! 다시 잘 보세요', 1.8); phase = 'retry'; tm = 0; updateChip(true) }
          }
          lastOn = on;
        } else if (phase === 'retry') { tm += dt; if (tm > 1.4) { startShow(); updateChip(true) } }
        else if (phase === 'done') { okT += dt; if (okT > .9) { phase = 'fin'; completeDev('✨ 룬이 응답했어요!') } }
        pl.forEach(function (q) {
          if (q.flash > 0) { q.flash -= dt; q.m.emissive.setHex(0xff2020); q.m.emissiveIntensity = 1.1 * Math.min(1, q.flash * 3) }
          else { q.m.emissive.setHex(q.col); q.lit = Math.max(0, q.lit - (phase === 'done' ? 0 : dt * 2.2)); q.m.emissiveIntensity = .12 + q.lit * 1.4 }
        });
      }
    };
  }
  function roomList() { return TH[SCN] ? TH[SCN].list : (SCN === 'lab' && typeof ROOMS_LAB !== 'undefined' ? ROOMS_LAB : ROOMS) }
  var LABMAP = { dig: 'plates', ladder: 'jump', shards: 'dig', plates: 'shards', jump: 'ladder' };
  function addTarget(R) {
    var deg = (typeof opts.glyphDeg === 'number') ? opts.glyphDeg : R.gdeg;
    var idx = Math.min(curIdx, 3);
    orc = TH[SCN] ? buildOracleTh(idx) : ((SCN === 'lab' && typeof buildOracleLab === 'function') ? buildOracleLab(idx) : buildOracle(idx)); place(orc.group, deg, 6.3 * K, 0); world.add(orc.group);
    orc.pos = new THREE.Vector3(); orc.group.getWorldPosition(orc.pos); orc.group.visible = false; orc.group.scale.setScalar(.01);
    var cdeg = deg + ((deg > 0) ? -125 : 125); if (cdeg > 180) cdeg -= 360; if (cdeg < -180) cdeg += 360;
    clue = TH[SCN] ? buildClueTh(idx) : ((SCN === 'lab' && typeof buildClueLab === 'function') ? buildClueLab(idx) : buildClue(idx)); place(clue.group, cdeg, 5.9 * K, 0); world.add(clue.group);
    clue.pos = new THREE.Vector3(); clue.group.getWorldPosition(clue.pos);
    clue0 = clue.pos.clone(); devDeg = deg; opts._d2done = 0;
    startDevice(opts.dev || 'dig', deg, clue.col);
    buildObstacles(deg);
    stage = 'clue'; orcRise = -1; burst = null; gift3d = null; use3d = null;
    target = { deg: deg * Math.PI / 180, solved: false, objs: [orc.hit] };
    av = makeAvatar(colOf(opts.me && opts.me.id) || 0x2b6fd6, null); av.position.set(0, 0, 4.4 * K); av.rotation.y = Math.PI; world.add(av);
    camTh = 0; camP = .28; avOn = true; endJoy(); lookId = null; hintHide = 0; if (hintLbl) { hintLbl.style.opacity = '1'; clearTimeout(hintT2); hintT2 = setTimeout(function () { if (hintLbl) { hintLbl.style.opacity = '0'; hintHide = 1 } }, 7000) } near = false; cine = null; busy = null; vy = 0; jy = 0; gnd = 0; remotes = {};
    camera.position.set(0, 2.6, 4.4 * K + 4.4);
    var sv = opts.variant || 0, dv = opts.dev || 'dig';
    var first = function () {
      var sl = useLine(dv);
      if (dv !== 'dig' && DEV_TXT[dv]) toast(sl + devTxt(dv, ''), 9);
      else toast(sl + (opts.again ? pickV(ST().again[idx], sv) : pickV(ST().enter[idx], sv)), opts.again ? 4.5 : 8);
    };
    var dd = DEVINFO[dv];
    if (opts.variant === 0 && !opts.again) { bag = []; }
    if (dd) bagAdd(dd.n);
    (opts.arrive || []).forEach(logPush); if (opts.quest) logPush('🧭 ' + opts.quest);
    ensureLogBtn(); drawBag(null);
    openMission({ arrive: opts.again ? [] : (opts.arrive || []), quest: opts.again ? '' : opts.quest, dv: dv, title: opts.again ? '🧩 다음 문제를 얻으러 가요' : null, after: function () { openUse(dv, first) } });
  }

  /* ---------- 장애물: 시나리오마다 모양·배치·움직임이 다르다 ---------- */
  var obs = [], lobbyOn = false, lobbyPads = [];
  function buildObstacles(deg) {
    obs = []; rideO = null; try { if (window.Sfx) Sfx.humStop() } catch (e) { } var lab = SCN === 'lab', grp = new THREE.Group(), sg = deg > 0 ? 1 : -1, thm = TH[SCN];
    if (dev && dev.type === 'pillars') { world.add(grp); obs.grp = grp; return }   // 기둥 순서 장치: 비슷하게 생긴 장애물 기둥을 두지 않는다
    var keep = [[0, 4.4 * K, 3.2], [0, -3.4 * K, 1.35 * K + 1.8], [orc.pos.x, orc.pos.z, 4], [clue.pos.x, clue.pos.z, 3.4]];
    if (dev && dev.type === 'plates') { var pa = sg * 128 * Math.PI / 180; keep.push([5.6 * K * Math.sin(pa), -5.6 * K * Math.cos(pa), 4.2]) }
    plats.forEach(function (P) { keep.push([P.x, P.z, P.r + 2.2]) });
    if (dev && dev.items) dev.items.forEach(function (it) { keep.push([it.x, it.z, 2.2]) });
    if (star) keep.push([star.x, star.z, 2.5]);
    if (dev && dev.keep) dev.keep().forEach(function (k) { keep.push(k) });
    if (dev) { [dev.pads, dev.rings, dev.coins].forEach(function (L) { if (L) L.forEach(function (q) { keep.push([q.x, q.z, 2.2]) }) }); if (dev.padf) { var pf = dev.padf(); keep.push([pf[0], pf[1], 2.6]) } }
    var placed = [];
    function spot(r, minR, maxR, tries) {
      for (var t = 0; t < (tries || 60); t++) {
        var a = Math.random() * Math.PI * 2, d = (minR + Math.random() * (maxR - minR)) * K, x = d * Math.sin(a), z = -d * Math.cos(a), ok = true, q;
        for (q = 0; q < keep.length && ok; q++)if (Math.hypot(x - keep[q][0], z - keep[q][1]) < keep[q][2] + r) ok = false;
        for (q = 0; q < placed.length && ok; q++)if (Math.hypot(x - placed[q][0], z - placed[q][1]) < placed[q][2] + r + 1.4) ok = false;
        if (ok) { placed.push([x, z, r]); return { x: x, z: z } }
      }
      return null;
    }
    var i, p;
    if (thm && thm.obs) { thm.obs(grp, spot, function (o) { obs.push(o) }, K) }
    else if (!lab) {
      /* 피라미드: 돌기둥 6개 + 바위 5개(바위는 점프로 넘을 수 있다) + 흔들리는 모래 가시 없음 */
      for (i = 0; i < 6; i++) {
        p = spot(.7, 2.6, 6.9); if (!p) continue;
        var pl = new THREE.Mesh(new THREE.CylinderGeometry(.42, .52, 2.6, 10), mat(0xc9a86a, { roughness: .9 })); pl.position.set(p.x, 1.3, p.z); grp.add(pl);
        var cap = new THREE.Mesh(new THREE.BoxGeometry(1.1, .22, 1.1), mat(0xb08c4e, { roughness: .9 })); cap.position.set(p.x, 2.7, p.z); cap.rotation.y = Math.random(); grp.add(cap);
        obs.push({ x: p.x, z: p.z, r: .75, h: 9 })
      }
      for (i = 0; i < 5; i++) {
        p = spot(.8, 2.4, 7); if (!p) continue;
        var bo = new THREE.Mesh(new THREE.DodecahedronGeometry(.62, 0), mat(0x9a7a48, { roughness: .95, flatShading: true })); bo.position.set(p.x, .4, p.z); bo.scale.set(1.15, .75, 1); bo.rotation.y = Math.random() * 6; grp.add(bo);
        obs.push({ x: p.x, z: p.z, r: .78, h: .62 })
      }
    } else {
      /* 연구실: 반응 탱크 4개 + 낮은 서버 랙 4개 + 순찰 드론 2대(닿으면 밀려난다) */
      for (i = 0; i < 4; i++) {
        p = spot(.95, 2.8, 6.9); if (!p) continue;
        var tk = new THREE.Mesh(new THREE.CylinderGeometry(.8, .8, 2.2, 16), mat(0x2a3a5a, { metalness: .6, roughness: .35, emissive: 0x0a2a4a, emissiveIntensity: .5 })); tk.position.set(p.x, 1.1, p.z); grp.add(tk);
        var gl = new THREE.Mesh(new THREE.CylinderGeometry(.62, .62, 1.5, 16), new THREE.MeshBasicMaterial({ color: 0x6af0ff, transparent: true, opacity: .35, blending: THREE.AdditiveBlending, depthWrite: false })); gl.position.set(p.x, 1.2, p.z); gl.userData.pulse = 1; grp.add(gl);
        obs.push({ x: p.x, z: p.z, r: 1.0, h: 9 })
      }
      for (i = 0; i < 4; i++) {
        p = spot(.9, 2.4, 7); if (!p) continue;
        var rk = new THREE.Mesh(new THREE.BoxGeometry(1.5, .7, .7), mat(0x1f2638, { metalness: .5, roughness: .45 })); rk.position.set(p.x, .35, p.z); rk.rotation.y = Math.random() * 3.14; grp.add(rk);
        var led = new THREE.Mesh(new THREE.BoxGeometry(1.3, .06, .04), new THREE.MeshBasicMaterial({ color: 0x6aff9a })); led.position.set(0, .2, .36); rk.add(led);
        obs.push({ x: p.x, z: p.z, r: .95, h: .72 })
      }
      for (i = 0; i < 2; i++) {
        var dr = new THREE.Group(); var bd = new THREE.Mesh(new THREE.SphereGeometry(.42, 14, 10), mat(0xff5a6a, { emissive: 0xff2030, emissiveIntensity: .8, roughness: .3 })); dr.add(bd);
        var rg = new THREE.Mesh(new THREE.TorusGeometry(.62, .04, 8, 24), new THREE.MeshBasicMaterial({ color: 0xff8a8a })); rg.rotation.x = Math.PI / 2; dr.add(rg);
        dr.position.y = .7; grp.add(dr);
        /* 행성(드론)은 모두에게 같은 자리에서 같은 속도로 돈다(벽시계 기준). 위에 올라타면 같이 움직이고, 방에서 한 명만 탈 수 있다 */
        (function (a0, R0, sp, rid) { obs.push({ x: 0, z: 0, r: .85, h: .6, top: 1.15, ride: 1, rid: rid, mv: function (o, t) { var T = Date.now() / 1000, a = a0 + sp * T; o.x = R0 * Math.sin(a); o.z = -R0 * Math.cos(a) * .9 - 1.2 * K; o.m.position.set(o.x, .7, o.z); o.m.rotation.y = T * 2 }, m: dr, push: 1 }) })(i * 2.4 + .5, (3.6 + i * 2.3) * K, (i ? -1 : 1) * .37, i + 1);
      }
    }
    world.add(grp); obs.grp = grp;
  }
  var rideO = null;
  function stepObs(t, p) {
    var i, o, hh, myId = String((opts.me && opts.me.id) || '');
    for (i = 0; i < obs.length; i++) {
      o = obs[i]; var ox0 = o.x, oz0 = o.z; if (o.mv) { o.mv(o, t); if (window.Sfx) { var hd = Math.hypot(p.x - o.x, p.z - o.z); Sfx.hum('o' + i, Math.max(0, 1 - hd / 10), 100 + i * 37 + (SCN === 'lab' ? 60 : 0), Math.max(-1, Math.min(1, (o.x - p.x) / 8)), SCN === 'lab' ? 'sawtooth' : 'triangle') } }
      hh = o.h;
      if (o.ride) {
        var claimed = false, rid2;
        for (rid2 in remotes) if (remotes[rid2].rd === o.rid && (rideO !== o || String(rid2) < myId)) claimed = true;
        if (rideO === o && claimed) rideO = null;
        var dd = Math.hypot(p.x - o.x, p.z - o.z);
        if (rideO === o) {
          p.x += o.x - ox0; p.z += o.z - oz0; dd = Math.hypot(p.x - o.x, p.z - o.z);
          if (dd > o.r + .1 || busy || panel) rideO = null;
        } else if (!claimed && !busy && !panel && !cine && dd < o.r + .05 && jy >= o.top - .6) { rideO = o; SFX('mount'); toast('🪐 행성에 타었어요! 걸어 나오면 내려요. (방에서 한 명만 탈 수 있어요)', 2.6) }
        if (rideO === o) { gnd = Math.max(gnd, o.top); continue }
        if (claimed) hh = 9;
      }
      if (jy >= hh - .1) continue;
      var dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), R = o.r + .3;
      if (d < R) { if (d < 1e-4) { dx = 1; dz = 0; d = 1 } var k = (R + (o.push ? .15 : 0)) / d; p.x = o.x + dx * k; p.z = o.z + dz * k; if (o.push) SFX('bump') }
    }
    if (obs.grp) obs.grp.children.forEach(function (c) { if (c.userData.pulse) c.material.opacity = .28 + .12 * Math.sin(t * 3) })
  }
  function curT() { return stage === 'clue' ? clue : orc }


  /* ---------- 열쇠 조각을 얻은 뒤: 가운데 도형 받침대가 가라앉고 입구가 열린다. 걸어 들어가면 다음 방 ---------- */
  function swirlTex() {
    var c = document.createElement('canvas'); c.width = c.height = 256; var x = c.getContext('2d');
    var g = x.createRadialGradient(128, 128, 4, 128, 128, 126); g.addColorStop(0, 'rgba(10,6,0,1)'); g.addColorStop(.38, 'rgba(20,12,0,.95)'); g.addColorStop(.62, 'rgba(255,200,70,.85)'); g.addColorStop(.85, 'rgba(255,230,140,.5)'); g.addColorStop(1, 'rgba(255,230,140,0)');
    x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    x.strokeStyle = 'rgba(255,245,200,.55)'; x.lineWidth = 5;
    for (var k = 0; k < 5; k++) { x.beginPath(); for (var a = 0; a <= Math.PI * 1.3; a += .1) { var r = 26 + a * 28, aa = a + k * (Math.PI * 2 / 5); var px = 128 + r * Math.cos(aa), py = 128 + r * Math.sin(aa); if (a) x.lineTo(px, py); else x.moveTo(px, py) } x.stroke() }
    return new THREE.CanvasTexture(c);
  }
  function seqToast(lines, after) {
    var i = 0; if (arriveH) { clearTimeout(arriveH); arriveH = null }
    (function next() { if (i < lines.length) { var sec = Math.max(4.4, String(lines[i]).length * .14); toast(lines[i], sec); i++; arriveH = setTimeout(next, sec * 1000 + 200) } else { arriveH = null; if (after) after() } })();
  }
  function openPortal(cb) {
    if (!cur || !world || portal || !avOn) return false;
    var R = 1.25 * K, cz = -3.4 * K, col = accCol(), grp = new THREE.Group();
    var disc = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.MeshBasicMaterial({ map: swirlTex(), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); disc.rotation.x = -Math.PI / 2; disc.position.set(0, .07, cz); disc.scale.setScalar(.01); grp.add(disc);
    var rim = new THREE.Mesh(new THREE.TorusGeometry(1, .035, 8, 48), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0 })); rim.rotation.x = Math.PI / 2; rim.position.set(0, .1, cz); rim.scale.setScalar(.01); grp.add(rim);
    var bm = new THREE.Mesh(new THREE.CylinderGeometry(.9, 1.2, 7, 24, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); bm.position.set(0, 3.5, cz); bm.scale.set(R, 1, R); grp.add(bm);
    var pl = new THREE.PointLight(col, 0, 10); pl.position.set(0, 1.5, cz); grp.add(pl);
    world.add(grp);
    portal = { grp: grp, disc: disc, rim: rim, bm: bm, pl: pl, R: R, cz: cz, t: 0, ft: -1, cb: cb, ped: cur.ped };
    cine = null; if (joyEl && !panel) joyEl.style.display = 'block'; near = false;
    SFX('portal'); toast('🌀 가운데에 길이 열렸어요! 빛나는 입구로 걸어 들어가세요', 6); updateChip(true);
    return true;
  }
  function stepPortal(t, dt, p) {
    var P = portal; P.t += dt;
    var k = Math.min(1, P.t / 1.4), e = 1 - Math.pow(1 - k, 3);
    if (P.ped) { P.ped.obj.position.y = -1.9 * e; P.ped.spin.scale.setScalar(Math.max(.01, .7 * (1 - e))) }
    P.disc.scale.setScalar(Math.max(.01, P.R * e)); P.disc.material.opacity = e; P.disc.rotation.z += dt * 1.4;
    P.rim.scale.setScalar(Math.max(.01, P.R * e * 1.02)); P.rim.material.opacity = e * (.7 + .3 * Math.sin(t * 5));
    P.bm.material.opacity = e * (.12 + .06 * Math.sin(t * 3)); P.pl.intensity = e * (1.4 + .4 * Math.sin(t * 4));
    if (P.ft >= 0) {
      P.ft += dt; p.x += (0 - p.x) * Math.min(1, dt * 6); p.z += (P.cz - p.z) * Math.min(1, dt * 6);
      av.scale.setScalar(Math.max(.05, 1 - P.ft * 1.5)); av.position.y = -P.ft * 1.1;
      if (P.ft > .75 && P.cb) { var f = P.cb; P.cb = null; f() }
      return;
    }
    if (k >= .9 && Math.hypot(p.x, p.z - P.cz) < P.R * .55 && jy < 1) { P.ft = 0; SFX('warp'); panel = true; joy.x = joy.y = 0; if (joyEl) joyEl.style.display = 'none'; updateChip(true) }
  }
  /* ---------- 마지막 방: 네 곳의 자물쇠 장치에 숫자를 넣으면 문이 열린다 ---------- */
  function stTex(num, title, done, col) {
    var c = document.createElement('canvas'); c.width = 320; c.height = 200; var x = c.getContext('2d'), hex = '#' + ('000000' + col.toString(16)).slice(-6);
    x.fillStyle = isTech() ? '#0a1230' : '#2a1d0e'; x.fillRect(0, 0, 320, 200);
    x.strokeStyle = done ? '#6aff9a' : hex; x.lineWidth = 8; x.strokeRect(8, 8, 304, 184);
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillStyle = done ? '#6aff9a' : hex; x.font = "900 78px 'Noto Serif KR',serif"; x.fillText(done ? '✓' : String(num), 160, 76);
    x.fillStyle = '#fff7d6'; x.font = "800 34px 'Malgun Gothic','Noto Sans KR',sans-serif"; x.fillText(done ? '열림' : title, 160, 150);
    var t = new THREE.CanvasTexture(c); return t;
  }
  /* ---------- 탈출 로비: 먼저 탈출한 친구들이 모여 노는 방 (문제·장치 없음. 걷기·점프·달리기·이모티콘, 계단 발판과 점프대) ---------- */
  var lobbyC = [], lobbyB = [], lobbyF = null, lobbyS = { c: 0, b: 0, f: 0 };
  function addLobby(R) {
    lobbyOn = true; lobbyPads = []; plats = []; lobbyC = []; lobbyB = []; lobbyF = null; lobbyS = { c: 0, b: 0, f: 0 };
    var col = accCol(), grp = new THREE.Group();
    function P(deg, r) { var a = deg * Math.PI / 180; return { x: r * K * Math.sin(a), z: -r * K * Math.cos(a) } }
    /* 왼쪽: 계단식 발판 (점프로 차례차례 올라간다) */
    [[-76, 5.2, .5], [-63, 5.2, 1.1], [-50, 5.2, 1.7]].forEach(function (s) {
      var q = P(s[0], s[1]), tp = s[2];
      var st = new THREE.Mesh(new THREE.CylinderGeometry(.8, .88, tp, 24), mat(0x8a7350, { roughness: .85 })); st.position.set(q.x, tp / 2, q.z); grp.add(st);
      var top = new THREE.Mesh(new THREE.CylinderGeometry(.74, .74, .05, 24), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: .55, roughness: .4 })); top.position.set(q.x, tp + .02, q.z); grp.add(top);
      var rg = new THREE.Mesh(new THREE.TorusGeometry(.8, .035, 8, 32), new THREE.MeshBasicMaterial({ color: col })); rg.rotation.x = Math.PI / 2; rg.position.set(q.x, tp + .04, q.z); grp.add(rg);
      plats.push({ x: q.x, z: q.z, r: .8, top: tp });
    });
    /* 가운데 뒤쪽: 넓은 무대 */
    var sp = P(0, 2.6);
    var stg = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.4, .5, 36), mat(0x4a3a60, { roughness: .6, metalness: .3 })); stg.position.set(sp.x, .25, sp.z); grp.add(stg);
    var stt = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, .05, 36), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: .5, roughness: .4 })); stt.position.set(sp.x, .52, sp.z); grp.add(stt);
    plats.push({ x: sp.x, z: sp.z, r: 2.3, top: .5 });
    /* 오른쪽: 점프대 2개 (밟으면 높이 튀어 오른다) */
    [[52, 4.6], [78, 5.6]].forEach(function (s, i) {
      var q = P(s[0], s[1]);
      var m = new THREE.MeshBasicMaterial({ color: i ? 0xff6ad5 : 0x6aff9a, transparent: true, opacity: .6, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
      var rg = new THREE.Mesh(new THREE.CircleGeometry(1.1, 32), m); rg.rotation.x = -Math.PI / 2; rg.position.set(q.x, .05, q.z); grp.add(rg);
      var bm = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 3.6, 18, 1, true), new THREE.MeshBasicMaterial({ color: i ? 0xff6ad5 : 0x6aff9a, transparent: true, opacity: .12, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); bm.position.set(q.x, 1.8, q.z); grp.add(bm);
      lobbyPads.push({ x: q.x, z: q.z, m: m, bm: bm });
    });
    /* 계단을 더 올라가면 '정상 깃발'이 있다 (높이 3.5) */
    [[-37, 5.2, 2.3], [-24, 5.2, 2.9], [-11, 5.2, 3.5]].forEach(function (s2) {
      var q = P(s2[0], s2[1]), tp = s2[2];
      var st = new THREE.Mesh(new THREE.CylinderGeometry(.8, .88, tp, 24), mat(0x6a5a8a, { roughness: .85 })); st.position.set(q.x, tp / 2, q.z); grp.add(st);
      var top = new THREE.Mesh(new THREE.CylinderGeometry(.74, .74, .05, 24), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: .55, roughness: .4 })); top.position.set(q.x, tp + .02, q.z); grp.add(top);
      var rg = new THREE.Mesh(new THREE.TorusGeometry(.8, .035, 8, 32), new THREE.MeshBasicMaterial({ color: col })); rg.rotation.x = Math.PI / 2; rg.position.set(q.x, tp + .04, q.z); grp.add(rg);
      plats.push({ x: q.x, z: q.z, r: .8, top: tp });
      if (tp > 3.4) {
        var pole = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, 1.5, 8), mat(0xdddddd, {})); pole.position.set(q.x, tp + .8, q.z); grp.add(pole);
        var fl = new THREE.Mesh(new THREE.PlaneGeometry(.8, .5), new THREE.MeshBasicMaterial({ color: 0xff4a5a, side: THREE.DoubleSide })); fl.position.set(q.x + .42, tp + 1.3, q.z); grp.add(fl);
        lobbyF = { x: q.x, z: q.z, top: tp, fl: fl, cd: 0 };
      }
    });
    /* 바닥의 코인 (먹으면 잠시 뒤 다른 곳에 다시 나온다) */
    for (var ci = 0; ci < 9; ci++) {
      var cg = new THREE.Mesh(new THREE.CylinderGeometry(.3, .3, .08, 20), new THREE.MeshStandardMaterial({ color: 0xffd23a, emissive: 0xffb300, emissiveIntensity: .7, metalness: .6, roughness: .3 })); cg.rotation.x = Math.PI / 2; var cw = new THREE.Group(); cw.add(cg); grp.add(cw);
      var cp = P(Math.random() * 360 - 180, 3 + Math.random() * 4.4); cw.position.set(cp.x, .7, cp.z); lobbyC.push({ g: cw, x: cp.x, z: cp.z, t: 0, on: true });
    }
    /* 공중에 떠 있는 풍선 (점프대나 높은 발판에서 뛰어서 터뜨린다) */
    for (var bi = 0; bi < 4; bi++) {
      var bg = new THREE.Group(), bb = new THREE.Mesh(new THREE.SphereGeometry(.42, 16, 14), new THREE.MeshStandardMaterial({ color: [0xff5a7a, 0x5ac8ff, 0xffd23a, 0x7aff8a][bi], emissive: [0xff5a7a, 0x5ac8ff, 0xffd23a, 0x7aff8a][bi], emissiveIntensity: .35, roughness: .3 })); bb.scale.y = 1.2; bg.add(bb);
      var bt = new THREE.Mesh(new THREE.CylinderGeometry(.01, .01, .9, 4), mat(0xffffff, {})); bt.position.y = -.9; bg.add(bt); grp.add(bg);
      var BPOS = [[-50, 5.2, 3.5], [-24, 5.2, 4.2], [52, 4.6, 4.4], [78, 5.6, 4.0]][bi], bp = P(BPOS[0], BPOS[1]); bg.position.set(bp.x, BPOS[2], bp.z); lobbyB.push({ g: bg, x: bp.x, z: bp.z, y: bg.position.y, t: 0, on: true, ph: bi });
    }
    world.add(grp);
    if (cur && cur.openDoor) cur.openDoor();
    av = makeAvatar(colOf(opts.me && opts.me.id) || 0x2b6fd6, null); av.position.set(0, 0, 3.4 * K); av.rotation.y = Math.PI; world.add(av);
    camTh = 0; camP = .28; avOn = true; endJoy(); lookId = null; hintHide = 0; if (hintLbl) { hintLbl.style.opacity = '1'; clearTimeout(hintT2); hintT2 = setTimeout(function () { if (hintLbl) { hintLbl.style.opacity = '0'; hintHide = 1 } }, 7000) }
    near = false; cine = null; busy = null; vy = 0; jy = 0; gnd = 0; remotes = {}; obs = []; target = null;
    camera.position.set(0, 2.6, 3.4 * K + 4.4);
    toast('🏠 탈출 로비예요! 🪙 코인을 줍고, 🎈 풍선을 점프로 터뜨리고, 계단 끝의 🚩 깃발까지 올라 보세요. 😊 버튼으로 인사도 해요!', 8);
  }
  function lobbyStat() { return '🪙 ' + lobbyS.c + '  🎈 ' + lobbyS.b + '  🚩 ' + lobbyS.f }
  function stepLobby(t, dt, p) {
    lobbyC.forEach(function (q) {
      if (q.on) { q.g.rotation.y = t * 3; q.g.position.y = .7 + .08 * Math.sin(t * 3 + q.x); if (Math.hypot(p.x - q.x, p.z - q.z) < 1 && jy < 2.2) { q.on = false; q.g.visible = false; q.t = t + 4; lobbyS.c++; SFX('coin'); updateChip(true) } }
      else if (t > q.t) { var a = Math.random() * 6.28, d = (3 + Math.random() * 4.4) * K; q.x = d * Math.sin(a); q.z = -d * Math.cos(a); q.g.position.set(q.x, .7, q.z); q.g.visible = true; q.on = true }
    });
    lobbyB.forEach(function (q) {
      if (q.on) { q.g.position.y = q.y + .12 * Math.sin(t * 1.6 + q.ph); if (Math.hypot(p.x - q.x, p.z - q.z) < 1.25 && Math.abs(jy + .9 - q.g.position.y) < 1.1) { q.on = false; q.g.visible = false; q.t = t + 6; lobbyS.b++; SFX('coin'); updateChip(true) } }
      else if (t > q.t) { q.g.visible = true; q.on = true }
    });
    if (lobbyF) { lobbyF.fl.rotation.y = Math.sin(t * 3) * .4; if (t > lobbyF.cd && Math.hypot(p.x - lobbyF.x, p.z - lobbyF.z) < 1 && jy > lobbyF.top - .3) { lobbyF.cd = t + 8; lobbyS.f++; SFX('fanfare'); toast('🚩 정상 도착! 대단해요!', 2.5); updateChip(true) } }
    lobbyPads.forEach(function (q, i) {
      var on = Math.hypot(p.x - q.x, p.z - q.z) < 1.15 && jy <= gnd + .05 && vy === 0;
      if (on) { vy = 12.5; SFX('jump') }
      q.m.opacity = .45 + .25 * Math.sin(t * 4 + i) + (on ? .3 : 0); q.bm.material.opacity = .1 + .05 * Math.sin(t * 3 + i);
    });
  }
  function addFinal(R) {
    var F = opts.final, n = Math.max(1, Math.min(4, F.n || 4)), labels = F.labels || [], col = accCol(), lab = isTech();
    var degs = [-118, -42, 42, 118].slice(0, n);
    fin = { st: [], near: -1, col: col, n: n };
    degs.forEach(function (dg, i) {
      var g = new THREE.Group(), title = String(labels[i] || ('자물쇠 ' + (i + 1)));
      var base = new THREE.Mesh(new THREE.CylinderGeometry(.55, .72, .95, 20), lab ? mat(0x252b4a, { metalness: .6, roughness: .4, emissive: 0x0a1a3a, emissiveIntensity: .5 }) : mat(0x6b5a40, { roughness: .9 })); base.position.y = .47; g.add(base);
      var post = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.15, .16), lab ? mat(0x1a2244, { metalness: .7, roughness: .35 }) : mat(0x3a2a10, { roughness: .6, metalness: .3 })); post.position.set(0, 1.75, -.04); post.rotation.x = -.12; g.add(post);
      var bm = new THREE.MeshBasicMaterial({ map: stTex(i + 1, title, false, col) });
      var face = new THREE.Mesh(new THREE.PlaneGeometry(1.55, .97), bm); face.position.set(0, 1.75, .06); face.rotation.x = -.12; g.add(face);
      var lamp = new THREE.Mesh(new THREE.SphereGeometry(.17, 16, 12), new THREE.MeshBasicMaterial({ color: 0xff3a3a })); lamp.position.y = 2.55; g.add(lamp);
      var ring = glowRing(col); ring.scale.setScalar(.95); g.add(ring);
      var bmm = beam(col); bmm.scale.set(.5, .55, .5); bmm.position.y = 1.6; g.add(bmm);
      g.scale.setScalar(1.3); place(g, dg, 5.6 * K, 0); world.add(g);
      var pos = new THREE.Vector3(); g.getWorldPosition(pos);
      var hits = []; g.traverse(function (o) { if (o.isMesh) { o.userData.fi = i; hits.push(o) } });
      fin.st.push({ g: g, pos: pos, face: face, bm: bm, lamp: lamp, ring: ring, beam: bmm, hits: hits, done: false, title: title, num: i + 1 });
    });
    av = makeAvatar(colOf(opts.me && opts.me.id) || 0x2b6fd6, null); av.position.set(0, 0, 3.2 * K); av.rotation.y = Math.PI; world.add(av);
    camTh = 0; camP = .28; avOn = true; near = false; cine = null; busy = null; vy = 0; jy = 0; gnd = 0; remotes = {};
    camera.position.set(0, 2.6, 3.2 * K + 4.4);
    var fi = function () { toast(F.intro || '마지막 방! 네 곳의 자물쇠 장치에 숫자를 넣으면 문이 열려요', 7) };
    (opts.arrive || []).forEach(logPush); logPush('🔒 ' + (F.intro || ''));
    ensureLogBtn(); drawBag(null);
    openMission({ arrive: (opts.arrive || []).concat([F.intro || '']).filter(Boolean), final: true, title: '📜 ' + (opts.roomName || '마지막 방'), after: null });
  }
  function openStation(i) {
    if (!fin || panel || !fin.st[i] || fin.st[i].done) return;
    panel = true; joy.x = joy.y = 0; if (joyEl) joyEl.style.display = 'none'; if (toastEl) { toastEl.style.opacity = '0'; toastT = 0 } updateChip(true);
    if (opts.final && opts.final.onOpen) opts.final.onOpen(i);
  }
  function stepFin(t, dt, p) {
    var best = -1, bd = 2.9;
    fin.st.forEach(function (S, i) {
      var ox = p.x - S.pos.x, oz = p.z - S.pos.z, od = Math.hypot(ox, oz);
      if (od < .95 && od > 0 && jy < 1) { p.x = S.pos.x + ox / od * .95; p.z = S.pos.z + oz / od * .95 }
      if (od < bd) { bd = od; best = i }
    });
    if (best !== fin.near) { fin.near = best; updateChip(true) }
    var pu = .5 + .5 * Math.sin(t * 3);
    fin.st.forEach(function (S, i) {
      S.ring.material.opacity = S.done ? .25 : (fin.near === i ? .95 : .4 + .3 * pu); S.ring.scale.setScalar(fin.near === i ? 1.05 + .08 * pu : .95);
      S.beam.material.opacity = S.done ? .05 : .12 + .1 * pu;
      S.lamp.scale.setScalar(S.done ? 1 : .85 + .25 * pu);
    });
  }
  function finalDone(i) {
    var S = fin && fin.st[i]; if (!S) return;
    S.done = true; SFX('unlock'); S.bm.map = stTex(S.num, S.title, true, fin.col); S.bm.needsUpdate = true; S.lamp.material.color.setHex(0x6aff9a);
    S.ring.material.color.setHex(0x6aff9a); S.beam.material.color.setHex(0x6aff9a);
    toast('🔓 철컥! 자물쇠 ' + S.num + '번이 열렸어요', 2.4); updateChip(true);
  }
  function finalOpen() {
    if (cur && cur.openDoor) cur.openDoor();
    if (avOn) { cine = { t: 0, x: 0, y: 3.2 * K, z: 1.2 * K, ly: 2.9 * K, lz: -8.2 * K }; if (joyEl) joyEl.style.display = 'none' }
    updateChip(true);
  }
  function pick(e) {
    if (!avOn || panel || cine || busy || lobbyOn) return;
    var r = view.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
    if (fin) { var fo = []; fin.st.forEach(function (S) { fo = fo.concat(S.hits) }); var fh = ray.intersectObjects(fo, false); if (fh.length) { var fi = fh[0].object.userData.fi; if (fin.near === fi) openStation(fi); else { hintOver = '더 가까이 다가가 보세요 🚶'; hintT = performance.now(); updateChip(true) } } return }
    var objs = []; if (stage === 'oracle') objs = target.objs; else { clue.group.traverse(function (o) { if (o.isMesh) objs.push(o) }) }
    if (objs.length && ray.intersectObjects(objs, false).length) { if (near) doAction(); else { hintOver = '더 가까이 다가가 보세요 🚶'; hintT = performance.now() } }
  }
  function doAction() {
    if (!avOn || panel || cine || busy) return;
    if (lobbyOn) { doEmote('wave', '👋'); return }
    if (fin) { if (fin.near < 0) { hintOver = '빛나는 자물쇠 장치 가까이 가 보세요 🚶'; hintT = performance.now(); updateChip(true) } else openStation(fin.near); return }
    if (!near) { hintOver = '빛나는 곳으로 더 가까이 가 보세요 🚶'; hintT = performance.now(); return }
    if (stage === 'clue') { if (dev && dev.act && dev.act()) return; busy = { t: 0, dur: 1.7 }; SFX(workSnd()); toast(ST().work[Math.min(curIdx, 3)], 2.2); av.rotation.y = Math.atan2(clue.pos.x - av.position.x, clue.pos.z - av.position.z) }
    else if (stage === 'oracle') openQ();
  }
  function nextDevStage() {
    opts._d2done = 1;
    if (dev && dev.hide) dev.hide();
    if (star) { if (star.grp) star.grp.visible = false; star.obj.visible = false } star = null; plats = [];
    clue.done = false; clue.group.visible = true; clue.pos.copy(clue0); busy = null; near = false; vy = 0; jy = 0; gnd = 0;
    clue.group.children.forEach(function (c) { c.scale.y = c.userData.sy0 || c.scale.y });
    dev = null; startDevice(opts.dev2, devDeg, clue.col);
    if (obs.grp && world) world.remove(obs.grp); buildObstacles(devDeg);
    var tx = DEV_TXT[opts.dev2] ? DEV_TXT[opts.dev2]('') : '';
    giveItem(opts.dev); openMission({ dv: opts.dev2, gain: opts.dev, title: '✅ 1단계 완료! 다음 단계로 가요', after: function () { openUse(opts.dev2, null) } });
    toast('✅ 1단계 완료! ' + gainLine(opts.dev) + ' → ' + useLine(opts.dev2) + (tx ? devTxt(opts.dev2, '') : ' — ' + (SCN === 'lab' ? (curIdx === 1 ? '빛나는 얼음을 깨 보세요' : '빛나는 곳의 장치를 작동해 보세요') : '빛나는 땅을 파 보세요')), 9);
    updateChip(true);
  }
  function finishClue() {
    if (dev && dev.type === 'ladder' && dev.phase === 'dig') { dev.dug(); return }
    if (opts.dev2 && !opts._d2done) { nextDevStage(); return }
    stage = 'oracle'; clue.done = true; orc.group.visible = true; orcRise = 0; if (star) { star.done = true; star.obj.visible = false } if (dev && dev.hide) dev.hide();
    giveItem(opts.dev2 || opts.dev);
    SFX('found'); toast(pickV(ST().found[Math.min(curIdx, 3)], opts.variant || 0) + ' ' + gainLine(opts.dev2 || opts.dev) + ' — 이 물건은 다음 단계에서 쓰여요', 8);
    var n = 60, pos = new Float32Array(n * 3), vel = [], i; for (i = 0; i < n; i++) { pos[i * 3] = orc.pos.x; pos[i * 3 + 1] = .3; pos[i * 3 + 2] = orc.pos.z; var a = Math.random() * 6.28, sp = 1 + Math.random() * 2.5; vel.push(Math.cos(a) * sp, 2 + Math.random() * 3, Math.sin(a) * sp) }
    var geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    var pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffe27a, size: .14, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false })); world.add(pts); burst = { pts: pts, vel: vel, t: 0 };
    near = false;
  }
  function openQ() {
    if (panel || !near || stage !== 'oracle') return;
    panel = true; joy.x = joy.y = 0; if (joyEl) joyEl.style.display = 'none'; updateChip(true);
    if (opts.onTap) opts.onTap();
  }
  function updateChip(force) {
    if (!avOn || opts.noTarget) { if (chip) { chip.hidden = true } return }
    if (lobbyOn) {
      if (btnAct) { btnAct.textContent = '👋'; btnAct.style.background = 'rgba(255,236,170,.35)'; btnAct.style.width = '92px'; btnAct.style.borderRadius = '50%'; btnAct.style.fontSize = '30px' }
      if (!chip) return; chip.hidden = false; var lt = '🏠 로비 · ' + lobbyStat();
      if (lt !== chipTxt || force) { chip.textContent = sk(lt); chipTxt = lt }
      return
    }
    if (fin) {
      var dn = fin.st.filter(function (S) { return S.done }).length, cs = fin.near >= 0 ? fin.st[fin.near] : null, onb = !!cs && !cs.done && !panel;
      if (btnAct) { btnAct.textContent = onb ? '🔒 열기' : '✋'; btnAct.style.background = onb ? 'linear-gradient(#ffe27a,#e0a92a)' : 'rgba(255,236,170,.35)'; btnAct.style.width = onb ? '124px' : '92px'; btnAct.style.borderRadius = onb ? '46px' : '50%' }
      if (!chip) return;
      if (panel || cine) { chip.hidden = true; return }
      chip.hidden = false; var tx2;
      if (hintOver && performance.now() - hintT < 2200) tx2 = hintOver;
      else if (cs) tx2 = cs.done ? '이 자물쇠는 이미 열렸어요 ✅' : '👉 오른쪽 아래 버튼으로 자물쇠 열기';
      else tx2 = '🔒 자물쇠 ' + dn + '/' + fin.n + ' 열림 · 빛나는 장치를 모두 열면 문이 열려요';
      chip.style.pointerEvents = 'none'; if (tx2 !== chipTxt || force) { chip.textContent = sk(tx2); chipTxt = tx2 }
      return;
    }
    var lab = stage === 'clue' ? ((dev && dev.label && dev.label()) || ST().label[Math.min(curIdx, 3)]) : '✋ 문제 열기';
    if (btnAct) { var on = near && !panel && !busy && !(target && target.solved); btnAct.textContent = on ? lab : '✋'; btnAct.style.background = on ? 'linear-gradient(#ffe27a,#e0a92a)' : 'rgba(255,236,170,.35)'; btnAct.style.width = on ? '124px' : '92px'; btnAct.style.borderRadius = on ? '46px' : '50%'; btnAct.style.fontSize = on ? '19px' : '30px' }
    if (!chip) return;
    if (panel || cine) { chip.hidden = true; return }
    chip.hidden = false;
    var txt;
    if (portal) txt = '🌀 가운데 빛나는 입구로 걸어 들어가세요!';
    else if (target.solved) txt = '열쇠 조각을 얻었어요 🔑';
    else if (hintOver && performance.now() - hintT < 2200) txt = hintOver;
    else if (near) txt = stage === 'clue' ? '👉 오른쪽 아래 버튼을 눌러 보세요' : '👉 오른쪽 아래 버튼으로 문제 열기';
    else if (performance.now() - roomT0 < 5000) txt = (opts.dev2 ? '🔑 장치를 2단계로 풀어야 문제가 나와요! ' : '') + '🚶 조이스틱으로 걸어 다니며 단서를 찾아보세요';
    else if (stage === 'clue' && dev && dev.hint && dev.hint()) txt = (opts.dev2 ? (opts._d2done ? '[2/2' : '[1/2') : '[') + (DEVINFO[curDev] ? ' ' + ITEMS[DEVINFO[curDev].n] : '') + '] ' + dev.hint();
    else {
      var T = curT(), s = Math.sin(camTh), c = Math.cos(camTh), vx = T.pos.x - av.position.x, vz = T.pos.z - av.position.z;
      var cr = -s * vz - (-c) * vx, dt = -s * vx + (-c) * vz, L = Math.hypot(vx, vz) || 1;
      txt = (dt > 0 && Math.abs(cr) < .3 * L) ? '빛나는 곳이 앞쪽에 있어요 ▲' : (cr > 0 ? '빛나는 곳이 오른쪽에 있어요 ▶' : '◀ 빛나는 곳이 왼쪽에 있어요');
    }
    chip.style.pointerEvents = 'none';
    if (txt !== chipTxt || force) { chip.textContent = sk(txt); chipTxt = txt }
  }
  function mkBtn(txt, css) { var b = document.createElement('div'); b.textContent = txt; b.style.cssText = 'position:absolute;display:flex;align-items:center;justify-content:center;text-align:center;font-weight:800;color:#2a1a02;background:rgba(255,236,170,.35);border:3px solid rgba(255,226,140,.8);box-shadow:0 2px 8px rgba(0,0,0,.45);user-select:none;-webkit-user-select:none;touch-action:none;pointer-events:auto;cursor:pointer;' + css; return b }
  function holdBtn(b, on, off) {
    ['pointerdown'].forEach(function (n) { b.addEventListener(n, function (e) { e.stopPropagation(); e.preventDefault(); try { b.setPointerCapture(e.pointerId) } catch (x) { } on() }) });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) { b.addEventListener(n, function (e) { e.stopPropagation(); if (off) off() }) });
    b.addEventListener('pointermove', function (e) { e.stopPropagation() });
  }
  var hintT2 = 0, joyBase = null, joyKnob = null, hintLbl = null, joyId = null, lookId = null, jOx = 0, jOy = 0, lkx = 0, lky = 0, hintHide = 0;
  function makeJoy(host) {
    if (joyEl && joyEl.parentNode) joyEl.parentNode.removeChild(joyEl);
    var ui = document.createElement('div'); ui.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:4;display:none';
    /* 조이스틱: 화면 왼쪽 절반 아무 곳이나 누르면 그 자리에 나타난다 (조작은 view의 포인터 이벤트에서 처리) */
    var b = document.createElement('div');
    b.style.cssText = 'position:absolute;left:0;top:0;width:128px;height:128px;border-radius:50%;background:rgba(255,236,170,.18);border:3px solid rgba(255,226,140,.55);pointer-events:none;display:none';
    var k = document.createElement('div'); k.style.cssText = 'position:absolute;left:37px;top:37px;width:54px;height:54px;border-radius:50%;background:rgba(255,226,140,.9);box-shadow:0 2px 8px rgba(0,0,0,.5)';
    b.appendChild(k); ui.appendChild(b); joyBase = b; joyKnob = k;
    /* 반반 안내 (처음 몇 초만) */
    var hl = document.createElement('div'); hl.style.cssText = 'position:absolute;left:0;right:0;top:0;bottom:0;pointer-events:none;transition:opacity 1s;opacity:1';
    hl.innerHTML = '<div style="position:absolute;left:50%;top:14%;bottom:14%;width:0;border-left:2px dashed rgba(255,236,170,.45)"></div>' +
      '<div style="position:absolute;left:0;width:50%;bottom:46%;text-align:center;color:#ffe9a8;font-weight:800;font-size:15px;text-shadow:0 1px 4px #000">👈 이쪽을 누르고 끌면 이동</div>' +
      '<div style="position:absolute;right:0;width:50%;bottom:46%;text-align:center;color:#ffe9a8;font-weight:800;font-size:15px;text-shadow:0 1px 4px #000">이쪽을 끌면 시선 회전 👉</div>';
    ui.appendChild(hl); hintLbl = hl;
    /* 행동 · 점프 · 달리기 */
    btnAct = mkBtn('✋', 'right:26px;bottom:26px;width:92px;height:92px;border-radius:50%;font-size:30px;transition:width .15s');
    holdBtn(btnAct, function () { doAction() }); ui.appendChild(btnAct);
    var bj = mkBtn('⤒\n점프', 'right:30px;bottom:140px;width:72px;height:72px;border-radius:50%;font-size:15px;white-space:pre');
    holdBtn(bj, function () { if (avOn && !panel && !cine && !busy && jy <= gnd + 0.001) { vy = 6.2; SFX('jump') } }); ui.appendChild(bj);
    btnRun = mkBtn('🏃\n달리기', 'right:118px;bottom:136px;width:72px;height:72px;border-radius:50%;font-size:14px;white-space:pre');
    holdBtn(btnRun, function () { runOn = !runOn; btnRun.style.background = runOn ? 'linear-gradient(#ffe27a,#e0a92a)' : 'rgba(255,236,170,.35)' }); ui.appendChild(btnRun);
    /* 감정 · 말풍선 */
    var be = mkBtn('😊', 'right:16px;top:16px;width:58px;height:58px;border-radius:50%;font-size:30px');
    var pal = document.createElement('div'); pal.style.cssText = 'position:absolute;right:16px;top:84px;width:300px;max-width:84%;background:rgba(30,20,10,.88);border:2px solid rgba(255,226,140,.7);border-radius:16px;padding:10px;display:none;pointer-events:auto;z-index:5';
    [['👋', 'wave', '👋'], ['😀', 'e', '😀'], ['👍', 'e', '👍'], ['😭', 'e', '😭'], ['🤔', 'e', '🤔'], ['💃', 'dance', '💃']].forEach(function (a) {
      var q = mkBtn(a[0], 'position:relative;display:inline-flex;width:56px;height:52px;margin:3px;border-radius:12px;font-size:28px');
      holdBtn(q, function () { doEmote(a[1], a[2]); pal.style.display = 'none' }); pal.appendChild(q)
    });
    var br2 = document.createElement('div'); pal.appendChild(br2);
    ['도와주세요!', '정답 찾았다!', '이쪽이에요!', '어려워요 ㅠㅠ', '같이 풀자!', '고마워요!'].forEach(function (t) {
      var q = mkBtn(t, 'position:relative;display:inline-flex;padding:8px 10px;margin:3px;border-radius:14px;font-size:15px');
      holdBtn(q, function () { doEmote('c', t); pal.style.display = 'none' }); pal.appendChild(q)
    });
    holdBtn(be, function () { pal.style.display = pal.style.display === 'none' ? 'block' : 'none' });
    ui.appendChild(be); ui.appendChild(pal); palEl = pal;
    host.appendChild(ui); joyEl = ui;
  }
  window.addEventListener('keydown', function (e) {
    if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return; var k = e.key.toLowerCase(); keys[k] = true; if (avOn && /^arrow/.test(k)) e.preventDefault();
    if (avOn && (k === ' ' || k === 'e' || k === 'enter')) { e.preventDefault(); if (k === ' ') { if (!panel && !cine && !busy && jy <= gnd + .001) { vy = 6.2; SFX('jump') } } else doAction() }
    if (avOn && k === 'shift') runOn = true
  });
  window.addEventListener('keyup', function (e) { var k = e.key.toLowerCase(); keys[k] = false; if (k === 'shift' && avOn) runOn = false });
  function stepAvatar(t, dt) {
    var mx = joy.x + ((keys.d || keys.arrowright) ? 1 : 0) - ((keys.a || keys.arrowleft) ? 1 : 0);
    var my = joy.y + ((keys.w || keys.arrowup) ? 1 : 0) - ((keys.s || keys.arrowdown) ? 1 : 0);
    var l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l; l = 1 }
    var p = av.position, u = av.userData;
    if (camDir || keys.q || keys.z) { camTh += ((camDir || 0) + (keys.q ? -1 : 0) + (keys.z ? 1 : 0)) * 1.9 * dt }
    if (busy) {
      busy.t += dt; avSpd = 0; u.arms[0].rotation.x = -1.1 + Math.sin(busy.t * 12) * .5; u.arms[1].rotation.x = -1.1 - Math.sin(busy.t * 12) * .5; av.rotation.x = .25;
      if (busy.climb) busy.climb.climbStep(busy, p);
      if (busy.t >= busy.dur) { var bd = busy.done; busy = null; av.rotation.x = 0; if (bd) bd(); else finishClue(); updateChip(true) }
    } else if (!panel && !cine && l > .08) {
      var sn = Math.sin(camTh), cs = Math.cos(camTh);
      var dx = (-sn) * my + cs * mx, dz = (-cs) * my + (-sn) * mx, sp = (runOn ? 8.5 : 5.0) * (KS > 1 ? 1.6 : 1);
      p.x += dx * sp * dt; p.z += dz * sp * dt;
      var ta = Math.atan2(dx, dz), da = wrap(ta - av.rotation.y); av.rotation.y += da * Math.min(1, dt * 12);
      avSpd = Math.min(1, avSpd + dt * 6);
      if (lookId === null && my > .5 && Math.abs(mx) < .35) camTh += wrap(av.rotation.y + Math.PI - camTh) * Math.min(1, dt * 1.8);   // 앞으로 걸으면 시선이 캐릭터 뒤로 따라옴
    } else avSpd = Math.max(0, avSpd - dt * 8);
    /* 발판: 위에서는 설 수 있고, 옆에서는 막힌다 */
    var g0 = 0, pi;
    for (pi = 0; pi < plats.length && !(busy && busy.climb); pi++) {
      var P = plats[pi], pdx = p.x - P.x, pdz = p.z - P.z, pdd = Math.hypot(pdx, pdz);
      if (pdd < P.r + .25) { if (jy >= P.top - .3) g0 = Math.max(g0, P.top); else if (pdd > 0) { var pk = (P.r + .25) / pdd; p.x = P.x + pdx * pk; p.z = P.z + pdz * pk } }
    }
    gnd = g0;
    if (obs.length && !(busy && busy.climb)) stepObs(t, p);
    if (lobbyOn) stepLobby(t, dt, p);
    if (!(busy && busy.climb) && (vy !== 0 || jy > gnd + .001)) { vy -= 15 * dt; jy += vy * dt; if (jy <= gnd) { if (vy < -4) SFX('land'); jy = gnd; vy = 0 } }
    if (jy < gnd) jy = gnd;
    if (dev && dev.update && stage === 'clue') dev.update(t, dt, p);
    if (star && !star.done && stage === 'clue' && !busy) { var sdx = p.x - star.x, sdz = p.z - star.z; if (Math.hypot(sdx, sdz) < .95 && jy >= star.top + .3) collectStar() }
    var rr = Math.hypot(p.x, p.z), RB = 7.7 * K; if (rr > RB) { p.x *= RB / rr; p.z *= RB / rr }
    var px = p.x, pz = p.z + 3.4 * K, pd = Math.hypot(px, pz), PR = 1.35 * K; if (!fin && !lobbyOn && !portal && pd < PR && pd > 0 && jy < .5 && gnd === 0) { p.x = px / pd * PR; p.z = pz / pd * PR - 3.4 * K }
    [clue, orc].forEach(function (T, q) { if (!T || (q === 1 && stage === 'clue')) return; var ox = p.x - T.pos.x, oz = p.z - T.pos.z, od = Math.hypot(ox, oz), rad = q ? .95 : .7; if (od < rad && od > 0 && jy < .4) { p.x = T.pos.x + ox / od * rad; p.z = T.pos.z + oz / od * rad } });
    if (avSpd > .25 && jy <= gnd + .02 && !busy) { stepT -= dt; if (stepT <= 0) { stepT = runOn ? .24 : .36; SFX('step') } } else stepT = 0;
    if (!busy) animAvatar(av, t, dt, avSpd, runOn && avSpd > .2, jy > gnd + .02); else { if (u.bubble) animAvatar(av, t, dt, 0, false, false) }
    if (!busy && av.rotation.x) av.rotation.x = 0;
    av.position.y = jy + (jy > gnd + .001 ? 0 : Math.abs(Math.sin(t * (runOn ? 15 : 10))) * .05 * avSpd);
    u.shadow.scale.setScalar(Math.max(.5, 1 - (jy - gnd) * .5));
    if (star && !star.done) { star.t += dt; star.spin.rotation.y = star.t * 2.2; star.obj.position.y = star.y + Math.sin(star.t * 2.6) * .1 }
    if (fin) { stepFin(t, dt, p) } else if (!lobbyOn) {
      var T = curT(), d = Math.hypot(p.x - T.pos.x, p.z - T.pos.z), nn = d < 2.5 && !target.solved && !busy;
      if (nn !== near) { near = nn; updateChip(true) }
      var pu = .5 + .5 * Math.sin(t * 3);
      clue.ups.forEach(function (f) { if (!clue.done) f(t, dt) });
      if (clue.done) { clue.ring.material.opacity = 0; clue.beam.material.opacity = 0; clue.group.children.forEach(function (c) { if (c.isMesh && c.geometry.type !== 'RingGeometry' && c !== clue.beam && c.scale.y > .05) c.scale.y *= Math.pow(.02, dt) }) }
      else { clue.ring.material.opacity = near ? .95 : .4 + .3 * pu; clue.ring.scale.setScalar(near ? 1.15 + .1 * pu : 1); clue.beam.material.opacity = .14 + .1 * pu }
      if (orc.group.visible) {
        if (orcRise >= 0) { orcRise += dt; var rk = Math.min(1, orcRise / 1.3), ee = 1 - Math.pow(1 - rk, 3); orc.group.scale.setScalar(.01 + .99 * ee); orc.prop.position.y = -1.6 * (1 - ee); if (rk >= 1) { orcRise = -1; orc.prop.position.y = 0 } }
        orc.ups.forEach(function (f) { f(t, dt) });
        orc.ring.material.opacity = target.solved ? .2 : (near ? .95 : .45 + .3 * pu); orc.ring.scale.setScalar(near ? 1.15 + .1 * pu : 1);
        orc.beam.material.opacity = target.solved ? .05 : .12 + .1 * pu;
      }
    }
    if (burst) { burst.t += dt; var a = burst.pts.geometry.attributes.position, i2; for (i2 = 0; i2 < burst.vel.length / 3; i2++)a.setXYZ(i2, a.getX(i2) + burst.vel[i2 * 3] * dt, a.getY(i2) + (burst.vel[i2 * 3 + 1] - burst.t * 5) * dt, a.getZ(i2) + burst.vel[i2 * 3 + 2] * dt); a.needsUpdate = true; burst.pts.material.opacity = Math.max(0, 1 - burst.t / 1.6); if (burst.t > 1.7) { cur.group.remove(burst.pts); burst = null } }
    if (use3d) { var u3 = use3d; u3.t += dt; var f = Math.min(1, u3.t / 1.1); if (f < 1) { u3.sp.position.set(u3.a.x + (u3.b.x - u3.a.x) * f, 1.4 + Math.sin(f * Math.PI) * 1.6 + (u3.b.y || 0) * f, u3.a.z + (u3.b.z - u3.a.z) * f); u3.sp.scale.setScalar(1.3 + Math.sin(f * Math.PI) * .5) } else { if (!u3.pts) { u3.sp.visible = false; var n3 = 40, ps = new Float32Array(n3 * 3), vv = [], i3; for (i3 = 0; i3 < n3; i3++) { ps[i3 * 3] = u3.b.x; ps[i3 * 3 + 1] = 1; ps[i3 * 3 + 2] = u3.b.z; var a3 = Math.random() * 6.28, s3 = 1 + Math.random() * 3; vv.push(Math.cos(a3) * s3, 1 + Math.random() * 3, Math.sin(a3) * s3) } var g3 = new THREE.BufferGeometry(); g3.setAttribute('position', new THREE.BufferAttribute(ps, 3)); u3.pts = new THREE.Points(g3, new THREE.PointsMaterial({ color: 0xffe27a, size: .16, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false })); u3.vel = vv; if (world) world.add(u3.pts); SFX('ring') } var tt = u3.t - 1.1, pa = u3.pts.geometry.attributes.position, j3; for (j3 = 0; j3 < u3.vel.length / 3; j3++)pa.setXYZ(j3, pa.getX(j3) + u3.vel[j3 * 3] * dt, pa.getY(j3) + (u3.vel[j3 * 3 + 1] - tt * 4) * dt, pa.getZ(j3) + u3.vel[j3 * 3 + 2] * dt); pa.needsUpdate = true; u3.pts.material.opacity = Math.max(0, 1 - tt / 1.2); if (tt > 1.3) { if (world) { world.remove(u3.sp); world.remove(u3.pts) } use3d = null } } }
    if (gift3d) { gift3d.t += dt; var gt = gift3d.t; gift3d.sp.position.y = 1.0 + Math.min(1.6, gt * 1.4) + Math.sin(gt * 3) * .08; gift3d.sp.scale.setScalar(Math.min(2.4, .5 + gt * 3)); gift3d.sp.material.opacity = gt > 6 ? Math.max(0, 1 - (gt - 6)) : 1; if (gt > 7) { if (world) world.remove(gift3d.sp); gift3d = null } }
    if (portal) stepPortal(t, dt, p);
    stepRemotes(t, dt);
    if (toastEl && toastT && performance.now() > toastT) { toastEl.style.opacity = '0'; toastT = 0 }
    // 내 상태 보내기(1초에 약 4번, 바뀔 때만)
    stT += dt; if (stT > .25 && opts.onState) { stT = 0; var st = { x: Math.round(p.x * 100) / 100, z: Math.round(p.z * 100) / 100, ry: Math.round(av.rotation.y * 100) / 100, run: runOn && avSpd > .2 ? 1 : 0, j: jy > gnd + .02 ? 1 : 0, y: Math.round(jy * 100) / 100, rd: rideO ? rideO.rid : 0, say: meSay || '', sayT: meSayT || 0 }, js = JSON.stringify(st); if (js !== lastSent) { lastSent = js; opts.onState(st) } }
    // 카메라(3인칭: 캐릭터 뒤)
    var hgt = 1.3 + camP * 3.6, dist = 4.4;
    var tx = p.x + Math.sin(camTh) * dist, tz = p.z + Math.cos(camTh) * dist, tr = Math.hypot(tx, tz), RC = 8.5 * K; if (tr > RC) { tx *= RC / tr; tz *= RC / tr }
    if (cine) {
      cine.t += dt;
      camera.position.x += ((cine.x) - camera.position.x) * Math.min(1, dt * 3); camera.position.y += ((cine.y) - camera.position.y) * Math.min(1, dt * 3); camera.position.z += ((cine.z) - camera.position.z) * Math.min(1, dt * 3);
      camera.lookAt(0, cine.ly || 1.9 * K, cine.lz != null ? cine.lz : -3.4 * K);
    } else {
      var kk = Math.min(1, dt * 6); camera.position.x += (tx - camera.position.x) * kk; camera.position.y += (hgt + .6 + jy * .8 - camera.position.y) * kk; camera.position.z += (tz - camera.position.z) * kk;
      camera.lookAt(p.x, 1.25 + jy * .7, p.z);
    }
  }

  /* ---------- 정답 효과: 도형의 면이 하나씩 금빛으로 ---------- */
  function digitTex(ch) {
    var c = document.createElement('canvas'); c.width = c.height = 256; var x = c.getContext('2d');
    var g = x.createRadialGradient(128, 128, 10, 128, 128, 126); g.addColorStop(0, 'rgba(255,235,150,.9)'); g.addColorStop(.55, 'rgba(255,190,60,.28)'); g.addColorStop(1, 'rgba(255,170,40,0)');
    x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    x.font = "900 168px 'Noto Serif KR',serif"; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.shadowColor = '#ffb300'; x.shadowBlur = 30; x.fillStyle = '#fff7d6'; x.fillText(ch, 128, 140);
    x.shadowBlur = 0; x.lineWidth = 5; x.strokeStyle = '#a8661a'; x.strokeText(ch, 128, 140);
    return new THREE.CanvasTexture(c);
  }
  function startFx(digit) {
    var ped = cur.ped; if (!ped) return;
    var faces = ped.spin.children.filter(function (o) { return o.isMesh });
    var n = 70, pos = new Float32Array(n * 3), vel = [], i;
    for (i = 0; i < n; i++) {
      pos[i * 3] = 0; pos[i * 3 + 1] = 2.6; pos[i * 3 + 2] = -3.4;
      var a = Math.random() * 6.283, b = (Math.random() - .3) * 2.2, sp = 1.2 + Math.random() * 2.4; vel.push(Math.cos(a) * sp, b * sp * .8, Math.sin(a) * sp)
    }
    var geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    var pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffe27a, size: .12, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false }));
    cur.group.add(pts);
    var shock = new THREE.Mesh(new THREE.RingGeometry(.9, 1.1, 48), new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: .9, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
    shock.rotation.x = -Math.PI / 2; shock.position.set(0, .06, -3.4); cur.group.add(shock);
    var core = new THREE.Mesh(new THREE.SphereGeometry(.42, 24, 18), new THREE.MeshBasicMaterial({ color: 0xfff3b0, transparent: true, opacity: .95, blending: THREE.AdditiveBlending, depthWrite: false }));
    core.scale.setScalar(.01); ped.spin.add(core);
    var corona = new THREE.Mesh(new THREE.SphereGeometry(.7, 24, 18), new THREE.MeshBasicMaterial({ color: 0xffc21a, transparent: true, opacity: .35, blending: THREE.AdditiveBlending, depthWrite: false }));
    corona.scale.setScalar(.01); ped.spin.add(corona);
    var dsp = null;
    if (digit != null && digit !== '') {
      dsp = new THREE.Sprite(new THREE.SpriteMaterial({ map: digitTex(String(digit)), transparent: true, depthTest: false, depthWrite: false, opacity: 0 }));
      dsp.renderOrder = 10; dsp.scale.setScalar(.01); ped.spin.add(dsp);
    }
    focusing = true; touched = true;
    fx = { t: 0, dsp: dsp, ped: ped, faces: faces, pts: pts, vel: vel, shock: shock, core: core, corona: corona };
  }
  function stepFx(dt) {
    if (!fx) return; fx.t += dt; var t = fx.t, ped = fx.ped;
    fx.faces.forEach(function (m, k) {
      var st = .15 + k * .17; if (t < st) return;
      var p = Math.min(1, (t - st) / .4);
      m.material.color.setHex(0xf2b705); m.material.emissive.setHex(0xe8a000);
      m.material.emissiveIntensity = .3 + 1.0 * (1 - p); m.material.transparent = true; m.material.opacity = 1 - .42 * p; m.material.depthWrite = false;
    });
    var cp = Math.min(1, Math.max(0, (t - .35) / .9)), ease = 1 - Math.pow(1 - cp, 3);
    fx.core.scale.setScalar(ease * (1.15 + .12 * Math.sin(t * 9))); fx.corona.scale.setScalar(ease * (1.0 + .18 * Math.sin(t * 6 + 1)));
    if (fx.dsp) { var dp = Math.min(1, Math.max(0, (t - .9) / .8)), de = 1 - Math.pow(1 - dp, 3); fx.dsp.scale.setScalar(de * (2.9 + .18 * Math.sin(t * 5))); fx.dsp.material.opacity = de; fx.core.material.opacity = .95 * (1 - .6 * de) } else fx.core.material.opacity = .95;
    fx.corona.material.opacity = .3 + .2 * Math.sin(t * 6);
    ped.spin.rotation.y += dt * (t < 1.8 ? 5 : 0);
    ped.spin.scale.setScalar(.7 * (1 + .28 * Math.sin(Math.min(t, 1) * Math.PI)));
    ped.ring.material.color.setHex(0xffe27a); ped.ring.scale.setScalar(1 + .25 * Math.sin(Math.min(t, 1) * Math.PI));
    ped.light.color.setHex(0xffe27a); ped.light.intensity = .9 + 3.5 * Math.max(0, 1 - t / 1.4);
    var a = fx.pts.geometry.attributes.position, i;
    for (i = 0; i < fx.vel.length / 3; i++) { a.setXYZ(i, a.getX(i) + fx.vel[i * 3] * dt, a.getY(i) + fx.vel[i * 3 + 1] * dt - dt * .6 * t, a.getZ(i) + fx.vel[i * 3 + 2] * dt) }
    a.needsUpdate = true; fx.pts.material.opacity = Math.max(0, 1 - t / 2);
    fx.shock.scale.setScalar(1 + t * 5.5); fx.shock.material.opacity = Math.max(0, .9 - t / 1.1);
    if (t > 2.9) { cur.group.remove(fx.pts); cur.group.remove(fx.shock); ped.light.intensity = 1.6; fx = null }
  }

  /* ---------- 방 바꾸기 ---------- */
  function clearScene() {
    if (!cur) return; if (world) { scene.remove(world); world.traverse(function (o) { if (o.geometry) o.geometry.dispose(); if (o.material) { (Array.isArray(o.material) ? o.material : [o.material]).forEach(function (m) { if (m.map) m.map.dispose(); m.dispose() }) } }); world = null } scene.remove(cur.group);
    cur.group.traverse(function (o) { if (o.geometry) o.geometry.dispose(); if (o.material) { (Array.isArray(o.material) ? o.material : [o.material]).forEach(function (m) { if (m.map) m.map.dispose(); m.dispose() }) } });
    cur = null; target = null;
  }
  function parseFig(code) {
    var m = /^\s*3d:\s*(prism|pyramid|frustum)\s*\(\s*(\d+)/i.exec(String(code || ""));
    if (!m) return null; var n = Math.max(3, Math.min(8, parseInt(m[2], 10) || 4));
    return { kind: m[1].toLowerCase(), n: n };
  }
  function enter(i, o) {
    opts = o || {}; panel = false; paused = false; lobbyOn = false; lobbyPads = [];
    closeUse(true); useAfter = null; if (cardEl && cardEl.parentNode) cardEl.parentNode.removeChild(cardEl); cardEl = null; cardAfter = null; if (giftEl && giftEl.parentNode) giftEl.parentNode.removeChild(giftEl);
    if (logBtn) logBtn.style.display = 'none'; if (bagEl) bagEl.style.display = 'none';
    K = (opts.lobby ? 2.175 : 4.35); KS = K / 2.175;   // 방 크기: 장치 방과 마지막 방은 2배, 로비는 그대로
    var R = roomList()[i]; curIdx = i; clearScene(); if (shardEl) shardEl.style.display = 'none'; figSpec = parseFig(opts.figure);
    scene.background = new THREE.Color(R.fog); scene.fog = new THREE.Fog(R.fog, 9 * K, 22 * K);
    [].slice.call(scene.children).forEach(function (c) { if (c.isLight) scene.remove(c) });
    scene.add(new THREE.AmbientLight(R.amb, .55));
    lastPed = null; fx = null; cur = R.build(); cur.ped = lastPed; cur.group.scale.setScalar(K); scene.add(cur.group); world = new THREE.Group(); scene.add(world);
    if (arriveH) { clearTimeout(arriveH); arriveH = null } portal = null; fin = null; avOn = false; av = null; orc = null; clue = null; plats = []; star = null; dev = null; gnd = 0; cine = null; near = false; busy = null; remotes = {}; obs = []; rideO = null; try { if (window.Sfx) Sfx.humStop() } catch (e) { } meSay = null; meSayT = 0; lastSent = ''; stage = 'clue';
    if (opts.lobby) addLobby(R); else if (opts.final) addFinal(R); else if (!opts.noTarget) addTarget(R);
    if (joyEl) joyEl.style.display = (avOn ? 'block' : 'none'); if (palEl) palEl.style.display = 'none';
    roomT0 = performance.now(); focusing = false; chipTxt = '';
    yaw = 0; pitch = .02; touched = false;
    if (opts.noTarget) { touched = true; pitch = .08 }   // 자물쇠 화면: 문 정면을 보여 준다
    updateChip(true); fit();
  }

  /* ---------- 화면 붙이기, 조작 ---------- */
  function fit() { if (!view || !renderer) return; var w = view.clientWidth || 320, h = view.clientHeight || 320; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix() }
  var ro = null; function noCtx(e) { e.preventDefault() }
  function mount(host) {
    if (!renderer) {
      var coarse = window.matchMedia && matchMedia('(pointer:coarse)').matches;
      renderer = new THREE.WebGLRenderer({ antialias: !coarse, powerPreference: 'high-performance' });
      if (!renderer.getContext()) throw new Error('WebGL을 쓸 수 없어요');
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2));
      renderer.domElement.style.cssText = 'display:block;width:100%;height:100%';
    }
    if (!chip) { chip = document.createElement('div'); chip.className = 'r3chip'; chip.hidden = true }
    if (view) { view.removeEventListener('pointerdown', down); view.removeEventListener('pointermove', move); view.removeEventListener('pointerup', upEv); view.removeEventListener('pointercancel', up); view.removeEventListener('contextmenu', noCtx) }
    view = host;
    host.insertBefore(renderer.domElement, host.firstChild); host.appendChild(chip); chip.style.bottom = 'auto'; chip.style.top = '14px';
    if (!toastEl) { toastEl = document.createElement('div'); toastEl.style.cssText = 'position:absolute;left:50%;top:62px;transform:translateX(-50%);max-width:78%;background:rgba(25,16,6,.82);color:#ffeec0;font-weight:700;font-size:18px;line-height:1.5;padding:10px 20px;border-radius:14px;text-align:center;pointer-events:none;opacity:0;transition:opacity .5s;z-index:3;border:1px solid rgba(255,226,140,.5)' }
    host.appendChild(toastEl); makeJoy(host);

    host.style.touchAction = 'none'; host.style.userSelect = 'none'; host.style.webkitUserSelect = 'none'; host.style.webkitTouchCallout = 'none'; host.style.overscrollBehavior = 'none';
    view.addEventListener('pointerdown', down); view.addEventListener('pointermove', move); view.addEventListener('pointerup', upEv); view.addEventListener('pointercancel', up); view.addEventListener('contextmenu', noCtx);
    if (ro) ro.disconnect();
    if (window.ResizeObserver) { ro = new ResizeObserver(fit); ro.observe(host) }
    fit();
  }
  function hostPt(e) { var r = view.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width } }
  function showJoy(on) { if (joyBase) joyBase.style.display = on ? 'block' : 'none' }
  function endJoy() { joyId = null; joy.x = joy.y = 0; if (joyKnob) { joyKnob.style.left = '37px'; joyKnob.style.top = '37px' } showJoy(false) }
  function down(e) {
    if (e.cancelable) e.preventDefault();
    if (avOn && !panel && !cine) {
      var q = hostPt(e);
      if (hintLbl && !hintHide) { hintHide = 1; hintLbl.style.opacity = '0' }
      try { view.setPointerCapture(e.pointerId) } catch (x) { }
      var left = (e.pointerType !== 'mouse') && q.x < q.w / 2;
      if (left && joyId === null) { joyId = e.pointerId; jOx = q.x; jOy = q.y; joyBase.style.left = (q.x - 64) + 'px'; joyBase.style.top = (q.y - 64) + 'px'; joyKnob.style.left = '37px'; joyKnob.style.top = '37px'; showJoy(true); joy.x = joy.y = 0; return }
      if (!left && lookId === null) { lookId = e.pointerId; lkx = e.clientX; lky = e.clientY; dn.x = e.clientX; dn.y = e.clientY; drag = true; return }
      return;
    }
    if (!touched) { yaw = sway((performance.now() - startT) / 1000) }
    drag = true; touched = true; lx = e.clientX; ly = e.clientY; dn.x = e.clientX; dn.y = e.clientY; focusing = false;
    try { view.setPointerCapture(e.pointerId) } catch (x) { }
  }
  function move(e) {
    if (avOn) {
      if (e.pointerId === joyId) {
        var q = hostPt(e), dx = (q.x - jOx) / 50, dy = (q.y - jOy) / 50, l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l }
        joy.x = dx; joy.y = -dy; joyKnob.style.left = (37 + dx * 37) + 'px'; joyKnob.style.top = (37 + dy * 37) + 'px'
      }
      else if (e.pointerId === lookId) { camTh -= (e.clientX - lkx) * 0.009; camP = Math.max(.02, Math.min(.75, camP + (e.clientY - lky) * 0.004)); lkx = e.clientX; lky = e.clientY }
      return
    }
    if (!drag) return;
    yaw += (e.clientX - lx) * 0.006; pitch = Math.max(-0.9, Math.min(0.9, pitch + (e.clientY - ly) * 0.005)); lx = e.clientX; ly = e.clientY
  }
  function up(e) {
    if (e && e.pointerId === joyId) { endJoy(); return }
    if (e && e.pointerId === lookId) { lookId = null; drag = false; return }
    drag = false
  }
  function upEv(e) {
    var wasLook = (e.pointerId === lookId);
    up(e);
    if (Math.hypot(e.clientX - dn.x, e.clientY - dn.y) < 8 && (!avOn || wasLook || e.pointerType === 'mouse')) pick(e)
  }
  window.addEventListener('resize', fit);

  var last = performance.now(), qn = 0;
  var slowT = 0, lowQ = false;
  document.addEventListener('touchmove', function (e) { if (avOn && !panel && view && view.contains(e.target) && e.cancelable) e.preventDefault() }, { passive: false });
  document.addEventListener('gesturestart', function (e) { if (avOn && view && view.contains(e.target)) e.preventDefault() });
  function loop(now) {
    requestAnimationFrame(loop);
    var raw = (now - last) / 1000; var dt = Math.min(.05, raw); last = now;
    if (!lowQ && renderer && !document.hidden) { if (raw > .034 && raw < 1) { slowT += raw; if (slowT > 2.5) { lowQ = true; renderer.setPixelRatio(1); fit() } } else slowT = Math.max(0, slowT - raw * 2) }
    if (!renderer || !view || paused || !cur || document.hidden || !view.offsetParent) return;
    var t = (now - startT) / 1000;
    cur.update(t, dt); stepFx(dt);
    if (Math.floor(t * 4) !== qn) { qn = Math.floor(t * 4); updateChip() }
    if (avOn && av) { stepAvatar(t, dt) }
    else { var yy = (!touched && !reduce) ? sway(t) : yaw; camera.position.set(0, 1.6, 0); camera.rotation.set(pitch, yy, 0) }
    renderer.render(scene, camera);
  }
  requestAnimationFrame(loop);

  return {
    ok: true, mount: mount, enter: enter,
    panelOpen: function (b) { panel = !!b; if (!b && joyEl && avOn) joyEl.style.display = 'block'; if (b) { endJoy(); lookId = null; drag = false } if (b && joyEl) { joy.x = joy.y = 0; joyEl.style.display = 'none' } updateChip(true) },
    solve: function (digit) { if (target) { target.solved = true; near = false } if (avOn) { cine = { t: 0, x: 0, y: 2.7 * K, z: 1.6 * K }; if (joyEl) joyEl.style.display = 'none' } if (cur && cur.ped && !fx) startFx(digit); updateChip(true) },
    openDoor: function () { if (cur && cur.openDoor) cur.openDoor() },
    finalDone: finalDone, finalOpen: finalOpen, openPortal: openPortal, __portal: function () { return portal }, __fin: function () { return fin },
    pause: function (b) { paused = !!b },
    logStory: function (lines) { storyLog = []; bag = []; (lines || []).forEach(function (t) { storyLog.push(t) }) },
    __give: function (d) { giveItem(d) }, __avRot: function (r) { if (av) av.rotation.y = r }, __card: function () { return !!cardEl }, __closeCard: function () { closeMission(); if (useEl && useEl._finish) useEl._finish() }, __bag: function () { return bag.slice() },
    setRemote: setRemote,
    chain: chainDev, DEVINFO: DEVINFO, itemName: itemName,
    setScenario: function (id) { SCN = (TH[id] || id === 'lab') ? id : 'pyramid' },
    __dbg: function () { return { dev: dev, stage: stage, jy: jy, gnd: gnd } },
    __tp: function (x, z) { if (av) { av.position.set(x, 0, z) } },
    __st: function () { return { x: av.position.x, y: jy, gnd: gnd, stage: stage, star: !!star && star.done } },
    __jump: function () { vy = 6.2 },
    __dev: function () { return dev ? { type: dev.type, r: dev.rings && dev.rings.map(function (r) { return [r.x, r.z] }), w: dev.wpos && [dev.wpos.x, dev.wpos.z], pd: dev.pads && dev.pads.map(function (r) { return [r.x, r.z] }), sq: dev.seq && dev.seq(), dbg: dev.dbg && dev.dbg(), cn: dev.coins && dev.coins.map(function (c) { return [c.x, c.z] }), cg: dev.padf && dev.padf(), d2: opts._d2done } : null },
    __setcam: function (th, p) { camTh = th; camP = p },
    __cam: function () { return { th: camTh, p: camP, joy: [joy.x, joy.y] } }, __obs: function () { return obs.map(function (o) { return [Math.round(o.x * 10) / 10, Math.round(o.z * 10) / 10, o.r, o.h, o.mv ? 1 : 0] }) },
    __goto: function (w) { var T = w === 'oracle' ? orc : clue; if (!av || !T) return; var d = Math.hypot(T.pos.x, T.pos.z); av.position.set(T.pos.x * (1 - 1.6 / d), 0, T.pos.z * (1 - 1.6 / d)) },
    __nearOracle: function () { if (av && orc) { var d = Math.hypot(orc.pos.x, orc.pos.z); av.position.set(orc.pos.x * (1 - 1.6 / d), 0, orc.pos.z * (1 - 1.6 / d)) } }
  };
})();