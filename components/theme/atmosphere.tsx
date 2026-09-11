/**
 * Two stacked light layers, one per appearance. Only opacity changes, which the
 * browser can compositely animate — so switching appearance is smooth and costs
 * two elements rather than the whole DOM.
 *
 * Purely decorative: fixed, pointer-events-none, below all content.
 */
export function Atmosphere() {
  return (
    <div aria-hidden="true" className="ruya-atmosphere-container">
      <div className="ruya-atmosphere" data-atmosphere="light" />
      <div className="ruya-atmosphere" data-atmosphere="dark" />
    </div>
  );
}
