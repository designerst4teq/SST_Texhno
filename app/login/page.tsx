"use client";

import React, { useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Lock, Mail, ShieldCheck, ArrowRight, Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { Button } from "@/components/ui";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Invalid credentials");
        return;
      }
      toast.success(`Welcome back, ${data.user.name}!`);
      const redirectTo = searchParams.get("from") || "/";
      router.push(redirectTo);
      router.refresh();
    } catch {
      setError("Network error. Please verify the server is running.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Left Brand Panel */}
      <div className="relative hidden w-1/2 flex-col justify-between overflow-hidden bg-navy-900 p-12 text-white lg:flex">
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              "radial-gradient(circle at 20% 20%, #3b82f6 0%, transparent 45%), radial-gradient(circle at 80% 80%, #1d4ed8 0%, transparent 50%)",
          }}
        />
        <div className="relative z-10">
          <BrandLogo variant="light" />
        </div>

        <div className="relative z-10 max-w-md space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full bg-brand-500/20 px-3 py-1 text-xs font-semibold text-blue-200 ring-1 ring-inset ring-brand-400/30">
            <ShieldCheck className="h-3.5 w-3.5" />
            SAFE • SECURE • TRUSTWORTHY
          </div>
          <h1 className="text-4xl font-bold leading-tight tracking-tight">
            Smart GST Billing &amp; Shop Management System
          </h1>
          <p className="text-sm leading-relaxed text-slate-300">
            Manage CCTV systems, biometric devices, sensors, drones, automation services,
            inventory stock, quotations, A4 GST invoices, and financial reports — all stored
            securely on your local MongoDB database.
          </p>

          <div className="grid grid-cols-2 gap-4 pt-2 text-xs">
            <div className="rounded-xl bg-white/5 p-3.5 ring-1 ring-white/10">
              <div className="font-semibold text-blue-300">GST Compliant</div>
              <div className="mt-0.5 text-slate-300">CGST + SGST &amp; IGST with A4 PDF</div>
            </div>
            <div className="rounded-xl bg-white/5 p-3.5 ring-1 ring-white/10">
              <div className="font-semibold text-blue-300">Live Inventory</div>
              <div className="mt-0.5 text-slate-300">Auto stock sync &amp; alerts</div>
            </div>
          </div>
        </div>

        <div className="relative z-10 space-y-1 text-xs text-slate-400">
          <div className="font-medium text-slate-200">
            Proprietor: Syed Shahid. A • Ph: 9751516191 / 7448312466
          </div>
          <div>5/318 - C, Thanthai Periyar Salai, Dheeran Nagar, Trichy - 620009.</div>
        </div>
      </div>

      {/* Right Login Form */}
      <div className="flex flex-1 items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md">
          <div className="mb-8 flex justify-center lg:hidden">
            <BrandLogo variant="dark" />
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-elevated">
            <div className="mb-6">
              <h2 className="text-2xl font-bold text-navy-900">Admin Sign In</h2>
              <p className="mt-1 text-sm text-slate-500">
                Sign in to access your SST Techno-Creatives billing dashboard.
              </p>
            </div>

            {error && (
              <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="label-text" htmlFor="email">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="email"
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="connecttosst@gmail.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="input-field pl-9"
                  />
                </div>
              </div>

              <div>
                <label className="label-text" htmlFor="password">
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    required
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="input-field pl-9 pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    aria-label="Toggle password visibility"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <Button type="submit" size="lg" loading={loading} className="mt-2 w-full">
                Sign In to Dashboard
                {!loading && <ArrowRight className="h-4 w-4" />}
              </Button>
            </form>

            <div className="mt-6 rounded-lg border border-blue-100 bg-blue-50/70 px-3.5 py-2.5 text-[11px] text-slate-600">
              <div className="font-semibold text-navy-900">Local Setup Default Login</div>
              <div className="mt-0.5">
                Email: <code className="font-mono text-brand-700">connecttosst@gmail.com</code>
              </div>
              <div>
                Password: <code className="font-mono text-brand-700">Admin@12345</code>{" "}
                <span className="text-slate-400">(set in .env.local)</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-50" />}>
      <LoginForm />
    </Suspense>
  );
}
