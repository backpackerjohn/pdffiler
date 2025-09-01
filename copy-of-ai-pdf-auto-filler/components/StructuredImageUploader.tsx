
import React from 'react';
import { DocumentImages, DocumentType } from '../types';
import { ImageIcon } from './icons/ImageIcon';
import { TrashIcon } from './icons/TrashIcon';

// Reusable Image Slot Component
const ImageSlot: React.FC<{
  type: DocumentType;
  label: string;
  description: string;
  file?: File;
  onImageChange: (type: DocumentType, file: File | null) => void;
}> = ({ type, label, description, file, onImageChange }) => {
  const [isDragging, setIsDragging] = React.useState(false);
  const [previewUrl, setPreviewUrl] = React.useState<string | null>(null);
  
  React.useEffect(() => {
    let objectUrl: string | null = null;
    if (file) {
      objectUrl = URL.createObjectURL(file);
      setPreviewUrl(objectUrl);
    } else {
      setPreviewUrl(null);
    }
    
    return () => {
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [file]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      onImageChange(type, e.target.files[0]);
    }
    e.target.value = ''; // Allow re-uploading the same file
  };

  const handleDrop = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const imageFile = Array.from(e.dataTransfer.files).find(f => f.type.startsWith('image/'));
      if (imageFile) {
        onImageChange(type, imageFile);
      }
      e.dataTransfer.clearData();
    }
  };

  const handleDragEnter = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };
  
  const handleDragLeave = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  return (
    <div>
      <h3 className="text-md font-semibold text-slate-700">{label}</h3>
      <p className="text-xs text-slate-500 mb-2">{description}</p>
      {file && previewUrl ? (
        <div className="relative group">
          <img src={previewUrl} alt={`${label} preview`} className="w-full h-32 object-cover rounded-md border border-slate-300" />
          <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity rounded-md">
            <button 
              onClick={() => onImageChange(type, null)}
              className="p-2 rounded-full bg-white/80 hover:bg-white text-slate-700"
              aria-label={`Remove ${label}`}
            >
              <TrashIcon className="w-6 h-6" />
            </button>
          </div>
        </div>
      ) : (
        <label
          htmlFor={`upload-${type}`}
          onDragEnter={handleDragEnter}
          onDragOver={handleDragEnter}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`flex flex-col items-center justify-center w-full h-32 px-4 transition bg-white border-2 border-slate-300 border-dashed rounded-md appearance-none cursor-pointer hover:border-sky-400 focus:outline-none ${isDragging ? 'border-sky-500 bg-sky-50' : ''}`}
        >
          <div className="flex items-center space-x-2 text-slate-500">
            <ImageIcon className="w-8 h-8" />
            <span className="font-medium text-sm">
              Drop image or <span className="text-sky-600 underline">browse</span>
            </span>
          </div>
          <input id={`upload-${type}`} type="file" className="hidden" accept="image/png, image/jpeg, image/webp" onChange={handleFileChange} />
        </label>
      )}
    </div>
  );
};

const Section: React.FC<{ title: string, children: React.ReactNode }> = ({ title, children }) => (
    <div>
        <h3 className="text-lg font-bold text-sky-800 mb-4 border-b border-sky-200 pb-2">{title}</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            {children}
        </div>
    </div>
);


interface StructuredImageUploaderProps {
  images: DocumentImages;
  onImageChange: (type: DocumentType, file: File | null) => void;
}

const StructuredImageUploader: React.FC<StructuredImageUploaderProps> = ({ images, onImageChange }) => {
  return (
    <div className="bg-white p-6 rounded-lg shadow-md">
      <h2 className="text-xl font-semibold text-slate-800 mb-1">Step 3: <span className="font-normal text-slate-500">(Optional)</span> Upload Customer Documents</h2>
      <p className="text-sm text-slate-500 mb-6">
        Upload photos of your documents. The AI will extract key information and attach printable documents to the final package.
      </p>
      <div className="space-y-8">
        <Section title="Customer Documents (Printable)">
            <ImageSlot
              type="driverLicense"
              label="Driver's License"
              description="Extracts customer info."
              file={images.driverLicense}
              onImageChange={onImageChange}
            />
            <ImageSlot
              type="insuranceCard"
              label="Insurance Card"
              description="Extracts company name."
              file={images.insuranceCard}
              onImageChange={onImageChange}
            />
            <ImageSlot
              type="registration"
              label="Spot Registration"
              description="No data extracted. For printing only."
              file={images.registration}
              onImageChange={onImageChange}
            />
        </Section>
        
        <Section title="New Car Details (Data Only)">
            <ImageSlot
                type="newCarVin"
                label="New Car VIN"
                description="Extracts VIN (Not printable)."
                file={images.newCarVin}
                onImageChange={onImageChange}
            />
            <ImageSlot
                type="newCarOdometer"
                label="New Car Odometer"
                description="Extracts mileage (Not printable)."
                file={images.newCarOdometer}
                onImageChange={onImageChange}
            />
        </Section>
        
        <Section title="Trade-in Details (Data Only)">
            <ImageSlot
                type="tradeVin"
                label="Trade-in VIN"
                description="Extracts VIN (Not printable)."
                file={images.tradeVin}
                onImageChange={onImageChange}
            />
            <ImageSlot
                type="tradeOdometer"
                label="Trade-in Odometer"
                description="Extracts mileage (Not printable)."
                file={images.tradeOdometer}
                onImageChange={onImageChange}
            />
        </Section>

      </div>
    </div>
  );
};

export default StructuredImageUploader;
