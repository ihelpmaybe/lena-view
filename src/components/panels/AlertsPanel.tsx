type Props = { symbol: string };

export function AlertsPanel({ symbol }: Props) {
  return (
    <div className="alert-list">
      <div className="alert-item">
        <div className="meta">Price crosses · {symbol}</div>
        <div>Alert when price crosses above last close</div>
      </div>
      <div className="alert-item">
        <div className="meta">Drawing · Trend Line</div>
        <div>Alert on channel breakout (inactive)</div>
      </div>
      <div className="alert-item">
        <div className="meta">Indicator · RSI</div>
        <div>RSI(14) crosses above 70</div>
      </div>
      <div style={{ padding: 12 }}>
        <button type="button" className="hdr-btn primary" style={{ width: "100%" }}>
          Create alert
        </button>
      </div>
    </div>
  );
}
