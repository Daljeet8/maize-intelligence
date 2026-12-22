# India District-Wise Kharif Maize Yield Prediction

Research dashboard for district-level Kharif maize yield analysis across the
states and districts included in the finalized dataset. The frontend is React,
TypeScript, and Vite; the API is FastAPI and loads the supplied scikit-learn
pipeline for prediction.

## Requirements

- Node.js and npm
- Python 3.10 (the exported pipeline uses scikit-learn 1.6.1)
- The project exports in `backend/artifacts/`

## Run the backend

```powershell
cd backend
py -3.10 -m pip install -r requirements.txt
py -3.10 -m uvicorn main:app --host 127.0.0.1 --port 8000
```

## Run the frontend

Set `VITE_API_BASE_URL=http://localhost:8000` in `.env.local` (optional; this
is the default), then run:

```powershell
npm install
npm run dev
```

Open the Vite URL shown in the terminal. The dashboard loads its production
dataset and evaluation metrics from the API; it does not silently substitute
demo records if the backend is unavailable.

## Exported data and model

- `final_maize_dataset.csv` contains the district-year target
  `Yield_t_ha = Production_tonnes / Area_ha` and the exported weather inputs.
- `best_model_predictions.csv` contains Random Forest out-of-fold predictions
  from GroupKFold validation by State-District. These are historical validation
  outputs, not future forecasts.
- `model_evaluation.csv` contains GroupKFold metrics for Random Forest,
  Gradient Boosting, Extra Trees, and Ridge.
- `model_metadata.json` and `maize_yield_pipeline.joblib` agree on the exact
  15-feature production inference schema. The production pipeline is Random
  Forest.

The supplied exports do not contain a separate chronological
2012–2019-training / 2020–2022-testing evaluation or district/state boundary
GeoJSON. The UI explicitly identifies these limitations and does not invent
map boundaries or chronological metrics.

## Generate 2023–2030 non-Punjab estimates

The supplied historical dataset ends in 2022 and contains no Punjab records.
To generate transparent estimates for 2023–2030 across the existing 299 India
districts, run:

```powershell
cd backend
py -3.10 future_projection.py
```

This preserves the existing Random Forest pipeline and does not retrain it.
The script records the district-specific historical mean/trend method and
creates:

- `backend/artifacts/estimated_environmental_features_2023_2030.csv`
- `backend/artifacts/predicted_maize_yield_2023_2030.csv`
- `backend/artifacts/environmental_estimation_metadata.json`
- `backend/artifacts/future_prediction_metadata.json`

2023–2026 rows are environmental-input estimates. 2027–2030 rows are
scenario-based projections. They are not observed yields and no R², RMSE or MAE
values are calculated for them.

For detailed API and artifact notes, see
[`backend/COLAB_EXPORT_GUIDE.md`](./backend/COLAB_EXPORT_GUIDE.md).
