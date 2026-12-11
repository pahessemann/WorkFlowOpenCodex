import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import test from "node:test";

const scriptPath = join(
  dirname(fileURLToPath(import.meta.url)),
  "validate-project.mjs",
);

const remplir = (tpl) => tpl.replace(/{{PROJECT_NAME}}/g, "Test").replace(/{{[A-Z_]+}}/g, "Aucune.");

function projectWithExceptions(exceptions = "- Aucune exception.") {
  return `# PROJECT.md — Test

- État : \`RACCORDEMENT\`

## Identité et raccordements

- Projet : test

## Exécution

- Environnement : local

## Gates de validation

- Sans objet — projet en raccordement.

## Surfaces sensibles

- Sans objet — projet en raccordement.

## Exceptions propres au projet

${exceptions}
`;
}

async function runValidator(agents, project) {
  const fixtureRoot = await mkdtemp(join(tmpdir(), "validate-project-"));
  try {
    await writeFile(join(fixtureRoot, "AGENTS.md"), agents, "utf8");
    await writeFile(join(fixtureRoot, "PROJECT.md"), project, "utf8");

    const execution = spawnSync(process.execPath, [scriptPath, fixtureRoot], {
      encoding: "utf8",
    });
    const result = JSON.parse(execution.stdout);
    return { execution, result };
  } finally {
    await rm(fixtureRoot, { recursive: true, force: true });
  }
}

test("accepte le modèle canonique généré pour un nouveau projet", async () => {
  const template = await readFile(new URL("../templates/AGENTS.projet.md", import.meta.url), "utf8");
  const agents = remplir(template);
  const { execution, result } = await runValidator(agents, projectWithExceptions());
  assert.equal(execution.status, 0, JSON.stringify(result.checks));
  assert.equal(result.status, "READY");
  assert.equal(result.checks.find((item) => item.name === "aucun-chemin-absolu")?.status, "PASS");
});

test("signale un chemin propre à un poste sans bloquer le projet", async () => {
  const template = await readFile(new URL("../templates/AGENTS.projet.md", import.meta.url), "utf8");
  const agents = remplir(template);
  const { execution, result } = await runValidator(
    agents,
    projectWithExceptions("- Vault : `/Users/quelquun/vault-obsidian/apps/projets/test`"),
  );
  assert.equal(execution.status, 0);
  assert.equal(result.status, "READY");
  const absolute = result.checks.find((item) => item.name === "aucun-chemin-absolu");
  assert.equal(absolute?.status, "AVERTISSEMENT");
  assert.match(absolute?.detail ?? "", /\/Users\/quelquun/);
});

test("accepte un rôle et une procédure propres à l’organisation", async () => {
  const { result } = await runValidator("Workflow : $dev v2.2. Le chef de projet suit le runbook.", projectWithExceptions());
  assert.equal(result.status, "READY");
});

test("signale un contrat sans renvoi au workflow", async () => {
  const { result } = await runValidator("# Contrat projet", projectWithExceptions());
  assert.equal(result.checks.find((i) => i.name === "renvoi-workflow")?.status, "FAIL");
});

test("accepte un projet prêt avec ses propres sources de configuration", async () => {
  const projet = projectWithExceptions("- Configuration fournie par le service de test.")
    .replace("RACCORDEMENT", "PRET_POUR_DEVELOPPEMENT")
    .replace("- Environnement : local", "- Bootstrap attendu : `outil prêt`\n- Reprise de préflight autorisée : `relancer le contrôle`")
    .replace("- Sans objet — projet en raccordement.", ["diff", "lint", "types", "tests", "build", "security"]
      .map((gate) => "`final:" + gate + "` — commande du projet").join("\n"));
  const { result } = await runValidator("Voir WORKFLOW.md", projet);
  assert.equal(result.status, "READY", JSON.stringify(result.checks));
});
