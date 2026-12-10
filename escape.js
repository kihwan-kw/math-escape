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
                    "1923년, 이집트 사막. 탐험대가 전설의 쿠푸라 왕의 피라미드를 찾아냈습니다.",
                    "왕은 보물 대신 수학 문제를 남겼다고 합니다.",
                    "벽에는 숫자와 도형이 가득하고, 대장의 손에는 낡은 지도가 들려 있습니다.",
                    "쿠르릉! 거대한 돌문이 내려와 출구가 사라졌습니다!",
                    "벽의 글귀. 수를 읽는 자만이 문을 열리라.",
                    "지도가 알려 주는 장치를 풀어 열쇠 조각 네 개를 모으세요."
                ];
            },
            evLine: 3,
            quest: [
                "시간이 멈춘 모래시계. 지도가 가리키는 장치를 하나씩 풀어 모래를 다시 흐르게 하세요.",
                "거울마다 빛이 갇혀 있습니다. 앞 방에서 얻은 물건으로 장치를 깨워 빛을 풀어 주세요.",
                "꺼진 화로들이 가득합니다. 장치를 하나씩 작동시켜 불꽃을 되살리세요.",
                "보물처럼 보이는 것은 모두 함정입니다. 지도가 알려 주는 장치를 풀어 안전한 길을 찾으세요.",
                ""
            ],
            mid: [
                "벽 속에서 속삭임이 들립니다. '나는 쿠푸라… 나의 후손에게 마지막 숙제를 남긴다.'",
                "거울에 파라오의 그림자가 비칩니다. '이곳은 무덤이 아니다. 배움의 신전이다.'",
                "타오르던 불길 사이로 낡은 두루마리가 떠오릅니다. '마지막 문 앞에서 숫자를 다시 짜 맞춰라.'"
            ],
            lastLines: function (digit) {
                return [
                    "마지막 열쇠 조각을 얻었습니다!",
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
                    "2149년, 비밀 시간 연구소. 긴급 호출을 받고 왔지만 아무도 없습니다.",
                    "멈춰 버린 시계들 사이에서 타임머신 크로노스만 홀로 돌고 있습니다.",
                    "책상 위 연구소 도면에는 박사의 메모가 있습니다. 시간 균열이 시작됐다.",
                    "삐― 경고음! 연구소가 봉쇄되고 두꺼운 격벽이 내려왔습니다!",
                    "모니터에 박사의 메시지. 코어 조각 네 개를 모아야 시간이 다시 흐른다.",
                    "도면이 알려 주는 장치를 작동시켜 조각을 찾으세요."
                ];
            },
            evLine: 3,
            quest: [
                "멈춘 시계탑입니다. 도면의 표시대로 장치를 작동시켜 톱니를 다시 맞물리세요.",
                "시간이 빙하기로 흘러 장치가 얼어붙었습니다. 하나씩 녹이며 앞으로 나아가세요.",
                "서버가 접근을 막고 있습니다. 보안 장치를 하나씩 해제해 접근 허가를 받아 내세요.",
                "시간의 끝입니다. 코어 조각이 별빛 속에 흩어졌습니다. 마지막 장치를 풀어 조각을 모으세요.",
                ""
            ],
            mid: [
                "톱니바퀴가 맞물리며 시계탑 종이 울립니다. 바닥이 갈라지고 차가운 바람이 불어옵니다… 시간이 빙하기로 흘러갑니다!",
                "얼음 속에 갇혔던 시계가 다시 째깍거립니다. 푸른 빛이 번쩍하더니 네온 불빛의 미래 도시가 펼쳐집니다.",
                "서버가 '접근 허가'를 띄우자 천장이 열리고 별빛이 쏟아집니다. 시간의 끝, 마지막 방입니다."
            ],
            lastLines: function (digit) {
                return [
                    "크로노스 코어의 마지막 조각을 얻었습니다!",
                    "눈앞에 '시간의 문'이 소용돌이칩니다. 옆 모니터: '조각을 크게, 작게, 다시 짜 맞춰라.'",
                    "방 안의 단말기 네 곳에 코어 숫자를 입력하면 문이 열립니다. 차근차근 풀어 보세요!"
                ];
            },
            lockTitle: "⏳ 시간의 문", lockWho: "코어 조각을 모두 모았어요! ",
            finalIntro: "마지막 방! 네 곳의 코어 단말기에 다가가 숫자를 입력해 보세요. 모두 활성화되면 시간의 문이 열려요.",
            escTitle: "🎉 시간 복구 성공! 🎉",
            escStory: "시간의 문이 열리고 눈부신 빛이 쏟아집니다. 빛 속에서 박사의 목소리가 들려요. '잘했다, 어린 탐험가. 나는… 먼 미래의 너란다.' 당신이 푼 문제들이 멈춰 버린 시간을 다시 흐르게 했습니다!"
        },
        ocean: {
                id: "ocean", emoji: "🌊", name: "심해 잠수기지", tagline: "수압 경보로 봉쇄된 해저 기지 · 산호초/난파선/해저화산/심해의 방",
                title: "가라앉는 기지", subtitle: "탈 출 아 카 데 미",
                rooms: [
                    { name: "산호초의 방", emoji: "🪸", bg: "#0b3a4a", glow: "#7fffe0" },
                    { name: "난파선의 방", emoji: "🚢", bg: "#2a2a18", glow: "#e8d27a" },
                    { name: "해저 화산의 방", emoji: "🌋", bg: "#3a1410", glow: "#ff8a4a" },
                    { name: "심해의 방", emoji: "🐙", bg: "#050a2a", glow: "#6a8aff" },
                    { name: "비상 해치", emoji: "🛟", bg: "#0a2a3a", glow: "#3affc8" }
                ],
                story: function (unit) {
                    return [
                        "수심 삼천 미터. 구조 신호를 받은 잠수정이 해저 기지 아쿠아 제로에 도킹합니다.",
                        "창밖으로 거대한 그림자가 스쳐 가고, 기지 안은 텅 비어 있습니다.",
                        "선장의 해도에는 기지의 비상 장치 위치가 표시되어 있습니다.",
                        "쿠웅! 수압 경보가 울리며 방수 격벽이 닫혔습니다!",
                        "컴퓨터가 알립니다. 비상 해치 암호는 네 조각으로 나뉘어 있다.",
                        "해도를 따라 장치를 풀고 암호 조각을 모으세요."
                    ];
                },
                evLine: 3,
                quest: [
                    "산소가 새고 있습니다. 해도가 가리키는 장치를 작동시켜 기지로 가는 길을 여세요.",
                    "난파선 안에 비상 열쇠가 숨어 있습니다. 장치를 풀어 선실을 하나씩 여세요.",
                    "해저 화산이 깨어났습니다. 열수가 식기 전에 장치를 풀어 안전한 길을 여세요.",
                    "빛 한 점 없는 심해입니다. 불빛과 장치에 의지해 마지막 조각을 찾으세요.",
                    ""
                ],
                mid: [
                    "산호 사이로 진주가 반짝이더니 벽이 갈라지며 침몰한 난파선이 나타납니다.",
                    "녹슨 키가 저절로 돌아가며 바닥이 흔들립니다. 해저 화산이 깨어났어요!",
                    "뜨거운 열수가 식으며 어둠 속으로 길이 열립니다. 빛 한 점 없는 심해의 방입니다."
                ],
                lastLines: function (digit) {
                    return [
                        "마지막 암호 조각을 얻었습니다!",
                        "눈앞에 둥근 '비상 해치'. 옆 패널: '조각을 크게, 작게, 다시 짜 맞춰라.'",
                        "해치 앞 네 곳의 잠금 장치에 숫자를 넣으면 해치가 열립니다!"
                    ];
                },
                lockTitle: "🛟 비상 해치", lockWho: "암호 조각을 모두 모았어요! ",
                finalIntro: "마지막 방! 네 곳의 잠금 장치에 다가가 숫자를 넣어 보세요. 모두 풀리면 비상 해치가 열려요.",
                escTitle: "🎉 부상 성공! 🎉",
                escStory: "해치가 열리자 잠수정이 솟구쳐 수면 위로 올라갑니다. 햇빛 속에서 기지의 AI가 속삭여요. '당신이 푼 문제들이 수압을 이겼습니다.' 오늘부터 당신은 '심해 탐험대장'입니다!"
            },
            space: {
                id: "space", emoji: "🚀", name: "우주정거장 SOS", tagline: "운석 충돌로 고립된 우주정거장 · 온실/반응로/전망대/소행성대의 방",
                title: "고립된 정거장", subtitle: "탈 출 아 카 데 미",
                rooms: [
                    { name: "무중력 온실", emoji: "🌱", bg: "#0f3a22", glow: "#9fffa0" },
                    { name: "반응로의 방", emoji: "⚛️", bg: "#3a1a0a", glow: "#ffb04a" },
                    { name: "전망대의 방", emoji: "🪐", bg: "#0a1038", glow: "#8ac0ff" },
                    { name: "소행성대의 방", emoji: "☄️", bg: "#1a1a24", glow: "#d0d8ff" },
                    { name: "탈출 도킹베이", emoji: "🚀", bg: "#1a1430", glow: "#ff9a3a" }
                ],
                story: function (unit) {
                    return [
                        "서기 2200년. 우주정거장 오리온에서 구조 요청이 들어왔습니다.",
                        "구조선이 다가가지만 승무원은 보이지 않고, 경고등만 깜박입니다.",
                        "도킹 통로가 천천히 연결됩니다. 성도에는 복구할 장치가 표시되어 있습니다.",
                        "쾅! 운석이 정거장을 때려 통로가 폐쇄되었습니다!",
                        "관제 컴퓨터가 알립니다. 도킹베이 잠금은 코드 조각 네 개로 풀린다.",
                        "장치를 복구하며 코드 조각을 모으세요."
                    ];
                },
                evLine: 3,
                quest: [
                    "중력 장치가 꺼져 있습니다. 성도가 알려 주는 장치를 복구해 통로를 여세요.",
                    "반응로가 과열되고 있습니다. 장치를 하나씩 복구해 출력을 안정시키세요.",
                    "통신 안테나가 부서졌습니다. 장치를 복구해 구조 신호를 다시 보내세요.",
                    "운석 파편이 떠다닙니다. 피하고 복구하며 마지막 코드를 찾으세요.",
                    ""
                ],
                mid: [
                    "온실의 식물이 둥실 떠오르며 벽이 열립니다. 위험한 열기가 가득한 반응로로 이어집니다.",
                    "반응로가 안정되자 거대한 창이 열리고 푸른 행성이 눈앞에 펼쳐집니다.",
                    "행성의 빛이 지나가자 우주 암석들이 떠다니는 어두운 구역으로 통로가 열립니다."
                ],
                lastLines: function (digit) {
                    return [
                        "마지막 코드 조각을 얻었습니다!",
                        "눈앞에 '탈출 도킹베이'. 옆 화면: '조각을 크게, 작게, 다시 짜 맞춰라.'",
                        "도킹베이 앞 네 곳의 단말기에 코드를 입력하면 구조선 통로가 열립니다!"
                    ];
                },
                lockTitle: "🚀 도킹베이", lockWho: "코드 조각을 모두 모았어요! ",
                finalIntro: "마지막 방! 네 곳의 단말기에 코드를 입력해 보세요. 모두 승인되면 도킹베이가 열려요.",
                escTitle: "🎉 귀환 성공! 🎉",
                escStory: "구조선이 정거장을 벗어나며 푸른 지구가 창에 가득 찹니다. '오리온 복구 완료.' 당신이 푼 문제들이 고립된 정거장의 생명선이 되었어요. 오늘부터 당신은 '우주 구조대장'입니다!"
            },
            magic: {
                id: "magic", emoji: "🧙", name: "마법학교의 금서", tagline: "금서가 깨어난 한밤의 마법학교 · 도서관/연금술실/온실/천문탑의 방",
                title: "깨어난 금서", subtitle: "탈 출 아 카 데 미",
                rooms: [
                    { name: "비밀 도서관", emoji: "📚", bg: "#2a1a3a", glow: "#d6a8ff" },
                    { name: "연금술실", emoji: "⚗️", bg: "#12301f", glow: "#8affb0" },
                    { name: "마법 온실", emoji: "🌺", bg: "#3a1230", glow: "#ff8ad0" },
                    { name: "천문탑의 방", emoji: "🔭", bg: "#0a0f2e", glow: "#ffe27a" },
                    { name: "금서의 문", emoji: "🗝️", bg: "#241438", glow: "#c58aff" }
                ],
                story: function (unit) {
                    return [
                        "한밤중의 별빛 마법학교. 교장 선생님의 편지를 받고 몰래 도서관에 들어왔습니다.",
                        "편지에는 금서가 깨어나려 한다, 마법 지도를 따라 막아 달라고 쓰여 있습니다.",
                        "서가 위에서 금서가 혼자 펼쳐지며 빛나고, 책들이 하늘로 날아오릅니다!",
                        "쾅! 도서관 문이 마법으로 잠겼습니다!",
                        "금서의 글귀. 네 개의 마법 열쇠를 모아라.",
                        "마법 지도가 알려 주는 장치를 하나씩 깨워 열쇠를 찾으세요."
                    ];
                },
                evLine: 3,
                quest: [
                    "책들이 저마다 다른 곳으로 날아갔습니다. 마법 지도를 따라 장치를 깨워 길을 여세요.",
                    "솥이 끓어 넘칩니다. 재료와 장치를 맞춰 마법을 진정시키세요.",
                    "덩굴이 길을 막고 있습니다. 장치를 풀어 덩굴을 물러서게 하세요.",
                    "별이 제자리를 잃었습니다. 마지막 장치를 풀어 별자리를 맞추세요.",
                    ""
                ],
                mid: [
                    "책장이 스르륵 열리며 보글보글 소리가 나는 연금술실로 이어집니다.",
                    "솥에서 초록 연기가 피어오르더니 덩굴이 벽을 타고 올라 신비한 온실의 문을 엽니다.",
                    "꽃잎이 흩날리며 나선계단이 나타납니다. 별이 가장 가까운 천문탑으로 올라가세요."
                ],
                lastLines: function (digit) {
                    return [
                        "마지막 마법 열쇠를 얻었습니다!",
                        "눈앞에 거대한 '금서의 문'. 문에 새겨진 글귀: '조각을 크게, 작게, 다시 짜 맞춰라.'",
                        "문 앞 네 곳의 마법진에 숫자를 새기면 문이 열립니다!"
                    ];
                },
                lockTitle: "🗝️ 금서의 문", lockWho: "마법 열쇠를 모두 모았어요! ",
                finalIntro: "마지막 방! 네 곳의 마법진에 다가가 숫자를 새겨 보세요. 모두 빛나면 금서의 문이 열려요.",
                escTitle: "🎉 봉인 해제! 🎉",
                escStory: "문이 열리자 금서가 조용히 닫히며 마지막 쪽에 이렇게 적힙니다. '가장 강한 마법은 수학이다.' 교장 선생님이 미소 지으며 박수를 칩니다. 오늘부터 당신은 '수학 마법사'입니다!"
            }
    };
    var curSc = scenarios.pyramid;


    // 열쇠 조각을 얻은 뒤 다음 방으로 넘어갈 때의 이야기. j는 0부터 센 조각 번호
    function roomStory(j, digit, isLast) {
        if (isLast) return curSc.lastLines(digit);
        var ord = ["첫", "두", "세", "네"][j] || "새";
        var next = curSc.rooms[j + 1];
        return [
            ord + " 번째 열쇠 조각이 맞춰졌습니다!",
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
                .replace(/(^|[^\\])\\\s+(?=[^A-Za-z])/g, "$1 ")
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
        roomQuest: function (i) { return (curSc.quest && curSc.quest[i]) || ""; },
        eventLine: function () { return curSc.evLine == null ? 3 : curSc.evLine; },
        rooms: curSc.rooms, setScenario: setScenario, scenario: function () { return curSc; }, list: list
    };
    return api;
})();