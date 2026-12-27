
import { NextResponse } from "next/server";

export const runtime = "nodejs";

type EstimationInput = {
  marque: string;
  modele: string;
  annee: number;
  kilometrage_km: number;
  carburant: string;
  boite_vitesses: string;
  puissance_fiscale_cv: number;
  cylindree_l: number;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function parseEstimationInput(value: unknown): EstimationInput | null {
  if (!isRecord(value)) return null;

  const marque = typeof value.marque === "string" ? value.marque.trim() : "";
  const modele = typeof value.modele === "string" ? value.modele.trim() : "";
  const carburant = typeof value.carburant === "string" ? value.carburant.trim() : "";
  const boiteVitesses =
    typeof value.boite_vitesses === "string"
      ? value.boite_vitesses.trim()
      : "";

  const annee = Number(value.annee);
  const kilometrageKm = Number(value.kilometrage_km);
  const puissanceFiscaleCv = Number(value.puissance_fiscale_cv);
  const cylindreeL = Number(value.cylindree_l);

  if (
    marque.length < 2 ||
    marque.length > 50 ||
    modele.length < 1 ||
    modele.length > 100 ||
    !Number.isInteger(annee) ||
    annee < 1980 ||
    annee > 2026 ||
    !Number.isInteger(kilometrageKm) ||
    kilometrageKm < 0 ||
    kilometrageKm > 500000 ||
    carburant.length < 1 ||
    carburant.length > 50 ||
    boiteVitesses.length < 1 ||
    boiteVitesses.length > 50 ||
    !Number.isFinite(puissanceFiscaleCv) ||
    puissanceFiscaleCv < 3 ||
    puissanceFiscaleCv > 40 ||
    !Number.isFinite(cylindreeL) ||
    cylindreeL < 0.6 ||
    cylindreeL > 7
  ) {
    return null;
  }

  return {
    marque,
    modele,
    annee,
    kilometrage_km: kilometrageKm,
    carburant,
    boite_vitesses: boiteVitesses,
    puissance_fiscale_cv: puissanceFiscaleCv,
    cylindree_l: cylindreeL,
  };
}

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { message: "Le contenu de la requête est invalide." },
      { status: 400 }
    );
  }

  const input = parseEstimationInput(body);

  if (!input) {
    return NextResponse.json(
      { message: "Données invalides. Vérifiez les huit champs du véhicule." },
      { status: 400 }
    );
  }

  const mlApiUrl = process.env.ML_API_URL?.trim();

  if (!mlApiUrl) {
    console.error("ML_API_URL is not configured.");

    return NextResponse.json(
      { message: "Le service d'estimation n'est pas configuré." },
      { status: 503 }
    );
  }

  const abortController = new AbortController();
  const timeout = setTimeout(() => abortController.abort(), 30000);

  try {
    const response = await fetch(
      `${mlApiUrl.replace(/\/+$/, "")}/predict`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(input),
        cache: "no-store",
        signal: abortController.signal,
      }
    );

    const result: unknown = await response.json();

    if (!isRecord(result)) {
      return NextResponse.json(
        { message: "Réponse invalide du service d'estimation." },
        { status: 502 }
      );
    }

    if (!response.ok) {
      const detail =
        typeof result.detail === "string"
          ? result.detail
          : typeof result.message === "string"
            ? result.message
            : "Erreur lors de la prédiction.";

      return NextResponse.json(
        { message: detail },
        { status: response.status === 422 ? 422 : 502 }
      );
    }

    const prixDt = result.prix_dt;

    if (
      typeof prixDt !== "number" ||
      !Number.isFinite(prixDt) ||
      !Number.isInteger(prixDt) ||
      prixDt <= 0
    ) {
      return NextResponse.json(
        { message: "Le prix retourné par le modèle est invalide." },
        { status: 502 }
      );
    }

    return NextResponse.json({ prix_dt: prixDt });

  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      return NextResponse.json(
        { message: "Le service d'estimation a dépassé le délai autorisé." },
        { status: 504 }
      );
    }

    console.error("ML API estimation error:", error);

    return NextResponse.json(
      { message: "Impossible de joindre le service Machine Learning. Vérifiez que l'API Python est démarrée et accessible." },
      { status: 503 }
    );

  } finally {
    clearTimeout(timeout);
  }
}
