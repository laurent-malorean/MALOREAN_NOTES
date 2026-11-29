import { expect, test } from "@playwright/test";

// Rust écrit « Sans titre » dans les fichiers (fiche 0119) : l'interface lui dit sa langue avant d'ouvrir l'espace de travail.
test("l'interface fixe la langue de travail de Rust avant de rouvrir l'espace de travail", async ({
  page,
}) => {
  const params = new URLSearchParams({
    notes: JSON.stringify({ "courses.md": { content: "# Courses", modified: 30 } }),
    remembered: "1",
  });
  await page.goto(`/e2e/app.html?${params.toString()}`);
  await expect(page.locator(".cm-line").nth(0)).toHaveText("Courses");
  const calls = await page.evaluate(() => window.backend.calls);
  expect(calls.indexOf("set_working_language")).toBeGreaterThanOrEqual(0);
  expect(calls.indexOf("set_working_language")).toBeLessThan(
    calls.indexOf("reopen_last_workspace"),
  );
  // Rust donne aussi le nom du journal, qu'il écrit dans les fichiers : avant l'ouverture, lui aussi.
  expect(calls.indexOf("journal_names")).toBeGreaterThan(calls.indexOf("set_working_language"));
  expect(calls.indexOf("journal_names")).toBeLessThan(calls.indexOf("reopen_last_workspace"));
});
