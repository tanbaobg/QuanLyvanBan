import { supabase } from '../../lib/supabase';
import { DriveUploadResult } from './types';

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export async function uploadFileToActiveDrive(file: File): Promise<DriveUploadResult> {
  const buffer = await file.arrayBuffer();
  const fileBase64 = arrayBufferToBase64(buffer);

  const { data, error } = await supabase.functions.invoke('drive-upload', {
    body: {
      filename: file.name,
      mimeType: file.type || 'application/octet-stream',
      fileBase64,
    },
  });

  if (error) throw new Error(error.message || 'Lỗi kết nối Edge Function drive-upload');
  if (data?.error) throw new Error(data.error);

  return data as DriveUploadResult;
}
