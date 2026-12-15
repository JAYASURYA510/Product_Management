export type DistributorType = 'SUPPLIER' | 'CUSTOMER' | 'BOTH';

export type DistributorTypeFilter = 'ALL' | DistributorType;

export type RecordStatusFilter = 'all' | 'active' | 'inactive';

export interface DistributorListItem {
  distributorId: string;
  distributorName: string;
  mobileNumber: string;
  email: string | null;
  city: string | null;
  state: string | null;
  distributorType: DistributorType | string;
  isActive: boolean;
}

export interface DistributorDetail extends DistributorListItem {
  address: string | null;
  pincode: string | null;
  createdDate?: string | null;
  updateDate?: string | null;
}

export interface CreateDistributorPayload {
  distributorName: string;
  mobileNumber: string;
  email: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  distributorType: DistributorType;
  createdBy: number;
}

export interface UpdateDistributorPayload {
  distributorName: string;
  mobileNumber: string;
  email: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  distributorType: DistributorType;
  isActive: boolean;
  updatedBy: number;
}
