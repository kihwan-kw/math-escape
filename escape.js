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

    // 방 5개: 처음 4개는 열쇠 조각을 얻을 때마다 하나씩 지나가고, 마지막은 자물쇠가 있는 왕의 문
    var rooms = [
        { name: "모래시계의 방", emoji: "⏳", bg: "#3a2a12", glow: "#f6d57a" },
        { name: "거울의 방", emoji: "🪞", bg: "#10343b", glow: "#7fe3ef" },
        { name: "불꽃의 방", emoji: "🔥", bg: "#3b1410", glow: "#ff9a4a" },
        { name: "보물의 방", emoji: "💎", bg: "#1c1a3a", glow: "#ffe27a" },
        { name: "왕의 문", emoji: "👑", bg: "#2a1d0e", glow: "#ffd54a" }
    ];

    // 처음 시작 이야기 (애니메이션 아래에 한 줄씩 나온다)
    function story(unit) {
        return [
            "고대 피라미드 앞, 탐험대가 도착했습니다.",
            "어둡고 깊은 입구로 한 걸음씩 들어서는데…",
            "쿠르릉! 등 뒤에서 거대한 돌문이 닫혔습니다!",
            "방 안 어딘가에서 빛나는 '" + (unit || "수학") + "' 문제의 신탁이 당신을 기다립니다. 직접 걸어가 만지면 문제가 열리고, 풀 때마다 열쇠 조각이 나타납니다."
        ];
    }

    // 열쇠 조각을 얻은 뒤 다음 방으로 넘어갈 때의 이야기. j는 0부터 센 조각 번호
    function roomStory(j, digit, isLast) {
        var ord = ["첫", "두", "세", "네"][j] || "새";
        if (isLast) {
            return [
                "마지막 열쇠 조각 '" + digit + "'을(를) 얻었습니다!",
                "눈앞에 거대한 황금 '왕의 문'이 나타났습니다.",
                "조각 숫자를 순서대로 눌러 자물쇠를 여세요!"
            ];
        }
        var next = rooms[j + 1];
        var mid = [
            "벽 속에서 오래된 장치가 천천히 돌아갑니다.",
            "거울 속 탐험대의 모습이 흐려지더니 길이 나타납니다.",
            "타오르던 불꽃이 갈라지며 황금빛 통로가 열립니다."
        ][j] || "덜컹, 돌문이 열립니다.";
        return [
            ord + " 번째 열쇠 조각 '" + digit + "'이(가) 열쇠 구멍에 맞춰졌습니다!",
            mid,
            "다음은 '" + next.name + "'입니다. 계속 나아가세요!"
        ];
    }

    return { makeKey: makeKey, story: story, roomStory: roomStory, rooms: rooms };
})();