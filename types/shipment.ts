// app/src/types/shipment.ts

export type ShipmentStatus = "Pending" | "In Transit" | "Delivered" | "Exceptions";

export type ShipmentUIStatus = "Pending" | "In Transit" | "Delivered" | "Exception";

export type ShipmentUI = {
  id: number;
  blNumber: string;
  route: string;
  carrier: string;
  status: ShipmentUIStatus;
  createdAt: string;
};

export type ShipmentApiPerson = {
  id?: number | string;
  name?: string;
  email?: string;
};

export type ShipmentApiCarrier = {
  name?: string;
};

export type ShipmentApiItem = {
  id?: number | string;
  bl_number?: string;
  pol_city?: string;
  pol_country?: string;
  pod_city?: string;
  pod_country?: string;
  created_at?: string;
  createdAt?: string;
  status?: string;
  salesman?: string | ShipmentApiPerson;
  salesman_id?: number | string;
  salesmanId?: number | string;
  salesman_name?: string;
  salesmanName?: string;
  user_id?: number | string;
  userId?: number | string;
  user?: ShipmentApiPerson;
  created_by?: number | string;
  createdBy?: number | string;
  created_by_name?: string;
  createdByName?: string;
  created_by_user_id?: number | string;
  createdByUserId?: number | string;
  created_by_user?: ShipmentApiPerson;
  shippingLine?: ShipmentApiCarrier;
  shipping_line?: ShipmentApiCarrier;
};

export type ShipmentApiMeta = {
  current_page?: number;
  currentPage?: number;
  last_page?: number;
  lastPage?: number;
  per_page?: number;
  perPage?: number;
  total?: number;
};

export type ShipmentApiLinks = {
  first?: string | null;
  last?: string | null;
  prev?: string | null;
  next?: string | null;
};

export type ShipmentIndexRequest = {
  filters: Record<string, unknown>;
  orderBy: string;
  orderByDirection: "asc" | "desc";
  perPage: number;
  paginate: 0 | 1;
  deleted: boolean;
};

export type ShipmentIndexResponse = {
  data: ShipmentApiItem[];
  meta?: ShipmentApiMeta;
  links?: ShipmentApiLinks;
  message?: string;
};

export type ContainerItem = {
  id: string;
  type: string; // "20" | "40"
};

export type TrackingEvent = {
  id: string;
  status: ShipmentStatus;
  location: string;
  description: string;
  eventDate: string; // ISO string
  createdAt: string; // ISO string (when the event was saved)
};

export type Shipment = {
  id: string;
  blNumber: string;

  salesman: string;
  shipper: string;
  consignee: string;
  agent?: string;

  polCountry: string;
  polCity: string;
  podCountry: string;
  podCity: string;

  carrier: string;

  containers: ContainerItem[];
  documents: string[];

  status: ShipmentStatus;
  createdAt: string; // ISO

  // role visibility
  createdByUserId: string;

  // tracking history
  trackingEvents: TrackingEvent[];
};
