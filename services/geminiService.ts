import { GoogleGenAI, Type } from "@google/genai";
import type { DocumentElement, Language } from '../types';

if (!process.env.API_KEY) {
    throw new Error("API_KEY environment variable is not set.");
}

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

const RECONSTRUCTION_SCHEMA = {
  type: Type.ARRAY,
  items: {
    type: Type.OBJECT,
    properties: {
      type: {
        type: Type.STRING,
        enum: ['text_element', 'image_element', 'line_element', 'table_element'],
        description: 'The type of the element.',
      },
      content: {
        type: Type.STRING,
        description: 'For text, the actual text content. For images, a brief description. For tables and lines, this can be empty.',
      },
      style: {
        type: Type.OBJECT,
        properties: {
          top: { type: Type.NUMBER, description: 'Vertical position from the top as a percentage (0-100).' },
          left: { type: Type.NUMBER, description: 'Horizontal position from the left as a percentage (0-100).' },
          width: { type: Type.NUMBER, description: 'Width of the element as a percentage (0-100).' },
          height: { type: Type.NUMBER, description: 'Height of the element as a percentage (0-100).' },
          fontSize: { type: Type.NUMBER, description: 'For text or table elements, font size as a percentage of the page height (e.g., 2.5 for 2.5vh). Omit for non-text.' },
          fontWeight: { type: Type.STRING, enum: ['normal', 'bold'], description: 'For text, the font weight. Omit for non-text.' },
          textAlign: { type: Type.STRING, enum: ['left', 'right', 'center'], description: 'For text, the text alignment. Omit for non-text.' },
        },
        required: ['top', 'left', 'width', 'height'],
      },
      rows: {
          type: Type.ARRAY,
          description: "For 'table_element' only. An array of rows in the table.",
          items: {
              type: Type.OBJECT,
              properties: {
                  cells: {
                      type: Type.ARRAY,
                      items: {
                          type: Type.OBJECT,
                          properties: {
                              content: { type: Type.STRING },
                              style: {
                                  type: Type.OBJECT,
                                  properties: {
                                      fontWeight: { type: Type.STRING, enum: ['normal', 'bold'] },
                                      textAlign: { type: Type.STRING, enum: ['left', 'right', 'center'] },
                                      colSpan: { type: Type.INTEGER, description: "For table cells, the number of columns this cell spans." },
                                      backgroundColor: { type: Type.STRING, description: "The background color of the cell as a hex code (e.g., '#4472C4'). Omit if no color." },
                                      color: { type: Type.STRING, description: "The text color of the cell as a hex code (e.g., '#FFFFFF'). Omit if default." }
                                  }
                              }
                          },
                          required: ['content']
                      }
                  }
              },
              required: ['cells']
          }
      }
    },
    required: ['type', 'content', 'style'],
  },
};

