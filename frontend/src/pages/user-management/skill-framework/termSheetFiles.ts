import { buildBlankTermSheet } from '@/services/CompetencyFrameworkService';

const saveBlob = (blob: Blob, fileName: string) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
};

export const saveBlankTemplate = (frameworkId: string) =>
  saveBlob(new Blob([buildBlankTermSheet()], { type: 'text/csv;charset=utf-8;' }), `${frameworkId}-skills.csv`);

/**
 * Saves the exported CSV in one click: fetch it from cloud storage and save it as a file, with no
 * new tab. Resolves false if the fetch fails (e.g. the bucket does not allow CORS), so the caller
 * can fall back to a plain link.
 */
export const saveExport = async (url: string, frameworkId: string): Promise<boolean> => {
  try {
    const res = await fetch(url);
    if (!res.ok) return false;
    saveBlob(await res.blob(), `${frameworkId}-skills.csv`);
    return true;
  } catch {
    return false;
  }
};
