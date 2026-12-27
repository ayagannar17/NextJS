import json, os, joblib
import numpy as np
import pandas as pd
from fastapi import FastAPI
from pydantic import BaseModel

DOSSIER = os.path.dirname(os.path.abspath(__file__))
CHEMIN = os.path.join(DOSSIER, "modele_prix_voitures.joblib")
modele = joblib.load(CHEMIN)
with open(os.path.join(DOSSIER, "colonnes.json")) as f:
    info = json.load(f)
app = FastAPI()

class Voiture(BaseModel):
    marque: str
    modele: str
    annee: int
    kilometrage_km: float
    carburant: str
    boite_vitesses: str
    puissance_fiscale_cv: float
    cylindree_l: float

@app.get("/health")
def health():
    return {"ok": True}

@app.post("/predict")
def predict(v: Voiture):
    ligne = {c: np.nan for c in info["colonnes"]}
    ligne.update({c: 0 for c in info["colonnes"] if c.startswith("opt_")})
    age = max(2026 - v.annee, 0)
    ligne.update(v.model_dump())
    ligne.update({"age_annees": age, "km_par_an": v.kilometrage_km / max(age, 1)})
    entree = pd.DataFrame([ligne])[info["colonnes"]]
    entree[info["textuelles"]] = entree[info["textuelles"]].astype(object)
    prix = float(modele.predict(entree)[0])
    return {"prix_dt": round(prix), "type": type(modele).__name__, "fichier": CHEMIN}