export async function reconstructDocumentFromImage(base64Image: string): Promise<DocumentElement[]> {
  const MAX_RETRIES = 3;
  let lastError: unknown;

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const mimeType = base64Image.substring(base64Image.indexOf(":") + 1, base64Image.indexOf(";"));
      const imageData = base64Image.split(',')[1];
      
      const reconstructionPrompt = `Your task is to analyze the document image and extract all content into a structured JSON array following the provided schema.

1.  **Identify Elements:** Accurately identify and extract all 'text_element', 'image_element', 'line_element', and 'table_element'.

2.  **Tables are Key:**
    *   **Visual Structure First:** A 'table_element' MUST have a clear visual grid structure defined by borders around its cells.
    *   **CRITICAL:** A "Table of Contents" is usually a LIST, not a table. Do NOT use 'table_element' for a Table of Contents unless it is drawn inside a grid with visible borders.
    *   When you correctly identify a visual table, extract the content of every single cell.
    *   For each cell, determine its text content, and optionally its styling ('fontWeight', 'textAlign', 'colSpan', 'backgroundColor', 'color').

3.  **Positioning & Sizing (Crucial):**
    *   For every element, you MUST provide its position and size ('top', 'left', 'width', 'height') as percentages (0-100) relative to the page.

4.  **Text Styling:**
    *   For text elements and table cells, you MUST provide 'fontSize', 'fontWeight', and 'textAlign' where applicable.

5.  **Color Extraction Rules:**
    *   **Defaults:** For standard black text on a white background, OMIT the 'color' and 'backgroundColor' properties.
    *   **Background Color:** If a cell has a non-white background, you MUST provide a 'backgroundColor' property with its hex code (e.g., '#4472C4').
    *   **Text Color:** Only add a 'color' property if the text is NOT black (e.g., for white text, add 'color': '#FFFFFF').
    *   **CRITICAL:** If you specify a light text color (like '#FFFFFF'), you MUST also specify a contrasting dark 'backgroundColor'.

6.  **Output Format:**
    *   Your entire response MUST be ONLY the JSON array. Do not include any other text, comments, or markdown formatting.
    *   If the image is blank or contains no discernible content, return an empty array: [].`;

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: imageData,
              },
            },
            {
              text: reconstructionPrompt,
            },
          ],
        },
        config: {
          responseMimeType: 'application/json',
          responseSchema: RECONSTRUCTION_SCHEMA,
        },
      });

      const jsonText = response.text.trim();
      if (!jsonText) {
          throw new Error("The AI service returned an empty response.");
      }
      const result = JSON.parse(jsonText);
      return result as DocumentElement[];
    } catch (error) {
      lastError = error;
      console.error(`Attempt ${attempt}/${MAX_RETRIES} failed during document reconstruction:`, JSON.stringify(error, null, 2));
      if (attempt < MAX_RETRIES) {
        const delay = Math.pow(2, attempt - 1) * 1000; // 1s, 2s
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  }

  let userFriendlyMessage = 'An unexpected error occurred during reconstruction after multiple attempts.';
  if (lastError && typeof lastError === 'object') {
      const status = 'status' in lastError ? (lastError as any).status : null;
      // FIX: Safely access the 'message' property from the unknown error object.
      const originalMessage = 'message' in lastError && typeof (lastError as any).message === 'string' ? (lastError as any).message : '';
      const message = originalMessage.toLowerCase();

      if (status === 429) {
          userFriendlyMessage = "The AI service is temporarily busy (rate limit exceeded). Please try again in a few moments.";
      } else if (message.includes('fetch') || message.includes('network')) {
          userFriendlyMessage = "A network error occurred. Please check your internet connection and try again.";
      } else if (status === 500 || message.includes('rpc') || message.includes('empty response')) {
          userFriendlyMessage = "The AI service seems to be under heavy load or experiencing issues. Please try again later.";
      } else if (originalMessage) {
          userFriendlyMessage = `The AI service returned an error: ${originalMessage}`;
      }
  }
  throw new Error(userFriendlyMessage);
}


const TRANSLATION_SCHEMA = {
    type: Type.OBJECT,
    properties: {
        translations: {
            type: Type.ARRAY,
            items: { type: Type.STRING }
        }
    },
    required: ['translations']
}

