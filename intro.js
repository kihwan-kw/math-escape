/* intro.js - 시작 애니메이션과 방 이동 애니메이션 (그림 파일 없이 코드로 그립니다)
   Intro.play(상자, 이야기줄들, 끝났을때함수)   : 피라미드 입구에서 돌문이 닫히는 첫 장면
   Intro.door(상자, 설정, 끝났을때함수)         : 열쇠 조각이 구멍에 들어가고 문이 열려 다음 방으로 가는 장면 */
var Intro = (function () {
    var cssDone = false;
    var CSS = [
        ".in-wrap{position:relative;border-radius:14px;overflow:hidden;background:#000}",
        ".in-svg{display:block;width:100%;height:auto}",
        ".in-cap{padding:12px 14px 56px;min-height:132px;color:#fff;font-size:16px;line-height:1.55;background:#120d08}",
        ".in-cap div{opacity:0;animation:in-fade .7s forwards}",
        ".in-btn{position:absolute;right:10px;bottom:10px;font-size:15px;padding:8px 16px;border:none;border-radius:10px;background:rgba(255,255,255,.85);color:#2a1d0e;font-weight:800;cursor:pointer;font-family:inherit}",
        ".in-btn.go{background:#e0a82e;animation:in-pulse 1s infinite alternate}",
        "@keyframes in-fade{to{opacity:1}}",
        "@keyframes in-pulse{to{transform:scale(1.07)}}",
        "@keyframes in-twinkle{0%,100%{opacity:.25}50%{opacity:1}}",
        "@keyframes in-flick{0%,100%{transform:scale(1,1)}50%{transform:scale(.8,1.2)}}",
        "@keyframes in-walk{from{transform:translateX(-135px)}to{transform:translateX(0)}}",
        "@keyframes in-bob{from{transform:translateY(0)}to{transform:translateY(-2px)}}",
        "@keyframes in-enter{from{transform:translateX(0);opacity:1}to{transform:translateX(30px);opacity:0}}",
        "@keyframes in-slab{from{transform:translateY(-46px)}to{transform:translateY(0)}}",
        "@keyframes in-shake{0%,100%{transform:translate(0,0)}20%{transform:translate(-4px,2px)}40%{transform:translate(4px,-2px)}60%{transform:translate(-3px,1px)}80%{transform:translate(3px,-1px)}}",
        "@keyframes in-dust{from{transform:scale(.2);opacity:.85}to{transform:scale(2);opacity:0}}",
        "@keyframes in-dark{from{opacity:0}to{opacity:.8}}",
        "@keyframes in-boom{0%{opacity:0}15%{opacity:1}80%{opacity:1}100%{opacity:0}}",
        "@keyframes in-orb{0%{transform:translateY(125px);opacity:0}15%{opacity:1}85%{transform:translateY(0);opacity:1}100%{transform:translateY(0);opacity:0}}",
        "@keyframes in-open-l{from{transform:translateX(0)}to{transform:translateX(-62px)}}",
        "@keyframes in-open-r{from{transform:translateX(0)}to{transform:translateX(62px)}}",
        "@keyframes in-light{from{opacity:0}to{opacity:1}}",
        "@keyframes in-hide{from{opacity:1}to{opacity:0}}",
        ".in-keyhole{animation:in-hide .5s 3.3s forwards}",
        "@keyframes in-title{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}",
        ".in-star{animation:in-twinkle 2s infinite}",
        ".in-flame{transform-box:fill-box;transform-origin:50% 100%;animation:in-flick .35s infinite}",
        ".in-g{transform-box:fill-box}",
        ".in-slab{animation:in-slab .35s cubic-bezier(.6,0,1,.6) 5.2s both}",
        ".in-world{animation:in-shake .5s 5.5s}",
        ".in-dark{opacity:.8;animation:in-dark 1.2s 6.2s both}",
        ".in-walk{animation:in-walk 3.6s linear both}",
        ".in-bob{animation:in-bob .3s infinite alternate}",
        ".in-enter{opacity:0;animation:in-enter 1s 3.6s both}",
        ".in-boom{opacity:0;animation:in-boom 1.6s 5.3s both}",
        ".in-dust{transform-box:fill-box;transform-origin:50% 100%;animation:in-dust 1.4s ease-out both}",
        ".in-opl{transform:translateX(-62px);animation:in-open-l 1.4s ease-in-out 3.2s backwards}",
        ".in-opr{transform:translateX(62px);animation:in-open-r 1.4s ease-in-out 3.2s backwards}",
        ".in-orb{opacity:0;animation:in-orb 2.4s ease-in-out .3s both}",
        ".in-light{animation:in-light 1.4s 3.2s backwards}",
        ".in-title{animation:in-title .8s 4.6s backwards}",
        "@media (prefers-reduced-motion:reduce){.in-wrap *{animation:none!important}.in-cap div{opacity:1}}"
    ].join("");

    function ensureCss() {
        if (cssDone) return;
        var s = document.createElement("style");
        s.textContent = CSS;
        document.head.appendChild(s);
        cssDone = true;
    }

    function reduced() {
        return window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    }

    // 공통: 자막과 버튼을 붙이고, 정해진 시각에 자막을 한 줄씩 보여 준다
    function runCaptions(host, svgHtml, lines, times, endAt, goText, onDone) {
        ensureCss();
        host.innerHTML = '<div class="in-wrap">' + svgHtml + '<div class="in-cap"></div><button class="in-btn" type="button">건너뛰기</button></div>';
        var cap = host.querySelector(".in-cap"), btn = host.querySelector(".in-btn");
        var timers = [], finished = false;
        function addLine(t) {
            var d = document.createElement("div");
            d.textContent = t;
            cap.appendChild(d);
        }
        function ready() {
            btn.textContent = goText;
            btn.className = "in-btn go";
        }
        if (reduced()) {
            lines.forEach(addLine);
            ready();
        } else {
            lines.forEach(function (t, i) { timers.push(setTimeout(function () { addLine(t); }, times[i] * 1000)); });
            timers.push(setTimeout(ready, endAt * 1000));
        }
        btn.addEventListener("click", function () {
            if (finished) return;
            if (btn.className.indexOf("go") < 0) {
                // 건너뛰기: 남은 자막을 모두 보여 주고, 다음 누름에서 넘어간다
                timers.forEach(clearTimeout);
                cap.innerHTML = "";
                lines.forEach(addLine);
                ready();
                return;
            }
            finished = true;
            timers.forEach(clearTimeout);
            onDone();
        });
    }

    // ---------- 첫 장면: 피라미드 입구 ----------
    function play(host, lines, onDone) {
        var stars = "";
        [[30, 22], [70, 50], [110, 18], [150, 40], [250, 20], [290, 48], [330, 16], [370, 38], [60, 80], [345, 75], [20, 60], [230, 55]].forEach(function (p, i) {
            stars += '<circle class="in-star" style="animation-delay:' + (i * 0.23) + 's" cx="' + p[0] + '" cy="' + p[1] + '" r="1.4" fill="#fff"/>';
        });
        function man(x, y, c, torch) {
            return '<g transform="translate(' + x + ',' + y + ')"><g class="in-bob"><circle cx="0" cy="-11" r="3.2" fill="#f1c9a0"/><rect x="-3.4" y="-8" width="6.8" height="11" rx="2" fill="' + c + '"/>' +
                (torch ? '<rect x="4" y="-12" width="1.4" height="9" fill="#6b4a1f"/><ellipse class="in-flame" cx="4.7" cy="-14" rx="2.2" ry="3.6" fill="#ffb02e"/>' : '') + '</g></g>';
        }
        var svg = '<svg class="in-svg" viewBox="0 0 400 240" role="img" aria-label="탐험대가 피라미드로 들어가자 돌문이 닫히는 애니메이션">' +
            '<defs><linearGradient id="inSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#150f33"/><stop offset=".6" stop-color="#7a3a5c"/><stop offset="1" stop-color="#f08a3c"/></linearGradient>' +
            '<linearGradient id="inPyr" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#e2b25a"/><stop offset=".5" stop-color="#c58f3a"/><stop offset=".5" stop-color="#8d5f22"/><stop offset="1" stop-color="#6e4817"/></linearGradient></defs>' +
            '<g class="in-world"><rect width="400" height="240" fill="url(#inSky)"/>' + stars +
            '<circle cx="335" cy="46" r="15" fill="#fff4cf"/><circle cx="341" cy="42" r="13" fill="#2b1a45" opacity=".0"/>' +
            '<polygon points="200,44 338,192 62,192" fill="url(#inPyr)"/>' +
            '<polyline points="62,192 200,44 338,192" fill="none" stroke="#ffd98a" stroke-width="1.3"/>' +
            '<path d="M0,196 Q90,176 200,194 T400,190 V240 H0Z" fill="#c27a35"/>' +
            '<path d="M0,214 Q120,196 240,212 T400,208 V240 H0Z" fill="#a85f27"/>' +
            '<rect x="187" y="152" width="26" height="42" fill="#0b0704"/>' +
            '<g class="in-slab"><rect x="186" y="152" width="28" height="42" fill="#7e6a4c" stroke="#ffd98a" stroke-width="1.2"/><line x1="186" y1="166" x2="214" y2="166" stroke="#5e4d35"/><line x1="186" y1="180" x2="214" y2="180" stroke="#5e4d35"/></g>' +
            '<ellipse class="in-flame" cx="176" cy="178" rx="2.6" ry="4.4" fill="#ffb02e"/><rect x="175.2" y="181" width="1.6" height="13" fill="#6b4a1f"/>' +
            '<ellipse class="in-flame" cx="224" cy="178" rx="2.6" ry="4.4" fill="#ffb02e"/><rect x="223.2" y="181" width="1.6" height="13" fill="#6b4a1f"/>' +
            '<g class="in-walk"><g class="in-enter">' + man(130, 204, "#3a6ea5", true) + man(146, 207, "#b5432f", false) + man(116, 206, "#2f8f5b", false) + '</g></g>' +
            '<circle class="in-dust" style="animation-delay:5.5s" cx="190" cy="196" r="9" fill="#e6c28c"/><circle class="in-dust" style="animation-delay:5.6s" cx="210" cy="196" r="10" fill="#e6c28c"/><circle class="in-dust" style="animation-delay:5.7s" cx="200" cy="198" r="12" fill="#d9b178"/>' +
            '</g><rect class="in-dark" width="400" height="240" fill="#050308"/>' +
            '<text class="in-boom" x="200" y="120" text-anchor="middle" font-size="34" font-weight="900" fill="#ffd98a" stroke="#2a1d0e" stroke-width="1.5" font-family="sans-serif">쿠르릉!</text>' +
            '</svg>';
        runCaptions(host, svg, lines, [0.4, 3.0, 5.3, 7.4], 10, "탐험 시작 ▶", onDone);
    }

    // ---------- 방 이동 장면: 열쇠 조각이 구멍에 들어가고 문이 열린다 ----------
    // opt = { digit, theme:{name,emoji,bg,glow}, lines:[...], last:true/false }
    function door(host, opt, onDone) {
        var t = opt.theme, bricks = "";
        for (var r = 0; r < 12; r++) {
            bricks += '<line x1="0" y1="' + (r * 20) + '" x2="400" y2="' + (r * 20) + '" stroke="#000" stroke-opacity=".22"/>';
            for (var c = 0; c < 9; c++) {
                var x = c * 46 + (r % 2 ? 23 : 0);
                bricks += '<line x1="' + x + '" y1="' + (r * 20) + '" x2="' + x + '" y2="' + (r * 20 + 20) + '" stroke="#000" stroke-opacity=".18"/>';
            }
        }
        var title = (opt.last ? t.emoji + " " + t.name + " 앞" : "방 " + opt.roomNo + " · " + t.emoji + " " + t.name);
        var svg = '<svg class="in-svg" viewBox="0 0 400 240" role="img" aria-label="열쇠 조각이 들어가 문이 열리는 애니메이션">' +
            '<defs><radialGradient id="inLg" cx=".5" cy=".55" r=".55"><stop offset="0" stop-color="' + t.glow + '"/><stop offset="1" stop-color="' + t.glow + '" stop-opacity="0"/></radialGradient>' +
            '<linearGradient id="inGold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6d57a"/><stop offset="1" stop-color="#b8861b"/></linearGradient></defs>' +
            '<rect width="400" height="240" fill="' + t.bg + '"/>' + bricks +
            '<rect x="128" y="56" width="144" height="150" rx="10" fill="#080606"/>' +
            '<rect class="in-light" x="60" y="20" width="280" height="200" fill="url(#inLg)"/>' +
            '<g class="in-opl"><rect x="134" y="62" width="66" height="138" rx="8" fill="#85704f" stroke="url(#inGold)" stroke-width="2.4"/><line x1="134" y1="108" x2="200" y2="108" stroke="#5e4d35"/><line x1="134" y1="154" x2="200" y2="154" stroke="#5e4d35"/></g>' +
            '<g class="in-opr"><rect x="200" y="62" width="66" height="138" rx="8" fill="#85704f" stroke="url(#inGold)" stroke-width="2.4"/><line x1="200" y1="108" x2="266" y2="108" stroke="#5e4d35"/><line x1="200" y1="154" x2="266" y2="154" stroke="#5e4d35"/></g>' +
            '<g class="in-keyhole"><circle cx="200" cy="132" r="8" fill="#201508" stroke="#ffd98a" stroke-width="1.6"/><rect x="198" y="132" width="4" height="12" fill="#201508"/></g>' +
            '<g class="in-orb"><circle cx="200" cy="132" r="19" fill="url(#inGold)" stroke="#fff4cf" stroke-width="1.6"/><text x="200" y="140" text-anchor="middle" font-size="22" font-weight="900" fill="#2a1a02" font-family="sans-serif">' + opt.digit + '</text></g>' +
            '<text class="in-title" x="200" y="38" text-anchor="middle" font-size="19" font-weight="900" fill="#fff4cf" stroke="#000" stroke-opacity=".5" stroke-width=".8" font-family="sans-serif">' + title + '</text>' +
            '</svg>';
        runCaptions(host, svg, opt.lines, [0.4, 3.0, 5.4], 7.2, opt.last ? "자물쇠로 가기 ▶" : "다음 방으로 ▶", onDone);
    }

    return { play: play, door: door };
})();