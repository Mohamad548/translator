import React from 'react';
import type { DocumentElement, Page } from '../types';

interface DocumentViewerProps {
  pages: Page[];
  onTranslatePage: (pageId: string) => void;
  translatingPageId: string | null;
}

const renderElement = (element: DocumentElement, index: number, sourceImage: string): React.ReactElement => {
  const { type, content, style, rows } = element;
  
  const elementStyle: React.CSSProperties = {
    position: 'absolute',
    top: `${style.top}%`,
    left: `${style.left}%`,
    width: `${style.width}%`,
    height: `${style.height}%`,
    boxSizing: 'border-box',
  };

  switch (type) {
    case 'text_element':
      elementStyle.fontSize = `${style.fontSize || 1.5}vh`; 
      elementStyle.fontWeight = style.fontWeight || 'normal';
      elementStyle.textAlign = style.textAlign || 'left';
      elementStyle.padding = '0.1vh 0'; 
      elementStyle.lineHeight = 1.2; 
      elementStyle.whiteSpace = 'pre-wrap';
      elementStyle.overflowWrap = 'break-word';
      return <div key={index} style={elementStyle}>{content}</div>;

    case 'image_element':
      const imageWrapperStyle: React.CSSProperties = {
          ...elementStyle,
          overflow: 'hidden',
      };
      
      const imgStyle: React.CSSProperties = {
          position: 'absolute',
          width: `${(100 / style.width) * 100}%`,
          height: `${(100 / style.height) * 100}%`,
          top: `-${style.top * (100 / style.height)}%`,
          left: `-${style.left * (100 / style.width)}%`,
          maxWidth: 'none',
      };

      return (
          <div key={index} style={imageWrapperStyle} aria-label={content}>
              <img src={sourceImage} style={imgStyle} alt={content} />
          </div>
      );

    case 'line_element':
        elementStyle.backgroundColor = 'currentColor';
        elementStyle.height = `${Math.max(style.height, 0.1)}%`;
        return <div key={index} style={elementStyle} role="separator"></div>;
    
    case 'table_element':
      if (!rows) return <div key={index} style={elementStyle}></div>;
      
      const tableContainerStyle: React.CSSProperties = {
          ...elementStyle,
          fontSize: `${style.fontSize || 1.5}vh`,
          overflow: 'hidden',
      };
    
      const tableStyle: React.CSSProperties = {
          width: '100%',
          height: '100%',
          borderCollapse: 'collapse',
      };
      
      return (
        <div key={index} style={tableContainerStyle}>
            <table style={tableStyle}>
              <tbody>
                {rows.map((row, rowIndex) => (
                  <tr key={rowIndex}>
                    {row.cells.map((cell, cellIndex) => {
                       const finalStyle: React.CSSProperties = {
                          border: '1px solid #333',
                          padding: '0.2em 0.4em',
                          fontWeight: cell.style?.fontWeight || 'normal',
                          textAlign: cell.style?.textAlign || 'left',
                          verticalAlign: 'top',
                          backgroundColor: cell.style?.backgroundColor,
                          color: cell.style?.color,
                        };

                        // Failsafe for invisible text: if text is white but background isn't specified or is also white,
                        // default the text color to inherit (usually black) to ensure visibility.
                        const textColor = (cell.style?.color || '').toLowerCase().trim();
                        const bgColor = (cell.style?.backgroundColor || '').toLowerCase().trim();
                        
                        const isLightColor = (color: string) => ['#ffffff', '#fff', '#fefefe', '#f0f0f0', 'white'].includes(color);
                        
                        if (isLightColor(textColor) && (!bgColor || isLightColor(bgColor))) {
                            finalStyle.color = 'inherit';
                        }

                        return (
                          <td 
                            key={cellIndex} 
                            colSpan={cell.style?.colSpan || 1}
                            style={finalStyle}>
                            {cell.content}
                          </td>
                        );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
        </div>
      );

    default:
        return <div key={index} style={elementStyle}>{content}</div>;
  }
};

const DocumentViewer: React.FC<DocumentViewerProps> = ({ pages, onTranslatePage, translatingPageId }) => {
  return (
    <div id="document-container" className="mt-8 space-y-16 print:space-y-0">
      {pages.map((page, pageIndex) => {
        const documentToRender = page.displayLanguage === 'fa' && page.translatedDoc 
            ? page.translatedDoc 
            : page.reconstructedDoc!;

        const direction = page.displayLanguage === 'fa' ? 'rtl' : 'ltr';
        const fontFamily = page.displayLanguage === 'fa' 
          ? '"Vazirmatn", system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans", "Liberation Sans", sans-serif' 
          : 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans", "Liberation Sans", sans-serif';
        
        const isTranslatingThisPage = translatingPageId === page.id;
        const buttonText = page.displayLanguage === 'en' ? 'Translate to Persian' : 'Show Original';
        const buttonIcon = page.displayLanguage === 'en' ? 'fa-language' : 'fa-globe';

        return (
          <div key={page.id} className="relative group/page">
            <div className="print:hidden absolute -top-12 right-0 flex items-center space-x-2 z-10 transition-opacity opacity-20 group-hover/page:opacity-100">
                {isTranslatingThisPage ? (
                    <div className="flex items-center px-4 py-2 bg-gray-100 dark:bg-slate-600 text-slate-500 dark:text-slate-300 font-semibold rounded-lg shadow-md">
                        <div className="w-5 h-5 border-2 border-t-transparent border-current rounded-full animate-spin mr-2"></div>
                        Translating...
                    </div>
                ) : (
                    <button
                        onClick={() => onTranslatePage(page.id)}
                        className="flex items-center px-4 py-2 bg-green-500 text-white font-semibold rounded-lg shadow-md hover:bg-green-600 transition-colors duration-300"
                    >
                        <i className={`fas ${buttonIcon} mr-2`}></i>
                        {buttonText}
                    </button>
                )}
            </div>

            <div 
              id={`printable-document-${pageIndex}`} 
              className="mx-auto bg-white shadow-xl border border-slate-200 print:shadow-none print:border-none"
              style={{
                width: '100%',
                maxWidth: '800px',
                aspectRatio: '210 / 297',
              }}
            >
              <div 
                className="w-full h-full relative text-black"
                dir={direction}
                lang={page.displayLanguage}
                style={{ fontFamily: fontFamily }}
              >
                {documentToRender.map((el, elIndex) => renderElement(el, elIndex, page.sourceImage))}
              </div>
            </div>

            {page.errorMessage && !isTranslatingThisPage && (
                <div className="mt-2 p-2 bg-red-100 text-red-700 text-sm rounded-lg shadow-md print:hidden flex items-center">
                    <i className="fas fa-exclamation-circle mr-2"></i>
                    <span>Translation Error: {page.errorMessage}</span>
                </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

export default DocumentViewer;