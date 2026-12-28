"""Regression test for Kokoro's legacy int32 speech-speed input."""
import unittest
from types import SimpleNamespace

import numpy as np

from narration import SpeechSpeedSession


class FakeSession:
    def __init__(self, expected):
        self.expected = expected
        self.inputs = None

    def get_inputs(self):
        return [SimpleNamespace(name="input_ids", type="tensor(int64)"),
                SimpleNamespace(name="style", type="tensor(float)"),
                SimpleNamespace(name="speed", type=self.expected)]

    def run(self, output_names, input_feed, *args, **kwargs):
        self.inputs = input_feed
        return [np.ones(10)]


class SpeechSpeedTest(unittest.TestCase):
    def test_legacy_input_ids_model_with_float_speed(self):
        raw = FakeSession("tensor(float)")
        session = SpeechSpeedSession(raw)
        tokens = np.array([[0, 15, 0]], dtype=np.int64)
        style = np.zeros((1, 256), dtype=np.float32)
        legacy = np.array([1], dtype=np.int32)
        feed = {"input_ids": tokens, "style": style, "speed": legacy}
        session.run(None, feed)
        self.assertEqual(raw.inputs["speed"].dtype, np.dtype(np.float32))
        np.testing.assert_equal(raw.inputs["speed"], [1.0])
        self.assertIs(raw.inputs["input_ids"], tokens)
        self.assertIs(raw.inputs["style"], style)
        self.assertEqual(feed["speed"].dtype, np.dtype(np.int32))

    def test_models_which_require_integer_speed(self):
        raw = FakeSession("tensor(int32)")
        SpeechSpeedSession(raw).run(None, {"speed": np.array([1.0], dtype=np.float32)})
        self.assertEqual(raw.inputs["speed"].dtype, np.dtype(np.int32))


if __name__ == "__main__":
    unittest.main()
