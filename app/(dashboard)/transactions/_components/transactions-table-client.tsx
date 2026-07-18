"use client";

import { useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { updateExpenseAction, deleteExpenseAction } from "@/app/actions/expense";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { Download, Edit2, Trash2, ArrowLeft, ArrowRight, Calendar, Search, Landmark, Eye } from "lucide-react";
import { formatCurrency } from "@/lib/currency";
import StatementImportDialog from "./statement-import-dialog";

interface Category {
  id: string;
  name: string;
}

interface Expense {
  id: string;
  amount: number;
  description: string | null;
  expenseDate: Date | string;
  categoryId: string;
  category: {
    id: string;
    name: string;
  };
}

interface TransactionsTableClientProps {
  expenses: Expense[];
  categories: Category[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  currency?: string;
}

export default function TransactionsTableClient({
  expenses,
  categories,
  pagination,
  currency = "USD",
}: TransactionsTableClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  // Search state
  const [search, setSearch] = useState(searchParams.get("search") || "");

  // Editing state
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [editAmount, setEditAmount] = useState("");
  const [editCategoryId, setEditCategoryId] = useState("");
  const [editDate, setEditDate] = useState("");
  const [editDescription, setEditDescription] = useState("");

  // Deleting state
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Import Dialog state
  const [isImportOpen, setIsImportOpen] = useState(false);

  // Description Viewer state
  const [viewingDescription, setViewingDescription] = useState<string | null>(null);

  // Helper: Update Search Params
  const updateQuery = (key: string, value: string | number | null) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value) {
      params.set(key, String(value));
    } else {
      params.delete(key);
    }
    // Always reset page on filter change
    if (key !== "page") {
      params.delete("page");
    }
    router.push(`/transactions?${params.toString()}`);
  };

  // Search submit
  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateQuery("search", search || null);
  };

  // Category pill click
  const currentCategory = searchParams.get("category") || "all";
  const handleCategoryChange = (catId: string) => {
    updateQuery("category", catId === "all" ? null : catId);
  };

  // Export CSV
  const handleExportCSV = () => {
    if (expenses.length === 0) {
      toast.error("No transactions to export");
      return;
    }

    const headers = ["Date & Reference", "Description", "Category", "Amount"];
    const rows = expenses.map((exp) => [
      new Date(exp.expenseDate).toLocaleDateString(),
      exp.description || exp.category.name,
      exp.category.name,
      `-${formatCurrency(exp.amount, currency)}`,
    ]);

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((row) => row.map((val) => `"${val}"`).join(","))].join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `finovaq_transactions_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("CSV export downloaded successfully!");
  };

  // Open Edit Modal
  const openEditModal = (exp: Expense) => {
    setEditingExpense(exp);
    setEditAmount(String(exp.amount));
    setEditCategoryId(exp.categoryId);
    const dateFormatted = new Date(exp.expenseDate).toISOString().substring(0, 10);
    setEditDate(dateFormatted);
    setEditDescription(exp.description || "");
  };

  // Submit Edit
  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingExpense) return;

    const parsedAmount = parseFloat(editAmount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      toast.error("Please enter a valid expense amount");
      return;
    }

    startTransition(async () => {
      const res = await updateExpenseAction(editingExpense.id, {
        amount: parsedAmount,
        categoryId: editCategoryId,
        expenseDate: new Date(editDate),
        description: editDescription,
      });

      if (res.success) {
        toast.success("Transaction updated successfully!");
        setEditingExpense(null);
        router.refresh();
      } else {
        toast.error(res.error || "Failed to update transaction");
      }
    });
  };

  // Confirm Delete
  const handleDeleteConfirm = () => {
    if (!deletingId) return;

    startTransition(async () => {
      const res = await deleteExpenseAction(deletingId);
      if (res.success) {
        toast.success("Transaction deleted successfully");
        setDeletingId(null);
        router.refresh();
      } else {
        toast.error(res.error || "Failed to delete transaction");
      }
    });
  };

  // Pagination bounds
  const startEntry = (pagination.page - 1) * pagination.limit + 1;
  const endEntry = Math.min(pagination.page * pagination.limit, pagination.total);

  // Category Color Map
  const getBadgeVariant = (catName: string) => {
    const name = catName.toLowerCase();
    if (name.includes("housing") || name.includes("rent")) return "bg-primary/10 text-primary border-primary/20 dark:bg-primary/20 dark:text-primary-foreground/90 dark:border-primary/30";
    if (name.includes("travel") || name.includes("trip")) return "bg-secondary/15 text-secondary border-secondary/20 dark:bg-secondary/20 dark:text-secondary-foreground/90 dark:border-secondary/30";
    if (name.includes("shop")) return "bg-accent/10 text-accent border-accent/20 dark:bg-accent/20 dark:text-accent-foreground/90 dark:border-accent/30";
    if (name.includes("bill")) return "bg-amber-500/10 text-amber-600 border-amber-500/20 dark:bg-amber-500/20 dark:text-amber-450 dark:border-amber-500/30";
    if (name.includes("entertainment")) return "bg-destructive/10 text-destructive border-destructive/20 dark:bg-destructive/20 dark:text-destructive-foreground/90 dark:border-destructive/30";
    return "bg-slate-100 text-slate-700 border-slate-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700/50";
  };

  return (
    <div className="space-y-6">
      {/* Category Pills & Filters */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-200/50 dark:border-zinc-800 pb-4">
        {/* Pills */}
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => handleCategoryChange("all")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              currentCategory === "all"
                ? "bg-primary text-white shadow-md shadow-primary/10"
                : "bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-400 border border-slate-200/80 dark:border-zinc-800 hover:bg-slate-50 dark:hover:bg-zinc-950"
            }`}
          >
            All Activity
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => handleCategoryChange(cat.id)}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                currentCategory === cat.id
                  ? "bg-primary text-white shadow-md shadow-primary/10"
                  : "bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-400 border border-slate-200/80 dark:border-zinc-800 hover:bg-slate-50 dark:hover:bg-zinc-950"
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        {/* Actions */}
        <div className="flex items-center space-x-3 w-full md:w-auto">
          {/* Search Form */}
          <form onSubmit={handleSearchSubmit} className="relative flex-1 md:flex-initial">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
            <Input
              type="text"
              placeholder="Search reference..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-10 pl-9 rounded-xl border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs w-full md:w-48"
            />
          </form>

          {/* Import Statement */}
          <Button
            onClick={() => setIsImportOpen(true)}
            variant="outline"
            className="border-slate-200 dark:border-zinc-800 text-slate-700 dark:text-zinc-300 h-10 rounded-xl px-4 text-xs font-bold transition-all flex items-center space-x-1.5 hover:bg-slate-50 dark:hover:bg-zinc-950 bg-white dark:bg-zinc-900 shadow-sm"
          >
            <Landmark className="h-4 w-4 text-primary" />
            <span>Import Statement</span>
          </Button>

          {/* Export CSV */}
          <Button
            onClick={handleExportCSV}
            className="bg-primary hover:bg-primary/90 text-white h-10 rounded-xl px-4 text-xs font-bold shadow-md shadow-primary/10 transition-all flex items-center space-x-1.5"
          >
            <Download className="h-4 w-4" />
            <span>Export CSV</span>
          </Button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-zinc-900 border border-slate-200/60 dark:border-zinc-800 rounded-3xl overflow-hidden shadow-sm">
        <Table>
          <TableHeader className="bg-slate-50/50 dark:bg-zinc-950/20">
            <TableRow className="border-b border-slate-100 dark:border-zinc-800/80">
              <TableHead className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-zinc-500 pl-6 h-12">
                Date & Reference
              </TableHead>
              <TableHead className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-zinc-500 h-12">
                Merchant/Description
              </TableHead>
              <TableHead className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-zinc-500 h-12">
                Classification
              </TableHead>
              <TableHead className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-zinc-500 h-12">
                Magnitude
              </TableHead>
              <TableHead className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-zinc-500 text-right pr-6 h-12">
                Actions
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {expenses.map((exp) => (
              <TableRow
                key={exp.id}
                className="border-b border-slate-100 dark:border-zinc-800 hover:bg-slate-50/40 dark:hover:bg-zinc-900/40 transition-colors"
              >
                {/* Date & Ref */}
                <TableCell className="py-4 pl-6">
                  <p className="text-xs font-bold text-slate-800 dark:text-zinc-200">
                    {new Date(exp.expenseDate).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </p>
                  <p className="text-[10px] font-semibold text-slate-400 dark:text-zinc-500 mt-1">
                    #TRX-{exp.id.substring(0, 4).toUpperCase()}
                  </p>
                </TableCell>

                {/* Description */}
                <TableCell className="py-4 max-w-[200px] md:max-w-[360px] lg:max-w-[480px]">
                  <span
                    className="text-xs font-bold text-slate-800 dark:text-zinc-200 block truncate cursor-pointer hover:underline"
                    title={exp.description || ""}
                    onClick={() => exp.description && setViewingDescription(exp.description)}
                  >
                    {exp.description || exp.category.name}
                  </span>
                </TableCell>

                {/* Classification */}
                <TableCell className="py-4">
                  <Badge variant="outline" className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${getBadgeVariant(exp.category.name)}`}>
                    {exp.category.name}
                  </Badge>
                </TableCell>

                {/* Magnitude */}
                <TableCell className="py-4">
                  <span className="text-xs font-bold text-slate-800 dark:text-zinc-200">
                    -{formatCurrency(exp.amount, currency)}
                  </span>
                </TableCell>

                {/* Actions */}
                <TableCell className="py-4 text-right pr-6 space-x-2 whitespace-nowrap">
                  {exp.description && (
                    <Button
                      onClick={() => setViewingDescription(exp.description)}
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-slate-400 hover:text-primary hover:bg-primary/10 dark:hover:bg-primary/20 rounded-lg"
                      title="View full narration"
                    >
                      <Eye className="h-4 w-4" />
                    </Button>
                  )}
                  <Button
                    onClick={() => openEditModal(exp)}
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-slate-400 hover:text-primary hover:bg-primary/10 dark:hover:bg-primary/20 rounded-lg"
                  >
                    <Edit2 className="h-4 w-4" />
                  </Button>
                  <Button
                    onClick={() => setDeletingId(exp.id)}
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20 rounded-lg"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}

            {expenses.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="py-12 text-center text-xs font-semibold text-slate-400 dark:text-zinc-500">
                  No transactions found matching your criteria.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {/* Pagination Footer */}
      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-slate-200/50 dark:border-zinc-800 pt-4">
          <p className="text-xs font-semibold text-slate-500 dark:text-zinc-400">
            Showing <span className="text-slate-800 dark:text-white font-bold">{startEntry}</span> to{" "}
            <span className="text-slate-800 dark:text-white font-bold">{endEntry}</span> of{" "}
            <span className="text-slate-800 dark:text-white font-bold">{pagination.total}</span>{" "}
            transactions
          </p>

          <div className="flex space-x-2">
            <Button
              disabled={pagination.page <= 1}
              onClick={() => updateQuery("page", pagination.page - 1)}
              variant="outline"
              className="h-9 w-9 p-0 rounded-lg border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div className="flex items-center space-x-1">
              {Array.from({ length: pagination.totalPages }).map((_, index) => (
                <button
                  key={index}
                  onClick={() => updateQuery("page", index + 1)}
                  className={`h-9 w-9 rounded-lg text-xs font-bold transition-all ${
                    pagination.page === index + 1
                      ? "bg-primary text-white shadow-sm"
                      : "bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-400 border border-slate-200/80 dark:border-zinc-800 hover:bg-slate-50 dark:hover:bg-zinc-950"
                  }`}
                >
                  {index + 1}
                </button>
              ))}
            </div>
            <Button
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => updateQuery("page", pagination.page + 1)}
              variant="outline"
              className="h-9 w-9 p-0 rounded-lg border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900"
            >
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Edit Dialog */}
      <Dialog open={editingExpense !== null} onOpenChange={(open) => !open && setEditingExpense(null)}>
        <DialogContent className="max-w-md bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 rounded-3xl p-6">
          <DialogHeader>
            <DialogTitle className="text-lg font-black text-slate-900 dark:text-white">
              Edit Transaction
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveEdit} className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="edit-amount" className="text-xs font-bold text-slate-600 dark:text-zinc-400">
                Amount ($)
              </Label>
              <Input
                id="edit-amount"
                type="number"
                step="0.01"
                required
                value={editAmount}
                onChange={(e) => setEditAmount(e.target.value)}
                className="h-10 border-slate-200/80 dark:border-zinc-800 rounded-xl"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-category" className="text-xs font-bold text-slate-600 dark:text-zinc-400">
                Category
              </Label>
              <select
                id="edit-category"
                required
                value={editCategoryId}
                onChange={(e) => setEditCategoryId(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-transparent text-sm text-slate-800 dark:text-zinc-200"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-date" className="text-xs font-bold text-slate-600 dark:text-zinc-400">
                Date
              </Label>
              <Input
                id="edit-date"
                type="date"
                required
                value={editDate}
                onChange={(e) => setEditDate(e.target.value)}
                className="h-10 border-slate-200/80 dark:border-zinc-800 rounded-xl"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-desc" className="text-xs font-bold text-slate-600 dark:text-zinc-400">
                Description
              </Label>
              <Textarea
                id="edit-desc"
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                className="min-h-[80px] border-slate-200/80 dark:border-zinc-800 rounded-xl resize-none"
              />
            </div>

            <DialogFooter className="pt-4 flex flex-row gap-2 justify-end">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingExpense(null)}
                className="h-10 rounded-xl border-slate-200 dark:border-zinc-800"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isPending}
                className="h-10 rounded-xl bg-primary hover:bg-primary/90 text-white font-semibold"
              >
                {isPending ? "Saving..." : "Save Changes"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deletingId !== null} onOpenChange={(open) => !open && setDeletingId(null)}>
        <DialogContent className="max-w-sm bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 rounded-3xl p-6">
          <DialogHeader>
            <DialogTitle className="text-lg font-black text-slate-900 dark:text-white">
              Delete Transaction
            </DialogTitle>
          </DialogHeader>
          <div className="py-2 text-sm text-slate-500 dark:text-zinc-400 font-semibold">
            Are you sure you want to delete this transaction? This action cannot be undone.
          </div>
          <DialogFooter className="pt-4 flex flex-row gap-2 justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeletingId(null)}
              className="h-10 rounded-xl border-slate-200 dark:border-zinc-800"
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleDeleteConfirm}
              disabled={isPending}
              className="h-10 rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold"
            >
              {isPending ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Description Viewer Dialog */}
      <Dialog open={viewingDescription !== null} onOpenChange={(open) => !open && setViewingDescription(null)}>
        <DialogContent className="max-w-md bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 rounded-3xl p-6">
          <DialogHeader>
            <DialogTitle className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Eye className="h-5 w-5 text-primary" />
              <span>Full Transaction Narration</span>
            </DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <p className="text-[10px] font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-wider mb-2">Original Text</p>
            <div className="bg-slate-50 dark:bg-zinc-950/40 border border-slate-100 dark:border-zinc-800/80 rounded-2xl p-4 text-xs font-semibold leading-relaxed text-slate-800 dark:text-zinc-200 select-all whitespace-pre-wrap break-words">
              {viewingDescription}
            </div>
          </div>
          <DialogFooter className="bg-transparent p-0 -mx-0 -mb-0 border-t-0 flex justify-end">
            <Button
              onClick={() => setViewingDescription(null)}
              className="h-10 rounded-xl bg-primary hover:bg-primary/90 text-white font-bold px-6 text-xs"
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Statement Import Dialog */}
      <StatementImportDialog
        categories={categories}
        currency={currency}
        open={isImportOpen}
        onOpenChange={setIsImportOpen}
      />
    </div>
  );
}
