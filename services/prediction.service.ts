export interface PredictRequest {
  description: string;
}

export interface PredictResponse {
  category: string;
  confidence: number;
}

export interface CategorizeResult {
  category: string;
  confidence: number;
  isFallback: boolean;
}

// Fallback to localhost if the env variable isn't specified
const ML_API_URL = process.env.NEXT_PUBLIC_ML_API_URL || "http://127.0.0.1:8000";

/**
 * Cleans a bank narration string to remove transaction IDs, reference numbers,
 * UPI suffix handles, and repetitive noise so the ML model gets clean merchant names.
 */
export function cleanNarration(narration: string): string {
  if (!narration) return "";

  let cleaned = narration.toUpperCase();

  // 1. Split into lines, join with spaces to make it single line
  cleaned = cleaned.replace(/\r?\n|\r/g, " ");

  // 2. Remove transaction handles (e.g. @PTYBL-YESB0PTM, @paytm, @okaxis)
  cleaned = cleaned.replace(/@[A-Z0-9.\-_]+/g, " ");

  // 3. Remove common banking prefixes/noise
  const noisePrefixes = [
    /\bUPI\b/g,
    /\bACH\b/g,
    /\bDR\b/g,
    /\bCR\b/g,
    /\bTRF\b/g,
    /\bFT\b/g,
    /\bIMPS\b/g,
    /\bNEFT\b/g,
    /\bRTGS\b/g,
    /\bCHQ\b/g,
    /\bREF\b/g,
    /\bTP\b/g,
    /\bLIMITED\b/g,
  ];
  for (const prefix of noisePrefixes) {
    cleaned = cleaned.replace(prefix, " ");
  }

  // 4. Remove reference and phone numbers (any string of 6 or more digits)
  cleaned = cleaned.replace(/\b\d{6,}\b/g, " ");

  // 5. Remove long hex or alpha-numeric IDs (alphanumeric sequences of 8 or more characters containing at least some digits)
  cleaned = cleaned.replace(/\b(?=[A-Z]*\d)[A-Z0-9]{8,}\b/g, " ");

  // 6. Clean up single characters or small artifacts like "D-" "TP-" "D " etc.
  cleaned = cleaned.replace(/\b[A-Z0-9\-_]{1,2}\b/g, " ");

  // 7. Remove double spaces and punctuation that doesn't help
  cleaned = cleaned.replace(/[^\w\s]/g, " "); // Replace punctuation with space
  cleaned = cleaned.replace(/\s+/g, " ").trim();

  // 8. Title-case the output for display
  return cleaned
    .toLowerCase()
    .split(" ")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

/**
 * Categorizes a transaction description by calling the FastAPI ML model.
 * If the model is offline or returns an error, it falls back to the "Other"
 * category with a confidence of 0.0, flagged with `isFallback: true`.
 * 
 * @param description - The narration or transaction string from the bank statement.
 * @returns An object containing the category, confidence, and a fallback flag.
 */
export async function categorizeTransaction(description: string): Promise<CategorizeResult> {
  try {
    const response = await fetch(`${ML_API_URL}/predict`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ description } as PredictRequest),
      // Apply a timeout of 5 seconds to prevent hanging the application if the ML service is down
      signal: AbortSignal.timeout(5000),
    });

    if (!response.ok) {
      throw new Error(`ML API returned status: ${response.status}`);
    }

    const data: PredictResponse = await response.json();

    return {
      category: data.category,
      confidence: data.confidence,
      isFallback: false,
    };
  } catch (error) {
    console.error(`Error calling ML categorization service for "${description}":`, error);
    
    // Graceful fallback to avoid breaking the application flow
    return {
      category: "Other",
      confidence: 0.0,
      isFallback: true,
    };
  }
}

