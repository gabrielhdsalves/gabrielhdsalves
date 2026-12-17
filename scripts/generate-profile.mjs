/**
 * Gerador dinâmico dos cards SVG (Dark & Light) estilo Terminal / Neofetch
 * para o perfil GitHub de @gabrielhdsalves.
 *
 * Arquitetura:
 * - Zero dependências externas (usa apenas APIs nativas do Node.js >= 20).
 * - Coleta telemetria real da API GraphQL do GitHub (quando GITHUB_TOKEN está disponível,
 *   como no GitHub Actions) com fallback automático para a REST API pública localmente.
 * - Exporta funções puras para permitir testes unitários determinísticos via `node --test`.
 */

import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const CONFIG = {
  username: "gabrielhdsalves",
  displayHandle: "gabrielhdsalves@github",
  windowTitle: "gabriel@unifei: ~/profile — zsh",
  promptUser: "gabriel@unifei",
  promptCommand: "neofetch --dev --live",
  profileSpecs: [
    { key: "Formação", value: "Bacharel em Ciência da Computação — UNIFEI" },
    { key: "Atuação", value: "Desenvolvimento Full-Stack, Mobile & AppSec" },
    { key: "Linguagens", value: "TypeScript, JavaScript, C, C#, Python, Lua" },
    { key: "Web/Mobile", value: "React, Next.js, React Native, Node.js, Tailwind" },
    { key: "Dados/Infra", value: "PostgreSQL, MySQL, Docker, Git, GitHub Actions" },
    { key: "Segurança", value: "Kali Linux, Burp Suite, Wireshark, CTFs" },
    { key: "Game Dev", value: "Unity, C#" },
  ],
  maxLanguages: 5,
  excludedLanguages: new Set(["HTML", "CSS", "SCSS"]),
};

/**
 * Paleta oficial (GitHub Linguist) com ajustes de contraste para fundos escuros e claros.
 */
export const LANGUAGE_COLORS = {
  TypeScript: "#3178c6",
  JavaScript: "#f1e05a",
  Python: "#3572A5",
  C: "#5c6bc0",
  "C++": "#f34b7d",
  "C#": "#178600",
  Lua: "#2c6fe8",
  Shell: "#89e051",
  ShaderLab: "#8b5cf6",
  HLSL: "#a855f7",
  Lex: "#d97706",
  Dockerfile: "#384d54",
  Outros: "#8b949e",
};

/**
 * Temas calibrados para se integrarem nativamente ao GitHub Dark e GitHub Light.
 */
export const THEMES = {
  dark: {
    bg: "#0d1117",
    surface: "#161b22",
    cardBg: "#161b22",
    border: "#30363d",
    divider: "#21262d",
    text: "#e6edf3",
    muted: "#8b949e",
    accent: "#58a6ff",
    accentSecondary: "#3fb950",
    accentWarm: "#d2a8ff",
    promptHost: "#3fb950",
    promptPath: "#58a6ff",
    asciiPrimary: "#58a6ff",
    asciiAccent: "#3fb950",
    asciiMuted: "#6e7681",
    barBg: "#21262d",
    swatches: [
      "#30363d",
      "#f85149",
      "#3fb950",
      "#d29922",
      "#58a6ff",
      "#bc8cff",
      "#39c5cf",
      "#e6edf3",
    ],
  },
  light: {
    bg: "#ffffff",
    surface: "#f6f8fa",
    cardBg: "#f6f8fa",
    border: "#d0d7de",
    divider: "#d8dee4",
    text: "#1f2328",
    muted: "#59636e",
    accent: "#0969da",
    accentSecondary: "#1a7f37",
    accentWarm: "#8250df",
    promptHost: "#1a7f37",
    promptPath: "#0969da",
    asciiPrimary: "#0969da",
    asciiAccent: "#1a7f37",
    asciiMuted: "#6e7781",
    barBg: "#eaeef2",
    swatches: [
      "#24292f",
      "#cf222e",
      "#1a7f37",
      "#9a6700",
      "#0969da",
      "#8250df",
      "#1b7c83",
      "#6e7781",
    ],
  },
};

