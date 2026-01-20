"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../../context/AuthProvider";
import { fetchAllInvoices, type Invoice } from "../lib/api";

export default function DashboardPage() {
  const router = useRouter();
  const { isAuthenticated, logout } = useAuth();
  const [totalInvoices, setTotalInvoices] = useState<number | null>(null);
  const [recentInvoices, setRecentInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isAuthenticated) {
      router.push("/login");
    }
  }, [isAuthenticated, router]);

  useEffect(() => {
    fetchAllInvoices()
      .then((data) => {
        setTotalInvoices(data.total);
        setRecentInvoices(data.invoices.slice(0, 5)); // Show last 5
      })
      .catch((err) => console.error("Failed to fetch invoices:", err))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="min-h-screen bg-gray-100 p-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-3xl font-bold">Dashboard</h1>
        <div className="flex items-center gap-2">
          <button className="text-sm underline" onClick={() => router.push('/invoices')}>Invoices</button>
          <button className="text-sm underline" onClick={logout}>Logout</button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        <div className="bg-white p-4 rounded shadow">
          <h2 className="text-gray-500 text-sm">Total Invoices</h2>
          <p className="text-2xl font-bold">{loading ? "..." : totalInvoices ?? 0}</p>
        </div>

        <div className="bg-white p-4 rounded shadow">
          <h2 className="text-gray-500 text-sm">Recent Uploads</h2>
          <p className="text-2xl font-bold">{loading ? "..." : recentInvoices.length}</p>
        </div>

        <div className="bg-white p-4 rounded shadow">
          <h2 className="text-gray-500 text-sm">Status</h2>
          <p className="text-2xl font-bold text-green-600">Active</p>
        </div>
      </div>

      {/* Recent Invoices Table */}
      {recentInvoices.length > 0 && (
        <div className="bg-white rounded shadow mb-8">
          <div className="px-4 py-3 border-b">
            <h2 className="font-semibold">Recent Invoices</h2>
          </div>
          <div className="divide-y">
            {recentInvoices.map((inv) => (
              <div
                key={inv.InvoiceId}
                className="px-4 py-3 flex items-center justify-between hover:bg-gray-50 cursor-pointer"
                onClick={() => router.push(`/invoice/${encodeURIComponent(inv.InvoiceId)}`)}
              >
                <div>
                  <div className="font-mono text-sm">{inv.InvoiceId}</div>
                  <div className="text-xs text-gray-500">{inv.VendorName}</div>
                </div>
                <div className="text-right">
                  <div className="font-semibold">${inv.InvoiceTotal?.toFixed(2) ?? "—"}</div>
                  <div className="text-xs text-gray-500">{inv.InvoiceDate?.split("T")[0]}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex gap-4">
        <button
          onClick={() => router.push("/upload")}
          className="bg-black text-white px-4 py-2 rounded"
        >
          Upload Invoice
        </button>

        <button
          onClick={() => router.push("/invoices")}
          className="border border-black px-4 py-2 rounded"
        >
          View Invoices
        </button>
      </div>
    </div>
  );
}
