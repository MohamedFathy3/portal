"use client";

export type ContainerFormValue = { id: string; type: string };

export type ShipmentPreviewData = {
  bl_number: string;
  salesman: string;
  shipper: string;
  consignee: string;
  agent_id?: number;
  shipping_line_id?: number;
  pol_country: string;
  pol_city: string;
  pod_country: string;
  pod_city: string;
  containers: ContainerFormValue[];
};

const PREVIEW_STORAGE_KEY = "shipment-preview-data";

function safeParse<T>(value: string | null): T | null {
  if (!value) return null;

  try {
    return JSON.parse(value) as T;
  } catch {
    return null;
  }
}

export function saveShipmentPreviewData(data: ShipmentPreviewData) {
  if (typeof window === "undefined") return;
  window.sessionStorage.setItem(PREVIEW_STORAGE_KEY, JSON.stringify(data));
}

export function readShipmentPreviewData() {
  if (typeof window === "undefined") return null;
  return safeParse<ShipmentPreviewData>(window.sessionStorage.getItem(PREVIEW_STORAGE_KEY));
}

export function clearShipmentPreviewData() {
  if (typeof window === "undefined") return;
  window.sessionStorage.removeItem(PREVIEW_STORAGE_KEY);
}
