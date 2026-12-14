'use client'
import { useRef, useState, type RefObject } from 'react'
import { CodeXml, X } from 'lucide-react'
import { z } from 'zod'
import { origin } from '../lib/model'
import { message } from '../lib/client'

const name = z.string().min(1).max(100)
const control = z.object({
  id: name,
  label: name,
  value: z.union([z.boolean(), z.number().int()]).optional(),
  min: z.number().int().optional(),
  max: z.number().int().optional(),
  options: z
    .array(z.object({ id: name, label: name }))
    .min(1)
    .max(1500)
    .optional(),
  actions: z.array(name).min(1).max(4).optional(),
})
type Control = z.infer<typeof control>
type Command = { id: string; value?: boolean | number | string; action?: string }

function Field({ item, run }: { item: Control; run: (cmd: Command) => void }) {
  const { id, label, value, min, max, options, actions } = item
  const [selected, select] = useState('')
  if (typeof value === 'boolean')
    return (
      <label>
        <input type="checkbox" checked={value} onChange={(e) => run({ id, value: e.target.checked })} />{' '}
        {label}
      </label>
    )
  if (typeof value === 'number')
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault()
          run({ id, value: Number(new FormData(e.currentTarget).get('value')) })
        }}
      >
        <label>
          {label}
          <input
            key={value}
            type="number"
            name="value"
            required
            min={min ?? 0}
            max={max}
            defaultValue={value}
          />
        </label>
        <button className="secondary" aria-label={'Set ' + label}>
          Set
        </button>
      </form>
    )
  if (options)
    return (
      <details name="test-options">
        <summary>{label}</summary>
        <select aria-label={label} value={selected} onChange={(e) => select(e.target.value)}>
          {options.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </select>
        <div className="devActions">
          {(actions || ['Apply']).map((action) => (
            <button
              className="secondary"
              key={action}
              onClick={() =>
                run({ id, action, value: options.find((o) => o.id === selected)?.id ?? options[0].id })
              }
            >
              {action}
            </button>
          ))}
        </div>
      </details>
    )
  return (
    <button className="primary" onClick={() => run({ id })}>
      {label}
    </button>
  )
}

export default function DeveloperPanel({
  frame,
  src,
  reset,
}: {
  frame: RefObject<HTMLIFrameElement | null>
  src: string
  reset: (fresh: boolean) => Promise<void>
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [items, setItems] = useState<Control[]>([])
  const [busy, setBusy] = useState(false)
  const [feedback, report] = useState('')
  const [confirm, ask] = useState<boolean | null>(null)
  async function run(data?: Command) {
    setBusy(true)
    report('')
    try {
      const result = await new Promise<unknown>((resolve, reject) => {
        const { port1, port2 } = new MessageChannel()
        const timer = setTimeout(
          () => {
            port1.close()
            reject(Error('Game controls unavailable.'))
          },
          data ? 10000 : 2500,
        )
        port1.onmessage = (event) => {
          clearTimeout(timer)
          port1.close()
          resolve(event.data)
        }
        const token = new URLSearchParams(new URL(src).hash.slice(1)).get('token')
        frame.current?.contentWindow?.postMessage(
          { v: 1, method: 'developerControls', token, data },
          origin,
          [port2],
        )
      })
      const parsed = z.array(control).max(64).safeParse(result)
      if (!parsed.success) throw Error('Could not apply changes. Restart to reload the test save.')
      setItems(parsed.data)
      if (data) report('Test save updated')
    } catch (e) {
      report(message(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <button
        className="devIndicator"
        title="Developer Mode"
        aria-label="Developer Mode"
        aria-haspopup="dialog"
        onClick={() => {
          ask(null)
          dialog.current?.showModal()
          run()
        }}
      >
        <CodeXml /> <span>Developer Mode</span>
      </button>
      <dialog
        ref={dialog}
        aria-label="Developer controls"
        onClose={() => frame.current?.focus()}
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current?.close()
        }}
      >
        <div className="dialogBody devPanel">
          <button
            className="icon close"
            aria-label="Close controls"
            onClick={() => dialog.current?.close()}
          >
            <X />
          </button>
          <h2>Developer Mode</h2>
          <p role="status">{busy ? 'Working…' : feedback || 'Private test save · Rankings off'}</p>
          <fieldset disabled={busy}>
            {items.map((item) => (
              <Field key={item.id} item={item} run={run} />
            ))}
            <div className="devReset">
              {confirm === null ? (
                <>
                  <button onClick={() => ask(false)}>Reset test progress</button>
                  <button onClick={() => ask(true)}>Simulate new player</button>
                </>
              ) : (
                <>
                  <p>
                    Replace this game’s test save and restart{' '}
                    {confirm ? 'with the normal starting items' : 'with developer defaults'}?
                  </p>
                  <button onClick={() => ask(null)}>Cancel</button>
                  <button
                    className="secondary"
                    onClick={async () => {
                      setBusy(true)
                      try {
                        await reset(confirm)
                        dialog.current?.close()
                      } catch (e) {
                        report(message(e))
                      } finally {
                        setBusy(false)
                      }
                    }}
                  >
                    Reset and restart
                  </button>
                </>
              )}
            </div>
          </fieldset>
        </div>
      </dialog>
    </>
  )
}
