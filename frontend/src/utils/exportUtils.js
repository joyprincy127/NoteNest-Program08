import { jsPDF } from 'jspdf';

function sanitizeFilename(name) {
  return (name || 'note')
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'note';
}

function formatExportDate(value) {
  const date = value ? new Date(value) : new Date();
  return Number.isNaN(date.getTime()) ? new Date().toLocaleString() : date.toLocaleString();
}

export function exportNoteToPDF(note) {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 18;
  const maxLineWidth = pageWidth - margin * 2;
  let y = 20;

  // Brand header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(99, 102, 241); // Indigo accent
  doc.text('NOTENEST', margin, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  const dateStr = formatExportDate(note.createdAt);
  doc.text(`Exported ${new Date().toLocaleDateString()}`, pageWidth - margin, y, {
    align: 'right',
  });

  y += 4;
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, y, pageWidth - margin, y);
  y += 10;

  // Note Title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.setTextColor(15, 23, 42);
  const titleLines = doc.splitTextToSize(note.title || 'Untitled Note', maxLineWidth);
  doc.text(titleLines, margin, y);
  y += titleLines.length * 8 + 2;

  // Metadata (Created date, Pinned, Tags)
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(100, 116, 139);
  const metaParts = [`Created: ${dateStr}`];
  if (note.pinned) metaParts.push('Pinned');
  if (Array.isArray(note.tags) && note.tags.length > 0) {
    metaParts.push(`Tags: ${note.tags.map((t) => `#${t}`).join(', ')}`);
  }
  const metaLines = doc.splitTextToSize(metaParts.join('  •  '), maxLineWidth);
  doc.text(metaLines, margin, y);
  y += metaLines.length * 5 + 6;

  doc.setDrawColor(226, 232, 240);
  doc.line(margin, y, pageWidth - margin, y);
  y += 8;

  // Note Content
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(30, 41, 59);

  const rawContent = note.content || '(No content)';
  const paragraphs = rawContent.split(/\r?\n/);

  for (const para of paragraphs) {
    if (para.trim().startsWith('```')) {
      continue;
    }
    if (para.trim() === '') {
      y += 4;
      continue;
    }

    let fontSize = 11;
    let isBold = false;
    let isItalic = false;
    let indent = 0;
    let text = para;

    if (para.startsWith('### ')) {
      fontSize = 13;
      isBold = true;
      text = para.slice(4);
    } else if (para.startsWith('## ')) {
      fontSize = 15;
      isBold = true;
      text = para.slice(3);
    } else if (para.startsWith('# ')) {
      fontSize = 17;
      isBold = true;
      text = para.slice(2);
    } else if (para.startsWith('- ') || para.startsWith('* ')) {
      text = `•  ${para.slice(2)}`;
    } else if (para.startsWith('> ')) {
      isItalic = true;
      indent = 4;
      text = para.slice(2);
    }

    // Strip basic inline markdown markers for clean PDF reading
    text = text
      .replace(/\*\*(.*?)\*\*/g, '$1')
      .replace(/__(.*?)__/g, '$1')
      .replace(/\*(.*?)\*/g, '$1')
      .replace(/`([^`]+)`/g, '$1');

    doc.setFont('helvetica', isBold ? 'bold' : isItalic ? 'italic' : 'normal');
    doc.setFontSize(fontSize);

    const wrapped = doc.splitTextToSize(text, maxLineWidth - indent);
    const lineHeight = fontSize * 0.48;

    for (const line of wrapped) {
      if (y + lineHeight > pageHeight - margin) {
        doc.addPage();
        y = margin;
      }
      doc.text(line, margin + indent, y);
      y += lineHeight;
    }
    y += isBold ? 2.5 : 1.5;
  }

  doc.save(`${sanitizeFilename(note.title)}.pdf`);
}

export function exportAllNotesToMarkdown(notes) {
  const header = [
    '# NoteNest — Exported Notes',
    `> Exported on ${new Date().toLocaleString()} (${notes.length} note${notes.length === 1 ? '' : 's'})`,
    '',
    '---',
    '',
  ].join('\n');

  const body = notes
    .map((note) => {
      const tagsLine =
        Array.isArray(note.tags) && note.tags.length > 0
          ? `**Tags:** ${note.tags.map((t) => `\`#${t}\``).join(' ')}  `
          : '';
      const pinnedBadge = note.pinned ? '📌 Pinned  |  ' : '';
      const meta = `_${pinnedBadge}Created: ${formatExportDate(note.createdAt)}_`;

      return [
        `# ${note.title}`,
        meta,
        tagsLine,
        '',
        note.content || '',
        '',
      ]
        .filter((line, idx) => idx !== 2 || line !== '')
        .join('\n');
    })
    .join('\n---\n\n');

  const fullMarkdown = header + body;
  const blob = new Blob([fullMarkdown], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  const dateStamp = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `notenest-notes-${dateStamp}.md`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
