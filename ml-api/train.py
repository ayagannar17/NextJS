import glob, json, os
import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer, TransformedTargetRegressor
from sklearn.ensemble import VotingRegressor
from sklearn.impute import SimpleImputer
from sklearn.linear_model import Ridge
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from sklearn.svm import SVR
from xgboost import XGBRegressor

os.chdir(os.path.dirname(os.path.abspath(__file__)))
df = pd.read_csv(glob.glob("voitures_tunisie_2026*.csv")[0])

# Même nettoyage que dans Colab
bornes = {"prix_tnd": (5000, 250000), "annee": (1980, 2026), "kilometrage_km": (0, 500000),
          "puissance_fiscale_cv": (3, 40), "cylindree_l": (0.6, 7)}
df = df[df["prix_tnd"].between(5000, 250000)].copy()
for c, (mini, maxi) in bornes.items():
    df.loc[~df[c].between(mini, maxi), c] = np.nan
df = df.drop(columns=["id", "source", "id_origine", "date_publication", "annee_publication"])
df = df.drop_duplicates().reset_index(drop=True)

train, test = train_test_split(df, test_size=0.20, random_state=42)
X_train, y_train = train.drop(columns="prix_tnd"), train["prix_tnd"]
textuelles = X_train.select_dtypes(exclude="number").columns.tolist()
numeriques = X_train.select_dtypes(include="number").columns.tolist()

preparation = ColumnTransformer([
    ("num", Pipeline([("vide", SimpleImputer(strategy="median")),
                      ("echelle", StandardScaler())]), numeriques),
    ("cat", Pipeline([("vide", SimpleImputer(strategy="constant", fill_value="Inconnu")),
                      ("code", OneHotEncoder(handle_unknown="infrequent_if_exist",
                                             min_frequency=5))]), textuelles),
])
vote = VotingRegressor([
    ("Ridge", Ridge(alpha=3)),
    ("XGBoost", XGBRegressor(n_estimators=600, learning_rate=0.03, max_depth=4,
                             min_child_weight=5, subsample=0.8, colsample_bytree=0.7,
                             reg_lambda=3, random_state=42)),
    ("SVR", SVR(C=1, gamma="scale", epsilon=0.1)),
])
modele = TransformedTargetRegressor(
    Pipeline([("preparation", preparation), ("modele", vote)]),
    func=np.log, inverse_func=np.exp)
modele.fit(X_train, y_train)

joblib.dump(modele, "modele_prix_voitures.joblib")
with open("colonnes.json", "w") as f:
    json.dump({"colonnes": X_train.columns.tolist(), "textuelles": textuelles}, f)
print("Modèle créé avec succès")