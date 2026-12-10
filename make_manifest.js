// 사용법: node make_manifest.js  → voice/manifest.json 을 만든다 (escape.js 의 이야기 글을 모두 모음)
var fs = require("fs"), vm = require("vm");
var code = fs.readFileSync(__dirname + "/escape.js", "utf8");
var ctx = { window: {}, console: console }; vm.createContext(ctx); vm.runInContext(code + ";this.E=Escape", ctx);
var man = {}, E = ctx.E;
["pyramid", "lab", "ocean", "space", "magic"].forEach(function (id) {
    E.setScenario(id);
    E.story("").forEach(function (t, i) { man[t] = "voice/" + id + "_intro" + (i + 1) + ".mp3"; });
    for (var j = 0; j < 3; j++) E.roomStory(j, "0", false).forEach(function (t, i) { man[t] = man[t] || "voice/" + id + "_room" + (j + 1) + "_" + (i + 1) + ".mp3"; });
    E.roomStory(3, "0", true).forEach(function (t, i) { man[t] = "voice/" + id + "_last" + (i + 1) + ".mp3"; });
});
if (!fs.existsSync(__dirname + "/voice")) fs.mkdirSync(__dirname + "/voice");
fs.writeFileSync(__dirname + "/voice/manifest.json", JSON.stringify(man, null, 1));
console.log("문장 " + Object.keys(man).length + "개를 voice/manifest.json 에 적었어요.");
