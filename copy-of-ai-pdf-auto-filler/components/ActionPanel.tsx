
import React, { useState } from 'react';
import { FilledPdf, DocumentImages, DocumentType } from '../types';
import { DownloadIcon } from './icons/DownloadIcon';
import { ZipIcon } from './icons/ZipIcon';
import { SparklesIcon } from './icons/SparklesIcon';
import { PrintIcon } from './icons/PrintIcon';

interface ActionPanelProps {
  isLoading: boolean;
  loadingMessage: string;
  onGenerate: () => void;
  filledPdfs: FilledPdf[];
  canGenerate: boolean;
  documentImages: DocumentImages;
}

const PRINTABLE_DOC_TYPES: DocumentType[] = ['driverLicense', 'insuranceCard', 'registration'];

const ActionPanel: React.FC<ActionPanelProps> = ({ isLoading, loadingMessage, onGenerate, filledPdfs, canGenerate, documentImages }) => {
  const [isPrinting, setIsPrinting] = useState(false);
  
  const printableImages = Object.entries(documentImages)
    .filter(([type, file]) => file && PRINTABLE_DOC_TYPES.includes(type as DocumentType))
    .map(([, file]) => file);

  const hasPrintableImages = printableImages.length > 0;
  const hasFilledPdfs = filledPdfs.length > 0;

  const handleDownload = (pdf: FilledPdf) => {
    const url = URL.createObjectURL(pdf.blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = pdf.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadZip = async () => {
    if (!hasFilledPdfs) return;
    const JSZip = window.JSZip;
    const zip = new JSZip();
    
    // Add filled PDFs to the zip
    filledPdfs.forEach(pdf => {
      zip.file(pdf.name, pdf.blob);
    });

    // Add original uploaded images to the zip
    Object.values(documentImages).forEach(file => {
      if (file) {
        zip.file(file.name, file);
      }
    });

    const zipBlob = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(zipBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'documents.zip';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };
  
  const handlePrintImages = () => {
    if (!hasPrintableImages || isPrinting) return;

    setIsPrinting(true);

    const printContainer = document.createElement('div');
    printContainer.className = 'print-container';
    document.body.appendChild(printContainer);
    
    const objectUrls: string[] = [];
    
    const cleanup = () => {
      requestAnimationFrame(() => {
        if (document.body.contains(printContainer)) {
          document.body.removeChild(printContainer);
        }
        objectUrls.forEach(url => URL.revokeObjectURL(url));
        window.onafterprint = null;
        setIsPrinting(false);
      });
    };

    const imageLoadPromises = printableImages
      .filter((file): file is File => !!file)
      .map(file => new Promise<void>((resolve, reject) => {
        const url = URL.createObjectURL(file);
        objectUrls.push(url);

        const itemContainer = document.createElement('div');
        itemContainer.className = 'print-item';
        
        const img = document.createElement('img');
        img.onload = () => resolve();
        img.onerror = () => reject(new Error(`Failed to load image: ${file.name}`));
        img.src = url;
        img.alt = `Uploaded document: ${file.name}`;
        
        itemContainer.appendChild(img);
        printContainer.appendChild(itemContainer);
      }));

    Promise.all(imageLoadPromises)
      .then(() => {
        window.onafterprint = cleanup;
        try {
          window.print();
        } catch (e) {
          console.error("Printing failed:", e);
          cleanup();
        }
      })
      .catch(error => {
        console.error("Error loading images for printing:", error);
        alert("Could not load all images for printing. Please try again.");
        cleanup();
      });
  };


  return (
    <div className="bg-white p-6 rounded-lg shadow-md sticky top-8">
      <h2 className="text-xl font-semibold text-slate-800 mb-3">Step 5: Generate &amp; Download</h2>
      <div className="flex flex-col items-center justify-center space-y-4">
        <button
          onClick={onGenerate}
          disabled={isLoading || !canGenerate}
          className="w-full bg-sky-600 text-white font-bold py-3 px-4 rounded-lg hover:bg-sky-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-sky-500 transition-all duration-150 ease-in-out disabled:bg-slate-300 disabled:cursor-not-allowed flex items-center justify-center text-lg"
        >
          {isLoading ? (
            <>
              <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              Processing...
            </>
          ) : (
            <>
              <SparklesIcon className="w-6 h-6 mr-2" />
              Generate Documents
            </>
          )}
        </button>
        
        <button
          onClick={handlePrintImages}
          disabled={!hasPrintableImages || isPrinting || isLoading}
          className="w-full bg-slate-100 text-slate-700 font-bold py-2 px-4 rounded-lg hover:bg-slate-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-slate-400 transition-all duration-150 ease-in-out disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed flex items-center justify-center"
        >
          <PrintIcon className="w-5 h-5 mr-2" />
          <span>{isPrinting ? 'Preparing...' : 'Print Customer Documents'}</span>
        </button>

        {isLoading && <p className="text-sm text-slate-500 animate-pulse">{loadingMessage}</p>}
      </div>
      
      {hasFilledPdfs && !isLoading && (
        <div className="mt-6 border-t border-slate-200 pt-6">
          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center mb-4 gap-4">
            <h3 className="text-lg font-semibold text-slate-800">Your Documents are Ready</h3>
            <div className="flex items-center space-x-2">
              <button
                onClick={handleDownloadZip}
                className="flex items-center space-x-2 text-sm bg-slate-100 text-slate-700 font-semibold py-2 px-3 rounded-md hover:bg-slate-200 transition-colors"
              >
                <ZipIcon className="w-5 h-5"/>
                <span>Download All (.zip)</span>
              </button>
            </div>
          </div>
          <div className="space-y-2 max-h-80 overflow-y-auto pr-2">
            {filledPdfs.map(pdf => (
              <div key={pdf.name} className="flex items-center justify-between bg-green-50 p-3 rounded-md border border-green-200">
                <span className="text-sm font-medium text-green-800 truncate">{pdf.name}</span>
                <button
                  onClick={() => handleDownload(pdf)}
                  className="p-1.5 rounded-full hover:bg-green-100 text-green-600 hover:text-green-800 transition-colors"
                  title={`Download ${pdf.name}`}
                  aria-label={`Download ${pdf.name}`}
                >
                  <DownloadIcon className="w-5 h-5"/>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default ActionPanel;
