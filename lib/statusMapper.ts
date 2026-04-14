export function normalizeApiStatus(status: unknown) {
  const normalized = String(status ?? "").trim().toLowerCase().replaceAll(" ", "_");

  if (normalized === "in_transit" || normalized === "in transit") return "in_transit";
  if (normalized === "on_the_way" || normalized === "on the way") return "on_the_way";
  if (normalized === "arrived") return "arrived";
  if (normalized === "delivered") return "delivered";
  if (
    normalized === "cancelled" ||
    normalized === "canceled" ||
    normalized === "exception" ||
    normalized === "exceptions"
  ) {
    return "cancelled";
  }

  return "draft";
}

export const mapShipmentStatus = (status: string) => {
  switch (normalizeApiStatus(status)) {
    case "draft":
      return "Pending";
    case "in_transit":
      return "In Transit";
    case "on_the_way":
      return "On The Way";
    case "arrived":
      return "Arrived";
    case "delivered":
      return "Delivered";
    case "cancelled":
      return "Cancelled";
    default:
      return String(status ?? "");
  }
};
