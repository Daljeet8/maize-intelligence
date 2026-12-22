"""Tests for FastAPI data loading and preserved pipeline inference."""

import unittest

import pandas as pd

try:
    from fastapi.testclient import TestClient
    from pydantic import ValidationError
except ImportError as exc:
    raise SystemExit(f"Missing test dependency: {exc}") from exc

from main import (
    REQUIRED_FEATURES,
    app,
    load_dataset,
    load_pipeline,
    predict_yield,
    PredictionInput,
)


class MaizeApiTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(app)

    def test_health_endpoint(self):
        response = self.client.get("/api/health")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["status"], "healthy")

    def test_overview_and_records(self):
        overview = self.client.get("/api/overview")
        records = self.client.get("/api/records")
        self.assertEqual(overview.status_code, 200)
        self.assertEqual(records.status_code, 200)
        self.assertEqual(records.json()[0]["State"], "Andhra Pradesh")
        self.assertEqual(len(records.json()), 3289)

    def test_future_projection_endpoints(self):
        projections = self.client.get("/api/future-projections")
        estimated = self.client.get("/api/estimated-environment")
        self.assertEqual(projections.status_code, 200)
        self.assertEqual(estimated.status_code, 200)
        body = projections.json()
        self.assertEqual(len(body["projections"]), 2392)
        self.assertNotIn("Punjab", [row["State"] for row in body["projections"]])
        self.assertTrue(body["metadata"]["actual_yields_not_available"])

    def test_direct_pipeline_matches_api_result(self):
        dataset = load_dataset()
        row = dataset.iloc[0]
        payload = PredictionInput(
            State=row["State"],
            District=row["District"],
            Agricultural_Year=row["Agricultural_Year"],
            **{name: float(row[name]) for name in REQUIRED_FEATURES if name not in {"State", "District"}},
        )

        features = pd.DataFrame(
            [
                {
                    name: (
                        row["State"]
                        if name == "State"
                        else row["District"]
                        if name == "District"
                        else float(row[name])
                    )
                    for name in REQUIRED_FEATURES
                }
            ],
            columns=REQUIRED_FEATURES,
        )
        direct_prediction = float(load_pipeline().predict(features)[0])
        api_result = predict_yield(payload)

        self.assertAlmostEqual(api_result["predicted_yield"], round(direct_prediction, 4), places=4)

    def test_non_finite_weather_is_rejected(self):
        with self.assertRaises(ValidationError):
            PredictionInput(
                State="Andhra Pradesh",
                District="Anantapur",
                Agricultural_Year="2012-13",
                T2M_Mean=float("inf"),
                T2M_Max_Mean=30,
                T2M_Min_Mean=20,
                T2M_Max_Season_Max=35,
                T2M_Min_Season_Min=15,
                Dewpoint_Mean=18,
                Humidity_Mean=70,
                Rainfall_Total=500,
                Rainfall_Daily_Mean=5,
                Wind2m_Mean=2,
                Wind10m_Mean=3,
                Solar_Radiation_Mean=20,
                Pressure_Mean=100,
            )


if __name__ == "__main__":
    unittest.main()
