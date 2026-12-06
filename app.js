const $ = (s, r = document) => r.querySelector(s),
  $$ = (s, r = document) => [...r.querySelectorAll(s)];

const esc = s =>
  String(s).replace(/[&<>"']/g, c =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])
  );

const load = (k, d = null) => {
  try {
    return JSON.parse(localStorage.getItem(k)) ?? d;
  } catch {
    return d;
  }
};

const save = (k, v) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {}
};

const AV = ["🐠", "🫧", "🌿", "☁️", "🌊", "☀️", "🐬", "🍃"],
  GAMES = { bubbles: "Пузыри", fish: "Рыбка", memory: "Мемори", quiz: "Викторина" };

async function hash(t) {
  if (window.crypto && crypto.subtle) {
    const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t));
    return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
  }
  return btoa(unescape(encodeURIComponent(t)));
}

const users = () => load("fa_users", {});

const me = () => {
  const n = load("fa_session"),
    u = users()[n];
  return u ? { name: n, ...u } : null;
};

const best = (u, g) => (u.scores && u.scores[g]) || (g === "bubbles" && u.best) || 0;

const stat = (u, k) => (u.stats && u.stats[k]) || 0;

function patch(fn) {
  const n = load("fa_session"),
    all = users();
  if (!all[n]) return;
  fn(all[n]);
  save("fa_users", all);
}

function bump(k, n = 1) {
  patch(u => {
    u.stats = u.stats || {};
    u.stats[k] = (u.stats[k] || 0) + n;
  });
  unlock();
}

const ACH = [
  ["hi", "Первый шаг", "Создать аккаунт", () => true],
  ["pop", "Пузырьковый маньяк", "Лопнуть 100 пузырей", u => stat(u, "popped") >= 100],
  ["b100", "Король пузырей", "100 очков в «Пузырях»", u => best(u, "bubbles") >= 100],
  ["f8", "Рыбак", "Найти 8 рыбок за раунд", u => best(u, "fish") >= 8],
  ["m80", "Хорошая память", "80 очков в «Мемори»", u => best(u, "memory") >= 80],
  ["q100", "Знаток эпохи", "5 из 5 в викторине", u => best(u, "quiz") >= 100],
  ["wall", "Дизайнер", "Скачать свои обои", u => stat(u, "wall") >= 1],
  ["cm", "Голос сообщества", "Оставить комментарий", u => stat(u, "comments") >= 1],
];

function unlock() {
  const u = me();
  if (!u) return;
  const have = u.ach || [],
    nw = ACH.filter(a => !have.includes(a[0]) && a[3](u));
  if (!nw.length) return;
  patch(x => {
    x.ach = [...have, ...nw.map(a => a[0])];
  });
  toast("Достижение: " + nw.map(a => a[1]).join(", "));
}

function toast(t) {
  let e = $("#toast");
  if (!e) {
    e = document.createElement("div");
    e.id = "toast";
    e.setAttribute("role", "status");
    document.body.append(e);
  }
  e.textContent = t;
  e.classList.add("show");
  clearTimeout(e._t);
  e._t = setTimeout(() => e.classList.remove("show"), 3200);
}

// звук
let ac;
const snd = () => load("fa_sound", true);

function sfx(t) {
  if (!snd()) return;
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    const o = ac.createOscillator(),
      g = ac.createGain(),
      n = ac.currentTime,
      f = { pop: [700, 200], ok: [520, 880], bad: [220, 140], tick: [900, 700] }[t] || [600, 300];
    o.frequency.setValueAtTime(f[0], n);
    o.frequency.exponentialRampToValueAtTime(f[1], n + 0.12);
    g.gain.setValueAtTime(0.12, n);
    g.gain.exponentialRampToValueAtTime(0.001, n + 0.14);
    o.connect(g).connect(ac.destination);
    o.start(n);
    o.stop(n + 0.15);
  } catch {}
}

