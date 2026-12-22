# India District Kharif Maize Yield API

The backend reads the finalized exports from `backend/artifacts/`:

- `final_maize_dataset.csv` — actual district-level production, yield, and NASA POWER features.
- `best_model_predictions.csv` — Random Forest GroupKFold out-of-fold predictions.
- `model_evaluation.csv` — evaluation metrics for four model families.
- `model_metadata.json` — project, target, validation protocol, and feature list.
- `maize_yield_pipeline.joblib` — trained Random Forest production pipeline.

The deployed pipeline requires the exact 15 columns listed in `model_metadata.json`:
`State`, `District`, `T2M_Mean`, `T2M_Max_Mean`, `T2M_Min_Mean`,
`T2M_Max_Season_Max`, `T2M_Min_Season_Min`, `Dewpoint_Mean`, `Humidity_Mean`,
`Rainfall_Total`, `Rainfall_Daily_Mean`, `Wind2m_Mean`, `Wind10m_Mean`,
`Solar_Radiation_Mean`, and `Pressure_Mean`.

The API verifies that the metadata feature order matches `feature_names_in_` on
the serialized pipeline before inference. It loads the pipeline once per
backend process. The evaluation CSV and prediction CSV describe
GroupKFold-by-State-District validation. The supplied files do not include
separate chronological 2012–2019 train / 2020–2022 test metrics.

## Run locally

From the project root, install the frontend dependencies and configure its API
URL in `.env.local`:

```env
VITE_API_BASE_URL=http://localhost:8000
```

In one terminal:

```powershell
cd backend
py -3.10 -m pip install -r requirements.txt
py -3.10 -m uvicorn main:app --host 127.0.0.1 --port 8000
```

In another terminal:

```powershell
npm install
npm run dev
```

The frontend expects the API at `http://localhost:8000` by default. Available
routes include `/api/overview`, `/api/districts`, `/api/records`,
`/api/model-performance`, `/api/environmental-analysis`, and `/api/predict`.

The prediction endpoint accepts the exact model inputs plus the selected
state, district, and agricultural year. The year identifies a recorded
study-period observation; predictions should not be presented as future
forecasts. State/district boundary GeoJSON was not supplied, so the interface
shows dataset-backed geographic coverage summaries instead of drawing invented
boundaries.
