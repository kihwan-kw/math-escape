# 사용법 (math-escape 폴더에서, 처음 한 번만):
#   1) pip install edge-tts
#   2) python make_voice.py
# voice/manifest.json 에 적힌 글을 자연스러운 한국어 음성(마이크로소프트 무료 신경망 목소리)으로 읽어
# voice/ 폴더에 mp3 파일로 저장합니다. 이미 만든 파일은 건너뜁니다. 글을 고치면 다시 실행하면 됩니다.
import asyncio, json, os, sys
try:
    import edge_tts
except ImportError:
    print("먼저 'pip install edge-tts' 를 실행해 주세요."); sys.exit(1)

# 시나리오마다 목소리를 다르게 (남자 InJoon / 여자 SunHi). rate=속도, pitch=높낮이
VOICES = {
    "pyramid": ("ko-KR-InJoonNeural", "-8%", "-4Hz"),
    "lab":     ("ko-KR-SunHiNeural", "+0%", "+0Hz"),
    "ocean":   ("ko-KR-InJoonNeural", "+0%", "+0Hz"),
    "space":   ("ko-KR-SunHiNeural", "-4%", "-2Hz"),
    "magic":   ("ko-KR-SunHiNeural", "-4%", "+4Hz"),
}
here = os.path.dirname(os.path.abspath(__file__))
man = json.load(open(os.path.join(here, "voice", "manifest.json"), encoding="utf-8"))

async def one(text, path, sc):
    v, rate, pitch = VOICES.get(sc, VOICES["pyramid"])
    await edge_tts.Communicate(text, v, rate=rate, pitch=pitch).save(path)

async def main():
    n = 0
    for text, rel in man.items():
        path = os.path.join(here, rel)
        if os.path.exists(path) and os.path.getsize(path) > 1000:
            continue
        sc = os.path.basename(rel).split("_")[0]
        try:
            await one(text, path, sc); n += 1; print("만듦:", rel)
        except Exception as e:
            print("실패:", rel, e)
    print("끝! 새로 만든 파일", n, "개. 이제 voice 폴더를 깃에 올리면 됩니다.")

asyncio.run(main())
