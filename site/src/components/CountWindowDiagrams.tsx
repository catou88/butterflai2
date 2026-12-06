import { useState } from "react";
import "../styles/count-windows.css";

// A short example lets the reader see every observation in a centered window.
const dailyCounts = [1, 2, 3, 4, 5];
const exampleDraws = [1, 4, 3];

export function RateWindowDiagram() {
  const [start, setStart] = useState(0);
  const windowCounts = dailyCounts.slice(start, start + 3);
  const rate = windowCounts.reduce((sum, count) => sum + count, 0) / windowCounts.length;
  return (
    <div className="window-demo">
      <p><strong>Example daily counts for one wing</strong></p>
      <div className="window-strip">
        {dailyCounts.map((n, i) => (
          <div className={i >= start && i < start + 3 ? "window-selected" : ""} key={i}>
            <small>Day {i + 1}</small><b>{n}</b><small>{n === 1 ? "group" : "groups"}</small>
          </div>
        ))}
      </div>
      <label className="window-select">Estimate the rate for{" "}
        <select value={start} onChange={event => setStart(Number(event.target.value))}>
          {[2, 3, 4].map(day => <option key={day} value={day - 2}>Day {day}</option>)}
        </select>
      </label>
      <div className="window-flow" aria-live="polite">
        <div><small>Observed groups</small><b>{windowCounts.join(" + ")} = {rate * 3}</b><span>in the selected 3 days</span></div>
        <div><small>Rate for day {start + 2}</small><b>{rate * 3} ÷ 3 = {rate}</b><span>groups per day</span></div>
        <div><small>One possible Poisson draw</small><b>{exampleDraws[start]} {exampleDraws[start] === 1 ? "group" : "groups"}</b><span>on simulated day {start + 2}</span></div>
      </div>
    </div>
  );
}

export function TwoYearFanoDiagram({ north, south }: { north: string; south: string }) {
  return (
    <div className="window-demo">
      <p><strong>Example counts for one wing</strong></p>
      <div className="window-strip">
        {[0, 3, 6].map((n, i) => <div className="window-selected" key={n}>
          <small>Window {i + 1}</small><b>{n} groups</b><small>730 days</small>
        </div>)}
        <div className="window-partial"><small>Remaining days</small><b>Partial window</b><small>Exclude from calculation</small></div>
      </div>
      <div className="window-flow">
        <div><small>Mean count</small><b>(0 + 3 + 6) ÷ 3 = 3</b></div>
        <div><small>Sample variance</small><b>(9 + 0 + 9) ÷ 2 = 9</b><span>Square each distance from the mean. Divide their sum by 3 − 1.</span></div>
        <div><small>Fano factor for this example</small><b>9 ÷ 3 = 3</b></div>
      </div>
      <p className="window-observed"><strong>Observed results at 730 days</strong><br />North: {north} · South: {south}</p>
    </div>
  );
}
