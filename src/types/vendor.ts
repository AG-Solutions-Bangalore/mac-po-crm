export type VendorStatus = 'Active' | 'Inactive'

export interface StateOption {
  value: string
  label: string
}

export interface VendorRecord {
  id: number | string
  vendor_name: string
  vendor_gst?: string | null
  vendor_address?: string | null
  vendor_state: string
  vendor_contact_name?: string | null
  vendor_contact_mobile: string
  vendor_contact_alternate_mobile?: string | null
  vendor_status?: string | number | boolean | null
  created_at?: string
  updated_at?: string
  [key: string]: unknown
}

export interface CreateVendorPayload {
  vendor_name: string
  vendor_gst?: string
  vendor_address?: string
  vendor_state: string
  vendor_contact_name?: string
  vendor_contact_mobile: string
  vendor_contact_alternate_mobile?: string
}

export interface UpdateVendorPayload extends CreateVendorPayload {
  vendor_status: string
}

export interface UpdateVendorStatusPayload {
  vendor_status: string
}
