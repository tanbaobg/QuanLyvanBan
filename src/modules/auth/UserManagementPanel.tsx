import React, { useEffect, useState } from 'react';
import { Shield, Users } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { AuthUser, UserRole, isSuperadminEmail } from './types';

interface ProfileRow {
  id: string;
  email: string;
  full_name: string | null;
  role: UserRole;
}

export const UserManagementPanel: React.FC<{ currentUser: AuthUser }> = ({ currentUser }) => {
  const [profiles, setProfiles] = useState<ProfileRow[]>([]);
  const [loading, setLoading] = useState(true);

  const loadProfiles = async () => {
    setLoading(true);
    const { data } = await supabase
      .from('profiles')
      .select('id, email, full_name, role')
      .order('created_at', { ascending: true });
    setProfiles((data as ProfileRow[]) ?? []);
    setLoading(false);
  };

  useEffect(() => {
    loadProfiles();
  }, []);

  const handleRoleChange = async (id: string, email: string, newRole: UserRole) => {
    if (isSuperadminEmail(email)) return;
    await supabase.from('profiles').update({ role: newRole }).eq('id', id);
    await loadProfiles();
  };

  if (currentUser.role !== 'superadmin') return null;

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
      <div className="flex items-center gap-2">
        <Users className="w-5 h-5 text-blue-800" />
        <h3 className="font-bold text-slate-900">Phân quyền người dùng (Đặc quyền Superadmin)</h3>
      </div>

      {loading ? (
        <p className="text-sm text-slate-500">Đang tải danh sách tài khoản...</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="py-2.5 px-3 rounded-l-lg">Họ tên</th>
                <th className="py-2.5 px-3">Email</th>
                <th className="py-2.5 px-3 rounded-r-lg">Vai trò</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {profiles.map((p) => {
                const lockedSuperadmin = isSuperadminEmail(p.email);
                return (
                  <tr key={p.id}>
                    <td className="py-2.5 px-3 font-medium text-slate-900">{p.full_name || '—'}</td>
                    <td className="py-2.5 px-3 text-slate-600">{p.email}</td>
                    <td className="py-2.5 px-3">
                      {lockedSuperadmin ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-purple-100 text-purple-800">
                          <Shield className="w-3.5 h-3.5" /> Superadmin (Cố định)
                        </span>
                      ) : (
                        <select
                          value={p.role}
                          onChange={(e) => handleRoleChange(p.id, p.email, e.target.value as UserRole)}
                          className="px-2.5 py-1 rounded-lg border border-slate-300 text-xs font-medium bg-white"
                        >
                          <option value="member">Thành viên (Xem & cập nhật tiến độ)</option>
                          <option value="admin">Admin (Duyệt văn bản & giao việc)</option>
                        </select>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
