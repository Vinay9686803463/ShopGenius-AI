export default function LoadingState({ message = 'Please wait, loading...' }) {
  return <div className="section-loading" role="status" aria-live="polite"><span className="section-spinner" aria-hidden="true" /><span>{message}</span></div>
}