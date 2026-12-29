const $ = (s) => document.querySelector(s),
  dlg = $("dialog"),
  icon = (n) => `<i data-lucide="${n}"></i>`,
  esc = (s) =>
    String(s ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll('"', "&quot;"),
  buttons = (a, f, k) =>
    a
      .map(
        (x, i) =>
          `<button class="${i === k ? "on" : ""}" onclick="${f}(${i})">${x}</button>`,
      )
      .join("");
const date = () =>
    new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 10),
  Y = +date().slice(0, 4),
  formats = ["Físico", "E-book", "Audiolivro"],
  states = ["Todos", "Lendo", "Quero ler", "Lidos", "Desejados", "Na estante"],
  menus = ["Início", "Minha estante", "Estatísticas", "Desafios"];
let tab = 0,
  filter = 0,
  year = Y,
  slide = 0,
  user,
  db,
  query = "",
  kind = -1;
const catalog = [
  ["O Hobbit", "J.R.R. Tolkien", 336, "9788595084742", 1, 0, 146],
  ["1984", "George Orwell", 416, "9788535914849", 1, 1, 85],
  ["O Alquimista", "Paulo Coelho", 208, "9788584390670", 3, 0, 208],
  ["Eu, Robô", "Isaac Asimov", 320, "9788576572008", 2, 1, 0],
  [
    "Harry Potter e a Pedra Filosofal",
    "J.K. Rowling",
    264,
    "9788532530783",
    3,
    2,
    264,
  ],
  [
    "A sutil arte de ligar o f*da-se",
    "Mark Manson",
    224,
    "9788551002490",
    4,
    0,
    0,
  ],
  ["Essencialismo", "Greg McKeown", 272, "9788543102146", 3, 1, 272],
  [
    "Harry Potter e a Câmara Secreta",
    "J.K. Rowling",
    288,
    "9788532530790",
    5,
    0,
    0,
  ],
];
function demo() {
  let books = catalog.map(
    ([title, author, total, isbn, state, format, pages], id) => ({
      title,
      author,
      total,
      isbn,
      state,
      format,
      id,
      pages,
      owned: state !== 4,
    }),
  );
  return {
    books,
    logs: books
      .filter((b) => b.pages)
      .map((b) => ({
        id: b.id,
        date: date(),
        pages: b.pages,
        seconds: b.pages * 58,
        done: b.state === 3,
      })),
    goals: [{ year: Y, title: "Meta anual", unit: 0, n: 12 }],
  };
}
async function init() {
  let res = await fetch("/data");
  if (!res.ok && res.status !== 401) throw Error();
  user = res.ok ? await res.json() : null;
  db = user
    ? JSON.parse(user.data) || { books: [], logs: [], goals: [] }
    : JSON.parse(localStorage.demo || "null") || demo();
  render();
}
async function save() {
  try {
    if (!user) localStorage.demo = JSON.stringify(db);
    else if (
      !(
        await fetch("/data", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            data: db,
            email: user.email,
            version: user.version++,
          }),
        })
      ).ok
    )
      throw Error();
    dlg.close();
    render();
  } catch {
    alert(
      "Não foi possível salvar. Confira a conexão ou alterações em outro dispositivo. A página será atualizada.",
    );
    location.reload();
  }
}
const book = (id) => db.books.find((b) => b.id === id),
  logs = () => db.logs.filter((l) => +l.date.slice(0, 4) === year),
  count = () => logs().filter((l) => l.done).length,
  sum = (k) => logs().reduce((n, l) => n + l[k], 0),
  num = (n) => n.toLocaleString("pt-BR"),
  pct = (b) => Math.floor((b.pages * 100) / b.total),
  progress = (p) =>
    `<div class="progress"><div style="width:${Math.min(100, p)}%"></div></div>`;
