"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createShipment } from "@/lib/api/shipment";
import {
  Select,
  SelectContent,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Container, Ship, User, Save } from "lucide-react";
import { useRequireAuth } from "@/hooks/useAuthToken";
import { useAgents } from "@/hooks/useAgents";
import { useShippingLines } from "@/hooks/useShippingLines";
import {
  clearShipmentPreviewData,
  readShipmentPreviewData,
  type ShipmentPreviewData,
} from "@/app/src/features/shipments/previewShipmentStorage";

function FormField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <Label>{label}</Label>
      {children}
    </div>
  );
}

function mapContainerType(type: string) {
  if (type === "20") return "20FT";
  if (type === "40") return "40FT";
  return type;
}

export default function PreviewShipmentPage() {
  const router = useRouter();
  const pathname = usePathname();
  const token = useRequireAuth();

  const [shipmentData, setShipmentData] = useState<ShipmentPreviewData | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { agents } = useAgents(token);
  const { shippingLines } = useShippingLines(token);

  useEffect(() => {
    if (!token) return;

    const previewData = readShipmentPreviewData();

    if (!previewData) {
      const basePath = pathname.startsWith("/customerService") ? "/customerService" : "/admin";
      router.replace(`${basePath}/newShipment`);
      return;
    }

    setShipmentData(previewData);
  }, [token, router, pathname]);

  const getAgentName = (id?: number) => agents.find((a) => a.id === id)?.name || "—";
  const getShippingLineName = (id?: number) =>
    shippingLines.find((l) => l.id === id)?.name || "—";

  const handleSaveShipment = async () => {
    if (!token || !shipmentData) return;
    setIsSubmitting(true);
    try {
      await createShipment(
        {
          bl_number: shipmentData.bl_number,
          salesman: shipmentData.salesman,
          shipper: shipmentData.shipper,
          consignee: shipmentData.consignee,
          agent_id: shipmentData.agent_id ?? 0,
          shipping_line_id: shipmentData.shipping_line_id ?? 0,
          pol_country: shipmentData.pol_country,
          pol_city: shipmentData.pol_city,
          pod_country: shipmentData.pod_country,
          pod_city: shipmentData.pod_city,
          container: shipmentData.containers.map((c) => ({
            id: c.id,
            type: mapContainerType(c.type),
          })),
          file: 0,
          status: "draft",
        },
        token
      );
      clearShipmentPreviewData();
      const basePath = pathname.startsWith("/customerService") ? "/customerService" : "/admin";
      router.push(basePath);
    } catch {
      alert("Failed to save shipment");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!shipmentData) {
    return (
      <div className="flex items-center justify-center h-64">
        <p>Loading preview...</p>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-8">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-semibold text-[#37384E]">Preview Shipment</h1>
          <p className="text-sm text-muted-foreground">
            Review the shipment details before saving
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => router.back()}>
            Edit
          </Button>
          <Button
            onClick={handleSaveShipment}
            className="bg-[#f26d21] text-white"
            disabled={isSubmitting}
          >
            {isSubmitting ? "Saving..." : "Save Shipment"}{" "}
            <Save className="ml-2 h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-12 gap-6">
        <div className="col-span-12 lg:col-span-8 space-y-6">
          <Card>
            <CardHeader className="flex items-center gap-2">
              <User className="text-[#f26d21]" />
              <CardTitle className="text-[#37384E]">Parties & Reference</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <FormField label="Bill of Lading (B/L) Number">
                  <Input value={shipmentData.bl_number} disabled />
                </FormField>
                <FormField label="Salesman">
                  <Input value={shipmentData.salesman} disabled />
                </FormField>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <FormField label="Shipper">
                  <Input value={shipmentData.shipper} disabled />
                </FormField>
                <FormField label="Consignee">
                  <Input value={shipmentData.consignee} disabled />
                </FormField>
              </div>
              <FormField label="Agent">
                <Select
                  value={shipmentData.agent_id ? String(shipmentData.agent_id) : undefined}
                  disabled
                >
                  <SelectTrigger>
                    <SelectValue>{getAgentName(shipmentData.agent_id)}</SelectValue>
                  </SelectTrigger>
                  <SelectContent />
                </Select>
              </FormField>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex items-center gap-2">
              <Ship className="text-[#f26d21]" />
              <CardTitle className="text-[#37384E]">Route & Carrier</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <FormField label="Shipping Line">
                <Select
                  value={
                    shipmentData.shipping_line_id
                      ? String(shipmentData.shipping_line_id)
                      : undefined
                  }
                  disabled
                >
                  <SelectTrigger>
                    <SelectValue>{getShippingLineName(shipmentData.shipping_line_id)}</SelectValue>
                  </SelectTrigger>
                  <SelectContent />
                </Select>
              </FormField>
              <div className="grid grid-cols-2 gap-4">
                <FormField label="POL Country">
                  <Input value={shipmentData.pol_country} disabled />
                </FormField>
                <FormField label="POL City">
                  <Input value={shipmentData.pol_city} disabled />
                </FormField>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <FormField label="POD Country">
                  <Input value={shipmentData.pod_country} disabled />
                </FormField>
                <FormField label="POD City">
                  <Input value={shipmentData.pod_city} disabled />
                </FormField>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="col-span-12 lg:col-span-4 space-y-6">
          <Card>
            <CardHeader className="flex items-center gap-2">
              <Container className="text-[#f26d21]" />
              <CardTitle className="text-[#37384E]">Cargo Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {shipmentData.containers.map((c, i) => (
                <div key={i} className="grid grid-cols-2 gap-2">
                  <Input value={c.id || "—"} disabled />
                  <Select value={c.type || undefined} disabled>
                    <SelectTrigger>
                      <SelectValue>
                        {c.type === "20" ? "20 ft" : c.type === "40" ? "40 ft" : "—"}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent />
                  </Select>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
