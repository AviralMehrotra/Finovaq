"use client";

import { useState, useRef, useTransition } from "react";
import Script from "next/script";
import { useRouter } from "next/navigation";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";
import { FileUp, Lock, Check, Loader2, AlertCircle, RefreshCw, Landmark, Trash2 } from "lucide-react";
import { formatCurrency } from "@/lib/currency";
import {
  predictCategoryAction,
  createExpensesBulkAction,
} from "@/app/actions/expense";
import {
  getUserSubscriptionStatusAction,
  checkAndUpdateImportUsageAction,
  createRazorpayOrderAction,
  upgradeUserToProAction,
  UserSubscriptionStatus,
} from "@/app/actions/subscription";
import { loadRazorpayScript } from "@/lib/razorpay-client";
import { getParserForStatement } from "@/lib/parsers";
import { PDFGroupedLine } from "@/lib/parsers/types";

interface Category {
  id: string;
  name: string;
}

interface StatementImportDialogProps {
  categories: Category[];
  currency?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface ParsedTx {
  tempId: string;
  date: Date;
  dateStr: string;
  originalNarration: string;
  description: string;
  amount: number;
  type: "EXPENSE" | "INCOME";
  predictedCategoryId: string;
  confidence: number;
  isFallback: boolean;
  selected: boolean;
}

export default function StatementImportDialog({
  categories,
  currency = "USD",
  open,
  onOpenChange,
}: StatementImportDialogProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  // PDF.js script state
  const [pdfjsLoaded, setPdfjsLoaded] = useState(false);

  // Subscription state
  const [subStatus, setSubStatus] = useState<UserSubscriptionStatus | null>(null);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);

  // Upload state flow
  const [file, setFile] = useState<File | null>(null);
  const [password, setPassword] = useState("");
  const [isPasswordRequired, setIsPasswordRequired] = useState(false);
  const [wrongPassword, setWrongPassword] = useState(false);

  // Parsing & ML progress states
  const [parsingStep, setParsingStep] = useState<"idle" | "reading" | "categorizing" | "review">("idle");
  const [progressPercent, setProgressPercent] = useState(0);

  // Parsed results
  const [transactions, setTransactions] = useState<ParsedTx[]>([]);

  // Refs for tracking async file/password callbacks
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pdfDataRef = useRef<ArrayBuffer | null>(null);
  const passwordCallbackRef = useRef<((password: string) => void) | null>(null);

  // Category fallback ID
  const otherCategory = categories.find((c) => c.name.toLowerCase() === "other") || categories[0];

  // Load subscription status on mount/open
  const loadSubStatus = async () => {
    const res = await getUserSubscriptionStatusAction();
    if (res.success && res.status) {
      setSubStatus(res.status);
    }
  };

  const handlePdfjsLoad = () => {
    if (typeof window !== "undefined" && (window as any).pdfjsLib) {
      (window as any).pdfjsLib.GlobalWorkerOptions.workerSrc =
        "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.4.120/pdf.worker.min.js";
      setPdfjsLoaded(true);
    }
  };

