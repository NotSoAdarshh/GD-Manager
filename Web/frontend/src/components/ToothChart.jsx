import TextField from './TextField'

const quadrants = [
  ['upperRight', 'Upper right'],
  ['upperLeft', 'Upper left'],
  ['lowerRight', 'Lower right'],
  ['lowerLeft', 'Lower left'],
]

export default function ToothChart({ values, onChange, compact = false }) {
  if (!onChange && !quadrants.some(([key]) => values?.[key])) return null

  return (
    <fieldset className="m-0 min-w-0 max-w-[400px] border-0 p-0 [&_legend]:px-0 [&_legend]:font-semibold">
      <legend className={compact ? "sr-only" : undefined}>Tooth numbers</legend>
      {!compact && <p className="mt-1 mb-2 block text-[13px]/[18px] text-muted">Right and left are the patient’s sides.</p>}
      <div className="grid grid-cols-2">
        {quadrants.map(([key, label]) => (
          <div className={`min-w-0 border-solid border-control-border wrap-anywhere odd:border-r [&:nth-child(-n+2)]:border-b ${compact ? "px-1 py-0.5" : "p-2"}`} key={key}>
            {onChange ? (
              <TextField label={label} value={values[key] ?? ''}
                onChange={(value) => onChange({ ...values, [key]: value })} />
            ) : (
              <div><span className={`text-[13px]/[18px] text-muted block ${compact ? "m-0" : "mt-1 mb-2"}`}>{label}</span><span>{values[key] || '—'}</span></div>
            )}
          </div>
        ))}
      </div>
    </fieldset>
  )
}
