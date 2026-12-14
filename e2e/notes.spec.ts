import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

const pdf = Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF");

test("creates a note, uploads a study file, and downloads it", async ({
  page,
}) => {
  const title = `End-to-end note ${Date.now()}`;
  const content = "Created through the browser workflow.";
  const filename = "end-to-end-study.pdf";

  await page.goto("/");
  await expect(page.getByText("Backend available")).toBeVisible();

  await page.getByLabel("Title").fill(title);
  await page.getByLabel("Note", { exact: true }).fill(content);
  await page.getByRole("button", { name: "Save note" }).click();

  const note = page
    .getByRole("listitem")
    .filter({ has: page.getByRole("heading", { name: title }) });
  await expect(note.getByRole("heading", { name: title })).toBeVisible();
  await expect(note.getByText(content)).toBeVisible();

  const fileInput = note.locator('input[type="file"]');
  await expect(fileInput).toBeEnabled();
  await fileInput.setInputFiles({
    name: filename,
    mimeType: "application/pdf",
    buffer: pdf,
  });

  await expect(note.getByText(`${filename} uploaded.`)).toBeVisible();
  await expect(note.getByText(filename, { exact: true })).toBeVisible();
  await expect(note.getByText("PDF · 34 B")).toBeVisible();

  const downloadPromise = page.waitForEvent("download");
  await note.getByRole("button", { name: "Download" }).click();
  const download = await downloadPromise;

  expect(download.suggestedFilename()).toBe(filename);
  const downloadPath = await download.path();
  expect(downloadPath).not.toBeNull();
  expect(await readFile(downloadPath as string)).toEqual(pdf);
});