  // Reset dialog state
  const resetState = () => {
    setFile(null);
    setPassword("");
    setIsPasswordRequired(false);
    setWrongPassword(false);
    setParsingStep("idle");
    setProgressPercent(0);
    setTransactions([]);
    pdfDataRef.current = null;
    passwordCallbackRef.current = null;
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;

    // Check subscription import quota limit
    const quotaRes = await checkAndUpdateImportUsageAction();
    if (!quotaRes.canImport) {
      toast.error(quotaRes.error || "Free Tier limit reached. Please upgrade to Pro!");
      setShowUpgradeModal(true);
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    const isPdf =
      selectedFile.type === "application/pdf" ||
      selectedFile.name.toLowerCase().endsWith(".pdf");
    if (!isPdf) {
      toast.error("Please upload a valid PDF bank statement");
      return;
    }
    setFile(selectedFile);
    processFile(selectedFile);
  };

  const handleUpgradeToPro = async () => {
    startTransition(async () => {
      const isLoaded = await loadRazorpayScript();
      if (!isLoaded) {
        toast.error("Failed to load Razorpay SDK. Please check your internet connection.");
        return;
      }

      const res = await createRazorpayOrderAction();
      if (!res.success || !res.orderId || !res.keyId) {
        toast.error(res.error || "Failed to initialize checkout session");
        return;
      }

      const options = {
        key: res.keyId,
        amount: res.amount,
        currency: res.currency,
        name: "Finovaq Fintech",
        description: "Upgrade to Pro Subscription",
        image: "/Finovaq-favicon.png",
        order_id: res.orderId,
        handler: async function (response: any) {
          toast.loading("Verifying payment...", { id: "rzp-pay-modal" });
          const upRes = await upgradeUserToProAction(
            response.razorpay_payment_id,
            response.razorpay_order_id
          );
          if (upRes.success) {
            toast.success("Payment successful! Welcome to PRO Plan.", { id: "rzp-pay-modal" });
            setShowUpgradeModal(false);
            loadSubStatus();
            router.refresh();
          } else {
            toast.error(upRes.error || "Failed to activate subscription", { id: "rzp-pay-modal" });
          }
        },
        theme: {
          color: "#6366f1",
        },
      };

      const razorpayWindow = new (window as any).Razorpay(options);
      razorpayWindow.on("payment.failed", function (response: any) {
        toast.error(`Payment failed: ${response.error.description}`);
      });
      razorpayWindow.open();
    });
  };

  // Initiate PDF reading
  const processFile = (fileToProcess: File) => {
    setParsingStep("reading");
    setIsPasswordRequired(false);
    setWrongPassword(false);

    const reader = new FileReader();
    reader.onload = async (e) => {
      const arrayBuffer = e.target?.result as ArrayBuffer;
      pdfDataRef.current = arrayBuffer;
      loadPDF(arrayBuffer);
    };
    reader.onerror = () => {
      toast.error("Error reading file from disk");
      setParsingStep("idle");
    };
    reader.readAsArrayBuffer(fileToProcess);
  };

  // Load and parse PDF using PDF.js library
  const loadPDF = async (arrayBuffer: ArrayBuffer, enteredPassword = "") => {
    if (!window || !(window as any).pdfjsLib) {
      toast.error("PDF engine not loaded yet. Please wait a moment.");
      setParsingStep("idle");
      return;
    }

    const pdfjsLib = (window as any).pdfjsLib;

    try {
      const loadingTask = pdfjsLib.getDocument({
        data: arrayBuffer,
        password: enteredPassword || undefined,
      });

      // Bind decryption triggers
      loadingTask.onPassword = (updatePassword: (pw: string) => void, reason: number) => {
        setIsPasswordRequired(true);
        setParsingStep("idle");
        passwordCallbackRef.current = updatePassword;

        if (reason === pdfjsLib.PasswordResponses.INCORRECT_PASSWORD) {
          setWrongPassword(true);
          toast.error("Incorrect statement password. Please try again.");
        }
      };

      const pdfDoc = await loadingTask.promise;
      
      // Successfully decrypted & opened!
      setIsPasswordRequired(false);
      setWrongPassword(false);
      setParsingStep("reading");

      // Extract first page layout to detect the matching bank statement parser plugin
      const firstPage = await pdfDoc.getPage(1);
      const textContent = await firstPage.getTextContent();
      const firstPageItems = textContent.items
        .filter((item: any) => item.str && item.str.trim() !== "" && item.transform)
        .map((item: any) => ({
          str: item.str,
          x: item.transform[4],
          y: item.transform[5],
        }));

      // Sort top-to-bottom, left-to-right
      firstPageItems.sort((a: any, b: any) => {
        if (Math.abs(a.y - b.y) < 5) return a.x - b.x;
        return b.y - a.y;
      });

      const firstPageLines: PDFGroupedLine[] = [];
      if (firstPageItems.length > 0) {
        let currentLineY = firstPageItems[0].y;
        let currentLine = [firstPageItems[0]];
        for (let i = 1; i < firstPageItems.length; i++) {
          const item = firstPageItems[i];
          if (Math.abs(item.y - currentLineY) < 5) {
            currentLine.push(item);
          } else {
            currentLine.sort((a, b) => a.x - b.x);
            firstPageLines.push({ y: currentLineY, items: currentLine });
            currentLineY = item.y;
            currentLine = [item];
          }
        }
        if (currentLine.length > 0) {
          currentLine.sort((a, b) => a.x - b.x);
          firstPageLines.push({ y: currentLineY, items: currentLine });
        }
      }

      // Query the parser registry
      const parser = getParserForStatement(firstPageLines);

      if (!parser) {
        toast.error("Unsupported bank statement layout. Finovaq currently supports HDFC Statements.");
        setParsingStep("idle");
        return;
      }

      toast.success(`Detected ${parser.bankName} statement structure.`);
      const parsedRows = await parser.parse(pdfDoc);
      
      if (parsedRows.length === 0) {
        toast.error(`No transactions detected in this ${parser.bankName} statement.`);
        setParsingStep("idle");
        return;
      }

      // Transition to ML Categorization Phase
      await runAICategorization(parsedRows);

    } catch (err: any) {
      if (err.name === "PasswordException") {
        setIsPasswordRequired(true);
        setParsingStep("idle");
      } else {
        console.error("PDF Parsing Error:", err);
        toast.error("Failed to parse statement layout: " + err.message);
        setParsingStep("idle");
      }
    }
  };

  // Handle password submission
  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) return;

