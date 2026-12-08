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
            <th>Time</th>
            <th></th>
            <th>Event</th>
            <th>Actual</th>
            <th>Fcst</th>
          </tr>
        </thead>
        <tbody>
          {CALENDAR.map((c) => (
            <tr key={c.time + c.event}>
              <td>{c.time}</td>
              <td>
                <span className={`impact ${c.impact}`} title={c.impact} />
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
