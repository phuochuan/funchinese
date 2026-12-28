import { AdminPublicationTable } from "@/components/public-learning/AdminPublicationTable";
import { requirePublicAdmin } from "@/lib/public-learning/auth";
import { listCoursePublicationAdminRows } from "@/lib/public-learning/content";

export const metadata = { title: "Phát hành nội dung" };

export default async function PublicPublicationsPage() {
  const admin = await requirePublicAdmin();
  const rows = await listCoursePublicationAdminRows();
  const canEdit = admin.admin?.role === "SUPER_ADMIN" || admin.admin?.role === "CONTENT_EDITOR";
  return <main><p className="text-xs font-black uppercase tracking-[.16em] text-emerald-700">Publication workflow</p><h1 className="mt-2 text-4xl font-black text-slate-950">Nội dung được phép công khai</h1><p className="mb-7 mt-3 text-slate-600">`isPublished` của V1 là điều kiện cần; publication bên dưới là điều kiện bắt buộc thứ hai.</p><AdminPublicationTable initialRows={rows} canEdit={canEdit} /></main>;
}
