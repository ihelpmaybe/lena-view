import { CALENDAR } from "../../data/markets";

/** Honest local stub — sample macro calendar rows. */
export function CalendarPanel() {
  return (
    <div>
      <p className="stub-banner" role="note">
        Local stub calendar — sample events only. Not a live economic calendar.
      </p>
      <table className="cal-table">
        <thead>
          <tr>
            <th scope="col">Time</th>
            <th scope="col" aria-label="Impact">Imp</th>
            <th scope="col">Event</th>
            <th scope="col">Actual</th>
            <th scope="col">Fcst</th>
          </tr>
        </thead>
        <tbody>
          {!CALENDAR.length && (
            <tr>
              <td colSpan={5} style={{ color: "var(--lena-muted)" }}>
                No scheduled events.
              </td>
            </tr>
          )}
          {CALENDAR.map((c, idx) => (
            <tr key={`${c.time}-${c.event}-${idx}`}>
              <td>{c.time}</td>
              <td>
                <span className={`impact ${c.impact}`} title={c.impact} aria-label={`${c.impact} impact`} />
              </td>
              <td>{c.event}</td>
              <td>{c.actual}</td>
              <td>{c.forecast}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
