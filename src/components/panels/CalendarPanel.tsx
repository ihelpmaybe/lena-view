import { CALENDAR } from "../../data/markets";

export function CalendarPanel() {
  return (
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
  );
}
