
import React, { useRef, useState } from 'react';
import { UploadIcon } from './icons/UploadIcon';
import { supabase } from '../services/supabaseClient';
import { Session } from '@supabase/supabase-js';

interface DataSourceProps {
    session: Session;
    onDataChange: () => void;
}

const DataSource: React.FC<DataSourceProps> = ({ session, onDataChange }) => {
    const [uploading, setUploading] = useState<boolean>(false);
    const [uploadMessage, setUploadMessage] = useState<string>('');
    const [error, setError] = useState<string | null>(null);

    const inventoryInputRef = useRef<HTMLInputElement>(null);
    const pdfsInputRef = useRef<HTMLInputElement>(null);

    const handleInventoryUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
        setError(null);
        setUploadMessage('');
        const file = event.target.files?.[0];
        if (!file) return;

        if (file.type !== 'text/csv' && !file.name.endsWith('.csv')) {
            setError('Invalid file type. Please select a .csv file for inventory.');
            return;
        }

        setUploading(true);
        setUploadMessage('Uploading inventory...');
        
        try {
            const { error: uploadError } = await supabase.storage
                .from('inventory')
                .upload('inventory.csv', file, {
                    cacheControl: '3600',
                    upsert: true, // Overwrite existing file
                });

            if (uploadError) {
                throw uploadError;
            }
            setUploadMessage('Inventory updated successfully!');
            onDataChange(); // Trigger refresh in parent
        } catch (e) {
            setError(e instanceof Error ? `Inventory upload failed: ${e.message}` : 'An unknown error occurred.');
        } finally {
            setUploading(false);
        }
        event.target.value = '';
    };
    
    const handlePdfsUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
        setError(null);
        setUploadMessage('');
        const files = event.target.files;
        if (!files || files.length === 0) return;
        
        const pdfFiles = Array.from(files).filter(file => file.type === 'application/pdf');
        if (pdfFiles.length !== files.length) {
            setError('Some selected files were not PDFs and have been ignored.');
        }
        if (pdfFiles.length === 0) return;
        
        setUploading(true);
        let successCount = 0;
        let cumulativeError = '';

        for (const file of pdfFiles) {
             setUploadMessage(`Uploading ${file.name}...`);
             try {
                // Upload the file to the public storage bucket
                const { error: uploadError } = await supabase.storage
                    .from('PDFS')
                    .upload(`${file.name}`, file, {
                        cacheControl: '3600',
                        upsert: true,
                    });

                if (uploadError) throw new Error(`Storage error for '${file.name}': ${uploadError.message}`);

                successCount++;
             } catch (e) {
                 const newError = e instanceof Error ? e.message : `Failed to upload ${file.name}`;
                 cumulativeError = cumulativeError ? `${cumulativeError}\n${newError}` : newError;
             }
        }
        
        if (cumulativeError) {
            setError(cumulativeError);
        }
        
        setUploading(false);
        setUploadMessage(`Uploaded ${successCount} of ${pdfFiles.length} PDF templates.`);
        if (successCount > 0) {
            onDataChange();
        }
        event.target.value = '';
    };

    // This component is currently not rendered in App.tsx, but the logic is kept for potential future use.
    // To enable it, you would add `<DataSource session={session} onDataChange={fetchWorkspaceData} />` to App.tsx.

    return (
        <div className="bg-white p-6 rounded-lg shadow-md">
            <h2 className="text-xl font-semibold text-slate-800 mb-3">Manage Workspace Files</h2>
            <p className="text-sm text-slate-500 mb-4">
                Upload your CSV inventory file and PDF form templates to your shared workspace.
            </p>

            <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      onClick={() => pdfsInputRef.current?.click()}
                      disabled={uploading}
                      className="w-full flex items-center justify-center bg-sky-600 text-white font-bold py-2 px-4 rounded-lg hover:bg-sky-700 disabled:bg-slate-400"
                    >
                       <UploadIcon className="w-5 h-5 mr-2" />
                       Upload PDF Templates
                    </button>
                     <button
                      onClick={() => inventoryInputRef.current?.click()}
                      disabled={uploading}
                      className="w-full flex items-center justify-center bg-slate-100 text-slate-700 font-bold py-2 px-4 rounded-lg hover:bg-slate-200 disabled:bg-slate-300"
                    >
                      <UploadIcon className="w-5 h-5 mr-2" />
                      Upload/Replace Inventory
                    </button>
                </div>

                <input
                    type="file"
                    ref={pdfsInputRef}
                    className="hidden"
                    accept="application/pdf"
                    multiple
                    onChange={handlePdfsUpload}
                    disabled={uploading}
                />
                <input
                    type="file"
                    ref={inventoryInputRef}
                    className="hidden"
                    accept=".csv, text/csv"
                    onChange={handleInventoryUpload}
                    disabled={uploading}
                />
            </div>
            
             {(uploading || uploadMessage) && (
                <div className="mt-4 text-center text-sm text-sky-700 font-medium">
                    {uploading && (
                         <svg className="animate-spin inline mr-2 h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                    )}
                   {uploadMessage}
                </div>
             )}
            
             {error && (
                <div className="mt-4 bg-red-50 border border-red-200 text-red-700 p-3 rounded-md text-sm whitespace-pre-wrap">
                    <p><span className="font-bold">Error:</span> {error}</p>
                </div>
            )}
        </div>
    );
};

export default DataSource;
