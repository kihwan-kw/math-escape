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

    // 이야기 (한 줄씩 화면에 보여 줌)
    function story(unit) {
        return [
            "고대 피라미드 깊은 곳, '수학의 방'에서 탐험대가 길을 잃었습니다.",
            "쿠르릉! 등 뒤에서 거대한 돌문이 닫혔습니다. 출구는 황금 자물쇠가 걸린 문 하나뿐입니다.",
            "벽에는 '" + (unit || "수학") + "' 문제가 새겨져 있습니다. 문제를 풀 때마다 열쇠 조각이 나타납니다.",
            "조각을 모두 모아 자물쇠 번호를 맞추면 문이 열립니다. 누가 가장 먼저 탈출할까요?"
        ];
    }

    return { makeKey: makeKey, story: story };
})();
