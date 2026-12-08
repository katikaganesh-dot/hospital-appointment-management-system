const readline = require("readline");
const { getConfig } = require("../src/config");
const { connectDatabase, disconnectDatabase } = require("../src/config/db");
const { createAdminAccount } = require("./seed");
const {
  isValidEmail,
  validatePasswordStrength,
} = require("../src/utils/validators");

function ask(rl, question) {
  return new Promise((resolve) => rl.question(question, resolve));
}

async function main() {
  const config = getConfig();
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  const email =
    process.argv[2] || (await ask(rl, "Admin Email: "));
  const fullName =
    process.argv[3] ||
    (await ask(rl, "Full Name [System Administrator]: ")) ||
    "System Administrator";
  const password =
    process.argv[4] || (await ask(rl, "Admin Password: "));
  rl.close();

  if (!isValidEmail(email)) {
    console.error("Invalid email format.");
    process.exit(1);
  }
  const pwCheck = validatePasswordStrength(password);
  if (!pwCheck.valid) {
    console.error(pwCheck.message);
    process.exit(1);
  }

  await connectDatabase(config.mongodbUri);
  const { user, created } = await createAdminAccount({
    email,
    password,
    fullName,
  });
  console.log(
    created
      ? `Admin created: ${user.email}`
      : `Account already exists: ${user.email} (role=${user.role})`
  );
  await disconnectDatabase();
}

main().catch((err) => {
  console.error("Create admin failed:", err);
  process.exit(1);
});