const ASCII_ART = [
  { text: "   _______________________", tone: "primary" },
  { text: "  /  ___________________  \\", tone: "primary" },
  { text: " |  |  o o o     tty0   |  |", tone: "muted" },
  { text: " |  |-------------------|  |", tone: "primary" },
  { text: " |  | $ whoami          |  |", tone: "accent" },
  { text: " |  | > gabriel.alves   |  |", tone: "text" },
  { text: " |  | $ status --edu    |  |", tone: "accent" },
  { text: " |  | > B.Sc. CS UNIFEI |  |", tone: "text" },
  { text: " |  | $ focus --all     |  |", tone: "accent" },
  { text: " |  | > fullstack / sec |  |", tone: "text" },
  { text: " |  | $ _               |  |", tone: "accent" },
  { text: " |  |___________________|  |", tone: "primary" },
  { text: "  \\_______________________/", tone: "primary" },
  { text: "       \\______|______/", tone: "muted" },
  { text: "          /_______\\", tone: "muted" },
];

/**
 * Escapa caracteres reservados do XML para garantir que o SVG seja sempre bem formado.
 * @param {unknown} value
 * @returns {string}
 */
export function escapeXml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

/**
 * Formata inteiros no padrão pt-BR (ex.: 1240 -> "1.240").
 * @param {number} value
 * @returns {string}
 */
export function formatNumber(value) {
  const num = Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
  return new Intl.NumberFormat("pt-BR").format(num);
}

/**
 * Formata timestamp UTC em formato legível pt-BR ("DD/MM/AAAA HH:MM UTC").
 * @param {Date} date
 * @returns {string}
 */
export function formatUtcTimestamp(date) {
  const safeDate = date instanceof Date && !Number.isNaN(date.getTime()) ? date : new Date();
  const dd = String(safeDate.getUTCDate()).padStart(2, "0");
  const mm = String(safeDate.getUTCMonth() + 1).padStart(2, "0");
  const yyyy = safeDate.getUTCFullYear();
  const hh = String(safeDate.getUTCHours()).padStart(2, "0");
  const min = String(safeDate.getUTCMinutes()).padStart(2, "0");
  return `${dd}/${mm}/${yyyy} ${hh}:${min} UTC`;
}

/**
 * Agrega bytes por linguagem e devolve top N + bucket "Outros" com percentuais somando ~100%.
 * @param {Record<string, number>} languageBytes
 * @param {{ maxLanguages?: number, excludedLanguages?: Set<string> }} [options]
 * @returns {Array<{ name: string, bytes: number, percent: number, color: string }>}
 */
export function aggregateLanguages(languageBytes, options = {}) {
  const maxLanguages = options.maxLanguages ?? CONFIG.maxLanguages;
  const excluded = options.excludedLanguages ?? CONFIG.excludedLanguages;

  const entries = Object.entries(languageBytes ?? {})
    .filter(([name, bytes]) => !excluded.has(name) && Number.isFinite(bytes) && bytes > 0)
    .sort((a, b) => b[1] - a[1]);

  if (entries.length === 0) {
    return [{ name: "TypeScript", bytes: 1, percent: 100, color: LANGUAGE_COLORS.TypeScript }];
  }

  const totalBytes = entries.reduce((sum, [, bytes]) => sum + bytes, 0);
  const topSlots = entries.length > maxLanguages ? maxLanguages - 1 : entries.length;
  const primary = entries.slice(0, topSlots);
  const remainder = entries.slice(topSlots);

  const result = primary.map(([name, bytes]) => ({
    name,
    bytes,
    percent: Number(((bytes / totalBytes) * 100).toFixed(1)),
    color: LANGUAGE_COLORS[name] ?? LANGUAGE_COLORS.Outros,
  }));

  if (remainder.length > 0) {
    const otherBytes = remainder.reduce((sum, [, bytes]) => sum + bytes, 0);
    result.push({
      name: "Outros",
      bytes: otherBytes,
      percent: Number(((otherBytes / totalBytes) * 100).toFixed(1)),
      color: LANGUAGE_COLORS.Outros,
    });
  }

  return result;
}

