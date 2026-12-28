import Link from "next/link";
import { requirePublicAdmin } from "@/lib/public-learning/auth";

export default async function PublicAdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requirePublicAdmin();
  return (
    <div className="mx-auto grid min-h-[75vh] max-w-7xl gap-8 px-5 py-10 md:grid-cols-[220px_1fr] lg:px-8">
      <aside className="h-max rounded-2xl bg-slate-950 p-5 text-white md:sticky md:top-24">
        <p className="text-xs font-black uppercase tracking-[.16em] text-emerald-300">Public Admin</p>
        <p className="mt-2 font-extrabold">{admin.name}</p>
        <p className="text-xs text-slate-400">{admin.admin?.role}</p>
        <nav className="mt-6 space-y-1 text-sm font-bold"><Link href="/learn/admin" className="block rounded-xl px-3 py-2 hover:bg-white/10">Tổng quan</Link><Link href="/learn/admin/publications" className="block rounded-xl px-3 py-2 hover:bg-white/10">Phát hành nội dung</Link><Link href="/learn" className="block rounded-xl px-3 py-2 text-slate-400 hover:bg-white/10">Xem trang học</Link></nav>
      </aside>
      <div>{children}</div>
    </div>
  );
}
