export type ProductManagementTab = 'category' | 'subcategory' | 'product';

export type RecordStatusFilter = 'active' | 'inactive' | 'all';

export interface CategoryRecord {
  id: number;
  tenantId?: number | string | null;
  categoryName: string;
  description: string | null;
  displayOrder: number;
  isActive: boolean;
  createdBy: number | null;
  createdDate: string;
  updatedBy: number | null;
  updatedDate: string | null;
}

export interface SubCategoryRecord {
  id: number;
  tenantId?: number | string | null;
  categoryId: number;
  categoryName: string | null;
  subCategoryCode: string | null;
  subCategoryName: string;
  description: string | null;
  displayOrder: number;
  isActive: boolean;
  createdBy: number | null;
  createdDate: string;
  updatedBy: number | null;
  updatedDate: string | null;
}

export interface ProductRecord {
  id: number;
  tenantId?: number | string | null;
  productName: string;
  productCode: string | null;
  description: string | null;
  categoryId: number | null;
  categoryName: string | null;
  subCategoryId: number | null;
  subCategoryName: string | null;
  brandName: string | null;
  productType: string | null;
  isActive: boolean;
  createdBy: number | null;
  createdDate: string | null;
  updatedBy: number | null;
  updatedDate: string | null;
}

export interface CreateCategoryPayload {
  tenantId?: number | string | null;
  categoryName: string;
  description?: string | null;
  displayOrder: number;
  isActive: boolean;
  createdBy?: number | null;
}

export interface UpdateCategoryPayload {
  tenantId?: number | string | null;
  categoryName: string;
  description?: string | null;
  displayOrder: number;
  isActive: boolean;
  updatedBy?: number | null;
}

export interface CreateSubCategoryPayload {
  tenantId?: number | string | null;
  categoryId: number;
  subCategoryCode?: string | null;
  subCategoryName: string;
  description?: string | null;
  displayOrder: number;
  isActive: boolean;
  createdBy?: number | null;
}

export interface UpdateSubCategoryPayload {
  tenantId?: number | string | null;
  categoryId: number;
  subCategoryCode?: string | null;
  subCategoryName: string;
  description?: string | null;
  displayOrder: number;
  isActive: boolean;
  updatedBy?: number | null;
}

export interface CreateProductPayload {
  tenantId?: number | string | null;
  productName: string;
  productCode?: string | null;
  description?: string | null;
  categoryId?: number | null;
  subCategoryId?: number | null;
  brandName?: string | null;
  productType?: string | null;
  isActive: boolean;
  createdBy?: number | null;
}

export interface UpdateProductPayload {
  tenantId?: number | string | null;
  productName: string;
  productCode?: string | null;
  description?: string | null;
  categoryId?: number | null;
  subCategoryId?: number | null;
  brandName?: string | null;
  productType?: string | null;
  isActive: boolean;
  updatedBy?: number | null;
}