/**
 * Monta uma única query GraphQL em lote (aliases yYYYY) para somar contribuições
 * de todos os anos disponíveis na conta sem disparar N requisições separadas.
 * @param {number[]} years
 * @returns {string}
 */
export function buildYearlyContributionsQuery(years) {
  const validYears = [...new Set(years)]
    .filter((year) => Number.isInteger(year) && year >= 2008 && year <= 2100)
    .sort((a, b) => b - a);

  const fields = validYears
    .map(
      (year) =>
        `y${year}: contributionsCollection(from: "${year}-01-01T00:00:00Z", to: "${year}-12-31T23:59:59Z") { contributionCalendar { totalContributions } }`
    )
    .join("\n        ");

  return `
    query($login: String!) {
      user(login: $login) {
        ${fields}
      }
    }
  `;
}

/**
 * Soma o total de contribuições retornado pelos aliases yYYYY da query em lote.
 * @param {Record<string, any>} userNode
 * @param {number[]} years
 * @returns {number}
 */
export function sumYearlyContributions(userNode, years) {
  if (!userNode || !Array.isArray(years)) return 0;
  return [...new Set(years)].reduce((total, year) => {
    const count = userNode[`y${year}`]?.contributionCalendar?.totalContributions;
    return total + (Number.isFinite(count) ? count : 0);
  }, 0);
}

/**
 * Executa uma consulta GraphQL autenticada na API oficial do GitHub.
 * @param {string} query
 * @param {Record<string, unknown>} variables
 * @param {string} token
 * @param {string} username
 */
async function executeGraphQL(query, variables, token, username) {
  const response = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "User-Agent": `${username}-profile-generator`,
    },
    body: JSON.stringify({ query, variables }),
  });

  if (!response.ok) {
    throw new Error(`GitHub GraphQL API returned ${response.status}`);
  }

  const payload = await response.json();
  if (payload.errors?.length) {
    throw new Error(`GitHub GraphQL errors: ${payload.errors.map((e) => e.message).join("; ")}`);
  }

  return payload.data;
}

/**
 * Busca estatísticas reais via GitHub GraphQL API (usado no GitHub Actions).
 * - Sem filtro `privacy: PUBLIC`: com GITHUB_TOKEN retorna dados públicos; com PROFILE_TOKEN (PAT)
 *   inclui automaticamente repositórios privados e linguagens deles, sem expor nomes ou código.
 * - Soma todos os anos de `contributionYears` (incluindo contribuições privadas se habilitado no perfil).
 * @param {string} username
 * @param {string} token
 */
