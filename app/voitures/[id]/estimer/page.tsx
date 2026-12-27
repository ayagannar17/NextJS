import mongoose from "mongoose";
import Link from "next/link";
import { notFound } from "next/navigation";
import CarPriceEstimator from "@/components/CarPriceEstimator";
import connectDB from "@/lib/db";
import { getEffectiveVehicleOffer } from "@/lib/vehicle-validation";
import Vehicle from "@/models/Vehicle";

type CarPriceEstimatePageProps = {
  params: Promise<{ id: string }>;
};

export default async function CarPriceEstimatePage({
  params,
}: CarPriceEstimatePageProps) {
  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) {
    notFound();
  }

  await connectDB();
  const vehicle = await Vehicle.findOne({
    _id: id,
    moderationStatus: { $nin: ["hidden", "pending"] },
  })
    .select(
      "make model year mileage fuel transmission fiscalPower engineCapacity carrosserie etat gouvernorat couleur listingType dailyRentalPrice priceEstimate",
    )
    .lean();

  if (!vehicle) {
    notFound();
  }
  if (getEffectiveVehicleOffer(vehicle).listingType === "rent") {
    notFound();
  }

  return (
    <div className="min-h-screen bg-[#f7f8f6]">
      <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8 sm:py-10 lg:px-10">
        <Link
          href={`/voitures/${id}`}
          className="text-sm font-medium text-[#965d72] transition hover:text-[#754354]"
        >
          ← Retour à {vehicle.make} {vehicle.model}
        </Link>
        <header className="mb-6 mt-6">
          <p className="text-sm font-semibold text-[#9e5e73]">
            Estimation du véhicule
          </p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-[#17231f]">
            Estimer {vehicle.make} {vehicle.model}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#66736d]">
            Vérifiez les caractéristiques techniques utilisées par le modèle
            fourni. L’estimation affichée provient uniquement de ce modèle.
          </p>
        </header>
        <CarPriceEstimator
          vehicle={{
            make: vehicle.make,
            model: vehicle.model,
            year: vehicle.year,
            mileage: vehicle.mileage,
            fuel: vehicle.fuel,
            transmission: vehicle.transmission,
          }}
        />
      </div>
    </div>
  );
}
