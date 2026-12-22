# Preprocessing Techniques Used

The deployed Random Forest pipeline uses three main preprocessing stages:

## 1. Data Cleaning

- Invalid or missing target yield values are removed.
- Target yield is calculated as:

  \[
  Yield=\frac{Maize\ Production}{Cultivated\ Area}
  \]

- Records are matched using **State, District and Year**.
- Duplicate district-year records are rejected by the backend.

## 2. Handling Missing Values

The pipeline separates numerical and categorical features.

- **Numerical features:** Missing values are replaced with the median.
- **Categorical features—State and District:** Missing values are replaced with the most frequent value.

The implemented numerical imputation strategy is `SimpleImputer(strategy="median")`, while categorical imputation uses `SimpleImputer(strategy="most_frequent")`.

## 3. Numerical Scaling

Numerical weather variables are standardized using **StandardScaler**.

This transforms each numerical feature so that it has approximately:

- Mean equal to 0
- Standard deviation equal to 1

The 13 numerical variables include temperature, rainfall, humidity, wind, solar radiation and pressure.

Scaling helps maintain consistent feature scales, although Random Forest itself is less sensitive to scaling than models such as Ridge Regression.

## 4. Categorical Encoding

State and District are categorical variables, so they are converted into numeric form using **OneHotEncoder**.

- `handle_unknown="ignore"` allows the pipeline to process unseen districts or states without crashing.
- The encoder creates separate binary columns for each location category.

## 5. Combined Preprocessing

The project uses a scikit-learn `ColumnTransformer` to apply the correct transformations:

- Numerical pipeline: median imputation + standard scaling
- Categorical pipeline: most-frequent imputation + one-hot encoding
- Random Forest receives the combined transformed dataset

The complete structure is:

```text
State and District
        |
        v
Missing-value handling and one-hot encoding
        |
        v
Numerical missing-value handling and scaling
        |
        v
Random Forest Regressor
        |
        v
Predicted maize yield
```

## Important Point

The preprocessing is fitted separately during model validation to prevent data leakage. Median values, category encodings and scaling values are calculated using only the training portion of each fold.

## Short Viva Answer

> The project performs target calculation, missing-value handling, numerical standardization and categorical encoding. Numerical features are imputed using the median and standardized with StandardScaler. State and District are imputed using the most frequent category and converted using OneHotEncoder. These preprocessing steps are combined in a ColumnTransformer and then passed to Random Forest.
