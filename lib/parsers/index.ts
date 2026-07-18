import { PDFGroupedLine, StatementParser } from "./types";
import { HdfcParser } from "./hdfc-parser";

export const PARSERS: StatementParser[] = [
  HdfcParser,
  // Add future parser instances (e.g. IciciParser, SbiParser) here to extend support
];

/**
 * Iterates through registered parser plugins and returns the one matching
 * the statement text signatures, or null if no matching parser is found.
 */
export function getParserForStatement(lines: PDFGroupedLine[]): StatementParser | null {
  for (const parser of PARSERS) {
    if (parser.detect(lines)) {
      return parser;
    }
  }
  return null;
}
