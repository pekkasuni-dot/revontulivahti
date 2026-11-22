"""YouTube Data API -lahetystila (scripts/youtube_api.py), valekayttaja ilman verkkoa.
Ajo: python3 -m unittest discover -s tests -p "test_*.py"   (vain stdlib)"""
import contextlib, io, os, sys, unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'scripts'))
import youtube_api as ya  # noqa: E402

CH = "UC" + "a" * 22
NOW = 1_800_000_000_000
H = 3600_000


def cam(cid, vid, title="Levi", ch=CH):
    return {"id": cid, "type": "youtube", "youtube": {"videoId": vid, "channelId": ch, "titleMatch": title}}


class Fake(ya.Client):
    def __init__(self, videos, uploads=(), live=(), fail=None):
        super().__init__("x")
        self.v, self.up, self.live, self.fail = videos, list(uploads), list(live), fail
        self.calls = []

    def get(self, method, params):
        self.calls.append(method)
        if self.fail == method:
            raise ya.ApiError(403, "quotaExceeded")
        if method == "videos":
            ids = params["id"].split(",")
            return {"items": [{"id": i, "snippet": {"liveBroadcastContent": self.v[i][0], "title": self.v[i][1],
                                                     "channelId": CH},
                               "status": {"embeddable": self.v[i][2] if len(self.v[i]) > 2 else True,
                                          "madeForKids": False}} for i in ids if i in self.v]}
        if method == "playlistItems":
            return {"items": [{"contentDetails": {"videoId": i}} for i in self.up]}
        if method == "search":
            return {"items": [{"id": {"videoId": i}} for i in self.live]}
        raise AssertionError(method)


def run(cams, prev, client, budget=None, now=NOW):
    budget = {} if budget is None else budget
    with contextlib.redirect_stderr(io.StringIO()):
        return ya.resolve_all(cams, prev, now, client, budget), budget


