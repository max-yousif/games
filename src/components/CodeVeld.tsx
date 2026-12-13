import type { KeyboardEvent } from 'react';
import { inputClass } from './ui';

/**
 * Een invoerveld voor Python-code: Tab springt 4 spaties in (Shift+Tab terug), Enter houdt de
 * inspringing aan en springt extra in na een dubbelpunt.
 */
export function CodeVeld({
  waarde,
  onChange,
  label,
  rijen = 8,
  placeholder,
  className = '',
}: {
  waarde: string;
  onChange: (code: string) => void;
  label: string;
  rijen?: number;
  placeholder?: string;
  className?: string;
}) {
  function toets(e: KeyboardEvent<HTMLTextAreaElement>) {
    const el = e.currentTarget;
    const { selectionStart: van, selectionEnd: tot, value } = el;
    const zet = (nieuw: string, cursor: number) => {
      e.preventDefault();
      onChange(nieuw);
      requestAnimationFrame(() => el.setSelectionRange(cursor, cursor));
    };
    if (e.key === 'Tab' && !e.shiftKey) {
      zet(value.slice(0, van) + '    ' + value.slice(tot), van + 4);
    } else if (e.key === 'Tab' && e.shiftKey) {
      const begin = value.lastIndexOf('\n', van - 1) + 1;
      const weg = /^ {1,4}/.exec(value.slice(begin))?.[0].length ?? 0;
      if (weg) zet(value.slice(0, begin) + value.slice(begin + weg), Math.max(begin, van - weg));
      else e.preventDefault();
    } else if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey) {
      const begin = value.lastIndexOf('\n', van - 1) + 1;
      const lijn = value.slice(begin, van);
      const inspring = /^\s*/.exec(lijn)![0] + (/:\s*$/.test(lijn) ? '    ' : '');
      zet(value.slice(0, van) + '\n' + inspring + value.slice(tot), van + 1 + inspring.length);
    }
  }
  return (
    <textarea
      aria-label={label}
      spellCheck={false}
      autoCapitalize="off"
      autoCorrect="off"
      rows={Math.max(rijen, waarde.split('\n').length + 1)}
      className={`${inputClass} font-mono text-sm leading-relaxed whitespace-pre ${className}`}
      placeholder={placeholder}
      value={waarde}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={toets}
    />
  );
}