export async function fetchGitHubStatsGraphQL(username, token) {
  const overviewQuery = `
    query($login: String!) {
      user(login: $login) {
        followers { totalCount }
        repositories(
          first: 100
          ownerAffiliations: [OWNER, COLLABORATOR, ORGANIZATION_MEMBER]
          isFork: false
          orderBy: { field: PUSHED_AT, direction: DESC }
        ) {
          totalCount
          nodes {
            stargazerCount
            languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
              edges {
                size
                node { name }
              }
            }
          }
        }
        contributionsCollection {
          contributionYears
          totalCommitContributions
          restrictedContributionsCount
          contributionCalendar {
            totalContributions
          }
        }
      }
    }
  `;

  const overviewData = await executeGraphQL(overviewQuery, { login: username }, token, username);
  const user = overviewData?.user;
  if (!user) {
    throw new Error(`GitHub user '${username}' not found in GraphQL response`);
  }

  const repos = user.repositories?.nodes ?? [];
  const languageBytes = {};
  let totalStars = 0;

  for (const repo of repos) {
    totalStars += repo.stargazerCount ?? 0;
    for (const edge of repo.languages?.edges ?? []) {
      const langName = edge.node?.name;
      if (langName) {
        languageBytes[langName] = (languageBytes[langName] ?? 0) + (edge.size ?? 0);
      }
    }
  }

  const fallbackContributions =
    user.contributionsCollection?.contributionCalendar?.totalContributions ??
    (user.contributionsCollection?.totalCommitContributions ?? 0) +
      (user.contributionsCollection?.restrictedContributionsCount ?? 0);

  let totalContributions = fallbackContributions;
  const contributionYears = user.contributionsCollection?.contributionYears ?? [];

  if (contributionYears.length > 0) {
    try {
      const yearlyQuery = buildYearlyContributionsQuery(contributionYears);
      const yearlyData = await executeGraphQL(yearlyQuery, { login: username }, token, username);
      const summed = sumYearlyContributions(yearlyData?.user, contributionYears);
      if (summed > 0) {
        totalContributions = summed;
      }
    } catch {
      // Mantém fallback dos últimos 12 meses caso a consulta histórica falhe.
    }
  }

  return {
    publicRepos: user.repositories?.totalCount ?? repos.length,
    totalStars,
    totalContributions,
    contributionsLabel: "CONTRIBUIÇÕES",
    languageCount: Object.keys(languageBytes).length,
    languages: aggregateLanguages(languageBytes),
    updatedAt: new Date(),
  };
}

/**
 * Fallback via REST API pública para execução local sem GITHUB_TOKEN.
 * @param {string} username
 */
export async function fetchGitHubStatsRest(username) {
  const headers = {
    Accept: "application/vnd.github+json",
    "User-Agent": `${username}-profile-generator`,
  };

  const userRes = await fetch(`https://api.github.com/users/${username}`, { headers });
  if (!userRes.ok) {
    throw new Error(`GitHub REST /users returned ${userRes.status}`);
  }
  const user = await userRes.json();

  const reposRes = await fetch(
    `https://api.github.com/users/${username}/repos?per_page=100&type=owner&sort=pushed`,
    { headers }
  );
  if (!reposRes.ok) {
    throw new Error(`GitHub REST /repos returned ${reposRes.status}`);
  }
  const allRepos = await reposRes.json();
  const ownedRepos = allRepos.filter((repo) => !repo.fork);

  const languageBytes = {};
  let totalStars = 0;

  await Promise.all(
    ownedRepos.map(async (repo) => {
      totalStars += repo.stargazers_count ?? 0;
      if (!repo.languages_url) return;
      const langRes = await fetch(repo.languages_url, { headers });
      if (!langRes.ok) return;
      const langs = await langRes.json();
      for (const [lang, bytes] of Object.entries(langs)) {
        languageBytes[lang] = (languageBytes[lang] ?? 0) + bytes;
      }
    })
  );

  let totalCommits = null;
  try {
    const commitsRes = await fetch(
      `https://api.github.com/search/commits?q=author:${encodeURIComponent(username)}&per_page=1`,
      { headers }
    );
    if (commitsRes.ok) {
      const commitsData = await commitsRes.json();
      if (typeof commitsData.total_count === "number") {
        totalCommits = commitsData.total_count;
      }
    }
  } catch {
    // Fallback silencioso se o endpoint de busca estiver em rate-limit.
  }

  return {
    publicRepos: user.public_repos ?? ownedRepos.length,
    totalStars,
    totalContributions: totalCommits ?? ownedRepos.length,
    contributionsLabel: totalCommits !== null ? "COMMITS" : "REPOS PRÓPRIOS",
    languageCount: Object.keys(languageBytes).length,
    languages: aggregateLanguages(languageBytes),
    updatedAt: new Date(),
  };
}

/**
 * Renderiza o card SVG estilo Terminal / Neofetch para o tema especificado ('dark' ou 'light').
 * @param {'dark' | 'light'} themeName
 * @param {object} stats
 * @param {object} [config]
 * @returns {string}
 */
