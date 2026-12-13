export interface CompanyDetailsRecord {
  id: number;
  tenantId: string;
  companyName: string;
  phoneNo: string | null;
  email: string | null;
  addressLine1: string | null;
  addressLine2: string | null;
  city: string | null;
  state: string | null;
  createdBy: number | null;
  createdDate: string | null;
  updatedBy: number | null;
  updatedDate: string | null;
}

export interface CreateCompanyDetailsPayload {
  companyName: string;
  phoneNo: string | null;
  email: string | null;
  addressLine1: string | null;
  addressLine2: string | null;
  city: string | null;
  state: string | null;
  createdBy: number | null;
}

export interface UpdateCompanyDetailsPayload {
  companyName: string;
  phoneNo: string | null;
  email: string | null;
  addressLine1: string | null;
  addressLine2: string | null;
  city: string | null;
  state: string | null;
  updatedBy: number | null;
}
