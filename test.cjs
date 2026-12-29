const { chromium } = require("playwright");
(async () => {
  let b = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  let p = await b.newPage();
  p.on("pageerror", console.error);
  p.on("console", (m) => console.log(m.text().slice(0, 140)));
  p.on("dialog", (d) => {
    console.log(d.message());
    d.dismiss();
  });
  p.setDefaultTimeout(3000);
  await p.goto("http://localhost:3000");
  await p.waitForTimeout(500);
  for (let width of [1360, 390]) {
    await p.setViewportSize({ width, height: 900 });
    await p.screenshot({ path: width + ".png" });
  }
  await p.click(".glass");
  await p.click("#toggle");
  await p.waitForTimeout(1050);
  await p.click("#finish");
  await p.fill("[name=amount]", "160");
  await p.click("dialog .btn");
  console.log(await p.innerText(".caption"));
  let email = Date.now() + "@example.org";
  async function login(newUser) {
    await p.click(".avatar");
    if (newUser) await p.click("dialog .link");
    await p.fill("[name=email]", email);
    await p.fill("[name=password]", "testingpassword");
    await p.click("dialog .btn");
    await p.waitForSelector('.avatar:text("' + email.slice(0, 2) + '")');
  }
  await login(true);
  await p.click(".actions .btn");
  await p.click("#manual");
  await p.fill("[name=isbn]", "9788595084742");
  await p.click("dialog .link");
  await p.click("dialog .btn");
  await p.click(".info .btn");
  await p.selectOption("[name=mode]", "1");
  await p.fill("[name=amount]", "25");
  await p.click("dialog .btn");
  await p.waitForSelector("dialog", { state: "hidden" });
  p = await b.newPage();
  p.setDefaultTimeout(3000);
  await p.goto("http://localhost:3000");
  await login(false);
  require("assert").match(await p.innerText(".caption"), /84 de 336/);
  console.log(await p.innerText(".caption"));
  await p.click("nav button:last-child");
  await p.click("main .btn");
  await p.fill("[name=goalName]", "Ler");
  await p.fill("[name=n]", "10");
  await p.click("dialog .btn");
  console.log(await p.innerText(".panel"));
  await b.close();
})().catch((e) => {
  console.log(e.message.slice(0, 400));
  process.exit(1);
});
