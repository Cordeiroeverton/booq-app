if (require("node:fs").existsSync(".env")) process.loadEnvFile(".env");
const express = require("express"),
  { rateLimit } = require("express-rate-limit"),
  crypto = require("node:crypto"),
  db = new (require("node:sqlite").DatabaseSync)(process.env.DB_PATH || "library.sqlite"),
  app = express();
if (process.env.RENDER === "true") app.set("trust proxy", 1);
app.get("/health", (_, res) => { db.prepare("SELECT 1").get(); res.sendStatus(200); });
db.exec(
  "CREATE TABLE IF NOT EXISTS users(email PRIMARY KEY, salt, hash, data, version INTEGER DEFAULT 0); CREATE TABLE IF NOT EXISTS sessions(id PRIMARY KEY,email,expires)",
);
app.use(express.static("public"), express.json({ limit: "2mb" }));
require("./catalog.cjs")(app, rateLimit);
function startSession(req,res,email){
    let id = crypto.randomUUID();
    db.prepare("INSERT INTO sessions VALUES(?,?,?)").run(
      id,
      email,
      Date.now() + 2592000000,
    );
    res
      .cookie("sid", id, {
        httpOnly: true,
        sameSite: "strict",
        secure: req.secure || req.headers["x-forwarded-proto"] === "https",
        maxAge: 2592000000,
      })
      .sendStatus(200);
}
require("./google.cjs")(app,db,rateLimit,startSession);
app.post(
  "/account",
  rateLimit({ windowMs: 60000, limit: 15 }),
  async (req, res) => {
    const {password, register} = req.body || {};
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    if (
      typeof email != "string" ||
      !/^\S+@\S+\.\S+$/.test(email) ||
      typeof password != "string" ||
      password.length < 8
    )
      return res.sendStatus(400);
    let u = db.prepare("SELECT * FROM users WHERE email=?").get(email),
      salt = u?.salt || crypto.randomUUID(),
      hash = await require("node:util").promisify(crypto.scrypt)(
        password,
        salt,
        64,
      );
    if (register) {
      if (
        !db
          .prepare("INSERT OR IGNORE INTO users(email,salt,hash) VALUES(?,?,?)")
          .run(email, salt, hash).changes
      )
        return res.sendStatus(409);
    } else if (!u?.hash || !crypto.timingSafeEqual(u.hash, hash))
      return res.sendStatus(401);
    startSession(req,res,email);
  },
);
app.use("/data", (req, res, next) => {
  res.set("Cache-Control", "no-store");
  req.id = req.headers.cookie?.match(/(?:^|; )sid=([^;]+)/)?.[1] || "";
  req.user = db
    .prepare(
      "SELECT users.email,data,version FROM users JOIN sessions USING(email) WHERE id=? AND expires>?",
    )
    .get(req.id, Date.now());
  if (!req.user) return res.sendStatus(401);
  next();
});
app.get("/data", (q, r) => r.json(q.user));
app.delete("/data", (q, r) => {
  db.prepare("DELETE FROM sessions WHERE id=?").run(q.id);
  r.clearCookie("sid").sendStatus(200);
});
app.put("/data", (q, r) => {
  let { data, version, email } = q.body;
  if (email !== q.user.email || version !== q.user.version)
    return r.sendStatus(409);
  db.prepare("UPDATE users SET data=?,version=version+1 WHERE email=?").run(
    JSON.stringify(data),
    email,
  );
  r.sendStatus(200);
});
app.listen(process.env.PORT || 3000, process.env.RENDER === "true" ? "0.0.0.0" : "127.0.0.1");
