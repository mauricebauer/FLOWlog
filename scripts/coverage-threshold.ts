// Fails when line coverage in an LCOV report is below the given percentage.
const [lcovPath, minimumArg] = Deno.args;
const minimum = Number(minimumArg);

if (!lcovPath || !Number.isFinite(minimum)) {
  console.error(
    "Usage: coverage-threshold.ts <lcov-file> <minimum-line-percent>",
  );
  Deno.exit(2);
}

let linesFound = 0;
let linesHit = 0;
for (const line of (await Deno.readTextFile(lcovPath)).split("\n")) {
  if (line.startsWith("LF:")) linesFound += Number(line.slice(3));
  if (line.startsWith("LH:")) linesHit += Number(line.slice(3));
}

// With no instrumented lines there is nothing to prove covered, so the gate fails.
const percent = linesFound === 0 ? 0 : (linesHit / linesFound) * 100;
const counts = `${linesHit}/${linesFound}`;
const summary = `Line coverage ${
  percent.toFixed(2)
}% (${counts}), minimum ${minimum}%`;

if (percent < minimum) {
  console.error(`FAIL: ${summary}`);
  Deno.exit(1);
}
console.log(`OK: ${summary}`);
