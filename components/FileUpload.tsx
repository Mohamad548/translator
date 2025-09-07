import React, { useRef, useState } from 'react';

// Declare pdfjsLib to inform TypeScript it's available globally from the CDN script
declare const pdfjsLib: any;

/**
 * Optimizes an image by resizing it to a maximum dimension and converting it to a compressed JPEG.
 * @param base64Image The source image as a base64 string.
 * @returns A promise that resolves with the optimized image as a base64 JPEG string.
 */
export const optimizeImage = (base64Image: string): Promise<string> => {
    const MAX_DIMENSION = 1500;
    const JPEG_QUALITY = 0.9;

    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');

            if (!ctx) {
                return reject(new Error('Could not get canvas context for optimization.'));
            }

            let { width, height } = img;

            // Calculate new dimensions while maintaining aspect ratio
            if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
                if (width > height) {
                    height = Math.round((height * MAX_DIMENSION) / width);
                    width = MAX_DIMENSION;
                } else {
                    width = Math.round((width * MAX_DIMENSION) / height);
                    height = MAX_DIMENSION;
                }
            }

            canvas.width = width;
            canvas.height = height;
            ctx.drawImage(img, 0, 0, width, height);

            resolve(canvas.toDataURL('image/jpeg', JPEG_QUALITY));
        };
        img.onerror = () => reject(new Error('Failed to load image for optimization.'));
        img.src = base64Image;
    });
};


interface FileUploadProps {
  onFilesUpload: (base64Images: string[]) => void;
  disabled: boolean;
}

const FileUpload: React.FC<FileUploadProps> = ({ onFilesUpload, disabled }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [processingMessage, setProcessingMessage] = useState<string | null>(null);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setError(null);
    setProcessingMessage(null);

    if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onloadend = async () => {
        try {
            setProcessingMessage('Optimizing image...');
            const optimizedImage = await optimizeImage(reader.result as string);
            onFilesUpload([optimizedImage]);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to optimize image.');
        } finally {
            setProcessingMessage(null);
        }
      };
      reader.onerror = () => setError('Failed to read the image file.');
      reader.readAsDataURL(file);
    } else if (file.type === 'application/pdf') {
      handlePdfUpload(file);
    } else {
      setError('Please upload a valid image (PNG, JPG) or PDF file.');
    }
    
    event.target.value = ''; // Reset file input
  };
  
  const handlePdfUpload = async (file: File) => {
    setProcessingMessage('Processing PDF... This may take a moment.');
    try {
        pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.4.168/pdf.worker.min.mjs';
        
        const fileReader = new FileReader();
        fileReader.onload = async function() {
            try {
                const typedarray = new Uint8Array(this.result as ArrayBuffer);
                const pdf = await pdfjsLib.getDocument(typedarray).promise;
                const pageImages: string[] = [];

                for (let i = 1; i <= pdf.numPages; i++) {
                    setProcessingMessage(`Converting PDF to images... (page ${i} of ${pdf.numPages})`);
                    const page = await pdf.getPage(i);
                    const viewport = page.getViewport({ scale: 1.5 });
                    const canvas = document.createElement('canvas');
                    const context = canvas.getContext('2d');
                    if (!context) throw new Error('Could not get canvas context');
                    
                    canvas.height = viewport.height;
                    canvas.width = viewport.width;

                    await page.render({ canvasContext: context, viewport: viewport }).promise;
                    pageImages.push(canvas.toDataURL('image/jpeg', 0.95));
                }
                
                setProcessingMessage(`Optimizing ${pageImages.length} page(s)...`);
                const optimizedPages = await Promise.all(pageImages.map(optimizeImage));
                onFilesUpload(optimizedPages);

            } catch (err) {
                 setError(err instanceof Error ? err.message : 'An unknown error occurred while processing the PDF.');
            } finally {
                setProcessingMessage(null);
            }
        };
        fileReader.onerror = () => setError('Failed to read the PDF file.');
        fileReader.readAsArrayBuffer(file);
    } catch (err) {
        setError(err instanceof Error ? err.message : 'An unknown error occurred while loading the PDF processor.');
        setProcessingMessage(null);
    }
  };


  const handleClick = () => {
    fileInputRef.current?.click();
  };

  return (
    <div className="w-full max-w-2xl mx-auto p-6 bg-white dark:bg-slate-700 rounded-lg shadow-md border border-slate-200 dark:border-slate-600">
      <h2 className="text-xl font-semibold text-center text-slate-700 dark:text-slate-200 mb-4">Recreate a Document</h2>
      <p className="text-center text-slate-500 dark:text-slate-400 mb-6">Upload an image or a PDF. You can also paste an image directly (Ctrl+V).</p>
      <div className="flex flex-col items-center">
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileChange}
          className="hidden"
          accept="image/*,application/pdf"
          disabled={disabled}
        />
        <button
          onClick={handleClick}
          disabled={disabled}
          className="flex items-center justify-center px-6 py-3 bg-indigo-600 text-white font-bold rounded-lg shadow-lg hover:bg-indigo-700 disabled:bg-indigo-300 dark:disabled:bg-indigo-800 disabled:cursor-not-allowed transition-all duration-300 ease-in-out transform hover:scale-105 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-opacity-50"
        >
          <i className="fas fa-upload mr-3"></i>
          <span>Upload File</span>
        </button>
        {error && <p className="text-red-500 mt-4 text-sm">{error}</p>}
        {processingMessage && <p className="text-indigo-500 dark:text-indigo-400 mt-4 text-sm">{processingMessage}</p>}
      </div>
    </div>
  );
};

export default FileUpload;