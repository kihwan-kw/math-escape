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
                    "자물쇠는 4단계입니다. 차근차근 열어 보세요!"
                ];
            },
            lockTitle: "👑 왕의 문 · 황금 자물쇠", lockWho: "열쇠 조각을 모두 모았어요! ",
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
                    "문은 4단계로 열립니다. 차근차근 풀어 보세요!"
                ];
            },
            lockTitle: "⏳ 시간의 문 · 코어 잠금", lockWho: "코어 조각을 모두 모았어요! ",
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

    var api = {
        lockStages: lockStages, makeKey: makeKey,
        story: function (u) { return curSc.story(u); },
        roomStory: roomStory,
        rooms: curSc.rooms, setScenario: setScenario, scenario: function () { return curSc; }, list: list
    };
    return api;
})();