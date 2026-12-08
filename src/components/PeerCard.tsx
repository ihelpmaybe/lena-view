import type { ReactNode } from "react";

type Props = {
  title: string;
  status?: string;
  line: string;
  details?: ReactNode;
  className?: string;
};

/** Compact rail card: title + status + one line; optional collapsed details. */
export function PeerCard({ title, status, line, details, className = "" }: Props) {
  return (
    <article className={`peer-card${className ? ` ${className}` : ""}`}>
      <header className="peer-card-head">
        <strong className="peer-card-title">{title}</strong>
        {status ? <span className="peer-card-status">{status}</span> : null}
      </header>
      <p className="peer-card-line">{line}</p>
      {details ? (
        <details className="peer-card-details">
          <summary>Details</summary>
          <div className="peer-card-detail-body">{details}</div>
        </details>
      ) : null}
    </article>
  );
}