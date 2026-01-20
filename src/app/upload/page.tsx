"use client";

import { useCallback, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { extractInvoice } from "../lib/api";
import { toast } from "sonner";

export default function UploadPage() {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const dropRef = useRef<HTMLDivElement | null>(null);

  const isValid = (f: File) => {
    // Backend only accepts PDFs (see API_INTEGRATION.md); validate by mime and extension.
    return f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf");
  };

  const handleFile = (f: File | null) => {
    if (!f) return setFile(null);
    if (!isValid(f)) {
      toast.error("Unsupported file type — backend accepts PDF files only");
      return;
    }
    setFile(f);
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const f = e.dataTransfer.files?.[0];
    if (f) handleFile(f);
  }, []);

  const handleUpload = async () => {
    if (!file) {
      toast.error("Please select a file");
      return;
    }

    setLoading(true);
    try {
      const response = await extractInvoice(file);
      console.log("Extract response:", response);
      toast.success("Upload successful");

      // The backend returns { confidence, data: { InvoiceId, ... }, dataConfidence, predictionTime }
      // So we need to look inside response.data for the InvoiceId
      const id = response?.data?.InvoiceId || response?.data?.invoiceId || response?.InvoiceId || response?.invoiceId || response?.id || null;
      console.log("Extracted invoice ID:", id);
      
      if (id) {
        router.push(`/invoice/${encodeURIComponent(String(id))}`);
      } else {
        // No ID returned, go to invoices list
        toast.info("No invoice ID returned - redirecting to invoices list");
        router.push("/invoices");
      }
    } catch (err: any) {
      console.error("Upload error:", err);
      // Show the actual error message if available
      const message = err?.message || "Upload failed: server error.";
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 p-8">
      <h1 className="text-3xl font-bold mb-6">Upload Invoice</h1>

      <div className="bg-white p-6 rounded shadow max-w-md">
        <div
          ref={dropRef}
          onDragOver={(e) => e.preventDefault()}
          onDrop={handleDrop}
          className="border-dashed border-2 border-gray-300 p-6 rounded text-center mb-4"
        >
          <div className="text-sm text-gray-500 mb-2">Drag & drop a file here</div>
          <div className="text-xs text-gray-400 mb-3">or</div>

          <label className="inline-block px-4 py-2 bg-black text-white rounded cursor-pointer">
            <input
              type="file"
              accept=".pdf"
              onChange={(e) => handleFile(e.target.files?.[0] || null)}
              className="hidden"
            />
            Choose a file
          </label>

          {file && (
            <p className="text-sm text-gray-600 mt-3">Selected: <b>{file.name}</b></p>
          )}
          <p className="text-xs text-gray-500 mt-2">Note: Backend accepts PDF files only.</p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={handleUpload}
            disabled={loading}
            className="bg-black text-white px-4 py-2 rounded"
          >
            {loading ? "Uploading..." : "Upload"}
          </button>

          <button
            onClick={() => router.push("/dashboard")}
            className="px-4 py-2 border rounded"
          >
            Back
          </button>
        </div>
      </div>
    </div>
  );
}
