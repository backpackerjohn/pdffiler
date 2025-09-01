import { inventoryCsvData } from './inventoryData';
import { Vehicle, InventorySearchFilters } from '../types';
import { getInventorySearchFilters, filterVehiclesByFeatures } from './geminiService';

let inventoryCache: Vehicle[] | null = null;

const parseCSV = (csvData: string): Vehicle[] => {
    const lines = csvData.trim().split('\n');
    const headerLine = lines.shift();
    if (!headerLine) return [];

    const headers = headerLine.split(',');

    const stockNumberIndex = headers.indexOf('Stock Number');
    const statusIndex = headers.indexOf('N/U');
    const yearIndex = headers.indexOf('Year');
    const makeIndex = headers.indexOf('Make');
    const modelIndex = headers.indexOf('Model');
    const trimIndex = headers.indexOf('Chrome Style');
    const priceIndex = headers.indexOf('Asking Price');

    if ([stockNumberIndex, statusIndex, yearIndex, makeIndex, modelIndex, trimIndex, priceIndex].includes(-1)) {
        console.error("CSV header is missing one or more required columns: 'Stock Number', 'N/U', 'Year', 'Make', 'Model', 'Chrome Style', 'Asking Price'.");
        return [];
    }
    
    return lines.map(line => {
        // This regex handles comma-separated values, including those within quotes which may contain commas.
        const values = line.match(/(".*?"|[^",]+)(?=\s*,|\s*$)/g) || [];
        const cleanedValues = values.map(v => v.replace(/"/g, '').trim());

        return {
            stockNumber: cleanedValues[stockNumberIndex] || '',
            status: cleanedValues[statusIndex] === 'New' ? 'New' : 'Used',
            year: cleanedValues[yearIndex] || '',
            make: cleanedValues[makeIndex] || '',
            model: cleanedValues[modelIndex] || '',
            trim: cleanedValues[trimIndex] || '',
            price: cleanedValues[priceIndex] || '$0',
        };
    }).filter(v => v.stockNumber && v.year); // Ensure it's a valid row with key information.
};

const getStaticInventory = (): Vehicle[] => {
    if (!inventoryCache) {
        inventoryCache = parseCSV(inventoryCsvData);
    }
    return inventoryCache;
};

// Helper to parse price string like "$43,030" to a number
const parsePrice = (priceStr: string): number => {
  return Number(priceStr.replace(/[^0-9.-]+/g, ""));
};


export const searchInventory = async (query: string, inventoryCsv?: string | null): Promise<Vehicle[]> => {
    if (!query.trim()) {
        return [];
    }

    // Use live CSV data if provided, otherwise fall back to static data
    const allVehicles = inventoryCsv ? parseCSV(inventoryCsv) : getStaticInventory();

    // 1. Get structured filters from the AI for an initial, broad filtering pass.
    const basicFilters = await getInventorySearchFilters(query);
    
    let preFilteredResults = allVehicles;

    // 2. Apply the basic, structured filters locally. This is very fast.
    if (Object.keys(basicFilters).length > 0) {
        if (basicFilters.make) {
            preFilteredResults = preFilteredResults.filter(v => v.make.toLowerCase().includes(basicFilters.make!.toLowerCase()));
        }
        if (basicFilters.model) {
            preFilteredResults = preFilteredResults.filter(v => v.model.toLowerCase().includes(basicFilters.model!.toLowerCase()));
        }
        if (basicFilters.trim) {
            preFilteredResults = preFilteredResults.filter(v => v.trim.toLowerCase().includes(basicFilters.trim!.toLowerCase()));
        }
        if (basicFilters.year) {
            preFilteredResults = preFilteredResults.filter(v => v.year === String(basicFilters.year));
        }
        if (basicFilters.status) {
            preFilteredResults = preFilteredResults.filter(v => v.status.toLowerCase() === basicFilters.status!.toLowerCase());
        }
        if (basicFilters.priceLessThan) {
            preFilteredResults = preFilteredResults.filter(v => {
                const price = parsePrice(v.price);
                return price > 0 && price < basicFilters.priceLessThan!;
            });
        }
        if (basicFilters.priceGreaterThan) {
            preFilteredResults = preFilteredResults.filter(v => parsePrice(v.price) > basicFilters.priceGreaterThan!);
        }
    } else {
        // Fallback to simple keyword search if AI provides no basic filters
        const queryWords = query.toLowerCase().split(' ').filter(w => w.length > 1);
        preFilteredResults = preFilteredResults.filter(vehicle => {
            const vehicleString = `${vehicle.year} ${vehicle.make} ${vehicle.model} ${vehicle.trim} ${vehicle.status}`.toLowerCase();
            return queryWords.every(word => vehicleString.includes(word));
        });
    }

    // 3. If the query is complex (likely asking for features), send the smaller, pre-filtered list
    // to the AI for a more detailed, "smart" analysis.
    const queryWords = query.toLowerCase().split(' ').filter(w => w.length > 2);
    // A query with > 3 words might contain specific features. A cap is used to avoid sending too much data.
    if (queryWords.length > 3 && preFilteredResults.length > 0 && preFilteredResults.length < 50) {
        try {
            const finalResults = await filterVehiclesByFeatures(query, preFilteredResults);
            return finalResults;
        } catch (e) {
            console.error("Feature-based filtering failed, returning pre-filtered results.", e);
            // Fallback to the pre-filtered list if the second AI call fails
            return preFilteredResults;
        }
    }

    // 4. For simple queries, or if the pre-filtered list is empty/too large, return the results from the first pass.
    return preFilteredResults;
};