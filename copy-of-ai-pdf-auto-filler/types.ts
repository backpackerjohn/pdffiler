
export interface UploadedPdf {
  id: string; // A unique identifier for the PDF, typically the file name.
  name: string;
  fields: string[];
  fileBytes?: ArrayBuffer; // Will be populated during generation
}

export interface FilledPdf {
  name: string;
  blob: Blob;
}

export type DocumentType = 
  // Customer
  | 'driverLicense' 
  | 'insuranceCard'
  | 'registration'
  // New Car
  | 'newCarVin'
  | 'newCarOdometer'
  // Trade-in
  | 'tradeVin'
  | 'tradeOdometer';

export type DocumentImages = {
  [key in DocumentType]?: File;
};

export interface ExtractedData {
  // Customer Info
  firstName?: string;
  lastName?: string;
  address?: string;
  state?: string;
  dlNumber?: string;
  expirationDate?: string;
  insuranceCompany?: string;
  
  // New Car Info
  newCarVin?: string;
  newCarOdometer?: string;

  // Trade-in Info
  tradeVin?: string;
  tradeOdometer?: string;
  tradeYear?: string;
  tradeMake?: string;
  tradeModel?: string;
}

export interface FieldValueWithConfidence {
  value: string | boolean;
  confidence: 'high' | 'medium' | 'low';
  reasoning: string;
}

export interface ReviewablePdfData {
  fileName: string;
  fieldValues: {
    [key: string]: FieldValueWithConfidence;
  };
}

export interface Vehicle {
  year: string;
  make: string;
  model: string;
  trim: string;
  stockNumber: string;
  price: string;
  status: string; // 'New' or 'Used'
  // FIX: Add optional properties to support web search results which may include VIN and a details link.
  vin?: string;
  link?: string;
}

export interface InventorySearchFilters {
  make?: string;
  model?: string;
  trim?: string;
  year?: number;
  status?: 'New' | 'Used';
  priceLessThan?: number;
  priceGreaterThan?: number;
}

export interface SearchResult {
  text: string;
  vehicles?: Vehicle[];
  // FIX: Add optional sources property for web search results to display source URLs.
  sources?: {
    uri: string;
    title: string;
  }[];
}