function cover(b) {
  let src = Number.isSafeInteger(b.coverId) ? "/api/covers/"+b.coverId : catalog.some((c) => c[3] === b.isbn)
    ? b.isbn + ".jpg"
    : b.isbn
      ? "https://covers.openlibrary.org/b/isbn/" +
        b.isbn +
        "-M.jpg?default=false"
      : "";
  return (
    (src
      ? `<img class="cover" src="${esc(src)}" alt="${esc(b.title)}" onerror="this.nextElementSibling.style.display='grid';this.remove()">`
      : "") +
    `<div class="cover blank" style="display:${src ? "none" : "grid"}">${esc(b.title)}</div>`
  );
}
function go(i) {
  tab = i;
  filter = slide = 0;
  kind = -1;
  query = "";
  render();
  scrollTo(0, 0);
}
function render() {
  $("header").innerHTML =
    `<div class="bar"><button class="brand" onclick="go(0)"><img src="booq.svg" alt="booq."></button><nav>${buttons(
      menus.map(
        (m, i) =>
          icon(["house", "library-big", "chart-no-axes-column", "trophy"][i]) +
          m,
      ),
      "go",
      tab,
    )}</nav><div class="row actions"><button aria-label="Pesquisar" onclick="discover()">${icon("search")}</button><button class="btn" aria-label="Adicionar livro" onclick="discover()">${icon("plus")}<span>Adicionar livro</span></button><button class="avatar" aria-label="Minha conta" title="Minha conta" onclick="account()">${user ? esc(user.email.slice(0, 2).toUpperCase()) : icon("user-round")}</button></div></div>`;
  let reading = db.books.filter((b) => b.state === 1),
    b = reading[slide % reading.length],
    g = db.goals.find((g) => g.year === year && !g.unit);
  let metrics = [
    [count(), "Livros lidos", "book-open"],
    [num(sum("pages")), "Páginas lidas", "files"],
    [
      Math.floor(sum("seconds") / 3600) +
        "h " +
        Math.floor((sum("seconds") / 60) % 60) +
        "min",
      "Tempo de leitura",
      "clock-3",
    ],
    [g ? count() + " / " + g.n : "Definir", "Meta de livros", "target"],
  ];
  let stats = `<div class="stats">${metrics.map(([v, l, i], j) => `<div class="metric"><div class="bubble">${icon(i)}</div><div><b>${v}</b><span>${l}</span></div></div>`).join("")}</div>`;
  let hero = b
    ? `<div class="hero">${cover(b)}<div class="info"><div class="row eyebrow">${icon("book-open")} LEITURA ATUAL</div><h2>${esc(b.title)}</h2><p>${esc(b.author)}</p>${progress(pct(b))}<div class="row between caption"><span>${b.pages} de ${b.estimated?"≈ ":""}${b.total} páginas</span><b>${pct(b)}%</b></div><div class="row"><button class="btn" onclick="record(${b.id})">${icon("plus")}Registrar leitura</button><button class="glass" aria-label="Cronômetro" title="Cronômetro" onclick="timer(${b.id})">${icon("timer")}</button></div></div>${reading.length > 1 ? `<div class="row arrows">${[-1, 1].map((d) => `<button class="round" aria-label="${d < 0 ? "Anterior" : "Próximo"}" onclick="slide+=${reading.length + d};render()">${icon("chevron-" + (d < 0 ? "left" : "right"))}</button>`).join("")}</div>` : ""}</div>`
    : `<div class="hero"><div><h2>Qual é a próxima leitura?</h2><p>Escolha um livro para começar.</p><br><button class="btn" onclick="discover()">Adicionar livro</button></div></div>`;
  let years = Array.from(
    {
      length: Math.max(
        12,
        Y - Math.min(Y, ...db.logs.map((l) => +l.date.slice(0, 4))) + 1,
      ),
    },
    (_, i) => Y - i,
  );
  $("main").innerHTML =
    `<div class="row between heading"><h1>${tab ? menus[tab] : "Mais histórias, mais mundos."}</h1>${tab === 1 ? "" : `<div class="row year">${icon("calendar-days")}<select aria-label="Ano" onchange="year=+this.value;render()">${years.map((y) => `<option ${year === y ? "selected" : ""}>${y}</option>`).join("")}</select></div>`}</div>` +
    (tab === 0
      ? hero +
        stats +
        `<div class="row between"><h2>Minha estante</h2><button class="link" onclick="go(1)">Ver todos ${icon("arrow-right")}</button></div>`
      : "") +
    (tab < 2
      ? `${tab ? `<div class="row"><input placeholder="Buscar por título, autor ou ISBN" value="${esc(query)}" oninput="query=this.value;grid()"><select style="max-width:40%" onchange="kind=+this.value;grid()">${["Formatos", ...formats].map((f, i) => `<option value="${i - 1}" ${kind === i - 1 ? "selected" : ""}>${f}</option>`).join("")}</select></div>` : ""}<div class="tabs">${buttons([...states, "Possuo"], "filterBy", filter)}</div><section></section>`
      : tab === 2
        ? stats + report()
        : challenges());
  if (tab < 2) grid();
  if (!user)
    $("main").insertAdjacentHTML(
      "beforeend",
      '<div class="panel"><p>Biblioteca de demonstração · Alterações salvas neste navegador.</p><br><button class="link" onclick="account()">Entrar ou criar conta</button></div>',
    );
  lucide.createIcons();
}
function filterBy(i) {
  filter = i;
  render();
  $(".tabs .on").scrollIntoView({ block: "nearest", inline: "nearest" });
}
function grid() {
  let a = db.books.filter(
    (b) =>
      (!filter || (filter === 6 ? b.owned : b.state === filter)) &&
      (kind < 0 || kind === b.format) &&
      [b.title, b.author, b.isbn]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  $("section").innerHTML = cards(tab ? a : a.slice(0, 6));
}
function cards(a) {
  return a.length
    ? `<div class="grid">${a.map((b) => `<button class="book" onclick="detail(${b.id})">${cover(b)}<b>${esc(b.title)}</b><small>${esc(b.author)}</small><small>${b.estimated?"≈ ":""}${b.total} páginas</small></button>`).join("")}</div>`
    : '<p class="panel">Nenhum livro encontrado.</p>';
}
function report() {
  let a = logs()
    .filter((l) => l.done)
    .map((l) => book(l.id));
  return `<h2>Concluídos em ${year}</h2><div class="tabs">${["Físicos", "E-books", "Audiolivros"].map((x, i) => `<span>${x} · ${a.filter((b) => b.format === i).length}</span>`).join("")}</div>${cards(a)}<h2>Diário de leitura</h2><div class="panel">${
    logs()
      .sort((a, b) => b.date.localeCompare(a.date))
      .map(
        (l) =>
          `<div class="row between log"><span>${l.date.split("-").reverse().join("/")} · ${esc(book(l.id).title)}</span><small>${l.pages} pág. · ${time(l.seconds)}</small></div>`,
      )
      .join("") || "Nenhum registro."
  }</div>`;
}
function pop(title, body) {
  dlg.innerHTML =
    `<div class="row between"><h2>${esc(title)}</h2><button aria-label="Fechar" onclick="dlg.close()">${icon("x")}</button></div>` +
    body;
  lucide.createIcons();
  if (!dlg.open) dlg.showModal();
}
function searchBooks() {
  pop(
    "Buscar na estante",
    '<form onsubmit="event.preventDefault();go(1);query=this.q.value;dlg.close();render()"><input name="q" placeholder="Título, autor ou ISBN" autofocus required><button class="btn">Pesquisar</button></form>',
  );
}
let identityScript;
function loadGoogle(){
  if(!identityScript)identityScript=new Promise((resolve,reject)=>{
    const script=document.createElement("script");
    script.src="https://accounts.google.com/gsi/client?hl=pt-BR";
    script.onload=resolve;
    script.onerror=()=>{identityScript=null;reject(new Error("Google indisponível"))};
    document.head.append(script);
  });
  return identityScript;
}
async function showGoogle(register){
  const area=$("#googleAccount"),status=area.querySelector("small"),slot=area.querySelector("div");
  const link=!!user;
  try{
    const response=await fetch("/auth/google",{cache:"no-store"});
    if(!response.ok) throw Error();
    const config=await response.json();
    if(!area.isConnected)return;
    if(!config.enabled){
      area.innerHTML='<details><summary>Continuar com Google · Configurar</summary><p>Para ativar o Google neste servidor, siga o guia GOOGLE.md na pasta do booq. O acesso por e-mail já está disponível.</p></details>';
      return;
    }
    if(config.linked){status.textContent="Conta Google vinculada";return}
    await loadGoogle();
    if(!area.isConnected)return;
    status.textContent=link?"Para vincular, selecione a conta Google com este mesmo e-mail.":"";
    const googleId=window.google.accounts.id;
    googleId.initialize({
      client_id:config.clientId,nonce:config.nonce,ux_mode:"popup",
      auto_select:false,context:register?"signup":"signin",
      callback:async({credential})=>{
        if(!area.isConnected)return;
        status.textContent="Confirmando sua conta…";
        try{
          const response=await fetch("/auth/google",{
            method:"POST",headers:{"Content-Type":"application/json"},
            body:JSON.stringify({credential,link})
          });
          if(response.ok){location.reload();return}
          status.textContent=({
            403:"Entre com o mesmo e-mail da sua conta booq.",
            409:link?"Conta já vinculada. Atualize a página.":"Esse e-mail já tem uma estante. Entre com a senha e vincule o Google em Minha conta.",
            429:"Muitas tentativas. Aguarde um minuto."
          })[response.status] || "Não foi possível validar o Google. Feche e abra esta janela para tentar de novo.";
        } catch {status.textContent="Falha de conexão. Tente novamente."}
      }
    });
    googleId.renderButton(slot,{theme:"outline",size:"large",shape:"pill",text:"continue_with",
      locale:"pt-BR",width:Math.min(380,Math.floor(area.clientWidth))});
  }catch{status.textContent="Google indisponível. Confira a conexão ou use seu e-mail."}
}
function account(register=false){
  const googleArea='<section id="googleAccount"><div></div><small role="status">Carregando Google…</small></section>';
  pop(user?"Minha conta":register?"Criar conta":"Entrar",
    user ? `<p>${esc(user.email)}</p>${googleArea}<button class="btn" onclick="logout()">Sair</button>`
    : `<p>${register?"Sua nova estante começa vazia. Os exemplos ficam na demonstração.":"Acesse sua estante e seu histórico de leitura."}</p>
      ${googleArea}<div class="orEmail">ou use seu e-mail</div>
      <form onsubmit="event.preventDefault();login(this,${register})">
      <label for="email">E-mail</label><input id="email" name="email" type="email" required autocomplete="email" placeholder="voce@exemplo.com">
      <label for="password">Senha</label><input id="password" name="password" type="password" required minlength="8" autocomplete="${register?'new-password':'current-password'}" placeholder="Mínimo de 8 caracteres">
      <button class="btn">${register?"Criar conta":"Entrar"}</button></form>
      <button class="link" onclick="account(${!register})">${register?"Já tenho conta":"Criar conta"}</button>`);
  showGoogle(register);
}
async function login(f, register) {
  let res = await fetch("/account", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: f.email.value.trim().toLowerCase(),
      password: f.password.value,
      register,
    }),
  });
  if (res.ok) location.reload();
  else
    alert(
      res.status === 409
        ? "E-mail cadastrado."
        : res.status === 429
          ? "Aguarde um minuto."
          : "Verifique o e-mail e a senha.",
    );
}
async function logout() {
  await fetch("/data", { method: "DELETE" });
  location.reload();
}
const opts = (a, k) =>
  a
    .map(
      (x, i) =>
        `<option value="${i}" ${i === k ? "selected" : ""}>${x}</option>`,
    )
    .join("");
