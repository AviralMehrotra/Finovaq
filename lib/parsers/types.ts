export interface ExtractedRow {
  date: Date;
  dateStr: string;
  originalNarration: string;
  amount: number;
  type: "EXPENSE" | "INCOME";
}

export interface PDFTextItem {
  str: string;
  x: number;
  y: number;
}

export interface PDFGroupedLine {
  y: number;
  items: PDFTextItem[];
}

export interface StatementParser {
  name: string;
  bankName: string;
  detect(lines: PDFGroupedLine[]): boolean;
  parse(pdfDoc: any): Promise<ExtractedRow[]>;
}
