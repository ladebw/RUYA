/**
 * Four stacked light layers, one per atmosphere. Only opacity changes, which
 * the browser can compositely animate — so switching atmosphere is smooth and
 * costs four elements rather than the whole DOM.
 *
 * Purely decorative: fixed, pointer-events-none, below all content.
 */
export function Atmosphere() {
  return (
    <div aria-hidden="true" className="ruya-atmosphere-container">
      <div className="ruya-atmosphere" data-atmosphere="dawn" />
      <div className="ruya-atmosphere" data-atmosphere="day" />
      <div className="ruya-atmosphere" data-atmosphere="dusk" />
      <div className="ruya-atmosphere" data-atmosphere="night" />
    </div>
  );
}
