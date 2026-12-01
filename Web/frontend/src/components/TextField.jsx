export default function TextField({ label, value, onChange, ...attributes }) {
  return <label className="grid min-w-0 gap-1 font-semibold [&_:is(select,input,textarea)]:w-full [&_:is(select,input,textarea)]:min-w-0 [&_:is(select,input,textarea)]:font-normal">{label}<input {...attributes} value={value} onChange={(event) => onChange(event.target.value)} /></label>
}
