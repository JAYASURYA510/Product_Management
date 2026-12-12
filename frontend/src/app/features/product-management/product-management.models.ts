export type ProductManagementTab = 'category' | 'subcategory' | 'product' | 'stock';

export type RecordStatusFilter = 'active' | 'inactive' | 'all';

export interface CategoryRecord {
  id: number;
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

export interface ProductStockRecord {
  id: number;
  productId: number;
  productName: string | null;
  productCode: string | null;
  qty: number;
  unit: string | null;
  price: number;
  total: number;
  remarks: string | null;
  isActive: boolean;
  createdBy: number | null;
  createdDate: string | null;
  updatedBy: number | null;
  updatedDate: string | null;
}

export interface CreateCategoryPayload {
  categoryName: string;
  description?: string | null;
  displayOrder: number;
  isActive: boolean;
  createdBy?: number | null;
}

export interface UpdateCategoryPayload {
  categoryName: string;
  description?: string | null;
  displayOrder: number;
  isActive: boolean;
  updatedBy?: number | null;
}

export interface CreateSubCategoryPayload {
  categoryId: number;
  subCategoryCode?: string | null;
  subCategoryName: string;
  description?: string | null;
  displayOrder: number;
  isActive: boolean;
  createdBy?: number | null;
}

export interface UpdateSubCategoryPayload {
  categoryId: number;
  subCategoryCode?: string | null;
  subCategoryName: string;
  description?: string | null;
  displayOrder: number;
  isActive: boolean;
  updatedBy?: number | null;
}

export interface CreateProductPayload {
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

export interface CreateProductStockPayload {
  productId: number;
  qty: number;
  unit?: string | null;
  price: number;
  total?: number | null;
  remarks?: string | null;
  isActive: boolean;
  createdBy?: number | null;
}

export interface UpdateProductStockPayload {
  productId: number;
  qty: number;
  unit?: string | null;
  price: number;
  total?: number | null;
  remarks?: string | null;
  isActive: boolean;
  updatedBy?: number | null;
}
