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

// ===== 문제 가져오기 =====
// 지금은 연습용 문제 3개입니다. 6단계에서 구글 시트에서 불러오도록 이 함수만 바꿉니다.
function getProblems(grade, subject) {
    return Promise.resolve([
        { text: "(-3) + (+8) 을 계산하세요.", answer: "5" },
        { text: "(-7) - (-2) 를 계산하세요.", answer: "-5" },
        { text: "(+4) × (-3) 을 계산하세요.", answer: "-12" }
    ]);
}

// ===== 방 도우미 =====
function makeRoomCode() {
    return String(Math.floor(1000 + Math.random() * 9000));   // 4자리 숫자
}
function roomRef(code) {
    return db.ref("rooms/" + code);
}