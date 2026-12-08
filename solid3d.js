/* solid3d.js - 시트의 '그림파일' 칸에 적은 3d: 글자를 움직이는 입체도형으로 보여 주는 파일
   사용법: Solid3D.show(상자요소, "3d:pyramid(4)")  /  Solid3D.clear()
   먼저 three.js(r128)를 불러온 뒤에 이 파일을 불러와야 합니다. */
(function () {
    "use strict";
    if (!window.THREE) { window.Solid3D = { show: function () { return false; }, clear: function () { }, make: function () { return null; } }; return; }
    var GOLD = 0xe0a82e, DARK = 0x2a1d0e;
    var renderer = null, scene, camera, root, host = null, mod = null;
    var yaw = 0.6, pitch = 0.25, dragging = false, lx = 0, ly = 0, last = 0, ro = null;

    /* ---------- 공통 바탕 ---------- */
    function init() {
        if (renderer) return;
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        renderer.localClippingEnabled = true;
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        scene = new THREE.Scene();
        camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
        camera.position.set(0, 0.4, 10);
        scene.add(new THREE.AmbientLight(0xffffff, 0.8));
        var sun = new THREE.DirectionalLight(0xffffff, 0.85);
        sun.position.set(4, 6, 5); scene.add(sun);
        root = new THREE.Group(); scene.add(root);
        var c = renderer.domElement;
        c.style.cssText = "width:100%;height:100%;display:block;touch-action:none;cursor:grab";
        c.addEventListener("pointerdown", function (e) { dragging = true; lx = e.clientX; ly = e.clientY; try { c.setPointerCapture(e.pointerId); } catch (x) { } });
        c.addEventListener("pointermove", function (e) {
            if (!dragging) return;
            yaw += (e.clientX - lx) * 0.01;
            pitch = Math.max(-1.45, Math.min(1.45, pitch + (e.clientY - ly) * 0.01));
            lx = e.clientX; ly = e.clientY;
        });
        function stop() { dragging = false; }
        c.addEventListener("pointerup", stop); c.addEventListener("pointercancel", stop);
        requestAnimationFrame(loop);
    }
    function fit() {
        if (!host) return;
        var w = host.clientWidth || 300, h = host.clientHeight || 240;
        renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    }
    function disposeObj(o) {
        o.traverse(function (c) {
            if (c.geometry) c.geometry.dispose();
            if (c.material) (Array.isArray(c.material) ? c.material : [c.material]).forEach(function (m) { m.dispose(); });
        });
    }
    function clearRoot() {
        if (!root) return;
        [].slice.call(root.children).forEach(function (c) { root.remove(c); disposeObj(c); });
    }
    function loop(now) {
        requestAnimationFrame(loop);
        if (!mod || !host) return;
        var dt = Math.min(0.05, ((now || 0) - last) / 1000); last = now || 0;
        if (mod.update) mod.update(dt);
        if (!dragging && mod.spin) yaw += dt * 0.6;
        root.rotation.set(pitch, yaw, 0);
        root.updateMatrixWorld(true);
        if (mod.sync) mod.sync();
        renderer.render(scene, camera);
    }

    /* ---------- 다면체 ---------- */
    function polyData(kind, n) {
        var R = 1.5, h = 2.4, r2 = 0.55 * R, off = -Math.PI / 2, i, V, F = [];
        function ring(rad, y) {
            var a = []; for (var k = 0; k < n; k++) { var t = 2 * Math.PI * k / n + off; a.push(new THREE.Vector3(rad * Math.cos(t), y, rad * Math.sin(t))); }
            return a;
        }
        var bot = ring(R, -h / 2);
        if (kind === "pyramid") {
            V = bot.concat([new THREE.Vector3(0, h / 2, 0)]);
            var base = []; for (i = 0; i < n; i++) base.push(i); F.push(base);
            for (i = 0; i < n; i++) F.push([i, (i + 1) % n, n]);
        } else {
            V = bot.concat(ring(kind === "prism" ? R : r2, h / 2));
            var b = [], t2 = []; for (i = 0; i < n; i++) { b.push(i); t2.push(n + i); }
            F.push(b); F.push(t2);
            for (i = 0; i < n; i++) F.push([i, (i + 1) % n, n + (i + 1) % n, n + i]);
        }
        var seen = {}, E = [];
        F.forEach(function (f) {
            f.forEach(function (a, k) {
                var c = f[(k + 1) % f.length], key = a < c ? a + "-" + c : c + "-" + a;
                if (!seen[key]) { seen[key] = 1; E.push([a, c]); }
            });
        });
        return { V: V, F: F, E: E };
    }
    function makePoly(kind, n) {
        var d = polyData(kind, n), g = new THREE.Group();
        var col = { prism: 0xb5432f, pyramid: 0x1f4fa0, frustum: 0x13807f }[kind];
        d.F.forEach(function (f) {
            var pos = [];
            for (var k = 1; k < f.length - 1; k++) [f[0], f[k], f[k + 1]].forEach(function (ix) { pos.push(d.V[ix].x, d.V[ix].y, d.V[ix].z); });
            var geo = new THREE.BufferGeometry();
            geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.computeVertexNormals();
            g.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: col, roughness: 0.55, side: THREE.DoubleSide, flatShading: true, transparent: true, opacity: 0.93 })));
        });
        var lp = []; d.E.forEach(function (e) { var a = d.V[e[0]], b = d.V[e[1]]; lp.push(a.x, a.y, a.z, b.x, b.y, b.z); });
        var lg = new THREE.BufferGeometry(); lg.setAttribute("position", new THREE.Float32BufferAttribute(lp, 3));
        g.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: DARK })));
        return { obj: g, spin: true, yaw: 0.6, pitch: 0.3 };
    }

    /* ---------- 회전체 ---------- */
    function arcPts() { var a = []; for (var k = 0; k <= 32; k++) { var t = -Math.PI / 2 + Math.PI * k / 32; a.push([1.5 * Math.cos(t), 1.5 * Math.sin(t)]); } return a; }
    var PROF = {
        rect: { pts: [[0, -1.3], [1.2, -1.3], [1.2, 1.3], [0, 1.3]], color: 0xb5432f },
        triangle: { pts: [[0, -1.3], [1.5, -1.3], [0, 1.3]], color: 0x13807f },
        semicircle: { pts: arcPts(), color: 0x1f4fa0 },
        trapezoid: { pts: [[0, -1.3], [1.6, -1.3], [0.9, 1.3], [0, 1.3]], color: 0x8a5a1a }
    };
    function makeRevolve(key) {
        var prof = PROF[key] || PROF.rect;
        var pts = prof.pts.map(function (p) { return new THREE.Vector2(p[0], p[1]); });
        var ys = pts.map(function (p) { return p.y; }), y0 = Math.min.apply(null, ys) - 0.5, y1 = Math.max.apply(null, ys) + 0.5;
        var grp = new THREE.Group();
        var lathe = new THREE.Mesh(new THREE.LatheGeometry(pts, 72, 0, 0.05), new THREE.MeshStandardMaterial({ color: prof.color, roughness: 0.6, side: THREE.DoubleSide, transparent: true, opacity: 0.62 }));
        grp.add(lathe);
        var tri = new THREE.Group();
        var flat = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(pts)), new THREE.MeshBasicMaterial({ color: GOLD, side: THREE.DoubleSide }));
        var vs = pts.map(function (p) { return new THREE.Vector3(p.x, p.y, 0); });
        var line = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(vs), new THREE.LineBasicMaterial({ color: DARK }));
        flat.rotation.y = -Math.PI / 2; line.rotation.y = -Math.PI / 2;
        tri.add(flat); tri.add(line); grp.add(tri);
        grp.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, y0, 0), new THREE.Vector3(0, y1, 0)]), new THREE.LineBasicMaterial({ color: DARK })));
        var t = 0, T = 4, HOLD = 2;
        return {
            obj: grp, spin: false, yaw: 0.6, pitch: 0.2, update: function (dt) {
                t += dt;
                var phi = Math.max(0.05, Math.min((t % (T + HOLD)) / T, 1) * Math.PI * 2);
                lathe.geometry.dispose(); lathe.geometry = new THREE.LatheGeometry(pts, 72, 0, phi);
                tri.rotation.y = phi;
            }
        };
    }

    /* ---------- 단면 ---------- */
    var SOLID_KEY = { cylinder: "rect", cone: "triangle", sphere: "semicircle", frustum: "trapezoid" };
    function radiusAt(pts, y) {
        var best = 0;
        for (var i = 0; i < pts.length - 1; i++) {
            var a = pts[i], b = pts[i + 1];
            if (a[1] === b[1]) continue;
            var lo = Math.min(a[1], b[1]), hi = Math.max(a[1], b[1]);
            if (y < lo - 1e-9 || y > hi + 1e-9) continue;
            var x = a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]);
            if (x > best) best = x;
        }
        return best;
    }
    function outline(pts) {
        var out = pts.map(function (p) { return [p[0], p[1]]; });
        for (var i = pts.length - 1; i >= 0; i--) out.push([-pts[i][0], pts[i][1]]);
        var clean = [];
        out.forEach(function (p) { var q = clean[clean.length - 1]; if (!q || Math.abs(q[0] - p[0]) > 1e-6 || Math.abs(q[1] - p[1]) > 1e-6) clean.push(p); });
        var f = clean[0], l = clean[clean.length - 1];
        if (Math.abs(f[0] - l[0]) < 1e-6 && Math.abs(f[1] - l[1]) < 1e-6) clean.pop();
        return clean;
    }
    function makeCut(solid, mode, p) {
        var prof = PROF[SOLID_KEY[solid] || "triangle"], pts = prof.pts;
        var vp = pts.map(function (q) { return new THREE.Vector2(q[0], q[1]); });
        var ys = pts.map(function (q) { return q[1]; }), ymin = Math.min.apply(null, ys), ymax = Math.max.apply(null, ys);
        var plane, cap, capMat = new THREE.MeshBasicMaterial({ color: GOLD, side: THREE.DoubleSide });
        if (mode === "perp") {
            var y = ymin + (ymax - ymin) * (0.04 + 0.92 * p), r = Math.max(radiusAt(pts, y), 0.001);
            plane = new THREE.Plane(new THREE.Vector3(0, -1, 0), y);
            cap = new THREE.Mesh(new THREE.CircleGeometry(r, 64), capMat);
            cap.rotation.x = -Math.PI / 2; cap.position.y = y + 0.002;
        } else {
            var b = p * Math.PI, poly = outline(pts);
            plane = new THREE.Plane(new THREE.Vector3(-Math.sin(b), 0, -Math.cos(b)), 0);
            cap = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(poly.map(function (q) { return new THREE.Vector2(q[0], q[1]); }))), capMat);
            cap.rotation.y = b;
        }
        var localPlane = plane.clone();
        var mesh = new THREE.Mesh(new THREE.LatheGeometry(vp, 64), new THREE.MeshStandardMaterial({ color: prof.color, roughness: 0.6, side: THREE.DoubleSide, clippingPlanes: [plane] }));
        var g = new THREE.Group(); g.add(mesh); g.add(cap);
        /* 자르는 면이 도형과 같이 돌아가도록, 매 프레임 도형 좌표를 세계 좌표로 바꿔 준다 */
        var sync = function () { plane.copy(localPlane).applyMatrix4(g.matrixWorld); };
        return { obj: g, sync: sync, spin: false, yaw: mode === "perp" ? 0.4 : -(p * Math.PI) + 0.5, pitch: mode === "perp" ? 0.6 : 0.12 };
    }

    /* ---------- 전개도 ---------- */
    function netEdges(mesh) { return new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry), new THREE.LineBasicMaterial({ color: 0x2a1d0e })); }
    function regularPolyPts(n, a, sign) {
        var pts = [], x = 0, y = 0, ang = 0, ext = 2 * Math.PI / n;
        pts.push([x, y]);
        for (var k = 0; k < n - 1; k++) { x += a * Math.cos(ang); y += a * Math.sin(ang); pts.push([x, y]); ang += ext; }
        return pts.map(function (p) { return new THREE.Vector2(p[0], sign * p[1]); });
    }
    function buildPrismNet(n) {
        var a = Math.min(1.6, 6.2 / n), h = 1.7, ext = 2 * Math.PI / n;
        var wrap = new THREE.Group(), net = new THREE.Group(); wrap.add(net);
        var matL = new THREE.MeshStandardMaterial({ color: 0xb5432f, side: THREE.DoubleSide, roughness: 0.6 });
        var matB = new THREE.MeshStandardMaterial({ color: 0x1f4fa0, side: THREE.DoubleSide, roughness: 0.6 });
        var lat = [], parent = net, i;
        for (i = 0; i < n; i++) {
            var G = new THREE.Group(); if (i > 0) G.position.set(a, 0, 0);
            var geo = new THREE.PlaneGeometry(a, h); geo.translate(a / 2, h / 2, 0);
            var m = new THREE.Mesh(geo, matL); m.add(netEdges(m)); G.add(m); parent.add(G); lat.push(G); parent = G;
        }
        var topG = new THREE.Group(); topG.position.set(0, h, 0);
        var tm = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(regularPolyPts(n, a, 1))), matB); tm.add(netEdges(tm)); topG.add(tm);
        var botG = new THREE.Group();
        var bm = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(regularPolyPts(n, a, -1))), matB); bm.add(netEdges(bm)); botG.add(bm);
        lat[0].add(topG); lat[0].add(botG);
        return {
            wrap: wrap, net: net, setFold: function (t) {
                for (var k = 1; k < n; k++) lat[k].rotation.y = -ext * t;
                topG.rotation.x = (Math.PI / 2) * t; botG.rotation.x = -(Math.PI / 2) * t;
            }
        };
    }
    function buildPyramidNet(n) {
        var a = Math.min(1.6, 6.0 / n), R = a / (2 * Math.sin(Math.PI / n)), ap = a / (2 * Math.tan(Math.PI / n)), ph = 2.0;
        var sl = Math.hypot(ph, ap), alpha = Math.atan2(ph, ap);
        var wrap = new THREE.Group(), up = new THREE.Group(), net = new THREE.Group();
        wrap.add(up); up.add(net); up.rotation.x = -Math.PI / 2;
        var matL = new THREE.MeshStandardMaterial({ color: 0x1f4fa0, side: THREE.DoubleSide, roughness: 0.6 });
        var matB = new THREE.MeshStandardMaterial({ color: 0xb5432f, side: THREE.DoubleSide, roughness: 0.6 });
        var bp = [], k;
        for (k = 0; k < n; k++) { var th = 2 * Math.PI * k / n - Math.PI / 2 - Math.PI / n; bp.push(new THREE.Vector2(R * Math.cos(th), R * Math.sin(th))); }
        var bmesh = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(bp)), matB); bmesh.add(netEdges(bmesh)); net.add(bmesh);
        var folds = [];
        for (k = 0; k < n; k++) {
            var phi = 2 * Math.PI * k / n - Math.PI / 2;
            var H = new THREE.Group(); H.position.set(ap * Math.cos(phi), ap * Math.sin(phi), 0); H.rotation.z = phi - Math.PI / 2;
            var F = new THREE.Group(); H.add(F);
            var tmesh = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-a / 2, 0), new THREE.Vector2(a / 2, 0), new THREE.Vector2(0, sl)])), matL);
            tmesh.add(netEdges(tmesh)); F.add(tmesh); net.add(H); folds.push(F);
        }
        return { wrap: wrap, net: net, setFold: function (t) { folds.forEach(function (F) { F.rotation.x = (Math.PI - alpha) * t; }); } };
    }
    function makeNet(kind, n) {
        var api = kind === "pyramid" ? buildPyramidNet(n) : buildPrismNet(n);
        var box = new THREE.Box3(), ph = 0, t = 0;
        function recenter() {
            var r = root.rotation.clone();
            root.rotation.set(0, 0, 0); root.updateMatrixWorld(true);
            api.wrap.position.set(0, 0, 0); api.wrap.updateMatrixWorld(true);
            box.setFromObject(api.net);
            var c = box.getCenter(new THREE.Vector3());
            api.wrap.position.set(-c.x, -c.y, -c.z);
            root.rotation.copy(r);
        }
        return {
            obj: api.wrap, spin: false, yaw: kind === "pyramid" ? 0.3 : 0.35, pitch: kind === "pyramid" ? 0.85 : 0.2, update: function (dt) {
                ph += dt; var u = ph % 7;
                t = u < 2.5 ? u / 2.5 : (u < 3.5 ? 1 : (u < 6 ? 1 - (u - 3.5) / 2.5 : 0));
                api.setFold(t); recenter();
            }
        };
    }

    /* ---------- 글자 읽기 ---------- */
    function clampN(v, d) { v = parseInt(v, 10); if (isNaN(v)) v = d; return Math.max(3, Math.min(8, v)); }
    function make(code) {
        var m = /^\s*3d:\s*([a-z]+)\s*\(([^)]*)\)\s*$/i.exec(String(code || ""));
        if (!m) return null;
        var name = m[1].toLowerCase(), a = m[2].split(",").map(function (s) { return s.trim(); });
        if (name === "prism" || name === "pyramid" || name === "frustum") return makePoly(name, clampN(a[0], 4));
        if (name === "revolve") return makeRevolve(a[0]);
        if (name === "cut") {
            var p = parseFloat(a[2]); if (isNaN(p)) p = 0.5; p = Math.max(0, Math.min(1, p));
            return makeCut(SOLID_KEY[a[0]] ? a[0] : "cone", a[1] === "axis" ? "axis" : "perp", p);
        }
        if (name === "net") return makeNet(a[0] === "pyramid" ? "pyramid" : "prism", clampN(a[1], 4));
        return null;
    }

    /* ---------- 밖에서 쓰는 함수 ---------- */
    window.Solid3D = {
        /* 상자 안에 그림을 보여 준다. 성공하면 true */
        show: function (el, code) {
            try {
                init();
                if (!/^\s*3d:/i.test(String(code || ""))) return false;
                host = el; el.appendChild(renderer.domElement);
                if (ro) ro.disconnect();
                if (window.ResizeObserver) { ro = new ResizeObserver(fit); ro.observe(el); }
                fit();
                clearRoot(); mod = null;
                var s = make(code);
                if (!s) return false;
                root.add(s.obj); yaw = s.yaw; pitch = s.pitch; mod = s;
                return true;
            } catch (e) { if (window.console) console.error("Solid3D", e); return false; }
        },
        clear: function () { mod = null; clearRoot(); if (renderer && renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement); host = null; },
        make: make
    };
})();