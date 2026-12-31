import { Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

const kontak = [
  { icon: MessageCircle, judul: "WhatsApp", isi: "+62 812 3456 7890", href: "https://wa.me/6281234567890", label: "Chat WhatsApp" },
  { icon: Mail, judul: "Email", isi: "info@pipanisasibahagia.org", href: "mailto:info@pipanisasibahagia.org", label: "Kirim email" },
  { icon: Phone, judul: "Telepon", isi: "+62 812 3456 7890", href: "tel:+6281234567890", label: "Hubungi kami" },
  { icon: MapPin, judul: "Alamat", isi: "Jl. Contoh No. 123, Jakarta", href: "https://www.google.com/maps/search/?api=1&query=Jl.+Contoh+No.+123,+Jakarta", label: "Lihat di peta" },
];

export default function KontakPage() {
  return (
    <div>
      <div className="bg-gradient-to-br from-[#0d4b4f] to-[#1a7a80] py-16 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <h1 className="text-3xl font-bold sm:text-4xl">Kontak Kami</h1>
          <p className="mt-3 max-w-2xl text-white/80">Pertanyaan seputar donasi, pengajuan bantuan air bersih untuk desa atau masjid Anda, atau kemitraan — hubungi kami melalui kanal berikut.</p>
        </div>
      </div>
      <section className="bg-gray-50 py-14">
        <div className="mx-auto grid max-w-7xl gap-6 px-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
          {kontak.map((k) => (
            <a key={k.judul} href={k.href} target={k.href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer" className="group">
              <Card className="h-full transition hover:-translate-y-1 hover:shadow-xl">
                <CardContent className="p-6">
                  <div className="flex h-11 w-11 items-center justify-center rounded-full gradient-primary text-white"><k.icon className="h-5 w-5" /></div>
                  <h2 className="mt-4 font-semibold">{k.judul}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">{k.isi}</p>
                  <p className="mt-3 text-sm font-semibold text-primary group-hover:text-[#c2410c]">{k.label}</p>
                </CardContent>
              </Card>
            </a>
          ))}
        </div>
        <p className="mx-auto mt-10 max-w-7xl px-4 text-sm text-muted-foreground sm:px-6 lg:px-8">Layanan donatur dan pengajuan bantuan dilayani Senin–Sabtu, 08.00–17.00 WIB.</p>
      </section>
    </div>
  );
}