class ResolveTest(unittest.TestCase):
    def test_live_only_one_unit(self):
        c = Fake({"AAAAAAAAAAA": ("live", "Levi north")})
        r, _ = run([cam("levi", "AAAAAAAAAAA")], {}, c)
        self.assertEqual(r["levi"]["broadcast"], "live")
        self.assertEqual(c.calls, ["videos"])
        self.assertEqual(c.units, 1)

    def test_many_cameras_one_call(self):
        vids = {f"V{n:010d}": ("live", "Levi") for n in range(60)}
        cams = [cam(f"c{n}", f"V{n:010d}") for n in range(60)]
        c = Fake(vids)
        r, _ = run(cams, {}, c)
        self.assertEqual(c.calls, ["videos", "videos"])   # 50 + 10
        self.assertTrue(all(x["broadcast"] == "live" for x in r.values()))

    def test_new_broadcast_from_playlist(self):
        c = Fake({"OLDOLDOLD01": ("none", "Levi"), "NEWNEWNEW01": ("live", "Levi north"),
                  "OTHER000001": ("live", "Sodankyla")}, uploads=["OTHER000001", "NEWNEWNEW01"])
        prev = {"levi": {"videoId": "OLDOLDOLD01", "configVideoId": "OLDOLDOLD01", "broadcast": "live"}}
        r, b = run([cam("levi", "OLDOLDOLD01")], prev, c)
        self.assertEqual(r["levi"]["videoId"], "NEWNEWNEW01")
        self.assertEqual(r["levi"]["broadcast"], "live")
        self.assertNotIn("search", c.calls)
        self.assertEqual(b["search"], 0)

    def test_search_when_not_in_playlist_and_just_ended(self):
        c = Fake({"OLDOLDOLD01": ("none", "Levi"), "NEWNEWNEW01": ("live", "Levi north")},
                 uploads=[], live=["NEWNEWNEW01"])
        prev = {"levi": {"videoId": "OLDOLDOLD01", "configVideoId": "OLDOLDOLD01", "broadcast": "live"}}
        r, b = run([cam("levi", "OLDOLDOLD01")], prev, c)
        self.assertEqual(r["levi"]["videoId"], "NEWNEWNEW01")
        self.assertEqual(b["search"], 1)

    def test_offline_throttled(self):
        c = Fake({"OLDOLDOLD01": ("none", "Levi")})
        prev = {"levi": {"videoId": "OLDOLDOLD01", "configVideoId": "OLDOLDOLD01", "broadcast": "none",
                         "playlistAt": NOW - 10 * 60_000, "searchAt": NOW - 10 * 60_000}}
        r, b = run([cam("levi", "OLDOLDOLD01")], prev, c)
        self.assertEqual(r["levi"]["broadcast"], "none")
        self.assertEqual(c.calls, ["videos"])            # ei latauslistaa eika hakua
        # tunnin paasta latauslista ja haku
        c2 = Fake({"OLDOLDOLD01": ("none", "Levi")})
        prev["levi"]["playlistAt"] = NOW - H
        prev["levi"]["searchAt"] = NOW - H
        run([cam("levi", "OLDOLDOLD01")], prev, c2)
        self.assertEqual(c2.calls.count("playlistItems"), 1)
        self.assertEqual(c2.calls.count("search"), 1)

    def test_search_budget(self):
        c = Fake({"OLDOLDOLD01": ("none", "Levi")})
        prev = {"levi": {"videoId": "OLDOLDOLD01", "configVideoId": "OLDOLDOLD01", "broadcast": "live"}}
        budget = {"day": ya.pt_day(NOW), "search": ya.SEARCH_DAILY_MAX}
        r, _ = run([cam("levi", "OLDOLDOLD01")], prev, c, budget)
        self.assertNotIn("search", c.calls)
        self.assertIn("hakubudjetti", r["levi"]["resolveNote"])
        # uusi vuorokausi nollaa budjetin
        _, b2 = run([cam("levi", "OLDOLDOLD01")], prev, Fake({"OLDOLDOLD01": ("none", "Levi")}),
                    dict(budget), NOW + 24 * H)
        self.assertEqual(b2["search"], 1)

    def test_shared_channel_one_search(self):
        c = Fake({"A0000000001": ("none", "Levi"), "B0000000001": ("none", "Kilpis"),
                  "A0000000002": ("live", "Levi"), "B0000000002": ("live", "Kilpis")},
                 live=["A0000000002", "B0000000002"])
        prev = {k: {"videoId": v, "configVideoId": v, "broadcast": "live"}
                for k, v in (("levi", "A0000000001"), ("kilpis", "B0000000001"))}
        r, b = run([cam("levi", "A0000000001", "Levi"), cam("kilpis", "B0000000001", "Kilpis")], prev, c)
        self.assertEqual(r["levi"]["videoId"], "A0000000002")
        self.assertEqual(r["kilpis"]["videoId"], "B0000000002")
        self.assertEqual(b["search"], 1)

    def test_api_error_keeps_unknown(self):
        c = Fake({}, fail="videos")
        r, _ = run([cam("levi", "AAAAAAAAAAA")], {}, c)
        self.assertIsNone(r["levi"]["broadcast"])          # sovellus ei himmenna

    def test_deleted_video_and_embeddable(self):
        c = Fake({"EMB00000001": ("live", "Levi", False)})
        r, _ = run([cam("a", "GONE0000001"), cam("b", "EMB00000001")],
                   {"a": {"broadcast": "none", "playlistAt": NOW, "searchAt": NOW}}, c)
        self.assertEqual(r["a"]["broadcast"], "none")
        self.assertIn("poistettu", r["a"]["resolveNote"])
        self.assertIs(r["b"]["embeddable"], False)

    def test_manual_config_id_wins(self):
        c = Fake({"MANUAL00001": ("live", "Levi")})
        prev = {"levi": {"videoId": "RESOLVED001", "configVideoId": "OLDCONFIG01"}}
        r, _ = run([cam("levi", "MANUAL00001")], prev, c)
        self.assertEqual(r["levi"]["videoId"], "MANUAL00001")


class QuotaTest(unittest.TestCase):
    def test_search_hourly_three_channels_fit(self):
        """Haku tunnin valein: Starlapland, Holar ja Apukka (latauslista ei loyda,
        mitattu 21.11.) poissa koko vrk -> 72 hakua + paattymiset mahtuu 90:een."""
        self.assertEqual(ya.SEARCH_MIN_GAP_MS, H)
        self.assertLessEqual(3 * 24, ya.SEARCH_DAILY_MAX - 10)

    def test_daily_units_fit(self):
        """Pahin tapaus nykyisella tahdilla (paatos 55: 15 min = 96 ajoa/vrk):
        joka ajo videos.list (31 kameraa = 1 kutsu); kaikki 24 kanavaa poissa koko
        vuorokauden -> latauslista + sen videos.list kerran tunnissa / kanava."""
        runs, channels = 96, 24
        units = runs * 1 + channels * 24 * 2
        self.assertLess(units, 10_000)
        self.assertLessEqual(ya.SEARCH_DAILY_MAX, 100)


if __name__ == "__main__":
    unittest.main()