function edit(id, preset) {
  let b = preset || book(id) || { state: 1, owned: true };
  pop(
    id != null ? "Editar livro" : preset ? "Confirmar livro" : "Adicionar livro",
    `<form onsubmit="event.preventDefault();putBook(this,${id})"><label>ISBN</label><div class="row"><input name="isbn" value="${esc(b.isbn)}" placeholder="ISBN-10 ou ISBN-13"><button type="button" class="link" style="width:auto;margin:0" onclick="lookup(this.form)">Buscar</button></div><small id="hint"></small><label>Título</label><input name="titleText" required maxlength="180" value="${esc(b.title)}"><label>Autor</label><input name="author" required value="${esc(b.author)}"><label>Páginas</label><input type="number" name="total" required min="${b.pages || 1}" max="999999" value="${esc(b.total)}"><small id="pageHint" role="status"></small><label>Formato</label><select name="format">${opts(formats, b.format)}</select><label>Situação</label><select name="state" ${b.state === 3 ? "disabled" : ""} onchange="this.form.owned.checked=this.value!=4">${opts(states, b.state).replace('<option value="0"', '<option hidden value="0"')}</select><label><input type="checkbox" name="owned" style="width:auto" ${b.owned ? "checked" : ""}> Tenho este livro</label><label>Data de conclusão (se lido)</label><input type="date" name="day" min="${latest(id)}" max="${date()}" value="${db.logs.find((l) => l.id === id && l.done)?.date || date()}" required><button class="btn">Salvar livro</button></form>`,
  );
  const f=$("dialog form");
  f.dataset.previousISBN=b.isbn||"";
  f.dataset.estimated=b.estimated?"yes":"";
  const hint=$("#pageHint");
  let pending;
  f.querySelector(".link").onclick=()=>{clearTimeout(pending);lookup(f)};
  f.total.oninput=()=>{
    clearTimeout(pending);
    f.dataset.estimated="";
    hint.textContent="";
    f.dataset.revision=String(1+Number(f.dataset.revision||0));
    f.querySelector(".btn").disabled=false;
  };
  f.isbn.oninput=()=>{
    clearTimeout(pending);
    f.dataset.revision=String(1+Number(f.dataset.revision||0));
    f.querySelector(".btn").disabled=false;
    hint.textContent="";
    if(valid(isbn(f))) pending=setTimeout(()=>lookup(f),450);
  };
  if(id==null && preset && (!b.total || b.estimated)) lookup(f,b);
  else if(b.estimated) hint.textContent="Estimativa da obra. Confira sua edição.";
}
function isbn(f) {
  return f.isbn.value.toUpperCase().replace(/[\s-]/g, "");
}
function valid(s) {
  return (
    /^(\d{13}|\d{9}[\dX])$/.test(s) &&
    [...s].reduce(
      (n, c, i) =>
        n + (c === "X" ? 10 : +c) * (s.length === 10 ? 10 - i : i % 2 ? 3 : 1),
      0,
    ) %
      (s.length === 10 ? 11 : 10) ===
      0
  );
}
async function lookup(f,b=null) {
  if(!f.isConnected)return;
  const code=isbn(f), hint=f.querySelector("#pageHint"), button=f.querySelector(".btn");
  const revision=f.dataset.revision=String(1+Number(f.dataset.revision||0));
  const local=catalog.find(c=>c[3]===code);
  let key;
  if(valid(code)) key="isbn="+code;
  else if(b?.editionKey) key="edition="+encodeURIComponent(b.editionKey);
  else if(b?.volumeId) key="volume="+encodeURIComponent(b.volumeId);
  else if(!b){hint.textContent="Confira o ISBN.";return}
  const oldTitle=f.titleText.value,oldAuthor=f.author.value;
  if(!b && code!==f.dataset.previousISBN){
    f.total.value="";
    f.dataset.estimated="";
    delete f.dataset.coverId;
  }
  f.dataset.previousISBN=code;
  button.disabled=true;
  hint.textContent="Consultando páginas da edição…";
  let result;
  try {
    if(local)result={title:local[0],author:local[1],total:local[2]};
    else if(key){
      const r=await fetch("/api/edition?"+key,{signal:AbortSignal.timeout(14000)});
      if(r.ok) result=await r.json();
    }
  } catch {}
  if(!f.isConnected || revision!==f.dataset.revision)return;
  button.disabled=false;
  if(result?.isbn && valid(result.isbn)){
    f.isbn.value=result.isbn;
    f.dataset.previousISBN=result.isbn;
  }
  if(!b){
    if(result?.title && f.titleText.value===oldTitle)f.titleText.value=result.title;
    if(result?.author && f.author.value===oldAuthor)f.author.value=result.author;
  }
  if(result?.total){
    f.total.value=result.total;
    f.dataset.estimated="";
    hint.textContent="Preenchido automaticamente para esta edição.";
  } else if(f.dataset.estimated){
    hint.textContent="Estimativa da obra. Confira sua edição.";
  } else {
    hint.textContent=f.total.value?"Confira o total da sua edição.":"Catálogo sem contagem disponível. Informe as páginas.";
  }
}
function latest(id) {
  return (
    db.logs
      .filter((l) => l.id === id && !l.done)
      .map((l) => l.date)
      .sort()
      .pop() || "1900-01-01"
  );
}
function putBook(f, id) {
  if (isbn(f) && !valid(isbn(f))) return alert("Confira o ISBN.");
  let b = book(id) || { pages: 0, id: Date.now() };
  if (id == null) db.books.unshift(b);
  Object.assign(b, {
    title: f.titleText.value.trim(),
    author: f.author.value.trim(),
    total: +f.total.value,
    estimated: f.dataset.estimated==="yes",
    format: +f.format.value,
    state: +f.state.value,
    owned: f.owned.checked,
    coverId: Number(f.dataset.coverId) || (isbn(f) === b.isbn ? b.coverId : undefined),
    isbn: isbn(f),
  });
  if (b.state === 3) {
    let l = db.logs.find((l) => l.id === b.id && l.done);
    if (l) {
      l.date = f.day.value;
      l.pages += b.total - b.pages;
    } else
      db.logs.push({
        id: b.id,
        date: f.day.value,
        pages: b.total - b.pages,
        seconds: 0,
        done: true,
      });
    b.pages = b.total;
  }
  filter = 0;
  kind = -1;
  query = "";
  slide = 0;
  save();
}
function detail(id) {
  let b = book(id);
  pop(
    b.title,
    `${cover(b)}<p>${esc(b.author)} · ${formats[b.format]} · ${states[b.state]}</p><p>${b.pages} de ${b.estimated?"≈ ":""}${b.total} páginas · ${pct(b)}%</p>${b.isbn ? "<p>ISBN " + b.isbn + "</p>" : ""}${b.state === 3 ? "" : `<button class="btn" onclick="record(${id})">Registrar leitura</button><button class="btn outline" onclick="timer(${id})">Cronômetro</button>`}<button class="link" onclick="edit(${id})">Editar livro</button><button class="link danger" onclick="removeBook(${id})">Excluir livro</button>`,
  );
}
function removeBook(id) {
  if (confirm("Excluir este livro e todos os seus registros?")) {
    db.books = db.books.filter((b) => b.id !== id);
    db.logs = db.logs.filter((l) => l.id !== id);
    save();
  }
}
const time = (n) =>
  [Math.floor(n / 3600), Math.floor(n / 60) % 60, n % 60]
    .map((x) => String(x).padStart(2, 0))
    .join(":");
