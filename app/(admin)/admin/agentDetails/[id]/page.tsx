"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { useAgentDetails } from "@/hooks/useAgentDetails"
import { toggleAgentStatus } from "@/services/agentService"
import { STATUS_STYLES } from "@/constants/statusStyles"
import { showError } from "@/lib/utils/showError"
import { showSuccess } from "@/lib/utils/showSuccess"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Mail, Phone, MapPin, ArrowLeft, Clock } from "lucide-react"

function initials(name: string) {
  const parts = name.trim().split(/\s+/)
  return parts.slice(0, 2).map((p) => p[0]?.toUpperCase()).join("")
}

function StatusPill({ status }: { status: string }) {
  if (status === "Inactive" || status === "Active") {
    return status === "Active" ? (
      <Badge className="bg-orange-500 text-white hover:bg-orange-500">Active</Badge>
    ) : (
      <Badge variant="secondary">Inactive</Badge>
    )
  }
  const styles = STATUS_STYLES[status as keyof typeof STATUS_STYLES]
  return <Badge variant="outline" className={styles}>{status}</Badge>
}

export default function AgentDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const router = useRouter()
  const { id } = React.use(params)
  const { agent, loading, error, updateStatus } = useAgentDetails(id)
  const [isToggling, setIsToggling] = React.useState(false)

  if (loading) {
    return (
      <div className="p-6">
        <Card className="border-muted/60">
          <CardContent className="p-6 text-sm text-muted-foreground">
            Loading agent details...
          </CardContent>
        </Card>
      </div>
    )
  }

  if (error || !agent) {
    return (
      <div className="p-6 space-y-6">
        <Button variant="ghost" className="gap-2" onClick={() => router.push("/admin/agents")}>
          <ArrowLeft className="h-4 w-4" />
          Back to agents
        </Button>

        <Card className="border-muted/60">
          <CardContent className="p-6 text-sm text-muted-foreground">
            {error ?? "Agent not found."}
          </CardContent>
        </Card>
      </div>
    )
  }

  const sortedShipments = [...agent.shipments].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  )
  const activeCount = sortedShipments.filter((shipment) => shipment.status !== "Delivered").length
  const totalCount = agent.shipments.length
  const latestShipments = sortedShipments.slice(0, 3)
  const latestCreatedAt = sortedShipments[0]?.createdAt
  const isAgentActive = agent.status === "Active"

  const handleToggle = async () => {
    if (isToggling) return

    const optimisticActive = !isAgentActive
    setIsToggling(true)
    updateStatus(optimisticActive)

    try {
      const syncedActive = await toggleAgentStatus(agent.id)
      if (typeof syncedActive === "boolean") {
        updateStatus(syncedActive)
      }
      showSuccess("Agent status updated successfully")
    } catch (error) {
      updateStatus(isAgentActive)
      showError(error instanceof Error ? error.message : undefined)
    } finally {
      setIsToggling(false)
    }
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between gap-3">
        <Button variant="ghost" className="gap-2" onClick={() => router.push("/admin/agents")}>
          <ArrowLeft className="h-4 w-4" />
          Back to agents
        </Button>

        <Button
          variant="outline"
          onClick={() => router.push(`/admin/agentDetails/${encodeURIComponent(agent.id)}/shipments`)}
        >
          View all shipment history
        </Button>
      </div>

      <Card className="border-muted/60">
        <CardContent className="p-6">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-4">
              <Avatar className="h-14 w-14">
                <AvatarFallback className="text-lg">{initials(agent.name)}</AvatarFallback>
              </Avatar>

              <div>
                <div className="flex items-center gap-3">
                  <h1 className="text-2xl font-semibold text-[#121826]">{agent.name}</h1>
                  <StatusPill status={agent.status} />
                </div>

                <div className="mt-2 flex flex-col gap-1 text-sm text-muted-foreground">
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4" />
                    <span>
                      {agent.location}, {agent.country}
                      {agent.company ? ` • ${agent.company}` : ""}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Mail className="h-4 w-4" />
                    <span>{agent.email}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Phone className="h-4 w-4" />
                    <span>{agent.phone}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-3 lg:items-end">
              <div className="flex items-center gap-3 rounded-lg border px-4 py-3">
                <div className="space-y-0.5">
                  <Label className="text-sm font-medium text-[#121826]">Agent Status</Label>
                  <div className="text-xs text-muted-foreground">
                    Toggle to activate/deactivate this agent.
                  </div>
                </div>
                <Switch
                  checked={isAgentActive}
                  onCheckedChange={handleToggle}
                  disabled={isToggling}
                  aria-label="Agent status"
                />
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:w-[520px]">
                <Card className="border-muted/60">
                  <CardContent className="p-4">
                    <div className="text-xs text-muted-foreground">Active Shipments</div>
                    <div className="text-xl font-semibold text-[#121826]">{activeCount}</div>
                  </CardContent>
                </Card>

                <Card className="border-muted/60">
                  <CardContent className="p-4">
                    <div className="text-xs text-muted-foreground">On-time Rate</div>
                    <div className="text-xl font-semibold text-[#121826]">—</div>
                  </CardContent>
                </Card>

                <Card className="border-muted/60">
                  <CardContent className="p-4">
                    <div className="text-xs text-muted-foreground">Total Shipments</div>
                    <div className="text-xl font-semibold text-[#121826]">{totalCount}</div>
                  </CardContent>
                </Card>

                <Card className="border-muted/60">
                  <CardContent className="p-4">
                    <div className="text-xs text-muted-foreground flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" /> Last Update
                    </div>
                    <div className="text-sm font-medium text-[#121826]">
                      {latestCreatedAt ? new Date(latestCreatedAt).toLocaleString() : "—"}
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="border-muted/60 lg:col-span-1">
          <CardHeader>
            <CardTitle className="text-base">Agent Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Agent Code</span>
              <span className="font-medium text-[#121826]">{agent.id.toUpperCase()}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Company</span>
              <span className="font-medium text-[#121826]">{agent.company || "—"}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Country</span>
              <span className="font-medium text-[#121826]">{agent.country}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Coverage</span>
              <span className="font-medium text-[#121826]">{agent.location}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Modes</span>
              <span className="font-medium text-[#121826]">Fcl • Air</span>
            </div>
            <div className="pt-2">
              <div className="text-muted-foreground mb-1">Internal Notes</div>
              <div className="rounded-md border p-3 text-[#121826]">
                Handles updates & documents for assigned shipments. Escalate exceptions via email + phone.
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-muted/60 lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base">Latest Active Shipments</CardTitle>

            <Button
              className="bg-orange-500 hover:bg-orange-600"
              onClick={() => router.push(`/admin/agentDetails/${encodeURIComponent(agent.id)}/shipments`)}
            >
              Show All Shipments
            </Button>
          </CardHeader>

          <CardContent>
            <div className="rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40">
                    <TableHead className="text-[#9b9b9b]">B/L Number</TableHead>
                    <TableHead className="text-[#9b9b9b]">ROUTE</TableHead>
                    <TableHead className="text-[#9b9b9b]">STATUS</TableHead>
                    <TableHead className="text-[#9b9b9b]">CREATED DATE</TableHead>
                  </TableRow>
                </TableHeader>

                <TableBody>
                  {latestShipments.map((shipment) => (
                    <TableRow
                      key={shipment.id}
                      className="cursor-pointer"
                      onClick={() => router.push(`/shipments/${encodeURIComponent(shipment.id)}`)}
                    >
                      <TableCell className="font-medium text-[#121826]">{shipment.blNumber}</TableCell>
                      <TableCell className="text-[#111827]">{shipment.route}</TableCell>
                      <TableCell>
                        <StatusPill status={shipment.status} />
                      </TableCell>
                      <TableCell className="text-[#111827]">
                        {shipment.createdAt ? new Date(shipment.createdAt).toLocaleDateString() : "—"}
                      </TableCell>
                    </TableRow>
                  ))}

                  {latestShipments.length === 0 && (
                    <TableRow>
                      <TableCell
                        colSpan={4}
                        className="text-center text-sm text-muted-foreground py-10"
                      >
                        No shipments found.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>

            <div className="mt-3 text-xs text-muted-foreground">
              Active shipments count:{" "}
              <span className="font-medium text-[#121826]">{activeCount}</span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
