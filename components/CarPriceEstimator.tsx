"use client";

import { useState, type FormEvent } from "react";

type EstimationValues = {
  marque: string;
  modele: string;
  annee: string;
  kilometrage_km: string;
  carburant: string;
  boite_vitesses: string;
  puissance_fiscale_cv: string;
  cylindree_l: string;
};

const controlClassName =
  "h-11 w-full rounded-xl border border-[#e4e9e4] bg-[#fbfcfa] px-3.5 text-sm text-[#17231f] outline-none transition focus:border-[#9e5e73] focus:ring-2 focus:ring-[#9e5e73]/15";

export default function CarPriceEstimator({
  vehicle,
}: {
  vehicle: {
    make: string;
    model: string;
    year: number;
    mileage: number;
    fuel: string;
    transmission: string;
  } | null;
}) {
  const [values, setValues] = useState<EstimationValues>({
    marque: vehicle?.make ?? "",
    modele: vehicle?.model ?? "",
    annee: vehicle ? String(vehicle.year) : "",
    kilometrage_km: vehicle ? String(vehicle.mileage) : "",
    carburant:
      vehicle?.fuel === "Essence"
        ? "Essence"
        : vehicle?.fuel === "Diesel"
          ? "Diesel"
          : vehicle?.fuel === "Hybride"
            ? "Hybride"
            : "Electrique",
    boite_vitesses:
      vehicle?.transmission === "Automatique" ? "Automatique" : "Manuelle",
    puissance_fiscale_cv: "",
    cylindree_l: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [price, setPrice] = useState<number | null>(null);

  const update = (field: keyof EstimationValues, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    setPrice(null);

    try {
      const response = await fetch("/api/estimation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          marque: values.marque,
          modele: values.modele,
          annee: Number(values.annee),
          kilometrage_km: Number(values.kilometrage_km),
          carburant: values.carburant,
          boite_vitesses: values.boite_vitesses,
          puissance_fiscale_cv: Number(values.puissance_fiscale_cv),
          cylindree_l: Number(values.cylindree_l),
        }),
      });
      const result: { prix_dt?: number; message?: string } =
        await response.json();
      if (!response.ok) {
        throw new Error(result.message || "Impossible d’estimer le prix.");
      }
      if (
        typeof result.prix_dt !== "number" ||
        !Number.isInteger(result.prix_dt) ||
        result.prix_dt <= 0
      ) {
        throw new Error("Le service a renvoyé un prix invalide.");
      }
      setPrice(result.prix_dt);
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Impossible d’estimer le prix.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-[#e7ebe7] bg-white p-5 sm:p-7"
    >
      <p className="mb-5 text-sm leading-6 text-[#66736d]">
        Cette estimation est indicative et dépend des informations saisies.
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        {([
          ["marque", "Marque", "text"],
          ["modele", "Modèle", "text"],
        ] as const).map(([field, label, type]) => (
          <label key={field} className="block text-sm font-medium text-[#394740]">
            {label}
            <input
              type={type}
              required
              maxLength={field === "marque" ? 50 : 100}
              value={values[field]}
              onChange={(event) => update(field, event.target.value)}
              className={controlClassName}
            />
          </label>
        ))}

        <label className="block text-sm font-medium text-[#394740]">
          Année
          <input
            type="number"
            required
            min={1980}
            max={2026}
            value={values.annee}
            onChange={(event) => update("annee", event.target.value)}
            className={controlClassName}
          />
        </label>

        <label className="block text-sm font-medium text-[#394740]">
          Kilométrage (km)
          <input
            type="number"
            required
            min={0}
            max={500000}
            value={values.kilometrage_km}
            onChange={(event) =>
              update("kilometrage_km", event.target.value)
            }
            className={controlClassName}
          />
        </label>

        <label className="block text-sm font-medium text-[#394740]">
          Carburant
          <select
            required
            value={values.carburant}
            onChange={(event) => update("carburant", event.target.value)}
            className={controlClassName}
          >
            <option value="">Sélectionner</option>
            <option value="Essence">Essence</option>
            <option value="Diesel">Diesel</option>
            <option value="Hybride">Hybride</option>
            <option value="Electrique">Électrique</option>
          </select>
        </label>

        <label className="block text-sm font-medium text-[#394740]">
          Boîte de vitesses
          <select
            required
            value={values.boite_vitesses}
            onChange={(event) => update("boite_vitesses", event.target.value)}
            className={controlClassName}
          >
            <option value="">Sélectionner</option>
            <option value="Manuelle">Manuelle</option>
            <option value="Automatique">Automatique</option>
          </select>
        </label>

        <label className="block text-sm font-medium text-[#394740]">
          Puissance fiscale (CV)
          <input
            type="number"
            required
            min={3}
            max={40}
            step={1}
            value={values.puissance_fiscale_cv}
            onChange={(event) =>
              update("puissance_fiscale_cv", event.target.value)
            }
            className={controlClassName}
          />
        </label>

        <label className="block text-sm font-medium text-[#394740]">
          Cylindrée (litres)
          <input
            type="number"
            required
            min={0.6}
            max={7}
            step={0.1}
            value={values.cylindree_l}
            onChange={(event) => update("cylindree_l", event.target.value)}
            className={controlClassName}
          />
        </label>
      </div>

      {error && (
        <p role="alert" className="mt-5 rounded-xl bg-[#fff0f0] p-3 text-sm text-[#9b3030]">
          {error}
        </p>
      )}
      {price !== null && (
        <div role="status" className="mt-5 rounded-xl bg-[#f7e9ef] p-4 text-[#603b4b]">
          <p className="text-sm font-medium">Estimation indicative</p>
          <p className="mt-1 text-2xl font-bold">
            {new Intl.NumberFormat("fr-TN", { maximumFractionDigits: 0 }).format(price)} DT
          </p>
        </div>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-[#965d72] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#754354] disabled:cursor-wait disabled:opacity-60"
      >
        {submitting ? "Estimation en cours…" : "Estimer le prix"}
      </button>
    </form>
  );
}
