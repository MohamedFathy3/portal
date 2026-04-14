"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { Search, ArrowLeft } from "lucide-react"
import { useAgentDetails } from "@/hooks/useAgentDetails"
import { STATUS_STYLES } from "@/constants/statusStyles"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

function StatusPill({ status }: { status: string }) {
  return (
    <Badge variant="outline" className={STATUS_STYLES[status as keyof typeof STATUS_STYLES]}>
      {status}
    </Badge>
  )
}

export default function AgentShipmentsPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const router = useRouter()
  const { id } = React.use(params)
  const { agent, loading, error } = useAgentDetails(id)
  const [query, setQuery] = React.useState("")

  const shipments = React.useMemo(() => {
    if (!agent) return []

    const sorted = [...agent.shipments].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    )

    const q = query.trim().toLowerCase()
    if (!q) return sorted

    return sorted.filter((shipment) =>
      [shipment.blNumber, shipment.route, shipment.status, shipment.createdAt]
        .join(" ")
        .toLowerCase()
        .includes(q)
    )
  }, [agent, query])

  if (loading) {
    return (
      <div className="p-6">
        <Card className="border-muted/60">
          <CardContent className="p-6 text-sm text-muted-foreground">
            Loading shipments...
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

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between gap-3">
        <Button
          variant="ghost"
          className="gap-2"
          onClick={() => router.push(`/admin/agentDetails/${encodeURIComponent(agent.id)}`)}
        >
          <ArrowLeft className="h-4 w-4" />
          Back to profile
        </Button>

        <div className="text-sm text-muted-foreground">
          Shipment history for <span className="font-medium text-[#121826]">{agent.name}</span>
        </div>
      </div>

      <Card className="border-muted/60">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">All Shipments</CardTitle>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="relative w-full md:max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="Search B/L, route, status..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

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
                {shipments.map((shipment) => (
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

                {shipments.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center text-sm text-muted-foreground py-10">
                      No shipments found.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
