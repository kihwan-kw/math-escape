/* Rooms3d.js v7 (2026-12-08) 점프·달리기·시점 버튼·단서 이야기·이모티콘·친구 아바타 */
/* rooms3d.js — 수학 방탈출: 벽의 문양을 만지면 문제가 열리는 3D 방 5개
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


    /* ---------- 만지면 문제가 나오는 문양 ---------- */
    function haloTex() { var c = document.createElement('canvas'); c.width = c.height = 128; var x = c.getContext('2d'); var g = x.createRadialGradient(64, 64, 6, 64, 64, 62); g.addColorStop(0, 'rgba(255,235,150,.95)'); g.addColorStop(.5, 'rgba(255,200,70,.45)'); g.addColorStop(1, 'rgba(255,200,70,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c) }
    function wrap(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a }
    function sway(t) { return Math.sin(t * .35) * .55 }

    /* ---------- 캐릭터(아바타) ---------- */
    var av = null, joy = { x: 0, y: 0 }, keys = {}, camTh = 0, camP = .25, orc = null, clue = null, stage = 'clue', cine = null, near = false, hintOver = '', hintT = 0, joyEl = null, avOn = false, avSpd = 0;
    var K = 1.45, world = null, plats = [], star = null, gnd = 0, busy = null, runOn = false, vy = 0, jy = 0, camDir = 0, toastEl = null, toastT = 0, btnAct = null, btnRun = null, palEl = null, meSay = null, meSayT = 0, danceT = 0, remotes = {}, stT = 0, lastSent = '', orcRise = -1, burst = null;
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
    function makeAvatar(col, name) {
        var g = new THREE.Group();
        var skin = mat(0xf2c9a0, { roughness: .7 }), shirt = mat(col || 0x2b6fd6, { roughness: .6 }), pants = mat(0x2a2f45), hair = mat(0x2a1a0e), bag = mat(0xb8861b, { roughness: .5 });
        var body = new THREE.Mesh(new THREE.CylinderGeometry(.24, .28, .72, 14), shirt); body.position.y = .98; g.add(body);
        var head = new THREE.Mesh(new THREE.SphereGeometry(.24, 18, 14), skin); head.position.y = 1.56; g.add(head);
        var hr = new THREE.Mesh(new THREE.SphereGeometry(.26, 18, 10, 0, Math.PI * 2, 0, Math.PI * .55), hair); hr.position.y = 1.58; hr.rotation.x = -.25; g.add(hr);
        [-1, 1].forEach(function (sx) { var e = new THREE.Mesh(new THREE.SphereGeometry(.035, 8, 8), mat(0x111111)); e.position.set(sx * .09, 1.58, .215); g.add(e) });
        var bp = new THREE.Mesh(new THREE.BoxGeometry(.34, .42, .17), bag); bp.position.set(0, 1.0, -.27); g.add(bp);
        var legs = [], arms = [];
        [-1, 1].forEach(function (sx) {
            var lg = new THREE.Group(); lg.position.set(sx * .12, .64, 0); var l = new THREE.Mesh(new THREE.CylinderGeometry(.09, .08, .62, 10), pants); l.position.y = -.31; lg.add(l);
            var sh = new THREE.Mesh(new THREE.BoxGeometry(.17, .1, .28), mat(0x3a2412)); sh.position.set(0, -.62, .04); lg.add(sh); g.add(lg); legs.push(lg);
            var ar = new THREE.Group(); ar.position.set(sx * .34, 1.27, 0); var a = new THREE.Mesh(new THREE.CylinderGeometry(.065, .06, .55, 10), shirt); a.position.y = -.26; ar.add(a);
            var hd = new THREE.Mesh(new THREE.SphereGeometry(.07, 8, 8), skin); hd.position.y = -.56; ar.add(hd); g.add(ar); arms.push(ar);
        });
        var sh = new THREE.Mesh(new THREE.CircleGeometry(.42, 20), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .35, depthWrite: false })); sh.rotation.x = -Math.PI / 2; sh.position.y = .015; g.add(sh);
        g.userData = { legs: legs, arms: arms, body: body, shadow: sh, bubble: null, bubbleT: 0, wave: 0, dance: 0 };
        if (name) { var nt = textSprite(name, '#ffffff', 'rgba(20,20,30,.62)', 30); nt.position.y = 2.15; nt.scale.multiplyScalar(.8); g.add(nt) }
        return g;
    }
    function say(g, txt, sec) {
        var u = g.userData; if (u.bubble) { g.remove(u.bubble); if (u.bubble.material.map) u.bubble.material.map.dispose(); u.bubble.material.dispose(); u.bubble = null }
        var sp = textSprite(txt, '#2a1a02', 'rgba(255,248,220,.96)', /^[^A-Za-z0-9가-힣]+$/.test(txt) ? 54 : 34); sp.position.y = 2.65; g.add(sp); u.bubble = sp; u.bubbleT = sec || 3.2;
    }
    function animAvatar(g, t, dt, spd, run, jump) {
        var u = g.userData, f = run ? 15 : 10, sw = Math.sin(t * f) * (run ? .95 : .7) * spd;
        u.legs[0].rotation.x = sw; u.legs[1].rotation.x = -sw; u.arms[0].rotation.x = -sw * .8; u.arms[1].rotation.x = sw * .8;
        if (jump) { u.legs[0].rotation.x = -.5; u.legs[1].rotation.x = .3; u.arms[0].rotation.x = -2.6; u.arms[1].rotation.x = -2.6 }
        if (u.wave > 0) { u.wave -= dt; u.arms[1].rotation.x = -2.7; u.arms[1].rotation.z = Math.sin(t * 14) * .6 } else u.arms[1].rotation.z = 0;
        if (u.dance > 0) { u.dance -= dt; u.arms[0].rotation.x = -2.5 + Math.sin(t * 9) * .5; u.arms[1].rotation.x = -2.5 - Math.sin(t * 9) * .5; u.legs[0].rotation.x = Math.sin(t * 9) * .6; u.legs[1].rotation.x = -Math.sin(t * 9) * .6; g.rotation.y += dt * 5; g.userData.body.rotation.z = Math.sin(t * 9) * .15 } else g.userData.body.rotation.z = 0;
        if (u.bubble) { u.bubbleT -= dt; if (u.bubbleT <= 0) { g.remove(u.bubble); u.bubble.material.map.dispose(); u.bubble.material.dispose(); u.bubble = null } else u.bubble.position.y = 2.65 + Math.sin(t * 3) * .03 }
    }
    function doEmote(code, txt) {
        if (!av) return;
        say(av, txt, 3.4); if (code === 'dance') av.userData.dance = 3; if (code === 'wave') av.userData.wave = 2.2;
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
        r.tx = d.x || 0; r.tz = d.z || 0; r.try_ = d.ry || 0; r.run = !!d.run; r.jmp = d.j || 0; r.y = d.y || 0;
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
    var STORY = {
        enter: ['모래 먼지가 자욱한 방… 어디선가 모래가 흘러내리는 소리가 들립니다. 바닥에 반짝이는 것이 없는지 찾아보세요.',
            '사방이 거울로 가득한 방. 깨진 거울 조각 하나가 바닥에서 희미하게 빛납니다.',
            '숨 막히는 열기가 느껴집니다. 꺼져 가는 불씨가 어딘가에 남아 있을 거예요.',
            '금은보화가 가득한 방. 낡은 손잡이가 어딘가 숨어 있다는 소문이 있습니다.'],
        again: ['또 다른 모래 더미가 반짝입니다. 찾아보세요!', '새 거울 조각이 빛나고 있어요.', '불씨가 다시 깜박입니다.', '또 다른 손잡이가 보입니다.'],
        label: ['⛏ 모래 파기', '🧽 닦아 보기', '💨 불씨 살리기', '🔧 손잡이 당기기'],
        work: ['영차영차… 모래를 파헤칩니다!', '소매로 조각을 쓱쓱 닦아 봅니다…', '후우—! 불씨에 숨을 불어 넣습니다…', '으랏차! 녹슨 손잡이를 힘껏 당깁니다!'],
        found: ['모래 속에서 오래된 석판이 솟아올랐습니다! 그 위에 문제가 새겨져 있어요.',
            '조각이 눈부시게 빛나며 거울 속에 문제가 떠올랐습니다!',
            '화르륵! 화로에 불이 붙고 불길 속에 문제가 나타났습니다!',
            '철컹! 보물 상자가 활짝 열리고 문제 두루마리가 빛납니다!']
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
        if (!toastEl) return; toastEl.textContent = txt; toastEl.style.opacity = '1'; toastEl.style.transform = 'translateX(-50%) translateY(0)'; toastT = performance.now() + (sec || 5) * 1000;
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
        star.done = true; toast('⭐ 점프 성공! 높은 곳에 숨은 별을 잡았어요!', 3);
        clue.done = true; busy = null; finishClue(); updateChip(true);
    }
    function addTarget(R) {
        var deg = (typeof opts.glyphDeg === 'number') ? opts.glyphDeg : R.gdeg;
        var idx = Math.min(curIdx, 3);
        orc = buildOracle(idx); place(orc.group, deg, 6.3 * K, 0); world.add(orc.group);
        orc.pos = new THREE.Vector3(); orc.group.getWorldPosition(orc.pos); orc.group.visible = false; orc.group.scale.setScalar(.01);
        var cdeg = deg + ((deg > 0) ? -125 : 125); if (cdeg > 180) cdeg -= 360; if (cdeg < -180) cdeg += 360;
        clue = buildClue(idx); place(clue.group, cdeg, 5.9 * K, 0); world.add(clue.group);
        clue.pos = new THREE.Vector3(); clue.group.getWorldPosition(clue.pos);
        buildCourse(deg > 0 ? 1 : -1, clue.col);
        stage = 'clue'; orcRise = -1; burst = null;
        target = { deg: deg * Math.PI / 180, solved: false, objs: [orc.hit] };
        av = makeAvatar(colOf(opts.me && opts.me.id) || 0x2b6fd6, null); av.position.set(0, 0, 4.4 * K); av.rotation.y = Math.PI; world.add(av);
        camTh = 0; camP = .28; avOn = true; near = false; cine = null; busy = null; vy = 0; jy = 0; gnd = 0; remotes = {};
        camera.position.set(0, 2.6, 4.4 * K + 4.4);
        toast(opts.again ? STORY.again[idx] : STORY.enter[idx], opts.again ? 3.5 : 7);
    }
    function curT() { return stage === 'clue' ? clue : orc }
    function pick(e) {
        if (!avOn || panel || cine || busy) return;
        var r = view.getBoundingClientRect();
        ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
        var objs = []; if (stage === 'oracle') objs = target.objs; else { clue.group.traverse(function (o) { if (o.isMesh) objs.push(o) }) }
        if (objs.length && ray.intersectObjects(objs, false).length) { if (near) doAction(); else { hintOver = '더 가까이 다가가 보세요 🚶'; hintT = performance.now() } }
    }
    function doAction() {
        if (!avOn || panel || cine || busy) return;
        if (!near) { hintOver = '빛나는 곳으로 더 가까이 가 보세요 🚶'; hintT = performance.now(); return }
        if (stage === 'clue') { busy = { t: 0, dur: 1.7 }; toast(STORY.work[Math.min(curIdx, 3)], 2.2); av.rotation.y = Math.atan2(clue.pos.x - av.position.x, clue.pos.z - av.position.z) }
        else if (stage === 'oracle') openQ();
    }
    function finishClue() {
        stage = 'oracle'; clue.done = true; orc.group.visible = true; orcRise = 0; if (star) { star.done = true; star.obj.visible = false }
        toast(STORY.found[Math.min(curIdx, 3)], 6);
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
        var lab = stage === 'clue' ? STORY.label[Math.min(curIdx, 3)] : '✋ 문제 열기';
        if (btnAct) { var on = near && !panel && !busy && !(target && target.solved); btnAct.textContent = on ? lab : '✋'; btnAct.style.background = on ? 'linear-gradient(#ffe27a,#e0a92a)' : 'rgba(255,236,170,.35)'; btnAct.style.width = on ? '124px' : '92px'; btnAct.style.borderRadius = on ? '46px' : '50%'; btnAct.style.fontSize = on ? '19px' : '30px' }
        if (!chip) return;
        if (panel || cine) { chip.hidden = true; return }
        chip.hidden = false;
        var txt;
        if (target.solved) txt = '열쇠 조각을 얻었어요 🔑';
        else if (hintOver && performance.now() - hintT < 2200) txt = hintOver;
        else if (near) txt = stage === 'clue' ? '👉 오른쪽 아래 버튼을 눌러 보세요' : '👉 오른쪽 아래 버튼으로 문제 열기';
        else if (performance.now() - roomT0 < 5000) txt = '🚶 조이스틱으로 걸어 다니며 단서를 찾아보세요';
        else if (stage === 'clue' && star && !star.done && Math.floor(performance.now() / 5000) % 3 === 1) txt = '⭐ 높은 곳에도 단서가! 점프 버튼으로 올라가 보세요';
        else {
            var T = curT(), s = Math.sin(camTh), c = Math.cos(camTh), vx = T.pos.x - av.position.x, vz = T.pos.z - av.position.z;
            var cr = -s * vz - (-c) * vx, dt = -s * vx + (-c) * vz, L = Math.hypot(vx, vz) || 1;
            txt = (dt > 0 && Math.abs(cr) < .3 * L) ? '빛나는 곳이 앞쪽에 있어요 ▲' : (cr > 0 ? '빛나는 곳이 오른쪽에 있어요 ▶' : '◀ 빛나는 곳이 왼쪽에 있어요');
        }
        chip.style.pointerEvents = 'none';
        if (txt !== chipTxt || force) { chip.textContent = txt; chipTxt = txt }
    }
    function mkBtn(txt, css) { var b = document.createElement('div'); b.textContent = txt; b.style.cssText = 'position:absolute;display:flex;align-items:center;justify-content:center;text-align:center;font-weight:800;color:#2a1a02;background:rgba(255,236,170,.35);border:3px solid rgba(255,226,140,.8);box-shadow:0 2px 8px rgba(0,0,0,.45);user-select:none;-webkit-user-select:none;touch-action:none;pointer-events:auto;cursor:pointer;' + css; return b }
    function holdBtn(b, on, off) {
        ['pointerdown'].forEach(function (n) { b.addEventListener(n, function (e) { e.stopPropagation(); e.preventDefault(); try { b.setPointerCapture(e.pointerId) } catch (x) { } on() }) });
        ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) { b.addEventListener(n, function (e) { e.stopPropagation(); if (off) off() }) });
        b.addEventListener('pointermove', function (e) { e.stopPropagation() });
    }
    function makeJoy(host) {
        if (joyEl && joyEl.parentNode) joyEl.parentNode.removeChild(joyEl);
        var ui = document.createElement('div'); ui.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:4;display:none';
        /* 조이스틱 */
        var b = document.createElement('div');
        b.style.cssText = 'position:absolute;left:26px;bottom:26px;width:128px;height:128px;border-radius:50%;background:rgba(255,236,170,.18);border:3px solid rgba(255,226,140,.55);touch-action:none;pointer-events:auto';
        var k = document.createElement('div'); k.style.cssText = 'position:absolute;left:37px;top:37px;width:54px;height:54px;border-radius:50%;background:rgba(255,226,140,.9);box-shadow:0 2px 8px rgba(0,0,0,.5);pointer-events:none';
        b.appendChild(k); var act = false;
        function set(e) {
            var r = b.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, dx = (e.clientX - cx) / 50, dy = (e.clientY - cy) / 50, l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l }
            joy.x = dx; joy.y = -dy; k.style.left = (37 + dx * 37) + 'px'; k.style.top = (37 + dy * 37) + 'px'
        }
        b.addEventListener('pointerdown', function (e) { e.stopPropagation(); act = true; try { b.setPointerCapture(e.pointerId) } catch (x) { } set(e) });
        b.addEventListener('pointermove', function (e) { e.stopPropagation(); if (act) set(e) });
        function end(e) { e.stopPropagation(); act = false; joy.x = joy.y = 0; k.style.left = '37px'; k.style.top = '37px' }
        b.addEventListener('pointerup', end); b.addEventListener('pointercancel', end); ui.appendChild(b);
        /* 행동 · 점프 · 달리기 */
        btnAct = mkBtn('✋', 'right:26px;bottom:26px;width:92px;height:92px;border-radius:50%;font-size:30px;transition:width .15s');
        holdBtn(btnAct, function () { doAction() }); ui.appendChild(btnAct);
        var bj = mkBtn('⤒\n점프', 'right:30px;bottom:140px;width:72px;height:72px;border-radius:50%;font-size:15px;white-space:pre');
        holdBtn(bj, function () { if (avOn && !panel && !cine && !busy && jy <= gnd + 0.001) { vy = 6.2 } }); ui.appendChild(bj);
        btnRun = mkBtn('🏃\n달리기', 'right:118px;bottom:136px;width:72px;height:72px;border-radius:50%;font-size:14px;white-space:pre');
        holdBtn(btnRun, function () { runOn = !runOn; btnRun.style.background = runOn ? 'linear-gradient(#ffe27a,#e0a92a)' : 'rgba(255,236,170,.35)' }); ui.appendChild(btnRun);
        /* 시점 돌리기(캐릭터는 그대로) */
        var bl = mkBtn('↶', 'left:26px;bottom:170px;width:60px;height:60px;border-radius:50%;font-size:28px'), br = mkBtn('↷', 'left:94px;bottom:170px;width:60px;height:60px;border-radius:50%;font-size:28px');
        holdBtn(bl, function () { camDir = -1 }, function () { camDir = 0 }); holdBtn(br, function () { camDir = 1 }, function () { camDir = 0 });
        var cl = document.createElement('div'); cl.textContent = '시점'; cl.style.cssText = 'position:absolute;left:26px;bottom:236px;width:128px;text-align:center;font-size:13px;font-weight:800;color:#ffe9a8;text-shadow:0 1px 3px #000;pointer-events:none';
        ui.appendChild(bl); ui.appendChild(br); ui.appendChild(cl);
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
        if (avOn && (k === ' ' || k === 'e' || k === 'enter')) { e.preventDefault(); if (k === ' ') { if (!panel && !cine && !busy && jy <= gnd + .001) vy = 6.2 } else doAction() }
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
            if (busy.t >= busy.dur) { busy = null; av.rotation.x = 0; finishClue(); updateChip(true) }
        } else if (!panel && !cine && l > .08) {
            var sn = Math.sin(camTh), cs = Math.cos(camTh);
            var dx = (-sn) * my + cs * mx, dz = (-cs) * my + (-sn) * mx, sp = runOn ? 7.0 : 4.0;
            p.x += dx * sp * dt; p.z += dz * sp * dt;
            var ta = Math.atan2(dx, dz), da = wrap(ta - av.rotation.y); av.rotation.y += da * Math.min(1, dt * 12);
            avSpd = Math.min(1, avSpd + dt * 6);
            if (my > .5 && Math.abs(mx) < .35) camTh += wrap(av.rotation.y + Math.PI - camTh) * Math.min(1, dt * 1.8);   // 앞으로 걸으면 시선이 캐릭터 뒤로 따라옴
        } else avSpd = Math.max(0, avSpd - dt * 8);
        /* 발판: 위에서는 설 수 있고, 옆에서는 막힌다 */
        var g0 = 0, pi;
        for (pi = 0; pi < plats.length; pi++) {
            var P = plats[pi], pdx = p.x - P.x, pdz = p.z - P.z, pdd = Math.hypot(pdx, pdz);
            if (pdd < P.r + .25) { if (jy >= P.top - .3) g0 = Math.max(g0, P.top); else if (pdd > 0) { var pk = (P.r + .25) / pdd; p.x = P.x + pdx * pk; p.z = P.z + pdz * pk } }
        }
        gnd = g0;
        if (vy !== 0 || jy > gnd + .001) { vy -= 15 * dt; jy += vy * dt; if (jy <= gnd) { jy = gnd; vy = 0 } }
        if (jy < gnd) jy = gnd;
        if (star && !star.done && stage === 'clue' && !busy) { var sdx = p.x - star.x, sdz = p.z - star.z; if (Math.hypot(sdx, sdz) < .95 && jy >= star.top + .3) collectStar() }
        var rr = Math.hypot(p.x, p.z), RB = 7.7 * K; if (rr > RB) { p.x *= RB / rr; p.z *= RB / rr }
        var px = p.x, pz = p.z + 3.4 * K, pd = Math.hypot(px, pz), PR = 1.35 * K; if (pd < PR && pd > 0 && jy < .5 && gnd === 0) { p.x = px / pd * PR; p.z = pz / pd * PR - 3.4 * K }
        [clue, orc].forEach(function (T, q) { if (!T || (q === 1 && stage === 'clue')) return; var ox = p.x - T.pos.x, oz = p.z - T.pos.z, od = Math.hypot(ox, oz), rad = q ? .95 : .7; if (od < rad && od > 0 && jy < .4) { p.x = T.pos.x + ox / od * rad; p.z = T.pos.z + oz / od * rad } });
        if (!busy) animAvatar(av, t, dt, avSpd, runOn && avSpd > .2, jy > gnd + .02); else { if (u.bubble) animAvatar(av, t, dt, 0, false, false) }
        if (!busy && av.rotation.x) av.rotation.x = 0;
        av.position.y = jy + (jy > gnd + .001 ? 0 : Math.abs(Math.sin(t * (runOn ? 15 : 10))) * .05 * avSpd);
        u.shadow.scale.setScalar(Math.max(.5, 1 - (jy - gnd) * .5));
        if (star && !star.done) { star.t += dt; star.spin.rotation.y = star.t * 2.2; star.obj.position.y = star.y + Math.sin(star.t * 2.6) * .1 }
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
        if (burst) { burst.t += dt; var a = burst.pts.geometry.attributes.position, i2; for (i2 = 0; i2 < burst.vel.length / 3; i2++)a.setXYZ(i2, a.getX(i2) + burst.vel[i2 * 3] * dt, a.getY(i2) + (burst.vel[i2 * 3 + 1] - burst.t * 5) * dt, a.getZ(i2) + burst.vel[i2 * 3 + 2] * dt); a.needsUpdate = true; burst.pts.material.opacity = Math.max(0, 1 - burst.t / 1.6); if (burst.t > 1.7) { cur.group.remove(burst.pts); burst = null } }
        stepRemotes(t, dt);
        if (toastEl && toastT && performance.now() > toastT) { toastEl.style.opacity = '0'; toastT = 0 }
        // 내 상태 보내기(1초에 약 4번, 바뀔 때만)
        stT += dt; if (stT > .25 && opts.onState) { stT = 0; var st = { x: Math.round(p.x * 100) / 100, z: Math.round(p.z * 100) / 100, ry: Math.round(av.rotation.y * 100) / 100, run: runOn && avSpd > .2 ? 1 : 0, j: jy > gnd + .02 ? 1 : 0, y: Math.round(jy * 100) / 100, say: meSay || '', sayT: meSayT || 0 }, js = JSON.stringify(st); if (js !== lastSent) { lastSent = js; opts.onState(st) } }
        // 카메라(3인칭: 캐릭터 뒤)
        var hgt = 1.3 + camP * 3.6, dist = 4.4;
        var tx = p.x + Math.sin(camTh) * dist, tz = p.z + Math.cos(camTh) * dist, tr = Math.hypot(tx, tz), RC = 8.5 * K; if (tr > RC) { tx *= RC / tr; tz *= RC / tr }
        if (cine) {
            cine.t += dt;
            camera.position.x += ((cine.x) - camera.position.x) * Math.min(1, dt * 3); camera.position.y += ((cine.y) - camera.position.y) * Math.min(1, dt * 3); camera.position.z += ((cine.z) - camera.position.z) * Math.min(1, dt * 3);
            camera.lookAt(0, 1.9 * K, -3.4 * K);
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
        opts = o || {}; panel = false; paused = false;
        var R = ROOMS[i]; curIdx = i; clearScene(); figSpec = parseFig(opts.figure);
        scene.background = new THREE.Color(R.fog); scene.fog = new THREE.Fog(R.fog, 9 * K, 22 * K);
        [].slice.call(scene.children).forEach(function (c) { if (c.isLight) scene.remove(c) });
        scene.add(new THREE.AmbientLight(R.amb, .55));
        lastPed = null; fx = null; cur = R.build(); cur.ped = lastPed; cur.group.scale.setScalar(K); scene.add(cur.group); world = new THREE.Group(); scene.add(world);
        avOn = false; av = null; orc = null; clue = null; plats = []; star = null; gnd = 0; cine = null; near = false; busy = null; remotes = {}; meSay = null; meSayT = 0; lastSent = ''; stage = 'clue';
        if (!opts.noTarget) addTarget(R);
        if (joyEl) joyEl.style.display = (avOn ? 'block' : 'none'); if (palEl) palEl.style.display = 'none';
        roomT0 = performance.now(); focusing = false; chipTxt = '';
        yaw = 0; pitch = .02; touched = false;
        if (opts.noTarget) { touched = true; pitch = .08 }   // 자물쇠 화면: 문 정면을 보여 준다
        updateChip(true); fit();
    }

    /* ---------- 화면 붙이기, 조작 ---------- */
    function fit() { if (!view || !renderer) return; var w = view.clientWidth || 320, h = view.clientHeight || 320; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix() }
    var ro = null;
    function mount(host) {
        if (!renderer) {
            renderer = new THREE.WebGLRenderer({ antialias: true });
            if (!renderer.getContext()) throw new Error('WebGL을 쓸 수 없어요');
            renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
            renderer.domElement.style.cssText = 'display:block;width:100%;height:100%';
        }
        if (!chip) { chip = document.createElement('div'); chip.className = 'r3chip'; chip.hidden = true }
        if (view) { view.removeEventListener('pointerdown', down); view.removeEventListener('pointermove', move); view.removeEventListener('pointerup', upEv); view.removeEventListener('pointercancel', up) }
        view = host;
        host.insertBefore(renderer.domElement, host.firstChild); host.appendChild(chip); chip.style.bottom = 'auto'; chip.style.top = '14px';
        if (!toastEl) { toastEl = document.createElement('div'); toastEl.style.cssText = 'position:absolute;left:50%;top:62px;transform:translateX(-50%);max-width:78%;background:rgba(25,16,6,.82);color:#ffeec0;font-weight:700;font-size:18px;line-height:1.5;padding:10px 20px;border-radius:14px;text-align:center;pointer-events:none;opacity:0;transition:opacity .5s;z-index:3;border:1px solid rgba(255,226,140,.5)' }
        host.appendChild(toastEl); makeJoy(host);

        host.style.touchAction = 'none';
        view.addEventListener('pointerdown', down); view.addEventListener('pointermove', move); view.addEventListener('pointerup', upEv); view.addEventListener('pointercancel', up);
        if (ro) ro.disconnect();
        if (window.ResizeObserver) { ro = new ResizeObserver(fit); ro.observe(host) }
        fit();
    }
    function down(e) {
        if (!touched) { yaw = sway((performance.now() - startT) / 1000) }
        drag = true; touched = true; lx = e.clientX; ly = e.clientY; dn.x = e.clientX; dn.y = e.clientY; focusing = false;
        try { view.setPointerCapture(e.pointerId) } catch (x) { }
    }
    function move(e) {
        if (!drag) return;
        if (avOn) { return }
        yaw += (e.clientX - lx) * 0.006; pitch = Math.max(-0.9, Math.min(0.9, pitch + (e.clientY - ly) * 0.005)); lx = e.clientX; ly = e.clientY
    }
    function up() { drag = false }
    function upEv(e) { up(); if (Math.hypot(e.clientX - dn.x, e.clientY - dn.y) < 8) pick(e) }
    window.addEventListener('resize', fit);

    var last = performance.now(), qn = 0;
    function loop(now) {
        requestAnimationFrame(loop);
        var dt = Math.min(.05, (now - last) / 1000); last = now;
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
        panelOpen: function (b) { panel = !!b; if (!b && joyEl && avOn) joyEl.style.display = 'block'; if (b && joyEl) { joy.x = joy.y = 0; joyEl.style.display = 'none' } updateChip(true) },
        solve: function (digit) { if (target) { target.solved = true; near = false } if (avOn) { cine = { t: 0, x: 0, y: 2.7 * K, z: 1.6 * K }; if (joyEl) joyEl.style.display = 'none' } if (cur && cur.ped && !fx) startFx(digit); updateChip(true) },
        openDoor: function () { if (cur && cur.openDoor) cur.openDoor() },
        pause: function (b) { paused = !!b },
        setRemote: setRemote,
        __tp: function (x, z) { if (av) { av.position.set(x, 0, z) } },
        __st: function () { return { x: av.position.x, y: jy, gnd: gnd, stage: stage, star: !!star && star.done } },
        __jump: function () { vy = 6.2 },
        __goto: function (w) { var T = w === 'oracle' ? orc : clue; if (!av || !T) return; var d = Math.hypot(T.pos.x, T.pos.z); av.position.set(T.pos.x * (1 - 1.6 / d), 0, T.pos.z * (1 - 1.6 / d)) },
        __nearOracle: function () { if (av && orc) { var d = Math.hypot(orc.pos.x, orc.pos.z); av.position.set(orc.pos.x * (1 - 1.6 / d), 0, orc.pos.z * (1 - 1.6 / d)) } }
    };
})();