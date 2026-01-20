"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { fetchInvoiceById, getInvoicePdfUrl, type Invoice } from "../../lib/api";
import { toast } from "sonner";

function downloadJson(filename: string, obj: any) {
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function InvoiceDetailsPage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const id = decodeURIComponent(params.id);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [invoice, setInvoice] = useState<Invoice | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    console.log("Fetching invoice:", id);
    fetchInvoiceById(id)
      .then((data) => {
        console.log("Invoice data received:", data);
        setInvoice(data as Invoice);
      })
      .catch((err) => {
        console.error("Invoice fetch error:", err);
        setError(String(err));
      })
      .finally(() => setLoading(false));
  }, [id]);

  const [vendor, setVendor] = useState("");
  const [date, setDate] = useState("");
  const [total, setTotal] = useState("");

  useEffect(() => {
    if (!invoice) return;
    console.log("Setting form values from invoice:", invoice);
    const v = invoice.vendor ?? invoice.VendorName ?? "";
    const d = invoice.date ?? invoice.InvoiceDate ?? "";
    const t = invoice.total ?? invoice.InvoiceTotal ?? "";
    console.log("Values:", { v, d, t });
    setVendor(v);
    setDate(d);
    setTotal(String(t));
  }, [invoice]);

  const data = useMemo(() => ({
    InvoiceId: id,
    VendorName: vendor,
    InvoiceDate: date,
    InvoiceTotal: total,
    raw: invoice?.raw,
    Items: invoice?.Items,
    BillingAddressRecipient: invoice?.BillingAddressRecipient,
    ShippingAddress: invoice?.ShippingAddress,
    SubTotal: invoice?.SubTotal,
    ShippingCost: invoice?.ShippingCost,
  }), [id, vendor, date, total, invoice]);

  const onSave = () => {
    // UI-only save (no backend call)
    toast.success("Saved (UI only)");
  };

  if (loading) {
    return <div className="min-h-screen p-8">Loading…</div>;
  }

  if (error) {
    return (
      <div className="min-h-screen p-8">
        <div className="text-red-500">{error}</div>
        <div className="mt-4">
          <button className="px-3 py-1 border rounded" onClick={() => router.push('/invoices')}>Back</button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100 p-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-3xl font-bold">Invoice Details</h1>
        <button className="text-sm underline" onClick={() => router.push("/invoices")}>
          ← Back to Invoices
        </button>
      </div>

      <div className="grid gap-4 lg:grid-cols-3 md:grid-cols-2">
        {/* PDF Viewer Section */}
        <div className="bg-white p-6 rounded shadow lg:col-span-2 md:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold">Invoice PDF</h2>
            <a
              href={getInvoicePdfUrl(id)}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1 text-sm bg-blue-600 text-white rounded hover:bg-blue-700"
            >
              Open in New Tab
            </a>
          </div>
          <div className="border rounded overflow-hidden" style={{ height: "600px" }}>
            <iframe
              src={getInvoicePdfUrl(id)}
              className="w-full h-full"
              title="Invoice PDF"
            />
          </div>
        </div>

        <div className="space-y-4">
          <div className="bg-white p-6 rounded shadow">
            <h2 className="font-semibold mb-4">Core Info</h2>

          <div className="mb-4">
            <div className="text-xs text-gray-500">InvoiceId</div>
            <div className="font-mono">{id}</div>
          </div>

          <label className="block mb-3">
            <span className="text-xs text-gray-500">VendorName</span>
            <input
              className="w-full border p-2 rounded"
              value={vendor}
              onChange={(e) => setVendor(e.target.value)}
              placeholder="e.g. Amazon"
            />
          </label>

          <label className="block mb-3">
            <span className="text-xs text-gray-500">InvoiceDate</span>
            <input
              className="w-full border p-2 rounded"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              placeholder="e.g. 2026-01-12"
            />
          </label>

          <label className="block mb-3">
            <span className="text-xs text-gray-500">InvoiceTotal</span>
            <input
              className="w-full border p-2 rounded"
              value={total}
              onChange={(e) => setTotal(e.target.value)}
              placeholder="e.g. 123.45"
            />
          </label>

          <div className="flex gap-2 mt-4">
            <button className="px-4 py-2 rounded bg-black text-white" onClick={onSave}>
              Save (UI only)
            </button>

            <button
              className="px-4 py-2 rounded border"
              onClick={() => downloadJson(`invoice_${id}.json`, data)}
            >
              Download JSON
            </button>
          </div>

          <p className="text-xs text-gray-500 mt-3">
            Editable fields are UI-only and not submitted to the backend.
          </p>
        </div>

          <div className="bg-white p-6 rounded shadow">
            <h2 className="font-semibold mb-4">Extra Fields</h2>

            <div className="text-sm mb-3">
              <div className="text-gray-500">BillingAddressRecipient</div>
              <div>{invoice?.BillingAddressRecipient || "-"}</div>
            </div>

            <div className="text-sm mb-3">
              <div className="text-gray-500">ShippingAddress</div>
              <div>{invoice?.ShippingAddress || "-"}</div>
            </div>

            <div className="text-sm mb-3">
              <div className="text-gray-500">SubTotal</div>
              <div>{String(invoice?.SubTotal ?? "-")}</div>
            </div>

            <div className="text-sm mb-3">
              <div className="text-gray-500">ShippingCost</div>
              <div>{String(invoice?.ShippingCost ?? "-")}</div>
            </div>

            <div className="text-sm">
              <div className="text-gray-500">Items</div>
              <div>{invoice?.Items?.length ?? 0} item(s)</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
