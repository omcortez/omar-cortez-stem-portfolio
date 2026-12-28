"""Free-tier expressive TTS and immutable, reviewable narration bundles."""
from __future__ import annotations

import base64
import hashlib
import json
import os
import re
import shutil
import subprocess
import tempfile
import urllib.error
import urllib.request
import wave
from pathlib import Path

from narration import Narrator, spoken_text

MODEL = "gemini-3.8-flash-tts"
ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/interactions"
GEMINI_VOICES = {"gemini_zephyr": "Zephyr", "gemini_puck": "Puck", "gemini_kore": "Kore"}
LOCAL_VOICES = ("af_heart", "am_michael", "am_fenrir")
VOICES = tuple(GEMINI_VOICES) + LOCAL_VOICES
DEFAULT_VOICE = "gemini_zephyr"
BASE_STYLE = ("Natural American English, confident and friendly STEM educator on YouTube. "
              "Speak conversationally, with natural sentence-level variation, clear emphasis, "
              "expressive pitch and a lively but unhurried pace. No announcer exaggeration. "
              "Read only the supplied transcript; do not add words, sound effects or music.")
STYLES = {
    "hook": BASE_STYLE + " Start with immediate curiosity, upbeat energy and an inviting question.",
    "explain": BASE_STYLE + " Explain clearly with thoughtful emphasis on the important words.",
    "closing": BASE_STYLE + " Warm, encouraging and energized call to action.",
}
FULL_STYLE = (BASE_STYLE + " Begin with curiosity and excitement, then shift into clear, energetic explanations. "
              "Use natural brief pauses at paragraph breaks, maintaining the same voice and flow throughout. "
              "Close with genuine warmth and enthusiasm.")
PREVIEW_TEXT = ("Only an hour of drone practice each week? Check out Owl Flight Lab! "
                "Give every student more flight time, test your Python code, and prepare for your next competition.")


def digest(data):
    return hashlib.sha256(data).hexdigest()


def fingerprint(script, speeches, voice):
    payload = {"schema": 1, "script": script, "voice": voice,
               "model": MODEL if voice in GEMINI_VOICES else "kokoro-v1.0",
               "scenes": [{"text": text, "style": style} for text, style in speeches],
               "styles": STYLES}
    return digest(json.dumps(payload,sort_keys=True,ensure_ascii=False,separators=(",",":")).encode())


def request_body(text, style, voice):
    if voice not in GEMINI_VOICES:
        raise ValueError("Unknown Gemini voice")
    return {"model": MODEL,
            "input": [{"type": "user_input", "content": [{
                "type": "text", "text": spoken_text(text),
                "annotations": [{"type": "speech_metadata", "style": FULL_STYLE if style=="full" else STYLES[style]}]}]}],
            "response_format": {"type": "audio"},
            "generation_config": {"speech_config": [{"voice": GEMINI_VOICES[voice]}]}}


def decode_audio(result):
    blocks=[c for step in result.get("steps",[]) if step.get("type")=="model_output"
            for c in step.get("content",[]) if c.get("type")=="audio" and c.get("data")]
    if not blocks:
        raise RuntimeError("Gemini returned no speech audio.")
    data=base64.b64decode(blocks[-1]["data"],validate=True)
    if not (data[:4]==b"RIFF" and data[8:12]==b"WAVE"):
        raise RuntimeError("Gemini did not return a complete WAV file.")
    return data


def safe_http_reason(exc):
    """Only return uppercase machine identifiers; never disclose provider body or credentials."""
    try:
        payload=json.loads(exc.read(16384))
        if isinstance(payload,list):
            payload=payload[0]
        err=payload.get("error",{})
        values=[err.get("status","")]+[d.get("reason","") for d in err.get("details",[]) if isinstance(d,dict)]
        return "/".join(x for x in values if isinstance(x,str) and re.fullmatch(r"[A-Z_]{2,80}",x))
    except (ValueError, TypeError, AttributeError, IndexError):
        return ""


