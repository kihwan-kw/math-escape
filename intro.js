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
        var ok = !!(window.speechSynthesis && window.SpeechSynthesisUtterance), voice = null, on = true;
        try { if (localStorage.getItem("introNarr") === "off") on = false; } catch (e) { }
        function pick() {
            if (!ok) return null;
            var vs = speechSynthesis.getVoices() || [], ko = vs.filter(function (v) { return /^ko/i.test(v.lang); });
            if (!ko.length) return null;
            var good = ko.filter(function (v) { return /google|yuna|sun-?hi|heami|natural/i.test(v.name); })[0];
            return good || ko[0];
        }
        if (ok) { voice = pick(); speechSynthesis.onvoiceschanged = function () { voice = pick(); }; }
        return {
            ok: ok,
            isOn: function () { return on; },
            set: function (v) { on = !!v; try { localStorage.setItem("introNarr", on ? "on" : "off"); } catch (e) { } if (!on) this.stop(); },
            say: function (text, sc) {
                if (!ok || !on || !text) return;
                try {
                    speechSynthesis.cancel();
                    var u = new SpeechSynthesisUtterance(text), vo = VOICE[sc] || VOICE.pyramid;
                    u.lang = "ko-KR"; if (voice) u.voice = voice;
                    u.rate = vo.rate; u.pitch = vo.pitch; u.volume = 1;
                    speechSynthesis.speak(u);
                } catch (e) { }
            },
            stop: function () { if (ok) { try { speechSynthesis.cancel(); } catch (e) { } } }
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
        var lines = cfg.lines || [], times = cfg.times || [];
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
            world.update(t, ta, ctl);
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

    /* ============ 처음 장면: 피라미드 복도 ============ */
    function play(host, lines, onDone, opt) {
        var READY = 22.5, PL = pal(opt && opt.scenario), lab = PL.tech;
        stage({
            music: "intro", lines: lines, times: [1.8, 6.6, 15.9, 18.6], ready: READY, scenario: opt && opt.scenario, goText: "탐험 시작 ▶", onDone: onDone, seek: opt && opt.seek,
            build: function (scene, camera, ctl) {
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
        var th = opt.theme || { bg: "#2a1d0e", glow: "#ffd54a", name: "", emoji: "" }, PL = pal(opt.scenario), lab = PL.tech;
        var READY = opt.last ? 9.0 : 10.2;
        var title = opt.last ? th.emoji + "  " + th.name : "방 " + opt.roomNo + "  ·  " + th.name;
        stage({
            door: true, music: "intro", lines: opt.lines, times: opt.last ? [.6, 3.8, 6.2] : [.6, 3.8, 6.6], ready: READY, scenario: opt.scenario, goText: opt.last ? "자물쇠로 가기 ▶" : "다음 방으로 ▶", onDone: onDone, seek: o2 && o2.seek,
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