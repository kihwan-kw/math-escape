/* 소리 효과 + 배경음악 (파일 없이 브라우저가 직접 만들어 내는 소리)
   Sfx.play('이름')      효과음 한 번
   Sfx.music('시나리오')   배경음악 시작 (Sfx.music(null) 이면 멈춤)
   Sfx.hum(키, 크기, 높이, 좌우) 움직이는 사물이 내는 웅웅 소리 (가까울수록 크게)
   Sfx.toggle()          소리 켜기/끄기 (기억해 둔다)                                  */
(function () {
    var ctx = null, master = null, musicBus = null, sfxBus = null, noiseBuf = null;
    var enabled = true, volume = 1, last = {}, hums = {}, musTimer = 0, musTheme = null, musStep = 0;
    try { enabled = localStorage.getItem("mx_sound") !== "off"; } catch (e) { }
    if (/[?&]mute=1/.test(location.search)) enabled = false;   // 주소 끝에 ?mute=1 을 붙이면 소리 없이 열린다 (수업 중 선생님 확인용)

    function ensure() {
        if (ctx) return ctx;
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        try {
            ctx = new AC();
            master = ctx.createGain(); master.gain.value = enabled ? 0.9 : 0; master.connect(ctx.destination);
            var comp = ctx.createDynamicsCompressor(); comp.connect(master);
            sfxBus = ctx.createGain(); sfxBus.gain.value = 0.9; sfxBus.connect(comp);
            musicBus = ctx.createGain(); musicBus.gain.value = 0.55; musicBus.connect(comp);
            var n = ctx.sampleRate * 2, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
            for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
            noiseBuf = b;
        } catch (e) { ctx = null; }
        return ctx;
    }
    function unlock() { var c = ensure(); if (c && c.state === "suspended") c.resume(); }

    /* ---- 재료 ---- */
    function tone(f, dur, type, vol, slide, delay, bus) {
        var c = ctx; if (!c) return;
        var t = c.currentTime + (delay || 0), o = c.createOscillator(), g = c.createGain();
        o.type = type || "sine"; o.frequency.setValueAtTime(f, t);
        if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t + dur);
        var v = vol == null ? 0.2 : vol;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + Math.min(0.02, dur / 3));
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(bus || sfxBus); o.start(t); o.stop(t + dur + 0.05);
    }
    function noise(dur, vol, ftype, f0, f1, delay, q) {
        var c = ctx; if (!c) return;
        var t = c.currentTime + (delay || 0), s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
        s.buffer = noiseBuf; s.loop = true;
        fl.type = ftype || "lowpass"; fl.Q.value = q || 1; fl.frequency.setValueAtTime(f0 || 800, t);
        if (f1) fl.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol == null ? 0.2 : vol, t + Math.min(0.02, dur / 3));
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        s.connect(fl); fl.connect(g); g.connect(sfxBus); s.start(t, Math.random()); s.stop(t + dur + 0.05);
    }
    function seq(notes, step, type, vol, dur) {
        notes.forEach(function (f, i) { tone(f, dur || 0.25, type || "triangle", vol == null ? 0.16 : vol, 0, i * step); });
    }
    var C5 = 523.25, E5 = 659.25, G5 = 783.99, C6 = 1046.5, E6 = 1318.5, G6 = 1568;

    var S = {
        click: function () { tone(760, 0.07, "sine", 0.12, 540); },
        toast: function () { tone(880, 0.14, "sine", 0.07); tone(1320, 0.12, "sine", 0.04, 0, 0.06); },
        caption: function () { tone(330, 0.5, "sine", 0.05); tone(495, 0.5, "sine", 0.03, 0, 0.03); },
        title: function () { tone(55, 2.2, "sawtooth", 0.22, 40); tone(110, 2.0, "triangle", 0.16, 80); noise(1.6, 0.18, "lowpass", 2400, 200); seq([E5, G5, C6, E6], 0.18, "triangle", 0.1, 1.2); },
        flash: function () { noise(0.7, 0.3, "lowpass", 6000, 120); tone(90, 0.7, "sine", 0.4, 35); },
        rumble: function () { noise(1.4, 0.25, "lowpass", 220, 60); tone(48, 1.4, "sine", 0.3, 36); },
        go: function () { seq([C5, G5, C6], 0.08, "square", 0.08, 0.2); },
        jump: function () { tone(300, 0.17, "sine", 0.16, 640); noise(0.1, 0.05, "highpass", 1500, 3000); },
        land: function () { noise(0.09, 0.14, "lowpass", 450, 120); tone(110, 0.12, "sine", 0.18, 60); },
        step: function () { noise(0.05, 0.06 + Math.random() * 0.03, "bandpass", 500 + Math.random() * 500, 300, 0, 2); },
        bump: function () { tone(120, 0.12, "sine", 0.25, 60); noise(0.08, 0.1, "lowpass", 600, 150); },
        mount: function () { tone(260, 0.22, "sine", 0.18, 700); tone(520, 0.15, "triangle", 0.1, 900, 0.12); },
        panel: function () { noise(0.35, 0.12, "bandpass", 400, 2200, 0, 1.5); tone(660, 0.2, "sine", 0.08, 990, 0.1); },
        correct: function () { seq([C5, E5, G5, C6], 0.09, "triangle", 0.2, 0.35); tone(C6, 0.6, "sine", 0.12, 0, 0.4); },
        wrong: function () { tone(220, 0.3, "sawtooth", 0.13, 130); tone(165, 0.38, "square", 0.08, 100, 0.12); },
        key: function () { seq([G5, C6, E6, G6, E6, G6], 0.08, "sine", 0.17, 0.45); noise(0.6, 0.05, "highpass", 5000, 9000, 0.1); },
        found: function () { seq([E5, G5, C6, E6], 0.07, "sine", 0.13, 0.5); noise(0.5, 0.05, "highpass", 4000, 8000); },
        star: function () { seq([C6, E6, G6, C6 * 2], 0.07, "sine", 0.15, 0.4); },
        chime: function () { seq([G5, C6, E6], 0.12, "triangle", 0.15, 0.6); },
        pickup: function () { tone(520, 0.1, "square", 0.08, 780); tone(780, 0.14, "square", 0.08, 1040, 0.08); },
        dig: function () { for (var i = 0; i < 4; i++) { noise(0.18, 0.2, "lowpass", 700, 150, i * 0.3); tone(95, 0.12, "sine", 0.15, 55, i * 0.3); } },
        wipe: function () { for (var i = 0; i < 4; i++) noise(0.2, 0.12, "bandpass", 1500, 2600, i * 0.28, 3); },
        blow: function () { noise(0.9, 0.14, "highpass", 900, 3000, 0, 0.7); noise(0.9, 0.1, "bandpass", 500, 900, 0.1); },
        clank: function () { for (var i = 0; i < 3; i++) { tone(180 + i * 30, 0.2, "square", 0.1, 120, i * 0.25); tone(540 + i * 80, 0.3, "sine", 0.08, 0, i * 0.25); noise(0.05, 0.1, "highpass", 3000, 3000, i * 0.25); } },
        ratchet: function () { for (var i = 0; i < 8; i++) { tone(1200, 0.03, "square", 0.07, 700, i * 0.17); noise(0.03, 0.08, "highpass", 3000, 3000, i * 0.17); } },
        ice: function () { for (var i = 0; i < 3; i++) { noise(0.12, 0.2, "highpass", 2500, 6000, i * 0.28); tone(1800 + i * 200, 0.25, "triangle", 0.1, 700, i * 0.28); } noise(0.5, 0.16, "highpass", 3000, 8000, 0.85); tone(2400, 0.4, "sine", 0.08, 900, 0.85); },
        beep: function () { tone(880, 0.1, "square", 0.08, 0, 0); tone(880, 0.1, "square", 0.08, 0, 0.2); tone(1320, 0.18, "square", 0.08, 0, 0.4); },
        lens: function () { tone(400, 1.0, "sine", 0.14, 1400); tone(402, 1.0, "sine", 0.1, 1410, 0.02); },
        bubble: function () { for (var i = 0; i < 4; i++) tone(260 + i * 60, 0.12, "sine", 0.14, 700 + i * 120, i * 0.18); },
        magic: function () { seq([C6, E6, G6, C6 * 2, G6], 0.09, "sine", 0.12, 0.5); noise(0.8, 0.05, "highpass", 5000, 9000); },
        zap: function () { tone(1400, 0.18, "sawtooth", 0.1, 200); noise(0.15, 0.1, "highpass", 4000, 1500); },
        whoosh: function () { noise(0.6, 0.15, "bandpass", 300, 2400, 0, 1.2); },
        work: function () { S.clank(); },
        catch: function () { tone(500, 0.1, "triangle", 0.15, 1000); tone(1000, 0.2, "sine", 0.12, 1500, 0.08); },
        ring: function () { tone(660, 0.18, "sine", 0.15, 990); tone(1320, 0.2, "sine", 0.08, 0, 0.05); },
        coin: function () { tone(988, 0.08, "square", 0.08); tone(1319, 0.3, "square", 0.08, 0, 0.07); },
        charge: function () { tone(220, 0.7, "sawtooth", 0.1, 880); tone(440, 0.7, "sine", 0.1, 1760); },
        shard: function () { seq([1200, 1800, 2400], 0.06, "sine", 0.12, 0.3); },
        note: function (o) { var n = [C5, 587.33, E5, 698.46, G5, 880][((o && o.i) || 0) % 6]; tone(n, 0.4, "triangle", 0.18); tone(n * 2, 0.3, "sine", 0.06); },
        unlock: function () { tone(200, 0.12, "square", 0.1, 150); seq([C5, G5, C6, E6], 0.1, "triangle", 0.14, 0.5); },
        portal: function () { tone(110, 1.6, "sine", 0.2, 330); noise(1.6, 0.1, "bandpass", 300, 3000, 0, 2); seq([C5, E5, G5, C6], 0.25, "sine", 0.08, 1.2); },
        warp: function () { tone(900, 1.1, "sine", 0.18, 60); noise(1.1, 0.12, "bandpass", 3000, 200, 0, 2); },
        door: function () { noise(1.6, 0.25, "lowpass", 250, 70); tone(55, 1.6, "sawtooth", 0.14, 40); },
        fanfare: function () { seq([C5, C5, C5, G5, E5, G5, C6], 0.16, "triangle", 0.2, 0.5); seq([E6, G6, C6 * 2], 0.18, "sine", 0.1, 1.2); },
        tick: function () { tone(1000, 0.04, "square", 0.05); },
        hello: function () { tone(660, 0.1, "sine", 0.1, 880); tone(880, 0.15, "sine", 0.1, 1100, 0.1); },
        dance: function () { seq([C5, E5, G5, E5, C5, E5, G5, C6], 0.14, "triangle", 0.12, 0.2); }
    };

    function play(name, o) {
        if (!enabled) return;
        var c = ensure(); if (!c) return;
        if (c.state === "suspended") { try { c.resume(); } catch (e) { } }
        var f = S[name]; if (!f) return;
        var now = performance.now(), gap = (name === "step" ? 120 : (name === "bump" || name === "toast" ? 280 : 40));
        if (last[name] && now - last[name] < gap) return;
        last[name] = now;
        try { f(o); } catch (e) { }
    }

    /* ---- 움직이는 사물 웅웅 소리 ---- */
    function hum(key, vol, freq, pan, type) {
        if (!ctx || !enabled) return;
        var h = hums[key];
        if (!h) {
            var o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain(), p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
            o.type = type || "sawtooth"; o2.type = "sine"; o.frequency.value = freq || 140; o2.frequency.value = (freq || 140) * 1.5;
            var fl = ctx.createBiquadFilter(); fl.type = "lowpass"; fl.frequency.value = 700;
            g.gain.value = 0; o.connect(fl); o2.connect(fl); fl.connect(g);
            if (p) { g.connect(p); p.connect(sfxBus); } else g.connect(sfxBus);
            o.start(); o2.start();
            h = hums[key] = { o: o, o2: o2, g: g, p: p };
        }
        var t = ctx.currentTime;
        h.g.gain.setTargetAtTime(Math.max(0, Math.min(0.12, vol * 0.12)), t, 0.1);
        if (h.p) h.p.pan.setTargetAtTime(Math.max(-1, Math.min(1, pan || 0)), t, 0.1);
    }
    function humStop() {
        for (var k in hums) { try { hums[k].g.gain.setTargetAtTime(0, ctx.currentTime, 0.05); (function (h) { setTimeout(function () { try { h.o.stop(); h.o2.stop(); } catch (e) { } }, 400); })(hums[k]); } catch (e) { } }
        hums = {};
    }

    /* ---- 배경음악: 천천히 흐르는 화음 + 가끔 울리는 선율 ---- */
    var THEMES = {
        intro: { root: 110, scale: [0, 3, 5, 7, 10], pad: "sawtooth", tempo: 3.2, vol: 0.5 },
        pyramid: { root: 130.8, scale: [0, 1, 4, 5, 7, 8, 10], pad: "triangle", tempo: 4.2, vol: 0.5 },
        lab: { root: 146.8, scale: [0, 2, 4, 6, 8, 10], pad: "sine", tempo: 3.6, vol: 0.5 },
        ocean: { root: 123.5, scale: [0, 2, 4, 7, 9], pad: "sine", tempo: 4.6, vol: 0.55 },
        space: { root: 98, scale: [0, 2, 7, 9, 12], pad: "sine", tempo: 5.2, vol: 0.5 },
        magic: { root: 138.6, scale: [0, 2, 3, 5, 7, 9, 10], pad: "triangle", tempo: 4.0, vol: 0.5 },
        end: { root: 130.8, scale: [0, 4, 7, 9, 12], pad: "triangle", tempo: 2.8, vol: 0.6 }
    };
    function hz(root, semi) { return root * Math.pow(2, semi / 12); }
    function musicTick() {
        if (!ctx || !enabled || !musTheme) return;
        var T = musTheme, now = ctx.currentTime, len = T.tempo * 1.6;
        var deg = T.scale[(musStep * 2 + (musStep % 3)) % T.scale.length];
        [0, 7, 12].forEach(function (iv, k) {
            var f = hz(T.root, deg + iv), o = ctx.createOscillator(), g = ctx.createGain(), fl = ctx.createBiquadFilter();
            o.type = T.pad; o.frequency.value = f; o.detune.value = (k - 1) * 6;
            fl.type = "lowpass"; fl.frequency.value = 900;
            g.gain.setValueAtTime(0.0001, now); g.gain.linearRampToValueAtTime(0.05 * T.vol, now + len * 0.35); g.gain.linearRampToValueAtTime(0.0001, now + len);
            o.connect(fl); fl.connect(g); g.connect(musicBus); o.start(now); o.stop(now + len + 0.1);
        });
        // 낮은 울림
        tone(hz(T.root / 2, deg), len, "sine", 0.06 * T.vol, 0, 0, musicBus);
        // 가끔 높은 선율
        if (musStep % 2 === 1) {
            var n1 = T.scale[(musStep * 3) % T.scale.length], n2 = T.scale[(musStep * 3 + 2) % T.scale.length];
            tone(hz(T.root * 4, n1), 1.6, "sine", 0.045 * T.vol, 0, T.tempo * 0.5, musicBus);
            tone(hz(T.root * 4, n2), 1.8, "sine", 0.04 * T.vol, 0, T.tempo * 0.9, musicBus);
        }
        musStep++;
    }
    function music(theme) {
        clearInterval(musTimer); musTimer = 0;
        if (!theme) { musTheme = null; return; }
        musTheme = THEMES[theme] || THEMES.pyramid; musStep = 0;
        if (!ensure()) return;
        if (ctx.state === "suspended") { try { ctx.resume(); } catch (e) { } }
        musicTick();
        musTimer = setInterval(musicTick, musTheme.tempo * 1000);
    }

    function setEnabled(on) {
        enabled = !!on;
        try { localStorage.setItem("mx_sound", enabled ? "on" : "off"); } catch (e) { }
        if (master) master.gain.setTargetAtTime(enabled ? 0.9 : 0, ctx.currentTime, 0.05);
        if (!enabled) humStop();
        syncBtn();
    }
    var btn = null;
    function syncBtn() { if (btn) { btn.textContent = enabled ? "🔊" : "🔇"; btn.title = enabled ? "소리 끄기" : "소리 켜기"; } }
    function makeButton() {
        if (btn || !document.body) return;
        btn = document.createElement("button");
        btn.type = "button"; btn.setAttribute("aria-label", "소리 켜기/끄기");
        btn.style.cssText = "position:fixed;left:10px;bottom:10px;z-index:9998;width:46px;height:46px;border-radius:50%;border:2px solid #b8860b;background:rgba(248,236,208,.92);font-size:22px;padding:0;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.25)";
        btn.addEventListener("click", function (e) { e.stopPropagation(); unlock(); setEnabled(!enabled); if (enabled) play("click"); });
        ["pointerdown", "pointerup"].forEach(function (ev) { btn.addEventListener(ev, function (e) { e.stopPropagation(); }); });
        document.body.appendChild(btn); syncBtn();
    }
    ["pointerdown", "touchstart", "keydown", "click"].forEach(function (ev) { window.addEventListener(ev, unlock, { passive: true }); });
    // 모든 버튼을 누를 때 '톡' 소리 (제출·보기 버튼 등)
    document.addEventListener("click", function (e) { var t = e.target; if (t && t.closest && t.closest("button") && t !== btn) play("click"); }, true);
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", makeButton); else makeButton();

    window.Sfx = {
        play: play, music: music, hum: hum, humStop: humStop, unlock: unlock,
        toggle: function () { setEnabled(!enabled); }, isOn: function () { return enabled; }
    };
})();
