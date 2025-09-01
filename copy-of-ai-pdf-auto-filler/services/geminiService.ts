
import { GoogleGenAI, Type, Part } from "@google/genai";
import { UploadedPdf, DocumentImages, ExtractedData, ReviewablePdfData, InventorySearchFilters, Vehicle } from '../types';

if (!process.env.API_KEY) {
    throw new Error("API_KEY environment variable not set");
}

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

// Helper function to convert a File object to a base64 string
const fileToBase64 = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve((reader.result as string).split(",")[1]);
    reader.onerror = (error) => reject(error);
  });
  
export const extractStructuredDataFromImages = async (images: DocumentImages): Promise<ExtractedData> => {
    const model = 'gemini-2.5-flash';
    const imageParts: Part[] = [];
    const instructions: string[] = ["You are an expert AI at extracting structured information from document images for a car dealership. Analyze the following images and extract the requested fields. Your response MUST be a single, valid JSON object matching the provided schema."];

    // Build the image parts and instructions for the prompt
    for (const [type, file] of Object.entries(images)) {
        if (file) {
            const base64Image = await fileToBase64(file);
            imageParts.push({
                inlineData: { mimeType: file.type, data: base64Image },
            });

            switch (type) {
                case 'driverLicense':
                    instructions.push("From the Driver's License image, extract: firstName, lastName, full address (street, city, zip), state, dlNumber, and expirationDate.");
                    break;
                case 'insuranceCard':
                    instructions.push("From the Insurance Card image, extract ONLY the insuranceCompany name. Do NOT extract any VIN from the insurance card.");
                    break;
                case 'registration':
                    instructions.push("The user uploaded a vehicle registration. Do NOT extract any information from this image. It is for record-keeping only.");
                    break;
                case 'newCarVin':
                    instructions.push("From the New Car VIN image, extract: newCarVin.");
                    break;
                case 'newCarOdometer':
                    instructions.push("From the New Car Odometer image, extract: newCarOdometer mileage as a string.");
                    break;
                case 'tradeVin':
                    instructions.push("From the Trade-in Vehicle VIN image, extract: tradeVin.");
                    break;
                case 'tradeOdometer':
                    instructions.push("From the Trade-in Odometer image, extract: tradeOdometer mileage as a string.");
                    break;
            }
        }
    }
    
    if (imageParts.length === 0) {
        return {}; // No images, no data to extract
    }

    const textPart: Part = { text: instructions.join('\n') };

    try {
        const response = await ai.models.generateContent({
            model: model,
            contents: { parts: [ ...imageParts, textPart ] },
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        firstName: { type: Type.STRING, description: "The customer's first name." },
                        lastName: { type: Type.STRING, description: "The customer's last name." },
                        address: { type: Type.STRING, description: "The customer's full street address, including city and zip code." },
                        state: { type: Type.STRING, description: "The 2-letter state abbreviation from the address on the license." },
                        dlNumber: { type: Type.STRING, description: "The driver's license number." },
                        expirationDate: { type: Type.STRING, description: "The license expiration date (e.g., MM/DD/YYYY)." },
                        insuranceCompany: { type: Type.STRING, description: "The name of the insurance company." },
                        newCarVin: { type: Type.STRING, description: "The 17-character VIN of the new vehicle being purchased." },
                        newCarOdometer: { type: Type.STRING, description: "The mileage of the new vehicle being purchased." },
                        tradeVin: { type: Type.STRING, description: "The 17-character VIN of the customer's trade-in vehicle." },
                        tradeOdometer: { type: Type.STRING, description: "The mileage of the customer's trade-in vehicle." },
                    },
                },
            },
        });
        
        const jsonText = response.text.trim();
        const parsedJson = JSON.parse(jsonText);

        return parsedJson as ExtractedData;

    } catch (error) {
        console.error("Error extracting structured data with Gemini API:", error);
        if (error instanceof Error) {
            throw new Error(`The AI service failed to extract data from images: ${error.message}.`);
        }
        throw new Error("An unknown error occurred while extracting image data.");
    }
};

