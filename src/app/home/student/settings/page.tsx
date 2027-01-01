import { ProfileForm } from "@/components/settings/ProfileForm";
import { PasswordChangeForm } from "@/components/settings/PasswordChangeForm";

export default function StudentSettingsPage() {
  return (
    <div className="study-wrap student-settings">
      {/* Page header */}
      <div className="mb-6">
        <h1 className="text-2xl font-extrabold text-on-surface">Cài đặt tài khoản</h1>
        <p className="text-sm text-on-surface-variant mt-1">
          Quản lý thông tin cá nhân và cài đặt hồ sơ của bạn.
        </p>
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-2">
        <ProfileForm />
        <PasswordChangeForm />
      </div>
    </div>
  );
}
