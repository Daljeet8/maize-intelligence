"""FastAPI service for India district-level Kharif maize yield analytics."""

from functools import lru_cache
import json
import logging
import os
from pathlib import Path
from typing import Any, Dict, List

import joblib
import numpy as np
import pandas as pd
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, ConfigDict, Field

ARTIFACTS_DIR = Path(__file__).parent / "artifacts"
DATASET_FILE = "final_maize_dataset.csv"
PREDICTIONS_FILE = "best_model_predictions.csv"
ESTIMATED_FEATURES_FILE = "estimated_environmental_features_2023_2030.csv"
PREDICTED_YIELD_FILE = "predicted_maize_yield_2023_2030.csv"
FUTURE_PREDICTION_METADATA_FILE = "future_prediction_metadata.json"
EVALUATION_FILE = "model_evaluation.csv"
METADATA_FILE = "model_metadata.json"
MODEL_FILE = "maize_yield_pipeline.joblib"
REQUIRED_FEATURES = [
    "State",
    "District",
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
RECORD_KEYS = ["State", "District", "Year"]
EVALUATION_COLUMNS = ["Model", "Observations", "R2", "RMSE_t_ha", "MAE_t_ha"]

logger = logging.getLogger("maize_yield_api")
logging.basicConfig(level=os.getenv("LOG_LEVEL", "INFO"))

cors_origins = [
    origin.strip()
    for origin in os.getenv(
        "CORS_ORIGINS",
        "http://localhost:3000,http://127.0.0.1:3000",
    ).split(",")
    if origin.strip()
]

app = FastAPI(
    title="India District Maize Yield API",
    description="District-level Kharif maize yield analytics and trained-model inference.",
    version="2.0.0",
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


class PredictionInput(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, allow_inf_nan=False)

    State: str = Field(..., min_length=1, max_length=100)
    District: str = Field(..., min_length=1, max_length=100)
    Agricultural_Year: str = Field(..., min_length=1, max_length=20)
    T2M_Mean: float
    T2M_Max_Mean: float
    T2M_Min_Mean: float
    T2M_Max_Season_Max: float
    T2M_Min_Season_Min: float
    Dewpoint_Mean: float
    Humidity_Mean: float
    Rainfall_Total: float
    Rainfall_Daily_Mean: float
    Wind2m_Mean: float
    Wind10m_Mean: float
    Solar_Radiation_Mean: float
    Pressure_Mean: float


@app.get("/api/health")
def get_health() -> Dict[str, Any]:
    try:
        load_dataset()
        load_metadata()
        load_pipeline()
        return {
            "status": "healthy",
            "model": "Random Forest",
            "model_file": MODEL_FILE,
            "dataset_file": DATASET_FILE,
        }
    except HTTPException as exc:
        logger.error("Health check failed: %s", exc.detail)
        raise HTTPException(
            status_code=503,
            detail=f"Service unhealthy: {exc.detail}",
        ) from exc
    except Exception as exc:
        logger.exception("Unexpected health check failure")
        raise HTTPException(
            status_code=503,
            detail=f"Service unhealthy: {exc}",
        ) from exc


def _read_required_csv(filename: str, required_columns: List[str]) -> pd.DataFrame:
    path = ARTIFACTS_DIR / filename
    if not path.is_file():
        raise HTTPException(status_code=503, detail=f"Required artifact not found: {path}")
    frame = pd.read_csv(path)
    missing = sorted(set(required_columns).difference(frame.columns))
    if missing:
        raise HTTPException(
            status_code=500,
            detail=f"{filename} is missing required columns: {', '.join(missing)}.",
        )
    return frame


@lru_cache(maxsize=1)
def load_dataset() -> pd.DataFrame:
    frame = _read_required_csv(
        DATASET_FILE,
        RECORD_KEYS
        + [
            "Agricultural_Year",
            "Area_ha",
            "Production_tonnes",
            "Yield_t_ha",
        ]
        + REQUIRED_FEATURES,
    )
    if frame.duplicated(RECORD_KEYS).any():
        raise HTTPException(
            status_code=500,
            detail=f"{DATASET_FILE} contains duplicate State/District/Year records.",
        )
    return frame


@lru_cache(maxsize=1)
def load_metadata() -> Dict[str, Any]:
    path = ARTIFACTS_DIR / METADATA_FILE
    if not path.is_file():
        raise HTTPException(status_code=503, detail=f"Required artifact not found: {path}")
    with path.open(encoding="utf-8") as file:
        metadata = json.load(file)
    if metadata.get("features") != REQUIRED_FEATURES:
        raise HTTPException(
            status_code=500,
            detail="model_metadata.json feature list does not match the deployed model input schema.",
        )
    return metadata


@lru_cache(maxsize=1)
def load_pipeline():
    path = ARTIFACTS_DIR / MODEL_FILE
    if not path.is_file():
        raise HTTPException(status_code=503, detail=f"Trained model not found: {path}")
    try:
        pipeline = joblib.load(path)
    except Exception as exc:
        raise HTTPException(
            status_code=503,
            detail=f"Unable to load {MODEL_FILE}; check the scikit-learn version in requirements.txt: {exc}",
        ) from exc

    pipeline_features = list(getattr(pipeline, "feature_names_in_", []))
    metadata_features = load_metadata()["features"]
    if pipeline_features != metadata_features:
        raise HTTPException(
            status_code=500,
            detail="The trained pipeline feature order does not match model_metadata.json.",
        )
    return pipeline


def load_predictions() -> pd.DataFrame:
    path = ARTIFACTS_DIR / PREDICTIONS_FILE
    if not path.is_file():
        return pd.DataFrame(columns=RECORD_KEYS + ["Predicted_Yield_t_ha", "Residual_t_ha"])
    predictions = _read_required_csv(
        PREDICTIONS_FILE,
        RECORD_KEYS + ["Model", "Predicted_Yield_t_ha", "Residual_t_ha"],
    )
    predictions = predictions.loc[
        predictions["Model"].astype(str).eq("Random Forest"),
        RECORD_KEYS + ["Predicted_Yield_t_ha", "Residual_t_ha", "Fold"],
    ]
    if predictions.duplicated(RECORD_KEYS).any():
        raise HTTPException(
            status_code=500,
            detail=f"{PREDICTIONS_FILE} contains duplicate Random Forest district-year records.",
        )
    return predictions


def _json_records(frame: pd.DataFrame) -> List[Dict[str, Any]]:
    clean = frame.replace({np.nan: None})
    return clean.to_dict(orient="records")


@app.get("/api/overview")
def get_overview() -> Dict[str, Any]:
    dataset = load_dataset()
    metadata = load_metadata()
    valid_yield = dataset["Yield_t_ha"].dropna()
    district_count = int(dataset[["State", "District"]].drop_duplicates().shape[0])
    return {
        "dataset_name": DATASET_FILE,
        "project_name": metadata.get("project"),
        "crop": "Kharif maize",
        "total_states": int(dataset["State"].nunique()),
        "total_districts": district_count,
        "total_observations": int(len(valid_yield)),
        "year_min": int(dataset["Year"].min()),
        "year_max": int(dataset["Year"].max()),
        "study_period": (
            f"{dataset['Agricultural_Year'].min()} to "
            f"{dataset['Agricultural_Year'].max()}"
        ),
        "target_variable": metadata.get("target", "Yield_t_ha"),
        "target_unit": metadata.get("target_unit", "tonnes/hectare"),
        "validation_method": metadata.get("validation", "Not specified"),
        "states": sorted(dataset["State"].dropna().astype(str).unique().tolist()),
        "geographical_map_available": False,
    }


@app.get("/api/districts")
def get_districts(state: str | None = Query(default=None)) -> List[Dict[str, str]]:
    dataset = load_dataset()
    locations = dataset[["State", "District"]].drop_duplicates()
    if state:
        locations = locations[locations["State"].astype(str).str.casefold() == state.casefold()]
    return [
        {"State": str(row.State), "District": str(row.District)}
        for row in locations.sort_values(["State", "District"]).itertuples(index=False)
    ]


@app.get("/api/records")
def get_records(
    state: str | None = Query(default=None),
    district: str | None = Query(default=None),
    agricultural_year: str | None = Query(default=None),
) -> List[Dict[str, Any]]:
    dataset = load_dataset()
    if state:
        dataset = dataset[dataset["State"].astype(str).str.casefold() == state.casefold()]
    if district:
        dataset = dataset[dataset["District"].astype(str).str.casefold() == district.casefold()]
    if agricultural_year:
        dataset = dataset[dataset["Agricultural_Year"].astype(str) == agricultural_year]

    predictions = load_predictions()
    result = dataset.merge(predictions, on=RECORD_KEYS, how="left", validate="one_to_one")
    return _json_records(result)


@app.get("/api/model-performance")
def get_model_performance() -> Dict[str, Any]:
    evaluation = _read_required_csv(EVALUATION_FILE, EVALUATION_COLUMNS)
    rows = []
    for row in evaluation.to_dict(orient="records"):
        rows.append(
            {
                "model": str(row["Model"]),
                "r2": float(row["R2"]),
                "rmse": float(row["RMSE_t_ha"]),
                "mae": float(row["MAE_t_ha"]),
                "n_observations": int(row["Observations"]),
            }
        )
    rows.sort(key=lambda result: result["rmse"])
    for rank, row in enumerate(rows, start=1):
        row["rank"] = rank
    return {
        "models": rows,
        "best_model": rows[0]["model"] if rows else None,
        "evaluation_protocol": load_metadata().get("validation", "Not specified"),
        "chronological_validation_available": False,
    }


@app.get("/api/environmental-analysis")
def get_environmental_analysis() -> Dict[str, Any]:
    dataset = load_dataset()
    numeric_features = [
        feature
        for feature in load_metadata()["features"]
        if feature not in {"State", "District"} and pd.api.types.is_numeric_dtype(dataset[feature])
    ]
    correlation_columns = numeric_features + ["Yield_t_ha"]
    correlations = dataset[correlation_columns].corr(method="pearson").round(4)
    return {
        "features": numeric_features,
        "target": "Yield_t_ha",
        "correlation_matrix": {
            "features": correlation_columns,
            "values": correlations.values.tolist(),
        },
        "geographical_map_available": False,
    }


@app.get("/api/future-projections")
def get_future_projections(
    state: str | None = Query(default=None),
    district: str | None = Query(default=None),
    year: int | None = Query(default=None, ge=2023, le=2030),
) -> Dict[str, Any]:
    path = ARTIFACTS_DIR / PREDICTED_YIELD_FILE
    if not path.is_file():
        raise HTTPException(
            status_code=503,
            detail="Future projections have not been generated.",
        )

    projections = pd.read_csv(path)
    if state:
        projections = projections[
            projections["State"].astype(str).str.casefold().eq(state.casefold())
        ]
    if district:
        projections = projections[
            projections["District"].astype(str).str.casefold().eq(district.casefold())
        ]
    if year is not None:
        projections = projections[projections["Year"].eq(year)]

    metadata_path = ARTIFACTS_DIR / FUTURE_PREDICTION_METADATA_FILE
    metadata = {}
    if metadata_path.is_file():
        with metadata_path.open(encoding="utf-8") as file:
            metadata = json.load(file)

    return {
        "metadata": metadata,
        "projections": _json_records(projections),
    }


@app.get("/api/estimated-environment")
def get_estimated_environment(
    state: str | None = Query(default=None),
    district: str | None = Query(default=None),
    year: int | None = Query(default=None, ge=2023, le=2030),
) -> Dict[str, Any]:
    path = ARTIFACTS_DIR / ESTIMATED_FEATURES_FILE
    if not path.is_file():
        raise HTTPException(
            status_code=503,
            detail="Estimated environmental features have not been generated.",
        )

    estimates = pd.read_csv(path)
    if state:
        estimates = estimates[
            estimates["State"].astype(str).str.casefold().eq(state.casefold())
        ]
    if district:
        estimates = estimates[
            estimates["District"].astype(str).str.casefold().eq(district.casefold())
        ]
    if year is not None:
        estimates = estimates[estimates["Year"].eq(year)]

    metadata_path = ARTIFACTS_DIR / "environmental_estimation_metadata.json"
    metadata = {}
    if metadata_path.is_file():
        with metadata_path.open(encoding="utf-8") as file:
            metadata = json.load(file)

    return {
        "metadata": metadata,
        "features": _json_records(estimates),
    }


@app.post("/api/predict")
def predict_yield(payload: PredictionInput) -> Dict[str, Any]:
    dataset = load_dataset()
    match = dataset[
        dataset["State"].astype(str).str.casefold().eq(payload.State.casefold())
        & dataset["District"].astype(str).str.casefold().eq(payload.District.casefold())
        & dataset["Agricultural_Year"].astype(str).eq(payload.Agricultural_Year)
    ]
    if match.empty:
        raise HTTPException(
            status_code=404,
            detail=(
                f"No dataset record exists for {payload.District}, {payload.State}, "
                f"{payload.Agricultural_Year}."
            ),
        )

    canonical_state = str(match.iloc[0]["State"])
    canonical_district = str(match.iloc[0]["District"])
    features = pd.DataFrame(
        [
            {
                name: (
                    canonical_state
                    if name == "State"
                    else canonical_district
                    if name == "District"
                    else getattr(payload, name)
                )
                for name in REQUIRED_FEATURES
            }
        ],
        columns=REQUIRED_FEATURES,
    )
    try:
        predicted_yield = float(load_pipeline().predict(features)[0])
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Model inference failed: {exc}") from exc
    if not np.isfinite(predicted_yield):
        raise HTTPException(status_code=500, detail="Model returned a non-finite yield.")

    actual = float(match.iloc[0]["Yield_t_ha"])
    logger.info(
        "Prediction completed for %s, %s, %s: %.4f t/ha",
        canonical_district,
        canonical_state,
        payload.Agricultural_Year,
        predicted_yield,
    )
    return {
        "state": canonical_state,
        "district": canonical_district,
        "agricultural_year": payload.Agricultural_Year,
        "predicted_yield": round(predicted_yield, 4),
        "actual_yield": actual,
        "difference": round(predicted_yield - actual, 4),
        "unit": "t/ha",
        "model_used": "Random Forest",
        "inputs": features.iloc[0].to_dict(),
        "message": (
            "Prediction generated by the exported Random Forest pipeline. "
            "This is an estimate for a recorded study-period year, not a future forecast."
        ),
    }