export const getInventorySearchFilters = async (query: string): Promise<InventorySearchFilters> => {
    const model = 'gemini-2.5-flash';

    const prompt = `
        You are an intelligent search filter generator for a car dealership's inventory system.
        Your task is to analyze a user's natural language query and convert it into a structured JSON object of search filters.

        USER QUERY:
        "${query}"

        INSTRUCTIONS:
        1.  Analyze the user's query for all possible search criteria.
        2.  The available fields to filter on are: 'make', 'model', 'trim', 'year', 'status' (can be 'New' or 'Used'), and 'price'.
        3.  For price queries like "under $50,000", "less than 50k", or "<50000", use the 'priceLessThan' field.
        4.  For price queries like "over $30,000", "more than 30k", or ">30000", use the 'priceGreaterThan' field.
        5.  For status, map terms like "new" to "New" and "used" or "pre-owned" to "Used".
        6.  Extract numerical values for year and prices. For example, '50k' should become 50000.
        7.  Your entire response MUST be ONLY a valid JSON object matching the provided schema. Do not include any text, comments, or markdown.

        CSV DATA SCHEMA FOR CONTEXT:
        - "N/U": Contains 'New' or 'Used'. This maps to the 'status' filter.
        - "Year": The vehicle year. Maps to the 'year' filter.
        - "Make": The vehicle make. Maps to the 'make' filter.
        - "Model": The vehicle model. Maps to the 'model' filter.
        - "Chrome Style": This is the trim level. Maps to the 'trim' filter.
        - "Asking Price": The price of the vehicle. Maps to 'priceLessThan' or 'priceGreaterThan'.
    `;

    try {
        const response = await ai.models.generateContent({
            model: model,
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        make: { type: Type.STRING, description: "The vehicle make (e.g., Hyundai, Ford)." },
                        model: { type: Type.STRING, description: "The vehicle model (e.g., Tucson, Palisade)." },
                        trim: { type: Type.STRING, description: "The vehicle trim level (e.g., SEL, Limited)." },
                        year: { type: Type.INTEGER, description: "The vehicle year (e.g., 2022)." },
                        status: { type: Type.STRING, description: "The vehicle status, either 'New' or 'Used'." },
                        priceLessThan: { type: Type.NUMBER, description: "Filter for price less than this value." },
                        priceGreaterThan: { type: Type.NUMBER, description: "Filter for price greater than this value." },
                    },
                },
                temperature: 0,
            },
        });

        const jsonText = response.text.trim();
        const parsedJson = JSON.parse(jsonText);
        return parsedJson as InventorySearchFilters;

    } catch (error) {
        console.error("Error calling Gemini API for search filters:", error);
        if (error instanceof Error) {
            throw new Error(`The AI service failed to generate search filters: ${error.message}.`);
        }
        throw new Error("An unknown error occurred while communicating with the AI service.");
    }
};


export const filterVehiclesByFeatures = async (query: string, vehicles: Vehicle[]): Promise<Vehicle[]> => {
    if (vehicles.length === 0) {
        return [];
    }

    const model = 'gemini-2.5-flash';

    const vehicleDataForPrompt = vehicles.map(v => ({
        stockNumber: v.stockNumber,
        year: v.year,
        make: v.make,
        model: v.model,
        trim: v.trim,
        price: v.price
    }));

    const prompt = `
        You are an expert car dealership inventory specialist. Your task is to intelligently filter a list of vehicles based on a user's specific feature requests. You must use your knowledge of car models and trim levels to infer which vehicles have the requested features.

        USER QUERY:
        "${query}"

        VEHICLE LIST TO FILTER:
        ${JSON.stringify(vehicleDataForPrompt, null, 2)}

        INSTRUCTIONS:
        1.  Carefully analyze the USER QUERY to identify all specific features requested (e.g., "heated steering wheel", "sunroof", "leather seats", "navigation", "AWD").
        2.  Examine each vehicle in the VEHICLE LIST. Pay close attention to the "trim" name (e.g., Limited, Calligraphy, SEL, XRT, N Line).
        3.  Use your external knowledge. For example, you should know that a "Limited" or "Calligraphy" trim is a high-end version and is very likely to have features like a sunroof and heated steering wheel, whereas a base "SE" or "SEL" trim might not.
        4.  Compare the user's requested features with the likely features of each vehicle's trim level.
        5.  Your entire response MUST be ONLY a valid JSON object containing a single key "matchingStockNumbers", which is an array of strings. Each string in the array should be the stock number of a vehicle that matches the query.
        6.  If no vehicles match, return an empty array: \`{ "matchingStockNumbers": [] }\`.
        7.  Do not include any text, comments, or markdown outside of the JSON object.

        EXAMPLE RESPONSE FORMAT:
        {
          "matchingStockNumbers": ["5TU904", "5TU852A"]
        }
    `;

    try {
        const response = await ai.models.generateContent({
            model: model,
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        matchingStockNumbers: {
                            type: Type.ARRAY,
                            items: { type: Type.STRING }
                        }
                    }
                },
                temperature: 0,
            },
        });

        const jsonText = response.text.trim();
        const parsedJson = JSON.parse(jsonText);
        const matchingStockNumbers: string[] = parsedJson.matchingStockNumbers || [];
        
        const matchingStockNumbersSet = new Set(matchingStockNumbers);
        
        const finalVehicles = vehicles.filter(v => matchingStockNumbersSet.has(v.stockNumber));

        return finalVehicles;

    } catch (error) {
        console.error("Error calling Gemini API for feature filtering:", error);
        throw new Error("The AI service failed to perform feature-based filtering.");
    }
};


