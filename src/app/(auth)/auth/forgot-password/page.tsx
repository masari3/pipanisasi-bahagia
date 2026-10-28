"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import toast from "react-hot-toast";
import { forgotPasswordSchema } from "@/lib/validations";
import { Droplets, Loader2, ArrowLeft, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type ForgotPasswordFormData = {
  email: string;
};

export default function ForgotPasswordPage() {
  const [isLoading, setIsLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotPasswordFormData>({
    resolver: zodResolver(forgotPasswordSchema),
  });

  async function onSubmit(data: ForgotPasswordFormData) {
    setIsLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: data.email }),
      });

      const json = await res.json();

      if (res.ok && json.success) {
        // Pesan backend sudah generik agar tidak membocorkan keberadaan akun.
        setSent(true);
        toast.success("Permintaan telah diterima");
      } else if (res.status === 429) {
        toast.error(json.message || "Terlalu banyak permintaan. Coba lagi nanti.");
      } else {
        toast.error(json.message || "Terjadi kesalahan. Silakan coba lagi.");
      }
    } catch {
      toast.error("Terjadi kesalahan. Silakan coba lagi.");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="animate-fade-in">
      <div className="flex items-center gap-2 mb-8 lg:hidden">
        <div className="p-2 bg-primary rounded-xl">
          <Droplets className="h-5 w-5 text-primary-foreground" />
        </div>
        <span className="text-xl font-bold text-primary">Pipanisasi Bahagia</span>
      </div>

      <div className="mb-8">
        <h2 className="text-2xl font-bold text-foreground">Lupa Password</h2>
        <p className="text-muted-foreground mt-1">
          Masukkan email Anda untuk menerima tautan reset password
        </p>
      </div>

      {sent ? (
        <div className="rounded-lg border bg-muted/40 p-4 space-y-3">
          <div className="flex items-center gap-2 text-foreground font-medium">
            <MailCheck className="h-5 w-5 text-primary" />
            Permintaan telah diterima
          </div>
          <p className="text-sm text-muted-foreground">
            Jika email terdaftar, tautan reset password sudah dikirim. Tautan
            berlaku terbatas dan hanya bisa dipakai satu kali.
          </p>
          <Link href="/auth/login">
            <Button variant="outline" size="sm">
              <ArrowLeft className="h-4 w-4 mr-1.5" />
              Kembali ke halaman masuk
            </Button>
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Input
            label="Email"
            type="email"
            placeholder="nama@email.com"
            error={errors.email?.message}
            {...register("email")}
          />

          <Button type="submit" className="w-full" disabled={isLoading}>
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Mengirim...
              </>
            ) : (
              "Kirim tautan reset"
            )}
          </Button>

          <div className="text-center">
            <Link
              href="/auth/login"
              className="text-sm text-primary hover:underline inline-flex items-center gap-1"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Kembali ke halaman masuk
            </Link>
          </div>
        </form>
      )}
    </div>
  );
}