def check_gemini_auth(voice="gemini_zephyr"):
    engine=GeminiNarrator(voice)
    req=urllib.request.Request("https://generativelanguage.googleapis.com/v1beta/models?pageSize=1",
                               headers={"x-goog-api-key":engine.key},method="GET")
    try:
        with urllib.request.urlopen(req,timeout=30) as response:
            json.load(response)
        print("Gemini model-list authentication succeeded (HTTP 200).",flush=True)
    except urllib.error.HTTPError as exc:
        reason=safe_http_reason(exc)
        raise RuntimeError(f"Gemini model-list authentication failed (HTTP {exc.code}; {reason or 'no machine reason'}). No speech request was made.") from None
    except urllib.error.URLError:
        raise RuntimeError("Gemini model-list request failed to connect.") from None


class GeminiNarrator:
    def __init__(self, voice):
        self.voice=voice
        self.key=os.environ.get("GEMINI_API_KEY","").strip()
        if not self.key:
            raise ValueError("Add GEMINI_API_KEY as a GitHub Actions repository secret from a free-tier Google AI Studio project. Do not enable paid billing.")
        if os.environ.get("GEMINI_FREE_TIER_CONFIRMED","").lower()!="true":
            raise ValueError("Confirm your Gemini key belongs to a project with no paid billing.")

    def speak(self, text, path, style="explain"):
        req=urllib.request.Request(ENDPOINT,data=json.dumps(request_body(text,style,self.voice)).encode(),
            headers={"Content-Type":"application/json","x-goog-api-key":self.key},method="POST")
        try:
            with urllib.request.urlopen(req,timeout=180) as response:
                data=decode_audio(json.load(response))
        except urllib.error.HTTPError as exc:
            # Never dump request headers, key, URL query parameters or provider body.
            if exc.code==429:
                raise RuntimeError("Gemini free-tier quota reached. Wait for the quota to reset; no paid fallback or retry was attempted.") from None
            reason=safe_http_reason(exc)
            raise RuntimeError(f"Gemini speech request failed (HTTP {exc.code}; {reason or 'no machine reason'}). Check free-tier key, model access, and project settings.") from None
        except urllib.error.URLError:
            raise RuntimeError("Gemini speech request failed to connect; no fallback was attempted.") from None
        tmp=path.with_suffix(".raw.wav")
        tmp.write_bytes(data)
        try:
            subprocess.run(["ffmpeg","-hide_banner","-loglevel","error","-y","-i",str(tmp),
                            "-ar","24000","-ac","1","-c:a","pcm_s16le",str(path)],check=True)
        finally:
            tmp.unlink(missing_ok=True)
        validate_wav(path)


def validate_wav(path):
    with wave.open(str(path),"rb") as f:
        if (f.getnchannels()!=1 or f.getsampwidth()!=2 or f.getframerate()!=24000
            or f.getnframes()<2400 or f.getnframes()>24000*300):
            raise ValueError("Speech WAV must be mono 24 kHz PCM with a valid duration")
        samples=f.readframes(f.getnframes())
        if not any(samples):
            raise ValueError("Narration is silent")
    return samples


def narrate(voice):
    if voice in GEMINI_VOICES:
        return GeminiNarrator(voice)
    if voice in LOCAL_VOICES:
        return Narrator(voice)
    raise ValueError("Unsupported voice")


