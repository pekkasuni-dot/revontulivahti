"""scripts/camera_status_publish.py: kameratila Pagesiin vain tilan muuttuessa (vaihe 3, 2026-11-23)."""
import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "scripts"))
import camera_status_publish as cp  # noqa: E402

M = 60_000


def status(gen, **over):
    s = {"generated": gen, "staleThresholdMs": 30 * M, "cameras": {
        "levi": {"live": True, "broadcast": "live", "videoId": "a", "lastChecked": gen, "lastChanged": gen - 5 * M,
                 "hash": "h1", "isCustomThumbnail": False},
        "kiruna": {"type": "still", "lastChecked": gen, "imageChangedAt": gen - 3 * M, "offline": False, "placeholder": False}}}
    for k, v in over.items():
        cid, f = k.split("__")
        s["cameras"][cid][f] = v
    return s


class CameraPublishTest(unittest.TestCase):
    def test_only_timestamps_changed_no_publish(self):
        t0 = 1_800_000_000_000
        old, new = status(t0), status(t0 + 15 * M, levi__hash="h2")
        self.assertEqual(cp.decide(new, old, True)[0], False)

    def test_state_change_publishes(self):
        t0 = 1_800_000_000_000
        old = status(t0)
        self.assertTrue(cp.decide(status(t0 + 15 * M, levi__broadcast="none"), old, True)[0])
        self.assertTrue(cp.decide(status(t0 + 15 * M, levi__videoId="b"), old, True)[0])
        self.assertTrue(cp.decide(status(t0 + 15 * M, kiruna__offline=True), old, True)[0])
        # kuva pysähtyi: lastChanged yli 30 min vanha
        new = status(t0 + 15 * M); new["cameras"]["levi"]["lastChanged"] = t0 - 40 * M
        pub, why = cp.decide(new, old, True)
        self.assertTrue(pub); self.assertIn("levi", why)
        # kamera lisätty
        new = status(t0 + 15 * M); new["cameras"]["uusi"] = {"live": True}
        self.assertTrue(cp.decide(new, old, True)[0])

    def test_worker_down_keeps_pages_fresh(self):
        t0 = 1_800_000_000_000
        old = status(t0)
        self.assertFalse(cp.decide(status(t0 + 15 * M), old, False)[0])
        self.assertTrue(cp.decide(status(t0 + 30 * M), old, False)[0])

    def test_no_pages_copy(self):
        self.assertTrue(cp.decide(status(1), None, True)[0])
        self.assertFalse(cp.decide(None, status(1), True)[0])


if __name__ == "__main__":
    unittest.main()