document.addEventListener("click", e => {
  if (e.target.closest(".btn")) sfx("tick");
});

// тема, меню, фон
const setTheme = t => {
  document.documentElement.dataset.theme = t;
  save("fa_theme", t);
};
setTheme(load("fa_theme", "sky"));

function nav() {
  const P = [
      ["index.html", "Главная"],
      ["history.html", "История"],
      ["gallery.html", "Галерея"],
      ["wallpaper.html", "Обои"],
      ["play.html", "Игры"],
      ["board.html", "Рейтинг"],
      ["guest.html", "Гостевая"],
      ["account.html", "Аккаунт"],
    ],
    cur = location.pathname.split("/").pop() || "index.html",
    u = me();

  $("header").innerHTML =
    `<a class="logo" href="index.html">Aero Space</a><button class="btn burger" aria-expanded="false" aria-controls="nv">Меню</button><nav id="nv">` +
    P.map(([h, t]) => `<a href="${h}"${h === cur ? ' class="on"' : ""}>${t}</a>`).join("") +
    `<select id="theme" aria-label="Тема"><option value="sky">Небо</option><option value="sunset">Закат</option><option value="ocean">Океан</option></select>` +
    `<button class="btn mini" id="snd" aria-pressed="${snd()}">${snd() ? "Звук включён" : "Звук выключен"}</button>` +
    (u ? `<span class="me">${AV[u.av || 0]} ${esc(u.name)}</span>` : "") +
    `</nav>`;

  $("#theme").value = load("fa_theme", "sky");
  $("#theme").onchange = e => setTheme(e.target.value);
  $("#snd").onclick = () => {
    save("fa_sound", !snd());
    nav();
  };
  $(".burger").onclick = e => {
    const o = $("#nv").classList.toggle("open");
    e.target.setAttribute("aria-expanded", o);
  };
}
nav();

(() => {
  const bg = document.createElement("div");
  bg.className = "bg";
  for (let i = 0; i < 14; i++) {
    const b = document.createElement("i"),
      s = 20 + Math.random() * 60;
    b.style.cssText = `width:${s}px;height:${s}px;left:${Math.random() * 100}%;animation-duration:${10 + Math.random() * 14}s;animation-delay:${-Math.random() * 20}s`;
    bg.append(b);
  }
  document.body.append(bg);
})();

// комментарии
function comments(box) {
  const key = "fa_c_" + box.dataset.key;

  const draw = () => {
    const u = me(),
      list = load(key, []);

    box.innerHTML =
      `<h2>Комментарии</h2>` +
      (u
        ? `<form><label for="ct">Ваш комментарий</label><textarea id="ct" maxlength="300" required></textarea><p><button class="btn">Отправить</button></p></form>`
        : `<p>Чтобы писать, <a href="account.html">войдите или зарегистрируйтесь</a>.</p>`) +
      `<ul class="cm"></ul>`;

    const ul = $(".cm", box);
    if (!list.length) ul.innerHTML = "<li>Пока пусто. Напишите первым.</li>";

    list
      .map((c, i) => [c, i])
      .reverse()
      .forEach(([c, i]) => {
        const li = document.createElement("li"),
          h = document.createElement("b"),
          t = document.createElement("small"),
          p = document.createElement("p");
        h.textContent = AV[c.av || 0] + " " + c.n;
        t.textContent = " " + new Date(c.t).toLocaleString("ru-RU");
        p.textContent = c.x;
        li.append(h, t, p);
        if (u && u.name === c.n) {
          const d = document.createElement("button");
          d.className = "btn mini";
          d.textContent = "Удалить";
          d.onclick = () => {
            list.splice(i, 1);
            save(key, list);
            draw();
          };
          li.append(d);
        }
        ul.append(li);
      });

    const f = $("form", box);
    if (f)
      f.onsubmit = e => {
        e.preventDefault();
        const x = $("#ct").value.trim();
        if (!x) return;
        list.push({ n: u.name, av: u.av || 0, t: Date.now(), x });
        save(key, list);
        bump("comments");
        draw();
      };
  };
  draw();
}
$$("[data-key]").forEach(comments);

