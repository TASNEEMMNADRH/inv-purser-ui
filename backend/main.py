import logging
from fastapi import FastAPI, UploadFile, File, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, FileResponse
from pydantic import BaseModel
from typing import Optional, List, Dict, Any
from datetime import datetime
import time
import uuid
import sqlite3
import os
from contextlib import closing

LOG = logging.getLogger("invoice_backend")
logging.basicConfig(level=logging.INFO)

app = FastAPI(title="Invoice Parser Backend")

# Allow frontend origin for local development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000", "http://localhost:8080"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

DB_PATH = os.path.join(os.path.dirname(__file__), "data.sqlite3")
UPLOADS_DIR = os.path.join(os.path.dirname(__file__), "uploads")

# Schema matching the spec (minimal)
SCHEMA_SQL = """
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS Invoice (
    InvoiceId TEXT PRIMARY KEY,
    VendorName TEXT,
    InvoiceDate TEXT,
    BillingAddressRecipient TEXT,
    ShippingAddress TEXT,
    SubTotal REAL,
    ShippingCost REAL,
    InvoiceTotal REAL
);

CREATE TABLE IF NOT EXISTS Item (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    InvoiceId TEXT,
    Name TEXT,
    Description TEXT,
    Quantity REAL,
    UnitPrice REAL,
    Amount REAL,
    FOREIGN KEY (InvoiceId) REFERENCES Invoice(InvoiceId) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS Confidence (
    InvoiceId TEXT PRIMARY KEY,
    VendorName REAL,
    InvoiceDate REAL,
    BillingAddressRecipient REAL,
    ShippingAddress REAL,
    SubTotal REAL,
    ShippingCost REAL,
    InvoiceTotal REAL,
    FOREIGN KEY (InvoiceId) REFERENCES Invoice(InvoiceId) ON DELETE CASCADE
);
"""


def get_db_connection():
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    with closing(get_db_connection()) as conn:
        conn.executescript(SCHEMA_SQL)
        conn.commit()
    LOG.info("Database initialized at %s", DB_PATH)


@app.on_event("startup")
def startup():
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    os.makedirs(UPLOADS_DIR, exist_ok=True)
    init_db()


class ExtractResponse(BaseModel):
    confidence: float
    data: Dict[str, Any]
    dataConfidence: Dict[str, float]
    predictionTime: float


def persist_invoice_to_db(invoice: Dict[str, Any], items: List[Dict[str, Any]], confidence: Dict[str, float], overall_confidence: float):
    conn = get_db_connection()
    try:
        with conn:
            cur = conn.cursor()
            inv_id = invoice["InvoiceId"]
            # Check duplication
            cur.execute("SELECT 1 FROM Invoice WHERE InvoiceId = ?", (inv_id,))
            if cur.fetchone():
                LOG.info("Invoice %s already exists, skipping insert", inv_id)
                return False

            cur.execute(
                "INSERT INTO Invoice (InvoiceId, VendorName, InvoiceDate, BillingAddressRecipient, ShippingAddress, SubTotal, ShippingCost, InvoiceTotal) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                (
                    invoice.get("InvoiceId"),
                    invoice.get("VendorName"),
                    invoice.get("InvoiceDate"),
                    invoice.get("BillingAddressRecipient"),
                    invoice.get("ShippingAddress"),
                    invoice.get("SubTotal"),
                    invoice.get("ShippingCost"),
                    invoice.get("InvoiceTotal"),
                ),
            )

            for it in items:
                cur.execute(
                    "INSERT INTO Item (InvoiceId, Name, Description, Quantity, UnitPrice, Amount) VALUES (?, ?, ?, ?, ?, ?)",
                    (
                        inv_id,
                        it.get("Name"),
                        it.get("Description"),
                        it.get("Quantity"),
                        it.get("UnitPrice"),
                        it.get("Amount"),
                    ),
                )

            cur.execute(
                "INSERT INTO Confidence (InvoiceId, VendorName, InvoiceDate, BillingAddressRecipient, ShippingAddress, SubTotal, ShippingCost, InvoiceTotal) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                (
                    inv_id,
                    confidence.get("VendorName"),
                    confidence.get("InvoiceDate"),
                    confidence.get("BillingAddressRecipient"),
                    confidence.get("ShippingAddress"),
                    confidence.get("SubTotal"),
                    confidence.get("ShippingCost"),
                    confidence.get("InvoiceTotal"),
                ),
            )
        LOG.info("Invoice %s persisted", inv_id)
        return True
    except Exception:
        LOG.exception("Failed to persist invoice %s", invoice.get("InvoiceId"))
        raise
    finally:
        conn.close()


