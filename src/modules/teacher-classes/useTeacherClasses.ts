import { useCallback, useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';
import { TeacherClass } from './types';

type CodedError = Error & { code?: string };

async function invokeTeacherClasses<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke('teacher-classes', { body });
  if (error || data?.error) {
    let message: string = data?.error || error?.message || 'Lỗi xử lý lớp dạy.';
    let code: string | undefined = data?.code;
    if (error && 'context' in error && error.context instanceof Response) {
      try {
        const json = await error.context.json();
        if (json?.error) message = json.error;
        if (json?.code) code = json.code;
      } catch {
        // ignore
      }
    }
    const err = new Error(message) as CodedError;
    err.code = code;
    throw err;
  }
  return data as T;
}

export function useTeacherClasses(enabled: boolean) {
  const [classes, setClasses] = useState<TeacherClass[]>([]);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const [needDriveConsent, setNeedDriveConsent] = useState(false);

  const handleError = useCallback((err: unknown): never => {
    const e = err as CodedError;
    if (e.code === 'NEED_DRIVE_CONSENT') setNeedDriveConsent(true);
    setError(e.message);
    throw e;
  }, []);

  const refresh = useCallback(async () => {
    if (!isSupabaseConfigured) return;
    setLoading(true);
    setError('');
    try {
      const data = await invokeTeacherClasses<{ classes: TeacherClass[] }>({ action: 'list' });
      setClasses(data.classes ?? []);
      setNeedDriveConsent(false);
    } catch (err) {
      const e = err as CodedError;
      if (e.code === 'NEED_DRIVE_CONSENT') setNeedDriveConsent(true);
      setError(e.message);
    } finally {
      setLoading(false);
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (enabled && !loaded) {
      refresh();
    }
  }, [enabled, loaded, refresh]);

  const createClass = useCallback(
    async (className: string): Promise<TeacherClass> => {
      setError('');
      try {
        const data = await invokeTeacherClasses<{ class: TeacherClass }>({
          action: 'create',
          className,
        });
        setClasses((prev) => {
          const others = prev.filter((c) => c.folderName !== data.class.folderName);
          return [...others, data.class].sort((a, b) => a.folderName.localeCompare(b.folderName));
        });
        return data.class;
      } catch (err) {
        return handleError(err);
      }
    },
    [handleError],
  );

  const getStudents = useCallback(
    async (folderName: string): Promise<string[]> => {
      setError('');
      try {
        const data = await invokeTeacherClasses<{ students: string[] }>({
          action: 'get_students',
          folderName,
        });
        return data.students ?? [];
      } catch (err) {
        return handleError(err);
      }
    },
    [handleError],
  );

  const saveStudents = useCallback(
    async (folderName: string, students: string[]): Promise<number> => {
      setError('');
      try {
        const data = await invokeTeacherClasses<{ savedCount: number }>({
          action: 'save_students',
          folderName,
          students,
        });
        return data.savedCount;
      } catch (err) {
        return handleError(err);
      }
    },
    [handleError],
  );

  return {
    classes,
    loading,
    error,
    needDriveConsent,
    refresh,
    createClass,
    getStudents,
    saveStudents,
  };
}

export type TeacherClassesState = ReturnType<typeof useTeacherClasses>;
