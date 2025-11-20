const fs = require('fs');
const path = require('path');

const resultsDir = './benchmarks/results/final';
const files = fs.readdirSync(resultsDir).filter(f => f.endsWith('.json'));

const systemStats = {
  tcode: { tests: 0, p50: [], p95: [], p99: [], throughput: [] },
  redis: { tests: 0, p50: [], p95: [], p99: [], throughput: [] },
  elasticsearch: { tests: 0, p50: [], p95: [], p99: [], throughput: [] },
  sqlite: { tests: 0, p50: [], p95: [], p99: [], throughput: [] }
};

const concurrencyStats = {
  c1: { tcode: [], redis: [], elasticsearch: [], sqlite: [] },
  c8: { tcode: [], redis: [], elasticsearch: [], sqlite: [] },
  c32: { tcode: [], redis: [], elasticsearch: [], sqlite: [] },
  c128: { tcode: [], redis: [], elasticsearch: [], sqlite: [] }
};

files.forEach(file => {
  try {
    const data = JSON.parse(fs.readFileSync(path.join(resultsDir, file), 'utf8'));
    if (!data.summary || !data.summary.latency) return;

    const parts = file.split('_');
    const system = parts[0];
    const conc = parts[3];

    if (systemStats[system] && data.summary.latency.p50_ms !== undefined) {
      systemStats[system].tests++;
      systemStats[system].p50.push(data.summary.latency.p50_ms);
      systemStats[system].p95.push(data.summary.latency.p95_ms);
      systemStats[system].p99.push(data.summary.latency.p99_ms);
      systemStats[system].throughput.push(data.summary.throughput);

      if (concurrencyStats[conc] && concurrencyStats[conc][system]) {
        concurrencyStats[conc][system].push({
          p50: data.summary.latency.p50_ms,
          p95: data.summary.latency.p95_ms,
          p99: data.summary.latency.p99_ms,
          throughput: data.summary.throughput
        });
      }
    }
  } catch (e) {}
});

const avg = arr => arr.reduce((a,b) => a+b, 0) / arr.length;

console.log('\n=== SYSTEM AVERAGES (ALL TESTS) ===\n');
Object.keys(systemStats).forEach(sys => {
  const stats = systemStats[sys];
  if (stats.tests > 0) {
    console.log(`${sys.toUpperCase()}:`);
    console.log(`  Tests: ${stats.tests}`);
    console.log(`  Avg P50: ${avg(stats.p50).toFixed(3)}ms`);
    console.log(`  Avg P95: ${avg(stats.p95).toFixed(3)}ms`);
    console.log(`  Avg P99: ${avg(stats.p99).toFixed(3)}ms`);
    console.log(`  Avg Throughput: ${avg(stats.throughput).toFixed(1)} ops/sec`);
    console.log();
  }
});

console.log('\n=== PERFORMANCE BY CONCURRENCY LEVEL ===\n');
['c1', 'c8', 'c32', 'c128'].forEach(conc => {
  console.log(`${conc.toUpperCase()} (${conc.substring(1)} concurrent):`);
  const rankings = [];

  Object.keys(concurrencyStats[conc]).forEach(sys => {
    const tests = concurrencyStats[conc][sys];
    if (tests.length > 0) {
      const avgP50 = avg(tests.map(t => t.p50));
      const avgP99 = avg(tests.map(t => t.p99));
      const avgThroughput = avg(tests.map(t => t.throughput));
      rankings.push({ system: sys, p50: avgP50, p99: avgP99, throughput: avgThroughput, tests: tests.length });
    }
  });

  rankings.sort((a, b) => a.p50 - b.p50);

  rankings.forEach((r, idx) => {
    console.log(`  ${idx+1}. ${r.system.toUpperCase()}: P50=${r.p50.toFixed(3)}ms, P99=${r.p99.toFixed(3)}ms, Throughput=${r.throughput.toFixed(1)} ops/sec (${r.tests} tests)`);
  });
  console.log();
});