export function renderTerminalSvg(themeName, stats, config = CONFIG) {
  const theme = THEMES[themeName];
  if (!theme) {
    throw new Error(`Unsupported theme: ${themeName}`);
  }

  const width = 880;
  const height = 436;
  const barX = 326;
  const barY = 348;
  const barWidth = 530;
  const barHeight = 8;

  const asciiLinesSvg = ASCII_ART.map((line, index) => {
    const y = 104 + index * 14.5;
    const fill =
      line.tone === "accent"
        ? theme.asciiAccent
        : line.tone === "muted"
          ? theme.asciiMuted
          : line.tone === "text"
            ? theme.text
            : theme.asciiPrimary;
    return `    <text x="30" y="${y.toFixed(1)}" fill="${fill}" class="mono ascii" xml:space="preserve">${escapeXml(line.text)}</text>`;
  }).join("\n");

  const swatchesSvg = theme.swatches
    .map((color, index) => {
      const x = 44 + index * 28;
      return `    <rect x="${x}" y="328" width="22" height="12" rx="3" fill="${color}" />`;
    })
    .join("\n");

  const specsSvg = config.profileSpecs
    .map((spec, index) => {
      const y = 136 + index * 20;
      return [
        `    <text x="326" y="${y}" fill="${theme.accent}" class="mono spec-key">${escapeXml(spec.key)}</text>`,
        `    <text x="418" y="${y}" fill="${theme.muted}" class="mono spec-sep">:</text>`,
        `    <text x="432" y="${y}" fill="${theme.text}" class="mono spec-val">${escapeXml(spec.value)}</text>`,
      ].join("\n");
    })
    .join("\n");

  const metricCards = [
    { label: "REPOSITÓRIOS", value: formatNumber(stats.publicRepos), accent: theme.accent },
    {
      label: stats.contributionsLabel ?? "CONTRIBUIÇÕES",
      value: formatNumber(stats.totalContributions),
      accent: theme.accentSecondary,
    },
    { label: "ESTRELAS", value: formatNumber(stats.totalStars), accent: theme.accentWarm },
    { label: "LINGUAGENS", value: formatNumber(stats.languageCount), accent: theme.accent },
  ];

  const metricCardsSvg = metricCards
    .map((card, index) => {
      const x = 326 + index * 135;
      return [
        `    <rect x="${x}" y="290" width="125" height="46" rx="8" fill="${theme.cardBg}" stroke="${theme.border}" stroke-width="1" />`,
        `    <text x="${x + 12}" y="307" fill="${theme.muted}" class="mono metric-label">${escapeXml(card.label)}</text>`,
        `    <text x="${x + 12}" y="327" fill="${card.accent}" class="mono metric-value">${escapeXml(card.value)}</text>`,
      ].join("\n");
    })
    .join("\n");

  const languages = stats.languages?.length
    ? stats.languages
    : [{ name: "TypeScript", percent: 100, color: LANGUAGE_COLORS.TypeScript }];

  let currentX = barX;
  const barSegmentsSvg = languages
    .map((lang, index) => {
      const isLast = index === languages.length - 1;
      const segWidth = isLast
        ? Math.max(0, barX + barWidth - currentX)
        : Math.max(2, Math.round((lang.percent / 100) * barWidth));
      const rect = `      <rect x="${currentX}" y="${barY}" width="${segWidth}" height="${barHeight}" fill="${escapeXml(lang.color)}" />`;
      currentX += segWidth;
      return rect;
    })
    .join("\n");

  let legendCursorX = barX;
  let legendRowY = 372;
  const legendItems = [];
  for (const lang of languages) {
    const label = `${lang.name} ${lang.percent.toFixed(1)}%`;
    const itemWidth = 14 + Math.ceil(label.length * 6.45) + 14;
    if (legendCursorX > barX && legendCursorX + itemWidth - 14 > barX + barWidth) {
      legendCursorX = barX;
      legendRowY += 16;
    }
    legendItems.push(
      `    <circle cx="${legendCursorX + 4}" cy="${legendRowY}" r="4" fill="${escapeXml(lang.color)}" />`,
      `    <text x="${legendCursorX + 13}" y="${legendRowY + 4}" fill="${theme.muted}" class="mono legend">${escapeXml(label)}</text>`
    );
    legendCursorX += itemWidth;
  }
  const legendSvg = legendItems.join("\n");

  const fullPromptText = `${config.promptUser}:~$ ${config.promptCommand}`;
  const cursorX = 26 + Math.round(fullPromptText.length * 7.85) + 4;
  const updatedLabel = `Atualizado via GitHub Actions • ${formatUtcTimestamp(stats.updatedAt)}`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="Cartão Terminal Neofetch de Gabriel Alves">
  <title>${escapeXml(config.windowTitle)}</title>
  <defs>
    <clipPath id="lang-bar-clip">
      <rect x="${barX}" y="${barY}" width="${barWidth}" height="${barHeight}" rx="4" />
    </clipPath>
    <clipPath id="window-clip">
      <rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="12" />
    </clipPath>
  </defs>
  <style>
    .mono {
      font-family: 'JetBrains Mono', 'Fira Code', 'Cascadia Code', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', monospace;
    }
    .title { font-size: 12px; font-weight: 600; }
    .status { font-size: 11px; font-weight: 600; }
    .prompt { font-size: 13px; font-weight: 600; }
    .cmd { font-size: 13px; font-weight: 400; }
    .ascii { font-size: 11.5px; font-weight: 500; }
    .caption-main { font-size: 11.5px; font-weight: 600; }
    .caption-sub { font-size: 10.5px; font-weight: 400; }
    .handle { font-size: 14px; font-weight: 700; }
    .spec-key { font-size: 12px; font-weight: 700; }
    .spec-sep { font-size: 12px; font-weight: 400; }
    .spec-val { font-size: 12px; font-weight: 400; }
    .section-label { font-size: 10.5px; font-weight: 700; letter-spacing: 0.8px; }
    .metric-label { font-size: 9.5px; font-weight: 600; letter-spacing: 0.4px; }
    .metric-value { font-size: 16px; font-weight: 700; }
    .legend { font-size: 10.5px; font-weight: 500; }
    .footer { font-size: 10.5px; font-weight: 400; }
    @keyframes blink {
      0%, 49% { opacity: 1; }
      50%, 100% { opacity: 0; }
    }
    .cursor { animation: blink 1.1s infinite; }
  </style>

  <!-- Janela principal -->
  <g clip-path="url(#window-clip)">
    <rect x="1" y="1" width="${width - 2}" height="${height - 2}" fill="${theme.bg}" />
    <rect x="1" y="1" width="${width - 2}" height="36" fill="${theme.surface}" />
    <line x1="1" y1="37" x2="${width - 1}" y2="37" stroke="${theme.border}" stroke-width="1" />
    <rect x="1" y="${height - 34}" width="${width - 2}" height="33" fill="${theme.surface}" />
    <line x1="1" y1="${height - 34}" x2="${width - 1}" y2="${height - 34}" stroke="${theme.border}" stroke-width="1" />
  </g>
  <rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="12" fill="none" stroke="${theme.border}" stroke-width="1" />

  <!-- Barra superior do terminal -->
  <circle cx="22" cy="19" r="5.5" fill="#ff5f56" />
  <circle cx="40" cy="19" r="5.5" fill="#ffbd2e" />
  <circle cx="58" cy="19" r="5.5" fill="#27c93f" />
  <text x="${width / 2}" y="23" text-anchor="middle" fill="${theme.muted}" class="mono title">${escapeXml(config.windowTitle)}</text>
  <circle cx="797" cy="19" r="3.5" fill="${theme.accentSecondary}" />
  <text x="806" y="23" fill="${theme.accentSecondary}" class="mono status">SYNCED</text>

  <!-- Linha de comando -->
  <text x="26" y="64" class="mono prompt"><tspan fill="${theme.promptHost}">${escapeXml(config.promptUser)}</tspan><tspan fill="${theme.muted}">:</tspan><tspan fill="${theme.promptPath}">~</tspan><tspan fill="${theme.muted}">$ </tspan><tspan fill="${theme.text}" class="cmd">${escapeXml(config.promptCommand)}</tspan></text>
  <rect x="${cursorX}" y="53" width="7" height="13" rx="1" fill="${theme.accent}" class="cursor" />

  <!-- Coluna esquerda: ASCII art + paleta Neofetch -->
  <g id="ascii-column">
${asciiLinesSvg}
${swatchesSvg}
    <text x="155" y="362" text-anchor="middle" fill="${theme.text}" class="mono caption-main">Gabriel Alves</text>
    <text x="155" y="378" text-anchor="middle" fill="${theme.muted}" class="mono caption-sub">Ciência da Computação • UNIFEI</text>
  </g>

  <!-- Divisor vertical -->
  <line x1="304" y1="84" x2="304" y2="388" stroke="${theme.divider}" stroke-width="1" stroke-dasharray="3 4" />

  <!-- Coluna direita: Especificações Neofetch -->
  <g id="specs-column">
    <text x="326" y="98" fill="${theme.accent}" class="mono handle">${escapeXml(config.displayHandle)}</text>
    <line x1="326" y1="110" x2="856" y2="110" stroke="${theme.divider}" stroke-width="1" />
${specsSvg}
  </g>

  <!-- Telemetria GitHub -->
  <g id="github-telemetry">
    <text x="326" y="279" fill="${theme.muted}" class="mono section-label">TELEMETRIA GITHUB (LIVE)</text>
    <line x1="510" y1="275" x2="856" y2="275" stroke="${theme.divider}" stroke-width="1" />
${metricCardsSvg}
    <rect x="${barX}" y="${barY}" width="${barWidth}" height="${barHeight}" rx="4" fill="${theme.barBg}" />
    <g clip-path="url(#lang-bar-clip)">
${barSegmentsSvg}
    </g>
${legendSvg}
  </g>

  <!-- Rodapé -->
  <text x="26" y="${height - 13}" fill="${theme.muted}" class="mono footer">github.com/${escapeXml(config.username)}</text>
  <text x="${width - 26}" y="${height - 13}" text-anchor="end" fill="${theme.muted}" class="mono footer">${escapeXml(updatedLabel)}</text>
</svg>
`;
}

/**
 * Orquestra a coleta de dados e a gravação dos arquivos SVG Dark e Light.
 */
export async function main() {
  const username = process.env.GITHUB_USERNAME ?? CONFIG.username;
  const token = process.env.GITHUB_TOKEN;

  const stats = token
    ? await fetchGitHubStatsGraphQL(username, token)
    : await fetchGitHubStatsRest(username);

  const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const assetsDir = resolve(rootDir, "assets");
  await mkdir(assetsDir, { recursive: true });

  const darkSvg = renderTerminalSvg("dark", stats);
  const lightSvg = renderTerminalSvg("light", stats);

  await Promise.all([
    writeFile(resolve(assetsDir, "terminal-dark.svg"), darkSvg, "utf8"),
    writeFile(resolve(assetsDir, "terminal-light.svg"), lightSvg, "utf8"),
  ]);

  console.log(
    `[profile-gen] SVGs atualizados com sucesso (${stats.publicRepos} repos, ${stats.totalContributions} ${stats.contributionsLabel}, ${stats.totalStars} stars).`
  );
}

const isEntryPoint =
  process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isEntryPoint) {
  main().catch((error) => {
    console.error("[profile-gen] Erro ao gerar SVGs:", error);
    process.exitCode = 1;
  });
}
