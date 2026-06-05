/**
 * CENTRAL CURRENCY FORMATTING UTILITIES
 * Uses the native JS Intl API to format currencies dynamically and extract symbols.
 * Zero external dependencies.
 */

/**
 * Formats a number to currency based on the target ISO 4217 code.
 * @param amount The numeric value to format
 * @param currencyCode The ISO 4217 3-letter currency code (e.g. "USD", "INR", "EUR", "GBP")
 * @returns Formatted currency string
 */
export function formatCurrency(amount: number, currencyCode: string = "USD"): string {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currencyCode,
    }).format(amount);
  } catch (error) {
    console.error(`Error formatting currency: ${currencyCode}`, error);
    // Fallback format
    return `${currencyCode} ${amount.toFixed(2)}`;
  }
}

/**
 * Retrieves the corresponding symbol for a given ISO 4217 currency code.
 * @param currencyCode The ISO 4217 3-letter currency code (e.g. "USD", "INR", "EUR", "GBP")
 * @returns The currency symbol string (e.g. "$", "₹", "€", "£")
 */
export function getCurrencySymbol(currencyCode: string = "USD"): string {
  try {
    return (0).toLocaleString("en-US", {
      style: "currency",
      currency: currencyCode,
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).replace(/\d/g, "").trim();
  } catch (error) {
    console.error(`Error extracting currency symbol for: ${currencyCode}`, error);
    return "$"; // Fallback to dollar sign
  }
}

export const COMMON_CURRENCIES = [
  { code: "USD", name: "United States Dollar ($)" },
  { code: "INR", name: "Indian Rupee (₹)" },
  { code: "EUR", name: "Euro (€)" },
  { code: "GBP", name: "British Pound (£)" },
  { code: "JPY", name: "Japanese Yen (¥)" },
  { code: "CAD", name: "Canadian Dollar ($)" },
  { code: "AUD", name: "Australian Dollar ($)" },
  { code: "CHF", name: "Swiss Franc (CHF)" },
  { code: "CNY", name: "Chinese Yuan (¥)" },
  { code: "SGD", name: "Singapore Dollar ($)" },
];
