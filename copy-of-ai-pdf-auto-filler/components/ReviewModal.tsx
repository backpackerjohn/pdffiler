import React, { useState, useEffect } from 'react';
import { ReviewablePdfData, FieldValueWithConfidence } from '../types';
import { InfoIcon } from './icons/InfoIcon';

type ReviewData = ReviewablePdfData & { fileBytes?: ArrayBuffer };

interface ReviewModalProps {
  data: ReviewData[];
  onCancel: () => void;
  onConfirm: (correctedData: ReviewData[]) => void;
}

const ConfidenceBadge: React.FC<{ confidence: 'high' | 'medium' | 'low' }> = ({ confidence }) => {
  const confidenceStyles = {
    high: 'bg-green-100 text-green-800',
    medium: 'bg-yellow-100 text-yellow-800',
    low: 'bg-red-100 text-red-800',
  };
  return (
    <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${confidenceStyles[confidence]}`}>
      {confidence}
    </span>
  );
};

const getInputStyles = (confidence: 'high' | 'medium' | 'low'): string => {
  switch (confidence) {
    case 'low':
      return 'border-red-400 focus:ring-red-500 focus:border-red-500';
    case 'medium':
      return 'border-yellow-400 focus:ring-yellow-500 focus:border-yellow-500';
    default:
      return 'border-slate-300 focus:ring-sky-500 focus:border-sky-500';
  }
};

const getCheckboxStyles = (confidence: 'high' | 'medium' | 'low'): string => {
  switch (confidence) {
    case 'low':
      return 'text-red-600 focus:ring-red-500';
    case 'medium':
      return 'text-yellow-500 focus:ring-yellow-500';
    default:
      return 'text-sky-600 focus:ring-sky-500';
  }
};


const ReviewModal: React.FC<ReviewModalProps> = ({ data, onCancel, onConfirm }) => {
  const [editedData, setEditedData] = useState<ReviewData[]>([]);
  const [isConfirming, setIsConfirming] = useState(false);

  useEffect(() => {
    // Deep copy of the data to prevent mutating props
    setEditedData(JSON.parse(JSON.stringify(data)));
  }, [data]);

  const handleValueChange = (
    pdfIndex: number,
    fieldName: string,
    newValue: string | boolean
  ) => {
    const newData = [...editedData];
    newData[pdfIndex].fieldValues[fieldName].value = newValue;
    // We also need to copy over the fileBytes from the original data
    newData[pdfIndex].fileBytes = data[pdfIndex].fileBytes;
    setEditedData(newData);
  };
  
  const handleConfirm = () => {
      setIsConfirming(true);
      // Pass the edited data, ensuring fileBytes is included
      const finalData = editedData.map((pdf, index) => ({
          ...pdf,
          fileBytes: data[index].fileBytes
      }));
      onConfirm(finalData);
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center p-4 z-50 transition-opacity animate-fade-in">
      <div className="bg-slate-50 rounded-lg shadow-2xl w-full max-w-4xl h-full max-h-[90vh] flex flex-col">
        <header className="p-4 sm:p-6 border-b border-slate-200">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900">Review Required</h2>
          <p className="text-sm text-slate-500 mt-1">
            The AI has low or medium confidence in some fields. Please review the highlighted items below and make corrections before generating.
          </p>
        </header>

        <main className="flex-grow p-4 sm:p-6 overflow-y-auto">
          <div className="space-y-8">
            {editedData.map((pdf, pdfIndex) => (
              <div key={pdf.fileName} className="bg-white p-4 rounded-lg border border-slate-200">
                <h3 className="font-bold text-lg text-sky-800 mb-4 border-b pb-2">{pdf.fileName}</h3>
                <div className="space-y-4">
                  {Object.entries(pdf.fieldValues).map(([fieldName, fieldData]) => (
                    <div key={fieldName} className="grid grid-cols-1 md:grid-cols-3 gap-x-4 gap-y-2 items-center">
                      <label htmlFor={`${pdfIndex}-${fieldName}`} className="text-sm font-medium text-slate-700 truncate">
                        {fieldName}
                      </label>
                      <div className="md:col-span-2 flex items-center space-x-3">
                        {typeof fieldData.value === 'boolean' ? (
                          <input
                            type="checkbox"
                            id={`${pdfIndex}-${fieldName}`}
                            checked={fieldData.value}
                            onChange={(e) => handleValueChange(pdfIndex, fieldName, e.target.checked)}
                            className={`h-5 w-5 rounded border-slate-300 transition duration-150 ${getCheckboxStyles(fieldData.confidence)}`}
                          />
                        ) : (
                          <input
                            type="text"
                            id={`${pdfIndex}-${fieldName}`}
                            value={String(fieldData.value)}
                            onChange={(e) => handleValueChange(pdfIndex, fieldName, e.target.value)}
                            className={`w-full p-2 border rounded-md transition duration-150 ${getInputStyles(fieldData.confidence)}`}
                          />
                        )}
                        <div className="flex items-center space-x-2">
                           <ConfidenceBadge confidence={fieldData.confidence} />
                           <div className="relative group">
                             <InfoIcon className="w-5 h-5 text-slate-400" />
                             <div className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 w-48 bg-slate-800 text-white text-xs rounded-md p-2 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10">
                               {fieldData.reasoning}
                             </div>
                           </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </main>

        <footer className="p-4 bg-white/50 border-t border-slate-200 flex justify-end items-center space-x-3">
          <button
            onClick={onCancel}
            disabled={isConfirming}
            className="px-4 py-2 text-sm font-semibold bg-slate-100 text-slate-700 rounded-md hover:bg-slate-200 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={handleConfirm}
            disabled={isConfirming}
            className="px-6 py-2 text-sm font-semibold bg-sky-600 text-white rounded-md hover:bg-sky-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-sky-500 disabled:bg-slate-400 flex items-center"
          >
            {isConfirming && (
                 <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
            )}
            {isConfirming ? 'Generating...' : 'Confirm & Create PDFs'}
          </button>
        </footer>
      </div>
    </div>
  );
};

export default ReviewModal;