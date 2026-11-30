import JSZip from 'jszip';
import mammoth from 'mammoth';
import * as pdfjsLib from 'pdfjs-dist';

// Dùng worker CDN khớp với version pdfjs-dist
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`;

export interface ExtractedPayload {
  text?: string;
  fileBase64?: string;
  mimeType: string;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export async function extractContentFromFile(file: File): Promise<ExtractedPayload> {
  const name = file.name.toLowerCase();
  const mime = file.type || 'application/octet-stream';

  // 1. Ảnh: gửi thẳng base64 cho Gemini Multimodal đọc OCR
  if (mime.startsWith('image/') || /\.(png|jpe?g|webp|gif)$/.test(name)) {
    const buf = await file.arrayBuffer();
    return { fileBase64: arrayBufferToBase64(buf), mimeType: mime };
  }

  // 2. Word .docx
  if (name.endsWith('.docx')) {
    const buf = await file.arrayBuffer();
    const result = await mammoth.extractRawText({ arrayBuffer: buf });
    return { text: result.value, mimeType: mime };
  }

  // 3. PowerPoint .pptx
  if (name.endsWith('.pptx')) {
    const buf = await file.arrayBuffer();
    const zip = await JSZip.loadAsync(buf);
    const slideFiles = Object.keys(zip.files)
      .filter((k) => /^ppt\/slides\/slide\d+\.xml$/i.test(k))
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

    const texts: string[] = [];
    for (const slidePath of slideFiles) {
      const xml = await zip.files[slidePath].async('string');
      const stripped = xml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      if (stripped) texts.push(stripped);
    }
    return { text: texts.join('\n'), mimeType: mime };
  }

  // 4. PDF: thử trích text trước, nếu là PDF scan (rất ít text) thì gửi base64 cho Gemini
  if (name.endsWith('.pdf') || mime === 'application/pdf') {
    const buf = await file.arrayBuffer();
    try {
      const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(buf.slice(0)) }).promise;
      let fullText = '';
      const maxPages = Math.min(pdf.numPages, 20);
      for (let i = 1; i <= maxPages; i++) {
        const page = await pdf.getPage(i);
        const content = await page.getTextContent();
        const pageText = content.items
          .map((item) => ('str' in item ? item.str : ''))
          .join(' ');
        fullText += pageText + '\n';
      }
      if (fullText.trim().length > 80) {
        return { text: fullText, mimeType: 'application/pdf' };
      }
    } catch {
      // Fallback sang Gemini PDF multimodal bên dưới
    }
    return { fileBase64: arrayBufferToBase64(buf), mimeType: 'application/pdf' };
  }

  // 5. Text thuần
  const text = await file.text();
  return { text, mimeType: mime };
}
