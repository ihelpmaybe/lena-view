import { PeerCard } from "../PeerCard";

/** Honest local stub — demo idea cards, not social/research SaaS. */
export function IdeasPanel() {
  return (
    <div className="idea-list peer-grid">
      <p className="stub-banner" role="note">
        Local stub ideas — demo cards only. Not financial advice · no social feed.
      </p>
      <PeerCard
        className="idea-item"
        title="BTCUSD · Long"
        status="4H"
        line="Higher-low hold above prior range; fib 0.618 support reaction."
        details="Demo idea card — not financial advice."
      />
      <PeerCard
        className="idea-item"
        title="EURUSD · Short"
        status="1H"
        line="Failed break of local high; targeting prior day mid."
        details="Demo idea card — not financial advice."
      />
      <PeerCard
        className="idea-item"
        title="NVDA · Neutral"
        status="1D"
        line="Coiling under supply; wait for volume expansion."
        details="Demo idea card — not financial advice."
      />
    </div>
  );
}
