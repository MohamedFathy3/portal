// app/src/types/shipment.ts

export type ShipmentStatus =
  | "Pending"
  | "In Transit"
  | "On The Way"
  | "Arrived"
  | "Delivered"
  | "Cancelled"
  | "Exceptions";
export type ShipmentApiStatus =
  | "draft"
  | "in_transit"
  | "on_the_way"
  | "arrived"
  | "delivered"
  | "cancelled";

export type ShipmentUIStatus =
  | "Pending"
  | "In Transit"
  | "On The Way"
  | "Arrived"
  | "Delivered"
  |"Exception"
  | "Cancelled";

export type ShipmentUI = {
  id: number;
  blNumber: string;
  route: string;
  carrier: string;
  status: ShipmentUIStatus;
  createdAt: string;
  rawStatus: ShipmentApiStatus;
};

export type ShipmentApiPerson = {
  id?: number | string;
  name?: string;
  email?: string;
};

export type ShipmentApiCarrier = {
  id?: number | string;
  name?: string;
};

export type ShipmentApiAgent = {
  id?: number | string;
  name?: string;
};

export type ShipmentApiContainer = {
  id?: string;
  type?: string;
};

export type ShipmentApiTrackingEvent = {
  id?: number | string;
  status?: string;
  location?: string;
  last_event_description?: string;
  description?: string;
  event_date?: string;
  eventDate?: string;
  created_at?: string;
  createdAt?: string;
};

export type ShipmentApiItem = {
  id?: number | string;
  bl_number?: string;
  shipper?: string;
  consignee?: string;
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
  agent?: string | ShipmentApiAgent;
  container?: ShipmentApiContainer[];
  containers?: ShipmentApiContainer[];
  file?: string[] | number | null;
  files?: string[];
  documents?: string[];
  last_event_description?: string;
  event_date?: string;
  location?: string;
  tracking_events?: ShipmentApiTrackingEvent[];
  trackingEvents?: ShipmentApiTrackingEvent[];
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

export type ShipmentDetailsResponse =
  | ShipmentApiItem
  | {
      data?: ShipmentApiItem;
      message?: string;
    };

export type UpdateShipmentStatusPayload = {
  status: ShipmentApiStatus;
  location: string;
  last_event_description: string;
  event_date: string;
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
  rawStatus: ShipmentApiStatus;
  createdAt: string; // ISO

  // role visibility
  createdByUserId: string;

  // tracking history
  trackingEvents: TrackingEvent[];
};
