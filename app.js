import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import hbs from "hbs";
import pool from "./db.js";
import bcrypt from "bcrypt";
import flash from "express-flash";
import session from "express-session";
import multer from "multer";
import fs from "fs";
import cors from "cors";

const app = express();
const port = 3000;
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const uploadDir = path.join(__dirname, "src/assets/images");
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir);

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueName = Date.now() + "-" + file.originalname;
    cb(null, uniqueName);
  },
});
const upload = multer({ storage });

app.set("view engine", "hbs");
app.set("views", "src/views");

app.use(cors());
app.use("/assets", express.static("src/assets"));
app.use(express.urlencoded({ extended: true }));
app.use(flash());
app.use(
  session({
    secret: "secret-key",
    resave: false,
    saveUninitialized: true,
    cookie: {
      maxAge: 1000 * 60 * 60,
    },
  })
);

hbs.registerPartials(path.join(__dirname, "src/views/partials"));
hbs.registerHelper("splitList", function (text, separator) {
  if (!text) return [];
  return text.split(separator);
});
hbs.registerHelper("eq", function (a, b) {
  return a == b;
});
hbs.registerHelper("or", function (a, b) {
  return a || b;
});
hbs.registerHelper("or3", function (a, b, c) {
  return a || b || c;
});
hbs.registerHelper("parsePgArray", function (text) {
  if (!text) return [];
  return text.replace(/[{}"]/g, "").split(",");
});
hbs.registerHelper("isChecked", function (array, value) {
  if (!array) return "";
  if (typeof array === "string") {
    try {
      array = JSON.parse(array);
    } catch (e) {
      array = array.replace(/[{}"]/g, "").split(",");
    }
  }

  return Array.isArray(array) && array.includes(value) ? "checked" : "";
});

// Routes
app.get("/", readData);
app.get("/add-data/:title", addData);
app.post("/add-data/:title", upload.single("img"), addDataHandler);
app.get("/edit-data/:title/:id", editData);
app.post("/update-data/:title/:id", upload.single("img"), updateDataHandler);
app.get("/delete-data/:title/:id", deleteDataHandler);

app.get("/login", login);
app.post("/login", loginHandler);
app.get("/logout", logoutHandler);

app.listen(port, () => {
  console.log(`Example app listening on port ${port}`);
});

// Functions
// Read Data
export async function readData(req, res) {
  try {
    const isLogin = req.session.isLogin;
    const techs = await pool.query(`SELECT * FROM techs`);
    const experiences = await pool.query(`SELECT * FROM experiences`);
    const projects = await pool.query(`SELECT * FROM projects`);
    res.render("index", {
      layout: "layouts/main.hbs",
      isLogin,
      techs: techs.rows,
      experiences: experiences.rows,
      projects: projects.rows,
    });
  } catch (error) {
    console.error(error);
    res.status(500).send("Internal Server Error");
  }
}

// Add Data
export async function addData(req, res) {
  try {
    const isLogin = req.session.isLogin;
    if (!isLogin) {
      return res.redirect("/login");
    }

    const { title } = req.params;

    res.render("add-data", {
      layout: "layouts/main.hbs",
      isLogin,
      title,
    });
  } catch (error) {
    console.error(error);
    res.status(500).send("Internal Server Error");
  }
}

export async function addDataHandler(req, res) {
  try {
    const { title } = req.params;
    if (title === "tech") {
      const { name } = req.body;
      if (!req.file) {
        return res.status(400).json({
          success: false,
          message: "Image is required for tech data",
        });
      }
      const imagePath = `../assets/images/${req.file.filename}`;
      const query = `INSERT INTO techs (name, img) VALUES ($1, $2) RETURNING *`;
      const values = [name, imagePath];
      await pool.query(query, values);
    } else if (title === "project") {
      const { name, tech, repository, desc } = req.body;
      if (!req.file) {
        return res.status(400).json({
          success: false,
          message: "Image is required for tech data",
        });
      }
      const imagePath = `../assets/images/${req.file.filename}`;
      const query = `INSERT INTO projects (name, tech, repository, "desc", img) VALUES ($1, $2, $3, $4, $5) RETURNING *`;
      const values = [name, tech, repository, desc, imagePath];
      await pool.query(query, values);
    } else if (title === "experience") {
      const { position, company, time, tech, desc } = req.body;
      if (!req.file) {
        return res.status(400).json({
          success: false,
          message: "Image is required for tech data",
        });
      }
      const imagePath = `../assets/images/${req.file.filename}`;
      const query = `INSERT INTO experiences (position, company, time, tech, "desc", img) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`;
      const values = [position, company, time, tech, desc, imagePath];
      await pool.query(query, values);
    }
    res.redirect("/");
  } catch (error) {
    console.error(error);
    res.status(500).send("Internal Server Error");
  }
}

// Update Data
export async function editData(req, res) {
  try {
    const isLogin = req.session.isLogin;
    if (!isLogin) {
      return res.redirect("/login");
    }
    const { title, id } = req.params;
    const query = `SELECT * FROM ${title}s WHERE id = $1`;
    const result = await pool.query(query, [id]);
    const data = result.rows[0];
    console.log(data);
    res.render("edit-data", {
      layout: "layouts/main.hbs",
      isLogin,
      title,
      data,
    });
  } catch (error) {
    console.error(error);
    res.status(500).send("Internal Server Error");
  }
}

export async function updateDataHandler(req, res) {
  try {
    const { title, id } = req.params;
    if (title === "tech") {
      const { name } = req.body;
      let img = req.body.oldImg;
      if (req.file) {
        img = `../assets/images/${req.file.filename}`;
      }
      const query = `UPDATE ${title}s SET name = $1, img = $2 WHERE id = $3 RETURNING *`;
      const values = [name, img, id];
      await pool.query(query, values);
      res.redirect("/");
    } else if (title === "project") {
      const { name, tech, repository, desc } = req.body;
      let img = req.body.oldImg;
      if (req.file) {
        img = `../assets/images/${req.file.filename}`;
      }
      const query = `UPDATE ${title}s SET name = $1, tech = $2, repository = $3, "desc" = $4, img = $5 WHERE id = $6 RETURNING *`;
      const values = [name, tech, repository, desc, img, id];
      await pool.query(query, values);
      res.redirect("/");
    } else if (title === "experience") {
      const { position, company, time, tech, desc } = req.body;
      let img = req.body.oldImg;
      if (req.file) {
        img = `../assets/images/${req.file.filename}`;
      }
      const query = `UPDATE ${title}s SET position = $1, company = $2, time = $3, tech = $4, "desc" = $5, img = $6 WHERE id = $7 RETURNING *`;
      const values = [position, company, time, tech, desc, img, id];
      await pool.query(query, values);
      res.redirect("/");
    }
  } catch (error) {
    console.error(error);
    res.status(500).send("Internal Server Error");
  }
}

// Delete Data
export async function deleteDataHandler(req, res) {
  try {
    const { title, id } = req.params;

    const result = await pool.query(`SELECT img FROM ${title}s WHERE id = $1`, [
      id,
    ]);
    if (result.rows.length === 0) {
      return res
        .status(404)
        .json({ success: false, message: "Data not found" });
    }

    const imagePath = result.rows[0].img.replace(/^(\.\.[\\/])+/, "");
    const fullPath = path.join(__dirname, "src", imagePath);
    console.log(fullPath);
    const query = `DELETE FROM ${title}s WHERE id = $1`;
    await pool.query(query, [id]);

    if (imagePath) {
      const fullPath = path.join(__dirname, "src", imagePath);
      if (fs.existsSync(fullPath)) {
        fs.unlinkSync(fullPath);
        console.log(`🗑️ Deleted image file: ${fullPath}`);
      }
    }

    res.redirect("/");
  } catch (error) {
    console.error(error);
    res.status(500).send("Internal Server Error");
  }
}

// Login
export function login(req, res) {
  const isLogin = req.session.isLogin;
  if (isLogin) {
    return res.redirect("/");
  }
  res.render("login", {
    layout: "layouts/main.hbs",
  });
}

export async function loginHandler(req, res) {
  try {
    const { username, password } = req.body;
    const query = `SELECT * FROM users WHERE username = $1`;
    const result = await pool.query(query, [username]);
    if (result.rows.length === 0) {
      req.flash("error", "Invalid username or password");
      return res.redirect("/login");
    } else {
      const user = result.rows[0];
      const passwordMatch = await bcrypt.compare(password, user.password);
      if (passwordMatch) {
        req.session.isLogin = {
          username: result.rows[0].username,
        };
        res.redirect("/");
      } else {
        req.flash("error", "Invalid username or password");
        return res.redirect("/login");
      }
    }
  } catch (error) {
    console.error(error);
    res.status(500).send("Internal Server Error");
  }
}

export function logoutHandler(req, res) {
  req.session.destroy((err) => {
    if (err) {
      console.error(err);
    }
    res.redirect("/");
  });
}
