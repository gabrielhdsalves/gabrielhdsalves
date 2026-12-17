import assert from "node:assert/strict";
import test from "node:test";
import {
  aggregateLanguages,
  buildYearlyContributionsQuery,
  escapeXml,
  formatNumber,
  formatUtcTimestamp,
  renderTerminalSvg,
  sumYearlyContributions,
} from "../scripts/generate-profile.mjs";

test("escapeXml escapa todas as entidades reservadas de XML", () => {
  assert.equal(
    escapeXml(`A & B <tag attr="x" alt='y'>`),
    "A &amp; B &lt;tag attr=&quot;x&quot; alt=&apos;y&apos;&gt;"
  );
  assert.equal(escapeXml(null), "");
  assert.equal(escapeXml(undefined), "");
});

test("formatNumber formata inteiros e protege contra valores inválidos", () => {
  assert.equal(formatNumber(12), "12");
  assert.equal(formatNumber(1250), "1.250");
  assert.equal(formatNumber(-5), "0");
  assert.equal(formatNumber(Number.NaN), "0");
});

test("formatUtcTimestamp formata datas em UTC de forma determinística", () => {
  const fixedDate = new Date("2026-12-17T21:05:00.000Z");
  assert.equal(formatUtcTimestamp(fixedDate), "17/12/2026 21:05 UTC");
});

test("aggregateLanguages ordena, filtra markup e agrupa excedentes em Outros", () => {
  const result = aggregateLanguages({
    TypeScript: 5000,
    Python: 2500,
    C: 1500,
    "C#": 600,
    Lua: 250,
    Shell: 150,
    HTML: 99999,
    CSS: 88888,
  });

  assert.equal(result.length, 5);
  assert.deepEqual(
    result.map((item) => item.name),
    ["TypeScript", "Python", "C", "C#", "Outros"]
  );
  assert.equal(result[0].percent, 50);
  assert.equal(result[4].percent, 4);

  const totalPercent = result.reduce((sum, item) => sum + item.percent, 0);
  assert.ok(totalPercent >= 99.5 && totalPercent <= 100.5, `Soma inesperada: ${totalPercent}`);
});

test("aggregateLanguages retorna fallback seguro quando não há bytes", () => {
  const result = aggregateLanguages({});
  assert.equal(result.length, 1);
  assert.equal(result[0].name, "TypeScript");
  assert.equal(result[0].percent, 100);
});

test("renderTerminalSvg gera SVGs válidos para temas dark e light sem undefined/NaN", () => {
  const mockStats = {
    publicRepos: 12,
    totalStars: 5,
    totalContributions: 342,
    contributionsLabel: "CONTRIBUIÇÕES",
    languageCount: 7,
    languages: aggregateLanguages({
      TypeScript: 6000,
      C: 2000,
      Python: 1500,
      "C#": 500,
    }),
    updatedAt: new Date("2026-12-17T18:30:00.000Z"),
  };

  for (const theme of ["dark", "light"]) {
    const svg = renderTerminalSvg(theme, mockStats);
    assert.ok(svg.startsWith("<svg "), `SVG ${theme} deve iniciar com <svg`);
    assert.ok(svg.trimEnd().endsWith("</svg>"), `SVG ${theme} deve terminar com </svg>`);
    assert.ok(svg.includes("Bacharel em Ciência da Computação — UNIFEI"));
    assert.ok(svg.includes("Docker"));
    assert.ok(svg.includes("Burp Suite"));
    assert.ok(svg.includes("Wireshark"));
    assert.ok(svg.includes("Unity, C#"));
    assert.ok(svg.includes("342"));
    assert.ok(svg.includes("TypeScript 60.0%"));
    assert.ok(svg.includes("17/12/2026 18:30 UTC"));
    assert.ok(!svg.includes("undefined"), `SVG ${theme} não pode conter 'undefined'`);
    assert.ok(!svg.includes("NaN"), `SVG ${theme} não pode conter 'NaN'`);
  }
});

test("renderTerminalSvg rejeita tema desconhecido", () => {
  assert.throws(
    () =>
      renderTerminalSvg("solarized", {
        publicRepos: 1,
        totalStars: 0,
        totalContributions: 1,
        languageCount: 1,
        languages: [],
        updatedAt: new Date(),
      }),
    /Unsupported theme/
  );
});

test("buildYearlyContributionsQuery gera aliases válidos e ignora anos inválidos/duplicados", () => {
  const query = buildYearlyContributionsQuery([2024, 2026, 2024, 1999, "2025", Number.NaN]);
  assert.ok(query.includes('y2026: contributionsCollection(from: "2026-01-01T00:00:00Z", to: "2026-12-31T23:59:59Z")'));
  assert.ok(query.includes('y2024: contributionsCollection(from: "2024-01-01T00:00:00Z", to: "2024-12-31T23:59:59Z")'));
  assert.ok(!query.includes("y1999"));
  assert.ok(!query.includes("y2025"));
});

test("sumYearlyContributions soma todos os anos corretamente e tolera nós ausentes", () => {
  const mockUserNode = {
    y2026: { contributionCalendar: { totalContributions: 120 } },
    y2025: { contributionCalendar: { totalContributions: 215 } },
    y2024: { contributionCalendar: { totalContributions: 80 } },
  };

  assert.equal(sumYearlyContributions(mockUserNode, [2026, 2025, 2024, 2023, 2026]), 415);
  assert.equal(sumYearlyContributions(null, [2026]), 0);
});
