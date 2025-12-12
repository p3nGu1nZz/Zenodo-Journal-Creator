export interface JournalConfig {
  communityId: string;
  year: number;
  journalTitle: string;
  fontStyle: FontStyle;
  includeAbstract: boolean;
}

export enum FontStyle {
  PALATINO = 'Palatino',
  TIMES = 'Times New Roman',
  COMPUTER_MODERN = 'Computer Modern',
  HELVETICA = 'Helvetica'
}

export enum GenerationStatus {
  IDLE = 'IDLE',
  FETCHING_DATA = 'FETCHING_DATA',
  GENERATING_EDITORIAL = 'GENERATING_EDITORIAL',
  COMPILING_PDF = 'COMPILING_PDF',
  SUCCESS = 'SUCCESS',
  ERROR = 'ERROR'
}

export interface ZenodoRecord {
  id: number;
  title: string;
  creators: { name: string }[];
  description?: string;
  publication_date: string;
  pdfUrl?: string;
  pdfBuffer?: ArrayBuffer;
  error?: string;
}

export interface ProcessingState {
  status: GenerationStatus;
  message: string;
  progress: number; // 0 to 100
  totalRecords: number;
  processedRecords: number;
  finalPdfUrl?: string;
}