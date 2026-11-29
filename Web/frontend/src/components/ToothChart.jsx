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
    <fieldset className={compact ? "tooth-chart tooth-chart--compact" : "tooth-chart"}>
      <legend className={compact ? "sr-only" : undefined}>Tooth numbers</legend>
      {!compact && <p className="metadata">Right and left are the patient’s sides.</p>}
      <div className="tooth-quadrants">
        {quadrants.map(([key, label]) => (
          <div className="tooth-quadrant" key={key}>
            {onChange ? (
              <TextField label={label} value={values[key] ?? ''}
                onChange={(value) => onChange({ ...values, [key]: value })} />
            ) : (
              <div><span className="metadata">{label}</span><span>{values[key] || '—'}</span></div>
            )}
          </div>
        ))}
      </div>
    </fieldset>
  )
}
