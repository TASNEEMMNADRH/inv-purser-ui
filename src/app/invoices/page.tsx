"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { fetchInvoicesByVendor, type Invoice } from "../lib/api";

export default function InvoicesPage() {
  const router = useRouter();
  const [vendorInput, setVendorInput] = useState("");
  const [searchVendor, setSearchVendor] = useState("");
  const [query, setQuery] = useState("");
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [page, setPage] = useState(1);
  const pageSize = 6;

  const doSearch = () => {
    const v = vendorInput.trim();
    if (v) {
      setSearchVendor(v);
    }
  };

  useEffect(() => {
    if (!searchVendor) return;
    setLoading(true);
    setError(null);
    fetchInvoicesByVendor(searchVendor)
      .then((data) => setInvoices(Array.isArray(data) ? data : []))
      .catch((err) => setError(String(err)))
      .finally(() => setLoading(false));
  }, [searchVendor]);

  const filtered = useMemo(() => {
    const s = query.trim().toLowerCase();
    let arr = invoices;
    if (s) {
      arr = arr.filter((r) =>
        (r.invoiceId || r.InvoiceId || "").toLowerCase().includes(s) ||
        (r.vendor || r.VendorName || "").toLowerCase().includes(s) ||
        (r.date || r.InvoiceDate || "").toLowerCase().includes(s)
      );
    }
    return arr;
  }, [invoices, query]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const rows = filtered.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="min-h-screen bg-gray-100 p-8">
      <div className="flex items-center justify-between mb-5">
        <h1 className="text-3xl font-bold">Invoices</h1>
        <button
          onClick={() => router.push("/dashboard")}
          className="text-sm underline"
        >
          ← Back to Dashboard
        </button>
      </div>

      <div className="bg-white p-4 rounded shadow mb-4 max-w-xl">
        <div className="flex gap-2">
          <input
            className="flex-1 border p-2 rounded"
            placeholder="Enter vendor name (e.g. Acme Corp)..."
            value={vendorInput}
            onChange={(e) => setVendorInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                doSearch();
              }
            }}
          />
          <button
            className="px-4 py-2 bg-black text-white rounded"
            onClick={doSearch}
          >
            Search
          </button>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <input
            className="border p-2 rounded"
            placeholder="Filter (ID / vendor / date)"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setPage(1); }}
          />
          <div className="text-sm text-gray-500">
            {loading ? 'Loading…' : searchVendor ? `${invoices.length} results for "${searchVendor}"` : 'Enter a vendor to search'}
            {error && <div className="text-red-500 text-xs mt-1">{error}</div>}
          </div>
        </div>
      </div>

      <div className="bg-white rounded shadow overflow-hidden">
        <div className="grid grid-cols-4 gap-2 px-4 py-3 text-sm font-semibold border-b">
          <div>Invoice ID</div>
          <div>Vendor</div>
          <div>Date</div>
          <div>Actions</div>
        </div>

        {rows.length === 0 ? (
          <div className="p-4 text-sm text-gray-600">
            {searchVendor ? 'No invoices found for this vendor.' : 'No invoices to show. Enter a vendor name and click Search.'}
          </div>
        ) : (
          rows.map((r) => {
            const id = r.invoiceId || r.InvoiceId || "";
            const vendorName = r.vendor || r.VendorName || "-";
            const invoiceDate = r.date || r.InvoiceDate || "-";
            return (
              <div
                key={id}
                className="grid grid-cols-4 gap-2 px-4 py-3 text-sm border-b items-center"
              >
                <div className="font-mono">{id}</div>
                <div>{vendorName}</div>
                <div>{invoiceDate}</div>
                <div>
                  <button
                    className="px-3 py-1 rounded bg-black text-white"
                    onClick={() => router.push(`/invoice/${encodeURIComponent(id)}`)}
                  >
                    View
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {filtered.length > 0 && (
        <div className="flex items-center gap-3 mt-4">
          <button
            className="px-3 py-1 border rounded disabled:opacity-50"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
          >
            Prev
          </button>
          <span className="text-sm">
            Page {page} / {totalPages}
          </span>
          <button
            className="px-3 py-1 border rounded disabled:opacity-50"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
