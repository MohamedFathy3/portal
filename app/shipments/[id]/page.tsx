"use client";

import { useParams } from "next/navigation";
import ShipmentDetails from "@/components/PFSuser/shipment-details/ShipmentDetails";
import { useShipmentDetails } from "@/hooks/useShipmentDetails";

export default function ShipmentDetailsPage() {
  const params = useParams<{ id: string }>();
  const shipmentId = params?.id ? decodeURIComponent(params.id) : undefined;
  const { data, loading, error } = useShipmentDetails(shipmentId);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-6 py-8">
        <div className="flex h-64 items-center justify-center text-gray-500">
          Loading shipments...
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-7xl mx-auto px-6 py-8">
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="max-w-7xl mx-auto px-6 py-8">
        <div className="rounded-xl border bg-white px-4 py-6 text-sm text-gray-500">
          Shipment not found.
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-6 py-8">
      <ShipmentDetails shipment={data} mode="view" />
    </div>
  );
}
