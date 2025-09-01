import React from 'react';
import { UploadedPdf } from '../types';
import { PdfIcon } from './icons/PdfIcon';
import { InfoIcon } from './icons/InfoIcon';

interface PdfLibraryProps {
  pdfs: Pick<UploadedPdf, 'id' | 'name'>[];
  selectedPdfIds: Set<string>;
  onSelectionChange: (id: string, isSelected: boolean) => void;
  isLoading: boolean;
}

const PdfLibrary: React.FC<PdfLibraryProps> = ({ pdfs, selectedPdfIds, onSelectionChange, isLoading }) => {

  const renderContent = () => {
    if (isLoading) {
      return (
        <div className="flex items-center justify-center text-slate-500 h-40">
          <svg className="animate-spin mr-3 h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
          <span>Loading templates...</span>
        </div>
      );
    }

    if (pdfs.length === 0) {
       return (
            <div className="text-center p-6 text-slate-500 h-auto flex flex-col items-center justify-center bg-slate-50 rounded-md border-2 border-dashed border-slate-300">
                <PdfIcon className="w-10 h-10 text-slate-400 mb-3" />
                <p className="font-semibold text-slate-700 text-lg">No PDF Templates Found</p>
                <p className="text-sm mt-2 max-w-md mx-auto">
                    There are no PDF templates configured. A developer needs to add PDF files to the `my_pdfs` folder and update the application source code to list them.
                </p>
            </div>
        )
    }

    return (
      <div className="space-y-3 max-h-80 overflow-y-auto pr-2">
        {pdfs.map(pdf => (
          <div key={pdf.id} className="flex items-center justify-between bg-slate-50 p-2 pl-3 rounded-md border border-slate-200">
            <div className="flex items-center space-x-3 overflow-hidden flex-1">
              <input
                type="checkbox"
                id={`pdf-select-${pdf.id}`}
                className="h-5 w-5 rounded border-slate-300 text-sky-600 focus:ring-sky-500 cursor-pointer"
                checked={selectedPdfIds.has(pdf.id)}
                onChange={(e) => onSelectionChange(pdf.id, e.target.checked)}
                aria-label={`Select ${pdf.name}`}
              />
              <PdfIcon className="w-6 h-6 text-red-500 flex-shrink-0"/>
              <div className="flex flex-col overflow-hidden">
                <label htmlFor={`pdf-select-${pdf.id}`} className="text-sm font-medium text-slate-800 truncate cursor-pointer">{pdf.name}</label>
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="bg-white p-6 rounded-lg shadow-md">
      <div className="flex justify-between items-center mb-3">
        <h2 className="text-xl font-semibold text-slate-800">Step 4: Select PDF Templates</h2>
      </div>
      <p className="text-sm text-slate-500 mb-4">
        Select which of the dealership's PDF templates you want to fill.
      </p>
      
      {renderContent()}

    </div>
  );
};

export default PdfLibrary;