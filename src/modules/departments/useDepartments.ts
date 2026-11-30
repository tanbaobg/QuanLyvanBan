import { useCallback, useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';
import { Department, DepartmentInput } from './types';

export function useDepartments() {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchDepartments = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data } = await supabase
      .from('departments')
      .select('id, name, description, head_email, created_at')
      .order('name', { ascending: true });
    setDepartments((data as Department[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchDepartments();
  }, [fetchDepartments]);

  const addDepartment = async (input: DepartmentInput) => {
    const { error } = await supabase.from('departments').insert({
      name: input.name.trim(),
      description: input.description.trim(),
      head_email: input.head_email?.trim() || null,
    });
    if (error) throw error;
    await fetchDepartments();
  };

  const updateDepartment = async (id: string, input: DepartmentInput) => {
    const { error } = await supabase
      .from('departments')
      .update({
        name: input.name.trim(),
        description: input.description.trim(),
        head_email: input.head_email?.trim() || null,
      })
      .eq('id', id);
    if (error) throw error;
    await fetchDepartments();
  };

  const deleteDepartment = async (id: string) => {
    const { error } = await supabase.from('departments').delete().eq('id', id);
    if (error) throw error;
    await fetchDepartments();
  };

  return {
    departments,
    loading,
    fetchDepartments,
    addDepartment,
    updateDepartment,
    deleteDepartment,
  };
}
