"""Tạo file giọng đọc tiếng Nhật cho một kịch bản (scenes/<id>.json) bằng edge-tts.

Chạy:  python tools/make_voices.py scenes/konbini-01.json
Kết quả: audio/<id>/<step>.mp3 (nhân viên) và audio/<id>/<step>-say<i>.mp3 (người chơi),
kèm audio/<id>/manifest.json ghi độ dài từng file (dùng cho game và director mode).

Lưu ý: đây là giọng AI (Microsoft Edge TTS) — khi đăng video/game phải ghi rõ "giọng AI".
"""
import asyncio
import json
import subprocess
import sys
from pathlib import Path

import edge_tts

VOICES = {
    "clerk": ("ja-JP-NanamiNeural", "+0%"),   # nhân viên: nữ, tốc độ thật
    "player": ("ja-JP-KeitaNeural", "-5%"),   # người chơi: nam, chậm hơn chút
}


def text_of(segs):
    return "".join(s[0] for s in segs)


def duration(path):
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)],
        capture_output=True, text=True, check=True,
    )
    return round(float(out.stdout.strip()), 3)


async def main(scene_path):
    root = Path(__file__).resolve().parent.parent
    scene = json.loads(Path(scene_path).read_text(encoding="utf-8"))
    out_dir = root / "audio" / scene["id"]
    out_dir.mkdir(parents=True, exist_ok=True)

    jobs = []
    for step_id, step in scene["steps"].items():
        jobs.append((f"{step_id}.mp3", text_of(step["jp"]), "clerk"))
        for i, c in enumerate(step.get("choices", [])):
            if "say" in c:
                jobs.append((f"{step_id}-say{i}.mp3", text_of(c["say"]["jp"]), "player"))

    manifest = {}
    for name, text, who in jobs:
        voice, rate = VOICES[who]
        path = out_dir / name
        await edge_tts.Communicate(text, voice, rate=rate).save(str(path))
        manifest[name] = {"text": text, "voice": voice, "seconds": duration(path)}
        print(f"{name:20s} {manifest[name]['seconds']:5.2f}s  {voice}  {text}")

    (out_dir / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1] if len(sys.argv) > 1 else "scenes/konbini-01.json"))
