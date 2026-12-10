/* intro.js v2 — 전체 화면 3D 영상 같은 장면 (three.js 사용, 소리 없음)
   Intro.play(host, 자막배열, 끝났을때함수)        처음 시작 장면 (피라미드 복도 → 돌문이 떨어짐)
   Intro.door(host, {digit,theme,roomNo,last,lines}, 끝났을때함수)   열쇠 조각이 들어가 문이 열리는 장면
   host 는 예전 코드와 맞추려고 받기만 하고 쓰지 않습니다(화면 전체를 덮는 막을 따로 만듭니다).
   three.js 가 없거나 WebGL 이 안 되면 글자만 보여 주는 장면으로 대신합니다. */
var Intro = (function () {
    "use strict";
    var cssDone = false;

    /* ---------- 나래이션: 브라우저 내장 음성(무료). 글이 나올 때마다 읽어 준다 ---------- */
    // 시나리오마다 말투를 다르게: rate(속도 1=보통), pitch(높낮이 1=보통). 여기 숫자만 바꾸면 목소리 분위기가 바뀐다.
    var VOICE = {
        pyramid: { rate: .88, pitch: .85 },
        lab: { rate: 1.0, pitch: 1.0 },
        ocean: { rate: .92, pitch: .9 },
        space: { rate: .95, pitch: .95 },
        magic: { rate: .9, pitch: 1.1 }
    };
    var Narr = (function () {
        var tts = !!(window.speechSynthesis && window.SpeechSynthesisUtterance), ok = true, voice = null, on = !/[?&]mute=1/.test(location.search);
        var MAN = null, cache = {}, curAudio = null, loading = false, waiters = [];
        try { if (localStorage.getItem("introNarr") === "off") on = false; } catch (e) { }
        function pick() {
            if (!tts) return null;
            var vs = speechSynthesis.getVoices() || [], ko = vs.filter(function (v) { return /^ko/i.test(v.lang); });
            if (!ko.length) return null;
            var good = ko.filter(function (v) { return /sun-?hi|in-?joon|natural|online/i.test(v.name); })[0] || ko.filter(function (v) { return /google|yuna|heami/i.test(v.name); })[0];
            return good || ko[0];
        }
        if (tts) { voice = pick(); speechSynthesis.onvoiceschanged = function () { voice = pick(); }; }
        // 녹음된 목소리 파일 목록(voice/manifest.json): 글 → 파일. 없으면 브라우저 내장 음성으로 읽는다.
        function loadMan(cb) {
            if (MAN) { cb(); return; }
            waiters.push(cb);
            if (loading) return; loading = true;
            var done = function (j) { MAN = j || {}; var w = waiters; waiters = []; w.forEach(function (f) { f(); }); };
            try { fetch("voice/manifest.json").then(function (r) { return r.ok ? r.json() : {}; }).then(done, function () { done({}); }); } catch (e) { done({}); }
        }
        function est(text) { return Math.max(3, String(text).replace(/\s/g, "").length * .2 + .8); }   // 읽는 데 걸릴 시간(초) 어림값
        function speakTTS(text, sc) {
            if (!tts) return;
            try {
                var u = new SpeechSynthesisUtterance(text), vo = VOICE[sc] || VOICE.pyramid;
                u.lang = "ko-KR"; if (voice) u.voice = voice;
                u.rate = vo.rate; u.pitch = vo.pitch; u.volume = 1;
                speechSynthesis.speak(u);                 // 앞 글이 아직 읽히는 중이면 끝난 뒤에 읽는다 (끊지 않는다)
            } catch (e) { }
        }
        return {
            ok: ok,
            isOn: function () { return on; },
            set: function (v) { on = !!v; try { localStorage.setItem("introNarr", on ? "on" : "off"); } catch (e) { } if (!on) this.stop(); },
            // 글마다 읽는 시간을 알아낸다 (녹음 파일이 있으면 실제 길이, 없으면 어림값)
            prepare: function (lines, done) {
                var durs = [], left = lines.length, fin = false;
                function end() { if (fin) return; fin = true; done(durs.map(function (d, i) { return d || est(lines[i]); })); }
                loadMan(function () {
                    if (!lines.length) { end(); return; }
                    lines.forEach(function (t, i) {
                        var f = MAN[t]; durs[i] = 0;
                        if (!f) { if (--left === 0) end(); return; }
                        try {
                            var a = new Audio(); a.preload = "auto"; cache[t] = a;
                            a.addEventListener("loadedmetadata", function () { if (isFinite(a.duration) && a.duration > .3) durs[i] = a.duration + .35; if (--left === 0) end(); });
                            a.addEventListener("error", function () { delete cache[t]; if (--left === 0) end(); });
                            a.src = f; a.load();
                        } catch (e) { delete cache[t]; if (--left === 0) end(); }
                    });
                    setTimeout(end, 2500);
                });
            },
            est: est,
            say: function (text, sc) {
                if (!on || !text) return;
                try {
                    var f = MAN && MAN[text], a = cache[text];
                    if (f && a) {
                        if (curAudio && curAudio !== a) { try { curAudio.pause(); } catch (e) { } }
                        curAudio = a; a.currentTime = 0;
                        var p = a.play(); if (p && p.catch) p.catch(function () { speakTTS(text, sc); });
                        return;
                    }
                } catch (e) { }
                speakTTS(text, sc);
            },
            stop: function () {
                if (tts) { try { speechSynthesis.cancel(); } catch (e) { } }
                if (curAudio) { try { curAudio.pause(); } catch (e) { } curAudio = null; }
            }
        };
    })();

    function ensureCss() {
        if (cssDone) return; cssDone = true;
        var st = document.createElement("style");
        st.textContent =
            ".cin{position:fixed;inset:0;z-index:9999;background:#000;overflow:hidden;font-family:'Noto Serif KR','Nanum Myeongjo','Batang',serif;color:#f6ecd2}" +
            ".cin canvas{position:absolute;inset:0;width:100%;height:100%;display:block}" +
            ".cin .bar{position:absolute;left:0;right:0;height:9vh;background:#000;z-index:2}" +
            ".cin .bar.t{top:0}.cin .bar.b{bottom:0}" +
            ".cin .vig{position:absolute;inset:0;z-index:1;pointer-events:none;background:radial-gradient(ellipse at center,rgba(0,0,0,0) 55%,rgba(0,0,0,.65) 100%)}" +
            ".cin .cap{position:absolute;left:6vw;right:6vw;bottom:12.5vh;z-index:3;text-align:center;font-size:clamp(18px,2.6vw,34px);line-height:1.55;letter-spacing:.03em;text-shadow:0 2px 10px #000,0 0 3px #000;pointer-events:none;min-height:3em}" +
            ".cin .cap span{display:inline-block;animation:cinIn .9s ease both}" +
            "@keyframes cinIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}" +
            ".cin .ttl{position:absolute;left:0;right:0;top:38%;z-index:3;text-align:center;pointer-events:none;opacity:0;transition:opacity 1.2s}" +
            ".cin .ttl.on{opacity:1}" +
            ".cin .ttl b{display:block;font-size:clamp(30px,6vw,84px);letter-spacing:.18em;font-weight:900;text-shadow:0 0 30px rgba(255,200,90,.55),0 3px 12px #000}" +
            ".cin .ttl i{display:block;margin-top:.8em;font-style:normal;font-size:clamp(14px,1.8vw,22px);letter-spacing:.4em;opacity:.8}" +
            ".cin button{position:absolute;z-index:4;font-family:inherit;cursor:pointer}" +
            ".cin .skip{right:2.2vw;top:11vh;background:rgba(0,0,0,.45);color:#f6ecd2;border:1px solid rgba(246,236,210,.4);border-radius:999px;padding:8px 18px;font-size:15px}" +
            ".cin .snd{right:2.2vw;top:19vh;background:rgba(0,0,0,.45);color:#f6ecd2;border:1px solid rgba(246,236,210,.4);border-radius:999px;padding:6px 14px;font-size:18px;line-height:1}" +
            ".cin .go{left:50%;bottom:3.2vh;transform:translateX(-50%);background:linear-gradient(#f3cf6a,#c0891c);color:#2a1a02;border:0;border-radius:999px;padding:12px 34px;font-size:clamp(17px,2vw,22px);font-weight:800;box-shadow:0 4px 18px rgba(0,0,0,.6);animation:cinPulse 1.4s ease-in-out infinite alternate}" +
            "@keyframes cinPulse{to{box-shadow:0 4px 26px rgba(255,200,80,.7)}}" +
            ".cin .fade{position:absolute;inset:0;background:#000;z-index:5;opacity:0;pointer-events:none;transition:opacity .5s}" +
            ".cin .flash{position:absolute;inset:0;background:#fff4cf;z-index:5;opacity:0;pointer-events:none}";
        document.head.appendChild(st);
    }

    function reduced() { return window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches; }
    function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
    function ss(a, b, x) { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }
    function rnd(seed) { var s = Math.sin(seed * 127.1) * 43758.5453; return s - Math.floor(s); }

    /* ---------- 질감(캔버스로 그림) ---------- */
    /* ---------- 시나리오 팔레트 ---------- */
    var PAL = {
        pyramid: { tech: false, hs: 0, ss: 1, mh: 215, bg: 0x050302, amb: 0x4a3418, ambI: .55, dAmb: 0x3a2a18, dAmbI: .8, hand: 0xffa850, tl: 0xff9a3c, entr: 0xffc27a, gi: "rgba(255,236,190,1)", gm: "rgba(255,150,70,.85)", dust: 0xffe2b0, slabEm: 0x241a0e, pi: "rgba(210,185,150,.75)", pm: "rgba(150,125,95,.35)", grit: 0xcdb48a, gold: 0xb8861b, goldEm: 0x2a1a00, back: 0xfff1c8, leaf: 0x8c6a30, leafEm: 0x24160a, stoneC: 0xcfc2ac, torch: null, alarm: false, title: "피라미드의 비밀", sign: null, band: 0x8a6a2a },
        lab: { tech: true, hs: 0, ss: 1, mh: 215, bg: 0x02040a, amb: 0x2a3a5a, ambI: .7, dAmb: 0x1a2a44, dAmbI: 1.0, hand: 0x8ad8ff, tl: 0x4ac0ff, entr: 0xcfe8ff, gi: "rgba(225,245,255,1)", gm: "rgba(90,170,255,.85)", dust: 0xb8e0ff, slabEm: 0x0a1220, pi: "rgba(190,215,240,.75)", pm: "rgba(110,140,175,.35)", grit: 0xaab8cc, gold: 0x3a90b0, goldEm: 0x0a3a50, back: 0xd8f4ff, leaf: 0x2a3a5a, leafEm: 0x0a1a30, stoneC: 0xffffff, torch: { br: 0x2a3550, fi: "rgba(210,245,255,1)", fm: "rgba(60,180,255,.7)", hi: "rgba(90,200,255,.55)", hm: "rgba(40,120,255,.18)" }, alarm: true, title: "멈춰 버린 시간", sign: ["TIME LAB", "CHRONOS", "#6af0ff", "8,20,40"], band: 0 },
        ocean: { tech: true, hs: 0, ss: 1, mh: 188, bg: 0x01080c, amb: 0x1a5a6a, ambI: .75, dAmb: 0x104a58, dAmbI: 1.0, hand: 0x7fffe0, tl: 0x3affc8, entr: 0xc8fff0, gi: "rgba(220,255,250,1)", gm: "rgba(60,220,190,.85)", dust: 0xaaffee, slabEm: 0x04201e, pi: "rgba(170,240,230,.75)", pm: "rgba(60,150,140,.35)", grit: 0x8ad8c8, gold: 0x2aa88f, goldEm: 0x063a30, back: 0xd8fff4, leaf: 0x1f4a52, leafEm: 0x062a30, stoneC: 0xd8f0f0, torch: { br: 0x1f4a52, fi: "rgba(200,255,240,1)", fm: "rgba(40,220,180,.7)", hi: "rgba(80,240,200,.55)", hm: "rgba(20,160,130,.18)" }, alarm: true, title: "가라앉는 기지", sign: ["AQUA ZERO", "DEPTH 3000m", "#3affc8", "4,24,30", "wave"], band: 0 },
        space: { tech: true, hs: 0, ss: 1, mh: 22, bg: 0x030204, amb: 0x4a3028, ambI: .7, dAmb: 0x3a2418, dAmbI: 1.0, hand: 0xffb878, tl: 0xff9a3a, entr: 0xffe0c0, gi: "rgba(255,240,220,1)", gm: "rgba(255,150,60,.85)", dust: 0xffd8b0, slabEm: 0x1a0c04, pi: "rgba(230,200,180,.75)", pm: "rgba(150,120,100,.35)", grit: 0xc8b8a8, gold: 0xc86a1a, goldEm: 0x3a1a00, back: 0xfff0dc, leaf: 0x4a3a34, leafEm: 0x241408, stoneC: 0xf0e0d0, torch: { br: 0x4a3a34, fi: "rgba(255,230,200,1)", fm: "rgba(255,130,40,.7)", hi: "rgba(255,170,80,.55)", hm: "rgba(255,100,20,.18)" }, alarm: true, title: "고립된 정거장", sign: ["ORION", "STATION  SOS", "#ff9a3a", "30,14,6", "orbit"], band: 0 },
        magic: { tech: false, hs: 250, ss: 1.05, mh: 215, bg: 0x07040c, amb: 0x4a3068, ambI: .65, dAmb: 0x3a2458, dAmbI: .9, hand: 0xd6a8ff, tl: 0xb27aff, entr: 0xe8d0ff, gi: "rgba(245,230,255,1)", gm: "rgba(180,110,255,.85)", dust: 0xe8c8ff, slabEm: 0x180a28, pi: "rgba(210,185,230,.75)", pm: "rgba(130,100,160,.35)", grit: 0xcdb8e8, gold: 0xb89a2a, goldEm: 0x2a1a38, back: 0xf4e6ff, leaf: 0x4a2c78, leafEm: 0x1a0c38, stoneC: 0xe0d0f0, torch: { br: 0x3a2a50, fi: "rgba(240,220,255,1)", fm: "rgba(170,100,255,.7)", hi: "rgba(190,130,255,.55)", hm: "rgba(130,60,220,.18)" }, alarm: false, title: "깨어난 금서", sign: null, band: 0x9a7aca }
    };
    var CUR = PAL.pyramid;
    function pal(id) { CUR = PAL[id] || PAL.pyramid; return CUR; }

    function stoneTex(hue, sat, lig, repX, repY) {
        hue = hue + CUR.hs; sat = Math.min(100, sat * CUR.ss);
        var c = document.createElement("canvas"); c.width = c.height = 256;
        var x = c.getContext("2d");
        x.fillStyle = "hsl(" + hue + "," + sat + "%," + (lig - 8) + "%)"; x.fillRect(0, 0, 256, 256);
        for (var r = 0; r < 8; r++) {
            var off = r % 2 ? 32 : 0;
            for (var q = -1; q < 5; q++) {
                var l = lig - 5 + rnd(r * 13 + q * 7 + hue) * 14;
                x.fillStyle = "hsl(" + (hue + rnd(r + q) * 8) + "," + sat + "%," + l + "%)";
                x.fillRect(q * 64 + off + 2, r * 32 + 2, 60, 28);
                x.fillStyle = "rgba(255,255,255,.06)"; x.fillRect(q * 64 + off + 2, r * 32 + 2, 60, 3);
                x.fillStyle = "rgba(0,0,0,.18)"; x.fillRect(q * 64 + off + 2, r * 32 + 27, 60, 3);
            }
        }
        for (var i = 0; i < 1400; i++) {
            x.fillStyle = "rgba(" + (rnd(i) > .5 ? "0,0,0" : "255,235,190") + "," + (.05 + rnd(i + 9) * .1) + ")";
            x.fillRect(rnd(i * 3) * 256, rnd(i * 5) * 256, 1 + rnd(i * 7) * 2, 1 + rnd(i * 11) * 2);
        }
        var t = new THREE.CanvasTexture(c);
        t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repX || 1, repY || 1);
        t.anisotropy = 4;
        return t;
    }
    function reliefTex() {              // 벽에 새겨진 그림문자 비슷한 무늬(투명 바탕)
        var c = document.createElement("canvas"); c.width = 512; c.height = 256;
        var x = c.getContext("2d");
        function ink(col) { x.strokeStyle = col; x.fillStyle = col; x.lineWidth = 5; x.lineCap = "round"; }
        var cols = [0, 1, 2, 3];
        cols.forEach(function (k) {
            var cx = 70 + k * 124, cy = 70;
            ink("rgba(20,10,0,.65)");
            if (k === 0) { x.beginPath(); x.ellipse(cx, cy, 40, 20, 0, 0, 6.3); x.stroke(); x.beginPath(); x.arc(cx, cy, 9, 0, 6.3); x.fill(); x.beginPath(); x.moveTo(cx - 20, cy + 22); x.lineTo(cx - 28, cy + 60); x.stroke(); }
            if (k === 1) { x.beginPath(); x.arc(cx, cy - 18, 15, 0, 6.3); x.stroke(); x.beginPath(); x.moveTo(cx, cy - 3); x.lineTo(cx, cy + 50); x.moveTo(cx - 22, cy + 14); x.lineTo(cx + 22, cy + 14); x.stroke(); }
            if (k === 2) { for (var w = 0; w < 3; w++) { x.beginPath(); for (var u = -40; u <= 40; u += 4) x.lineTo(cx + u, cy - 14 + w * 22 + Math.sin(u / 7) * 6); x.stroke(); } }
            if (k === 3) { x.beginPath(); x.arc(cx, cy + 6, 22, 0, 6.3); x.stroke(); for (var a = 0; a < 8; a++) { x.beginPath(); x.moveTo(cx + Math.cos(a * .785) * 30, cy + 6 + Math.sin(a * .785) * 30); x.lineTo(cx + Math.cos(a * .785) * 42, cy + 6 + Math.sin(a * .785) * 42); x.stroke(); } }
            ink("rgba(20,10,0,.55)");
            x.beginPath(); for (var s = 0; s < 4; s++) { x.moveTo(cx - 40 + s * 4, 190 - s * 8); x.lineTo(cx + 40 - s * 4, 190 - s * 8); } x.stroke();
        });
        x.strokeStyle = "rgba(255,225,160,.35)"; x.lineWidth = 4; x.strokeRect(6, 6, 500, 244);
        return new THREE.CanvasTexture(c);
    }
    function glowTex(inner, mid) {
        var c = document.createElement("canvas"); c.width = c.height = 128;
        var x = c.getContext("2d"), g = x.createRadialGradient(64, 64, 2, 64, 64, 62);
        g.addColorStop(0, inner); g.addColorStop(.4, mid); g.addColorStop(1, "rgba(0,0,0,0)");
        x.fillStyle = g; x.fillRect(0, 0, 128, 128);
        return new THREE.CanvasTexture(c);
    }
    function numTex(ch) {
        var c = document.createElement("canvas"); c.width = c.height = 256;
        var x = c.getContext("2d");
        var g = x.createRadialGradient(128, 128, 10, 128, 128, 126);
        g.addColorStop(0, "rgba(255,230,140,.85)"); g.addColorStop(.5, "rgba(255,190,60,.3)"); g.addColorStop(1, "rgba(255,170,40,0)");
        x.fillStyle = g; x.fillRect(0, 0, 256, 256);
        x.font = "900 150px 'Noto Serif KR',serif"; x.textAlign = "center"; x.textBaseline = "middle";
        x.shadowColor = "#ffb300"; x.shadowBlur = 28; x.fillStyle = "#fff6cf"; x.fillText(ch, 128, 138);
        x.shadowBlur = 0; x.lineWidth = 4; x.strokeStyle = "#b8791a"; x.strokeText(ch, 128, 138);
        return new THREE.CanvasTexture(c);
    }

    function metalTex(hue, lig, repX, repY) {      // 연구소 금속 패널
        hue = CUR.mh + (hue - 215);
        var c = document.createElement("canvas"); c.width = c.height = 256;
        var x = c.getContext("2d");
        x.fillStyle = "hsl(" + hue + ",22%," + (lig - 6) + "%)"; x.fillRect(0, 0, 256, 256);
        for (var r = 0; r < 4; r++) for (var q = 0; q < 4; q++) {
            x.fillStyle = "hsl(" + (hue + rnd(r * 5 + q) * 6) + ",22%," + (lig - 2 + rnd(r * 9 + q * 3) * 8) + "%)"; x.fillRect(q * 64 + 3, r * 64 + 3, 58, 58);
            x.fillStyle = "rgba(255,255,255,.07)"; x.fillRect(q * 64 + 3, r * 64 + 3, 58, 3);
            x.fillStyle = "rgba(0,0,0,.3)"; x.fillRect(q * 64 + 3, r * 64 + 58, 58, 3);
            x.fillStyle = "rgba(180,220,255,.35)";[[8, 8], [54, 8], [8, 54], [54, 54]].forEach(function (p) { x.beginPath(); x.arc(q * 64 + p[0], r * 64 + p[1], 2, 0, 6.3); x.fill(); });
        }
        var t = new THREE.CanvasTexture(c);
        t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repX || 1, repY || 1);
        return t;
    }
    function signTex() {                      // 벽의 표지판 (시나리오마다 문구·색이 다르다)
        var sc = CUR.sign || ["TIME LAB", "CHRONOS", "#6af0ff", "8,20,40"];
        var c = document.createElement("canvas"); c.width = 256; c.height = 128;
        var x = c.getContext("2d");
        x.fillStyle = "rgba(" + sc[3] + ",.85)"; x.fillRect(0, 0, 256, 128);
        x.strokeStyle = sc[2]; x.lineWidth = 4; x.shadowColor = sc[2]; x.shadowBlur = 10; x.strokeRect(6, 6, 244, 116);
        if (sc[4] === "wave") { for (var w = 0; w < 3; w++) { x.beginPath(); for (var u = 0; u <= 60; u += 4) { var yy = 44 + w * 20 + Math.sin((u + w * 14) / 9) * 5; if (u) x.lineTo(34 + u, yy); else x.moveTo(34, yy); } x.stroke(); } }
        else if (sc[4] === "orbit") { x.beginPath(); x.arc(64, 64, 14, 0, 6.3); x.fill(); x.beginPath(); x.ellipse(64, 64, 34, 13, -.5, 0, 6.3); x.stroke(); }
        else { x.beginPath(); x.arc(64, 64, 34, 0, 6.3); x.stroke(); x.beginPath(); x.moveTo(64, 64); x.lineTo(64, 40); x.moveTo(64, 64); x.lineTo(82, 70); x.stroke(); }
        x.fillStyle = sc[2]; x.font = "bold 24px sans-serif"; x.textAlign = "left"; x.textBaseline = "middle";
        x.fillText(sc[0], 112, 50); x.font = "16px sans-serif"; x.fillText(sc[1], 112, 84);
        return new THREE.CanvasTexture(c);
    }
    function hazardTex() {
        var c = document.createElement("canvas"); c.width = c.height = 128;
        var x = c.getContext("2d"); x.fillStyle = "#e8b81a"; x.fillRect(0, 0, 128, 128);
        x.fillStyle = "#1a1a1a"; for (var i = -2; i < 6; i++) { x.beginPath(); x.moveTo(i * 32, 128); x.lineTo(i * 32 + 16, 128); x.lineTo(i * 32 + 16 + 128, 0); x.lineTo(i * 32 + 128, 0); x.fill(); }
        var t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 1); return t;
    }

    /* ---------- 공통 무대: 화면 덮개, 자막, 단추, 시간 흐름 ---------- */
    function stage(cfg) {
        ensureCss();
        var ov = document.createElement("div"); ov.className = "cin";
        ov.innerHTML = '<div class="vig"></div><div class="bar t"></div><div class="bar b"></div>' +
            '<div class="ttl"><b></b><i></i></div><div class="cap"></div><div class="flash"></div><div class="fade"></div>' +
            '<button class="skip" type="button">건너뛰기 ▶▶</button>' +
            (Narr.ok ? '<button class="snd" type="button" aria-label="나래이션 켜고 끄기"></button>' : '');
        document.body.appendChild(ov);
        var cap = ov.querySelector(".cap"), ttl = ov.querySelector(".ttl"), skip = ov.querySelector(".skip"),
            fade = ov.querySelector(".fade"), flash = ov.querySelector(".flash"), snd = ov.querySelector(".snd");
        var narrSkip = false;                     // 건너뛰기를 누르면 이후 나래이션은 하지 않는다
        function paintSnd() { if (snd) snd.textContent = Narr.isOn() ? "🔊" : "🔇"; }
        if (snd) {
            paintSnd();
            snd.addEventListener("click", function () {
                Narr.set(!Narr.isOn()); paintSnd();
                if (Narr.isOn() && !narrSkip && capIdx >= 0) Narr.say(lines[capIdx], cfg.scenario);
            });
        }
        var lines = cfg.lines || [], times = cfg.times || [], SC = (cfg.seek == null && cfg.scale) ? cfg.scale : 1;
        var T = cfg.ready;                        // 이 시각에 시작 단추가 나온다
        var done = false, goBtn = null, raf = 0, skipOff = 0, t0 = performance.now(), capIdx = -1;
        var renderer = null, scene = null, camera = null, world = null;

        function showCaption(i) {
            if (i === capIdx) return; capIdx = i;
            cap.innerHTML = i >= 0 ? "<span></span>" : "";
            if (i >= 0) cap.firstChild.textContent = lines[i];
            if (i >= 0 && window.Sfx) Sfx.play("caption");
            if (i >= 0 && !narrSkip && cfg.seek == null) Narr.say(lines[i], cfg.scenario);
        }
        var lastTitle = "";
        function setTitle(on, b, i) {
            var key = b + "|" + i;
            if (b != null && key !== lastTitle) { lastTitle = key; ttl.querySelector("b").textContent = b; ttl.querySelector("i").textContent = i || ""; }
            if (!lastOn && on && window.Sfx) Sfx.play("title");
            lastOn = !!on;
            ttl.classList.toggle("on", !!on);
        }
        var lastOn = false, flashOn = false;
        var ctl = { flash: function (v) { if (v > 0.6 && !flashOn && window.Sfx) Sfx.play("flash"); flashOn = v > 0.6; flash.style.opacity = v; }, title: setTitle, fade: function (v) { fade.style.transition = "none"; fade.style.opacity = v; } };

        function ready() {
            if (goBtn) return;
            skip.style.display = "none";
            goBtn = document.createElement("button"); goBtn.type = "button"; goBtn.className = "go"; goBtn.textContent = cfg.goText;
            ov.appendChild(goBtn);
            goBtn.addEventListener("click", finish);
        }
        function dispose() {
            Narr.stop();
            cancelAnimationFrame(raf);
            window.removeEventListener("resize", onResize);
            try {
                if (world && world.dispose) world.dispose();
                if (scene) scene.traverse(function (o) {
                    if (o.geometry) o.geometry.dispose();
                    if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(function (m) { if (m.map) m.map.dispose(); m.dispose(); });
                });
                if (renderer) { renderer.dispose(); renderer.forceContextLoss && renderer.forceContextLoss(); }
            } catch (e) { }
            if (ov.parentNode) ov.parentNode.removeChild(ov);
        }
        function finish() {
            if (done) return; done = true;
            Narr.stop();
            if (window.Sfx) { Sfx.play("go"); Sfx.music(null); }
            fade.style.transition = "opacity .45s"; fade.style.opacity = 1;
            setTimeout(function () { dispose(); cfg.onDone(); }, 480);
        }
        skip.addEventListener("click", function () { narrSkip = true; Narr.stop(); skipOff = Math.max(0, T - (performance.now() - t0) / 1000); });

        function onResize() {
            if (!renderer) return;
            var w = window.innerWidth, h = window.innerHeight;
            renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
        }

        // 3D 준비 (실패하면 글자 장면으로)
        var ok = !!window.THREE && !reduced();
        if (ok) {
            try {
                renderer = new THREE.WebGLRenderer({ antialias: true });
                if (!renderer.getContext()) throw new Error("no webgl");
                renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
                ov.insertBefore(renderer.domElement, ov.firstChild);
                scene = new THREE.Scene();
                camera = new THREE.PerspectiveCamera(62, 1, 0.1, 80);
                world = cfg.build(scene, camera, ctl);
                onResize(); window.addEventListener("resize", onResize);
            } catch (e) {
                if (window.console) console.error(e);
                ok = false; if (renderer) { try { renderer.dispose(); } catch (x) { } renderer = null; }
                scene = null;
            }
        }
        if (!ok) {                                  // 글자 장면
            ov.style.background = "radial-gradient(ellipse at center,#2a1d0e,#050302)";
            cap.style.bottom = "40vh"; cap.innerHTML = "";
            lines.forEach(function (l) { var d = document.createElement("div"); d.textContent = l; cap.appendChild(d); });
            ready();
            if (Narr.ok && Narr.isOn() && cfg.seek == null) Narr.say(lines.join(" "), cfg.scenario);
            return;
        }

        var seek = cfg.seek;                          // 시험용: 고정 시각
        if (seek == null && window.Sfx) { Sfx.music(cfg.music || "intro"); if (cfg.door) Sfx.play("door"); else Sfx.play("rumble"); }
        function frame() {
            raf = requestAnimationFrame(frame);
            if (done) return;
            var raw = (performance.now() - t0) / 1000 + skipOff;
            var t = seek != null ? seek : Math.min(raw, T);
            var ta = seek != null ? seek : (performance.now() - t0) / 1000;
            var ci = -1; for (var i = 0; i < lines.length; i++) if (t >= times[i]) ci = i;
            showCaption(ci);
            world.update(t * SC, ta, ctl);
            renderer.render(scene, camera);
            if (raw >= T && !goBtn && seek == null) ready();
        }
        frame();
        if (seek != null) ready();
    }

    /* ---------- 장면 재료 ---------- */
    function addTorch(scene, x, y, z, side, lights, flames, cool) {
        var br = new THREE.Mesh(new THREE.CylinderGeometry(.05, .07, .55, 8), new THREE.MeshLambertMaterial({ color: 0x2b1b0c }));
        br.position.set(x, y - .1, z); br.rotation.z = side * .25; scene.add(br);
        if (cool) { br.material.color.setHex(cool.br); br.scale.set(.6, 1, .6); }
        var fl = new THREE.Sprite(new THREE.SpriteMaterial({ map: cool ? glowTex(cool.fi, cool.fm) : glowTex("rgba(255,240,170,1)", "rgba(255,150,30,.7)"), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
        fl.position.set(x - side * .05, y + .28, z); fl.scale.set(.5, .8, 1); scene.add(fl);
        var halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: cool ? glowTex(cool.hi, cool.hm) : glowTex("rgba(255,170,60,.55)", "rgba(255,110,20,.18)"), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
        halo.position.copy(fl.position); halo.scale.set(3.2, 3.2, 1); scene.add(halo);
        flames.push({ fl: fl, halo: halo, seed: z * 3.1 + x });
        return fl.position;
    }
    function flickerFlames(flames, ta) {
        flames.forEach(function (f) {
            var k = .85 + .15 * Math.sin(ta * 17 + f.seed * 5) * Math.sin(ta * 9.3 + f.seed) + (rnd(Math.floor(ta * 14) + f.seed) - .5) * .25;
            f.fl.scale.set(.5 * k, .85 * k, 1); f.halo.material.opacity = clamp(k * .9, 0, 1);
        });
    }

    /* ============ 시나리오별 처음 장면 (연구소 · 해저 · 우주 · 마법학교) ============ */
    var TS_ = 16.0;      // 사건(문이 닫힘)이 일어나는 시각. 글 3번째 줄(15.9초)과 맞춘다.
    function mkPoints(N, fn, color, size, op) {
        var pos = new Float32Array(N * 3), i, p;
        for (i = 0; i < N; i++) { p = fn(i); pos[i * 3] = p[0]; pos[i * 3 + 1] = p[1]; pos[i * 3 + 2] = p[2]; }
        var g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
        return new THREE.Points(g, new THREE.PointsMaterial({ color: color, size: size, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false }));
    }
    function glowSpr(scene, inner, mid, x, y, z, s, op) {
        var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(inner, mid), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: op == null ? 1 : op }));
        sp.position.set(x, y, z); sp.scale.set(s, s, 1); scene.add(sp); return sp;
    }
    function shakeAt(t, ta, from, a0, a1) {       // 사건 전의 떨림과 사건 뒤의 큰 흔들림
        var k = 0;
        if (t > a0 && t < from) k = .012 + .04 * ss(a0, from, t);
        if (t >= from) k = .22 * Math.exp(-(t - from) * 2.6) + .006;
        return [(Math.sin(ta * 63) + Math.sin(ta * 41 + 2)) * .5 * k, (Math.sin(ta * 57 + 1) + Math.sin(ta * 37)) * .5 * k];
    }
    function sceneTitle(ctl, t, PL, opt) {
        ctl.title(t > .6 && t < 3.6, PL.title, "탈 출 아 카 데 미" + (opt && opt.subject ? "  ·  " + String(opt.subject).split("").join(" ") : ""));
        ctl.fade(1 - ss(0, 1.5, t));
    }

    /* --- 연구소: 멈춘 시계들 사이에서 타임머신이 돌고, 경보와 함께 격벽이 내려온다 --- */
    function clockTex(h, m) {
        var c = document.createElement("canvas"); c.width = c.height = 128; var x = c.getContext("2d");
        x.fillStyle = "#06121f"; x.beginPath(); x.arc(64, 64, 60, 0, 6.283); x.fill();
        x.strokeStyle = "#6af0ff"; x.lineWidth = 4; x.beginPath(); x.arc(64, 64, 58, 0, 6.283); x.stroke();
        for (var i = 0; i < 12; i++) { var a = i / 12 * 6.283; x.lineWidth = 3; x.beginPath(); x.moveTo(64 + Math.sin(a) * 48, 64 - Math.cos(a) * 48); x.lineTo(64 + Math.sin(a) * 55, 64 - Math.cos(a) * 55); x.stroke(); }
        function hand(a, l, w) { x.lineWidth = w; x.lineCap = "round"; x.beginPath(); x.moveTo(64, 64); x.lineTo(64 + Math.sin(a) * l, 64 - Math.cos(a) * l); x.stroke(); }
        hand(h / 12 * 6.283, 30, 6); hand(m / 60 * 6.283, 44, 4);
        return new THREE.CanvasTexture(c);
    }
    function buildLab(scene, camera, ctl, PL, opt) {
        var BG = PL.bg, R = 12, H = 7, i;
        scene.background = new THREE.Color(BG); scene.fog = new THREE.Fog(BG, 6, 38);
        var wall = new THREE.Mesh(new THREE.CylinderGeometry(R, R, H, 40, 1, true), new THREE.MeshLambertMaterial({ map: metalTex(215, 30, 12, 1), side: THREE.BackSide })); wall.position.y = H / 2; scene.add(wall);
        var floor = new THREE.Mesh(new THREE.CircleGeometry(R, 40), new THREE.MeshLambertMaterial({ map: metalTex(220, 16, 6, 6) })); floor.rotation.x = -Math.PI / 2; scene.add(floor);
        var ceil = new THREE.Mesh(new THREE.CircleGeometry(R, 40), new THREE.MeshLambertMaterial({ map: metalTex(215, 20, 6, 6) })); ceil.rotation.x = Math.PI / 2; ceil.position.y = H; scene.add(ceil);
        for (i = 1; i < 10; i++) {          // 멈춘 시계 9개
            var a = i / 10 * 6.283, ck = new THREE.Mesh(new THREE.CircleGeometry(.95, 28), new THREE.MeshBasicMaterial({ map: clockTex(3 + i * 1.3, 11 + i * 6) }));
            ck.position.set(Math.sin(a) * (R - .08), 3.8, Math.cos(a) * (R - .08)); ck.rotation.y = a + Math.PI; scene.add(ck);
        }
        for (i = 0; i < 8; i++) {           // 벽의 모니터(깜빡임)
            var a2 = (i + .5) / 10 * 6.283 + .1, mn = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1), new THREE.MeshBasicMaterial({ color: 0x0a3a52, transparent: true, opacity: .9 }));
            mn.position.set(Math.sin(a2) * (R - .07), 1.7, Math.cos(a2) * (R - .07)); mn.rotation.y = a2 + Math.PI; scene.add(mn);
        }
        var ringF = new THREE.Mesh(new THREE.RingGeometry(3.2, 3.5, 48), new THREE.MeshBasicMaterial({ color: 0x6af0ff, transparent: true, opacity: .8, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })); ringF.rotation.x = -Math.PI / 2; ringF.position.y = .04; scene.add(ringF);
        // 타임머신 '크로노스'
        var mach = new THREE.Group(); scene.add(mach);
        var base = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 2.1, .6, 24), new THREE.MeshLambertMaterial({ map: metalTex(215, 26, 2, 1) })); base.position.y = .3; mach.add(base);
        var glass = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 4.4, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0x4ac0ff, transparent: true, opacity: .14, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })); glass.position.y = 2.8; mach.add(glass);
        var core = new THREE.Mesh(new THREE.IcosahedronGeometry(.55, 1), new THREE.MeshBasicMaterial({ color: 0xdff8ff })); core.position.y = 2.8; mach.add(core);
        var cg = glowSpr(scene, "rgba(220,250,255,1)", "rgba(60,180,255,.55)", 0, 2.8, 0, 4.2, .9);
        var rings = [];
        for (i = 0; i < 3; i++) { var rg = new THREE.Mesh(new THREE.TorusGeometry(1.5 + i * .35, .05, 8, 48), new THREE.MeshBasicMaterial({ color: 0x8ae8ff })); rg.position.y = 2.8; mach.add(rg); rings.push(rg); }
        var cl = new THREE.PointLight(0x4ac0ff, 2.2, 18, 2); cl.position.set(0, 2.8, 0); scene.add(cl);
        var amb = new THREE.AmbientLight(PL.amb, PL.ambI); scene.add(amb);
        var lamps = [];
        for (i = 0; i < 4; i++) { var la = i / 4 * 6.283 + .8, lp = new THREE.PointLight(0xcfe8ff, 1.1, 12, 2); lp.position.set(Math.sin(la) * 7, 5.6, Math.cos(la) * 7); scene.add(lp); lamps.push(lp); }
        var alarm = new THREE.PointLight(0xff2a2a, 0, 22, 2); alarm.position.set(0, 5, 6); scene.add(alarm);
        var bits = mkPoints(260, function (k) { return [(rnd(k) - .5) * 16, rnd(k + 40) * 6, (rnd(k + 90) - .5) * 16]; }, 0xb8e0ff, .05, .55); scene.add(bits);
        // 입구와 격벽
        var door = glowSpr(scene, "rgba(225,245,255,1)", "rgba(90,170,255,.8)", 0, 2.2, R - .3, 6.5, 1);
        var shutter = new THREE.Mesh(new THREE.BoxGeometry(7.4, H + .3, .6), new THREE.MeshLambertMaterial({ map: metalTex(210, 26, 2, 3), emissive: 0x0a1220 })); shutter.position.set(0, H + 6, R - 1.2); scene.add(shutter);
        var hz = new THREE.Mesh(new THREE.BoxGeometry(7.5, .5, .65), new THREE.MeshBasicMaterial({ map: hazardTex() })); hz.position.y = -1.2; shutter.add(hz);
        var hz2 = hz.clone(); hz2.position.y = 1.6; shutter.add(hz2);
        return {
            update: function (t, ta) {
                var walk = ss(.5, 12.8, t), z = 10 - 6.2 * walk, bob = t < 13 ? Math.sin(t * 6.4) * .035 * ss(.5, 2, t) : 0, sh = shakeAt(t, ta, TS_, 12.6);
                var yaw = Math.PI * ss(13.9, 15.3, t);
                camera.position.set(Math.sin(t * 3.2) * .025 + sh[0], 1.62 + bob + sh[1], z);
                camera.rotation.set(-.03 + sh[1] * .6, yaw + sh[0] * .6, sh[0] * .4, "YXZ");
                rings.forEach(function (r, k) { var sp = (1 + k * .6) * (1 + ss(TS_, TS_ + 2, t) * 3); r.rotation.x = ta * sp * (k % 2 ? 1 : -1); r.rotation.y = ta * sp * .5 + k; });
                core.rotation.y = ta * 2; var pul = 1 + .08 * Math.sin(ta * 5); core.scale.set(pul, pul, pul);
                var red = t >= TS_ - .3;
                core.material.color.setHex(red ? 0xffb0a0 : 0xdff8ff); cl.color.setHex(red ? 0xff5a4a : 0x4ac0ff);
                cg.material.color.setHex(red ? 0xff7a6a : 0xffffff);
                lamps.forEach(function (l, k) { l.intensity = t < TS_ ? 1.1 * (rnd(Math.floor(ta * 9) + k * 7) > .22 ? 1 : .1) : .35; });
                alarm.intensity = red ? 2.6 * (Math.sin(ta * 9) > 0 ? 1 : .15) : 0;
                amb.intensity = PL.ambI * (1 - .45 * ss(TS_, TS_ + 4, t));
                var fall = clamp((t - (TS_ - .7)) / .7, 0, 1), dt = t - TS_;
                shutter.position.y = H + 6 - (H + 6 - (H + .3) / 2) * fall * fall + (t > TS_ ? .05 * Math.exp(-dt * 8) * Math.sin(dt * 40) : 0);
                door.material.opacity = t < TS_ ? 1 : Math.max(0, 1 - dt * 6);
                ringF.material.opacity = .5 + .3 * Math.sin(ta * 3);
                sceneTitle(ctl, t, PL, opt);
                ctl.flash(t >= TS_ && t < TS_ + .25 ? .5 * (1 - (t - TS_) / .25) : 0);
            }, dispose: function () { }
        };
    }

    /* --- 해저: 잠수정이 심해 기지로 들어가고, 거대한 그림자가 스치고, 방수 격벽이 닫힌다 --- */
    function buildOcean(scene, camera, ctl, PL, opt) {
        var BG = 0x021a22, i;
        scene.background = new THREE.Color(BG); scene.fog = new THREE.Fog(0x03343e, 3, 36);
        scene.add(new THREE.AmbientLight(0x3a9aa8, .9));
        var sun = new THREE.DirectionalLight(0x9affee, .7); sun.position.set(-3, 10, 4); scene.add(sun);
        var sand = new THREE.Mesh(new THREE.PlaneGeometry(90, 140), new THREE.MeshLambertMaterial({ color: 0x2a5a58 })); sand.rotation.x = -Math.PI / 2; sand.position.set(0, 0, -30); scene.add(sand);
        for (i = 0; i < 26; i++) {           // 바위와 산호
            var side = rnd(i) > .5 ? 1 : -1, rx = side * (4 + rnd(i + 3) * 14), rz = 24 - rnd(i + 8) * 62, hh = 1 + rnd(i + 5) * 3.2;
            var rk = new THREE.Mesh(new THREE.ConeGeometry(.7 + rnd(i + 9) * 1.2, hh, 6), new THREE.MeshLambertMaterial({ color: i % 3 ? 0x1c4a4a : 0x2a6a58 })); rk.position.set(rx, hh / 2, rz); scene.add(rk);
            if (i % 4 === 0) { var cr = new THREE.Mesh(new THREE.ConeGeometry(.25, 1.6, 5), new THREE.MeshBasicMaterial({ color: 0x3affc8 })); cr.position.set(rx + 1, .8, rz + 1); scene.add(cr); }
        }
        for (i = 0; i < 7; i++) {             // 수면에서 내려오는 빛줄기
            var sh = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 40), new THREE.MeshBasicMaterial({ color: 0x7affe8, transparent: true, opacity: .07, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
            sh.position.set(-16 + i * 5.5, 14, 6 - i * 9); sh.rotation.z = .25; scene.add(sh);
        }
        // 기지: 돔 + 도킹 터널
        var dome = new THREE.Mesh(new THREE.SphereGeometry(11, 28, 14, 0, 6.283, 0, 1.5708), new THREE.MeshLambertMaterial({ map: metalTex(190, 26, 10, 3), side: THREE.DoubleSide })); dome.position.set(0, 0, -52); scene.add(dome);
        for (i = 0; i < 16; i++) {
            var wa = i / 16 * 6.283, wl = new THREE.Mesh(new THREE.PlaneGeometry(1.1, .8), new THREE.MeshBasicMaterial({ color: i % 5 === 0 ? 0xffe27a : 0x7affe8 }));
            wl.position.set(Math.sin(wa) * 10.4, 3 + (i % 2) * 2.2, -52 + Math.cos(wa) * 10.4); wl.lookAt(0, 3, -52); wl.rotateY(Math.PI); scene.add(wl);
        }
        var tun = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 14, 20, 1, true), new THREE.MeshLambertMaterial({ map: metalTex(190, 28, 6, 1), side: THREE.BackSide })); tun.rotation.x = Math.PI / 2; tun.position.set(0, 2.4, -40); scene.add(tun);
        var tun2 = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 8, 20, 1, true), new THREE.MeshLambertMaterial({ color: 0x3a5a62 })); tun2.rotation.x = Math.PI / 2; tun2.position.set(0, 2.4, -33); scene.add(tun2);
        var lampT = []; for (i = 0; i < 4; i++) { var tl = new THREE.PointLight(0x3affc8, 1.2, 9, 2); tl.position.set(0, 3.8, -35 - i * 3.5); scene.add(tl); lampT.push(tl); var ring = new THREE.Mesh(new THREE.TorusGeometry(2.3, .06, 6, 28), new THREE.MeshBasicMaterial({ color: 0x7affe8 })); ring.position.set(0, 2.4, -35 - i * 3.5); scene.add(ring); }
        var alarm = new THREE.PointLight(0xff2a2a, 0, 16, 2); alarm.position.set(0, 3.8, -36); scene.add(alarm);
        var hatch = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, .5, 28), new THREE.MeshLambertMaterial({ map: metalTex(210, 30, 2, 2), emissive: 0x041a20 })); hatch.rotation.x = Math.PI / 2; hatch.position.set(7, 2.4, -34.4); scene.add(hatch);
        var hb = new THREE.Mesh(new THREE.TorusGeometry(1.9, .12, 6, 28), new THREE.MeshBasicMaterial({ color: 0xff9a3a })); hb.position.z = .3; hatch.add(hb);
        // 큰 그림자 (고래 같은 것)
        var whale = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), new THREE.MeshBasicMaterial({ color: 0x00080c, transparent: true, opacity: .9, fog: false })); whale.scale.set(13, 2.6, 3.4); scene.add(whale);
        var tail = new THREE.Mesh(new THREE.ConeGeometry(2.4, 6, 4), new THREE.MeshBasicMaterial({ color: 0x00080c, transparent: true, opacity: .9, fog: false })); tail.rotation.z = Math.PI / 2; scene.add(tail);
        // 물고기 떼
        var fish = [];
        for (i = 0; i < 24; i++) { var f = new THREE.Mesh(new THREE.ConeGeometry(.13, .55, 5), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xffd27a : 0x9affd8 })); f.rotation.z = -Math.PI / 2; scene.add(f); fish.push({ m: f, s: i, y: 1.5 + rnd(i) * 4, z: 10 - rnd(i + 2) * 30, sp: 1.4 + rnd(i + 4) * 1.2 }); }
        var bub = mkPoints(260, function (k) { return [(rnd(k) - .5) * 16, rnd(k + 40) * 12, (rnd(k + 90) - .5) * 30]; }, 0xcffff4, .09, .7); scene.add(bub);
        return {
            update: function (t, ta) {
                var go = ss(.5, 13.2, t), z = 22 - 60 * go, tunnel = z < -34;
                var sh = shakeAt(t, ta, TS_, 12.8), bob = Math.sin(t * 1.7) * .08;
                var yaw = Math.PI * ss(13.9, 15.3, t);
                camera.position.set(Math.sin(t * .9) * .5 * (1 - ss(10, 12.5, t)) + sh[0], 2.6 + bob - (tunnel ? .2 : 0) + sh[1], z);
                camera.rotation.set(-.05 + sh[1] * .6 + (t < 12 ? .04 * Math.sin(t * .8) : 0), yaw + sh[0] * .6, sh[0] * .4, "YXZ");
                var bp = bub.geometry.attributes.position;
                for (var k = 0; k < 260; k++) { bp.setXYZ(k, camera.position.x + (rnd(k) - .5) * 16, (rnd(k + 40) * 12 + ta * (.8 + rnd(k + 5))) % 12, camera.position.z - 2 - rnd(k + 90) * 28 * (yaw > 1.5 ? -.3 : 1)); }
                bp.needsUpdate = true;
                fish.forEach(function (q) { var x = -20 + ((ta * q.sp * 2 + q.s * 3) % 40); q.m.position.set(x, q.y + Math.sin(ta * 2 + q.s) * .3, q.z - (q.s % 3) * 2); });
                var wx = -50 + 100 * ss(4, 14, t); whale.position.set(wx, 9, camera.position.z - 18); tail.position.set(wx - 14, 9, camera.position.z - 18); whale.visible = tail.visible = t < 16;
                var closing = clamp((t - (TS_ - .6)) / .6, 0, 1), dt = t - TS_;
                hatch.position.x = 7 - 7 * closing * closing + (t > TS_ ? .04 * Math.exp(-dt * 8) * Math.sin(dt * 40) : 0);
                alarm.intensity = t >= TS_ - .3 ? 2.6 * (Math.sin(ta * 9) > 0 ? 1 : .15) : 0;
                lampT.forEach(function (l) { l.intensity = t >= TS_ ? .5 : 1.2; });
                sceneTitle(ctl, t, PL, opt);
                ctl.flash(t >= TS_ && t < TS_ + .25 ? .5 * (1 - (t - TS_) / .25) : 0);
            }, dispose: function () { }
        };
    }

    /* --- 우주: 구조선이 정거장에 다가가 도킹하는 순간 운석이 통로를 때린다 --- */
    function earthTex() {
        var c = document.createElement("canvas"); c.width = 256; c.height = 128; var x = c.getContext("2d");
        x.fillStyle = "#0b3f8c"; x.fillRect(0, 0, 256, 128);
        for (var i = 0; i < 26; i++) { x.fillStyle = i % 3 ? "#2f8a4a" : "#9a8a4a"; x.beginPath(); x.ellipse(rnd(i) * 256, 20 + rnd(i + 7) * 90, 10 + rnd(i + 3) * 26, 6 + rnd(i + 5) * 14, rnd(i + 2) * 3, 0, 6.283); x.fill(); }
        for (i = 0; i < 40; i++) { x.fillStyle = "rgba(255,255,255,.55)"; x.beginPath(); x.ellipse(rnd(i + 90) * 256, rnd(i + 70) * 128, 14 + rnd(i + 1) * 22, 3 + rnd(i + 4) * 5, rnd(i + 8) * 3, 0, 6.283); x.fill(); }
        return new THREE.CanvasTexture(c);
    }
    function buildSpace(scene, camera, ctl, PL, opt) {
        var i; scene.background = new THREE.Color(0x010103);
        var stars = mkPoints(900, function (k) { var a = rnd(k) * 6.283, b = Math.acos(2 * rnd(k + 300) - 1), r = 70; return [r * Math.sin(b) * Math.cos(a), r * Math.cos(b), r * Math.sin(b) * Math.sin(a)]; }, 0xffffff, .45, .9);
        stars.material.sizeAttenuation = false; stars.material.size = 1.6; stars.material.fog = false; scene.add(stars);
        var sunL = new THREE.DirectionalLight(0xfff0dc, 1.5); sunL.position.set(30, 18, 20); scene.add(sunL);
        scene.add(new THREE.AmbientLight(0x30384a, .9));
        var earth = new THREE.Mesh(new THREE.SphereGeometry(34, 40, 24), new THREE.MeshLambertMaterial({ map: earthTex() })); earth.position.set(-14, -44, -46); scene.add(earth);
        glowSpr(scene, "rgba(120,190,255,.55)", "rgba(60,120,255,.25)", -14, -44, -47, 92, .6);
        // 정거장
        var st = new THREE.Group(); st.position.set(0, 0, -30); scene.add(st);
        var hullM = new THREE.MeshLambertMaterial({ map: metalTex(215, 40, 4, 2), color: 0xdddddd });
        var hub = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 14, 20), hullM); hub.rotation.x = Math.PI / 2; st.add(hub);
        var ringS = new THREE.Group(); st.add(ringS);
        var rr = new THREE.Mesh(new THREE.TorusGeometry(9, .8, 10, 48), hullM); ringS.add(rr);
        for (i = 0; i < 4; i++) { var spk = new THREE.Mesh(new THREE.BoxGeometry(.5, 9, .5), hullM); spk.rotation.z = i * Math.PI / 4 + Math.PI / 2; spk.position.y = 0; var sp2 = spk.clone(); spk.rotation.z = i * Math.PI / 2; ringS.add(spk); }
        for (i = 0; i < 12; i++) { var wn = new THREE.Mesh(new THREE.BoxGeometry(.7, .5, .5), new THREE.MeshBasicMaterial({ color: 0xffe9a0 })); var wa = i / 12 * 6.283; wn.position.set(Math.cos(wa) * 9, Math.sin(wa) * 9, .85); ringS.add(wn); }
        [-1, 1].forEach(function (s) { var pn = new THREE.Mesh(new THREE.BoxGeometry(9, .08, 4), new THREE.MeshLambertMaterial({ color: 0x1a3a7a, emissive: 0x0a1a3a })); pn.position.set(s * 8, 0, 3); st.add(pn); var arm = new THREE.Mesh(new THREE.CylinderGeometry(.12, .12, 4, 6), hullM); arm.rotation.z = Math.PI / 2; arm.position.set(s * 3.4, 0, 3); st.add(arm); });
        var warn = []; for (i = 0; i < 5; i++) { var wsp = glowSpr(scene, "rgba(255,200,200,1)", "rgba(255,40,30,.7)", Math.cos(i * 1.3) * 3, Math.sin(i * 1.3) * 3, -30 + 4 - i * 2.5, 1.6, 1); warn.push(wsp); }
        var port = new THREE.Mesh(new THREE.TorusGeometry(1.7, .25, 8, 24), new THREE.MeshBasicMaterial({ color: 0xffb060 })); port.position.set(0, 0, -22.8); scene.add(port);
        var iris = new THREE.Mesh(new THREE.CircleGeometry(1.7, 24), new THREE.MeshLambertMaterial({ color: 0x888888, emissive: 0x202020, side: THREE.DoubleSide })); iris.position.set(0, 0, -22.9); iris.scale.set(.01, .01, 1); scene.add(iris);
        var tube = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 1, 16, 1, true), new THREE.MeshLambertMaterial({ color: 0xcfd6e0, emissive: 0x18202a, side: THREE.DoubleSide })); tube.rotation.x = Math.PI / 2; scene.add(tube);
        // 운석
        var met = new THREE.Mesh(new THREE.IcosahedronGeometry(.9, 0), new THREE.MeshLambertMaterial({ color: 0x6a5a4a, emissive: 0x401800 })); scene.add(met);
        var tail = glowSpr(scene, "rgba(255,230,180,1)", "rgba(255,110,30,.6)", 0, 0, 0, 5, .9);
        var deb = mkPoints(150, function (k) { return [0, 0, 0]; }, 0xffd9a0, .22, 1); deb.material.sizeAttenuation = true; scene.add(deb);
        var dv = []; for (i = 0; i < 150; i++) dv.push([(rnd(i) - .5) * 14, (rnd(i + 30) - .5) * 14, (rnd(i + 60) - .2) * 14]);
        var alarmL = new THREE.PointLight(0xff3020, 0, 40, 2); scene.add(alarmL);
        return {
            update: function (t, ta) {
                var cz = 18 - 24 * ss(.5, 13, t), sh = shakeAt(t, ta, TS_, 12.6), dt = t - TS_;
                var drift = t >= TS_ ? 4 * (1 - Math.exp(-dt * 1.2)) : 0;
                camera.position.set(Math.sin(t * .6) * .3 + sh[0], .4 + Math.sin(t * .8) * .12 + sh[1], cz + drift);
                camera.rotation.set(.0 + sh[1] * .6, sh[0] * .6, sh[0] * .5 + Math.sin(t * .4) * .02, "YXZ");
                ringS.rotation.z = ta * .25; earth.rotation.y = ta * .02;
                warn.forEach(function (w, k) { w.material.opacity = Math.sin(ta * 5 + k) > 0 ? 1 : .2; });
                var ext = ss(9.5, 13.6, t), len = 8.7 * ext + .01;                           // 도킹 통로가 뻗어 나온다
                var cut = t >= TS_ ? clamp(dt / .5, 0, 1) : 0;
                tube.scale.set(1, len, 1); tube.position.set(0, 0, -22.8 + len / 2 + cut * 14); tube.visible = ext > .01 && cut < 1;
                port.material.color.setHex(t >= TS_ ? 0xff3a2a : 0xffb060);
                var cl = ss(TS_ + .15, TS_ + .9, t); iris.scale.set(.01 + cl, .01 + cl, 1);
                var mp = ss(14.6, TS_, t);                                                    // 운석: 오른쪽 위에서 통로로
                met.position.set(14 - 14 * mp, 8 - 8 * mp, -10 - 0 * mp + (-4) * mp); tail.position.set(met.position.x + 2.2 * (1 - mp) + .5, met.position.y + 1.6 * (1 - mp) + .3, met.position.z + .2);
                met.visible = tail.visible = t > 14.6 && t < TS_ + .02; met.rotation.x = ta * 6; met.rotation.y = ta * 4;
                var da = deb.geometry.attributes.position;
                for (var k = 0; k < 150; k++) { var e = Math.max(0, dt); if (t < TS_) da.setXYZ(k, 0, -999, 0); else da.setXYZ(k, dv[k][0] * e * .9, dv[k][1] * e * .9, -12 + dv[k][2] * e * .9); }
                da.needsUpdate = true;
                alarmL.position.set(0, 0, -20); alarmL.intensity = t >= TS_ - .3 ? 3 * (Math.sin(ta * 9) > 0 ? 1 : .2) : 0;
                sceneTitle(ctl, t, PL, opt);
                ctl.flash(t >= TS_ && t < TS_ + .3 ? .8 * (1 - (t - TS_) / .3) : 0);
            }, dispose: function () { }
        };
    }

    /* --- 마법학교: 밤의 도서관에 들어서면 금서가 펼쳐지고, 책들이 날아다니며 문이 잠긴다 --- */
    function shelfTex() {
        var c = document.createElement("canvas"); c.width = 256; c.height = 256; var x = c.getContext("2d");
        x.fillStyle = "#1a0f1e"; x.fillRect(0, 0, 256, 256);
        var cols = ["#6a2c78", "#2c4a8a", "#8a2c3a", "#2c7a6a", "#9a7a2a", "#4a2c5a"];
        for (var r = 0; r < 6; r++) {
            var px = 0, py = r * 42 + 4; while (px < 252) { var w = 6 + rnd(px + r * 13) * 10, h = 26 + rnd(px * 3 + r) * 12; x.fillStyle = cols[Math.floor(rnd(px + r * 7) * 6)]; x.fillRect(px, py + (36 - h), w - 1, h); x.fillStyle = "rgba(255,230,160,.5)"; x.fillRect(px + 1, py + (36 - h) + 4, w - 3, 2); px += w; }
            x.fillStyle = "#3a2410"; x.fillRect(0, py + 36, 256, 5);
        }
        var t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
    }
    function buildMagic(scene, camera, ctl, PL, opt) {
        var BG = PL.bg, i, LZ = 44;
        scene.background = new THREE.Color(BG); scene.fog = new THREE.Fog(BG, 3, 30);
        var st = shelfTex(); st.repeat.set(9, 1);
        var shM = new THREE.MeshLambertMaterial({ map: st });
        [-1, 1].forEach(function (s) { var w = new THREE.Mesh(new THREE.PlaneGeometry(LZ, 9), shM); w.rotation.y = -s * Math.PI / 2; w.position.set(s * 5, 4.5, -2); scene.add(w); });
        var fl = new THREE.Mesh(new THREE.PlaneGeometry(10, LZ), new THREE.MeshLambertMaterial({ map: stoneTex(280, 22, 16, 2, 8) })); fl.rotation.x = -Math.PI / 2; fl.position.z = -2; scene.add(fl);
        var ce = new THREE.Mesh(new THREE.PlaneGeometry(10, LZ), new THREE.MeshLambertMaterial({ color: 0x120a1a })); ce.rotation.x = Math.PI / 2; ce.position.set(0, 9, -2); scene.add(ce);
        var ew = new THREE.Mesh(new THREE.PlaneGeometry(10, 9), new THREE.MeshLambertMaterial({ color: 0x1a1024 })); ew.position.set(0, 4.5, -24); scene.add(ew);
        var gw = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 5), new THREE.MeshBasicMaterial({ color: 0x4a2a78 })); gw.position.set(0, 4, -23.9); scene.add(gw);   // 스테인드글라스 같은 큰 창
        glowSpr(scene, "rgba(230,200,255,.8)", "rgba(150,90,230,.35)", 0, 4, -23.6, 8, .7);
        scene.add(new THREE.AmbientLight(PL.amb, PL.ambI));
        // 받침대와 금서
        var ped = new THREE.Mesh(new THREE.CylinderGeometry(.7, 1, 1.5, 12), new THREE.MeshLambertMaterial({ color: 0x3a2a4a })); ped.position.set(0, .75, -12); scene.add(ped);
        var rune = new THREE.Mesh(new THREE.RingGeometry(2.4, 2.7, 48), new THREE.MeshBasicMaterial({ color: 0xc69aff, transparent: true, opacity: .8, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })); rune.rotation.x = -Math.PI / 2; rune.position.set(0, .05, -12); scene.add(rune);
        var rune2 = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.6, 6), rune.material); rune2.rotation.x = -Math.PI / 2; rune2.position.set(0, .06, -12); scene.add(rune2);
        var book = new THREE.Group(); book.position.set(0, 1.75, -12); scene.add(book);
        var pgM = new THREE.MeshLambertMaterial({ color: 0xfff0d0, emissive: 0x6a4a9a });
        var pgL = new THREE.Mesh(new THREE.BoxGeometry(.55, .06, .8), pgM), pgR = pgL.clone(); pgL.position.x = -.28; pgR.position.x = .28; book.add(pgL); book.add(pgR);
        var cvM = new THREE.MeshLambertMaterial({ color: 0x4a1a78, emissive: 0x240a40 });
        var coverR = new THREE.Group(); coverR.position.x = .56; var cR = new THREE.Mesh(new THREE.BoxGeometry(.58, .05, .84), cvM); cR.position.x = -.28; coverR.add(cR); book.add(coverR);
        var coverL = new THREE.Group(); coverL.position.x = -.56; var cL = new THREE.Mesh(new THREE.BoxGeometry(.58, .05, .84), cvM); cL.position.x = .28; coverL.add(cL); book.add(coverL);
        var beam = new THREE.Mesh(new THREE.CylinderGeometry(.35, 1.4, 9, 18, 1, true), new THREE.MeshBasicMaterial({ color: 0xb27aff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); beam.position.set(0, 6, -12); scene.add(beam);
        var bg = glowSpr(scene, "rgba(245,230,255,1)", "rgba(170,100,255,.6)", 0, 2.2, -12, 3.5, .5);
        var bl = new THREE.PointLight(0xb27aff, 0, 20, 2); bl.position.set(0, 2.4, -12); scene.add(bl);
        // 떠다니는 촛불
        var can = [];
        for (i = 0; i < 26; i++) {
            var cx = (rnd(i) - .5) * 8, cy = 4 + rnd(i + 3) * 4, cz = 12 - rnd(i + 5) * 32;
            var cd = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, .35, 6), new THREE.MeshBasicMaterial({ color: 0xfff0d0 })); cd.position.set(cx, cy, cz); scene.add(cd);
            var cf = glowSpr(scene, "rgba(255,240,180,1)", "rgba(255,150,40,.6)", cx, cy + .3, cz, .8, 1);
            can.push({ d: cd, f: cf, y: cy, s: i });
        }
        var cLights = [new THREE.PointLight(0xffc27a, 1.2, 12, 2), new THREE.PointLight(0xffc27a, 1.2, 12, 2)]; cLights.forEach(function (l) { scene.add(l); });
        var motes = mkPoints(300, function (k) { return [(rnd(k) - .5) * 9, rnd(k + 40) * 8, 12 - rnd(k + 99) * 34]; }, 0xe8c8ff, .05, .6); scene.add(motes);
        var flyers = [];
        for (i = 0; i < 14; i++) {              // 서가에서 날아오르는 책들
            var fb = new THREE.Mesh(new THREE.BoxGeometry(.5, .08, .38), new THREE.MeshBasicMaterial({ color: [0x8a4ac8, 0x4a7ac8, 0xc84a6a, 0x4ac8a0][i % 4] })); scene.add(fb);
            flyers.push({ m: fb, s: i, side: i % 2 ? 1 : -1, z0: -2 - rnd(i) * 14 });
        }
        // 문
        var doorL = new THREE.Group(), doorR = new THREE.Group(); doorL.position.set(-2.2, 0, 19); doorR.position.set(2.2, 0, 19); scene.add(doorL); scene.add(doorR);
        var dM = new THREE.MeshLambertMaterial({ map: stoneTex(30, 40, 24, 1, 2), color: 0xcaa27a, emissive: 0x2a1a38 }); var dLight = new THREE.PointLight(0xc69aff, 0, 16, 2); dLight.position.set(0, 4, 14); scene.add(dLight);
        var dl = new THREE.Mesh(new THREE.BoxGeometry(2.2, 6, .3), dM); dl.position.set(1.1, 3, 0); doorL.add(dl);
        var dr = new THREE.Mesh(new THREE.BoxGeometry(2.2, 6, .3), dM); dr.position.set(-1.1, 3, 0); doorR.add(dr);
        var seal = glowSpr(scene, "rgba(245,230,255,1)", "rgba(180,110,255,.8)", 0, 3, 18.6, 6, 0);
        var outG = glowSpr(scene, "rgba(220,235,255,1)", "rgba(120,150,255,.5)", 0, 3, 19.6, 8, .9);
        return {
            update: function (t, ta) {
                var walk = ss(.5, 12.8, t), z = 14 - 14 * walk, bob = t < 13 ? Math.sin(t * 6.4) * .035 * ss(.5, 2, t) : 0, sh = shakeAt(t, ta, TS_, 12.8);
                var yaw = Math.PI * ss(13.9, 15.3, t);
                camera.position.set(Math.sin(t * 3.2) * .025 + sh[0], 1.62 + bob + sh[1], z);
                camera.rotation.set(-.03 + sh[1] * .6 + .1 * ss(7, 11, t) * (1 - ss(13.8, 14.8, t)), yaw + sh[0] * .6, sh[0] * .4, "YXZ");
                var op = ss(6.6, 10.5, t), shut = t >= TS_ ? 1 : 0;
                coverR.rotation.z = -2.7 * op * .9; coverL.rotation.z = 2.7 * op * .9;
                book.position.y = 1.75 + .5 * ss(6, 10, t) + Math.sin(ta * 1.6) * .06 * ss(6, 10, t); book.rotation.y = ta * .5 * ss(7, 11, t);
                beam.material.opacity = .28 * op; bg.material.opacity = .4 + .5 * op; bl.intensity = 2.6 * op + .3; bl.position.y = book.position.y + .6;
                rune.rotation.z = ta * .4; rune2.rotation.z = -ta * .6; rune.material.opacity = .35 + .45 * op;
                can.forEach(function (c) { var yy = c.y + Math.sin(ta * 1.1 + c.s) * .25; c.d.position.y = yy; c.f.position.y = yy + .3; c.f.scale.set(.8 + .12 * Math.sin(ta * 13 + c.s), .8 + .12 * Math.sin(ta * 13 + c.s), 1); });
                cLights[0].position.set(-1.5, 4.5, camera.position.z - 4); cLights[1].position.set(1.5, 4.5, camera.position.z - 10);
                var fp = ss(10.8, 15.6, t);
                flyers.forEach(function (f) { var a = fp * 6.283 + f.s; f.m.visible = fp > .02 && t < TS_ + 3; f.m.position.set(f.side * (4.6 - 4.6 * fp * Math.abs(Math.sin(f.s * 1.7)) * 1.0) + Math.sin(a) * .9, 1.3 + fp * (3 + f.s % 4) + Math.cos(a * 1.3) * .5, f.z0 + fp * 9 * (f.s % 3 - 1) + Math.cos(a) * 1.5); f.m.rotation.set(a, a * 1.3, a * .7); });
                // 문: 열려 있다가 TS 에 쾅 닫힌다
                var cl = clamp((t - (TS_ - .5)) / .5, 0, 1), dt = t - TS_, ang = 1.35 * (1 - cl * cl) + (t > TS_ ? .035 * Math.exp(-dt * 7) * Math.sin(dt * 38) : 0);
                doorL.rotation.y = ang; doorR.rotation.y = -ang;
                seal.material.opacity = t >= TS_ ? Math.max(0, 1.2 - dt * .35) : 0; outG.material.opacity = t < TS_ ? .9 : Math.max(0, .9 - dt * 6);
                motes.rotation.y = ta * .02; dLight.intensity = t >= TS_ ? 2.4 * Math.max(0, 1 - dt * .25) : 1.0;
                sceneTitle(ctl, t, PL, opt);
                ctl.flash(t >= TS_ && t < TS_ + .3 ? .55 * (1 - (t - TS_) / .3) : 0);
            }, dispose: function () { }
        };
    }
    var SCENE_BUILD = { lab: buildLab, ocean: buildOcean, space: buildSpace, magic: buildMagic };

    /* ============ 처음 장면: 피라미드 복도 ============ */
    // 글 읽는 시간에 맞춰 글이 나오는 시각(times), 시작 단추가 나오는 시각(ready), 장면 속도(scale)를 정한다.
    function layout(durs, first, gap, evIdx, evTime, nominalReady) {
        var times = [], t = first, i;
        for (i = 0; i < durs.length; i++) { times.push(t); t += durs[i] + gap; }
        var ready = Math.max(times[times.length - 1] + durs[durs.length - 1] + 1.2, 4);
        var scale = evIdx != null && times[evIdx] ? evTime / times[evIdx] : nominalReady / ready;
        return { times: times, ready: ready, scale: scale };
    }
    function play(host, lines, onDone, opt) {
        if (opt && opt.seek != null) return playStage(host, lines, onDone, opt, { times: [1.8, 6.6, 15.9, 18.6], ready: 22.5, scale: 1 });
        Narr.prepare(lines, function (durs) {
            var ev = (window.Escape && Escape.eventLine) ? Escape.eventLine() : 2;
            if (ev >= lines.length) ev = lines.length - 1;
            playStage(host, lines, onDone, opt, layout(durs, 1.8, .5, ev, 15.9, 22.5));
        });
    }
    function playStage(host, lines, onDone, opt, tm) {
        var READY = tm.ready, PL = pal(opt && opt.scenario), lab = PL.tech;
        stage({
            music: "intro", lines: lines, times: tm.times, scale: tm.scale, ready: READY, scenario: opt && opt.scenario, goText: "탐험 시작 ▶", onDone: onDone, seek: opt && opt.seek,
            build: function (scene, camera, ctl) {
                if (opt && SCENE_BUILD[opt.scenario]) return SCENE_BUILD[opt.scenario](scene, camera, ctl, PL, opt);
                var BG = PL.bg;
                scene.background = new THREE.Color(BG);
                scene.fog = new THREE.Fog(BG, 1.5, 22);
                var L = 64, W = 4, H = 4;
                var wallTex = lab ? metalTex(215, 30, 16, 1) : stoneTex(33, 38, 33, 16, 1.1), floorTex = lab ? metalTex(220, 16, 3, 16) : stoneTex(30, 30, 24, 3, 16), ceilTex = lab ? metalTex(215, 20, 3, 16) : stoneTex(30, 30, 18, 3, 16);
                var wm = new THREE.MeshLambertMaterial({ map: wallTex });
                var left = new THREE.Mesh(new THREE.PlaneGeometry(L, H), wm); left.rotation.y = Math.PI / 2; left.position.set(-W / 2, H / 2, -L / 2 + 4); scene.add(left);
                var right = new THREE.Mesh(new THREE.PlaneGeometry(L, H), wm); right.rotation.y = -Math.PI / 2; right.position.set(W / 2, H / 2, -L / 2 + 4); scene.add(right);
                var floor = new THREE.Mesh(new THREE.PlaneGeometry(W, L), new THREE.MeshLambertMaterial({ map: floorTex })); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, -L / 2 + 4); scene.add(floor);
                var ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, L), new THREE.MeshLambertMaterial({ map: ceilTex })); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, H, -L / 2 + 4); scene.add(ceil);
                var endWall = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshLambertMaterial({ color: BG })); endWall.position.set(0, H / 2, -L + 4); scene.add(endWall);

                var rl = lab ? signTex() : reliefTex(), rm = lab ? new THREE.MeshBasicMaterial({ map: rl, transparent: true, depthWrite: false }) : new THREE.MeshLambertMaterial({ map: rl, transparent: true, depthWrite: false });
                for (var i = 0; i < 9; i++) {
                    var z = -3.5 - i * 6.5, s = i % 2 ? 1 : -1;
                    var p = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.7), rm); p.position.set(s * 1.985, 2.1, z - 3); p.rotation.y = -s * Math.PI / 2; scene.add(p);
                }
                // 기둥(복도에 깊이를 준다)
                var pm = new THREE.MeshLambertMaterial({ map: lab ? metalTex(215, 22, 1, 2) : stoneTex(32, 34, 28, 1, 2) });
                for (i = 0; i < 12; i++) { [-1, 1].forEach(function (s2) { var c = new THREE.Mesh(new THREE.BoxGeometry(.45, H, .6), pm); c.position.set(s2 * 1.78, H / 2, -2 - i * 5.2); scene.add(c); }); }

                // 횃불
                var flames = [], torchPos = [];
                for (i = 0; i < 10; i++) { var sd = i % 2 ? 1 : -1; torchPos.push(addTorch(scene, sd * 1.7, 2.3, -4 - i * 5.2, sd, null, flames, PL.torch)); }
                var amb = new THREE.AmbientLight(PL.amb, PL.ambI); scene.add(amb);
                var hand = new THREE.PointLight(PL.hand, 1.5, 11, 2); scene.add(hand);
                var tl = [new THREE.PointLight(PL.tl, 1.3, 10, 2), new THREE.PointLight(PL.tl, 1.1, 10, 2)]; tl.forEach(function (l) { scene.add(l); });
                var entr = new THREE.PointLight(PL.entr, 2.4, 14, 2); entr.position.set(0, 2, 2.2); scene.add(entr);
                // 입구의 노을빛
                var gl = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: glowTex(PL.gi, PL.gm), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
                gl.position.set(0, 2.1, 2.9); gl.rotation.y = Math.PI; gl.material.side = THREE.DoubleSide; scene.add(gl);
                // 먼지
                var N = 420, pos = new Float32Array(N * 3);
                for (i = 0; i < N; i++) { pos[i * 3] = (rnd(i) - .5) * 3.6; pos[i * 3 + 1] = rnd(i + 50) * 3.8; pos[i * 3 + 2] = 3 - rnd(i + 99) * 40; }
                var dg = new THREE.BufferGeometry(); dg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
                var dust = new THREE.Points(dg, new THREE.PointsMaterial({ color: PL.dust, size: .045, transparent: true, opacity: .5, blending: THREE.AdditiveBlending, depthWrite: false })); scene.add(dust);
                // 떨어지는 돌문
                var slabTex = lab ? metalTex(210, 26, 2, 3) : stoneTex(35, 25, 30, 1, 1);
                var slab = new THREE.Mesh(new THREE.BoxGeometry(W + .1, H + .2, 1.3), new THREE.MeshLambertMaterial({ map: slabTex, color: 0xc8b8a0, emissive: PL.slabEm })); slab.position.set(0, 10, -15.6); scene.add(slab);
                var bands = new THREE.Mesh(new THREE.BoxGeometry(W + .12, lab ? .3 : .12, 1.34), lab ? new THREE.MeshBasicMaterial({ map: hazardTex() }) : new THREE.MeshBasicMaterial({ color: PL.band || 0x8a6a2a })); slab.add(bands); bands.position.y = .8;
                var bands2 = bands.clone(); bands2.position.y = -.8; slab.add(bands2);
                // 먼지 구름(충격)
                var puffs = [], pt = glowTex(PL.pi, PL.pm);
                for (i = 0; i < 16; i++) {
                    var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: pt, transparent: true, depthWrite: false, opacity: 0 }));
                    scene.add(sp); puffs.push({ s: sp, a: rnd(i) * 6.28, v: .8 + rnd(i + 3) * 2.4, y: rnd(i + 7) * 2.4 });
                }
                var fall = []; // 천장에서 떨어지는 부스러기
                var gN = 120, gpos = new Float32Array(gN * 3);
                var gg = new THREE.BufferGeometry(); gg.setAttribute("position", new THREE.BufferAttribute(gpos, 3));
                var grit = new THREE.Points(gg, new THREE.PointsMaterial({ color: PL.grit, size: .06, transparent: true, opacity: .8, depthWrite: false })); scene.add(grit);

                var alarm = new THREE.PointLight(0xff2a2a, 0, 14, 2); scene.add(alarm);
                var TS = 16.0;              // 돌문이 바닥에 닿는 시각
                var SLAB_Z = -15.6;

                return {
                    update: function (t, ta) {
                        flickerFlames(flames, ta);
                        if (PL.alarm) { var on = t > TS - .3 ? (Math.sin(ta * 9) > 0 ? 1 : .15) : 0; alarm.intensity = 2.6 * on; alarm.position.set(0, 3.3, camera.position.z - 3); }
                        // 카메라: 걸어 들어감 → 멈춤 → 뒤돌아봄 → 돌문
                        var walk = ss(0.5, 13.4, t), z = 1.0 - walk * 26 * (0.6 + 0.4 * walk) / 1.0;
                        z = 1.0 - (26) * walk;
                        var bob = t < 13.5 ? Math.sin(t * 6.4) * 0.035 * ss(0.5, 2, t) : 0;
                        var turn = ss(13.9, 15.3, t) - ss(19.8, 22.4, t) * 0.0;
                        var yaw = Math.PI * turn;
                        var shake = 0;
                        if (t > 12.6 && t < TS) shake = 0.012 + 0.04 * ss(12.6, TS, t);
                        if (t >= TS) shake = 0.22 * Math.exp(-(t - TS) * 2.6) + 0.006;
                        var sx = (Math.sin(ta * 63) + Math.sin(ta * 41 + 2)) * .5 * shake, sy = (Math.sin(ta * 57 + 1) + Math.sin(ta * 37)) * .5 * shake;
                        camera.position.set(Math.sin(t * 3.2) * .025 + sx, 1.62 + bob + sy, z);
                        camera.rotation.set(-.03 + sy * .6 + Math.sin(t * .7) * .01, yaw + sx * .6, sx * .4, "YXZ");
                        hand.position.set(camera.position.x + .3, camera.position.y - .1, camera.position.z - .6);
                        // 가까운 횃불 두 개에 조명 붙이기
                        var ahead = []; torchPos.forEach(function (p) { if (p.z < z + 1 && p.z > z - 16) ahead.push(p); });
                        for (var k = 0; k < 2; k++) { var tp = ahead[k]; if (tp) { tl[k].position.set(tp.x * 0.9, tp.y, tp.z); tl[k].intensity = (1.2 + Math.sin(ta * 13 + k * 3) * .25 + (rnd(Math.floor(ta * 12) + k) - .5) * .4); } else tl[k].intensity = 0; }
                        // 돌문
                        var dt = t - TS, fallT = Math.max(0, t - (TS - .62));
                        var y = 6.1 - clamp(fallT, 0, .62) * clamp(fallT, 0, .62) * 0.5 * 33;          // 약 6.1 → 0.1
                        var h = H + .2;
                        slab.position.y = Math.max(h / 2, 6.1 + h / 2 - 0.5 * 40 * Math.min(fallT, 1) * Math.min(fallT, 1));
                        if (t > TS) slab.position.y = h / 2 + Math.max(0, .05 * Math.exp(-dt * 8) * Math.sin(dt * 40));
                        // 입구 빛: 문이 닫히면 사라짐
                        var open = t < TS ? 1 : Math.max(0, 1 - dt * 6);
                        entr.intensity = 2.4 * open; gl.material.opacity = open; gl.visible = open > .02;
                        amb.intensity = (0.55 - 0.3 * ss(TS, TS + 4.5, t));
                        hand.intensity = 1.5 - .9 * ss(TS + 1, TS + 5, t) + Math.sin(ta * 11) * .06;
                        // 충격 먼지
                        puffs.forEach(function (p, i) {
                            var e = Math.max(0, dt); var vis = t > TS ? 1 : 0;
                            var rr = .8 + p.v * e * .9;
                            p.s.position.set(Math.cos(p.a) * Math.min(rr, 3.2) * .8, .3 + p.y * (.3 + e * .4), SLAB_Z - 1.0 - Math.abs(Math.sin(p.a)) * rr * .9 - e * 1.2);
                            var sc = 1.6 + e * 3.4; p.s.scale.set(sc, sc, 1);
                            p.s.material.opacity = vis * Math.max(0, .6 - e * .26);
                        });
                        // 부스러기
                        var ga = gg.attributes.position;
                        for (var q = 0; q < gN; q++) {
                            var born = 12.6 + rnd(q) * 3.4, age = t - born, on = age > 0 && age < 3.2;
                            if (!on) { ga.setXYZ(q, 0, -9, 0); continue; }
                            ga.setXYZ(q, (rnd(q + 5) - .5) * 3.4, Math.max(0, 3.9 - age * age * 2.2), camera.position.z - 1 - rnd(q + 9) * 9 * (turn > .5 ? -.2 : 1) + (turn > .5 ? 4 : 0));
                        }
                        ga.needsUpdate = true; grit.visible = t > 12.6;
                        // 제목 카드와 밝기
                        ctl.title(t > .6 && t < 3.6, PL.title, "탈 출 아 카 데 미" + (opt && opt.subject ? "  ·  " + String(opt.subject).split("").join(" ") : ""));
                        ctl.fade(1 - ss(0, 1.5, t));
                        ctl.flash(t >= TS && t < TS + .25 ? .5 * (1 - (t - TS) / .25) : 0);
                    },
                    dispose: function () { }
                };
            }
        });
    }

    /* ============ 방 이동 장면: 열쇠 조각 → 문 열림 ============ */
    function door(host, opt, onDone, o2) {
        if (o2 && o2.seek != null) return doorStage(host, opt, onDone, o2, { times: opt.last ? [.6, 3.8, 6.2] : [.6, 3.8, 6.6], ready: opt.last ? 9.0 : 10.2, scale: 1 });
        Narr.prepare(opt.lines || [], function (durs) { doorStage(host, opt, onDone, o2, layout(durs, .6, .4, null, 0, opt.last ? 9.0 : 10.2)); });
    }
    function doorStage(host, opt, onDone, o2, tm) {
        var th = opt.theme || { bg: "#2a1d0e", glow: "#ffd54a", name: "", emoji: "" }, PL = pal(opt.scenario), lab = PL.tech;
        var READY = opt.last ? 9.0 : 10.2;
        var title = opt.last ? th.emoji + "  " + th.name : "방 " + opt.roomNo + "  ·  " + th.name;
        stage({
            door: true, music: "intro", lines: opt.lines, times: tm.times, scale: tm.scale, ready: tm.ready, scenario: opt.scenario, goText: opt.last ? "자물쇠로 가기 ▶" : "다음 방으로 ▶", onDone: onDone, seek: o2 && o2.seek,
            build: function (scene, camera, ctl) {
                var i, bg = new THREE.Color(th.bg), glow = new THREE.Color(th.glow);
                scene.background = new THREE.Color(0x040302);
                scene.fog = new THREE.Fog(0x040302, 3, 22);
                var tex = lab ? metalTex(215, 28, 5, 2.4) : stoneTex(33, 30, 30, 5, 2.4);
                var shell = new THREE.Mesh(new THREE.BoxGeometry(11, 6.4, 20), new THREE.MeshLambertMaterial({ map: tex, side: THREE.BackSide, color: bg.clone().lerp(new THREE.Color(0xffffff), .55) }));
                shell.position.set(0, 3.2, -8); scene.add(shell);
                var floorT = lab ? metalTex(220, 16, 4, 6) : stoneTex(32, 28, 22, 4, 6);
                var floor = new THREE.Mesh(new THREE.PlaneGeometry(11, 20), new THREE.MeshLambertMaterial({ map: floorT })); floor.rotation.x = -Math.PI / 2; floor.position.set(0, .01, -8); scene.add(floor);
                // 문틀 + 문짝
                var gold = new THREE.MeshLambertMaterial({ color: PL.gold, emissive: PL.goldEm });
                var stone = new THREE.MeshLambertMaterial({ map: lab ? metalTex(215, 30, 1, 2) : stoneTex(34, 22, 34, 1, 2), color: PL.stoneC });
                var DZ = -8;
                [[-2.3, 0], [2.3, 0]].forEach(function (p) { var c = new THREE.Mesh(new THREE.BoxGeometry(.9, 5, .9), stone); c.position.set(p[0], 2.5, DZ + .1); scene.add(c); var g2 = new THREE.Mesh(new THREE.BoxGeometry(.12, 5.02, .95), gold); g2.position.set(p[0] + (p[0] < 0 ? .45 : -.45), 2.5, DZ + .1); scene.add(g2); });
                var lint = new THREE.Mesh(new THREE.BoxGeometry(5.5, .9, .9), stone); lint.position.set(0, 4.7, DZ + .1); scene.add(lint);
                var lg = new THREE.Mesh(new THREE.BoxGeometry(4.7, .12, .95), gold); lg.position.set(0, 4.22, DZ + .1); scene.add(lg);
                // 문 뒤의 빛
                var back = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.3), new THREE.MeshBasicMaterial({ color: PL.back })); back.position.set(0, 2.15, DZ - 2.2); scene.add(back);
                var wallM = new THREE.MeshLambertMaterial({ map: lab ? metalTex(215, 26, 3, 2.4) : stoneTex(33, 28, 30, 3, 2.4), color: bg.clone().lerp(new THREE.Color(0xffffff), .5) });
                [[-4.125, 2.75, 6.4, 3.2], [4.125, 2.75, 6.4, 3.2]].forEach(function (w) { var m = new THREE.Mesh(new THREE.BoxGeometry(w[1], w[2], .5), wallM); m.position.set(w[0], w[3], DZ - .1); scene.add(m); });
                var topW = new THREE.Mesh(new THREE.BoxGeometry(5.5, 2, .5), wallM); topW.position.set(0, 5.4, DZ - .1); scene.add(topW);
                var doorGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex("rgba(255,244,200,1)", "rgba(255,200,90,.55)"), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 })); doorGlow.position.set(0, 2.3, DZ + .6); doorGlow.scale.set(7, 7, 1); scene.add(doorGlow);
                var doorTex = stoneTex(36, 24, 26, 1, 2);
                var leafMat = new THREE.MeshLambertMaterial({ color: PL.leaf, emissive: PL.leafEm });
                var leaves = [-1, 1].map(function (s) {
                    var g = new THREE.Group();
                    var m = new THREE.Mesh(new THREE.BoxGeometry(2.05, 4.3, .35), leafMat); g.add(m);
                    var tr = new THREE.Mesh(new THREE.BoxGeometry(1.8, .1, .38), gold); tr.position.y = 1.2; g.add(tr);
                    var tr2 = tr.clone(); tr2.position.y = -1.2; g.add(tr2);
                    var vr = new THREE.Mesh(new THREE.BoxGeometry(.09, 4.2, .38), gold); vr.position.x = -s * .96; g.add(vr);
                    var rel = new THREE.Mesh(new THREE.PlaneGeometry(1.6, .8), (lab ? new THREE.MeshBasicMaterial({ map: signTex(), transparent: true, depthWrite: false }) : new THREE.MeshLambertMaterial({ map: reliefTex(), transparent: true, depthWrite: false }))); rel.position.set(0, .5, .19); g.add(rel);
                    g.position.set(s * 1.03, 2.15, DZ); scene.add(g); g.userData.s = s; return g;
                });
                var socketRing = new THREE.Mesh(new THREE.TorusGeometry(.32, .06, 10, 28), gold); socketRing.position.set(0, 2.15, DZ + .22); scene.add(socketRing);
                var socket = new THREE.Mesh(new THREE.CircleGeometry(.26, 24), new THREE.MeshBasicMaterial({ color: 0x120a02 })); socket.position.set(0, 2.15, DZ + .21); scene.add(socket);
                var sockGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex("rgba(255,240,170,1)", "rgba(255,180,50,.6)"), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 })); sockGlow.position.set(0, 2.15, DZ + .3); sockGlow.scale.set(2.6, 2.6, 1); scene.add(sockGlow);
                // 횃불
                var flames = [];
                [[-3.6, -3.5], [3.6, -3.5], [-3.6, -7], [3.6, -7]].forEach(function (p) { var s = p[0] < 0 ? -1 : 1; addTorch(scene, p[0] * (Math.abs(p[1]) > 5 ? 1.35 / 1.35 : 1), 2.6, p[1], s, null, flames, PL.torch); });
                // 조명
                var amb = new THREE.AmbientLight(PL.dAmb, PL.dAmbI); scene.add(amb);
                var key = new THREE.PointLight(glow.getHex(), 1.3, 16, 2); key.position.set(0, 3.2, -1.5); scene.add(key);
                var tl1 = new THREE.PointLight(PL.tl, 1.1, 10, 2); tl1.position.set(-3.2, 2.7, -3.5); scene.add(tl1);
                var tl2 = new THREE.PointLight(PL.tl, 1.1, 10, 2); tl2.position.set(3.2, 2.7, -3.5); scene.add(tl2);
                var behind = new THREE.PointLight(0xffe2a0, 0, 20, 2); behind.position.set(0, 2.4, DZ - 1.4); scene.add(behind);
                // 숫자(열쇠 조각)
                var digit = new THREE.Sprite(new THREE.SpriteMaterial({ map: numTex(String(opt.digit)), transparent: true, depthWrite: false, depthTest: false, blending: THREE.NormalBlending, opacity: 0 })); scene.add(digit);
                var trail = [], tg = glowTex("rgba(255,235,150,1)", "rgba(255,190,60,.5)");
                for (i = 0; i < 26; i++) { var tsp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tg, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 })); scene.add(tsp); trail.push(tsp); }
                var sparks = [], sN = 60, spos = new Float32Array(sN * 3);
                var sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.BufferAttribute(spos, 3));
                var spk = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffe27a, size: .09, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false })); scene.add(spk);
                var dN = 260, dp = new Float32Array(dN * 3);
                for (i = 0; i < dN; i++) { dp[i * 3] = (rnd(i) - .5) * 9; dp[i * 3 + 1] = rnd(i + 31) * 5.6; dp[i * 3 + 2] = -rnd(i + 77) * 16 + 1; }
                var dg = new THREE.BufferGeometry(); dg.setAttribute("position", new THREE.BufferAttribute(dp, 3));
                scene.add(new THREE.Points(dg, new THREE.PointsMaterial({ color: PL.dust, size: .04, transparent: true, opacity: .45, blending: THREE.AdditiveBlending, depthWrite: false })));

                var HIT = 3.5, OPEN0 = 4.2, OPEN1 = 7.6;
                return {
                    update: function (t, ta) {
                        flickerFlames(flames, ta);
                        tl1.intensity = 1.1 + Math.sin(ta * 13) * .2; tl2.intensity = 1.1 + Math.sin(ta * 11 + 2) * .2;
                        // 숫자: 떠오름 → 구멍으로 날아감
                        var appear = ss(.2, 1.3, t), fly = ss(2.3, HIT, t);
                        var start = new THREE.Vector3(0, 1.9, -2.6 + Math.sin(ta * 1.6) * .04), end = new THREE.Vector3(0, 2.15, DZ + .3);
                        var p = start.clone().lerp(end, fly * fly * (3 - 2 * fly));
                        p.y += Math.sin(ta * 2.2) * .05 * (1 - fly);
                        digit.position.copy(p);
                        var sc = (1.7 * (.35 + .65 * appear)) * (1 - .78 * fly);
                        digit.scale.set(sc, sc, 1);
                        digit.material.opacity = appear * (t > HIT ? Math.max(0, 1 - (t - HIT) * 6) : 1);
                        trail.forEach(function (s, i) {
                            var f = clamp(fly - i * .028, 0, 1), vis = fly > 0 && fly < 1 ? 1 : 0;
                            var q = start.clone().lerp(end, f * f * (3 - 2 * f)); s.position.copy(q); var z = .35 * (1 - i / trail.length); s.scale.set(z, z, 1);
                            s.material.opacity = vis * (1 - i / trail.length) * .8;
                        });
                        // 충돌 번쩍
                        var hit = t - HIT;
                        sockGlow.material.opacity = t < HIT ? 0 : (hit < .25 ? 1 : clamp(.55 + .25 * Math.sin(ta * 5), 0, 1) * (opt.last ? 1 : 1 - ss(OPEN1, OPEN1 + 1.2, t)));
                        ctl.flash(hit > 0 && hit < .35 ? .75 * (1 - hit / .35) : 0);
                        var sa = spk.geometry.attributes.position;
                        for (var i = 0; i < sN; i++) {
                            if (hit < 0 || hit > 1.8) { sa.setXYZ(i, 0, -9, 0); continue; }
                            var ang = rnd(i) * 6.28, v = 1 + rnd(i + 4) * 2.6, e = hit;
                            sa.setXYZ(i, Math.cos(ang) * v * e, 2.15 + Math.sin(ang) * v * e - e * e * .9, DZ + .4 + rnd(i + 8) * e * 1.2);
                        }
                        sa.needsUpdate = true; spk.material.opacity = hit < 0 ? 0 : Math.max(0, 1 - hit / 1.8);
                        key.intensity = 1.3 + (hit > 0 ? 2.2 * Math.exp(-hit * 3) : 0);
                        // 문이 열린다 (마지막 방이면 열리지 않고 빛만 번쩍)
                        var op = opt.last ? 0 : ss(OPEN0, OPEN1, t);
                        leaves.forEach(function (g) { g.position.x = g.userData.s * (1.03 + op * 2.05); });
                        behind.intensity = 2.2 * op; doorGlow.material.opacity = op * (.55 + .1 * Math.sin(ta * 2.4)); var gs = 6 + op * 5; doorGlow.scale.set(gs, gs, 1);
                        socketRing.material.emissive.setHex(t > HIT ? 0x6a4400 : 0x000000);
                        // 카메라: 천천히 다가가고, 문이 열리면 빛 속으로 들어간다
                        var dolly = ss(0, HIT, t) * 1.2 + (opt.last ? ss(HIT, READY, t) * 2.6 : ss(OPEN0 + .6, 9.4, t) * 6.2);
                        camera.position.set(Math.sin(ta * .6) * .06, 1.75 + Math.sin(ta * .9) * .02, -dolly);
                        camera.lookAt(0, 2.0 + .1 * ss(OPEN0, OPEN1, t), DZ);
                        // 제목 + 마무리 빛
                        ctl.title(opt.last ? t > 5.6 : (t > 7.2), title, opt.last ? "황금 자물쇠" : "열쇠 조각 " + (opt.roomNo - 1) + "개 획득");
                        var fin = opt.last ? 0 : ss(9.0, 10.1, t);
                        if (!(hit > 0 && hit < .35)) ctl.flash(fin * .45);
                        ctl.fade(1 - ss(0, .9, t));
                    },
                    dispose: function () { }
                };
            }
        });
    }

    return { play: play, door: door };
})();