export interface PredictRequest {
  description: string;
  user_id?: string;
  custom_rules?: Record<string, string>;
}

export interface PredictResponse {
  category: string;
  confidence: number;
  is_custom_rule?: boolean;
}

export interface CategorizeResult {
  category: string;
  confidence: number;
  isFallback: boolean;
  isCustomRule?: boolean;
}

// Use ML_API_URL (no NEXT_PUBLIC_ prefix) — this service is server-side only.
// The URL is intentionally not exposed to the client bundle.
const ML_API_URL = process.env.ML_API_URL;
if (!ML_API_URL) {
  throw new Error(
    "[prediction.service] ML_API_URL is not configured. Set it in your environment variables."
  );
}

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
 * Categorizes a single transaction description by calling the FastAPI ML model.
 */
export async function categorizeTransaction(
  description: string,
  userId?: string,
  customRules?: Record<string, string>
): Promise<CategorizeResult> {
  try {
    const response = await fetch(`${ML_API_URL}/predict`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        description,
        user_id: userId,
        custom_rules: customRules,
      } as PredictRequest),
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
      isCustomRule: data.is_custom_rule ?? false,
    };
  } catch (error) {
    console.error(`Error calling ML categorization service for "${description}":`, error);
    return {
      category: "Other",
      confidence: 0.0,
      isFallback: true,
      isCustomRule: false,
    };
  }
}

/**
 * Batch categorizes multiple transaction descriptions in a single HTTP request.
 */
export async function categorizeBatchTransactions(
  items: Array<{ description: string; userId?: string; customRules?: Record<string, string> }>
): Promise<CategorizeResult[]> {
  try {
    const payload = {
      items: items.map((item) => ({
        description: item.description,
        user_id: item.userId,
        custom_rules: item.customRules,
      })),
    };

    const response = await fetch(`${ML_API_URL}/predict-batch`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      throw new Error(`ML API Batch returned status: ${response.status}`);
    }

    const data: { predictions: PredictResponse[] } = await response.json();

    return data.predictions.map((p) => ({
      category: p.category,
      confidence: p.confidence,
      isFallback: false,
      isCustomRule: p.is_custom_rule ?? false,
    }));
  } catch (error) {
    console.error("Error calling batch ML categorization service:", error);
    // Fallback array
    return items.map(() => ({
      category: "Other",
      confidence: 0.0,
      isFallback: true,
      isCustomRule: false,
    }));
  }
}

