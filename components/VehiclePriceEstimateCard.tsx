"use client";

import { useEffect, useState } from "react";
import type { CarPriceEstimateDefaults } from "@/lib/car-price-estimator";

type VehiclePriceEstimateCardProps = {
  vehicle: {
    manufacturer: string;
    model: string;
    year: number;
    mileage: number;
    fuel: string;
    transmission: string;
    fiscalPower?: number | null;
    engineCapacity?: number | null;
    priceEstimate?: CarPriceEstimateDefaults;
  };
};

const fuelDefaults: Record<string, string> = {
  Essence: "Essence",
  Diesel: "Diesel",
  Hybride: "Hybride",
};

const transmissionDefaults: Record<string, string> = {
  Automatique: "Automatique",
  Manuelle: "Manuelle",
};

const formatTnd = (price: number) =>
  `${new Intl.NumberFormat("fr-TN", {
    maximumFractionDigits: 0,
  }).format(price)} TND`;

function getErrorMessage(value: unknown): string | null {
  if (
    value &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    "message" in value &&
    typeof value.message === "string"
  ) {
    return value.message;
  }
  return null;
}

export default function VehiclePriceEstimateCard({
  vehicle,
}: VehiclePriceEstimateCardProps) {
  const missingTechnicalFields =
    vehicle.fiscalPower == null || vehicle.engineCapacity == null;
  const [estimate, setEstimate] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(
    missingTechnicalFields
      ? "Ajoutez la puissance fiscale et la cylindrée pour obtenir une estimation."
      : null,
  );
  const [isLoading, setIsLoading] = useState(!missingTechnicalFields);

  useEffect(() => {
    let cancelled = false;

    if (missingTechnicalFields) {
      return;
    }

    const input = {
      marque: vehicle.manufacturer,
      modele: vehicle.model,
      annee: vehicle.year,
      kilometrage_km: vehicle.mileage,
      carburant: fuelDefaults[vehicle.fuel] ?? vehicle.fuel,
      boite_vitesses:
        transmissionDefaults[vehicle.transmission] ?? vehicle.transmission,
      puissance_fiscale_cv: vehicle.fiscalPower,
      cylindree_l: vehicle.engineCapacity,
    };

    fetch("/api/estimation", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    })
      .then(async (response) => {
        const result: unknown = await response.json();
        if (!response.ok) {
          throw new Error(
            getErrorMessage(result) ??
              "Une estimation n’est pas disponible pour ce véhicule.",
          );
        }
        if (
          typeof result !== "object" ||
          result === null ||
          typeof (result as { prix_dt?: unknown }).prix_dt !== "number"
        ) {
          throw new Error("Le service a renvoyé une estimation invalide.");
        }
        if (!cancelled) {
          setEstimate((result as { prix_dt: number }).prix_dt);
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setMessage(
            error instanceof Error
              ? error.message
              : "Impossible de calculer l’estimation.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    vehicle.fuel,
    vehicle.manufacturer,
    vehicle.mileage,
    missingTechnicalFields,
    vehicle.model,
    vehicle.engineCapacity,
    vehicle.fiscalPower,
    vehicle.priceEstimate,
    vehicle.transmission,
    vehicle.year,
  ]);

  return (
    <section
      aria-live="polite"
      className="mt-4 rounded-xl border border-[#eadde2] bg-[#fbf6f8] p-4"
    >
      <h3 className="text-sm font-semibold text-[#603b4b]">
        Estimation du modèle fourni
      </h3>
      {isLoading ? (
        <p className="mt-2 text-sm text-[#66736d]">Calcul de l’estimation…</p>
      ) : estimate ? (
        <>
          <p className="mt-1 text-2xl font-bold text-[#805064]">
            {formatTnd(estimate)}
          </p>
          <p className="mt-2 text-xs leading-5 text-[#66736d]">
            Cette estimation provient du modèle de prédiction connecté à l’application.
          </p>
        </>
      ) : (
        <p className="mt-2 text-sm leading-5 text-[#66736d]">
          {message ?? "Une estimation n’est pas disponible pour ce véhicule."}
        </p>
      )}
    </section>
  );
}