@app.post("/extract", response_model=ExtractResponse)
async def extract(file: UploadFile = File(...), request: Request = None):
    filename = file.filename or ""
    if not (filename.lower().endswith('.pdf') or file.content_type == 'application/pdf'):
        raise HTTPException(status_code=400, detail="Unsupported media type: backend accepts PDF only")

    start = time.time()
    try:
        # Placeholder for real extraction; keep contract consistent
        invoice_id = str(uuid.uuid4())[:8]

        # Save the uploaded PDF file
        pdf_path = os.path.join(UPLOADS_DIR, f"{invoice_id}.pdf")
        file_content = await file.read()
        with open(pdf_path, "wb") as f:
            f.write(file_content)
        LOG.info("Saved PDF for invoice %s at %s", invoice_id, pdf_path)

        data = {
            "VendorName": "SuperStore",
            "VendorNameLogo": "",
            "InvoiceId": invoice_id,
            "InvoiceDate": datetime.utcnow().isoformat() + "Z",
            "ShippingAddress": "123 Example St",
            "CustomerName": None,
            "AmountDue": None,
            "ShippingCost": 5.0,
            "InvoiceTotal": 120.0,
            "Items": [
                {
                    "Description": "Widget A",
                    "Name": "Widget A",
                    "Quantity": 2,
                    "UnitPrice": 50.0,
                    "Amount": 100.0,
                    "InvoiceId": invoice_id,
                }
            ],
        }

        data_conf = {
            "VendorName": 0.95,
            "InvoiceId": 0.99,
            "InvoiceDate": 0.9,
            "ShippingAddress": 0.8,
            "CustomerName": 0.0,
            "AmountDue": 0.0,
            "ShippingCost": 0.9,
            "InvoiceTotal": 0.98,
            "Items": 0.92,
        }

        # Persist to DB (transactional)
        invoice_row = {
            "InvoiceId": invoice_id,
            "VendorName": data.get("VendorName"),
            "InvoiceDate": data.get("InvoiceDate"),
            "ShippingAddress": data.get("ShippingAddress"),
            "BillingAddressRecipient": None,
            "SubTotal": 100.0,
            "ShippingCost": data.get("ShippingCost"),
            "InvoiceTotal": data.get("InvoiceTotal"),
        }

        persisted = persist_invoice_to_db(invoice_row, data.get("Items", []), data_conf, 0.9)

        resp = {
            "confidence": 0.93,
            "data": data,
            "dataConfidence": data_conf,
            "predictionTime": round(time.time() - start, 3),
        }

        # If invoice was duplicate, still return success but note in logs
        if not persisted:
            LOG.info("Duplicate invoice created during extraction: %s", invoice_id)

        return JSONResponse(content=resp)

    except HTTPException:
        # allow FastAPI HTTPExceptions to propagate
        raise
    except Exception as exc:
        LOG.exception("Unexpected error during extraction: %s", exc)
        # Best-effort cleanup of partial data if invoice_id was created
        inv_id = locals().get("invoice_id")
        if inv_id:
            try:
                conn = get_db_connection()
                with conn:
                    cur = conn.cursor()
                    cur.execute("DELETE FROM Item WHERE InvoiceId = ?", (inv_id,))
                    cur.execute("DELETE FROM Confidence WHERE InvoiceId = ?", (inv_id,))
                    cur.execute("DELETE FROM Invoice WHERE InvoiceId = ?", (inv_id,))
                LOG.info("Rolled back partial invoice %s", inv_id)
            except Exception:
                LOG.exception("Failed to cleanup partial invoice %s", inv_id)
        # Return a generic 500 message (as per API_INTEGRATION.md)
        raise HTTPException(status_code=500, detail="Unexpected error during extraction.")


@app.get("/invoice/{invoice_id}")
async def get_invoice(invoice_id: str):
    conn = get_db_connection()
    try:
        cur = conn.cursor()
        cur.execute("SELECT * FROM Invoice WHERE InvoiceId = ?", (invoice_id,))
        row = cur.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Invoice not found")

        invoice = {k: row[k] for k in row.keys()}

        cur.execute("SELECT * FROM Item WHERE InvoiceId = ? ORDER BY id", (invoice_id,))
        items = [dict(r) for r in cur.fetchall()]

        return {"invoice": invoice, "items": items}
    finally:
        conn.close()


@app.get("/invoices")
async def get_all_invoices():
    """Get all invoices for dashboard statistics."""
    conn = get_db_connection()
    try:
        cur = conn.cursor()
        cur.execute("SELECT * FROM Invoice ORDER BY InvoiceDate DESC")
        rows = cur.fetchall()
        invoices = []
        for r in rows:
            inv = {k: r[k] for k in r.keys()}
            cur.execute("SELECT * FROM Item WHERE InvoiceId = ? ORDER BY id", (inv["InvoiceId"],))
            items = [dict(ir) for ir in cur.fetchall()]
            invoices.append({"invoice": inv, "items": items})
        return {"TotalInvoices": len(invoices), "invoices": invoices}
    finally:
        conn.close()


@app.get("/invoices/vendor/{vendor_name}")
async def invoices_by_vendor(vendor_name: str):
    conn = get_db_connection()
    try:
        cur = conn.cursor()
        cur.execute("SELECT * FROM Invoice WHERE lower(VendorName) = lower(?)", (vendor_name,))
        rows = cur.fetchall()
        invoices = []
        for r in rows:
            inv = {k: r[k] for k in r.keys()}
            cur.execute("SELECT * FROM Item WHERE InvoiceId = ? ORDER BY id", (inv["InvoiceId"],))
            items = [dict(ir) for ir in cur.fetchall()]
            invoices.append({"invoice": inv, "items": items})

        return {"VendorName": vendor_name, "TotalInvoices": len(invoices), "invoices": invoices}
    finally:
        conn.close()


@app.get("/invoice/{invoice_id}/pdf")
async def get_invoice_pdf(invoice_id: str):
    """Serve the uploaded PDF file for a given invoice."""
    pdf_path = os.path.join(UPLOADS_DIR, f"{invoice_id}.pdf")
    if not os.path.exists(pdf_path):
        raise HTTPException(status_code=404, detail="PDF file not found for this invoice")
    return FileResponse(
        pdf_path,
        media_type="application/pdf",
        filename=f"invoice_{invoice_id}.pdf"
    )
