const {OAuth2Client} = require("google-auth-library");
const {randomUUID} = require("node:crypto");

module.exports = function googleLogin(app, db, rateLimit, startSession) {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const enabled = /^[0-9]+-[\w-]+\.apps\.googleusercontent\.com$/.test(clientId || "");
  const client = new OAuth2Client(clientId);
  db.exec("CREATE TABLE IF NOT EXISTS google_accounts(subject TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL REFERENCES users(email))");
  const cookie = (req, name) => req.headers.cookie?.split(/;\s*/).find(c=>c.startsWith(name+"="))?.slice(name.length+1);
  const session = req => db.prepare("SELECT email FROM sessions WHERE id=? AND expires>?").get(cookie(req,"sid")||"",Date.now());
  const linked = email => db.prepare("SELECT subject FROM google_accounts WHERE email=?").get(email);
  app.get("/auth/google", (req,res)=>{
    res.set("Cache-Control","no-store");
    if(!enabled) return res.json({enabled:false});
    const user = session(req);
    if(user && linked(user.email)) return res.json({enabled:true,linked:true});
    const nonce = randomUUID();
    res.cookie("google_nonce",nonce,{httpOnly:true,secure:req.secure,sameSite:"strict",maxAge:600000,path:"/auth/google"});
    res.json({enabled:true,clientId,nonce});
  });
  app.post("/auth/google",rateLimit({windowMs:60000,limit:15}),async(req,res)=>{
    if(!enabled) return res.sendStatus(503);
    const nonce = cookie(req,"google_nonce");
    const {credential,link} = req.body || {};
    if(!req.is("application/json") || !nonce || typeof credential!=="string" || credential.length>10000)
      return res.sendStatus(400);
    let payload;
    try {
      const ticket = await client.verifyIdToken({idToken:credential,audience:clientId});
      payload = ticket.getPayload();
    } catch {return res.sendStatus(401)}
    if(!payload?.sub || payload.email_verified!==true || payload.nonce!==nonce ||
        typeof payload.email!=="string" || !/^\S+@\S+\.\S+$/.test(payload.email))
      return res.sendStatus(401);
    const email=payload.email.trim().toLowerCase();
    const current=session(req);
    const known=db.prepare("SELECT email FROM google_accounts WHERE subject=?").get(payload.sub);
    if(link===true) {
      if(current?.email!==email) return res.sendStatus(403);
      if(known || linked(email)) return res.sendStatus(409);
      db.prepare("INSERT INTO google_accounts(subject,email) VALUES(?,?)").run(payload.sub,email);
    } else {
      if(current) return res.sendStatus(409);
      if(!known) {
        // An email match alone never grants access to an existing library.
        if(db.prepare("SELECT 1 FROM users WHERE email=? COLLATE NOCASE").get(email)) return res.sendStatus(409);
        db.exec("BEGIN IMMEDIATE");
        try {
          db.prepare("INSERT INTO users(email) VALUES(?)").run(email);
          db.prepare("INSERT INTO google_accounts(subject,email) VALUES(?,?)").run(payload.sub,email);
          db.exec("COMMIT");
        } catch(e){db.exec("ROLLBACK");throw e}
      }
    }
    res.clearCookie("google_nonce",{path:"/auth/google"});
    if(current)db.prepare("DELETE FROM sessions WHERE id=?").run(cookie(req,"sid"));
    startSession(req,res,known?.email || email);
  });
};
