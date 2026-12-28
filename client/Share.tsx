import { Check, Link2 } from 'lucide-react'
import { useState, useEffect } from 'react'

export function Share({ url }: { url: string }) {
  const [status, setStatus] = useState<'ready' | 'copied' | 'manual'>('ready')
  useEffect(() => {
    if (status !== 'copied') return
    const id = setTimeout(() => setStatus('ready'), 2000)
    return () => clearTimeout(id)
  }, [status])
  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setStatus('copied')
    } catch {
      setStatus('manual')
    }
  }
  return (
    <div className="share">
      <button className="control" aria-label="Copy view link" title="Copy view link" onClick={copy}>
        {status === 'copied' ? <Check size={16} /> : <Link2 size={16} />}
        <span>Copy link</span>
      </button>
      {status === 'copied' && <div role="status">View link copied</div>}
      {status === 'manual' && (
        <div>
          <label>
            Copy this view link
            <input
              autoFocus
              readOnly
              value={url}
              onFocus={(e) => e.target.select()}
              onBlur={() => setStatus('ready')}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setStatus('ready')
              }}
            />
          </label>
        </div>
      )}
    </div>
  )
}