// аккаунт
if ($("#authForm")) {
  let mode = "login";

  const show = () => {
    const u = me();
    $("#authBox").hidden = !!u;
    $("#profile").hidden = !u;
    if (!u) return;
    $("#who").textContent = u.name;
    $("#bigav").textContent = AV[u.av || 0];
    $("#since").textContent = new Date(u.created).toLocaleDateString("ru-RU");
    $("#bests").innerHTML = Object.entries(GAMES)
      .map(([g, t]) => `<li>${t}: <b>${best(u, g)}</b></li>`)
      .join("");
    $("#avs").innerHTML = AV.map(
      (a, i) =>
        `<button class="av${(u.av || 0) === i ? " on" : ""}" data-i="${i}" aria-label="Аватар ${i + 1}">${a}</button>`
    ).join("");
    $$("#avs .av").forEach(
      b =>
        (b.onclick = () => {
          patch(x => (x.av = +b.dataset.i));
          nav();
          show();
        })
    );
    $("#ach").innerHTML = ACH.map(
      a =>
        `<li class="${(u.ach || []).includes(a[0]) ? "got" : ""}"><b>${a[1]}</b><br><small>${a[2]}</small></li>`
    ).join("");
  };

  $$(".tabs .btn").forEach(
    b =>
      (b.onclick = () => {
        mode = b.dataset.m;
        $$(".tabs .btn").forEach(x => x.classList.toggle("on", x === b));
        $("#go").textContent = mode === "login" ? "Войти" : "Зарегистрироваться";
        $("#r2").hidden = mode === "login";
        $("#msg").textContent = "";
      })
  );

  $("#authForm").onsubmit = async e => {
    e.preventDefault();
    const name = $("#name").value.trim(),
      pw = $("#pw").value,
      msg = $("#msg"),
      all = users();
    msg.className = "msg err";
    if (name.length < 3) return (msg.textContent = "Имя — минимум 3 символа.");
    if (pw.length < 6) return (msg.textContent = "Пароль — минимум 6 символов.");
    const h = await hash(pw);
    if (mode === "register") {
      if (pw !== $("#pw2").value) return (msg.textContent = "Пароли не совпадают.");
      if (all[name]) return (msg.textContent = "Это имя уже занято. Выберите другое.");
      all[name] = { h, created: Date.now(), av: 0, scores: {}, stats: {}, ach: [] };
      save("fa_users", all);
    } else if (!all[name] || all[name].h !== h) return (msg.textContent = "Неверное имя или пароль.");
    save("fa_session", name);
    e.target.reset();
    unlock();
    nav();
    show();
  };

  $("#pwForm").onsubmit = async e => {
    e.preventDefault();
    const m = $("#pmsg"),
      u = me();
    m.className = "msg err";
    if ((await hash($("#opw").value)) !== u.h) return (m.textContent = "Текущий пароль неверный.");
    const n = $("#npw").value;
    if (n.length < 6) return (m.textContent = "Новый пароль — минимум 6 символов.");
    const h = await hash(n);
    patch(x => (x.h = h));
    m.className = "msg ok";
    m.textContent = "Пароль изменён.";
    e.target.reset();
  };

  $("#logout").onclick = () => {
    localStorage.removeItem("fa_session");
    nav();
    show();
  };

  $("#del").onclick = e => {
    const b = e.target;
    if (!b.dataset.arm) {
      b.dataset.arm = 1;
      b.textContent = "Нажмите ещё раз, чтобы удалить навсегда";
      setTimeout(() => {
        delete b.dataset.arm;
        b.textContent = "Удалить аккаунт";
      }, 4000);
      return;
    }
    const a = users();
    delete a[load("fa_session")];
    save("fa_users", a);
    localStorage.removeItem("fa_session");
    b.textContent = "Удалить аккаунт";
    delete b.dataset.arm;
    nav();
    show();
  };

  show();
}

