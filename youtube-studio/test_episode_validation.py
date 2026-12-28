import json
import unittest
from pathlib import Path

from episode_validation import validate_episode, parse_custom

BASE = json.loads(Path(__file__).with_name("episodes.json").read_text())[0]


class EpisodeValidationTests(unittest.TestCase):
    def test_existing_and_custom(self):
        for example in json.loads(Path(__file__).with_name("episodes.json").read_text()):
            self.assertEqual(parse_custom(json.dumps(example))["id"], example["id"])
        custom = dict(BASE, id="square-flight", commands=[
            "drone.takeoff()", "for i in range(4):",
            '    drone.move_forward(1, "m", 0.5)', "    drone.turn_right(90)",
            "drone.land()"])
        self.assertEqual(validate_episode(custom)["commands"], custom["commands"])

    def test_dangerous_or_invalid_content(self):
        for changed in [
            dict(id="../wrong"), dict(hash="https://example.com/"), dict(title=""),
            dict(commands=["import os", "drone.takeoff()", "drone.land()"]),
            dict(commands=["drone.takeoff()", "__import__('os')", "drone.land()"]),
            dict(commands=["drone.takeoff()", "for i in range(100):", "    drone.hover(1)", "drone.land()"]),
            dict(commands=["drone.takeoff()"]),
        ]:
            with self.subTest(changed=changed), self.assertRaises((ValueError, TypeError)):
                validate_episode(dict(BASE, **changed))

    def test_approval_payload_is_not_code_injection(self):
        self.assertEqual(parse_custom(json.dumps(dict(BASE, title="Dollar $ and 'quotes'")) )["title"], "Dollar $ and 'quotes'")


if __name__ == "__main__":
    unittest.main()
