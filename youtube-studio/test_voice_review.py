"""Speech-contract and first-frame regression tests; no real API calls."""
import base64
import io
import json
import os
import tempfile
import unittest
import wave
from pathlib import Path
from unittest.mock import patch

from PIL import Image
from voice_review import (GeminiNarrator, request_body, decode_audio, create_bundle,
                           ReviewedNarrator, GEMINI_VOICES, VOICES, DEFAULT_VOICE, create_continuous_bundle, validate_wav)
from render import action_opening, opening_frame, ffmpeg, duration, continuous_visual_durations


def write_audio(path):
    # Short non-musical PCM signals used only to validate the audio pipeline.
    with wave.open(str(path),"wb") as f:
        f.setparams((1,2,24000,0,"NONE","not compressed"))
        f.writeframes(b"\x10\x00\xf0\xff"*36000)


class Fake:
    def speak(self,text,path,style="explain"):
        write_audio(path)


class VoiceReviewTest(unittest.TestCase):
    def test_gemini_style_and_api_contract(self):
        body=request_body("Practice today!","hook","gemini_zephyr")
        self.assertEqual(body["model"],"gemini-3.8-flash-tts")
        self.assertEqual(body["generation_config"]["speech_config"],[{"voice":"Zephyr"}])
        content=body["input"][0]["content"][0]
        self.assertEqual(content["text"],"Practice today!")
        self.assertIn("curiosity",content["annotations"][0]["style"])
        self.assertEqual(DEFAULT_VOICE,"gemini_puck")

    def test_free_tier_confirmation_required(self):
        with patch.dict(os.environ, {"GEMINI_API_KEY":"test-key","GEMINI_FREE_TIER_CONFIRMED":"false"}):
            with self.assertRaisesRegex(ValueError,"no paid billing"):
                GeminiNarrator("gemini_zephyr")

    def test_response_data_and_bundle_reuse(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp);path=root/"test.wav";write_audio(path)
            result={"steps":[{"type":"model_output","content":[{"type":"audio","data":base64.b64encode(path.read_bytes()).decode()}]}]}
            self.assertEqual(decode_audio(result),path.read_bytes())
            with self.assertRaises(RuntimeError):
                decode_audio({"steps":[]})
            script={"id":"example","title":"original"}
            speeches=[("Hello there!","hook"),("Follow along.","explain"),("Try this!","closing")]
            bundle=root/"bundle"
            create_bundle(script,speeches,"gemini_zephyr",bundle,engine=Fake())
            with patch("voice_review.urllib.request.urlopen",side_effect=AssertionError("Render must never call Gemini")):
                approved=ReviewedNarrator(script,speeches,"gemini_zephyr",bundle)
                for i,(text,_) in enumerate(speeches):
                    rendered=root/f"render-{i}.wav"
                    approved.speak(text,rendered)
                    self.assertEqual(rendered.read_bytes(),(bundle/f"speech-{i:02}.wav").read_bytes())
                approved.finish()
                with self.assertRaisesRegex(ValueError,"Preview does not match"):
                    ReviewedNarrator({**script,"title":"changed"},speeches,"gemini_zephyr",bundle)
                with self.assertRaisesRegex(ValueError,"Preview does not match"):
                    ReviewedNarrator(script,speeches,"gemini_puck",bundle)
                (bundle/"speech-00.wav").write_bytes(b"changed")
                with self.assertRaisesRegex(ValueError,"integrity"):
                    ReviewedNarrator(script,speeches,"gemini_zephyr",bundle)

    def test_continuous_review_reuses_all_audio_samples(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp)
            script={"id":"teacher","title":"Teacher promo"}
            lines=[("Hello teacher.","hook"),("Practice at home.","explain"),("Visit today.","closing")]
            bundle=root/"bundle"
            create_continuous_bundle(script,lines,"gemini_puck",bundle,engine=Fake())
            r=ReviewedNarrator(script,lines,"gemini_puck",bundle)
            self.assertTrue(r.continuous)
            clips=[]
            for i,(text,_) in enumerate(lines):
                path=root/f"slice-{i}.wav";r.speak(text,path);clips.append(validate_wav(path))
            r.finish()
            self.assertEqual(b"".join(clips),validate_wav(bundle/"preview.wav"))
            with self.assertRaisesRegex(ValueError,"Preview does not match"):
                ReviewedNarrator(script,lines,"gemini_zephyr",bundle)

    def test_continuous_visual_timing_preserves_full_second_run(self):
        from types import SimpleNamespace
        # Simulate a 7-second narration for a 9-second run, with 6s of closing audio.
        scenes=[("intro","a",None,None,{}),("demo","b",None,"run1",{}),
                ("demo","c",None,"run2",{}),("outro","d",None,None,{})]
        narrator=SimpleNamespace(boundaries=[0,24000*15,24000*30,24000*37,24000*43])
        with patch("render.duration",return_value=9.0):
            planned=continuous_visual_durations(scenes,narrator)
        self.assertGreaterEqual(planned[2],9)
        self.assertGreaterEqual(planned[3],2.2)
        self.assertAlmostEqual(sum(planned),43,places=1)

    def test_action_first_every_frame_then_explanation(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp)
            still=root/"still.png";opening=root/"opening.png"
            Image.new("RGB",(1080,1920),(20,40,70)).save(still)
            opening_frame("Action first!",opening)
            # Moving, synthetic test pattern, only for validation, not a production asset.
            clip=root/"test.mp4";audio=root/"test.wav";out=root/"result.mp4"
            ffmpeg("-f","lavfi","-i","testsrc2=size=640x480:rate=30","-t","4","-c:v","libx264","-threads","2","-pix_fmt","yuv420p",clip)
            write_audio(audio)
            action_opening(still,opening,audio,out,4.0,clip)
            for name,seek in (("a",.1),("b",1.4),("c",3.8)):
                ffmpeg("-ss",str(seek),"-i",out,"-frames:v","1",root/f"{name}.png")
            a=Image.open(root/"a.png").convert("RGB")
            b=Image.open(root/"b.png").convert("RGB")
            c=Image.open(root/"c.png").convert("RGB")
            from PIL import ImageChops
            self.assertIsNotNone(ImageChops.difference(a.crop((24,380,1056,1540)),b.crop((24,380,1056,1540))).getbbox())
            self.assertGreater(sum(abs(x-y) for x,y in zip(a.getpixel((540,960)),(20,40,70))),15)
            self.assertLess(sum(abs(x-y) for x,y in zip(c.getpixel((540,960)),(20,40,70))),15)
            self.assertGreater(duration(out),3.9)


if __name__=="__main__":
    unittest.main()
