"""Generate transparent 2023-2030 environmental estimates and model projections.

This module does not retrain or replace the exported pipeline. It uses district
historical feature averages and trends only, and labels all generated values.
"""

from __future__ import annotations

import json
from pathlib import Path

import joblib
import numpy as np
import pandas as pd


ARTIFACTS_DIR = Path(__file__).parent / "artifacts"
DATASET_FILE = ARTIFACTS_DIR / "final_maize_dataset.csv"
MODEL_FILE = ARTIFACTS_DIR / "maize_yield_pipeline.joblib"
METADATA_FILE = ARTIFACTS_DIR / "model_metadata.json"

ESTIMATED_FEATURES_FILE = ARTIFACTS_DIR / "estimated_environmental_features_2023_2030.csv"
PREDICTED_YIELD_FILE = ARTIFACTS_DIR / "predicted_maize_yield_2023_2030.csv"
ESTIMATED_FEATURES_2024_FILE = ARTIFACTS_DIR / "estimated_environmental_features_2024_2030.csv"
PREDICTED_YIELD_2024_FILE = ARTIFACTS_DIR / "predicted_maize_yield_2024_2030.csv"
ENVIRONMENT_METADATA_FILE = ARTIFACTS_DIR / "environmental_estimation_metadata.json"
PREDICTION_METADATA_FILE = ARTIFACTS_DIR / "future_prediction_metadata.json"

NUMERIC_FEATURES = [
    "T2M_Mean",
    "T2M_Max_Mean",
    "T2M_Min_Mean",
    "T2M_Max_Season_Max",
    "T2M_Min_Season_Min",
    "Dewpoint_Mean",
    "Humidity_Mean",
    "Rainfall_Total",
    "Rainfall_Daily_Mean",
    "Wind2m_Mean",
    "Wind10m_Mean",
    "Solar_Radiation_Mean",
    "Pressure_Mean",
]
FUTURE_YEARS = list(range(2023, 2031))


def linear_trend_forecast(values: pd.Series, year: int) -> float:
    frame = values.dropna()
    if len(frame) < 2:
        return float(frame.iloc[-1]) if len(frame) else float("nan")
    index = np.arange(len(frame), dtype=float)
    slope, intercept = np.polyfit(index, frame.astype(float).to_numpy(), 1)
    historical_year_count = len(frame)
    return float(intercept + slope * (historical_year_count - 1 + (year - 2022)))


def estimate_feature(rows: pd.DataFrame, feature: str, year: int) -> float:
    historical = rows.sort_values("Year")[feature].dropna()
    if historical.empty:
        raise ValueError(f"No historical values available for {feature}")

    recent = historical.tail(5)
    recent_mean = float(recent.mean())
    trend_value = linear_trend_forecast(historical, year)

    # 2023-2026 are imputed/forecast estimates; 2027-2030 also use this baseline
    # but are shown separately as scenario-based projections.
    blend = 0.60 * recent_mean + 0.40 * trend_value
    return float(
        np.clip(
            blend,
            float(historical.min()),
            float(historical.max()),
        )
    )


