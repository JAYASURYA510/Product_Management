export interface StickerCompanyOption {
  distributorId: string;
  distributorName: string;
  displayLabel: string;
  mobileNumber: string;
  email: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  distributorType: string;
  isActive: boolean;
}

export interface StickerGenerationRequest {
  fromDistributorId: string;
  toDistributorId: string;
  stickerCount: number;
  generationDate: string | null;
  createdBy: number;
  courierServiceName: string | null;
}

export interface StickerGenerationResponse {
  stickerGenerationId: string;
  fromDistributorId: string;
  fromDistributorName: string | null;
  toDistributorId: string;
  toDistributorName: string | null;
  stickerCount: number;
  generationDate: string;
  isActive: boolean;
  createdDate: string | null;
  courierServiceName: string | null;
}
