import React, { useState, useEffect } from 'react';
import { UploadedPdf, FilledPdf, DocumentImages, DocumentType, ExtractedData, ReviewablePdfData, SearchResult } from './types';
import { extractPdfData, extractStructuredDataFromImages } from './services/geminiService';
import { searchInventory } from './services/inventoryService';
import InfoInput from './components/InfoInput';
import InventorySearch from './components/InventorySearch';
import StructuredImageUploader from './components/StructuredImageUploader';
import PdfLibrary from './components/PdfLibrary';
import ActionPanel from './components/ActionPanel';
import ReviewModal from './components/ReviewModal';


// TypeScript declarations for CDN libraries
declare global {
  interface Window {
    PDFLib: any;
    JSZip: any;
  }
}

const App: React.FC = () => {
  // App State
  const [userInfo, setUserInfo] = useState<string>('');
  const [selectedPdfIds, setSelectedPdfIds] = useState<Set<string>>(new Set());
  const [documentImages, setDocumentImages] = useState<DocumentImages>({});
  const [filledPdfs, setFilledPdfs] = useState<FilledPdf[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [loadingMessage, setLoadingMessage] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [reviewData, setReviewData] = useState<ReviewablePdfData[] | null>(null);
  
  // Search State
  const [searchResult, setSearchResult] = useState<SearchResult | null>(null);
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  
  // Data State
  const [isWorkspaceLoading, setWorkspaceLoading] = useState<boolean>(true);
  const [liveInventoryCsv, setLiveInventoryCsv] = useState<string | null>(null);
  const [workspacePdfs, setWorkspacePdfs] = useState<UploadedPdf[]>([]);


  const fetchWorkspaceData = async () => {
      setWorkspaceLoading(true);
      setError(null);
      
      // Load local PDF list first, as it's not dependent on network and should always display.
      // IMPORTANT: These files must exist in a public 'my_pdfs' folder at the project root.
      const localPdfFiles = [
          'Deal Check List2.pdf',
          'Delivery Report2.pdf',
          'Pay Off4.pdf',
          'Test Drive Agreement3.pdf'
      ];
      const pdfs: UploadedPdf[] = localPdfFiles.map(fileName => ({
          id: fileName,
          name: fileName,
          fields: [] // Fields are populated on-demand when selected for generation.
      }));
      setWorkspacePdfs(pdfs);
      
      setLiveInventoryCsv(null); // No longer fetching from Supabase
      setWorkspaceLoading(false);
  };
  
  // Fetch data on mount
  useEffect(() => {
      fetchWorkspaceData();
  }, []);
  
  const handleInventorySearch = async (query: string) => {
    if (!query.trim()) {
      setSearchResult(null);
      return;
    }
    setIsSearching(true);
    setSearchError(null);

    try {
      const results = await searchInventory(query, liveInventoryCsv);
      setSearchResult({
        text: `Found ${results.length} vehicle(s) matching your query.`,
        vehicles: results,
      });
    } catch (e) {
      console.error('Inventory search failed:', e);
      setSearchError(e instanceof Error ? e.message : 'An unknown error occurred during the inventory search.');
      setSearchResult(null);
    } finally {
      setIsSearching(false);
    }
  };
  
  const handlePdfSelectionChange = (id: string, isSelected: boolean) => {
    setSelectedPdfIds(current => {
      const newSet = new Set(current);
      if (isSelected) {
        newSet.add(id);
      } else {
        newSet.delete(id);
      }
      return newSet;
    });
  };

  const handleImageChange = (type: DocumentType, file: File | null) => {
    setDocumentImages(current => {
      const newImages = { ...current };
      if (file) {
        newImages[type] = file;
      } else {
        delete newImages[type];
      }
      return newImages;
    });
  };

  const hasImages = Object.values(documentImages).some(file => file);
  const canGenerate = (userInfo.length > 0 || hasImages) && selectedPdfIds.size > 0;

  const fetchAndParsePdfs = async (pdfIds: string[]): Promise<UploadedPdf[]> => {
    const { PDFDocument, PDFName } = window.PDFLib;
    const parsedPdfs: UploadedPdf[] = [];

    for (const pdfName of pdfIds) {
        try {
            // Construct a full, absolute URL to avoid any ambiguity with relative paths.
            // The URL constructor will correctly handle encoding spaces and other special characters.
            const pdfUrl = new URL(`/my_pdfs/${pdfName}`, window.location.origin).href;
            const response = await fetch(pdfUrl);

            if (!response.ok) {
                // Provides a more helpful error if a PDF is missing from the folder
                throw new Error(`Could not fetch '${pdfName}'. Make sure the file exists in the 'my_pdfs' folder. Status: ${response.status}`);
            }
            
            const arrayBuffer = await response.arrayBuffer();
            const pdfDoc = await PDFDocument.load(arrayBuffer, { updateMetadata: false });
            const form = pdfDoc.getForm();
            
            if (form.acroForm.dict.has(PDFName.of('XFA'))) {
               throw new Error(`Unsupported PDF: '${pdfName}' uses XFA forms, which are not compatible.`);
            }
            
            const fields = form.getFields().map((field: any) => field.getName());
            if (fields.length === 0) {
                console.warn(`No fillable fields found in '${pdfName}'. It may be a non-form PDF. Skipping.`);
                continue; // Skip this PDF
            }

            parsedPdfs.push({
                id: pdfName,
                name: pdfName,
                fields,
                fileBytes: arrayBuffer
            });
        } catch (e) {
            console.error(`Failed to load or parse '${pdfName}':`, e);
            const errorMessage = e instanceof Error ? e.message : 'An unknown error occurred.';
            throw new Error(`Failed to process '${pdfName}'. ${errorMessage}`);
        }
    }
    return parsedPdfs;
  };

  const handleGenerate = async () => {
    if (!canGenerate) {
        setError('Please provide information (text or documents) and select at least one PDF template.');
        return;
    }
    
    setIsLoading(true);
    setError(null);
    setFilledPdfs([]);
    let extractedData: ExtractedData = {};
    let pdfsToFill: UploadedPdf[] = [];

    try {
        if (hasImages) {
            setLoadingMessage('Extracting data from images...');
            extractedData = await extractStructuredDataFromImages(documentImages);
        }
        
        setLoadingMessage('Loading & parsing PDF templates...');
        pdfsToFill = await fetchAndParsePdfs(Array.from(selectedPdfIds));
        
        if (pdfsToFill.length === 0) {
            setError("The selected PDFs have no fillable fields or could not be processed. Please check the files in the 'my_pdfs' folder.");
            setIsLoading(false);
            setLoadingMessage('');
            return;
        }

        setLoadingMessage('AI is analyzing documents...');
        const aiSuggestions = await extractPdfData(userInfo, extractedData, pdfsToFill);
        
        // Add fileBytes back to the suggestions for final generation
        const suggestionsWithBytes = aiSuggestions.map(suggestion => {
            const originalPdf = pdfsToFill.find(p => p.name === suggestion.fileName);
            return { ...suggestion, fileBytes: originalPdf?.fileBytes };
        });


        let allHighConfidence = true;
        for (const pdf of suggestionsWithBytes) {
            for (const fieldName in pdf.fieldValues) {
                const field = pdf.fieldValues[fieldName];
                const hasValue = typeof field.value === 'boolean' || (typeof field.value === 'string' && field.value.trim() !== '');
                if (hasValue && field.confidence !== 'high') {
                    allHighConfidence = false;
                    break;
                }
            }
            if (!allHighConfidence) break;
        }

        if (allHighConfidence && suggestionsWithBytes.length > 0) {
            setLoadingMessage('High confidence detected. Auto-generating documents...');
            setTimeout(() => handleFinalizeGeneration(suggestionsWithBytes), 500);
        } else {
            setReviewData(suggestionsWithBytes);
            setIsLoading(false);
            setLoadingMessage('');
        }

    } catch (e) {
        console.error('Generation failed:', e);
        setError(e instanceof Error ? e.message : 'An unknown error occurred during generation.');
        setIsLoading(false);
        setLoadingMessage('');
    }
  };
  
  const handleFinalizeGeneration = async (correctedData: (ReviewablePdfData & {fileBytes?: ArrayBuffer})[]) => {
    setReviewData(null);
    setIsLoading(true);
    setLoadingMessage('Generating final PDF documents...');
    setError(null);
    
    try {
        const generatedPdfs: FilledPdf[] = [];

        for (const data of correctedData) {
            if (!data.fileBytes) {
                console.warn(`Missing file bytes for '${data.fileName}', cannot generate.`);
                continue;
            };

            const pdfDoc = await window.PDFLib.PDFDocument.load(data.fileBytes);
            const form = pdfDoc.getForm();
            
            for (const [fieldName, fieldData] of Object.entries(data.fieldValues)) {
                try {
                    const field = form.getField(fieldName);
                    if (field) {
                        const value = fieldData.value;
                        if ('setText' in field) {
                          const textField = field as any;
                          if ('setFontSize' in textField) {
                             textField.setFontSize(9);
                          }
                          textField.setText(String(value));
                        } else if ('check' in field && (value === true || String(value).toLowerCase() === 'true' || String(value).toLowerCase() === 'on')) {
                          (field as any).check();
                        } else if ('uncheck' in field && (value === false || String(value).toLowerCase() === 'false' || String(value).toLowerCase() === 'off')) {
                          (field as any).uncheck();
                        }
                    }
                } catch(fieldError) {
                    console.warn(`Could not fill field '${fieldName}' in '${data.fileName}':`, fieldError);
                }
            }

            const pdfBytes = await pdfDoc.save();
            const blob = new Blob([pdfBytes], { type: 'application/pdf' });
            generatedPdfs.push({ name: `filled_${data.fileName}`, blob });
        }
        
        setFilledPdfs(generatedPdfs);

    } catch (e) {
        console.error('Finalization failed:', e);
        setError(e instanceof Error ? e.message : 'An unknown error occurred during final PDF generation.');
    } finally {
        setIsLoading(false);
        setLoadingMessage('');
    }
  };
  
  const handleCancelReview = () => {
    setReviewData(null);
  };

  return (
    <>
      <div className="min-h-screen font-sans text-slate-800">
        <header className="bg-white shadow-sm">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-4 flex justify-between items-center">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">AI PDF Auto-Filler</h1>
              <p className="text-sm sm:text-base text-slate-500 mt-1">
                Your intelligent document generation workspace.
              </p>
            </div>
          </div>
        </header>
        
        <main className="container mx-auto p-4 sm:p-6 lg:p-8">
          {error && (
            <div className="bg-red-100 border-l-4 border-red-500 text-red-700 p-4 mb-6 rounded-md" role="alert">
              <p className="font-bold">Error</p>
              <p>{error}</p>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div className="space-y-8">
              <InfoInput value={userInfo} onChange={setUserInfo} />
              <InventorySearch
                onSearch={handleInventorySearch}
                isSearching={isSearching}
                searchResult={searchResult}
                searchError={searchError}
              />
              <StructuredImageUploader
                images={documentImages}
                onImageChange={handleImageChange}
              />
              <PdfLibrary 
                pdfs={workspacePdfs}
                selectedPdfIds={selectedPdfIds}
                onSelectionChange={handlePdfSelectionChange}
                isLoading={isWorkspaceLoading}
              />
            </div>
            
            <ActionPanel
              isLoading={isLoading}
              loadingMessage={loadingMessage}
              onGenerate={handleGenerate}
              filledPdfs={filledPdfs}
              canGenerate={canGenerate}
              documentImages={documentImages}
            />
          </div>
        </main>
      </div>
      {reviewData && (
        <ReviewModal 
          data={reviewData}
          onCancel={handleCancelReview}
          onConfirm={handleFinalizeGeneration}
        />
      )}
    </>
  );
};

export default App;