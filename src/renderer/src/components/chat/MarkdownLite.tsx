import { useEffect, useRef, useState, type JSX } from 'react'
import { parseMarkdown, type MarkdownBlock } from '@renderer/lib/markdown'
import { useToastStore } from '@renderer/stores/toastStore'
import '@renderer/styles/markdown.css'

const COPY_RESET_MS = 1500

function CodeBlock({ lang, text }: { lang: string | null; text: string }): JSX.Element {
  const [copied, setCopied] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current)
    }
  }, [])

  async function handleCopy(): Promise<void> {
    try {
      await window.nunu.system.copyText(text)
    } catch {
      useToastStore.getState().push({ title: 'Could not copy code.', tone: 'error' })
      return
    }
    setCopied(true)
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => setCopied(false), COPY_RESET_MS)
  }

  return (
    <div className="markdown__code">
      <div className="markdown__code-head">
        <span className="markdown__code-lang">{lang ?? 'code'}</span>
        <button type="button" className="markdown__copy" onClick={() => void handleCopy()}>
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre>
        <code>{text}</code>
      </pre>
    </div>
  )
}

function renderBlock(block: MarkdownBlock, key: string): JSX.Element {
  switch (block.type) {
    case 'paragraph':
      return (
        <p key={key} className="markdown__paragraph">
          {block.text}
        </p>
      )
    case 'heading': {
      const className = 'markdown__heading'
      if (block.level === 1) return <h1 key={key} className={className}>{block.text}</h1>
      if (block.level === 2) return <h2 key={key} className={className}>{block.text}</h2>
      return <h3 key={key} className={className}>{block.text}</h3>
    }
    case 'code':
      return <CodeBlock key={key} lang={block.lang} text={block.text} />
    case 'ul':
      return (
        <ul key={key} className="markdown__list">
          {block.items.map((item, index) => (
            <li key={`${key}-${index}`}>{item}</li>
          ))}
        </ul>
      )
    case 'ol':
      return (
        <ol key={key} className="markdown__list">
          {block.items.map((item, index) => (
            <li key={`${key}-${index}`}>{item}</li>
          ))}
        </ol>
      )
  }
}

export function MarkdownLite({ text }: { text: string }): JSX.Element {
  return (
    <div className="markdown">
      {parseMarkdown(text).map((block, index) => renderBlock(block, `${block.type}-${index}`))}
    </div>
  )
}
