"use client"

import * as React from "react"
import { useParams, useSearchParams } from "next/navigation"
import ShipmentDetails from "@/components/shipment/ShipmentDetails"
import { useShipmentDetails } from "@/hooks/useShipmentDetails"
import { updateShipmentStatus } from "@/lib/api/shipments"
import { getSessionToken } from "@/lib/session"
import { adjustAgentActiveShipmentsByName } from "@/hooks/useAgents"
import { updateShipmentItem } from "@/hooks/useShipments"
import { updateShipmentCache } from "@/services/shipmentService"
import type { Shipment, ShipmentApiStatus } from "@/types/shipment"
import { mapShipmentStatus } from "@/lib/statusMapper"
import { showError } from "@/lib/utils/showError"
import { showSuccess } from "@/lib/utils/showSuccess"
import { syncShipmentStatusAcrossAgentCaches } from "@/services/agentService"

function formatEventDateForApi(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

function normalizeEventDate(value: unknown, fallback: string) {
  if (typeof value !== "string" || !value.trim()) return fallback
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? fallback : parsed.toISOString()
}

function readUpdatedShipmentPayload(response: unknown) {
  if (!response || typeof response !== "object") return null
  if ("data" in response && response.data && typeof response.data === "object") {
    return response.data as Record<string, unknown>
  }

  return response as Record<string, unknown>
}

export default function AdminShipmentDetailsPage() {
  const params = useParams<{ id: string }>()
  const searchParams = useSearchParams()
  const shipmentId = params?.id ? decodeURIComponent(params.id) : undefined
  const fromAgentId = searchParams.get("fromAgent") || undefined
  const isFromAgent = Boolean(fromAgentId)
  const { data, loading, error } = useShipmentDetails(shipmentId, { fromAgentId })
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

    const previousShipment = data
    const normalizedStatus = payload.status
    const normalizedLocation = payload.location.trim()
    const normalizedDescription = payload.description.trim()
    const nextEventDate = new Date(payload.eventDate).toISOString()
    const nextEventDateForApi = formatEventDateForApi(payload.eventDate)
    const nextStatusLabel = mapShipmentStatus(normalizedStatus) as Shipment["status"]
    const wasDelivered = previousShipment.rawStatus === "delivered"
    const willBeDelivered = normalizedStatus === "delivered"
    const activeShipmentsDelta = wasDelivered === willBeDelivered ? 0 : willBeDelivered ? -1 : 1

    updateShipmentItem({
      id: data.id,
      status: normalizedStatus,
      last_event_description: normalizedDescription,
      location: normalizedLocation,
      event_date: nextEventDate,
    })
    syncShipmentStatusAcrossAgentCaches(data.id, normalizedStatus)
    adjustAgentActiveShipmentsByName(previousShipment.agent, activeShipmentsDelta)
    updateShipmentCache(data.id, {
      ...data,
      status: nextStatusLabel,
      rawStatus: normalizedStatus,
      trackingEvents: [
        {
          id: `${data.id}-event-${Date.now()}`,
          status: nextStatusLabel,
          location: normalizedLocation,
          description: normalizedDescription,
          eventDate: nextEventDate,
          createdAt: nextEventDate,
        },
        ...data.trackingEvents,
      ],
    })

    try {
      const response = await updateShipmentStatus(
        data.id,
        {
          status: normalizedStatus,
          location: normalizedLocation,
          last_event_description: normalizedDescription,
          event_date: nextEventDateForApi,
        },
        token
      )
      const updatedShipment = readUpdatedShipmentPayload(response)
      const resolvedStatus = (updatedShipment?.status as ShipmentApiStatus | undefined) ?? normalizedStatus
      const resolvedLocation =
        typeof updatedShipment?.location === "string" ? updatedShipment.location.trim() : normalizedLocation
      const resolvedDescription =
        typeof updatedShipment?.last_event_description === "string"
          ? updatedShipment.last_event_description.trim()
          : normalizedDescription
      const resolvedEventDate = normalizeEventDate(updatedShipment?.event_date, nextEventDate)
      const resolvedStatusLabel = mapShipmentStatus(resolvedStatus) as Shipment["status"]

      updateShipmentItem({
        id: data.id,
        status: resolvedStatus,
        location: resolvedLocation,
        last_event_description: resolvedDescription,
        event_date: resolvedEventDate,
      })
      syncShipmentStatusAcrossAgentCaches(data.id, resolvedStatus)
      updateShipmentCache(data.id, (current) =>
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
      )
      showSuccess("Shipment updated successfully")
    } catch {
      updateShipmentItem({
        id: previousShipment.id,
        status: previousShipment.rawStatus,
      })
      syncShipmentStatusAcrossAgentCaches(previousShipment.id, previousShipment.rawStatus)
      adjustAgentActiveShipmentsByName(previousShipment.agent, activeShipmentsDelta * -1)
      updateShipmentCache(previousShipment.id, previousShipment)
      const message = "Failed to update shipment status"
      setUpdateError(message)
      showError(message)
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