def generate():
    dataset = pd.read_csv(DATASET_FILE)
    metadata = json.loads(METADATA_FILE.read_text(encoding="utf-8"))
    pipeline = joblib.load(MODEL_FILE)

    if list(metadata["features"]) != [
        "State",
        "District",
        *NUMERIC_FEATURES,
    ]:
        raise ValueError("model_metadata.json does not match the future projection feature schema")

    locations = dataset[["State", "District"]].drop_duplicates()
    feature_rows = []
    predictions = []
    baseline_inputs = []
    dry_inputs = []
    wet_inputs = []
    dry_prediction_indexes = []
    wet_prediction_indexes = []

    for location in locations.itertuples(index=False):
        state = str(location.State)
        district = str(location.District)
        district_rows = dataset[
            (dataset["State"].astype(str) == state)
            & (dataset["District"].astype(str) == district)
        ].sort_values("Year")

        for year in FUTURE_YEARS:
            estimated = {
                "State": state,
                "District": district,
                "Year": year,
                "Agricultural_Year": f"{year}-{str(year + 1)[-2:]}",
                "Estimate_Type": (
                    "Environment Imputed or Forecast"
                    if year <= 2026
                    else "Scenario-Based Future Projection"
                ),
            }
            for feature in NUMERIC_FEATURES:
                estimated[feature] = estimate_feature(district_rows, feature, year)

            feature_rows.append(estimated)

            baseline_inputs.append([
                estimated["State"],
                estimated["District"],
                *[estimated[feature] for feature in NUMERIC_FEATURES],
            ])

            rainfall = estimated["Rainfall_Total"]
            rainfall_std = float(district_rows["Rainfall_Total"].dropna().std() or 0.0)
            dry_rainfall = float(max(rainfall - 0.5 * rainfall_std, 0.0))
            wet_rainfall = float(rainfall + 0.5 * rainfall_std)

            predictions.append({
                "State": state,
                "District": district,
                "Year": year,
                "Agricultural_Year": estimated["Agricultural_Year"],
                "Output_Type": (
                    "Estimated Yield – Environmental Inputs Imputed or Forecast"
                    if year <= 2026
                    else "Future Yield Projection – Scenario Based"
                ),
                "Baseline_Predicted_Yield_t_ha": 0.0,
                "Dry_Scenario_Predicted_Yield_t_ha": 0.0,
                "Wet_Scenario_Predicted_Yield_t_ha": 0.0,
                "Unit": "t/ha",
                "Model_Used": "Random Forest",
                "Actual_Yield_Available": False,
                "Accuracy_Metrics_Available": False,
                "Training_Data_Cutoff": int(dataset["Year"].max()),
            })
            prediction_index = len(predictions) - 1
            if year >= 2027:
                dry_features = estimated.copy()
                dry_features["Rainfall_Total"] = dry_rainfall
                dry_inputs.append([
                    dry_features["State"],
                    dry_features["District"],
                    *[dry_features[feature] for feature in NUMERIC_FEATURES],
                ])
                dry_prediction_indexes.append(prediction_index)

                wet_features = estimated.copy()
                wet_features["Rainfall_Total"] = wet_rainfall
                wet_inputs.append([
                    wet_features["State"],
                    wet_features["District"],
                    *[wet_features[feature] for feature in NUMERIC_FEATURES],
                ])
                wet_prediction_indexes.append(prediction_index)

    columns = ["State", "District", *NUMERIC_FEATURES]
    baseline_frame = pd.DataFrame(baseline_inputs, columns=columns)
    baseline_values = pipeline.predict(baseline_frame)
    dry_values = (
        pipeline.predict(pd.DataFrame(dry_inputs, columns=columns))
        if dry_inputs
        else np.array([])
    )
    wet_values = (
        pipeline.predict(pd.DataFrame(wet_inputs, columns=columns))
        if wet_inputs
        else np.array([])
    )

    for prediction_index, yield_value in enumerate(baseline_values):
        predictions[prediction_index]["Baseline_Predicted_Yield_t_ha"] = round(
            float(yield_value),
            4,
        )
        predictions[prediction_index]["Dry_Scenario_Predicted_Yield_t_ha"] = round(
            float(yield_value),
            4,
        )
        predictions[prediction_index]["Wet_Scenario_Predicted_Yield_t_ha"] = round(
            float(yield_value),
            4,
        )

    for prediction_index, yield_value in zip(dry_prediction_indexes, dry_values):
        predictions[prediction_index]["Dry_Scenario_Predicted_Yield_t_ha"] = round(
            float(yield_value),
            4,
        )
    for prediction_index, yield_value in zip(wet_prediction_indexes, wet_values):
        predictions[prediction_index]["Wet_Scenario_Predicted_Yield_t_ha"] = round(
            float(yield_value),
            4,
        )

    pd.DataFrame(feature_rows).to_csv(ESTIMATED_FEATURES_FILE, index=False)
    pd.DataFrame(predictions).to_csv(PREDICTED_YIELD_FILE, index=False)
    pd.DataFrame(feature_rows).query("Year >= 2024").to_csv(
        ESTIMATED_FEATURES_2024_FILE,
        index=False,
    )
    pd.DataFrame(predictions).query("Year >= 2024").to_csv(
        PREDICTED_YIELD_2024_FILE,
        index=False,
    )

    ENVIRONMENT_METADATA_FILE.write_text(
        json.dumps({
            "status": "Scenario and historical-estimate based",
            "scope": "Existing 10-state India dataset; Punjab excluded",
            "historical_training_data": "2012-2022",
            "generated_years": FUTURE_YEARS,
            "features": ["State", "District", *NUMERIC_FEATURES],
            "method": (
                "Per district and feature: 60% historical trailing-5-year mean "
                "plus 40% linear-trend forecast, clipped to that district's "
                "observed 2012-2022 feature range."
            ),
            "not_claimed": (
                "These are not observed weather values. No rainfall, temperature, "
                "humidity or yield observations are fabricated as measurements."
            ),
            "assumptions": [
                "Recent district climatology approximates the future baseline.",
                "Past district linear feature trends continue through 2030.",
                "Forecast values remain within observed 2012-2022 district ranges.",
                "2027-2030 scenarios vary only seasonal rainfall by ±0.5 standard deviations.",
            ],
            "excluded_states": ["Punjab"],
        }, indent=2, ensure_ascii=False),
        encoding="utf-8",
    )

    PREDICTION_METADATA_FILE.write_text(
        json.dumps({
            "status": "Future estimates; not accuracy-tested",
            "scope": "Existing 10-state India dataset; Punjab excluded",
            "pipeline_preserved": True,
            "model": "Random Forest",
            "training_or_historical_cutoff": int(dataset["Year"].max()),
            "generated_years": FUTURE_YEARS,
            "year_labels": {
                "2023": "Estimated Yield – Environmental Inputs Imputed or Forecast",
                "2024": "Estimated Yield – Environmental Inputs Imputed or Forecast",
                "2025": "Estimated Yield – Environmental Inputs Imputed or Forecast",
                "2026": "Estimated Yield – Environmental Inputs Imputed or Forecast",
                "2027": "Future Yield Projection – Scenario Based",
                "2028": "Future Yield Projection – Scenario Based",
                "2029": "Future Yield Projection – Scenario Based",
                "2030": "Future Yield Projection – Scenario Based",
            },
            "metrics_not_calculated": [
                "R2",
                "RMSE",
                "MAE",
                "Accuracy",
            ],
            "target_unit": "tonnes/hectare",
            "baseline_method": "Existing pipeline applied to estimated environmental features.",
            "dry_wet_scenarios": (
                "Seasonal rainfall ±0.5 district historical standard deviations "
                "with all other feature values held at baseline."
            ),
            "actual_yields_not_available": True,
        }, indent=2, ensure_ascii=False),
        encoding="utf-8",
    )

    print(
        f"Generated {len(feature_rows)} estimated feature rows and "
        f"{len(predictions)} yield rows for {len(locations)} districts."
    )


if __name__ == "__main__":
    generate()
