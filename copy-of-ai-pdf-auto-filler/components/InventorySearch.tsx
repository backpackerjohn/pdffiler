import React, { useState } from 'react';
import { SearchResult, Vehicle } from '../types';
import { SearchIcon } from './icons/SearchIcon';

interface InventorySearchProps {
  onSearch: (query: string) => void;
  isSearching: boolean;
  searchResult: SearchResult | null;
  searchError: string | null;
}

const VehicleCard: React.FC<{ vehicle: Vehicle }> = ({ vehicle }) => {
    const statusColor = vehicle.status === 'New' ? 'bg-sky-100 text-sky-800' : 'bg-amber-100 text-amber-800';
    return (
        <div className="bg-slate-50 border border-slate-200 p-4 rounded-lg transition-all hover:shadow-md hover:border-sky-300">
            <div className="flex justify-between items-start gap-4">
                <div>
                    <h4 className="font-bold text-slate-800">{vehicle.year} {vehicle.make} {vehicle.model}</h4>
                    <p className="text-sm text-slate-600">{vehicle.trim}</p>
                </div>
                <span className={`text-xs font-semibold py-1 px-3 rounded-full whitespace-nowrap ${statusColor}`}>
                    {vehicle.status}
                </span>
            </div>
            <div className="mt-3 pt-3 border-t border-slate-200 text-slate-500 flex justify-between items-center">
                <p className="text-xs"><strong>Stock #:</strong> {vehicle.stockNumber}</p>
                <p className="text-lg font-semibold text-sky-700">{vehicle.price}</p>
            </div>
        </div>
    );
};

const InventorySearch: React.FC<InventorySearchProps> = ({ onSearch, isSearching, searchResult, searchError }) => {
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
      <h2 className="text-xl font-semibold text-slate-800 mb-3">Step 2: Search Inventory</h2>
      <p className="text-sm text-slate-500 mb-4">
        Search the dealership's inventory.
      </p>
      <div className="space-y-4">
        <textarea
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="e.g., used 2022 tucson sel"
          className="w-full h-24 p-3 border border-slate-300 rounded-md focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition duration-150 ease-in-out resize-y"
          aria-label="Inventory Search Query Input"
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
              <SearchIcon className="w-5 h-5 mr-2" />
              Search Inventory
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
        <div className="mt-4 space-y-3">
            <div className="text-sm font-semibold text-slate-600">{searchResult.text}</div>
            {searchResult.vehicles && searchResult.vehicles.length > 0 && (
                 <div className="space-y-3 max-h-96 overflow-y-auto pr-2">
                     {searchResult.vehicles.map((vehicle) => (
                        <VehicleCard key={vehicle.stockNumber} vehicle={vehicle} />
                     ))}
                 </div>
            )}
        </div>
      )}
    </div>
  );
};

export default InventorySearch;