export const extractPdfData = async (userInfo: string, extractedData: ExtractedData, pdfs: Pick<UploadedPdf, 'name' | 'fields'>[]): Promise<ReviewablePdfData[]> => {
  const model = 'gemini-2.5-flash';

  const availableFieldsText = pdfs.map(pdf =>
    `PDF File: "${pdf.name}"\nFields:\n- ${pdf.fields.join('\n- ')}`
  ).join('\n\n');

  const extractedDataText = Object.keys(extractedData).length > 0
    ? JSON.stringify(extractedData, null, 2)
    : "No data was extracted from images.";

  const prompt = `
    You are an intelligent AI assistant for a car dealership. Your task is to extract structured data and map it to fillable fields in PDF documents. Your output MUST be a valid JSON array.

    You have two sources of information.
    1. A structured JSON object with data extracted from official documents (license, VIN stickers, etc.). This is your most reliable source.
    2. A block of unstructured text provided by the user. Use this for information not found in the structured data, especially for trade-in vehicle details like year, make, and model.

    --- STRUCTURED DATA FROM DOCUMENTS ---
    ${extractedDataText}
    --- END STRUCTURED DATA ---

    --- USER-PROVIDED TEXT ---
    ${userInfo}
    --- END USER-PROVIDED TEXT ---

    Here are the available PDF files and their corresponding fillable field names:
    --- AVAILABLE PDF FIELDS ---
    ${availableFieldsText}
    --- END AVAILABLE PDF FIELDS ---

    INSTRUCTIONS:
    1.  **Prioritize structured data.** If a value (like \`newCarVin\`) exists in the structured data, use it.
    2.  **Analyze user text for missing info.** Look for the trade-in vehicle's year, make, and model in the user text (e.g., "trading in my 2019 Honda Civic"). Populate \`tradeYear\`, \`tradeMake\`, and \`tradeModel\` from this text.
    3.  **Differentiate Vehicles.** PDFs often have generic fields like "VIN" or "Odometer". Use context to assign the correct value:
        *   If a field is in a section labeled "Trade-In", use \`tradeVin\` or \`tradeOdometer\`.
        *   Otherwise, assume the field is for the new car and use \`newCarVin\` or \`newCarOdometer\`.
    4.  **Your entire response must be ONLY a valid JSON array.** Each object in the array represents one PDF file.
    5.  Each object must have two keys: "fileName" (string) and "fieldValues" (an object). The fileName must exactly match one of the provided PDF file names.
    6.  The "fieldValues" object's keys must be the exact form field names from the PDF.
    7.  The value for each field name MUST be another object with three specific keys:
        *   "value": The data to fill in. Use a boolean (true/false) for checkboxes, and a string for all other fields. If a value cannot be found, use an empty string "".
        *   "confidence": A string, either "high", "medium", or "low". "high" for direct matches from structured data. "medium" for strong inferences from user text. "low" for educated guesses.
        *   "reasoning": A brief string (max 20 words) explaining your source (e.g., "From newCarVin in JSON.", "From user text about trade-in.", "Inferred as new car odometer.").
    8.  Do not include any text, comments, or markdown (like \`\`\`json) outside of the JSON array. Your response must start with '[' and end with ']'.

    EXAMPLE MAPPING:
    For a PDF field named "VehicleIdentificationNumber", your reasoning for using \`newCarVin\` might be "Inferred as new car VIN for main vehicle section."
    For a field named "TradeMake", your reasoning for using the user's text might be "Identified 'Honda' in user text for trade-in."
  `;
  
  try {
    const response = await ai.models.generateContent({
      model: model,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        temperature: 0.1
      },
    });

    let jsonText = response.text.trim();
    
    if (jsonText.startsWith('```json')) {
      jsonText = jsonText.substring(7, jsonText.length - 3).trim();
    } else if (jsonText.startsWith('```')) {
       jsonText = jsonText.substring(3, jsonText.length - 3).trim();
    }

    const parsedJson = JSON.parse(jsonText);

    if (!Array.isArray(parsedJson)) {
        throw new Error("AI response was not in the expected JSON array format.");
    }
    
    return parsedJson as ReviewablePdfData[];

  } catch (error) {
    console.error("Error calling Gemini API:", error);
    if (error instanceof Error) {
        throw new Error(`The AI service returned an error: ${error.message}. This can happen if the API key is invalid or if there's a temporary service issue.`);
    }
    throw new Error("An unknown error occurred while communicating with the AI service.");
  }
};