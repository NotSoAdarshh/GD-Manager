export default function TextField({ label, value, onChange, ...attributes }) {
  return <label className="field">{label}<input {...attributes} value={value} onChange={(event) => onChange(event.target.value)} /></label>
}
