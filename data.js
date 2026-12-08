// ===== Firebase 설정 =====
var firebaseConfig = {
    apiKey: "AIzaSyAXuKcs1UjpWOncA5YMLmX7SnQ9ARVNAy8",
    authDomain: "math-escape-a01e1.firebaseapp.com",
    databaseURL: "https://math-escape-a01e1-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId: "math-escape-a01e1",
    storageBucket: "math-escape-a01e1.firebasestorage.app",
    messagingSenderId: "1077513344906",
    appId: "1:1077513344906:web:89b89de885e96404f11a73"
};
firebase.initializeApp(firebaseConfig);
var db = firebase.database();

// ===== 문제 가져오기 (구글 시트 → GAS) =====
var GAS_URL = "https://script.google.com/macros/s/AKfycbytmwfHIrS3yjrtisnmRRaL3LQz7McQO7G90-9stNsLPHYBXYnKT3IYCY9I0c2jSU0u/exec";

function getProblems(grade, subject) {
    var url = GAS_URL + "?grade=" + encodeURIComponent(grade) +
        "&subject=" + encodeURIComponent(subject);
    return fetch(url)
        .then(function (res) { return res.json(); })
        .then(function (rows) {
            return rows.map(function (r) {
                return {
                    id: r["문제ID"],
                    unit: r["단원"],
                    room: Number(r["방번호"]),
                    step: Number(r["단계번호"]),
                    text: r["문제글"],
                    image: r["그림파일"],
                    type: r["답형식"],
                    choices: r["보기"],
                    answer: r["정답"],
                    hint: r["힌트"],
                    level: r["난이도"]
                };
            });
        });
}

// ===== 방 도우미 =====
function makeRoomCode() {
    return String(Math.floor(1000 + Math.random() * 9000));   // 4자리 숫자
}
function roomRef(code) {
    return db.ref("rooms/" + code);
}
// ===== 정답 확인 =====
function normalizeAnswer(s) {
    return String(s).replace(/\s+/g, "").replace(/[−–—]/g, "-").replace(/^\+/, "");
}

function toNumber(s) {
    var m = s.match(/^(-?\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?)$/);   // 분수 (예: -1/2)
    if (m) return parseFloat(m[1]) / parseFloat(m[2]);
    if (/^-?\d+(?:\.\d+)?$/.test(s)) return parseFloat(s);      // 정수, 소수
    return null;
}

// input: 학생이 쓴 답, answerCell: 시트의 정답 칸(여러 개면 | 로 구분)
function isCorrect(input, answerCell) {
    var a = normalizeAnswer(input);
    var list = String(answerCell).split("|");
    for (var i = 0; i < list.length; i++) {
        var b = normalizeAnswer(list[i]);
        if (a === b) return true;
        var na = toNumber(a), nb = toNumber(b);
        if (na !== null && nb !== null && Math.abs(na - nb) < 1e-9) return true;
    }
    return false;
}