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
    <dialog ref={dialogRef} className="work-type-dialog" aria-labelledby="custom-work-type-title"
      onClose={() => { setName(''); setError('') }}>
      <form onSubmit={submit} noValidate>
        <h2 id="custom-work-type-title">Add work type</h2>
        <label className="field my-4">
          Work type name
          <input required autoFocus value={name} aria-invalid={Boolean(error)}
            aria-describedby={error ? 'custom-work-type-error' : undefined}
            onChange={(event) => { setName(event.target.value); setError('') }} />
          {error && <span id="custom-work-type-error" className="metadata text-[#ffb4ac]" role="alert">{error}</span>}
        </label>
        <div className="case-dialog-actions">
          <button type="button" onClick={() => dialogRef.current.close()}>Cancel</button>
          <button type="submit" className="primary-action">Add work type</button>
        </div>
      </form>
    </dialog>
  )
}
