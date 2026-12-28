"""Make three short, directly comparable voice auditions from the teacher promo.
No video render and no paid fallback; voice quota is only three speech requests.
"""
import json
import shutil
import time
from pathlib import Path

from voice_review import create_bundle, GEMINI_VOICES, check_gemini_auth
HERE=Path(__file__).resolve().parent
data=json.loads((HERE/"teacher-promo.json").read_text())
text=" ".join(x["speech"] for x in data["scenes"][:2])
script={"id":"teacher-voice-audition","title":"Teacher promo voice audition","script":text}
dest=HERE/"teacher-auditions"
dest.mkdir(exist_ok=False)
check_gemini_auth()
results={}
for i,voice in enumerate(GEMINI_VOICES):
    try:
        create_bundle(script,[(text,"hook")],voice,dest/voice)
        shutil.copyfile(dest/voice/"speech-00.wav",dest/(voice+".wav"))
        results[voice]="created"
    except (RuntimeError, ValueError) as exc:
        results[voice]=str(exc)
        print(f"Audition stopped: {exc}",flush=True)
        break
    # Spread the three requests, keeping within common free-tier per-minute limits.
    if i+1<len(GEMINI_VOICES):
        time.sleep(15)
(dest/"readme.txt").write_text(
    "Listen to the three named WAVs, all using the same teacher-focused opening.\n"
    "Zephyr: bright. Puck: upbeat. Kore: firm. Choose the narrator whose delivery you prefer.\n"
    "After your choice, the exact complete teacher narration will be previewed before video generation.\n")

(dest/"results.json").write_text(json.dumps(results,indent=2)+"\n")
if "created" not in results.values():
    raise RuntimeError("No audition audio was produced. Check the free-tier project and GitHub secret.")
