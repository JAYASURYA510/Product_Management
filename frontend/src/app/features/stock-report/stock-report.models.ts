export type StockTransactionFilterType = 'ALL' | 'IMPORT' | 'EXPORT';

export interface StockReportFilter {
  fromDate: string;
  toDate: string;
  stockType: string | null;
  categoryId: number | null;
  subCategoryId: number | null;
  productId: number | null;
  distributorId: string | null;
}

export interface StockReportSummary {
  totalProducts: number;
  totalRecords: number;
  totalImportCount: number;
  totalExportCount: number;
  totalInwardQty: number;
  totalOutwardQty: number;
  totalInwardValue: number;
  totalOutwardValue: number;
  balanceStock: number;
  totalStockValue: number;
}

export interface StockReportRecord {
  id: number;
  transactionNo: string;
  stockType: string;
  transactionDate: string;
  productId: number;
  productCode: string | null;
  productName: string;
  brandName: string | null;
  productType: string | null;
  categoryId: number | null;
  categoryName: string | null;
  subCategoryId: number | null;
  subCategoryCode: string | null;
  subCategoryName: string | null;
  distributorId: string | null;
  distributorName: string | null;
  distributorType: string | null;
  fromAddress: string | null;
  toAddress: string | null;
  qty: number;
  stockBefore: number;
  stockAfter: number;
  unit: string | null;
  unitType: string;
  price: number;
  total: number;
  balanceStock: number;
  stockValue: number;
  remarks: string | null;
}

export interface StockReportResponse {
  summary: StockReportSummary;
  records: StockReportRecord[];
}

export interface ReportCategoryOption {
  id: number;
  categoryName: string;
}

export interface ReportSubCategoryOption {
  id: number;
  categoryId: number;
  subCategoryName: string;
}

export interface ReportProductOption {
  id: number;
  productName: string;
  categoryId: number | null;
  subCategoryId: number | null;
}

export interface ReportDistributorOption {
  distributorId: string;
  distributorName: string;
}