let ticker;
function timer(id) {
  let b = book(id),
    key = "timer-" + (user?.email || "demo") + "-" + id;
  let t = JSON.parse(localStorage[key] || "null") || { elapsed: 0, start: 0 };
  let seconds = () =>
    Math.floor((t.elapsed + (t.start ? Date.now() - t.start : 0)) / 1000);
  pop(
    "Cronômetro",
    `<p>${esc(b.title)} · Página inicial ${b.pages}</p><div class="clock"></div><button class="btn" id="toggle"></button><button class="btn outline" id="finish">Encerrar e registrar</button><button class="link" id="reset">Zerar cronômetro</button>`,
  );
  clearInterval(ticker);
  function tick() {
    if (!dlg.open || !$(".clock")) return clearInterval(ticker);
    $(".clock").textContent = time(seconds());
    $("#toggle").textContent = t.start
      ? "Pausar"
      : t.elapsed
        ? "Continuar"
        : "Iniciar";
  }
  function sync() {
    localStorage[key] = JSON.stringify(t);
    tick();
  }
  $("#toggle").onclick = () => {
    if (t.start) {
      t.elapsed += Date.now() - t.start;
      t.start = 0;
    } else t.start = Date.now();
    sync();
  };
  $("#reset").onclick = () => {
    t = { elapsed: 0, start: 0 };
    sync();
  };
  $("#finish").onclick = () => {
    if (t.start) $("#toggle").click();
    record(id, seconds(), key);
  };
  tick();
  ticker = setInterval(tick, 300);
}
function record(id, seconds = 0, key = "") {
  let b = book(id);
  pop(
    "Registrar leitura",
    `<p>${esc(b.title)} · ${b.pages} de ${b.estimated?"≈ ":""}${b.total} páginas</p>${key ? "<p>Tempo " + time(seconds) + "</p>" : ""}<form><label>Data da leitura</label><input name="day" type="date" min="${latest(id)}" max="${date()}" value="${date()}" required><label>Como registrar?</label><select name="mode">${opts(["Páginas lidas no dia", "Porcentagem lida no dia", "Página final"], key ? 2 : 0)}</select><label>Quantidade</label><input type="number" min="0.01" step="0.01" name="amount" required><p id="result"></p><button class="btn">Salvar leitura</button></form>`,
  );
  let f = $("dialog form");
  function pages() {
    let n = +f.amount.value;
    return [n, Math.round((n * b.total) / 100), n - b.pages][f.mode.value];
  }
  f.oninput = () => {
    let n = pages();
    $("#result").textContent =
      n > 0 && Number.isInteger(n) && b.pages + n <= b.total
        ? n +
          " páginas · " +
          Math.floor((100 * (b.pages + n)) / b.total) +
          "% do livro" +
          (seconds ? " · " + ((3600 * n) / seconds).toFixed(1) + " pág/h" : "")
        : "Confira a quantidade informada.";
  };
  f.onsubmit = (e) => {
    e.preventDefault();
    let n = pages();
    if (
      n <= 0 ||
      !Number.isInteger(n) ||
      b.pages + n > b.total ||
      (f.mode.value === "1" && +f.amount.value > 100)
    )
      return alert("Informe uma quantidade válida para as páginas restantes.");
    b.pages += n;
    b.state = b.pages === b.total ? 3 : 1;
    db.logs.push({
      date: f.day.value,
      id,
      pages: n,
      seconds,
      done: b.state === 3,
    });
    if (key) localStorage.removeItem(key);
    save();
  };
}
const units = ["livros", "páginas", "minutos"];
function challenges() {
  return (
    `<button class="btn" onclick="goal()">+ Novo desafio</button>` +
    db.goals
      .map((g, i) => {
        let v = [count(), sum("pages"), Math.floor(sum("seconds") / 60)][
          g.unit
        ];
        return g.year === year
          ? `<div class="panel"><div class="row between"><h2>${esc(g.title)}</h2><button class="link" onclick="goal(${i})">Editar</button></div>${progress((v / g.n) * 100)}${v} de ${g.n} ${units[g.unit]} ${v >= g.n ? " · Concluído!" : ""}</div>`
          : "";
      })
      .join("")
  );
}
function goal(i) {
  let g = db.goals[i] || {};
  pop(
    "Desafio de " + year,
    `<form><label>Nome</label><input name="goalName" required value="${esc(g.title)}"><label>Unidade</label><select name="unit">${opts(units, g.unit)}</select><label>Meta anual</label><input type="number" required min="1" name="n" value="${esc(g.n)}"><button class="btn">Salvar desafio</button></form>${g.title ? `<button class="link danger" onclick="db.goals.splice(${i},1);save()">Excluir desafio</button>` : ""}`,
  );
  let f = $("dialog form");
  f.onsubmit = (e) => {
    e.preventDefault();
    db.goals[i ?? db.goals.length] = {
      year,
      title: f.goalName.value,
      n: +f.n.value,
      unit: +f.unit.value,
    };
    save();
  };
}
init().catch((e) => {
  console.error(e);
  $("main").textContent =
    "Não foi possível abrir a biblioteca. Recarregue a página.";
});