def create_bundle(script, speeches, voice, destination, engine=None):
    # Files are staged and only exposed after every speech request has succeeded.
    destination=Path(destination)
    if destination.exists():
        raise FileExistsError(destination)
    engine=engine or narrate(voice)
    with tempfile.TemporaryDirectory(prefix="owl-voice-") as d:
        stage=Path(d)/"bundle";stage.mkdir()
        manifest={"signature":fingerprint(script,speeches,voice),"voice":voice,"episode":script["id"],"scenes":[]}
        combined=[]
        for index,(text,style) in enumerate(speeches):
            if not text:
                manifest["scenes"].append({"index":index,"text":"","style":style})
                continue
            path=stage/f"speech-{index:02}.wav"
            print(f"Preparing reviewed narration scene {index+1}/{len(speeches)}",flush=True)
            if voice in GEMINI_VOICES:
                engine.speak(text,path,style=style)
            else:
                engine.speak(text,path)
            combined.extend([validate_wav(path),b"\x00\x00"*6000])
            manifest["scenes"].append({"index":index,"text":text,"style":style,"sha256":digest(path.read_bytes())})
        with wave.open(str(stage/"preview.wav"),"wb") as f:
            f.setparams((1,2,24000,0,"NONE","not compressed"))
            f.writeframes(b"".join(combined))
        (stage/"manifest.json").write_text(json.dumps(manifest,indent=2,ensure_ascii=False)+"\n")
        (stage/"approved-script.json").write_text(json.dumps(script,indent=2,ensure_ascii=False)+"\n")
        (stage/"REVIEW.txt").write_text("Listen to preview.wav. If you approve, run Video Studio again in Render mode with the same episode, voice, and script, enter this preview's run ID, and check both approvals. No speech API request is made during the render.\n")
        destination.parent.mkdir(parents=True,exist_ok=True)
        shutil.copytree(stage,destination)
    print("Narration preview ready; no video was rendered.",flush=True)


def continuous_fingerprint(script,speeches,voice):
    return digest((fingerprint(script,speeches,voice)+"|continuous-v1|"+FULL_STYLE).encode())


