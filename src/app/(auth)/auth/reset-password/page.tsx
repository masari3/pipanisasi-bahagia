"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import toast from "react-hot-toast";
import { resetPasswordSchema } from "@/lib/validations";
import {
  Droplets,
  Loader2,
  Eye,
  EyeOff,
  AlertTriangle,
  CheckCircle2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type ResetPasswordFormData = {
  password: string;
  confirmPassword: string;
};

function PasswordInput({
  label,
  error,
  show,
  onToggle,
  registerProps,
}: {
  label: string;
  error?: string;
  show: boolean;
  onToggle: () => void;
  registerProps: React.InputHTMLAttributes<HTMLInputElement>;
}) {
  return (
    <div className="relative">
      <Input
        label={label}
        type={show ? "text" : "password"}
        placeholder="Masukkan password"
        error={error}
        {...registerProps}
      />
      <button
        type="button"
        onClick={onToggle}
        className="absolute right-3 top-[38px] text-muted-foreground hover:text-foreground transition-colors"
        aria-label={show ? "Sembunyikan password" : "Tampilkan password"}
      >
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";

  const [isLoading, setIsLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ResetPasswordFormData>({
    resolver: zodResolver(
      resetPasswordSchema.omit({ token: true }).extend({
        password: resetPasswordSchema.shape.password,
      })
    ),
  });

  async function onSubmit(data: ResetPasswordFormData) {
    setIsLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, ...data }),
      });

      const json = await res.json();

      if (res.ok && json.success) {
        setDone(true);
        toast.success("Password berhasil diubah");
      } else {
        toast.error(json.message || "Tautan tidak valid atau sudah kedaluwarsa");
      }
    } catch {
      toast.error("Terjadi kesalahan. Silakan coba lagi.");
    } finally {
      setIsLoading(false);
    }
  }

  if (!token) {
    return (
      <div className="rounded-lg border border-destructive/20 bg-destructive/10 p-4 space-y-3">
        <div className="flex items-center gap-2 text-destructive font-medium">
          <AlertTriangle className="h-5 w-5" />
          Tautan reset tidak valid
        </div>
        <p className="text-sm text-muted-foreground">
          Tautan tidak memiliki token. Silakan minta tautan baru melalui halaman
          lupa password.
        </p>
        <Link href="/auth/forgot-password">
          <Button variant="outline" size="sm">
            Minta tautan baru
          </Button>
        </Link>
      </div>
    );
  }

  if (done) {
    return (
      <div className="rounded-lg border bg-muted/40 p-4 space-y-3">
        <div className="flex items-center gap-2 text-foreground font-medium">
          <CheckCircle2 className="h-5 w-5 text-primary" />
          Password berhasil diubah
        </div>
        <p className="text-sm text-muted-foreground">
          Silakan masuk menggunakan password baru Anda.
        </p>
        <Link href="/auth/login">
          <Button size="sm">Masuk sekarang</Button>
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <PasswordInput
        label="Password baru"
        error={errors.password?.message}
        show={showPassword}
        onToggle={() => setShowPassword((v) => !v)}
        registerProps={{ ...register("password") }}
      />

      <PasswordInput
        label="Konfirmasi password baru"
        error={errors.confirmPassword?.message}
        show={showPassword}
        onToggle={() => setShowPassword((v) => !v)}
        registerProps={{ ...register("confirmPassword") }}
      />

      <Button type="submit" className="w-full" disabled={isLoading}>
        {isLoading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Menyimpan...
          </>
        ) : (
          "Simpan password baru"
        )}
      </Button>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="animate-fade-in">
      <div className="flex items-center gap-2 mb-8 lg:hidden">
        <div className="p-2 bg-primary rounded-xl">
          <Droplets className="h-5 w-5 text-primary-foreground" />
        </div>
        <span className="text-xl font-bold text-primary">Pipanisasi Bahagia</span>
      </div>

      <div className="mb-8">
        <h2 className="text-2xl font-bold text-foreground">Buat Password Baru</h2>
        <p className="text-muted-foreground mt-1">
          Masukkan password baru untuk akun Anda
        </p>
      </div>

      <Suspense fallback={null}>
        <ResetPasswordForm />
      </Suspense>
    </div>
  );
}
