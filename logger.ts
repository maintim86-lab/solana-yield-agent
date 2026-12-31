import chalk from "chalk";

export const logger = {
  info: (msg: string, ...args: any[]) =>
    console.log(chalk.blue("ℹ"), msg, ...args),
  success: (msg: string, ...args: any[]) =>
    console.log(chalk.green("✓"), msg, ...args),
  warn: (msg: string, ...args: any[]) =>
    console.log(chalk.yellow("⚠"), msg, ...args),
  error: (msg: string, ...args: any[]) =>
    console.log(chalk.red("✗"), msg, ...args),
  decision: (msg: string, ...args: any[]) =>
    console.log(chalk.magenta("🤖"), msg, ...args),
  scan: (msg: string, ...args: any[]) =>
    console.log(chalk.cyan("🔍"), msg, ...args),
  header: (msg: string) =>
    console.log("\n" + chalk.bold.white(msg) + "\n" + "=".repeat(msg.length)),
};
