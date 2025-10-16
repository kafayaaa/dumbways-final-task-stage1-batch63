import pkg from "pg";
const { Pool } = pkg;

const pool = new Pool({
  user: "postgres",
  host: "localhost",
  database: "dumbways-final-task",
  password: "user123",
  port: 5432,
});

pool
  .connect()
  .then(() => console.log("Database Connected"))
  .catch((err) => console.error("Connection error", err.stack));

export default pool;
