const dotenv = require("dotenv").config();
import { Sequelize } from "sequelize";

const db = new Sequelize(
  process.env.DB_NAME!,
  process.env.DB_USERNAME!,
  process.env.DB_PASSWORD,
  {
    host:process.env.DB_HOST,
    dialect:process.env.DB_DIALECT as "mysql",
    port: Number(process.env.DB_PORT),
  }
);
console.log(process.env.DB_PORT);
export default db;