def scene_boundaries(path,speeches):
    """Assign visual cuts near real speech pauses. The whole WAV remains untouched."""
    import numpy as np
    raw=validate_wav(path)
    signal=np.frombuffer(raw,dtype="<i2").astype(np.float32)
    size=len(signal)
    rate=24000
    hop=480
    rms=np.sqrt(np.mean(signal[:size//hop*hop].reshape(-1,hop)**2,axis=1))
    threshold=max(100.,float(np.max(rms))*.035)
    quiet=rms<threshold
    cuts=[]
    start=None
    for i,is_quiet in enumerate([*quiet,False]):
        if is_quiet and start is None:
            start=i
        if not is_quiet and start is not None:
            if i-start>=5:
                cuts.append((start+i)//2*hop)
            start=None
    weights=[max(1,len(text.split())+.35*sum(text.count(c) for c in ".,?!")) for text,_ in speeches]
    total=sum(weights)
    boundaries=[0]
    cumulative=0.
    min_gap=min(rate,int(size/(len(speeches)*3)))
    for i,weight in enumerate(weights[:-1]):
        cumulative+=weight
        target=int(size*cumulative/total)
        lo=boundaries[-1]+min_gap
        hi=size-min_gap*(len(speeches)-i-1)
        target=max(lo,min(hi,target))
        # Prefer a genuine pause near the expected paragraph boundary.
        radius=max(rate,int(size*.035))
        candidates=[c for c in cuts if lo<=c<=hi and abs(c-target)<=radius]
        if candidates:
            boundary=min(candidates,key=lambda c:abs(c-target))
        else:
            # Cuts are visual only; fallback near a quiet frame without editing the audio.
            a=max(lo//hop,(target-rate//2)//hop)
            b=min(hi//hop,(target+rate//2)//hop,len(rms)-1)
            boundary=int((a+np.argmin(rms[a:b+1]))*hop) if a<=b else target
            boundary=max(lo,min(hi,boundary))
        boundaries.append(boundary)
    boundaries.append(size)
    return boundaries


def create_continuous_bundle(script,speeches,voice,destination,engine=None):
    """One free-tier request, an unedited full narration and visual timing cues."""
    destination=Path(destination)
    if destination.exists():
        raise FileExistsError(destination)
    engine=engine or narrate(voice)
    if voice not in GEMINI_VOICES:
        raise ValueError("Continuous speech preview uses a Gemini voice.")
    with tempfile.TemporaryDirectory(prefix="owl-continuous-voice-") as d:
        stage=Path(d)/"bundle";stage.mkdir()
        path=stage/"preview.wav"
        transcript="\n\n".join(text for text,_ in speeches)
        print("Generating one continuous narration take for review.",flush=True)
        engine.speak(transcript,path,style="full")
        boundaries=scene_boundaries(path,speeches)
        manifest={"signature":continuous_fingerprint(script,speeches,voice),"voice":voice,
                  "episode":script["id"],"mode":"continuous-v1","audio_sha256":digest(path.read_bytes()),
                  "scenes":[{"index":i,"text":text,"style":style,"start_frame":boundaries[i],"end_frame":boundaries[i+1]}
                            for i,(text,style) in enumerate(speeches)]}
        (stage/"manifest.json").write_text(json.dumps(manifest,indent=2,ensure_ascii=False)+"\n")
        (stage/"approved-script.json").write_text(json.dumps(script,indent=2,ensure_ascii=False)+"\n")
        (stage/"REVIEW.txt").write_text("Listen to preview.wav. This is the single, complete narration take. If you approve, render the same episode and voice using this preview run ID and both approval boxes. Visual cuts are approximate; the final video reuses this exact audio.\n")
        destination.parent.mkdir(parents=True,exist_ok=True)
        shutil.copytree(stage,destination)
    print(f"Continuous narration preview ready: {boundaries[-1]/24000:.1f}s; one speech request.",flush=True)


class ReviewedNarrator:
    """Use only the audio files from the selected preview artifact."""
    def __init__(self, script, speeches, voice, directory):
        self.voice=voice
        self.directory=Path(directory)
        self.speeches=speeches
        self.index=0
        manifest=json.loads((self.directory/"manifest.json").read_text())
        self.continuous=manifest.get("mode")=="continuous-v1"
        self.signature=continuous_fingerprint(script,speeches,voice) if self.continuous else fingerprint(script,speeches,voice)
        if manifest.get("signature")!=self.signature or manifest.get("voice")!=voice or manifest.get("episode")!=script["id"]:
            raise ValueError("Preview does not match this exact script, selected voice, or current delivery settings. Make a new preview.")
        if len(manifest.get("scenes",[]))!=len(speeches):
            raise ValueError("Preview scene count mismatch")
        self.paths=[]
        if self.continuous:
            self.continuous_path=self.directory/"preview.wav"
            if digest(self.continuous_path.read_bytes())!=manifest.get("audio_sha256"):
                raise ValueError("Continuous approved narration failed integrity check.")
            self.frames=validate_wav(self.continuous_path)
            self.boundaries=scene_boundaries(self.continuous_path,speeches)
            for i,((text,style),row) in enumerate(zip(speeches,manifest["scenes"])):
                if (row.get("text")!=text or row.get("style")!=style or row.get("index")!=i
                    or row.get("start_frame")!=self.boundaries[i] or row.get("end_frame")!=self.boundaries[i+1]):
                    raise ValueError("Approved narration transcript or timing mismatch.")
                self.paths.append((text,None))
            return
        for i,((text,style),row) in enumerate(zip(speeches,manifest["scenes"])):
            if row.get("text")!=text or row.get("style")!=style or row.get("index")!=i:
                raise ValueError("Preview transcript mismatch.")
            if not text:
                continue
            file=self.directory/f"speech-{i:02}.wav"
            if digest(file.read_bytes())!=row.get("sha256"):
                raise ValueError("Preview speech file failed integrity check.")
            validate_wav(file)
            self.paths.append((text,file))

    def speak(self,text,path,**_):
        if self.index>=len(self.paths) or self.paths[self.index][0]!=text:
            raise ValueError("Render tried to use speech different from the reviewed preview.")
        if self.continuous:
            start,end=self.boundaries[self.index:self.index+2]
            with wave.open(str(path),"wb") as f:
                f.setparams((1,2,24000,0,"NONE","not compressed"))
                f.writeframes(self.frames[start*2:end*2])
        else:
            shutil.copyfile(self.paths[self.index][1],path)
        self.index+=1

    def finish(self):
        if self.index!=len(self.paths):
            raise ValueError("Not all reviewed narration was used.")
