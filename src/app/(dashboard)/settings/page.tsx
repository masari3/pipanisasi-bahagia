"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useForm, type UseFormRegister } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import toast from "react-hot-toast";
import {
  User,
  Lock,
  Save,
  Loader2,
  Eye,
  EyeOff,
  Mail,
  Shield,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import {
  updateProfileSchema,
  changePasswordSchema,
} from "@/lib/validations";
import type { z } from "zod";

type ProfileForm = z.infer<typeof updateProfileSchema>;
type PasswordForm = z.infer<typeof changePasswordSchema>;

interface ProfileResponse {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  emailVerified: string | null;
}

const ROLE_LABEL: Record<string, string> = {
  SUPER_ADMIN: "Super Admin",
  ADMIN: "Admin",
  BENDAHARA: "Bendahara",
  OPERATOR: "Operator",
  DONATUR: "Donatur",
};

function PasswordInput({
  label,
  placeholder,
  error,
  show,
  onToggle,
  registerProps,
}: {
  label: string;
  placeholder: string;
  error?: string;
  show: boolean;
  onToggle: () => void;
  registerProps: ReturnType<UseFormRegister<PasswordForm>>;
}) {
  return (
    <div className="relative">
      <Input
        label={label}
        type={show ? "text" : "password"}
        placeholder={placeholder}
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

export default function SettingsPage() {
  const router = useRouter();
  const { update, data: session } = useSession();
  const [activeSection, setActiveSection] = useState<"profile" | "password">(
    "profile"
  );
  const [profile, setProfile] = useState<ProfileResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const profileForm = useForm<ProfileForm>({
    resolver: zodResolver(updateProfileSchema),
  });

  const passwordForm = useForm<PasswordForm>({
    resolver: zodResolver(changePasswordSchema),
  });

  const fetchProfile = useCallback(async () => {
    try {
      const res = await fetch("/api/profile");
      const json = await res.json();

      if (res.status === 401) {
        router.push("/auth/login");
        return;
      }

      if (json.success && json.data) {
        const data: ProfileResponse = json.data;
        setProfile(data);
        profileForm.reset({
          name: data.name ?? "",
          phone: data.phone ?? "",
        });
      } else {
        toast.error(json.message || "Gagal memuat profil");
      }
    } catch {
      toast.error("Gagal memuat profil");
    } finally {
      setLoading(false);
    }
  }, [profileForm, router]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void fetchProfile(); }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchProfile]);

  async function onSubmitProfile(data: ProfileForm) {
    setSavingProfile(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const json = await res.json();

      if (json.success) {
        toast.success("Profil berhasil diperbarui");
        // Sinkronkan nama di navbar tanpa reload penuh.
        await update();
        fetchProfile();
      } else {
        toast.error(json.message || "Gagal memperbarui profil");
      }
    } catch {
      toast.error("Terjadi kesalahan saat menyimpan");
    } finally {
      setSavingProfile(false);
    }
  }

  async function onSubmitPassword(data: PasswordForm) {
    setSavingPassword(true);
    try {
      const res = await fetch("/api/profile/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const json = await res.json();

      if (json.success) {
        toast.success("Password berhasil diubah");
        passwordForm.reset({
          currentPassword: "",
          newPassword: "",
          confirmPassword: "",
        });
      } else {
        toast.error(json.message || "Gagal mengubah password");
      }
    } catch {
      toast.error("Terjadi kesalahan saat menyimpan");
    } finally {
      setSavingPassword(false);
    }
  }

  const sections = [
    { id: "profile" as const, label: "Profil", icon: User },
    { id: "password" as const, label: "Password", icon: Lock },
  ];

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="space-y-2">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-4 w-64" />
        </div>
        <Card>
          <CardContent className="p-6 space-y-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-9 w-full" />
            ))}
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Pengaturan Akun</h1>
        <p className="text-muted-foreground">
          Kelola profil dan password akun Anda
        </p>
      </div>

      <div className="flex flex-col lg:flex-row gap-6">
        <div className="lg:w-56 flex lg:flex-col gap-2 overflow-x-auto pb-2 lg:pb-0">
          {sections.map((section) => (
            <button
              key={section.id}
              onClick={() => setActiveSection(section.id)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
                activeSection === section.id
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted"
              }`}
            >
              <section.icon className="h-4 w-4" />
              {section.label}
            </button>
          ))}
        </div>

        <div className="flex-1 space-y-6">
          {profile && (
            <Card>
              <CardContent className="p-4 flex flex-wrap items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-teal-100 flex items-center justify-center text-teal-700 font-semibold shrink-0">
                  {(profile.name || "U").charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-foreground truncate">
                    {profile.name || "-"}
                  </p>
                  <p className="text-xs text-muted-foreground truncate">
                    {profile.email || "-"}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="secondary">
                    <Shield className="h-3 w-3 mr-1" />
                    {ROLE_LABEL[session?.user?.role ?? ""] || "Anggota"}
                  </Badge>
                  <Badge variant={profile.emailVerified ? "success" : "warning"}>
                    <Mail className="h-3 w-3 mr-1" />
                    {profile.emailVerified ? "Terverifikasi" : "Belum verifikasi"}
                  </Badge>
                </div>
              </CardContent>
            </Card>
          )}

          {activeSection === "profile" && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <User className="h-4 w-4" />
                  Profil Pengguna
                </CardTitle>
              </CardHeader>
              <CardContent>
                <form
                  onSubmit={profileForm.handleSubmit(onSubmitProfile)}
                  className="space-y-4"
                >
                  <Input
                    label="Nama Lengkap"
                    error={profileForm.formState.errors.name?.message}
                    placeholder="Masukkan nama lengkap"
                    {...profileForm.register("name")}
                  />
                  <Input
                    label="Email"
                    type="email"
                    value={profile?.email ?? ""}
                    disabled
                    readOnly
                    placeholder="Email tidak dapat diubah di sini"
                  />
                  <p className="text-xs text-muted-foreground">
                    Perubahan email memerlukan verifikasi dan belum tersedia.
                  </p>
                  <Input
                    label="Telepon"
                    error={profileForm.formState.errors.phone?.message}
                    placeholder="Masukkan nomor telepon"
                    {...profileForm.register("phone")}
                  />
                  <div className="flex justify-end">
                    <Button type="submit" disabled={savingProfile}>
                      {savingProfile ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Save className="h-4 w-4" />
                      )}
                      Simpan
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          )}

          {activeSection === "password" && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Lock className="h-4 w-4" />
                  Ubah Password
                </CardTitle>
              </CardHeader>
              <CardContent>
                <form
                  onSubmit={passwordForm.handleSubmit(onSubmitPassword)}
                  className="space-y-4"
                >
                  <PasswordInput
                    label="Password Saat Ini"
                    placeholder="Masukkan password saat ini"
                    error={passwordForm.formState.errors.currentPassword?.message}
                    show={showPassword}
                    onToggle={() => setShowPassword((v) => !v)}
                    registerProps={passwordForm.register("currentPassword")}
                  />
                  <PasswordInput
                    label="Password Baru"
                    placeholder="Masukkan password baru"
                    error={passwordForm.formState.errors.newPassword?.message}
                    show={showPassword}
                    onToggle={() => setShowPassword((v) => !v)}
                    registerProps={passwordForm.register("newPassword")}
                  />
                  <PasswordInput
                    label="Konfirmasi Password Baru"
                    placeholder="Konfirmasi password baru"
                    error={
                      passwordForm.formState.errors.confirmPassword?.message
                    }
                    show={showPassword}
                    onToggle={() => setShowPassword((v) => !v)}
                    registerProps={passwordForm.register("confirmPassword")}
                  />
                  <div className="flex justify-end">
                    <Button type="submit" disabled={savingPassword}>
                      {savingPassword ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Save className="h-4 w-4" />
                      )}
                      Ubah Password
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
