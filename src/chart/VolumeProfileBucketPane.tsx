import type { ProfileBin } from "../lib/volumeProfile";

type Props = {
  bins: ProfileBin[];
  visible: boolean;
  title?: string;
};

/** Fixed-range VP: horizontal bucket histogram in a slim pane below the chart. */
export function VolumeProfileBucketPane({ bins, visible, title = "Fixed range VP" }: Props) {
  if (!visible || !bins.length) return null;
  const maxVol = Math.max(...bins.map((b) => b.volume), 1);

  return (
    <div className="vp-bucket-pane" aria-hidden>
      <div className="vp-bucket-head">{title}</div>
      <div className="vp-bucket-rows">
        {bins.map((bin, i) => {
          const pct = maxVol > 0 ? (bin.volume / maxVol) * 100 : 0;
          if (!(bin.volume > 0)) return null;
          return (
            <div key={i} className="vp-bucket-row">
              <span className="vp-bucket-price">{bin.priceMid.toFixed(2)}</span>
              <span className="vp-bucket-bar-wrap">
                <span className="vp-bucket-bar" style={{ width: `${Math.max(2, pct)}%` }} />
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}