const normalizeTitle = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
function discover(initial="") {
  pop("Buscar livros", `
    <form id="find"><div class="row finder">${icon("search")}
      <input type="search" maxlength="140" aria-label="Título do livro" placeholder="Digite o título do livro" autofocus>
      <button>Buscar</button></div></form>
    <div class="row between shortcuts">
      <button id="manual">${icon("plus")} Cadastro manual</button>
      <button onclick="searchBooks()">Buscar na estante</button>
    </div>
    <div id="message" role="status"></div><div id="matches"></div>`);
  const form=$("#find"), field=$("#find input"), message=$("#message"), results=$("#matches");
  let debounce, controller;
  field.value=initial;
  field.focus();
  $("#manual").onclick=()=>edit();
  const local=catalog.map(([title,author,total,isbn])=>({title,author,total,isbn}));
  function show(items) {
    results.replaceChildren();
    const seen=new Set();
    for (const item of items) {
      const b={...item,isbn:valid(item.isbn)?item.isbn:""};
      const key=b.isbn || [normalizeTitle(b.title),normalizeTitle(b.author)].join("|");
      if(seen.has(key)) continue;
      seen.add(key);
      const existing=db.books.find(x=>b.isbn && x.isbn ? x.isbn===b.isbn :
        normalizeTitle(x.title)===normalizeTitle(b.title) && normalizeTitle(x.author)===normalizeTitle(b.author));
      const row=document.createElement("article");
      row.className="match";
      const details=[b.edition,b.total?(b.estimated?"≈ ":"")+b.total+" pág.":"",b.source].filter(Boolean);
      row.innerHTML=cover(b)+`<div><h3>${esc(b.title)}</h3><p>${esc(b.author || "Autor não informado")}</p>
        <small>${esc(details.join(" · "))}</small><div class="choices"></div></div>`;
      const action=(label,fn)=>{
        const button=document.createElement("button");
        button.textContent=label;
        button.onclick=fn;
        row.querySelector(".choices").append(button);
      };
      if(existing) {
        action(states[existing.state]+" · Ver livro",()=>detail(existing.id));
      }
      for(const [state,label] of [[5,"Na estante"],[3,"Já li"],[2,"Quero ler"]]){
        if(existing && (existing.state===state || existing.state===3 || existing.state===1)) continue;
        action(label,()=>{
          const target=existing || b;
          edit(existing?.id,{...target,state,owned:state===5 || !!existing?.owned});
          const f=$("dialog form");
          f.state.value=state;
          f.owned.checked=state===5 || !!existing?.owned;
          if(!existing && b.coverId) f.dataset.coverId=b.coverId;
          const note=document.createElement("p");
          note.className="checkEdition";
          note.textContent=
            (state===3?"Confirme a data de conclusão para o resumo anual.":"");
          f.prepend(note);
          const back=document.createElement("button");
          back.type="button";back.className="link";back.textContent="Voltar aos resultados";
          back.onclick=()=>discover(field.value);
          f.append(back);
          f.day.required=state===3;
          f.state.addEventListener("change",()=>{f.day.required=f.state.value==="3"});
          f.onsubmit=e=>{
            e.preventDefault();
            if(!f.reportValidity())return;
            tab=1;
            if (isbn(f) && !valid(isbn(f))) return alert("Confira o ISBN.");
            f.querySelector(".btn").disabled=true;
            putBook(f,existing?.id);
          };
          dlg.scrollTop=0;
        });
      }
      results.append(row);
    }
  }
  function update(immediate=false) {
    clearTimeout(debounce);
    controller?.abort();
    const title=field.value.trim();
    const matches=local.filter(b=>normalizeTitle(b.title).includes(normalizeTitle(title)));
    show(title?matches:local.slice(0,3));
    message.textContent=title?"Buscando nos catálogos…":"Sugestões para sua estante";
    if(!title)return;
    const request=controller=new AbortController();
    debounce=setTimeout(async()=>{
      if(!form.isConnected)return;
      try {
        const r=await fetch("/api/books?title="+encodeURIComponent(title),{signal:request.signal});
        if(!r.ok)throw Error();
        const {books,partial}=await r.json();
        if(request.signal.aborted || !form.isConnected)return;
        show([...matches,...books]);
        const n=results.childElementCount;
        message.textContent=(n?n+(n===1?" resultado":" resultados"):"Nenhum título encontrado. Tente outro nome ou cadastre manualmente.")+
          (partial?" · Um catálogo está indisponível.":"");
      } catch {
        if(!request.signal.aborted)message.textContent="Busca online indisponível. Tente novamente ou use o cadastro manual.";
      }
    },immediate?0:550);
  }
  form.onsubmit=e=>{e.preventDefault();update(true)};
  field.oninput=()=>update();
  update(!!initial);
}
