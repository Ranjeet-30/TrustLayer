function processing(on, fraction) {
  const track = $("meter");
  track.hidden = !on;
  $("work").classList.toggle("processing", on);
  track.classList.toggle("measured", Number.isFinite(fraction));
  track.style.setProperty("--portion", fraction ?? 0);
}
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
function drawPlot(frames) {
  const plot = $("plot");
  plot.hidden = frames.length < 2;
  if (plot.hidden) return;
  const points = frames.map((f, i) => [
    (i * 400) / (frames.length - 1),
    100 - f.ai,
  ]);
  const path = "M" + points.map((pair) => pair.join(",")).join(" L");
  plot.innerHTML =
    '<b>Local frame scores · Artificial + Deepfake</b><svg viewBox="0 -5 400 110" preserveAspectRatio="none" role="img" aria-label="Combined class scores from zero to one hundred percent"><defs><linearGradient id="fade" x2="0" y2="1"><stop stop-color="#487eff" stop-opacity=".48"/><stop offset="1" stop-color="#487eff" stop-opacity=".02"/></linearGradient></defs><path d="M0 0H400 M0 50H400 M0 100H400" stroke="#ffffff20" stroke-dasharray="3 4"/><path d="' +
    path +
    ' L400 100H0Z" fill="url(#fade)" stroke="none"/><path d="' +
    path +
    '" stroke="#255ce0" vector-effect="non-scaling-stroke"/>' +
    points
      .map(
        ([x, y]) =>
          '<circle cx="' +
          x +
          '" cy="' +
          y +
          '" r="3" fill="#265fec" stroke="none"/>',
      )
      .join("") +
    "</svg>";
}
