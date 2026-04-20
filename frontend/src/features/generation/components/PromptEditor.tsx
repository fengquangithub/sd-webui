import React, { useState, useRef, useMemo } from 'react';

import { TextArea } from '../../../shared/components/ui/TextArea';

export interface PromptEditorProps {
  /** 正向提示词 */
  value: string;
  /** 变化回调 */
  onChange: (value: string) => void;
  /** 占位符 */
  placeholder?: string;
  /** 是否禁用 */
  disabled?: boolean;
  /** 自动补全建议列表 */
  suggestions?: string[];
  /** 提示词历史 */
  history?: string[];
  /** 选择历史提示词回调 */
  onSelectHistory?: (prompt: string) => void;
}

/**
 * 提示词编辑器 - 支持语法高亮和权重编辑
 *
 * 支持的语法:
 * - (word) - 增加权重 1.1 倍
 * - (word:1.5) - 指定权重
 * - [word] - 减少权重 0.9 倍
 * - [word:0.5] - 指定降低权重
 */
export const PromptEditor: React.FC<PromptEditorProps> = ({
  value,
  onChange,
  placeholder = '输入正向提示词，使用 (word:1.5) 调整权重...',
  disabled = false,
  suggestions = [],
  history = [],
  onSelectHistory,
}) => {
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [filteredSuggestions, setFilteredSuggestions] = useState<string[]>([]);
  const [suggestionPosition, setSuggestionPosition] = useState({ top: 0, left: 0 });
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const highlightRef = useRef<HTMLDivElement>(null);

  /**
   * 高亮提示词语法
   */
  const highlightedHtml = useMemo(() => {
    const highlightPrompt = (text: string): string => {
      if (!text) {return '';}

      let html = text
        // 转义 HTML 特殊字符
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

      // 高亮 (word:weight) 格式 - 增加权重
      html = html.replace(
        /\(([^):]+)(?::([\d.]+))?\)/g,
        '<span class="prompt-weight-up">($1<span class="prompt-weight-value">:$2</span>)</span>',
      );

      // 高亮 [word:weight] 格式 - 减少权重
      html = html.replace(
        /\[([^]\[]+)(?::([\d.]+))?\]/g,
        '<span class="prompt-weight-down">[$1<span class="prompt-weight-value">:$2</span>]</span>',
      );

      // 高亮 BREAK 关键字
      html = html.replace(/\bBREAK\b/gi, '<span class="prompt-break">BREAK</span>');

      // 高亮 AND 关键字
      html = html.replace(/\bAND\b/gi, '<span class="prompt-and">AND</span>');

      // 将换行符转换为 <br>
      html = html.replace(/\n/g, '<br>');

      return html;
    };
    return highlightPrompt(value);
  }, [value]);

  /**
   * 同步滚动位置
   */
  const handleScroll = () => {
    if (textareaRef.current && highlightRef.current) {
      highlightRef.current.scrollTop = textareaRef.current.scrollTop;
      highlightRef.current.scrollLeft = textareaRef.current.scrollLeft;
    }
  };

  /**
   * 处理输入变化
   */
  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const newValue = e.target.value;
    onChange(newValue);

    // 检查是否需要显示建议
    checkForSuggestions(newValue);
  };

  /**
   * 检查并显示建议
   */
  const checkForSuggestions = (text: string) => {
    const cursorPos = textareaRef.current?.selectionStart || 0;
    const textBeforeCursor = text.slice(0, cursorPos);

    // 获取最后一个逗号或开头到光标位置的文本
    const lastCommaIndex = textBeforeCursor.lastIndexOf(',');
    const currentWord = textBeforeCursor.slice(lastCommaIndex + 1).trim();

    if (currentWord.length >= 2 && suggestions.length > 0) {
      const filtered = suggestions
        .filter((s) => s.toLowerCase().includes(currentWord.toLowerCase()))
        .slice(0, 5);

      if (filtered.length > 0) {
        setFilteredSuggestions(filtered);
        setShowSuggestions(true);

        // 计算建议框位置
        const textarea = textareaRef.current;
        if (textarea) {
          const rect = textarea.getBoundingClientRect();
          setSuggestionPosition({
            top: rect.bottom + window.scrollY,
            left: rect.left + window.scrollX,
          });
        }
        return;
      }
    }

    setShowSuggestions(false);
  };

  /**
   * 选择建议
   */
  const selectSuggestion = (suggestion: string) => {
    const textarea = textareaRef.current;
    if (!textarea) {return;}

    const cursorPos = textarea.selectionStart;
    const textBefore = value.slice(0, cursorPos);
    const textAfter = value.slice(cursorPos);

    // 找到最后一个逗号位置
    const lastCommaIndex = textBefore.lastIndexOf(',');
    const startPos = lastCommaIndex + 1;

    // 替换当前单词
    const newValue = value.slice(0, startPos) + suggestion + ', ' + textAfter.trimStart();
    onChange(newValue);
    setShowSuggestions(false);

    // 设置光标位置
    setTimeout(() => {
      textarea.focus();
      const newPos = startPos + suggestion.length + 2;
      textarea.setSelectionRange(newPos, newPos);
    }, 0);
  };

  /**
   * 处理键盘事件
   */
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (showSuggestions) {
      if (e.key === 'Escape') {
        setShowSuggestions(false);
      } else if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        if (filteredSuggestions.length > 0) {
          selectSuggestion(filteredSuggestions[0]);
        }
      }
    }
  };

  return (
    <div className="relative">
      <div className="relative">
        {/* 高亮背景层 */}
        <div
          ref={highlightRef}
          className="pointer-events-none absolute inset-0 overflow-auto whitespace-pre-wrap break-words p-3 font-mono text-base leading-relaxed"
          style={{
            fontFamily: 'monospace',
            fontSize: '1rem',
            lineHeight: '1.75',
          }}
          dangerouslySetInnerHTML={{ __html: highlightedHtml }}
        />

        {/* 实际输入的 textarea */}
        <TextArea
          ref={textareaRef}
          value={value}
          onChange={handleChange}
          onScroll={handleScroll}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          disabled={disabled}
          rows={4}
          className="relative resize-none bg-transparent text-gray-900 dark:text-gray-100 caret-black dark:caret-white"
          style={{
            fontFamily: 'monospace',
            fontSize: '1rem',
            lineHeight: '1.75',
          }}
        />
      </div>

      {/* 建议下拉框 */}
      {showSuggestions && (
        <div
          className="fixed z-50 max-h-60 overflow-auto rounded-lg border border-gray-200 bg-white shadow-lg dark:border-gray-700 dark:bg-gray-800"
          style={{
            top: suggestionPosition.top,
            left: suggestionPosition.left,
            minWidth: '200px',
          }}
        >
          {filteredSuggestions.map((suggestion, index) => (
            <button
              key={suggestion}
              className="w-full px-4 py-2 text-left first:rounded-t last:rounded-b hover:bg-gray-100 dark:hover:bg-gray-700"
              onClick={() => selectSuggestion(suggestion)}
            >
              <span className="text-gray-900 dark:text-gray-100">{suggestion}</span>
            </button>
          ))}
        </div>
      )}

      {/* 提示词历史 */}
      {history.length > 0 && (
        <div className="mt-2">
          <div className="mb-1 text-xs text-gray-500 dark:text-gray-400">最近使用:</div>
          <div className="flex flex-wrap gap-1">
            {history.slice(0, 5).map((prompt, index) => (
              <button
                key={index}
                className="rounded bg-gray-100 px-2 py-1 text-xs transition-colors hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700"
                onClick={() => onSelectHistory?.(prompt)}
                title={prompt}
              >
                {prompt.length > 50 ? prompt.slice(0, 50) + '...' : prompt}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 语法说明 */}
      <div className="mt-2 text-xs text-gray-500 dark:text-gray-400">
        <span className="mr-3 inline-block">(word:1.5) 增强</span>
        <span className="mr-3 inline-block">[word:0.5] 减弱</span>
        <span className="inline-block">BREAK 分隔</span>
      </div>

      {/* 样式定义 */}
      <style>{`
        .prompt-weight-up {
          color: #10b981;
          font-weight: bold;
        }
        .prompt-weight-down {
          color: #ef4444;
          font-weight: bold;
        }
        .prompt-weight-value {
          color: #6b7280;
          font-weight: normal;
        }
        .prompt-break {
          color: #8b5cf6;
          font-weight: bold;
          text-decoration: underline;
        }
        .prompt-and {
          color: #f59e0b;
          font-weight: bold;
        }
      `}</style>
    </div>
  );
};

export default PromptEditor;
