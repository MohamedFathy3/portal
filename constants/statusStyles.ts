export const STATUS_STYLES = {
  "In Transit": "border-purple-600 bg-purple-100 text-purple-700",
  Pending: "border-amber-500 bg-amber-100 text-amber-700",
  Delivered: "border-emerald-500 bg-emerald-100 text-emerald-700",
  Cancelled: "border-red-500 bg-red-50 text-red-700",
  "On The Way": "border-blue-500 bg-blue-100 text-blue-700",
  Arrived: "border-indigo-500 bg-indigo-100 text-indigo-700",
    Exception: "border-red-600 bg-red-100 text-red-700", // Add this

} as const;
