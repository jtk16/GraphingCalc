import React from 'react';
import katex from 'katex';

export const MathPreview: React.FC<{ tex: string; className?: string; displayMode?: boolean }>
  = ({ tex, className, displayMode = false }) => {
  let html = '';
  try {
    html = katex.renderToString(tex || '', { throwOnError: false, displayMode, trust: true });
  } catch {
    html = '';
  }
  return <div className={className} dangerouslySetInnerHTML={{ __html: html }} />;
};
