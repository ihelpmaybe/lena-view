import { useModalDialog } from "../hooks/useModalDialog";

type Props = { onClose: () => void };

export function AboutModal({ onClose }: Props) {
  const { backdropProps, dialogProps } = useModalDialog(onClose);

  return (
    <div className="backdrop" {...backdropProps}>
      <div
        className="modal"
        style={{ width: 520 }}
        aria-labelledby="about-modal-title"
        {...dialogProps}
      >
        <div className="modal-head">
          <span id="about-modal-title">About Lena View</span>
          <button type="button" className="hdr-btn" aria-label="Close" onClick={onClose}>
            ✕
          </button>
        </div>
        <div className="modal-body about-body">
          <p>
            <strong>Lena View</strong> is a <strong>local chart front-end</strong>{" "}
            (MIT). Chart tools + data on your machine. No accounts, no broker
            backend, no “platform” business model.
          </p>
          <p>
            Not affiliated with TradingView, Inc. Candles use{" "}
            <a
              href="https://www.tradingview.com/lightweight-charts/"
              target="_blank"
              rel="noopener noreferrer"
            >
              TradingView Lightweight Charts™
            </a>{" "}
            (Apache-2.0) — attribution stays on the chart. See{" "}
            <code>NOTICE</code>.
          </p>
          <p>
            Goal: useful drawing/indicator/timeframe tooling and whatever feeds
            you wire in. Not a clone of their social/cloud/broker stack.
          </p>
          <button type="button" className="hdr-btn primary" onClick={onClose}>
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
