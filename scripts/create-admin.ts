import { input, password } from "@inquirer/prompts";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { hashPassword } from "../src/auth/password";

async function createAdmin() {
  const username = (await input({
    message: "Enter admin username:"
  })).trim();

  if (!/^[a-zA-Z0-9_.-]{3,50}$/.test(username)) {
    throw new Error("Invalid username. Use 3–50 letters, numbers, dots, underscores or hyphens.");
  }

  const adminPassword = await password({
    message: "Enter admin password:",
    mask: "*"
  });

  if (adminPassword.length < 15) {
    throw new Error("Password must contain at least 15 characters.");
  }

  const confirmation = await password({
    message: "Confirm admin password:",
    mask: "*"
  });

  if (adminPassword !== confirmation) {
    throw new Error("Passwords do not match.");
  }

  const passwordHash = await hashPassword(adminPassword);
  const tempDir = mkdtempSync(join(tmpdir(), "nwo-admin-"));
  const sqlFile = join(tempDir, "create-admin.sql");

  try {
    const sql = `
      INSERT INTO users (username, password_hash, role)
      VALUES ('${username}', '${passwordHash}', 'admin');
    `;

    writeFileSync(sqlFile, sql, { mode: 0o600 });

    execFileSync(process.execPath, [
      "node_modules/wrangler/bin/wrangler.js",
      "d1",
      "execute",
      "nwo-database",
      "--local",
      "--file",
      sqlFile
    ], { stdio: "inherit" });

    console.log("Local admin account created successfully.");
  } finally {
    rmSync(tempDir, { recursive: true, force: true });
  }
}

createAdmin().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
