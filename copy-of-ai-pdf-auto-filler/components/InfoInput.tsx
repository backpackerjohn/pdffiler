
import React from 'react';

interface InfoInputProps {
  value: string;
  onChange: (value: string) => void;
}

const InfoInput: React.FC<InfoInputProps> = ({ value, onChange }) => {
  return (
    <div className="bg-white p-6 rounded-lg shadow-md">
      <h2 className="text-xl font-semibold text-slate-800 mb-3">Step 1: Provide Deal Information</h2>
      <p className="text-sm text-slate-500 mb-4">
        Add any other details here. The AI will use this text for information not found in your uploaded documents, such as the year, make, and model of a trade-in vehicle.
      </p>
      <div className="relative">
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="e.g., Trading in my 2021 Toyota RAV4. The current payoff is $15,000."
          className="w-full h-40 p-3 border border-slate-300 rounded-md focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition duration-150 ease-in-out resize-y"
          aria-label="Additional Information Input"
        />
      </div>
    </div>
  );
};

export default InfoInput;
