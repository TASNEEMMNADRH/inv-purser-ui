"use client";

import Link from "next/link";
import { useAuth } from "../context/AuthProvider";

export default function NavBar() {
  const { isAuthenticated, logout } = useAuth();

  return (
    <header className="bg-white border-b p-4">
      <div className="max-w-6xl mx-auto flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/dashboard" className="font-semibold">Invoice Parser</Link>
          <nav className="hidden md:flex gap-3 text-sm text-gray-600">
            <Link href="/dashboard">Dashboard</Link>
            <Link href="/upload">Upload</Link>
            <Link href="/invoices">Invoices</Link>
          </nav>
        </div>

        <div className="flex items-center gap-3">
          {isAuthenticated ? (
            <button className="text-sm underline" onClick={logout}>Logout</button>
          ) : (
            <Link href="/login" className="text-sm underline">Login</Link>
          )}
        </div>
      </div>
    </header>
  );
}