export async function translateDocumentElements(document: DocumentElement[], targetLanguage: Language): Promise<DocumentElement[]> {
  const contentToTranslate: string[] = [];
  const originalLocations: { docIndex: number; rowIndex?: number; cellIndex?: number }[] = [];

  document.forEach((el, docIndex) => {
    if (el.type === 'text_element' && el.content.trim() !== '') {
      contentToTranslate.push(el.content);
      originalLocations.push({ docIndex });
    } else if (el.type === 'table_element' && el.rows) {
        el.rows.forEach((row, rowIndex) => {
            row.cells.forEach((cell, cellIndex) => {
                if (cell.content.trim() !== '') {
                    contentToTranslate.push(cell.content);
                    originalLocations.push({ docIndex, rowIndex, cellIndex });
                }
            });
        });
    }
  });
  
  if(contentToTranslate.length === 0) return [...document];

  const MAX_RETRIES = 3;
  let lastError: unknown;

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const langName = targetLanguage === 'fa' ? 'Persian (Farsi)' : 'English';

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: `You are an expert translator. Translate each string in the following array into ${langName}. Preserve the original order. Return a JSON object containing a single key "translations" with the array of translated strings, strictly following the provided schema. Original texts: ${JSON.stringify(contentToTranslate)}`,
        config: {
            responseMimeType: 'application/json',
            responseSchema: TRANSLATION_SCHEMA,
        }
      });

      const jsonText = response.text.trim();
      const result = JSON.parse(jsonText);
      const translatedTexts = result.translations as string[];

      if (translatedTexts.length !== contentToTranslate.length) {
          throw new Error("Translation did not return the correct number of items.");
      }

      const newDocument = JSON.parse(JSON.stringify(document)); 

      translatedTexts.forEach((translatedText, i) => {
          const loc = originalLocations[i];
          if (loc.rowIndex !== undefined && loc.cellIndex !== undefined) {
              newDocument[loc.docIndex].rows[loc.rowIndex].cells[loc.cellIndex].content = translatedText;
          } else {
              newDocument[loc.docIndex].content = translatedText;
          }
      });

      if (targetLanguage === 'fa') {
        newDocument.forEach((element: DocumentElement) => {
            if (element.type === 'text_element') {
                if (element.style.textAlign === 'left') {
                    element.style.textAlign = 'right';
                } else if (element.style.textAlign === 'right') {
                    element.style.textAlign = 'left';
                }
            } else if (element.type === 'table_element' && element.rows) {
                element.rows.forEach(row => {
                    row.cells.forEach(cell => {
                        if (!cell.style) cell.style = {};
                        if (cell.style.textAlign === 'left') {
                            cell.style.textAlign = 'right';
                        } else if (cell.style.textAlign === 'right') {
                            cell.style.textAlign = 'left';
                        } else if (!cell.style.textAlign) {
                            cell.style.textAlign = 'right';
                        }
                    });
                });
            }
        });
      }

      return newDocument;
    } catch (error) {
      lastError = error;
      console.error(`Attempt ${attempt}/${MAX_RETRIES} failed during translation:`, JSON.stringify(error, null, 2));
      if (attempt < MAX_RETRIES) {
          const delay = Math.pow(2, attempt - 1) * 1000;
          await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  }

  let userFriendlyMessage = 'An unexpected error occurred during translation after multiple attempts.';
    if (lastError && typeof lastError === 'object') {
        const status = 'status' in lastError ? (lastError as any).status : null;
        // FIX: Safely access the 'message' property from the unknown error object.
        const originalMessage = 'message' in lastError && typeof (lastError as any).message === 'string' ? (lastError as any).message : '';
        const message = originalMessage.toLowerCase();

        if (status === 429) {
            userFriendlyMessage = "The translation service is temporarily busy (rate limit exceeded). Please try again in a few moments.";
        } else if (message.includes('fetch') || message.includes('network')) {
            userFriendlyMessage = "A network error occurred during translation. Please check your internet connection and try again.";
        } else if (status === 500 || message.includes('rpc') || message.includes('empty response')) {
            userFriendlyMessage = "The translation service seems to be under heavy load or experiencing issues. Please try again later.";
        } else if (originalMessage) {
            userFriendlyMessage = `The AI service returned an error during translation: ${originalMessage}`;
        }
    }
  throw new Error(userFriendlyMessage);
}

/**
 * Escapes a string for use in a CSV file. If the string contains a comma,
 * double quote, or newline, it will be wrapped in double quotes, and any
 * existing double quotes will be escaped by doubling them.
 * @param content The string content of a single cell.
 * @returns The escaped and formatted string for the CSV cell.
 */
function escapeCsvCell(content: string): string {
  if (content == null) {
    return '';
  }
  
  const strContent = String(content);

  if (strContent.includes(',') || strContent.includes('"') || strContent.includes('\n')) {
    const escapedContent = strContent.replace(/"/g, '""');
    return `"${escapedContent}"`;
  }
  
  return strContent;
}


/**
 * Finds all table elements in a document and converts each one into a CSV string.
 * @param document An array of DocumentElement objects representing a page.
 * @returns An array of strings, where each string is the CSV representation of a table.
 */
export function exportTableData(document: DocumentElement[]): string[] {
  const tableElements = document.filter(
    el => el.type === 'table_element' && el.rows && el.rows.length > 0
  );

  if (tableElements.length === 0) {
    return [];
  }

  const csvs = tableElements.map(table => {
    if (!table.rows) return '';

    const csvRows = table.rows.map(row => 
      row.cells.map(cell => escapeCsvCell(cell.content)).join(',')
    );

    return csvRows.join('\n');
  });

  return csvs;
}