    if (passwordCallbackRef.current) {
      setParsingStep("reading");
      // Invoke PDF.js decryption callback
      passwordCallbackRef.current(password);
    } else if (pdfDataRef.current) {
      setParsingStep("reading");
      loadPDF(pdfDataRef.current, password);
    }
  };

  // Run AI Categorizer against parsed rows in chunks
  const runAICategorization = async (
    parsedRows: Array<{
      date: Date;
      dateStr: string;
      originalNarration: string;
      amount: number;
      type: "EXPENSE" | "INCOME";
    }>
  ) => {
    setParsingStep("categorizing");
    setProgressPercent(0);

    const batchSize = 4; // Use safe concurrency to match Python API reload thread constraints
    const completedTxs: ParsedTx[] = [];

    for (let i = 0; i < parsedRows.length; i += batchSize) {
      const batch = parsedRows.slice(i, i + batchSize);
      
      const batchPromises = batch.map(async (row, idx) => {
        // Call Server Action prediction proxy
        const res = await predictCategoryAction(row.originalNarration);
        
        let matchedCategoryId = otherCategory.id;
        let confidence = 0;
        let isFallback = true;

        if (res.success && res.result) {
          confidence = res.result.confidence;
          isFallback = res.result.isFallback;
          
          // Map predicted name string to existing category model ID
          const matchCat = categories.find(
            (c) => c.name.toLowerCase() === res.result!.category.toLowerCase()
          );
          if (matchCat) {
            matchedCategoryId = matchCat.id;
          }
        }

        // Import only expenses by default
        const selected = row.type === "EXPENSE";

        // Clean description for user viewing
        const cleanName = cleanDisplayDescription(row.originalNarration);

        return {
          tempId: `${i}-${idx}-${Date.now()}`,
          date: row.date,
          dateStr: row.dateStr,
          originalNarration: row.originalNarration,
          description: cleanName,
          amount: row.amount,
          type: row.type,
          predictedCategoryId: matchedCategoryId,
          confidence,
          isFallback,
          selected,
        };
      });

      const batchResults = await Promise.all(batchPromises);
      completedTxs.push(...batchResults);

      const processedCount = Math.min(parsedRows.length, i + batch.length);
      setProgressPercent(Math.round((processedCount / parsedRows.length) * 100));
    }

    setTransactions(completedTxs);
    setParsingStep("review");
  };

  // Clean narration for display on UI
  const cleanDisplayDescription = (narration: string): string => {
    const text = narration.toUpperCase();

    // 1. Direct dictionary mappings for common merchants/brands
    const mappings: { [key: string]: string } = {
      "BLINKIT": "Blinkit",
      "ZEPTO": "Zepto",
      "RAPIDO": "Rapido",
      "AJIO": "Ajio",
      "JIOMART": "JioMart",
      "JIO": "Jio",
      "RELIANCE": "Reliance Retail",
      "COURSERA": "Coursera",
      "VALVE": "Valve Corporation",
      "STEAM": "Steam Store",
      "AMAZONAWS": "Amazon Web Services",
      "AWS": "Amazon Web Services",
      "AMAZON": "Amazon",
      "GOOGLE": "Google",
      "NATRAJ BOOK": "Natraj Book Point",
      "ANIL BAKERY": "Anil Bakery",
      "BIKANERI SWEET": "Bikaneri Sweets",
      "GOPAL CONFECTIONRY": "Gopal Confectionery",
      "GOPAL CONFECTION": "Gopal Confectionery",
      "RAMESH CHANDRA": "Ramesh Chandra",
      "VEDANSH MEHROTRA": "Vedansh Mehrotra",
      "AMIT SINGH": "Amit Singh",
      "ANAMIKA MEHROTRA": "Anamika Mehrotra",
      "AVIRAL MEHROTRA": "Aviral Mehrotra",
      "AVIRA L MEHROTRA": "Aviral Mehrotra",
      "NIPPON IND": "Nippon India Mutual Fund",
      "NIPPON": "Nippon India Mutual Fund",
      "NATURAL FRESH": "Natural Fresh",
      "INTEREST PAID": "Interest Paid",
      "EASEBUZZ": "Easebuzz",
      "PAYTM": "Paytm",
    };

    for (const key of Object.keys(mappings)) {
      if (text.includes(key)) {
        return mappings[key];
      }
    }

    // 2. Personal P2P Names Extraction
    // Match honorifics like MR, MRS, MS, DR followed by letters and spaces
    const nameMatch = narration.match(/\b(MR|MRS|MS|DR|SHRI|SMT|PROF|ER)\.?\s+([A-Za-z]+(?:\s+[A-Za-z]+){1,3})/i);
    if (nameMatch) {
      return nameMatch[2]
        .toLowerCase()
        .split(/\s+/)
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(" ");
    }

    // 3. Fallback Cleaner (Standard cleanup)
    let cleaned = text;
    cleaned = cleaned.replace(/@[A-Z0-9.\-_]+/g, " "); // strip VPA handle
    cleaned = cleaned.replace(/\b\d{6,}\b/g, " "); // strip transaction references
    cleaned = cleaned.replace(/\b[A-Z0-9]{10,}\b/g, " "); // strip long codes

    const stopWords = [
      "UPI", "ACH", "DR", "CR", "TRF", "FT", "IMPS", "NEFT", "RTGS", "CHQ", "DEP",
      "LIMITED", "LTD", "PVT", "INC", "CORP", "CORPORATION", "BANK", "PAYMENT", "SENT",
      "USING", "FROM", "VIA", "BY", "TILL", "STATEMENT", "SUMMARY", "GST", "GSTIN", "GSTN"
    ];

    for (const word of stopWords) {
      cleaned = cleaned.replace(new RegExp(`\\b${word}\\b`, "g"), " ");
    }

    cleaned = cleaned.replace(/[^\w\s]/g, " "); // remove special characters
    cleaned = cleaned.replace(/\s+/g, " ").trim();

    if (!cleaned) return "Bank Transaction";

    return cleaned
      .toLowerCase()
      .split(" ")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ");
  };

  // Toggle selected row
  const toggleSelectRow = (tempId: string) => {
    setTransactions((prev) =>
      prev.map((t) => (t.tempId === tempId ? { ...t, selected: !t.selected } : t))
    );
  };

  // Update specific field values
  const updateRowField = (tempId: string, field: keyof ParsedTx, value: any) => {
    setTransactions((prev) =>
      prev.map((t) => (t.tempId === tempId ? { ...t, [field]: value } : t))
    );
  };

  // Delete transaction from reconciliation editor
  const deleteRow = (tempId: string) => {
    setTransactions((prev) => prev.filter((t) => t.tempId !== tempId));
  };

  // Select/Deselect all rows
  const handleSelectAll = (checked: boolean) => {
    setTransactions((prev) => prev.map((t) => ({ ...t, selected: checked })));
  };

  // Handle final bulk import commit
  const handleImportSubmit = () => {
    const selectedTransactions = transactions.filter((t) => t.selected);
    if (selectedTransactions.length === 0) {
      toast.error("Please select at least one transaction to import");
      return;
    }

    startTransition(async () => {
      // Map frontend elements back to create schema properties
      const importData = selectedTransactions.map((t) => ({
        amount: t.amount,
        categoryId: t.predictedCategoryId,
        expenseDate: t.date,
        description: t.description,
      }));

      const res = await createExpensesBulkAction(importData);

      if (res.success) {
        toast.success(`Successfully imported ${res.count} transactions!`);
        onOpenChange(false);
        resetState();
        router.refresh();
      } else {
        toast.error(res.error || "Failed to complete bulk transactions import");
      }
    });
  };

  // Calculations for display footer
  const selectedCount = transactions.filter((t) => t.selected).length;
  const totalExpenseVal = transactions
    .filter((t) => t.selected && t.type === "EXPENSE")
    .reduce((sum, t) => sum + t.amount, 0);

  return (
    <>
      <Script
        src="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.4.120/pdf.min.js"
        strategy="afterInteractive"
        onLoad={handlePdfjsLoad}
      />

      <Dialog
        open={open}
        onOpenChange={(isOpen) => {
          if (!isOpen) resetState();
          onOpenChange(isOpen);
        }}
      >
        <DialogContent
          className={`transition-all duration-300 bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 rounded-3xl p-6`}
          style={parsingStep === "review" ? { maxWidth: "min(95vw, 1100px)", width: "95vw" } : { maxWidth: "28rem" }}
        >
          <DialogHeader>
            <DialogTitle className="text-xl font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Landmark className="h-5 w-5 text-primary" />
              <span>Import Bank Statement</span>
            </DialogTitle>
          </DialogHeader>

          {/* Step 1: File Uploader */}
          {parsingStep === "idle" && !isPasswordRequired && (
            <div className="py-8 flex flex-col items-center justify-center border-2 border-dashed border-slate-200 dark:border-zinc-800 rounded-2xl bg-slate-50/50 dark:bg-zinc-950/20 hover:bg-slate-50 dark:hover:bg-zinc-950/40 transition-colors cursor-pointer relative">
              <input
                type="file"
                accept="application/pdf"
                onChange={handleFileChange}
                ref={fileInputRef}
                className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
              />
              <FileUp className="h-10 w-10 text-slate-400 dark:text-zinc-500 mb-3" />
              <p className="text-xs font-bold text-slate-700 dark:text-zinc-300">
                Drag & Drop PDF or click to browse
              </p>
              <p className="text-[10px] font-semibold text-slate-400 mt-1">
                Supports HDFC Bank digital statements (.pdf)
              </p>
            </div>
          )}

          {/* Step 1.5: Decryption Password Prompt */}
          {isPasswordRequired && (
            <form onSubmit={handlePasswordSubmit} className="space-y-4 py-4">
              <div className="flex items-center gap-3 p-3 bg-amber-500/10 text-amber-600 dark:bg-amber-500/20 dark:text-amber-450 border border-amber-500/20 rounded-xl">
                <Lock className="h-5 w-5 shrink-0" />
                <p className="text-xs font-bold leading-relaxed">
                  This PDF bank statement is password encrypted. Please enter the password to decrypt it locally.
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="pdf-password" className="text-xs font-bold text-slate-600 dark:text-zinc-400">
                  Document Password
                </Label>
                <Input
                  id="pdf-password"
                  type="password"
                  required
                  placeholder="Enter PDF password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={`h-11 rounded-xl border ${
                    wrongPassword ? "border-red-500 bg-red-500/5" : "border-slate-200/80 dark:border-zinc-800"
                  }`}
                />
              </div>

              <DialogFooter className="pt-2 flex flex-row gap-2 justify-end">
                <Button
                  type="button"
                  variant="outline"
                  onClick={resetState}
                  className="h-10 rounded-xl border-slate-200 dark:border-zinc-800"
                >
                  Cancel
                </Button>
                <Button type="submit" className="h-10 rounded-xl bg-primary hover:bg-primary/90 text-white font-bold">
                  Decrypt & Parse
                </Button>
              </DialogFooter>
            </form>
          )}

          {/* Step 2: Loader / Progress Indicator */}
          {(parsingStep === "reading" || parsingStep === "categorizing") && (
            <div className="py-12 flex flex-col items-center justify-center space-y-4">
              <Loader2 className="h-8 w-8 text-primary animate-spin" />
              <div className="text-center space-y-1">
                <p className="text-xs font-bold text-slate-800 dark:text-zinc-200">
                  {parsingStep === "reading"
                    ? "Reading & Extracting transactions..."
                    : `Running AI Classification (${progressPercent}%)`}
                </p>
                <p className="text-[10px] font-semibold text-slate-400 dark:text-zinc-500">
                  {parsingStep === "reading"
                    ? "Reconstructing statement tabular layout"
                    : "Labeling spending categories via FastAPI backend"}
                </p>
              </div>
              <div className="w-full bg-slate-100 dark:bg-zinc-800 h-1.5 rounded-full overflow-hidden max-w-[200px]">
                <div
                  className="bg-primary h-full transition-all duration-300"
                  style={{ width: `${parsingStep === "reading" ? 30 : progressPercent}%` }}
                />
              </div>
            </div>
          )}

          {/* Step 3: Reconciliation & Editor Grid */}
          {parsingStep === "review" && (
            <div className="space-y-4 py-2">
              <div className="flex items-center justify-between">
                <div className="text-xs font-bold text-slate-500 dark:text-zinc-400">
                  Parsed <span className="text-slate-800 dark:text-white">{transactions.length}</span> rows
                </div>
                <div className="flex gap-2">
                  <Badge className="bg-primary/10 text-primary border-primary/20 hover:bg-primary/10 dark:bg-primary/20">
                    Selected Expenses: -{formatCurrency(totalExpenseVal, currency)}
                  </Badge>
                </div>
              </div>

              {/* Transactions Reconciliation Table */}
              <div className="border border-slate-200/60 dark:border-zinc-800 rounded-2xl overflow-hidden max-h-[420px] overflow-y-auto overflow-x-auto">
                <Table>
                  <TableHeader className="bg-slate-50/50 dark:bg-zinc-950/20 sticky top-0 z-10">
                    <TableRow className="border-b border-slate-150 dark:border-zinc-800">
                      <TableHead className="w-[50px] text-center pl-4">
                        <input
                          type="checkbox"
                          checked={transactions.length > 0 && transactions.every((t) => t.selected)}
                          onChange={(e) => handleSelectAll(e.target.checked)}
                          className="rounded border-slate-300 text-primary focus:ring-primary h-3.5 w-3.5"
                        />
                      </TableHead>
                      <TableHead className="text-[10px] uppercase font-bold text-slate-400 dark:text-zinc-500 py-3 whitespace-nowrap">
                        Date
                      </TableHead>
                      <TableHead className="text-[10px] uppercase font-bold text-slate-400 dark:text-zinc-500 py-3 w-full min-w-[200px]">
                        Narration/Merchant (Editable)
                      </TableHead>
                      <TableHead className="text-[10px] uppercase font-bold text-slate-400 dark:text-zinc-500 py-3 whitespace-nowrap">
                        Type
                      </TableHead>
                      <TableHead className="text-[10px] uppercase font-bold text-slate-400 dark:text-zinc-500 py-3 whitespace-nowrap">
                        Category
                      </TableHead>
                      <TableHead className="text-[10px] uppercase font-bold text-slate-400 dark:text-zinc-500 py-3 whitespace-nowrap">
                        Confidence
                      </TableHead>
                      <TableHead className="text-[10px] uppercase font-bold text-slate-400 dark:text-zinc-500 py-3 whitespace-nowrap">
                        Amount
                      </TableHead>
                      <TableHead className="text-[10px] uppercase font-bold text-slate-400 dark:text-zinc-500 text-right pr-4 py-3">
                        Delete
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {transactions.map((tx) => {
                      const isLowConfidence = tx.confidence < 0.75;
                      return (
                        <TableRow
                          key={tx.tempId}
                          className={`border-b border-slate-100 dark:border-zinc-800/80 hover:bg-slate-50/40 dark:hover:bg-zinc-900/40 transition-colors ${
                            !tx.selected ? "opacity-60 bg-slate-50/20" : ""
                          }`}
                        >
                          {/* Selection Checkbox */}
                          <TableCell className="text-center pl-4">
                            <input
                              type="checkbox"
                              checked={tx.selected}
                              onChange={() => toggleSelectRow(tx.tempId)}
                              className="rounded border-slate-300 text-primary focus:ring-primary h-3.5 w-3.5"
                            />
                          </TableCell>

                          {/* Date */}
                          <TableCell className="text-xs font-semibold text-slate-700 dark:text-zinc-300 whitespace-nowrap">
                            {tx.date.toLocaleDateString("en-US", {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            })}
                          </TableCell>

                          {/* Description Input */}
                          <TableCell className="py-2">
                            <Input
                              type="text"
                              value={tx.description}
                              onChange={(e) => updateRowField(tx.tempId, "description", e.target.value)}
                              className="h-8 py-1 px-2 border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs rounded-lg font-medium min-w-[160px] max-w-[260px] w-full"
                            />
                          </TableCell>

                          {/* Type Toggle */}
                          <TableCell className="py-2">
                            <button
                              type="button"
                              onClick={() =>
                                updateRowField(
                                  tx.tempId,
                                  "type",
                                  tx.type === "EXPENSE" ? "INCOME" : "EXPENSE"
                                )
                              }
                              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold border transition-colors ${
                                tx.type === "EXPENSE"
                                  ? "bg-red-500/10 text-red-600 border-red-500/20 hover:bg-red-500/20"
                                  : "bg-emerald-500/10 text-emerald-600 border-emerald-500/20 hover:bg-emerald-500/20"
                              }`}
                            >
                              {tx.type === "EXPENSE" ? "Debit" : "Credit"}
                            </button>
                          </TableCell>

                          {/* Category Selector */}
                          <TableCell className="py-2">
                            <select
                              value={tx.predictedCategoryId}
                              onChange={(e) => updateRowField(tx.tempId, "predictedCategoryId", e.target.value)}
                              className={`h-8 px-2 py-0.5 rounded-lg border text-[11px] font-bold bg-white dark:bg-zinc-900 text-slate-800 dark:text-zinc-200 ${
                                isLowConfidence && tx.selected
                                  ? "border-amber-500/60 ring-2 ring-amber-500/10 focus:ring-amber-500 bg-amber-500/[0.01]"
                                  : "border-slate-200/80 dark:border-zinc-800"
                              }`}
                            >
                              {categories.map((cat) => (
                                <option key={cat.id} value={cat.id}>
                                  {cat.name}
                                </option>
                              ))}
                            </select>
                          </TableCell>

                          {/* Confidence Rating Badge */}
                          <TableCell className="py-2">
                            {tx.isFallback ? (
                              <Badge variant="outline" className="px-1.5 py-0.5 text-[9px] font-bold text-slate-400 bg-slate-50 dark:bg-zinc-800/40 border-slate-200">
                                Offline
                              </Badge>
                            ) : (
                              <Badge
                                variant="outline"
                                className={`px-1.5 py-0.5 text-[9px] font-bold border ${
                                  isLowConfidence
                                    ? "bg-amber-500/10 text-amber-600 border-amber-500/20"
                                    : "bg-emerald-500/10 text-emerald-600 border-emerald-500/20 dark:bg-emerald-500/20"
                                }`}
                              >
                                {Math.round(tx.confidence * 100)}% Match
                              </Badge>
                            )}
                          </TableCell>

                          {/* Amount */}
                          <TableCell className="text-xs font-bold whitespace-nowrap">
                            <span className={tx.type === "EXPENSE" ? "text-red-600" : "text-emerald-600"}>
                              {tx.type === "EXPENSE" ? "-" : "+"}
                              {formatCurrency(tx.amount, currency)}
                            </span>
                          </TableCell>

                          {/* Remove Action Button */}
                          <TableCell className="text-right pr-4 py-2">
                            <Button
                              onClick={() => deleteRow(tx.tempId)}
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20 rounded-lg"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>

              {/* Alert Warning for Low Confidence Items */}
              {transactions.some((t) => t.selected && t.confidence < 0.75 && !t.isFallback) && (
                <div className="flex items-center gap-3 p-3 bg-amber-500/10 text-amber-600 dark:bg-amber-500/20 dark:text-amber-450 border border-amber-500/20 rounded-xl">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <p className="text-[10px] font-bold leading-relaxed">
                    Some selected transactions have lower match confidence. Recommended to review highlighted categories.
                  </p>
                </div>
              )}

              <DialogFooter className="pt-2 flex flex-row gap-2 justify-end">
                <Button
                  type="button"
                  variant="outline"
                  onClick={resetState}
                  disabled={isPending}
                  className="h-10 rounded-xl border-slate-200 dark:border-zinc-800 text-xs font-semibold"
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  onClick={handleImportSubmit}
                  disabled={isPending}
                  className="h-10 rounded-xl bg-primary hover:bg-primary/90 text-white font-bold text-xs"
                >
                  {isPending ? (
                    <span className="flex items-center gap-1">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Saving Transactions...</span>
                    </span>
                  ) : (
                    <span>Import {selectedCount} Transactions</span>
                  )}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
