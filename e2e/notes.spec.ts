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
  await page.getByRole("link", { name: "General" }).click();
  await expect(page.getByRole("heading", { name: "General" })).toBeVisible();

  await page.getByLabel("Title").fill(title);
  await page.getByLabel("Note", { exact: true }).fill(content);
  await page.getByRole("button", { name: "Save note" }).click();

  const note = page
    .getByRole("listitem")
    .filter({ has: page.getByRole("heading", { name: title }) });
  await expect(note.getByRole("heading", { name: title })).toBeVisible();
  await expect(note.getByText(content)).toBeVisible();
  await note.getByRole("link", { name: title }).click();
  await expect(page.getByLabel("Title")).toHaveValue(title);
  await expect(page.getByLabel("Note", { exact: true })).toHaveValue(content);

  await page.getByRole("link", { name: "AI Study Tool" }).click();
  await page.getByRole("link", { name: "General" }).click();

  const fileInput = page.locator('input[type="file"]');
  await expect(fileInput).toBeEnabled();
  await fileInput.setInputFiles({
    name: filename,
    mimeType: "application/pdf",
    buffer: pdf,
  });

  await expect(page.getByText(`${filename} uploaded.`)).toBeVisible();
  const attachmentNote = page
    .getByRole("listitem")
    .filter({ has: page.getByRole("heading", { name: filename }) });
  await expect(attachmentNote.getByText("PDF · 34 B")).toBeVisible();
  await attachmentNote.getByRole("link", { name: filename }).click();
  await expect(
    page.getByText("Attachment contents are read-only."),
  ).toBeVisible();

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download" }).click();
  const download = await downloadPromise;

  expect(download.suggestedFilename()).toBe(filename);
  const downloadPath = await download.path();
  expect(downloadPath).not.toBeNull();
  expect(await readFile(downloadPath as string)).toEqual(pdf);
});
