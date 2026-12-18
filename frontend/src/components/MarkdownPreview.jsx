import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

/**
 * Strict URL transform to block javascript:, vbscript:, data:, etc.
 * Only allows http, https, mailto, and relative paths/anchors.
 */
function safeUrlTransform(url) {
  if (!url || typeof url !== 'string') return '';
  // Strip ASCII control characters and surrounding whitespace
  // eslint-disable-next-line no-control-regex
  const trimmed = url.replace(/[\u0000-\u001F\u007F]/g, '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('#')) {
    return trimmed;
  }
  if (trimmed.startsWith('//')) {
    return '';
  }
  if (trimmed.startsWith('/')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed, 'https://example.com');
    if (['http:', 'https:', 'mailto:'].includes(parsed.protocol)) {
      return trimmed;
    }
  } catch {
    return '';
  }
  return '';
}

export default function MarkdownPreview({ content, compact = false }) {
  if (!content || content.trim() === '') {
    return <p className="md-empty">No content yet...</p>;
  }

  return (
    <div className={`markdown-body ${compact ? 'markdown-body--compact' : ''}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        urlTransform={safeUrlTransform}
        components={{
          a: ({ node, ...props }) => (
            <a {...props} target="_blank" rel="noopener noreferrer" />
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
