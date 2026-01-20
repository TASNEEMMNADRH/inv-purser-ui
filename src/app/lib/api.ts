export const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8000";

export type Invoice = {
  invoiceId: string;
  vendor?: string;
  date?: string;
  total?: number;
  status?: string;
  [key: string]: any;
};

async function parseResponse(res: Response) {
  const text = await res.text();
  let data: any = null;
  try { data = JSON.parse(text); } catch { data = { raw: text }; }

  if (!res.ok) {
    // Provide clearer error messages for common scenarios
    if (res.status === 400) {
      // Backend often returns 400 when uploaded file type is unsupported (e.g., images)
      throw new Error(data?.detail || "Bad request — the backend may accept PDF only.");
    }
    if (res.status === 404) {
      throw new Error(data?.detail || "Not found.");
    }
    throw new Error(data?.detail || `API error ${res.status}`);
  }
  return data;
}

export async function fetchInvoiceById(id: string) {
  const res = await fetch(`${API_BASE}/invoice/${encodeURIComponent(id)}`, {
    cache: "no-store",
  });
  const data = await parseResponse(res);
  // Backend returns { invoice: {...}, items: [...] }
  // Transform to flat structure for frontend
  if (data?.invoice) {
    return {
      invoiceId: data.invoice.InvoiceId,
      InvoiceId: data.invoice.InvoiceId,
      vendor: data.invoice.VendorName,
      VendorName: data.invoice.VendorName,
      date: data.invoice.InvoiceDate,
      InvoiceDate: data.invoice.InvoiceDate,
      total: data.invoice.InvoiceTotal,
      InvoiceTotal: data.invoice.InvoiceTotal,
      BillingAddressRecipient: data.invoice.BillingAddressRecipient,
      ShippingAddress: data.invoice.ShippingAddress,
      SubTotal: data.invoice.SubTotal,
      ShippingCost: data.invoice.ShippingCost,
      Items: data.items,
      ...data.invoice,
    };
  }
  return data;
}

export async function fetchInvoicesByVendor(vendorName: string) {
  const res = await fetch(`${API_BASE}/invoices/vendor/${encodeURIComponent(vendorName)}`, {
    cache: "no-store",
  });
  const data = await parseResponse(res);
  // Backend returns { VendorName, TotalInvoices, invoices: [{ invoice: {...}, items: [...] }, ...] }
  // Transform to flat invoice array for frontend
  if (data?.invoices && Array.isArray(data.invoices)) {
    return data.invoices.map((item: any) => ({
      invoiceId: item.invoice?.InvoiceId,
      InvoiceId: item.invoice?.InvoiceId,
      vendor: item.invoice?.VendorName,
      VendorName: item.invoice?.VendorName,
      date: item.invoice?.InvoiceDate,
      InvoiceDate: item.invoice?.InvoiceDate,
      total: item.invoice?.InvoiceTotal,
      InvoiceTotal: item.invoice?.InvoiceTotal,
      Items: item.items,
      ...item.invoice,
    })) as Invoice[];
  }
  return [] as Invoice[];
}

export async function extractInvoice(file: File | Blob) {
  const form = new FormData();
  form.append('file', file);
  const res = await fetch(`${API_BASE}/extract`, {
    method: 'POST',
    body: form,
  });
  // Let parseResponse produce useful errors (e.g., PDF-only guidance)
  return parseResponse(res);
}

export async function fetchAllInvoices() {
  const res = await fetch(`${API_BASE}/invoices`, {
    cache: "no-store",
  });
  const data = await parseResponse(res);
  // Backend returns { TotalInvoices, invoices: [{ invoice: {...}, items: [...] }, ...] }
  if (data?.invoices && Array.isArray(data.invoices)) {
    const invoices = data.invoices.map((item: any) => ({
      invoiceId: item.invoice?.InvoiceId,
      InvoiceId: item.invoice?.InvoiceId,
      vendor: item.invoice?.VendorName,
      VendorName: item.invoice?.VendorName,
      date: item.invoice?.InvoiceDate,
      InvoiceDate: item.invoice?.InvoiceDate,
      total: item.invoice?.InvoiceTotal,
      InvoiceTotal: item.invoice?.InvoiceTotal,
      Items: item.items,
      ...item.invoice,
    })) as Invoice[];
    return { total: data.TotalInvoices, invoices };
  }
  return { total: 0, invoices: [] as Invoice[] };
}

export function getInvoicePdfUrl(invoiceId: string) {
  return `${API_BASE}/invoice/${encodeURIComponent(invoiceId)}/pdf`;
}
