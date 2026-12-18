export type StockTransactionType = 'IMPORT' | 'EXPORT';

export interface InventoryProductOption {
  id: number;
  productName: string;
  productCode: string | null;
  displayLabel: string;
}

export interface InventoryDistributorOption {
  distributorId: string;
  distributorName: string;
  distributorType: string;
  displayLabel: string;
}

export interface StockTransactionPayload {
  productId: number;
  qty: number;
  price: number;
  unit: string | null;
  unitType?: string | null;
  distributorId: string;
  remarks: string | null;
  transactionDate: string;
  createdBy: number;
  createdDate: string;
}
