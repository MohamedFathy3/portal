"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Eye, Container, Plus, Ship, User } from "lucide-react";
import { createShippingLine } from "@/lib/api/shippingLine";
import { useRequireAuth } from "@/hooks/useAuthToken";
import { useAgents } from "@/hooks/useAgents";
import { useShippingLines } from "@/hooks/useShippingLines";
import { showError } from "@/lib/utils/showError";
import {
  saveShipmentPreviewData,
  type ContainerFormValue,
} from "@/app/src/features/shipments/previewShipmentStorage";

function FormField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <Label>{label}</Label>
      {children}
    </div>
  );
}

export default function NewShipmentPage() {
  const router = useRouter();
  const pathname = usePathname();
  const token = useRequireAuth();

  const { agents, isLoading: isLoadingAgents } = useAgents();
  const {
    shippingLines,
    isLoading: isLoadingLines,
    reload: reloadLines,
    addLine,
  } = useShippingLines(token);

  const [blNumber, setBlNumber] = useState("");
  const [salesman, setSalesman] = useState("");
  const [shipper, setShipper] = useState("");
  const [consignee, setConsignee] = useState("");
  const [agentId, setAgentId] = useState<number | undefined>();

  const [selectedLineId, setSelectedLineId] = useState<number | undefined>();
  const [newLineName, setNewLineName] = useState("");
  const [lineDialogOpen, setLineDialogOpen] = useState(false);
  const [isCreatingLine, setIsCreatingLine] = useState(false);

  const [polCountry, setPolCountry] = useState("");
  const [polCity, setPolCity] = useState("");
  const [podCountry, setPodCountry] = useState("");
  const [podCity, setPodCity] = useState("");

  const [containers, setContainers] = useState<ContainerFormValue[]>([{ id: "", type: "" }]);

  const addContainer = () => setContainers((prev) => [...prev, { id: "", type: "" }]);

  const updateContainer = (index: number, field: "id" | "type", value: string) => {
    const updated = [...containers];
    updated[index][field] = value;
    setContainers(updated);
  };

  const handleAddShippingLine = async () => {
    if (!token || !newLineName.trim()) return;
    setIsCreatingLine(true);
    try {
      const trimmedName = newLineName.trim();
      const createdLine = await createShippingLine(trimmedName, token);
      if (createdLine) {
        addLine(createdLine);
        setSelectedLineId(createdLine.id);
      } else {
        await reloadLines();
        const matched = shippingLines.find(
          (l) => l.name.trim().toLowerCase() === trimmedName.toLowerCase()
        );
        if (matched) setSelectedLineId(matched.id);
      }
      setNewLineName("");
      setLineDialogOpen(false);
    } catch (error) {
      showError(error instanceof Error ? error.message : undefined);
    } finally {
      setIsCreatingLine(false);
    }
  };

  const handlePreview = () => {
    const shipmentData = {
      bl_number: blNumber,
      salesman,
      shipper,
      consignee,
      agent_id: agentId,
      shipping_line_id: selectedLineId,
      pol_country: polCountry,
      pol_city: polCity,
      pod_country: podCountry,
      pod_city: podCity,
      containers: containers.map((c) => ({ id: c.id, type: c.type })),
    };

    const basePath = pathname.startsWith("/customerService") ? "/customerService" : "/admin";
    saveShipmentPreviewData(shipmentData);
    router.push(`${basePath}/previewShipment`);
  };

  return (
    <div className="max-w-7xl mx-auto space-y-8">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-semibold text-[#37384E]">Create New Shipment</h1>
          <p className="text-sm text-muted-foreground">
            Fill in the details below to register a new freight order
          </p>
        </div>
        <Button onClick={handlePreview} className="bg-[#f26d21] text-white">
          Preview <Eye className="ml-2 h-4 w-4" />
        </Button>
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
                  <Input value={blNumber} onChange={(e) => setBlNumber(e.target.value)} />
                </FormField>
                <FormField label="Salesman">
                  <Input value={salesman} onChange={(e) => setSalesman(e.target.value)} />
                </FormField>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <FormField label="Shipper">
                  <Input value={shipper} onChange={(e) => setShipper(e.target.value)} />
                </FormField>
                <FormField label="Consignee">
                  <Input value={consignee} onChange={(e) => setConsignee(e.target.value)} />
                </FormField>
              </div>
              <FormField label="Agent">
                <Select
                  value={agentId !== undefined ? String(agentId) : undefined}
                  onValueChange={(v) => setAgentId(Number(v))}
                >
                  <SelectTrigger>
                    <SelectValue
                      placeholder={isLoadingAgents ? "Loading..." : "Forwarding Agent Name"}
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {agents.map((agent) => (
                      <SelectItem key={agent.id} value={String(agent.id)}>
                        {agent.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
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
                <div className="flex gap-2">
                  <Select
                    value={selectedLineId !== undefined ? String(selectedLineId) : undefined}
                    onValueChange={(v) => setSelectedLineId(Number(v))}
                  >
                    <SelectTrigger>
                      <SelectValue
                        placeholder={isLoadingLines ? "Loading..." : "Select Shipping Line"}
                      />
                    </SelectTrigger>
                    <SelectContent>
                      {shippingLines.map((line) => (
                        <SelectItem key={line.id} value={String(line.id)}>
                          {line.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Dialog open={lineDialogOpen} onOpenChange={setLineDialogOpen}>
                    <DialogTrigger asChild>
                      <Button variant="outline" size="icon">
                        <Plus className="h-4 w-4" />
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Add Shipping Line</DialogTitle>
                      </DialogHeader>
                      <div className="space-y-4">
                        <FormField label="Shipping Line Name *">
                          <Input
                            value={newLineName}
                            onChange={(e) => setNewLineName(e.target.value)}
                          />
                        </FormField>
                      </div>
                      <DialogFooter>
                        <Button onClick={handleAddShippingLine} disabled={isCreatingLine}>
                          {isCreatingLine ? "Saving..." : "Save"}
                        </Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                </div>
              </FormField>
              <div className="grid grid-cols-2 gap-4">
                <FormField label="POL Country">
                  <Input value={polCountry} onChange={(e) => setPolCountry(e.target.value)} />
                </FormField>
                <FormField label="POL City">
                  <Input value={polCity} onChange={(e) => setPolCity(e.target.value)} />
                </FormField>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <FormField label="POD Country">
                  <Input value={podCountry} onChange={(e) => setPodCountry(e.target.value)} />
                </FormField>
                <FormField label="POD City">
                  <Input value={podCity} onChange={(e) => setPodCity(e.target.value)} />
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
              {containers.map((c, i) => (
                <div key={i} className="grid grid-cols-2 gap-2">
                  <Input
                    placeholder="Container ID"
                    value={c.id}
                    onChange={(e) => updateContainer(i, "id", e.target.value)}
                  />
                  <Select
                    value={c.type || undefined}
                    onValueChange={(v) => updateContainer(i, "type", v)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="20">20 ft</SelectItem>
                      <SelectItem value="40">40 ft</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              ))}
              <Button variant="outline" className="w-full" onClick={addContainer}>
                <Plus className="mr-2 h-4 w-4" /> Add another container
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
