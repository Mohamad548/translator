import React, { useState, useCallback, useEffect } from 'react';
import { reconstructDocumentFromImage, translateDocumentElements } from './services/geminiService';
import type { DocumentElement, Language, Page } from './types';
import FileUpload, { optimizeImage } from './components/FileUpload';
import DocumentViewer from './components/DocumentViewer';
import Header from './components/Header';
import Spinner from './components/Spinner';
import Welcome from './components/Welcome';
import ErrorMessage from './components/ErrorMessage';

interface PageManagerProps {
  pages: Page[];
  onProcess: (pageId: string) => void;
  onRemove: (pageId: string) => void;
  isProcessing: boolean;
}

const PageManager: React.FC<PageManagerProps> = ({ pages, onProcess, onRemove, isProcessing }) => {
  if (pages.length === 0) {
    return null;
  }

  return (
    <div className="mt-8 print:hidden">
      <h3 className="text-xl font-semibold text-slate-700 dark:text-slate-200 mb-4">Document Pages</h3>
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
        {pages.map((page, index) => (
          <div key={page.id} className="relative group bg-white dark:bg-slate-700 rounded-lg shadow-md border border-slate-200 dark:border-slate-600 overflow-hidden aspect-[210/297]">
            <img src={page.sourceImage} alt={`Page ${index + 1}`} className="w-full h-full object-contain" />
            
            <div className="absolute inset-0 bg-black/60 flex flex-col items-center justify-center text-white opacity-0 group-hover:opacity-100 transition-opacity duration-300 p-2 text-center">
              {page.status === 'pending' && (
                <>
                  <p className="font-bold mb-2">Page {index + 1}</p>
                  <button 
                    onClick={() => onProcess(page.id)}
                    disabled={isProcessing}
                    className="bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 dark:disabled:bg-indigo-800 disabled:cursor-not-allowed text-white font-bold py-2 px-4 rounded-lg text-sm flex items-center">
                    <i className="fas fa-cogs mr-2"></i> Process
                  </button>
                </>
              )}
              {page.status === 'processing' && (
                <>
                  <div className="w-8 h-8 border-4 border-t-transparent border-white rounded-full animate-spin"></div>
                  <p className="mt-2 text-sm">Processing...</p>
                </>
              )}
              {page.status === 'completed' && (
                <>
                  <div className="w-12 h-12 bg-green-500 rounded-full flex items-center justify-center mb-2">
                      <i className="fas fa-check text-2xl text-white"></i>
                  </div>
                  <p className="font-bold">Completed</p>
                </>
              )}
               {page.status === 'error' && (
                <>
                  <div className="w-12 h-12 bg-red-500 rounded-full flex items-center justify-center mb-2">
                      <i className="fas fa-exclamation-triangle text-2xl text-white"></i>
                  </div>
                  <p className="font-bold mb-1">Error</p>
                  <p className="text-xs mb-2 px-1 overflow-hidden max-h-10">{page.errorMessage}</p>
                  <button onClick={() => onProcess(page.id)} className="bg-yellow-500 hover:bg-yellow-600 text-white font-bold py-1 px-3 rounded-lg text-xs flex items-center">
                    <i className="fas fa-redo mr-1"></i> Retry
                  </button>
                </>
              )}

              {page.status !== 'processing' && (
                  <button onClick={() => onRemove(page.id)} title="Remove page" aria-label="Remove page" className="absolute top-1 right-1 bg-red-600 hover:bg-red-700 text-white w-6 h-6 rounded-full flex items-center justify-center text-xs opacity-50 group-hover:opacity-100">
                      <i className="fas fa-times"></i>
                  </button>
              )}
            </div>
            
            <div className="absolute top-2 left-2 pointer-events-none">
                {page.status === 'pending' && <span className="px-2 py-1 text-xs font-semibold text-gray-800 bg-gray-200 rounded-full shadow">Pending</span>}
                {page.status === 'processing' && <span className="px-2 py-1 text-xs font-semibold text-blue-800 bg-blue-200 rounded-full shadow animate-pulse">Processing</span>}
                {page.status === 'completed' && <span className="px-2 py-1 text-xs font-semibold text-green-800 bg-green-200 rounded-full shadow">Done</span>}
                {page.status === 'error' && <span className="px-2 py-1 text-xs font-semibold text-red-800 bg-red-200 rounded-full shadow">Error</span>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default function App(): React.ReactElement {
  const [pages, setPages] = useState<Page[]>([]);
  const [isAppendMode, setIsAppendMode] = useState<boolean>(false);
  const [translatingPageId, setTranslatingPageId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const invalidatePageTranslations = () => {
    setPages(prevPages => 
        prevPages.map(p => ({
            ...p,
            translatedDoc: null,
            displayLanguage: 'en',
        }))
    );
  };

  const handleNewFiles = useCallback((base64Images: string[]) => {
    setError(null);
    const newPages: Page[] = base64Images.map(img => ({
      id: `${Date.now()}-${Math.random()}`,
      sourceImage: img,
      status: 'pending',
      reconstructedDoc: null,
      translatedDoc: null,
      displayLanguage: 'en',
    }));

    if (isAppendMode) {
      setPages(prev => [...prev, ...newPages]);
    } else {
      setPages(newPages);
    }
  }, [isAppendMode]);

  const handleProcessPage = useCallback(async (pageId: string) => {
    let pageToProcess: Page | null = null;
    
    setPages(currentPages => {
        pageToProcess = currentPages.find(p => p.id === pageId) || null;
        if (!pageToProcess) {
            return currentPages;
        }
        return currentPages.map(p => p.id === pageId 
            ? { 
                ...p, 
                status: 'processing', 
                errorMessage: undefined,
                translatedDoc: null,
                displayLanguage: 'en',
            } 
            : p
        );
    });

    if (!pageToProcess) {
        console.warn(`Attempted to process non-existent page ID: ${pageId}`);
        return;
    }
    
    setError(null);

    try {
      const reconstructedDoc = await reconstructDocumentFromImage(pageToProcess.sourceImage);
      if (reconstructedDoc.length === 0) {
        throw new Error("No content was detected on this page.");
      }
      setPages(prev => prev.map(p => p.id === pageId ? { ...p, status: 'completed', reconstructedDoc } : p));
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An unknown error occurred during reconstruction.';
      setPages(prev => prev.map(p => p.id === pageId ? { ...p, status: 'error', errorMessage } : p));
    }
  }, []);
  
  const handleProcessAllPages = useCallback(async () => {
    const pagesToProcess = pages.filter(p => p.status === 'pending');
    for (const page of pagesToProcess) {
        await handleProcessPage(page.id);
    }
  }, [pages, handleProcessPage]);

  const handleRemovePage = useCallback((pageId: string) => {
    setPages(prev => prev.filter(p => p.id !== pageId));
  }, []);
  
  const handleTranslatePage = useCallback(async (pageId: string) => {
      const pageToTranslate = pages.find(p => p.id === pageId);
      if (!pageToTranslate || !pageToTranslate.reconstructedDoc) return;

      if (pageToTranslate.displayLanguage === 'fa') {
          setPages(prev => prev.map(p => p.id === pageId ? { ...p, displayLanguage: 'en' } : p));
          return;
      }

      if (pageToTranslate.translatedDoc) {
          setPages(prev => prev.map(p => p.id === pageId ? { ...p, displayLanguage: 'fa' } : p));
          return;
      }

      setTranslatingPageId(pageId);
      setError(null);
      try {
          const translatedPage = await translateDocumentElements(pageToTranslate.reconstructedDoc, 'fa');
          setPages(prev => prev.map(p => p.id === pageId ? {
              ...p,
              translatedDoc: translatedPage,
              displayLanguage: 'fa',
              errorMessage: undefined,
          } : p));
      } catch (err) {
          const errorMessage = err instanceof Error ? err.message : 'An unknown error occurred during translation.';
          setPages(prev => prev.map(p => p.id === pageId ? { ...p, errorMessage } : p));
          setError(errorMessage);
      } finally {
          setTranslatingPageId(null);
      }
  }, [pages]);

  useEffect(() => {
    const handlePaste = (event: ClipboardEvent) => {
        if (!event.clipboardData || pages.some(p => p.status === 'processing')) return;

        const items = event.clipboardData.items;
        let imageFile: File | null = null;
        for (let i = 0; i < items.length; i++) {
            if (items[i].type.startsWith('image/')) {
                imageFile = items[i].getAsFile();
                break;
            }
        }

        if (imageFile) {
            event.preventDefault();
            const reader = new FileReader();
            reader.onloadend = async () => {
                try {
                    const optimizedImage = await optimizeImage(reader.result as string);
                    handleNewFiles([optimizedImage]);
                } catch (err) {
                    setError(err instanceof Error ? err.message : 'Failed to optimize pasted image.');
                }
            };
            reader.onerror = () => {
                setError('Failed to read pasted image.');
            };
            reader.readAsDataURL(imageFile);
        }
    };

    window.addEventListener('paste', handlePaste);
    return () => {
        window.removeEventListener('paste', handlePaste);
    };
  }, [pages, handleNewFiles]);

  const handlePrint = () => {
    window.print();
  };
  
  const handleToggleAppendMode = () => setIsAppendMode(prev => !prev);
  
  const isProcessing = pages.some(p => p.status === 'processing');
  const hasPending = pages.some(p => p.status === 'pending');
  const completedPages = pages.filter(p => p.status === 'completed' && p.reconstructedDoc);
  const hasCompletedPages = completedPages.length > 0;

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-sans transition-colors duration-300">
      <main className="container mx-auto p-4 md:p-8">
        <Header 
          onPrint={handlePrint}
          isPrintEnabled={hasCompletedPages}
          isAppendMode={isAppendMode}
          onToggleAppendMode={handleToggleAppendMode}
          isAppendToggleEnabled={pages.length > 0}
        />

        <div className="mt-8">
          <div className="print:hidden">
            <FileUpload onFilesUpload={handleNewFiles} disabled={isProcessing} />
            
            {hasPending && (
              <div className="text-center mt-6">
                <button
                  onClick={handleProcessAllPages}
                  disabled={isProcessing}
                  className="px-6 py-3 bg-green-600 text-white font-bold rounded-lg shadow-lg hover:bg-green-700 disabled:bg-green-400 dark:disabled:bg-green-800 disabled:cursor-not-allowed transition-all duration-300 ease-in-out transform hover:scale-105"
                >
                  <i className="fas fa-cogs mr-3"></i>
                  Process All Pending Pages
                </button>
              </div>
            )}

            <PageManager pages={pages} onProcess={handleProcessPage} onRemove={handleRemovePage} isProcessing={isProcessing} />
          </div>

          {error && <ErrorMessage message={error} />}

          {hasCompletedPages && (
            <DocumentViewer 
              pages={completedPages} 
              onTranslatePage={handleTranslatePage}
              translatingPageId={translatingPageId}
            />
          )}

          {pages.length === 0 && <Welcome />}
        </div>
      </main>
    </div>
  );
}