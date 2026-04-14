"use client"

import * as React from "react"
import { useParams, useSearchParams } from "next/navigation"
import ShipmentDetails from "@/components/shipment/ShipmentDetails"
import { useShipmentDetails } from "@/hooks/useShipmentDetails"
import { updateShipmentStatus } from "@/lib/api/shipments"
import { getSessionToken } from "@/lib/session"
import { invalidateShipmentsCache } from "@/hooks/useShipments"
import { invalidateShipmentCache } from "@/services/shipmentService"
import type { ShipmentApiStatus } from "@/types/shipment"

export default function AdminShipmentDetailsPage() {
  const params = useParams<{ id: string }>()
  const searchParams = useSearchParams()
  const shipmentId = params?.id ? decodeURIComponent(params.id) : undefined
  const fromAgentId = searchParams.get("fromAgent") || undefined
  const isFromAgent = Boolean(fromAgentId)
  const { data, loading, error, refetch } = useShipmentDetails(shipmentId, { fromAgentId })
  const [isUpdating, setIsUpdating] = React.useState(false)
  const [updateError, setUpdateError] = React.useState<string | null>(null)

  const handleUpdateShipment = async (payload: {
    status: ShipmentApiStatus
    location: string
    description: string
    eventDate: Date
  }) => {
    if (!data) return

    const token = getSessionToken()
    if (!token) {
      throw new Error("Missing authorization token.")
    }

    setIsUpdating(true)
    setUpdateError(null)

    try {
      await updateShipmentStatus(
        data.id,
        {
          status: payload.status,
          location: payload.location,
          last_event_description: payload.description,
          event_date: new Date(payload.eventDate).toISOString(),
        },
        token
      )

      invalidateShipmentCache(data.id)
      invalidateShipmentsCache()
      refetch()
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to update shipment status."
      setUpdateError(message)
      throw err
    } finally {
      setIsUpdating(false)
    }
  }

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-6 py-8">
        <div className="flex h-64 items-center justify-center text-gray-500">
          Loading shipments...
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="max-w-7xl mx-auto px-6 py-8">
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      </div>
    )
  }

  if (!data) {
    return (
      <div className="max-w-7xl mx-auto px-6 py-8">
        <div className="rounded-xl border bg-white px-4 py-6 text-sm text-gray-500">
          Shipment not found.
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-7xl mx-auto px-6 py-8">
      <ShipmentDetails
        shipment={data}
        mode={isFromAgent ? "view" : "edit"}
        onUpdate={isFromAgent ? undefined : handleUpdateShipment}
        isUpdating={isUpdating}
        updateError={updateError}
      />
    </div>
  )
}
