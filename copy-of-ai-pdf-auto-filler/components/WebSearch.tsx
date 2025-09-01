import React, { useState } from 'react';
import { SearchResult, Vehicle } from '../types';
import { GlobeAltIcon } from './icons/GlobeAltIcon';
import { LinkIcon } from './icons/LinkIcon';

interface WebSearchProps {
  onSearch: (query: string) => void;
  isSearching: boolean;
  searchResult: SearchResult | null;
  searchError: string | null;
}

const VehicleCard: React.FC<{ vehicle: Vehicle }> = ({ vehicle }) => (
    <div className="bg-slate-50 border border-slate-200 p-4 rounded-lg transition-all hover:shadow-md hover:border-sky-300">
        <div className="flex justify-between items-start gap-4">
            <div>
                <h4 className="font-bold text-slate-800">{vehicle.model} {vehicle.trim}</h4>
                <p className="text-lg font-semibold text-sky-700">{vehicle.price}</p>
            </div>
            <a 
                href={vehicle.link} 
                target="_blank" 
                rel="noopener noreferrer"
                className="text-sm bg-sky-100 text-sky-800 font-semibold py-1 px-3 rounded-full hover:bg-sky-200 transition-colors whitespace-nowrap"
            >
                View Details
            </a>
        </div>
        <div className="mt-3 pt-3 border-t border-slate-200 text-xs text-slate-500 space-y-1">
            <p><strong>Stock #:</strong> {vehicle.stockNumber}</p>
            <p><strong>VIN:</strong> {vehicle.vin}</p>
        </div>
    </div>
);

const WebSearch: React.FC<WebSearchProps> = ({ onSearch, isSearching, searchResult, searchError }) => {
  const [query, setQuery] = useState('');

  const handleSearchClick = () => {
    onSearch(query);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSearchClick();
    }
  };

  return (
    <div className="bg-white p-6 rounded-lg shadow-md">
      <h2 className="text-xl font-semibold text-slate-800 mb-3">1.2 Query Website Information</h2>
      <p className="text-sm text-slate-500 mb-4">
        Ask questions about inventory, specials, or services. The AI will search{' '}
        <code className="text-xs bg-slate-100 p-1 rounded">herrnsteinhyundai.com</code> to find the answer.
      </p>
      <div className="space-y-4">
        <textarea
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="e.g., Show me new Tucsons under $40,000"
          className="w-full h-24 p-3 border border-slate-300 rounded-md focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition duration-150 ease-in-out resize-y"
          aria-label="Website Search Query Input"
          disabled={isSearching}
        />
        <button
          onClick={handleSearchClick}
          disabled={isSearching || !query.trim()}
          className="w-full flex items-center justify-center bg-sky-600 text-white font-bold py-2 px-4 rounded-lg hover:bg-sky-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-sky-500 transition-all duration-150 ease-in-out disabled:bg-slate-300 disabled:cursor-not-allowed"
        >
          {isSearching ? (
            <>
              <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              Searching...
            </>
          ) : (
            <>
              <GlobeAltIcon className="w-5 h-5 mr-2" />
              Search Website
            </>
          )}
        </button>
      </div>

      {searchError && (
        <div className="mt-4 bg-red-50 border border-red-200 text-red-700 p-3 rounded-md text-sm">
            <p><span className="font-bold">Search failed:</span> {searchError}</p>
        </div>
      )}

      {searchResult && (
        <div className="mt-4 space-y-4">
            <div className="bg-slate-50 border border-slate-200 p-4 rounded-md">
                <h3 className="font-semibold text-slate-800 mb-2">AI Response</h3>
                <p className="text-sm text-slate-700 whitespace-pre-wrap">{searchResult.text}</p>
            </div>

            {searchResult.vehicles && searchResult.vehicles.length > 0 && (
                 <div className="space-y-3">
                     <h3 className="font-semibold text-slate-800">Inventory Details</h3>
                     {searchResult.vehicles.map((vehicle, index) => (
                        <VehicleCard key={vehicle.vin || index} vehicle={vehicle} />
                     ))}
                 </div>
            )}

            {searchResult.sources && searchResult.sources.length > 0 && (
                 <div className="bg-green-50 border border-green-200 p-4 rounded-md">
                    <h3 className="font-semibold text-green-800 mb-3">Sources</h3>
                    <ul className="space-y-2">
                        {searchResult.sources.map((source, index) => (
                            <li key={index} className="flex items-start space-x-2">
                                <LinkIcon className="w-4 h-4 text-green-600 mt-1 flex-shrink-0" />
                                <a 
                                    href={source.uri} 
                                    target="_blank" 
                                    rel="noopener noreferrer" 
                                    className="text-sm text-green-700 hover:text-green-900 hover:underline"
                                >
                                    {source.title || source.uri}
                                </a>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </div>
      )}
    </div>
  );
};

export default WebSearch;