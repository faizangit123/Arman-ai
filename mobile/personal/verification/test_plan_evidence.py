import unittest
from verification.plan_evidence import PlanCard

CARD = ["Travel and weather · 2030-05-04", "Phone · SmolLM2 360M · forecast · rail",
        "Pune → New Delhi", "Open-Meteo · GeoNames · Asia/Kolkata\n0 mm forecast · checked 2030-05-03 12:00:00 UTC\n"
        "https://api.open-meteo.com/v1/forecast?latitude=28.6&longitude=77.2&daily=rain_sum,showers_sum&timezone=auto&forecast_days=3",
        "Review train search", "Refresh plan", "Forget active plan"]


class TestPlan(unittest.TestCase):
    def test_scoped_observation(self):
        card = PlanCard.read(CARD, "New Delhi", 0, 2100000000)
        self.assertEqual(card.engine, "SmolLM2 360M")
        self.assertEqual(card.tools, {"forecast", "rail"})
        self.assertIsNotNone(card.checked)
        self.assertFalse(card.offline)
        self.assertIsNone(PlanCard.read(CARD, "Mumbai", 0, 2100000000))
        self.assertIsNone(PlanCard.read(CARD, "New Delhi", card.checked + 1, 2100000000))

    def test_ambiguous_offline_untrusted_and_mixed_history(self):
        pending = "No current forecast. Refresh when connected."
        def parse(rows):
            return PlanCard.read(rows, "New Delhi", 0, 2100000000)
        self.assertTrue(parse(CARD[:3] + [pending] + CARD[4:]).offline)
        self.assertTrue(parse(CARD[:3] + ["1. Illinois", "2. Delhi"] + CARD[4:]).ambiguous)
        self.assertIsNone(parse(CARD[:3] + [pending] + CARD[3:]))
        self.assertIsNone(parse(CARD + CARD))
        self.assertIsNone(parse([row.replace("api.open-meteo.com", "api.example.org") for row in CARD]))
        self.assertIsNone(parse([row.replace("longitude=77.2", "longitude=nan") for row in CARD]))
        self.assertIsNone(parse(["Stop plan"] + CARD))


class TestTripCorrection(unittest.TestCase):
    def test_same_process_fresh_target_and_coordinate_continuity(self):
        from unittest.mock import patch
        import verify_trip_memory as cli
        initial = PlanCard.read(CARD,'New Delhi',0,2100000000)
        self.assertNotIn('28.6',repr(initial))
        def stage(city, when, lat):
            return [row.replace('New Delhi',city).replace('12:00:00',when).replace('28.6',lat) for row in CARD]
        second = stage('नया शहर','12:00:02','21.5')
        third = stage('नया शहर','12:00:04','21.5')
        def run(mid=second,last=third,pid=20):
            with patch.object(cli,'foreground_labels',side_effect=[(20,CARD),(20,mid),(pid,last)]):
                return cli.observe_trip('adb','fixture','New Delhi','नया शहर',lambda _:None,
                                        iter(initial.checked+i for i in [0,1,2,3,4,5]).__next__)
        result = run()
        self.assertEqual(result['fresh_checked_cards'],3)
        self.assertEqual(result['spoken_delivery'],'unverified')
        for word in ['New Delhi','नया शहर','28.6','21.5','fixture']:
            self.assertNotIn(word,str(result))
        self.assertIsNone(run(pid=21))
        self.assertIsNone(run(last=second))
        self.assertIsNone(run(mid=stage('नया शहर','12:00:02','28.6')))
        self.assertIsNone(run(last=stage('New Delhi','12:00:04','28.6')))
        self.assertIsNone(run(last=stage('नया शहर','12:00:04','28.6')))
        self.assertIsNone(run(last=[r.replace(' · rail',' · rail · umbrella') for r in third]))
        with self.assertRaises(ValueError):
            cli.observe_trip('unused','unused','Pune','pune')
