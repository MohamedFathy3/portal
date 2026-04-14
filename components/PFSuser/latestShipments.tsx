"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useShipments } from "@/hooks/useShipments";
import { getScopeFromSession } from "@/lib/session";
import type { ShipmentUI } from "@/types/shipment";

const STATUS_STYLES: Record<ShipmentUI["status"], string> = {
  "In Transit": "border-purple-600 bg-purple-100 text-purple-700",
  Pending: "border-amber-500 bg-amber-100 text-amber-700",
  Delivered: "border-emerald-500 bg-emerald-100 text-emerald-700",
  Exception: "border-red-500 bg-red-50 text-red-700",
};

export default function LatestShipments() {
  const router = useRouter();
  const { data, loading, error } = useShipments({ scope: getScopeFromSession() });

  const shipments = React.useMemo(
    () =>
      [...data]
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 5),
    [data]
  );

  return (
    <Card className="w-full">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>Latest Shipments</CardTitle>
      </CardHeader>

      <CardContent className="space-y-3">
        {loading ? (
          <div className="text-sm text-muted-foreground">Loading shipments...</div>
        ) : null}

        {!loading && error ? (
          <div className="text-sm text-muted-foreground">{error}</div>
        ) : null}

        {!loading && !error && shipments.length === 0 ? (
          <div className="text-sm text-muted-foreground">No shipments yet.</div>
        ) : null}

        {!loading && !error
          ? shipments.map((shipment) => (
              <div
                key={shipment.id}
                onClick={() => router.push(`/shipments/${encodeURIComponent(String(shipment.id))}`)}
                className="flex items-center justify-between rounded-lg border p-3 cursor-pointer"
              >
                <div className="space-y-1">
                  <div className="font-medium text-sm">#{shipment.blNumber}</div>
                  <div className="text-xs text-muted-foreground">
                    {shipment.route}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Carrier: {shipment.carrier || "-"}
                  </div>
                </div>

                <Badge
                  variant="outline"
                  className={`${STATUS_STYLES[shipment.status]} font-semibold`}
                >
                  {shipment.status}
                </Badge>
              </div>
            ))
          : null}
      </CardContent>
    </Card>
  );
}
