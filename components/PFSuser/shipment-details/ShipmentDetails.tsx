"use client";

import * as React from "react";
import { format } from "date-fns";
import { Calendar as CalendarIcon, Info, MapPin, Save } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { buildShipmentRoute } from "@/lib/api/shipments";
import type { Shipment, ShipmentApiStatus } from "@/types/shipment";

type ShipmentDetailsProps = {
  shipment: Shipment | null;
  mode: "view" | "edit";
  onUpdate?: (payload: {
    status: ShipmentApiStatus;
    location: string;
    description: string;
    eventDate: Date;
  }) => Promise<void>;
  isUpdating?: boolean;
  updateError?: string | null;
};

const STATUS_FLOW: ShipmentApiStatus[] = [
  "draft",
  "in_transit",
  "on_the_way",
  "arrived",
  "delivered",
  "cancelled",
];

const STATUS_LABELS: Record<ShipmentApiStatus, string> = {
  draft: "Pending",
  in_transit: "In Transit",
  on_the_way: "On The Way",
  arrived: "Arrived",
  delivered: "Delivered",
  cancelled: "Exceptions",
};

export default function ShipmentDetails({
  shipment,
  mode,
  onUpdate,
  isUpdating = false,
  updateError = null,
}: ShipmentDetailsProps) {
  const [status, setStatus] = React.useState<ShipmentApiStatus | "">("");
  const [location, setLocation] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [eventDate, setEventDate] = React.useState<Date | undefined>();

  React.useEffect(() => {
    setStatus("");
    setLocation("");
    setDescription("");
    setEventDate(undefined);
  }, [shipment?.id]);

  const allowedStatuses = React.useMemo(() => {
    if (!shipment) return [];
    const currentIndex = STATUS_FLOW.indexOf(shipment.rawStatus);
    if (currentIndex < 0) return STATUS_FLOW.slice(1);
    return STATUS_FLOW.slice(currentIndex + 1);
  }, [shipment]);

  const isStatusLocked = shipment?.rawStatus === "delivered" || shipment?.rawStatus === "cancelled";

  const canSave = !!(shipment && status && location && description && eventDate && onUpdate);

  const handleSaveUpdates = async () => {
    if (!canSave || !shipment || !eventDate || !onUpdate) return;

    await onUpdate({
      status: status as ShipmentStatus,
      location,
      description,
      eventDate,
    });

    setStatus("");
    setLocation("");
    setDescription("");
    setEventDate(undefined);
  };

  if (!shipment) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-center text-[#9B9B9B]">
        <MapPin className="h-12 w-12 mb-4" />
        <p>Select a shipment to show its details</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 bg-white rounded-xl p-6 shadow-sm">
      <h2 className="text-xl font-semibold text-[#37384E]">Shipment Details</h2>

      <Card>
        <CardContent className="p-4 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm text-[#9B9B9B] font-semibold">B/L Number</label>
              <Input disabled value={shipment.blNumber} className="bg-[#EDEDED] text-black font-medium text-sm" />
            </div>

            <div>
              <label className="text-sm text-[#9B9B9B] font-semibold">Carrier</label>
              <Input disabled value={shipment.carrier || "-"} className="bg-[#EDEDED] text-black font-medium text-sm" />
            </div>
          </div>

          <div>
            <label className="text-sm text-[#9B9B9B] font-semibold">Route</label>
            <Input disabled value={buildShipmentRoute(shipment)} className="bg-[#EDEDED] text-black font-medium text-sm" />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm text-[#9B9B9B] font-semibold">Shipper</label>
              <Input disabled value={shipment.shipper || "-"} className="bg-[#EDEDED] text-black font-medium text-sm" />
            </div>
            <div>
              <label className="text-sm text-[#9B9B9B] font-semibold">Consignee</label>
              <Input disabled value={shipment.consignee || "-"} className="bg-[#EDEDED] text-black font-medium text-sm" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm text-[#9B9B9B] font-semibold">Salesman</label>
              <Input disabled value={shipment.salesman || "-"} className="bg-[#EDEDED] text-black font-medium text-sm" />
            </div>
            <div>
              <label className="text-sm text-[#9B9B9B] font-semibold">Agent</label>
              <Input disabled value={shipment.agent || "-"} className="bg-[#EDEDED] text-black font-medium text-sm" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm text-[#9B9B9B] font-semibold">Current Status</label>
              <Input disabled value={shipment.status} className="bg-[#EDEDED] text-black font-medium text-sm" />
            </div>
            <div>
              <label className="text-sm text-[#9B9B9B] font-semibold">Created</label>
              <Input
                disabled
                value={new Date(shipment.createdAt).toLocaleString()}
                className="bg-[#EDEDED] text-black font-medium text-sm"
              />
            </div>
          </div>

          <div>
            <label className="text-sm text-[#9B9B9B] font-semibold">Containers</label>
            <div className="mt-2 space-y-2">
              {(shipment.containers ?? []).length === 0 ? (
                <div className="text-sm text-[#9B9B9B]">No containers</div>
              ) : (
                shipment.containers.map((c, idx) => (
                  <div key={`${c.id}-${idx}`} className="rounded-lg border bg-white p-2 text-sm">
                    <span className="font-medium">{c.id || "-"}</span>
                    <span className="text-[#9B9B9B]"> — {c.type || "-"} ft</span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div>
            <label className="text-sm text-[#9B9B9B] font-semibold">Documents</label>
            <div className="mt-2 flex flex-wrap gap-2">
              {(shipment.documents ?? []).length === 0 ? (
                <span className="text-sm text-[#9B9B9B]">No documents</span>
              ) : (
                shipment.documents.map((d) => (
                  <span key={d} className="text-xs rounded-full border px-3 py-1 bg-gray-50 text-gray-700">
                    {d}
                  </span>
                ))
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base text-[#37384E]">Tracking History</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {(shipment.trackingEvents ?? []).length === 0 ? (
            <div className="text-sm text-[#9B9B9B]">No tracking events yet.</div>
          ) : (
            shipment.trackingEvents.map((e) => (
              <div key={e.id} className="rounded-lg border p-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold">{e.status}</span>
                  <span className="text-xs text-[#9B9B9B]">
                    {new Date(e.eventDate).toLocaleString()}
                  </span>
                </div>
                <div className="text-sm text-gray-700 mt-1">{e.location}</div>
                <div className="text-sm text-[#9B9B9B] mt-1">{e.description}</div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {mode === "edit" ? (
        <div className="space-y-4 pt-2">
          <h2 className="text-xl font-semibold text-[#37384E]">Update Tracking Details</h2>

          <div className="grid grid-cols-2 gap-6">
            <div>
              <label className="text-sm text-[#9B9B9B] font-semibold">New Status</label>
              <Select value={status} onValueChange={(value) => setStatus(value as ShipmentApiStatus)} disabled={isStatusLocked}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="New Status" />
                </SelectTrigger>
                <SelectContent>
                  {allowedStatuses.map((nextStatus) => (
                    <SelectItem key={nextStatus} value={nextStatus}>{STATUS_LABELS[nextStatus]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="text-sm text-[#9B9B9B] font-semibold">Location</label>
              <Input placeholder="Port, Country" value={location} onChange={(e) => setLocation(e.target.value)} />
            </div>
          </div>

          <div>
            <label className="text-sm text-[#9B9B9B] font-semibold">Last Event Description</label>
            <Input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Enter the description of the current status update"
            />
          </div>

          <div className="w-1/2">
            <label className="text-sm text-[#9B9B9B] font-semibold">Event Date</label>
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" className="w-full flex items-center justify-between text-left text-[#9B9B9B]">
                  <span>{eventDate ? format(eventDate, "yyyy-MM-dd") : "Year-Month-Day"}</span>
                  <CalendarIcon className="h-4 w-4" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="p-0">
                <Calendar mode="single" selected={eventDate} onSelect={setEventDate} fromDate={new Date()} />
              </PopoverContent>
            </Popover>
          </div>

          {updateError ? (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {updateError}
            </div>
          ) : null}

          <div className="flex items-center justify-between">
            <div className="flex items-center text-sm text-[#9B9B9B]">
              <Info className="h-4 w-4 mr-2" />
              Use this form to manually update the latest tracking event for the selected shipment
            </div>

            <Button
              onClick={handleSaveUpdates}
              disabled={!canSave || isUpdating}
              className="bg-[#f26d21] text-white font-medium"
            >
              <Save className="h-4 w-4 mr-2" /> {isUpdating ? "Saving..." : "Save Updates"}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