// игры
function finish(g, score, ex = {}) {
  const u = me();
  if (!u) return `Результат: ${score}. Войдите в аккаунт, чтобы сохранять рекорд.`;
  let m = `Результат: ${score}.`;
  const rec = best(u, g);
  patch(x => {
    x.scores = x.scores || {};
    if (x.scores.bubbles === undefined && x.best) x.scores.bubbles = x.best;
    x.stats = x.stats || {};
    x.stats.played = (x.stats.played || 0) + 1;
    x.stats.popped = (x.stats.popped || 0) + (ex.popped || 0);
    if (score > rec) {
      x.scores[g] = score;
      m = `Новый рекорд: ${score}!`;
    }
  });
  unlock();
  return m;
}

if ($("#hub")) {
  const stops = {};

  $$("#hub>.tabs .btn").forEach(
    b =>
      (b.onclick = () => {
        Object.values(stops).forEach(f => f());
        $$("#hub>.tabs .btn").forEach(x => x.classList.toggle("on", x === b));
        $$(".gp").forEach(p => (p.hidden = p.id !== "g-" + b.dataset.g));
      })
  );

  // пузыри
  (() => {
    const arena = $("#arena");
    let score = 0,
      t = 30,
      run = false,
      pop = 0,
      tm,
      sp;
    const upd = () => {
      $("#score").textContent = score;
      $("#time").textContent = t;
    };

    const stop = () => {
      run = false;
      clearInterval(tm);
      clearInterval(sp);
      $("#start").disabled = false;
    };
    stops.bubbles = stop;

    function bub() {
      const b = document.createElement("button"),
        s = 40 + Math.random() * 60;
      b.className = "bubble";
      b.setAttribute("aria-label", "Лопнуть пузырь");
      b.style.cssText = `width:${s}px;height:${s}px;left:${Math.random() * (arena.clientWidth - s)}px;animation-duration:${4 + Math.random() * 3}s`;
      b.onclick = () => {
        if (!run || b.classList.contains("pop")) return;
        score += Math.max(1, Math.round((100 - s) / 10));
        pop++;
        upd();
        sfx("pop");
        b.classList.add("pop");
        setTimeout(() => b.remove(), 250);
      };
      b.onanimationend = () => b.remove();
      arena.append(b);
    }

    $("#start").onclick = () => {
      score = 0;
      t = 30;
      pop = 0;
      run = true;
      arena.innerHTML = "";
      $("#gmsg").textContent = "";
      $("#start").disabled = true;
      upd();
      sp = setInterval(bub, 450);
      tm = setInterval(() => {
        t--;
        upd();
        if (t <= 0) {
          stop();
          $("#gmsg").textContent = finish("bubbles", score, { popped: pop });
          $("#start").textContent = "Играть ещё";
        }
      }, 1000);
    };
  })();

  // рыбка
  (() => {
    const box = $("#fishBox");
    let score = 0,
      t = 30,
      run = false,
      tm;
    const upd = () => {
      $("#fScore").textContent = score;
      $("#fTime").textContent = t;
    };

    const stop = () => {
      run = false;
      clearInterval(tm);
      $("#fStart").disabled = false;
    };
    stops.fish = stop;

    function board() {
      const n = Math.min(3 + Math.floor(score / 3), 7),
        k = Math.floor(Math.random() * n * n);
      box.style.gridTemplateColumns = `repeat(${n},1fr)`;
      box.innerHTML = "";
      for (let i = 0; i < n * n; i++) {
        const b = document.createElement("button");
        b.className = "tile";
        b.textContent = i === k ? "🐠" : "🐟";
        b.setAttribute("aria-label", i === k ? "Яркая рыбка" : "Рыбка");
        b.onclick = () => {
          if (!run) return;
          if (i === k) {
            score++;
            sfx("ok");
            board();
          } else {
            sfx("bad");
            t = Math.max(0, t - 2);
          }
          upd();
        };
        box.append(b);
      }
    }

    $("#fStart").onclick = () => {
      score = 0;
      t = 30;
      run = true;
      $("#fMsg").textContent = "";
      $("#fStart").disabled = true;
      upd();
      board();
      tm = setInterval(() => {
        t--;
        upd();
        if (t <= 0) {
          stop();
          box.innerHTML = "";
          $("#fMsg").textContent = finish("fish", score);
          $("#fStart").textContent = "Играть ещё";
        }
      }, 1000);
    };
  })();

  // мемори
  (() => {
    const box = $("#memBox"),
      I = ["🫧", "💧", "🌿", "☁️", "🐠", "🌊"];
    let first = null,
      lock = false,
      moves = 0,
      done = 0;

    function deal() {
      first = null;
      lock = false;
      moves = 0;
      done = 0;
      $("#mMoves").textContent = 0;
      $("#mMsg").textContent = "";
      box.innerHTML = "";
      [...I, ...I].sort(() => Math.random() - 0.5).forEach(ic => {
        const b = document.createElement("button");
        b.className = "mc";
        b.setAttribute("aria-label", "Карточка");
        b.onclick = () => {
          if (lock || b.classList.contains("open")) return;
          b.classList.add("open");
          b.textContent = ic;
          sfx("tick");
          if (!first) {
            first = b;
            return;
          }
          moves++;
          $("#mMoves").textContent = moves;
          if (first.textContent === ic) {
            sfx("ok");
            first = null;
            if (++done === I.length)
              $("#mMsg").textContent = finish("memory", Math.max(10, 120 - moves * 5));
          } else {
            lock = true;
            const a = first;
            first = null;
            setTimeout(() => {
              a.classList.remove("open");
              a.textContent = "";
              b.classList.remove("open");
              b.textContent = "";
              lock = false;
            }, 700);
          }
        };
        box.append(b);
      });
    }

    $("#mStart").onclick = deal;
    stops.memory = () => {};
    deal();
  })();

  // викторина
  (() => {
    const box = $("#quizBox");
    let i = 0,
      ok = 0,
      Q;
    const QS = [
      ["Кто в 2017 году ввёл название «Frutiger Aero»?", ["Софи Ли из CARI", "Стив Джобс", "Адриан Фрутигер", "Билл Гейтс"]],
      ["Откуда в названии стиля слово Aero?", ["Из темы Windows Aero", "Из названия авиакомпании", "Из шоколада", "Из аэродинамики"]],
      ["Какая система принесла стеклянные окна Aero?", ["Windows Vista", "Windows 95", "MS-DOS", "Windows XP"]],
      ["Какой релиз 2013 года ускорил переход к плоскому дизайну?", ["iOS 7", "Windows 7", "Windows Vista", "Mac OS X Aqua"]],
      ["Какие мотивы типичны для Frutiger Aero?", ["Пузыри, вода, трава и блики", "Строгие чёрно-белые сетки", "8-битная пиксельная графика", "Бетон и ржавый металл"]],
    ];

    function ask() {
      const q = Q[i];
      box.innerHTML = `<p><b>Вопрос ${i + 1} из ${Q.length}.</b> ${esc(q[0])}</p><div class="opts"></div>`;
      q[1]
        .map((t, k) => [t, k])
        .sort(() => Math.random() - 0.5)
        .forEach(([t, k]) => {
          const b = document.createElement("button");
          b.className = "btn opt";
          b.textContent = t;
          b.onclick = () => {
            $$(".opt", box).forEach(x => (x.disabled = true));
            if (k === 0) {
              ok++;
              b.classList.add("green");
              sfx("ok");
            } else {
              b.classList.add("wrong");
              sfx("bad");
            }
            setTimeout(() => {
              if (++i < Q.length) ask();
              else {
                box.innerHTML = "";
                $("#qMsg").textContent = `Верно: ${ok} из ${Q.length}. ` + finish("quiz", ok * 20);
              }
            }, 900);
          };
          $(".opts", box).append(b);
        });
    }

    $("#qStart").onclick = () => {
      i = 0;
      ok = 0;
      Q = QS.slice().sort(() => Math.random() - 0.5);
      $("#qMsg").textContent = "";
      ask();
    };
    stops.quiz = () => {};
  })();
}

