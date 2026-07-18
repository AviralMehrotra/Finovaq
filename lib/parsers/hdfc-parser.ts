import { ExtractedRow, PDFGroupedLine, PDFTextItem, StatementParser } from "./types";

// ─── HDFC Bank Statement Column X-Boundary Map ─────────────────────────────
// Derived from real HDFC statement PDF coordinate inspection:
//
//  Date        : x0 ~  34
//  Narration   : x0 ~  68–256
//  Chq/Ref     : x0 ~ 289
//  Value Dt    : x0 ~ 362
//  Withdrawal  : x0 ~ 405–470   (amount column for DEBITS)
//  Deposit     : x0 ~ 491–548   (amount column for CREDITS)
//  Balance     : x0 ~ 564–627
//
// Decision rule: if the last amount item's x0 > DEPOSIT_THRESHOLD → it's in
// the Deposit column (INCOME). Otherwise it's in Withdrawal (EXPENSE).
//
// Page width ~595 pts (A4). Balance right-edge ~627. Deposit mid ~516.
// Threshold sits between Withdrawal-mid (~456) and Deposit-mid (~516): 490.

const DEPOSIT_X_THRESHOLD = 490; // x0 > this → Deposit (INCOME)
const BALANCE_X_THRESHOLD = 560; // x0 > this → Closing Balance (skip for type detection)

// PDF.js Y-coordinates increase bottom-to-top (unlike screen CSS top-to-bottom).
// pdfplumber uses top (from top), PDF.js uses y (from bottom of page).
// We group items whose Y-coordinates differ by < Y_TOLERANCE as the same row.
const Y_TOLERANCE = 5;

export const HdfcParser: StatementParser = {
  name: "hdfc-pdf-parser",
  bankName: "HDFC Bank",

  detect(lines: PDFGroupedLine[]): boolean {
    const fullText = lines
      .flatMap((line) => line.items.map((it) => it.str))
      .join(" ")
      .toUpperCase();

    return (
      fullText.includes("HDFC BANK") ||
      fullText.includes("HDFC0") ||
      fullText.includes("DIGISAVE") ||
      fullText.includes("DIGISAVEYOUTHACCOUNT")
    );
  },

  async parse(pdfDoc: any): Promise<ExtractedRow[]> {
    const extractedRows: ExtractedRow[] = [];
    let currentTx: ExtractedRow | null = null;

    for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum++) {
      const page = await pdfDoc.getPage(pageNum);
      const textContent = await page.getTextContent();

      // Filter only real text items (skip TextMark / annotation objects)
      const textItems: PDFTextItem[] = textContent.items
        .filter((item: any) => item.str && item.str.trim() !== "" && Array.isArray(item.transform))
        .map((item: any) => ({
          str: item.str.trim(),
          x: item.transform[4],
          y: item.transform[5],
        }));

      if (textItems.length === 0) continue;

      // Sort top-to-bottom (PDF.js y is from bottom, so higher y = higher on page)
      textItems.sort((a, b) => {
        if (Math.abs(a.y - b.y) < Y_TOLERANCE) return a.x - b.x; // same row → left to right
        return b.y - a.y; // top-to-bottom
      });

      // Group into logical rows by Y proximity
      const groupedLines: PDFGroupedLine[] = [];
      let currentLineY = textItems[0].y;
      let currentLine: PDFTextItem[] = [textItems[0]];

      for (let i = 1; i < textItems.length; i++) {
        const item = textItems[i];
        if (Math.abs(item.y - currentLineY) < Y_TOLERANCE) {
          currentLine.push(item);
        } else {
          groupedLines.push({ y: currentLineY, items: [...currentLine].sort((a, b) => a.x - b.x) });
          currentLineY = item.y;
          currentLine = [item];
        }
      }
      if (currentLine.length > 0) {
        groupedLines.push({ y: currentLineY, items: [...currentLine].sort((a, b) => a.x - b.x) });
      }

      // ── Process each grouped line ──────────────────────────────────────────
      for (const line of groupedLines) {
        const firstItem = line.items[0];
        const numItems = line.items.length;

        // Does this line start with a date in DD/MM/YY or DD/MM/YYYY format?
        const dateMatch = firstItem.str.match(/^(\d{2})\/(\d{2})\/(\d{2,4})$/);

        if (dateMatch) {
          // Flush previous transaction
          if (currentTx) {
            extractedRows.push(currentTx);
            currentTx = null;
          }

          // An HDFC transaction row must have: Date, Narration..., Ref, ValueDate, Amount, Balance
          // Minimum: [Date, Ref, ValueDt, Amount, Balance] = 5 items
          if (numItems < 5) continue;

          const dateStr = firstItem.str;

          // Walk items right-to-left to identify Balance and Amount columns
          // by their X coordinates.
          let balanceItem: PDFTextItem | null = null;
          let amountItem: PDFTextItem | null = null;

          // Scan from the right end of the line
          for (let idx = numItems - 1; idx >= 0; idx--) {
            const it = line.items[idx];
            const numVal = parseFloat(it.str.replace(/,/g, ""));
            if (isNaN(numVal)) continue;

            if (!balanceItem && it.x >= BALANCE_X_THRESHOLD) {
              balanceItem = it;
              continue;
            }
            if (balanceItem && !amountItem) {
              // This numeric item is to the left of balance — it's the transaction amount
              amountItem = it;
              break;
            }
          }

          if (!balanceItem || !amountItem) continue;

          const amountVal = parseFloat(amountItem.str.replace(/,/g, ""));
          if (isNaN(amountVal) || amountVal <= 0) continue;

          // ── Determine INCOME vs EXPENSE by the amount column's X position ──
          // Withdrawal Amt column: x ~ 405–490
          // Deposit Amt column:    x ~ 491–560
          const isDeposit = amountItem.x > DEPOSIT_X_THRESHOLD;
          const type: "INCOME" | "EXPENSE" = isDeposit ? "INCOME" : "EXPENSE";

          // ── Extract narration: all items between Date(idx=0) and Ref.No ──
          // Ref.No is a 15–16 digit numeric string; Value Dt is DD/MM/YY
          // Narration items sit at x < 285 (narration column ends before Chq/Ref)
          const narrationParts: string[] = [];
          for (let idx = 1; idx < numItems; idx++) {
            const it = line.items[idx];
            if (it.x >= 280) break; // past narration zone
            narrationParts.push(it.str);
          }
          const narrationText = narrationParts.join(" ").trim();

          // Parse date
          const [day, month, year] = dateStr.split("/").map(Number);
          const fullYear = year < 100 ? 2000 + year : year;
          const txDate = new Date(fullYear, month - 1, day);

          currentTx = {
            date: txDate,
            dateStr,
            originalNarration: narrationText,
            amount: amountVal,
            type,
          };
        } else {
          // ── Narration continuation line ────────────────────────────────────
          if (currentTx) {
            // Only append if all items are within the narration column (x < 285)
            const allInNarrationZone = line.items.every((it) => it.x < 285);
            if (allInNarrationZone) {
              const continuation = line.items.map((it) => it.str).join(" ").trim();
              if (continuation) {
                currentTx.originalNarration += " " + continuation;
              }
            }
          }
        }
      }
    }

    // Flush final transaction
    if (currentTx) {
      extractedRows.push(currentTx);
    }

    return extractedRows;
  },
};
