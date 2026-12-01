import { useState } from 'react'
import { normalizeWorkType } from '../workTypes'

export default function CustomWorkTypeDialog({ dialogRef, workTypes, onAdd }) {
  const [name, setName] = useState('')
  const [error, setError] = useState('')

  function submit(event) {
    event.preventDefault()
    const type = normalizeWorkType(name)
    if (!type) {
      setError('Enter a work type name.')
      return
    }
    if (workTypes.some((existing) => existing.toLowerCase() === type.toLowerCase())) {
      setError('This work type already exists. Select it from the list.')
      return
    }
    dialogRef.current.close()
    onAdd(type)
  }

  return (
    <dialog ref={dialogRef} className="fixed inset-0 m-auto h-fit w-[calc(100%-32px)] max-w-[400px] rounded-[10px] border-0 bg-surface p-6 text-ink backdrop:bg-black/60" aria-labelledby="custom-work-type-title"
      onClose={() => { setName(''); setError('') }}>
      <form onSubmit={submit} noValidate>
        <h2 id="custom-work-type-title">Add work type</h2>
        <label className="grid min-w-0 gap-1 font-semibold [&_:is(select,input,textarea)]:w-full [&_:is(select,input,textarea)]:min-w-0 [&_:is(select,input,textarea)]:font-normal my-4">
          Work type name
          <input required autoFocus value={name} aria-invalid={Boolean(error)}
            aria-describedby={error ? 'custom-work-type-error' : undefined}
            onChange={(event) => { setName(event.target.value); setError('') }} />
          {error && <span id="custom-work-type-error" className="text-[13px]/[18px] text-muted mt-1 block text-[#ffb4ac]" role="alert">{error}</span>}
        </label>
        <div className="flex flex-wrap items-center gap-3 mb-0 justify-end">
          <button type="button" onClick={() => dialogRef.current.close()}>Cancel</button>
          <button type="submit" className="inline-flex min-h-10 w-fit items-center rounded-[6px] border border-solid px-3 py-2 font-semibold no-underline narrow:min-h-11 border-transparent bg-action text-rail hover:bg-ink">Add work type</button>
        </div>
      </form>
    </dialog>
  )
}