// рейтинг
if ($("#lb")) {
  let g = "bubbles";

  const draw = () => {
    const rows = Object.entries(users())
      .map(([n, u]) => ({ n, u, s: best(u, g) }))
      .filter(r => r.s > 0)
      .sort((a, b) => b.s - a.s)
      .slice(0, 10);
    $("#lb").innerHTML = rows.length
      ? `<table><caption class="sr">Лучшие игроки</caption><thead><tr><th>Место</th><th>Игрок</th><th>Очки</th></tr></thead><tbody>` +
        rows.map((r, i) => `<tr><td>${i + 1}</td><td>${AV[r.u.av || 0]} ${esc(r.n)}</td><td>${r.s}</td></tr>`).join("") +
        `</tbody></table>`
      : `<p>Здесь пока никого. Сыграйте в «${GAMES[g]}» и займите первое место.</p>`;
  };

  $$("#lbTabs .btn").forEach(
    b =>
      (b.onclick = () => {
        g = b.dataset.g;
        $$("#lbTabs .btn").forEach(x => x.classList.toggle("on", x === b));
        draw();
      })
  );
  draw();
}

// обои
if ($("#wp")) {
  const c = $("#wp"),
    x = c.getContext("2d"),
    W = (c.width = 1280),
    H = (c.height = 720);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  function draw() {
    seed = +$("#seed").value;
    const hue = +$("#hue").value,
      n = +$("#n").value;
    let g = x.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, $("#c1").value);
    g.addColorStop(0.7, $("#c2").value);
    x.fillStyle = g;
    x.fillRect(0, 0, W, H);
    if ($("#rays").checked)
      for (let i = 0; i < 7; i++) {
        x.save();
        x.translate(W * 0.2, -40);
        x.rotate(0.25 + i * 0.16);
        x.fillStyle = "rgba(255,255,255,.10)";
        x.fillRect(0, 0, 70 + i * 10, H * 1.6);
        x.restore();
      }
    g = x.createRadialGradient(W * 0.2, 0, 0, W * 0.2, 0, 380);
    g.addColorStop(0, "rgba(255,255,255,.9)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = g;
    x.fillRect(0, 0, W, H);
    [
      [0.74, 52],
      [0.82, 38],
    ].forEach(([y, l], k) => {
      x.beginPath();
      x.moveTo(0, H);
      x.lineTo(0, H * y);
      x.bezierCurveTo(W * 0.3, H * (y - 0.12 + k * 0.1), W * 0.6, H * (y + 0.1 - k * 0.15), W, H * (y - 0.04));
      x.lineTo(W, H);
      x.closePath();
      x.fillStyle = `hsl(${hue} 65% ${l}%)`;
      x.fill();
    });
    for (let i = 0; i < n; i++) {
      const r = 10 + rnd() * 55,
        px = rnd() * W,
        py = rnd() * H * 0.95;
      g = x.createRadialGradient(px - r * 0.3, py - r * 0.35, r * 0.05, px, py, r);
      g.addColorStop(0, "rgba(255,255,255,.95)");
      g.addColorStop(0.35, "rgba(255,255,255,.25)");
      g.addColorStop(1, "rgba(120,215,255,.35)");
      x.beginPath();
      x.arc(px, py, r, 0, 7);
      x.fillStyle = g;
      x.fill();
      x.strokeStyle = "rgba(255,255,255,.7)";
      x.stroke();
    }
  }

  $$(".ctl input").forEach(i => (i.oninput = draw));

  $("#rnd").onclick = () => {
    $("#seed").value = 1 + Math.floor(Math.random() * 9e6);
    const h = () => "#" + [0, 0, 0].map(() => (120 + Math.floor(Math.random() * 135)).toString(16)).join("");
    $("#c1").value = h();
    $("#c2").value = h();
    $("#hue").value = 60 + Math.floor(Math.random() * 100);
    draw();
  };

  $("#dl").onclick = () => {
    c.toBlob(b => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(b);
      a.download = "aero-wallpaper.png";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    });
    if (me()) bump("wall");
    else toast("Обои скачаны. Войдите, чтобы получать достижения.");
  };

  draw();
}

