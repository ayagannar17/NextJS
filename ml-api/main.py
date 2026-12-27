import json
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field


BASE_DIR = Path(__file__).resolve().parent
MODEL_PATH = BASE_DIR / "modele_prix_voitures.joblib"
COLUMNS_PATH = BASE_DIR / "colonnes.json"

with COLUMNS_PATH.open("r", encoding="utf-8") as columns_file:
    COLUMN_CONFIG = json.load(columns_file)

COLUMNS = COLUMN_CONFIG["colonnes"]
TEXT_COLUMNS = set(COLUMN_CONFIG["textuelles"])

model = joblib.load(MODEL_PATH)
app = FastAPI(title="API estimation automobile Tunisie")


class PredictionInput(BaseModel):
    marque: str = Field(min_length=1, max_length=50)
    modele: str = Field(min_length=1, max_length=100)
    annee: int = Field(ge=1980, le=2026)
    kilometrage_km: int = Field(ge=0, le=500_000)
    carburant: str = Field(min_length=1, max_length=50)
    boite_vitesses: str = Field(min_length=1, max_length=50)
    puissance_fiscale_cv: float = Field(ge=3, le=40)
    cylindree_l: float = Field(ge=0.6, le=7)


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/predict")
def predict(payload: PredictionInput):
    age_annees = max(2026 - payload.annee, 0)
    km_par_an = payload.kilometrage_km / max(age_annees, 1)

    values = {column: np.nan for column in COLUMNS}

    values.update(
        {
            "marque": payload.marque,
            "modele": payload.modele,
            "annee": payload.annee,
            "kilometrage_km": payload.kilometrage_km,
            "carburant": payload.carburant,
            "boite_vitesses": payload.boite_vitesses,
            "puissance_fiscale_cv": payload.puissance_fiscale_cv,
            "cylindree_l": payload.cylindree_l,
            "age_annees": age_annees,
            "km_par_an": km_par_an,
        }
    )

    for column in COLUMNS:
        if column.startswith("opt_"):
            values[column] = 0

    frame = pd.DataFrame([[values[column] for column in COLUMNS]], columns=COLUMNS)

    for column in TEXT_COLUMNS:
        if column in frame.columns:
            frame[column] = frame[column].astype("object")

    try:
        prediction = model.predict(frame)
        prix_dt = int(round(float(prediction[0])))
    except Exception as error:
        raise HTTPException(
            status_code=422,
            detail=f"Données invalides pour le modèle : {error}",
        ) from error

    if prix_dt <= 0:
        raise HTTPException(
            status_code=422,
            detail="Le modèle a renvoyé un prix invalide.",
        )

    return {"prix_dt": prix_dt}
