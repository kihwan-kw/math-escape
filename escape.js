/* escape.js - 방탈출의 이야기와 열쇠 번호 규칙을 모아 둔 파일
   교사 화면과 학생 화면이 같은 규칙으로 열쇠 번호를 계산하도록 함께 씁니다. */
var Escape = (function () {
    // 문제의 '힌트' 칸에서 첫 숫자 한 자리를 꺼낸다 (없으면 0)
    function digitOf(p) {
        var s = String(p && p.hint != null ? p.hint : "").replace(/\D/g, "");
        return s.charAt(0) || "0";
    }

    // 열쇠 조각은 최대 4개. 문제를 1/4씩 풀 때마다 조각이 하나씩 나온다.
    // 예) 문제 12개 -> 3, 6, 9, 12번째 문제를 풀면 조각이 나온다.
    function makeKey(problems) {
        var n = problems.length, pieces = Math.min(4, n), pos = [], digits = [];
        for (var j = 1; j <= pieces; j++) {
            var k = Math.ceil(j * n / pieces) - 1;
            pos.push(k);
            digits.push(digitOf(problems[k]));
        }
        return { positions: pos, digits: digits, code: digits.join("") };
    }


    // 자물쇠 단계들: 1) 지나온 방의 순서(기존)  2) 가장 큰 수  3) 가장 작은 수  4) 두 번째로 큰 수
    // 조각 숫자를 한 번씩만 써서 만든 수 중에서 고른다. 맨 앞자리가 0인 수는 '네 자리 수'가 아니므로 뺀다.
    function lockStages(digits) {
        var m = digits.length, i, set = {}, list = [];
        function perm(rest, cur) {
            if (!rest.length) { set[cur] = true; return; }
            for (var a = 0; a < rest.length; a++) {
                perm(rest.slice(0, a).concat(rest.slice(a + 1)), cur + rest[a]);
            }
        }
        perm(digits.slice(), "");
        for (var k in set) list.push(k);
        var ok = list.filter(function (s) { return s.charAt(0) !== "0"; });
        if (ok.length) list = ok;
        list.sort(function (a, b) { return a < b ? 1 : (a > b ? -1 : 0); });   // 큰 수부터
        var nm = m + "자리";
        var st = [{ title: "지나온 방의 순서", q: "각 방에서 얻은 숫자 조각을 <b>방을 지나온 순서대로</b> 눌러 보세요.", answer: digits.join("") }];
        if (list.length >= 2) {
            st.push({ title: "가장 큰 수", q: "숫자 조각 " + m + "개를 <b>한 번씩만</b> 써서 만들 수 있는 <b>가장 큰 " + nm + " 수</b>는?", answer: list[0] });
            st.push({ title: "가장 작은 수", q: "같은 조각으로 만들 수 있는 <b>가장 작은 " + nm + " 수</b>는? (맨 앞자리는 0이 될 수 없어요)", answer: list[list.length - 1] });
        }
        if (list.length >= 3) {
            st.push({ title: "두 번째로 큰 수", q: "같은 조각으로 만들 수 있는 <b>두 번째로 큰 " + nm + " 수</b>는?", answer: list[1] });
        }
        return st;
    }

    /* ================= 시나리오 모음 =================
       방탈출 카페와 '대탈출' 같은 추리 예능처럼, 세계관(왜 갇혔는지) → 단서 → 반전 순서로 이야기를 짠다.
       새 시나리오를 더 만들고 싶으면 아래 scenarios 에 같은 모양으로 하나 더 적으면 된다. */
    var scenarios = {
        pyramid: {
            id: "pyramid", emoji: "🏺", name: "피라미드의 비밀", tagline: "고대 피라미드에 갇힌 탐험대 · 모래/거울/불꽃/보물의 방",
            title: "피라미드의 비밀", subtitle: "탈 출 아 카 데 미",
            rooms: [
                { name: "모래시계의 방", emoji: "⏳", bg: "#3a2a12", glow: "#f6d57a" },
                { name: "거울의 방", emoji: "🪞", bg: "#10343b", glow: "#7fe3ef" },
                { name: "불꽃의 방", emoji: "🔥", bg: "#3b1410", glow: "#ff9a4a" },
                { name: "보물의 방", emoji: "💎", bg: "#1c1a3a", glow: "#ffe27a" },
                { name: "왕의 문", emoji: "👑", bg: "#2a1d0e", glow: "#ffd54a" }
            ],
            story: function (unit) {
                return [
                    "1923년, 사막 한가운데. 탐험대는 전설의 '쿠푸라 파라오의 피라미드' 입구를 마침내 찾아냈습니다.",
                    "어둡고 깊은 복도. 벽마다 낯선 숫자와 도형이 빼곡히 새겨져 있습니다…",
                    "쿠르릉! 등 뒤에서 거대한 돌문이 닫혔습니다! 출구가 사라졌어요!",
                    "벽의 글귀: '수(數)를 읽는 자만이 문을 열리라.' 방마다 빛나는 '" + (unit || "수학") + "' 문제를 풀어 열쇠 조각 4개를 모으세요."
                ];
            },
            mid: [
                "벽 속에서 속삭임이 들립니다. '나는 쿠푸라… 나의 후손에게 마지막 숙제를 남긴다.'",
                "거울에 파라오의 그림자가 비칩니다. '이곳은 무덤이 아니다. 배움의 신전이다.'",
                "타오르던 불길 사이로 낡은 두루마리가 떠오릅니다. '마지막 문 앞에서 숫자를 다시 짜 맞춰라.'"
            ],
            lastLines: function (digit) {
                return [
                    "마지막 열쇠 조각 '" + digit + "'을(를) 얻었습니다!",
                    "눈앞에 거대한 황금 '왕의 문'. 문 위에 글귀가 빛납니다. '조각을 크게, 작게, 다시 짜 맞춰라.'",
                    "방 안에는 자물쇠 장치가 네 곳 있습니다. 장치마다 숫자를 넣어 모두 열면 문이 열려요!"
                ];
            },
            lockTitle: "👑 왕의 문", lockWho: "열쇠 조각을 모두 모았어요! ",
            finalIntro: "마지막 방! 문 앞 네 곳의 황금 장치에 다가가 숫자를 넣어 보세요. 모두 열리면 왕의 문이 열려요.",
            escTitle: "🎉 탈출 성공! 🎉",
            escStory: "문이 열리자 보물 대신 수천 개의 점토판이 쏟아집니다. 이 피라미드는 무덤이 아니라 4500년 전 가장 오래된 '수학 학교'였어요! 파라오의 마지막 숙제를 푼 당신은 오늘부터 '명예 서기관'입니다."
        },
        lab: {
            id: "lab", emoji: "⏳", name: "타임머신 연구소", tagline: "시간 균열로 봉쇄된 연구소 · 톱니바퀴/얼음동굴/네온서버/별의 방",
            title: "멈춰 버린 시간", subtitle: "탈 출 아 카 데 미",
            rooms: [
                { name: "톱니바퀴의 방", emoji: "⚙️", bg: "#3a2d12", glow: "#ffcf6a" },
                { name: "얼음 동굴의 방", emoji: "❄️", bg: "#0f3347", glow: "#9fe8ff" },
                { name: "네온 서버의 방", emoji: "💾", bg: "#1a1038", glow: "#ff6ad5" },
                { name: "별의 방", emoji: "🌌", bg: "#0b0f2e", glow: "#9fb4ff" },
                { name: "시간의 문", emoji: "⏳", bg: "#14182e", glow: "#6af0ff" }
            ],
            story: function (unit) {
                return [
                    "2149년, 비밀 시간 연구소. 긴급 호출을 받고 달려왔지만, 연구소에는 아무도 없었습니다.",
                    "깜박이는 조명, 멈춰 버린 시계들… 타임머신 '크로노스'만 홀로 웅웅 돌아가고 있습니다.",
                    "삐― 삐― 경고음! '시간 균열 감지. 연구소를 봉쇄합니다.' 두꺼운 격벽이 내려와 출구가 사라졌어요!",
                    "모니터에 박사의 메시지: '크로노스 코어 조각 4개를 모아라. 단서는 \'" + (unit || "수학") + "\' 문제 속에 있다.'"
                ];
            },
            mid: [
                "톱니바퀴가 맞물리며 시계탑 종이 울립니다. 바닥이 갈라지고 차가운 바람이 불어옵니다… 시간이 빙하기로 흘러갑니다!",
                "얼음 속에 갇혔던 시계가 다시 째깍거립니다. 푸른 빛이 번쩍하더니 네온 불빛의 미래 도시가 펼쳐집니다.",
                "서버가 '접근 허가'를 띄우자 천장이 열리고 별빛이 쏟아집니다. 시간의 끝, 마지막 방입니다."
            ],
            lastLines: function (digit) {
                return [
                    "크로노스 코어의 마지막 조각 '" + digit + "'을(를) 얻었습니다!",
                    "눈앞에 '시간의 문'이 소용돌이칩니다. 옆 모니터: '조각을 크게, 작게, 다시 짜 맞춰라.'",
                    "방 안의 단말기 네 곳에 코어 숫자를 입력하면 문이 열립니다. 차근차근 풀어 보세요!"
                ];
            },
            lockTitle: "⏳ 시간의 문", lockWho: "코어 조각을 모두 모았어요! ",
            finalIntro: "마지막 방! 네 곳의 코어 단말기에 다가가 숫자를 입력해 보세요. 모두 활성화되면 시간의 문이 열려요.",
            escTitle: "🎉 시간 복구 성공! 🎉",
            escStory: "시간의 문이 열리고 눈부신 빛이 쏟아집니다. 빛 속에서 박사의 목소리가 들려요. '잘했다, 어린 탐험가. 나는… 먼 미래의 너란다.' 당신이 푼 문제들이 멈춰 버린 시간을 다시 흐르게 했습니다!"
        }
    };
    var curSc = scenarios.pyramid;


    // 열쇠 조각을 얻은 뒤 다음 방으로 넘어갈 때의 이야기. j는 0부터 센 조각 번호
    function roomStory(j, digit, isLast) {
        if (isLast) return curSc.lastLines(digit);
        var ord = ["첫", "두", "세", "네"][j] || "새";
        var next = curSc.rooms[j + 1];
        return [
            ord + " 번째 열쇠 조각 '" + digit + "'이(가) 맞춰졌습니다!",
            curSc.mid[j] || "덜컹, 문이 열립니다.",
            "다음은 '" + next.name + "'입니다. 계속 나아가세요!"
        ];
    }

    function setScenario(id) {
        curSc = scenarios[id] || scenarios.pyramid;
        api.rooms = curSc.rooms;
        try { document.title = "탈출 아카데미 · " + curSc.name; } catch (e) { }
        return curSc;
    }
    function list() { return Object.keys(scenarios).map(function (k) { return scenarios[k]; }); }


    /* ================= 수식(KaTeX) 도우미 : 교사 화면과 학생 화면이 똑같이 씁니다 ================= */
    var TEXCH = /[0-9A-Za-z+\-−×÷=<>≤≥≠()\[\].,\/·²³ᵃᵇ□π°′∠△≡|℃ ]/;
    function texMath(c) {
        c = c.trim();
        c = c.replace(/\|([^|]+)\|/g, "\\lvert $1\\rvert ");
        c = c.replace(/(\d+(?:\.\d+)?|[A-Za-z]+|\([^()]*\))\/(\d+(?:\.\d+)?|[A-Za-z]+|\([^()]*\))/g, function (m, a, b) {
            if (a.charAt(0) === "(") a = a.slice(1, -1); if (b.charAt(0) === "(") b = b.slice(1, -1);
            return "\\frac{" + a + "}{" + b + "}";
        });
        c = c.replace(/×/g, "\\times ").replace(/÷/g, "\\div ").replace(/−/g, "-")
            .replace(/□/g, "\\square ").replace(/π/g, "\\pi ").replace(/∠/g, "\\angle ").replace(/△/g, "\\triangle ").replace(/≡/g, "\\equiv ")
            .replace(/≤/g, "\\le ").replace(/≥/g, "\\ge ").replace(/≠/g, "\\ne ")
            .replace(/℃/g, "{}^{\\circ}\\text{C}").replace(/°/g, "^{\\circ}")
            .replace(/\s*(cm|km)(?![A-Za-z])/g, "\\,\\text{$1}")
            .replace(/²/g, "^2").replace(/³/g, "^3").replace(/ᵃ/g, "^a").replace(/ᵇ/g, "^b");
        return c.replace(/\s+/g, " ");
    }
    function autoTex(text) {
        text = String(text == null ? "" : text);
        if (text.indexOf("$") >= 0) return text;           // 이미 수식 표시가 있으면 그대로
        var spans = [], cur = null, i;
        for (i = 0; i < text.length; i++) {
            if (TEXCH.test(text.charAt(i))) { if (!cur) cur = [i, i + 1]; else cur[1] = i + 1; }
            else if (cur) { spans.push(cur); cur = null; }
        }
        if (cur) spans.push(cur);
        var out = "", pos = 0;
        spans.forEach(function (sp) {
            var seg = text.slice(sp[0], sp[1]);
            var lead = seg.match(/^[ .,]*/)[0], rest = seg.slice(lead.length);
            var trail = rest.match(/[ .,]*$/)[0], core = trail ? rest.slice(0, rest.length - trail.length) : rest;
            if (!/[0-9A-Za-z□π]/.test(core)) return;
            if (/^(SSS|SAS|ASA|AAA|RHS)$/.test(core)) return;
            if (/^(cm|km)$/.test(core)) return;
            out += text.slice(pos, sp[0]) + lead + "$" + texMath(core) + "$" + trail;
            pos = sp[1];
        });
        return out + text.slice(pos);
    }

    // 시트의 TeX 글을 KaTeX 가 읽을 수 있게 고친다. (예: 60\,^\circ\mathrm{C} 는 KaTeX 가 읽지 못해 깨졌음)
    function repairTex(text) {
        var t = String(text == null ? "" : text);
        t = t.replace(/\\[,;:!]\s*\^/g, "^");                 // 간격 명령 바로 뒤의 ^ (KaTeX 오류 원인)
        if (t.indexOf("$") < 0) {
            // $ 없이 TeX 명령어만 있는 글: 명령어가 붙은 덩어리를 찾아 $ 로 감싼다
            if (/\\[A-Za-z]+|\^\{|_\{/.test(t)) {
                t = t.replace(/[0-9A-Za-z.\-+=<>()\/^]*(?:\\[A-Za-z]+|\\[,;:!]|[\^_]\{[^{}]*\}|[\^_][0-9A-Za-z]|\{[^{}]*\})+[0-9A-Za-z.\-+=<>()\/]*/g, function (m) {
                    return /\\[A-Za-z]+|[\^_]/.test(m) ? "$" + m + "$" : m;
                });
            }
        }
        var parts = t.split("$");
        for (var i = 1; i < parts.length; i += 2) {
            parts[i] = parts[i]
                .replace(/\\[,;:!]\s*\^/g, "^")        // 간격 명령 바로 뒤의 ^ → KaTeX 오류 원인
                .replace(/\^\s*\^/g, "^")
                .replace(/\\\s+(?=[^A-Za-z])/g, " ")
                .replace(/\\left\s*\(/g, "(").replace(/\\right\s*\)/g, ")");
        }
        return parts.join("$");
    }
    // 수식을 못 불러올 때(인터넷이 끊겼을 때)에도 TeX 기호가 그대로 보이지 않게 읽기 쉬운 글로 바꾼다
    function plainTex(t) {
        return String(t == null ? "" : t).replace(/\$/g, "")
            .replace(/\\mathrm\{([^{}]*)\}/g, "$1").replace(/\\text\{([^{}]*)\}/g, "$1")
            .replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, "$1/$2").replace(/\\sqrt\{([^{}]*)\}/g, "√($1)")
            .replace(/\^\{\\circ\}|\^\\circ/g, "°").replace(/\\times/g, "×").replace(/\\div/g, "÷")
            .replace(/\\le(?![a-z])/g, "≤").replace(/\\ge(?![a-z])/g, "≥").replace(/\\ne(?![a-z])/g, "≠").replace(/\\pi/g, "π")
            .replace(/\\Omega/g, "Ω").replace(/\\[,;:! ]/g, " ").replace(/\^\{([^{}]*)\}/g, "^$1").replace(/_\{([^{}]*)\}/g, "$1")
            .replace(/\\([A-Za-z]+)/g, "$1").replace(/[{}]/g, "");
    }
    // 글 한 조각이 화면에 제대로 그려지는지 검사한다. katex 가 있으면 실제로 그려 보고, 없으면 모양만 본다.
    function texOk(text, katex) {
        var t = autoTex(repairTex(text)), parts = t.split("$"), i;
        if (parts.length % 2 === 0) return { ok: false, why: "$ 짝이 맞지 않음" };
        for (i = 0; i < parts.length; i++) {
            if (i % 2 === 1) {
                if (!parts[i].trim()) return { ok: false, why: "빈 수식" };
                if (katex) { try { katex.renderToString(parts[i], { throwOnError: true }); } catch (e) { return { ok: false, why: "수식 오류: " + String(e.message || e).slice(0, 60) }; } }
                else if (/\\(?![A-Za-z,;:! ]|\\)/.test(parts[i])) return { ok: false, why: "수식 오류" };
            } else if (/\\|\^\{|_\{/.test(parts[i])) return { ok: false, why: "수식 기호가 그대로 보임" };
        }
        return { ok: true };
    }
    // 문제 하나를 검사한다. 고칠 수 있으면 고쳐서(text, choices 갱신) 돌려주고, 고칠 수 없으면 ok:false 와 이유를 준다.
    function checkProblem(p, katex) {
        function bad(why) { return { ok: false, why: why }; }
        if (!p) return bad("빈 문제");
        var text = repairTex(String(p.text == null ? "" : p.text)).trim();
        if (!text) return bad("문제글이 비어 있음");
        if (text.length > 700) return bad("문제글이 너무 김");
        if (/undefined|\bNaN\b|\bnull\b|#REF|#N\/A|#VALUE|#NAME|TODO|\?\?\?/.test(text)) return bad("문제글에 오류 표시가 있음");
        var r = texOk(text, katex); if (!r.ok) return bad("문제글 " + r.why);
        var type = String(p.type || "").trim(), ans = String(p.answer == null ? "" : p.answer).trim();
        if (!ans) return bad("정답이 비어 있음");
        if (/#REF|#N\/A|undefined|NaN/.test(ans)) return bad("정답에 오류 표시가 있음");
        var choices = p.choices;
        if (type === "객관식") {
            var list = String(choices == null ? "" : choices).split("|").map(function (c) { return repairTex(c).trim(); });
            if (list.length < 2 || list.some(function (c) { return !c; })) return bad("보기가 부족하거나 비어 있음");
            for (var i = 0; i < list.length; i++) { var rc = texOk(list[i], katex); if (!rc.ok) return bad("보기 " + (i + 1) + "번 " + rc.why); }
            var n = parseInt(ans, 10);
            if (String(n) !== ans || n < 1 || n > list.length) return bad("정답 번호가 보기 범위를 벗어남");
            choices = list.join("|");
        } else if (type === "주관식") {
            if (/\|/.test(ans) === false && ans.length > 40) return bad("정답이 너무 김");
        } else return bad("답형식이 '객관식'/'주관식'이 아님");
        var img = String(p.image == null ? "" : p.image).trim();
        if (img.indexOf("3d:") === 0 && !/^3d:\s*(prism|pyramid|frustum|revolve|cut|net)\s*\(.*\)\s*$/i.test(img)) return bad("그림 지정이 올바르지 않음");
        var out = {}; for (var k in p) out[k] = p[k];
        out.text = text; out.choices = choices; out.answer = ans; out.type = type; out.image = img;
        return { ok: true, problem: out };
    }
    // 문제 묶음을 걸러서 돌려준다: {ok:[...], dropped:[{id,why}]}  (같은 번호가 두 번 나오면 뒤의 것은 뺀다)
    function cleanPool(rows, katex) {
        var ok = [], dropped = [], seen = {};
        (rows || []).forEach(function (p) {
            var r = checkProblem(p, katex);
            if (!r.ok) { dropped.push({ id: p && p.id, why: r.why }); return; }
            var id = String(r.problem.id);
            if (seen[id]) { dropped.push({ id: id, why: "같은 문제 번호가 두 번 있음" }); return; }
            seen[id] = 1; ok.push(r.problem);
        });
        return { ok: ok, dropped: dropped };
    }

    /* ================= 학생마다 다른 문제 뽑기 =================
       pool: 검사를 통과한 문제들, count: 한 학생이 풀 문제 수.
       단원이 여러 개면 단원마다 고르게 뽑고, 쉬운(하) 문제 → 어려운(상) 문제 순으로 놓는다(같은 난이도 안에서는 섞음). */
    function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var k = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[k]; a[k] = t; } return a; }
    function levelNum(p) { var s = String(p.level || ""); return s.indexOf("하") >= 0 ? 1 : (s.indexOf("중") >= 0 ? 2 : (s.indexOf("상") >= 0 ? 3 : 2)); }
    function pickSet(pool, count) {
        // 난이도 배분: 앞쪽 방은 쉽게(하), 가운데는 보통(중), 마지막 방은 어렵게(상). 단원은 고르게 섞는다.
        var n = Math.min(count, pool.length);
        var nLow = Math.round(n * 0.3), nHigh = Math.round(n * 0.3), nMid = n - nLow - nHigh;
        var want = { 1: nLow, 2: nMid, 3: nHigh }, rest = { 1: [], 2: [], 3: [] }, got = { 1: [], 2: [], 3: [] }, used = {};
        shuffle(pool).forEach(function (p) { rest[levelNum(p)].push(p); });
        function take(L, k) {                                   // 아직 덜 쓴 단원의 문제부터 하나씩 뽑는다
            while (k > 0 && rest[L].length) {
                var min = 1e9, i;
                rest[L].forEach(function (p) { var u = used[p.unit] || 0; if (u < min) min = u; });
                var cand = []; rest[L].forEach(function (p, j) { if ((used[p.unit] || 0) === min) cand.push(j); });
                i = cand[Math.floor(Math.random() * cand.length)];
                var q = rest[L].splice(i, 1)[0];
                used[q.unit] = (used[q.unit] || 0) + 1; got[L].push(q); k--;
            }
            return k;                                             // 못 채운 개수
        }
        var lack = { 1: take(1, want[1]), 2: take(2, want[2]), 3: take(3, want[3]) };
        // 모자란 난이도는 가까운 난이도로 채운다 (하→중→상, 상→중→하, 중→남은 쪽)
        var order = { 1: [2, 3], 2: [3, 1], 3: [2, 1] };
        [1, 2, 3].forEach(function (L) {
            var k = lack[L];
            order[L].forEach(function (M) { if (k > 0) { var before = got[M].length; k = take(M, k); } });
        });
        var out = [];
        [1, 2, 3].forEach(function (L) { out = out.concat(shuffle(got[L])); });
        return out.sort(function (a, b) { return levelNum(a) - levelNum(b); });   // 정렬은 안정적: 쉬운 문제부터, 같은 난이도 안에서는 섞인 순서
    }

    var api = {
        lockStages: lockStages, makeKey: makeKey,
        autoTex: autoTex, repairTex: repairTex, plainTex: plainTex, checkProblem: checkProblem, cleanPool: cleanPool, pickSet: pickSet,
        story: function (u) { return curSc.story(u); },
        roomStory: roomStory,
        rooms: curSc.rooms, setScenario: setScenario, scenario: function () { return curSc; }, list: list
    };
    return api;
})();