// галерея
if ($("#gal")) {
  const IT = [
    ["Интерфейсы", "Стеклянное окно", "Прозрачная рамка с размытием фона, как в Windows Vista.", "linear-gradient(135deg,#ffffff,#7fd3f7)", "🪟"],
    ["Интерфейсы", "Глянцевая кнопка", "Капсула с яркой верхней половиной и бликом, будто из жидкого стекла.", "linear-gradient(#7fe0ff,#0a7fc4)", "🔘"],
    ["Интерфейсы", "Панель задач", "Полупрозрачная полоса со стеклянными иконками и мягкой тенью.", "linear-gradient(#d6f1ff,#5ec8f2)", "🧊"],
    ["Обои", "Зелёный холм", "Яркая трава под синим небом, то самое «обещанное будущее».", "linear-gradient(#9fe0ff,#7bd34a)", "🌿"],
    ["Обои", "Капля на листе", "Макро-снимок с крупной каплей и мягким светом.", "linear-gradient(#d9f6c3,#3f9e1c)", "💧"],
    ["Обои", "Подводный свет", "Лучи света в голубой воде и поднимающиеся пузыри.", "linear-gradient(#7fe3e0,#0a6f95)", "🌊"],
    ["Иконки", "Пузырь", "Прозрачный шар с белым бликом в верхнем углу.", "linear-gradient(#ffffff,#9fe0ff)", "🫧"],
    ["Иконки", "Рыбка", "Яркая рыбка, зависшая в воздухе без всякой воды.", "linear-gradient(#ffe9a8,#5ec8f2)", "🐠"],
    ["Иконки", "Облако", "Пушистое облако как значок погоды или загрузки.", "linear-gradient(#ffffff,#bfe9ff)", "☁️"],
  ];

  let cat = "Все",
    sel = 0;
  const cats = ["Все", ...new Set(IT.map(i => i[0]))];

  $("#chips").innerHTML = cats
    .map(c => `<button class="btn${c === "Все" ? " on" : ""}" data-c="${c}">${c}</button>`)
    .join("");

  const draw = () => {
    const list = IT.filter(i => cat === "Все" || i[0] === cat);
    $("#gal").innerHTML = "";
    list.forEach(it => {
      const b = document.createElement("button");
      b.className = "card" + (IT[sel] === it ? " on" : "");
      b.innerHTML = `<div class="ph" style="background:${it[3]}">${it[4]}</div><span>${esc(it[1])}</span>`;
      b.onclick = () => {
        sel = IT.indexOf(it);
        $("#gdet").innerHTML = `<h2>${esc(it[1])}</h2><p>${esc(it[2])}</p>`;
        draw();
      };
      $("#gal").append(b);
    });
  };

  $$("#chips .btn").forEach(
    b =>
      (b.onclick = () => {
        cat = b.dataset.c;
        $$("#chips .btn").forEach(x => x.classList.toggle("on", x === b));
        draw();
      })
  );

  $("#gdet").innerHTML = `<h2>${esc(IT[0][1])}</h2><p>${esc(IT[0][2])}</p>`;
  draw();
}