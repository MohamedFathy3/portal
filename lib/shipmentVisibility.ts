import type { Session } from "@/lib/session";
import type { ShipmentApiItem } from "@/types/shipment";

type ShipmentViewer = Pick<Session, "role" | "userId"> | null;

function normalizeValue(value: unknown) {
  return String(value ?? "").trim();
}

export function filterShipmentsByUser(
  shipments: ShipmentApiItem[],
  user: ShipmentViewer
) {
  if (!user) return [];
  if (user.role === "admin") return shipments;

  const currentUserId = normalizeValue(user.userId);
  if (!currentUserId) return [];

  return shipments.filter((shipment) => {
    const shipmentUserId =
      typeof shipment.user === "object" && shipment.user !== null
        ? normalizeValue(shipment.user.id)
        : "";

    return shipmentUserId === currentUserId;
  });
}

export function attachShipmentUser(
  shipment: ShipmentApiItem,
  user: ShipmentViewer & { username?: string }
) {
  if (!user || shipment.user) {
    return shipment;
  }

  const userId = normalizeValue(user.userId);
  if (!userId) {
    return shipment;
  }

  return {
    ...shipment,
    user: {
      id: userId,
      name: user.username,
    },
    user_id: shipment.user_id ?? userId,
    userId: shipment.userId ?? userId,
  };
}
