const readline = require("readline");
const bcrypt = require("bcryptjs");
const db = require("../database/db");

function askEmail() {
  const prompt = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => {
    prompt.question("Administrator email: ", (answer) => {
      prompt.close();
      resolve(answer.trim().toLowerCase());
    });
  });
}

function askHiddenPassword() {
  const input = process.stdin;
  if (!input.isTTY || typeof input.setRawMode !== "function") {
    return Promise.reject(new Error("Run this command in an interactive terminal to enter the password securely."));
  }

  return new Promise((resolve, reject) => {
    let password = "";
    const cleanup = () => {
      input.removeListener("data", onData);
      input.setRawMode(false);
      input.pause();
    };
    const onData = (chunk) => {
      for (const character of chunk.toString("utf8")) {
        if (character === "\u0003") {
          cleanup();
          reject(new Error("Administrator setup cancelled."));
          return;
        }
        if (character === "\r" || character === "\n") {
          cleanup();
          process.stdout.write("\n");
          resolve(password);
          return;
        }
        if (character === "\u007f" || character === "\b") {
          password = password.slice(0, -1);
        } else if (character >= " ") {
          password += character;
        }
      }
    };

    process.stdout.write("Administrator password (input hidden): ");
    input.setRawMode(true);
    input.setEncoding("utf8");
    input.resume();
    input.on("data", onData);
  });
}

async function createAdministrator() {
  if (db.prepare("SELECT 1 FROM users WHERE role = 'Administrator' LIMIT 1").get()) {
    throw new Error("An administrator already exists. Use the authenticated user-management API to change roles.");
  }

  const email = await askEmail();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("Enter a valid email address.");
  }
  if (db.prepare("SELECT 1 FROM users WHERE email = ?").get(email)) {
    throw new Error("That email address is already registered.");
  }

  const password = await askHiddenPassword();
  if (password.length < 8 || password.length > 128) {
    throw new Error("Password must be between 8 and 128 characters.");
  }

  const insert = db.transaction(() => {
    if (db.prepare("SELECT 1 FROM users WHERE role = 'Administrator' LIMIT 1").get()) {
      throw new Error("An administrator was created while setup was in progress.");
    }
    return db.prepare(`
      INSERT INTO users (name, email, password, role)
      VALUES (?, ?, ?, 'Administrator')
    `).run("Administrator", email, bcrypt.hashSync(password, 10));
  });
  insert();
  console.log("Administrator account created.");
}

createAdministrator()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => db.close());
