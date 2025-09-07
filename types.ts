export type ElementType = 'text_element' | 'image_element' | 'line_element' | 'table_element';

export interface StyleProperties {
  top: number;
  left: number;
  width: number;
  height: number;
  fontSize?: number;
  fontWeight?: 'normal' | 'bold';
  textAlign?: 'left' | 'right' | 'center';
}

export interface TableCell {
    content: string;
    style?: {
        fontWeight?: 'normal' | 'bold';
        textAlign?: 'left' | 'right' | 'center';
        colSpan?: number;
        backgroundColor?: string;
        color?: string;
    };
}

export interface TableRow {
    cells: TableCell[];
}


export interface DocumentElement {
  type: ElementType;
  content: string;
  style: StyleProperties;
  rows?: TableRow[];
}

export type Language = 'en' | 'fa';

export type PageStatus = 'pending' | 'processing' | 'completed' | 'error';

export interface Page {
  id: string; // A unique identifier for the page
  sourceImage: string;
  status: PageStatus;
  reconstructedDoc: DocumentElement[] | null;
  translatedDoc: DocumentElement[] | null; // Stores translated content
  displayLanguage: Language; // Tracks the current language for this page
  errorMessage?: string;
}