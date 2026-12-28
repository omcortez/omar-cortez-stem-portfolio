"""Offline neural narration for Owl Flight Lab using Kokoro-82M."""
from __future__ import annotations

import hashlib
import re
import shutil
import time
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
MODELS = HERE / ".voice-models"
BASE = "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.1/"
# Exact full-precision release assets and SHA256 digests published with that release.
ASSETS = {
    "kokoro-v1.0.onnx": (325505369, "beb0d1848dee9a49da392cc3df26958d46cfa35d321edf434f52949153f0df3a"),
    "voices-v1.0.bin": (28214398, "bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d"),
}
VOICES = ("am_michael", "am_fenrir", "af_heart")
DEFAULT_VOICE = "am_michael"
PREVIEW = (
    "Precision matters in autonomous flight. Set the travel distance, choose the "
    "target speed, and watch the drone respond. Then use the simulator to test your next flight path."
)


def valid(path: Path, size: int, digest: str) -> bool:
    if not path.is_file() or path.stat().st_size != size:
        return False
    sha = hashlib.sha256()
    with path.open("rb") as file:
        for block in iter(lambda: file.read(1024 * 1024), b""):
            sha.update(block)
    return sha.hexdigest() == digest


def ensure_models(directory: Path = MODELS) -> tuple[Path, Path]:
    directory.mkdir(parents=True, exist_ok=True)
    for name, (size, digest) in ASSETS.items():
        dest = directory / name
        if valid(dest, size, digest):
            continue
        temporary = directory / (name + ".part")
        for attempt in range(3):
            try:
                print(f"Downloading verified neural voice asset: {name}", flush=True)
                request = urllib.request.Request(BASE + name, headers={"User-Agent": "Owl-Flight-Lab-Video-Studio"})
                with urllib.request.urlopen(request, timeout=90) as response, temporary.open("wb") as out:
                    shutil.copyfileobj(response, out, length=1024 * 1024)
                if not valid(temporary, size, digest):
                    raise RuntimeError(f"Incorrect model file checksum: {name}")
                temporary.replace(dest)
                break
            except Exception:
                temporary.unlink(missing_ok=True)
                if attempt == 2:
                    raise
                time.sleep(2 ** attempt)
    return directory / "kokoro-v1.0.onnx", directory / "voices-v1.0.bin"


def spoken_text(text: str) -> str:
    """Expand a few education and coding terms for more reliable pronunciation."""
    text = re.sub(r"\bCoDrone EDU\b", "Co-drone E D U", text, flags=re.I)
    text = re.sub(r"\bPID\b", "P I D", text)
    text = re.sub(r"\bADC\b", "A D C", text)
    return text


class SpeechSpeedSession:
    """Adapt only the speed tensor to the loaded ONNX model's declared type.

    Kokoro-ONNX 0.4.9 uses int32 for the input_ids export even when the model
    declares a float speed tensor. This wrapper leaves tokens and voice style
    untouched and fixes the mismatch at the runtime boundary.
    """
    def __init__(self, session):
        import numpy as np
        self._session = session
        speed = next((x for x in session.get_inputs() if x.name == "speed"), None)
        dtype = {
            "tensor(float)": np.float32,
            "tensor(double)": np.float64,
            "tensor(int32)": np.int32,
            "tensor(int64)": np.int64,
        }
        if speed is None or speed.type not in dtype:
            raise RuntimeError(f"Unsupported neural model speed input: {speed}")
        self._speed_dtype = dtype[speed.type]
        print(f"Neural model speed input: {speed.type}", flush=True)

    def __getattr__(self, name):
        return getattr(self._session, name)

    def run(self, output_names, input_feed, *args, **kwargs):
        import numpy as np
        if "speed" not in input_feed:
            return self._session.run(output_names, input_feed, *args, **kwargs)
        corrected = dict(input_feed)
        corrected["speed"] = np.asarray(input_feed["speed"], dtype=self._speed_dtype)
        return self._session.run(output_names, corrected, *args, **kwargs)


class Narrator:
    def __init__(self, voice: str = DEFAULT_VOICE):
        if voice not in VOICES:
            raise ValueError(f"Unknown narration voice: {voice}")
        from kokoro_onnx import Kokoro
        self.voice = voice
        model, voices = ensure_models()
        self.engine = Kokoro(str(model), str(voices))
        self.engine.sess = SpeechSpeedSession(self.engine.sess)

    def speak(self, text: str, path: Path, voice: str | None = None):
        import numpy as np
        import soundfile as sf
        name = voice or self.voice
        if name not in VOICES:
            raise ValueError(f"Unknown narration voice: {name}")
        samples, rate = self.engine.create(spoken_text(text), voice=name, speed=1.0, lang="en-us")
        samples = np.asarray(samples, dtype=np.float32)
        if samples.size < rate // 4 or not np.isfinite(samples).all():
            raise RuntimeError("Neural narration is empty or invalid.")
        peak = float(np.max(np.abs(samples)))
        if peak < 0.00001:
            raise RuntimeError("Neural narration is silent.")
        # Leave consistent peak headroom without introducing robotic hard clipping.
        samples = samples * min(0.90 / peak, 3.0)
        sf.write(str(path), samples, rate, subtype="PCM_16")


if __name__ == "__main__":
    # Download and check the pinned assets without rendering flights.
    ensure_models()
