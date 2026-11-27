const decoder = new TextDecoder();
export async function material(file) {
  if (!file.size || file.size > 16 * 1024 * 1024) throw Error('每份文件应为 1 字节至 16 MB');
  const name = file.name,
    ext = name.split('.').pop().toLowerCase();
  let text = '',
    data = '';
  if (['png', 'jpg', 'jpeg', 'webp'].includes(ext)) {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    data = canvas.toDataURL('image/jpeg', 0.88);
  } else if (ext === 'pdf') {
    const pdf = await import('/pdf.mjs');
    pdf.GlobalWorkerOptions.workerSrc = '/pdf.worker.mjs';
    const doc = await pdf.getDocument({
      data: await file.arrayBuffer(),
      isEvalSupported: false,
      useSystemFonts: true,
    }).promise;
    try {
      let pages = 0;
      for (let p = 1; p <= Math.min(60, doc.numPages) && text.length < 44500; p++) {
        const pg = await doc.getPage(p);
        let extracted = (await pg.getTextContent()).items
          .map((i) => (i.str || '') + (i.hasEOL ? '\n' : ' '))
          .join('');
        if (extracted.trim()) text += '\n[第 ' + p + ' 页]\n' + extracted;
        pages = p;
      }
      if (!text.trim()) throw Error('此 PDF 没有文本层。请上传要分析的页面图像。');
      if (pages < doc.numPages)
        text = text.slice(0, 44000) + '\n[节选，共 ' + doc.numPages + ' 页]';
    } finally {
      await doc.destroy();
    }
  } else if (ext === 'docx') {
    const {unzipSync, strFromU8} = await import('/rich.js');
    const archive = unzipSync(new Uint8Array(await file.arrayBuffer()), {
      filter: (f) => f.name === 'word/document.xml' && f.originalSize < 10000000,
    });
    if (!archive['word/document.xml']) throw Error('无法读取 Word 正文');
    const xml = new DOMParser().parseFromString(
      strFromU8(archive['word/document.xml']),
      'application/xml',
    );
    text = Array.from(xml.getElementsByTagNameNS('*', 'p'), (p) => p.textContent).join('\n');
  } else if (['csv', 'tsv', 'txt', 'md', 'json', 'tex', 'bib', 'py', 'ipynb'].includes(ext))
    text = decoder.decode(await file.arrayBuffer());
  else throw Error('支持 PDF、DOCX、文本、CSV、JSON、Notebook 和 PNG/JPEG/WebP 图像');
  if (text.length > 45000) text = text.slice(0, 44960) + '\n[正文已节选]';
  return {id: crypto.randomUUID(), name, text, data, blob: file, size: file.size};
}
