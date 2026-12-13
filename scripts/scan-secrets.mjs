import { spawnSync, execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash } from "node:crypto";
// Do not persist or print unredacted scanner output.
const dir = mkdtempSync(join(tmpdir(), "buzz-secrets-"));
try {
  const report = join(dir, "report.json");
  const scan = spawnSync(
    "gitleaks",
    [
      "git",
      ".",
      "--log-opts=--all",
      "--redact=100",
      "--report-format=json",
      `--report-path=${report}`,
    ],
    { encoding: "utf8" },
  );
  if (![0, 1].includes(scan.status))
    throw new Error(
      `Gitleaks could not complete (exit ${scan.status}); ${scan.error?.message ?? "check installation"}`,
    );
  const findings = JSON.parse(readFileSync(report, "utf8"));
  let verifiedDigests = 0;
  const digests = new Map();
  function isVerifiedFileDigest(f) {
    // These are hash inventories, not credential stores. Every dismissed value
    // must independently equal SHA-256 of an actual reachable Git file version.
    const manifests = [
      "marketing-video/source-baseline.json",
      "docs/evolution/phase-0.0/evidence/protected-before.json",
      "docs/evolution/phase-0.0/evidence/protected-after.json",
      "docs/evolution/phase-0.1/evidence/scope-before.json",
    ];
    if (
      !manifests.includes(f.File) ||
      f.RuleID !== "generic-api-key" ||
      f.StartLine !== f.EndLine
    )
      return false;
    const source = execFileSync("git", ["show", `${f.Commit}:${f.File}`], {
      encoding: "utf8",
    });
    const line = source.split("\n")[f.StartLine - 1];
    const match = /^\s*"([a-zA-Z0-9_./-]+)":\s*"([a-f0-9]{64})",?\s*$/.exec(
      line,
    );
    if (!match || match[1].startsWith("-") || match[1].includes(".."))
      return false;
    const [, path, expected] = match;
    const key = `${path}:${expected}`;
    if (!digests.has(key)) {
      const revisions = [
        f.Commit,
        ...execFileSync("git", ["log", "--all", "--format=%H", "--", path], {
          encoding: "utf8",
        })
          .trim()
          .split("\n"),
      ];
      digests.set(
        key,
        revisions.some((commit) => {
          try {
            const bytes = execFileSync("git", ["show", `${commit}:${path}`], {
              maxBuffer: 64 * 1024 * 1024,
              stdio: ["ignore", "pipe", "ignore"],
            });
            return (
              createHash("sha256").update(bytes).digest("hex") === expected
            );
          } catch {
            return false;
          }
        }),
      );
    }
    return digests.get(key);
  }
  const remaining = findings.filter((f) => {
    if (isVerifiedFileDigest(f)) {
      verifiedDigests++;
      return false;
    }
    if (
      f.File !== "marketing-video/licenses/mixkit-catalog.html" ||
      f.RuleID !== "generic-api-key" ||
      f.StartLine !== 50 ||
      f.EndLine !== 50
    )
      return true;
    const blob = execFileSync("git", ["rev-parse", `${f.Commit}:${f.File}`], {
      encoding: "utf8",
    }).trim();
    // Exact previously verified public Rollbar browser-token blob and location only.
    return blob !== "c95d9ddcde172e5c0560adc42535bd0768e9ad66";
  });
  console.log(
    `Gitleaks: ${findings.length} findings; ${verifiedDigests} independently verified file digests; ${findings.length - remaining.length - verifiedDigests} exact historical public-token exceptions; ${remaining.length} unresolved.`,
  );
  for (const f of remaining)
    console.error(`${f.RuleID}: ${f.File}:${f.StartLine} (${f.Commit})`);
  process.exitCode = remaining.length ? 1 : 0;
} finally {
  rmSync(dir, { recursive: true, force: true });
}
