"use client";

import * as React from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Search, MapPin } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import ShipmentDetails from "@/components/shipment/ShipmentDetails";
import { STATUS_STYLES } from "@/constants/statusStyles";
import { updateShipmentItem, useShipments } from "@/hooks/useShipments";
import { adjustAgentActiveShipmentsByName } from "@/hooks/useAgents";
import { useShipmentDetails } from "@/hooks/useShipmentDetails";
import { getSessionToken, getScopeFromSession, type Scope } from "@/lib/session";
import { updateShipmentStatus } from "@/lib/api/shipments";
import { updateShipmentCache } from "@/services/shipmentService";
import type { Shipment, ShipmentApiStatus, ShipmentUIStatus } from "@/types/shipment";
import { mapShipmentStatus } from "@/lib/statusMapper";
import { showError } from "@/lib/utils/showError";
import { showSuccess } from "@/lib/utils/showSuccess";
import { syncShipmentStatusAcrossAgentCaches } from "@/services/agentService";

type ListRow = {
  id: string;
  blNumber: string;
  routeLabel: string;
  status: ShipmentUIStatus;
};

type TrackingPageProps = {
  scope?: Scope;
};

function formatEventDateForApi(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function normalizeEventDate(value: unknown, fallback: string) {
  if (typeof value !== "string" || !value.trim()) return fallback;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? fallback : parsed.toISOString();
}

function readUpdatedShipmentPayload(response: unknown) {
  if (!response || typeof response !== "object") return null;
  if ("data" in response && response.data && typeof response.data === "object") {
    return response.data as Record<string, unknown>;
  }

  return response as Record<string, unknown>;
}

export default function TrackingPage({ scope = getScopeFromSession() }: TrackingPageProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [updateError, setUpdateError] = useState<string | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);
  const rowRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const { data: shipments, loading: shipmentsLoading, error: shipmentsError } = useShipments({ scope });
  const {
    data: selectedShipment,
    loading: detailsLoading,
    error: detailsError,
  } = useShipmentDetails(selectedId ?? undefined);

  const listRows: ListRow[] = useMemo(() => {
    return [...shipments]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .map((shipment) => ({
        id: String(shipment.id),
        blNumber: shipment.blNumber,
        routeLabel: shipment.route,
        status: shipment.status,
      }));
  }, [shipments]);

  const filteredRows = useMemo(() => {
    if (!search) return listRows;
    const query = search.toLowerCase();
    return listRows.filter((row) => row.blNumber.toLowerCase().includes(query));
  }, [listRows, search]);

  const handleSelectShipment = (id: string) => {
    setSelectedId(id);
    setUpdateError(null);
  };

  useEffect(() => {
    if (!selectedId) return;
    rowRefs.current[selectedId]?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
    });
  }, [selectedId]);

  const handleUpdateShipment = async (payload: {
    status: ShipmentApiStatus;
    location: string;
    description: string;
    eventDate: Date;
  }) => {
    if (!selectedShipment) return;

    const token = getSessionToken();
    if (!token) {
      throw new Error("Missing authorization token.");
    }

    setIsUpdating(true);
    setUpdateError(null);

    const previousShipment = selectedShipment;
    const normalizedStatus = payload.status;
    const normalizedLocation = payload.location.trim();
    const normalizedDescription = payload.description.trim();
    const nextEventDate = new Date(payload.eventDate).toISOString();
    const nextEventDateForApi = formatEventDateForApi(payload.eventDate);
    const nextStatusLabel = mapShipmentStatus(normalizedStatus) as Shipment["status"];
    const wasDelivered = previousShipment.rawStatus === "delivered";
    const willBeDelivered = normalizedStatus === "delivered";
    const activeShipmentsDelta = wasDelivered === willBeDelivered ? 0 : willBeDelivered ? -1 : 1;

    updateShipmentItem({
      id: selectedShipment.id,
      status: normalizedStatus,
      last_event_description: normalizedDescription,
      location: normalizedLocation,
      event_date: nextEventDate,
    });
    syncShipmentStatusAcrossAgentCaches(selectedShipment.id, normalizedStatus);
    adjustAgentActiveShipmentsByName(previousShipment.agent, activeShipmentsDelta);
    updateShipmentCache(selectedShipment.id, (current) =>
      current
        ? {
            ...current,
            status: nextStatusLabel,
            rawStatus: normalizedStatus,
            trackingEvents: [
              {
                id: `${current.id}-event-${Date.now()}`,
                status: nextStatusLabel,
                location: normalizedLocation,
                description: normalizedDescription,
                eventDate: nextEventDate,
                createdAt: nextEventDate,
              },
              ...current.trackingEvents,
            ],
          }
        : current
    );

    try {
      const response = await updateShipmentStatus(
        selectedShipment.id,
        {
          status: normalizedStatus,
          location: normalizedLocation,
          last_event_description: normalizedDescription,
          event_date: nextEventDateForApi,
        },
        token
      );
      const updatedShipment = readUpdatedShipmentPayload(response);
      const resolvedStatus = (updatedShipment?.status as ShipmentApiStatus | undefined) ?? normalizedStatus;
      const resolvedLocation =
        typeof updatedShipment?.location === "string" ? updatedShipment.location.trim() : normalizedLocation;
      const resolvedDescription =
        typeof updatedShipment?.last_event_description === "string"
          ? updatedShipment.last_event_description.trim()
          : normalizedDescription;
      const resolvedEventDate = normalizeEventDate(updatedShipment?.event_date, nextEventDate);
      const resolvedStatusLabel = mapShipmentStatus(resolvedStatus) as Shipment["status"];

      updateShipmentItem({
        id: selectedShipment.id,
        status: resolvedStatus,
        location: resolvedLocation,
        last_event_description: resolvedDescription,
        event_date: resolvedEventDate,
      });
      syncShipmentStatusAcrossAgentCaches(selectedShipment.id, resolvedStatus);
      updateShipmentCache(selectedShipment.id, (current) =>
        current
          ? {
              ...current,
              status: resolvedStatusLabel,
              rawStatus: resolvedStatus,
              trackingEvents: [
                {
                  id: `${current.id}-event-${Date.now()}`,
                  status: resolvedStatusLabel,
                  location: resolvedLocation,
                  description: resolvedDescription,
                  eventDate: resolvedEventDate,
                  createdAt: resolvedEventDate,
                },
                ...current.trackingEvents.filter(
                  (event) =>
                    !(
                      event.status === nextStatusLabel &&
                      event.location === normalizedLocation &&
                      event.description === normalizedDescription &&
                      event.eventDate === nextEventDate
                    )
                ),
              ],
            }
          : current
      );
      showSuccess("Shipment updated successfully");
    } catch {
      updateShipmentItem({
        id: previousShipment.id,
        status: previousShipment.rawStatus,
      });
      syncShipmentStatusAcrossAgentCaches(previousShipment.id, previousShipment.rawStatus);
      adjustAgentActiveShipmentsByName(previousShipment.agent, activeShipmentsDelta * -1);
      updateShipmentCache(previousShipment.id, previousShipment);
      const message = "Failed to update shipment status";
      setUpdateError(message);
      showError(message);
    } finally {
      setIsUpdating(false);
    }
  };

  const detailContent = (() => {
    if (!selectedId) {
      return (
        <div className="h-full flex flex-col items-center justify-center text-center text-[#9B9B9B]">
          <MapPin className="h-12 w-12 mb-4" />
          <p>Select a shipment to show its details</p>
        </div>
      );
    }

    if (detailsLoading) {
      return <div className="flex h-full items-center justify-center text-[#9B9B9B]">Loading shipments...</div>;
    }

    if (detailsError) {
      return (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {detailsError}
        </div>
      );
    }

    return (
      <ShipmentDetails
        shipment={selectedShipment}
        mode="edit"
        onUpdate={handleUpdateShipment}
        isUpdating={isUpdating}
        updateError={updateError}
      />
    );
  })();

  return (
    <div className="flex min-h-screen bg-[#f7f7f9]">
      <div className="flex-1 p-8 bg-white">
        {detailContent}
      </div>

      <div
        className="w-[30%] border-l bg-white p-6 overflow-y-auto"
        style={{ maxHeight: "calc(100vh - 20px)" }}
      >
        <div className="sticky top-0 z-10 bg-white pb-6">
          <div className="flex gap-2">
            <Input placeholder="Enter B/L or Container number" value={search} onChange={(e) => setSearch(e.target.value)} />
            <Button className="bg-[#f26d21] text-white font-medium">
              <Search className="h-4 w-4 mr-1" /> Search
            </Button>
          </div>
        </div>

        {shipmentsLoading ? (
          <div className="text-sm text-[#9B9B9B]">Loading shipments...</div>
        ) : null}

        {shipmentsError ? (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {shipmentsError}
          </div>
        ) : null}

        <div className="space-y-4">
          {filteredRows.map((row) => {
            const isSelected = selectedId === row.id;
            return (
              <Card
                key={row.id}
                ref={(node) => {
                  rowRefs.current[row.id] = node;
                }}
                onClick={() => handleSelectShipment(row.id)}
                className={`cursor-pointer transition hover:shadow ${isSelected ? "bg-[#fdf4ee] border border-[#f26d21]" : "bg-white"}`}
              >
                <CardContent className="p-4 flex justify-between items-center">
                  <div>
                    <p className="font-medium">#{row.blNumber}</p>
                    <p className="text-sm text-[#9B9B9B]">{row.routeLabel}</p>
                  </div>
                  <span className={`inline-flex items-center text-xs px-2 py-0.5 rounded border ${STATUS_STYLES[row.status]}`}>
                    {row.status}
                  </span>
                </CardContent>
              </Card>
            );
          })}

          {!shipmentsLoading && !shipmentsError && filteredRows.length === 0 ? (
            <div className="text-sm text-[#9B9B9B]">No shipments found.</div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
