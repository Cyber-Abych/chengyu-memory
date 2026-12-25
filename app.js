const starterIdioms = [
  {
    chengyu: "一举两得",
    pinyin: "yī jǔ liǎng dé",
    meaning: "Одним делом получить две выгоды",
    memory: "Один взмах — и поймал сразу две рыбки.",
    image: "🎣🐟🐟",
    tint: "#f4efe2",
  },
  {
    chengyu: "坚持不懈",
    pinyin: "jiān chí bù xiè",
    meaning: "Упорно продолжать, не сдаваться",
    memory: "Снова и снова толкай тяжёлый камень в гору.",
    image: "🧗‍♂️⛰️",
    tint: "#eaf0e8",
  },
  {
    chengyu: "半途而废",
    pinyin: "bàn tú ér fèi",
    meaning: "Бросить дело на полпути",
    memory: "Поднимись на половину лестницы — и развернись назад.",
    image: "🪜↩️",
    tint: "#f4eae4",
  },
  {
    chengyu: "画蛇添足",
    pinyin: "huà shé tiān zú",
    meaning: "Сделать лишнее, добавив ненужное",
    memory: "Нарисовал змею — и зачем-то пририсовал ей ноги.",
    image: "🐍🦵",
    tint: "#edf0e3",
  },
  {
    chengyu: "持之以恒",
    pinyin: "chí zhī yǐ héng",
    meaning: "Долго и регулярно продолжать заниматься",
    memory: "Капля падает каждый день — и постепенно наполняет чашу.",
    image: "💧📅",
    tint: "#e8eff0",
  },
  {
    chengyu: "一鸣惊人",
    pinyin: "yī míng jīng rén",
    meaning: "Вдруг добиться выдающегося, удивительного успеха",
    memory: "Неизвестная птичка вдруг громко запела и всех удивила.",
    image: "🐦🎤",
    tint: "#f4efe2",
  },
  {
    chengyu: "水滴石穿",
    pinyin: "shuǐ dī shí chuān",
    meaning: "При терпении и постоянстве даже трудное дело будет выполнено",
    memory: "Капля за каплей вода просверливает камень.",
    image: "💧🪨",
    tint: "#eaf0e8",
  },
  {
    chengyu: "盲人摸象",
    pinyin: "máng rén mō xiàng",
    meaning: "Судить о целом по одной части и не понимать целого",
    memory: "Слепые ощупывают слона по разным частям и спорят о том, кто прав.",
    image: "🙅🐘",
    tint: "#f4eae4",
  },
  {
    chengyu: "拔苗助长",
    pinyin: "bá miáo zhù zhǎng",
    meaning: "Спешить ускорить рост и из-за этого навредить результату",
    memory: "Крестьянин тянет ростки вверх — те слабеют и засыхают.",
    image: "🌱⬆️",
    tint: "#edf0e3",
  },
  {
    chengyu: "望梅止渴",
    pinyin: "wàng méi zhǐ kě",
    meaning: "Облегчить желание или жажду воображаемой отрадой",
    memory: "Видя воображаемые сливы, путник временно перестаёт чувствовать жажду.",
    image: "🧔🌳",
    tint: "#e8eff0",
  },
];

const storageKey = "chengyu-progress-v2";
const legacyStorageKey = "chengyu-known-v1";
const reviewInterval = 7 * 24 * 60 * 60 * 1000;
const categories = ["new", "review", "learned"];
const tintPalette = ["#f4efe2", "#eaf0e8", "#f4eae4", "#edf0e3", "#e8eff0"];
const dateFormatter = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "short" });
const cloudConfig = window.CHENGYU_SUPABASE;
const cloudConfigured = Boolean(cloudConfig && cloudConfig.url && cloudConfig.anonKey);

const cardsElement = document.querySelector("#cards");
const progressElement = document.querySelector("#progress-text");
const emptyStateElement = document.querySelector("#empty-state");
const messageElement = document.querySelector("#app-message");
const cloudStatusElement = document.querySelector("#cloud-status");
const accountEmailElement = document.querySelector("#account-email");
const loginButton = document.querySelector("#login-button");
const addButton = document.querySelector("#add-button");
const logoutButton = document.querySelector("#logout-button");
const loginDialog = document.querySelector("#login-dialog");
const entryDialog = document.querySelector("#entry-dialog");
const loginMessage = document.querySelector("#login-message");
const entryMessage = document.querySelector("#entry-message");
let cloudClient = null;
let cloudSetupError = "";
let idioms = [];
let progress = new Map();
let cards = new Map();
let selectedFilter = "new";
let currentUser = null;
let isAdmin = false;

if (cloudConfigured) {
  if (!window.supabase || typeof window.supabase.createClient !== "function") {
    cloudSetupError = "Не загрузилась библиотека Supabase. Проверьте подключение к интернету.";
  } else {
    try {
      cloudClient = window.supabase.createClient(cloudConfig.url, cloudConfig.anonKey);
    } catch (error) {
      cloudSetupError = `Не удалось подключиться к Supabase: ${error.message}`;
    }
  }
}

function showMessage(text, isError = false) {
  messageElement.textContent = text;
  messageElement.hidden = !text;
  messageElement.classList.toggle("is-error", isError);
}

function showFormMessage(element, text, isError = false) {
  element.textContent = text;
  element.classList.toggle("is-error", isError);
}

async function loadCollection() {
  if (!cloudConfigured) {
    idioms = starterIdioms.map((idiom) => ({ ...idiom }));
    cloudStatusElement.textContent = "ЛОКАЛЬНЫЙ РЕЖИМ";
    showMessage("Облачное хранилище ещё не настроено. Пока работает локальный сборник.");
    return true;
  }

  if (!cloudClient) {
    showMessage(cloudSetupError, true);
    cloudStatusElement.textContent = "ОШИБКА ПОДКЛЮЧЕНИЯ";
    return false;
  }

  cloudStatusElement.textContent = "ЗАГРУЖАЕМ СБОРНИК…";
  try {
    const { data, error } = await cloudClient
      .from("chengyu")
      .select("chengyu, pinyin, meaning, memory, image, position")
      .order("position", { ascending: true });

    if (error) {
      showMessage(`Не удалось загрузить облачный сборник: ${error.message}`, true);
      cloudStatusElement.textContent = "ОШИБКА ЗАГРУЗКИ";
      return false;
    }

    idioms = data.map((idiom, index) => ({
      ...idiom,
      image: idiom.image || "💡",
      tint: tintPalette[index % tintPalette.length],
    }));
    cloudStatusElement.textContent = "ОБЛАЧНЫЙ СБОРНИК";
    showMessage("");
    return true;
  } catch (error) {
    showMessage(`Ошибка подключения к облачному сборнику: ${error.message}`, true);
    cloudStatusElement.textContent = "ОШИБКА ПОДКЛЮЧЕНИЯ";
    return false;
  }
}

function readProgress() {
  const saved = localStorage.getItem(storageKey);
  if (saved !== null) {
    const records = JSON.parse(saved);
    if (!records || typeof records !== "object" || Array.isArray(records)) {
      throw new Error("Сохраненный прогресс 成语 имеет неверный формат.");
    }
    return new Map(
      idioms.flatMap((idiom) => {
        const record = records[idiom.chengyu];
        if (
          record &&
          (record.status === "review" ||
            (record.status === "learned" &&
              Number.isFinite(record.learnedAt) &&
              Number.isFinite(record.dueAt)))
        ) {
          return [[idiom.chengyu, record]];
        }
        return [];
      }),
    );
  }

  const legacy = localStorage.getItem(legacyStorageKey);
  if (legacy === null) return new Map();

  const oldKnown = JSON.parse(legacy);
  if (!Array.isArray(oldKnown)) {
    throw new Error("Старый прогресс 成语 имеет неверный формат.");
  }

  const learnedAt = Date.now();
  return new Map(
    idioms
      .filter((idiom) => oldKnown.includes(idiom.chengyu))
      .map((idiom) => [
        idiom.chengyu,
        { status: "learned", learnedAt, dueAt: learnedAt + reviewInterval },
      ]),
  );
}

function saveProgress() {
  localStorage.setItem(storageKey, JSON.stringify(Object.fromEntries(progress)));
}

function getCategory(idiom, now = Date.now()) {
  const record = progress.get(idiom.chengyu);
  if (!record) return "new";
  if (record.status === "review" || record.dueAt <= now) return "review";
  return "learned";
}

function formatRemaining(dueAt, now) {
  const days = Math.ceil((dueAt - now) / (24 * 60 * 60 * 1000));
  if (days <= 0) return "пора повторить";
  if (days === 1) return "повторить завтра";
  return `повтор через ${days} дн`;
}

function updateTimerNote(idiom, card, category, now) {
  const note = card.querySelector(".timer-note");
  const record = progress.get(idiom.chengyu);

  if (category === "new") {
    note.textContent = "Отметь «Запомнил» — и добавим выражение в повтор через неделю.";
  } else if (category === "review" && record.status === "learned") {
    note.textContent = `Запомнил ${dateFormatter.format(record.learnedAt)} · пора повторить.`;
  } else if (category === "review") {
    note.textContent = "Выражение ждёт повторения.";
  } else {
    note.textContent = `Запомнил ${dateFormatter.format(record.learnedAt)} · ${formatRemaining(record.dueAt, now)}.`;
  }
}

function createTextElement(tag, className, text) {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

function createActionButton(label, kind, handler) {
  const button = document.createElement("button");
  button.className = `action-button ${kind}`;
  button.type = "button";
  button.textContent = label;
  button.addEventListener("click", handler);
  return button;
}

function setStatus(chengyu, status) {
  if (status === "learned") {
    const learnedAt = Date.now();
    progress.set(chengyu, { status, learnedAt, dueAt: learnedAt + reviewInterval });
  } else if (status === "review") {
    progress.set(chengyu, { status, learnedAt: null, dueAt: null });
  } else {
    progress.delete(chengyu);
  }
  saveProgress();
  refreshView();
}

function updateCard(idiom, card, now) {
  const category = getCategory(idiom, now);
  const previousCategory = card.dataset.category;
  card.dataset.category = category;
  card.classList.toggle("is-learned", category === "learned");
  card.classList.toggle("is-review", category === "review");

  card.querySelectorAll(".status-pill").forEach((pill) => {
    pill.className = `status-pill${category === "new" ? "" : ` is-${category}`}`;
    pill.textContent =
      category === "new" ? "НОВОЕ" : category === "review" ? "НУЖНО ПОВТОРИТЬ" : "✓ ЗАПОМНИЛ";
  });

  updateTimerNote(idiom, card, category, now);

  if (previousCategory !== category) {
    const actions = card.querySelector(".card-actions");
    actions.replaceChildren();

    if (category === "new") {
      actions.append(
        createActionButton("Запомнил", "is-primary", () => setStatus(idiom.chengyu, "learned")),
        createActionButton("Нужно повторить", "is-secondary", () => setStatus(idiom.chengyu, "review")),
      );
    } else if (category === "review") {
      actions.append(
        createActionButton("Запомнил", "is-primary", () => setStatus(idiom.chengyu, "learned")),
      );
    } else {
      actions.append(
        createActionButton("Повторить сейчас", "is-secondary", () => setStatus(idiom.chengyu, "review")),
      );
    }
  }

  card.hidden = category !== selectedFilter;
}

function makeCard(idiom, index) {
  const card = document.createElement("article");
  card.className = "card";
  card.setAttribute("aria-label", `Карточка ${idiom.chengyu}`);
  card.style.setProperty("--tint", idiom.tint);
  card.dataset.category = "";

  const flipButton = document.createElement("button");
  flipButton.className = "flip-button";
  flipButton.type = "button";
  flipButton.setAttribute("aria-label", `${idiom.chengyu}, показать значение`);

  const inner = document.createElement("span");
  inner.className = "card-inner";

  const front = document.createElement("span");
  front.className = "card-front";
  const frontTop = document.createElement("span");
  frontTop.className = "card-top";
  frontTop.append(
    createTextElement("span", "card-number", `КАРТОЧКА ${String(index + 1).padStart(2, "0")}`),
    createTextElement("span", "status-pill", ""),
  );
  const cardImage = createTextElement("span", "card-image", idiom.image);
  cardImage.setAttribute("aria-hidden", "true");
  const phrase = createTextElement("span", "idiom", idiom.chengyu);
  phrase.lang = "zh";
  front.append(frontTop, cardImage, phrase, createTextElement("span", "pinyin", idiom.pinyin));

  const back = document.createElement("span");
  back.className = "card-back";
  const backTop = document.createElement("span");
  backTop.className = "card-top";
  backTop.append(
    createTextElement("span", "card-number", `КАРТОЧКА ${String(index + 1).padStart(2, "0")}`),
    createTextElement("span", "status-pill", ""),
  );
  back.append(
    backTop,
    createTextElement("span", "meaning", idiom.meaning),
    createTextElement("span", "memory-label", "ОБРАЗ ДЛЯ ПАМЯТИ"),
    createTextElement("span", "memory", idiom.memory),
    createTextElement("span", "timer-note", ""),
  );

  const actions = document.createElement("div");
  actions.className = "card-actions";
  actions.setAttribute("aria-label", "Изменить статус выражения");
  inner.append(front, back);
  flipButton.append(inner);
  card.append(flipButton, actions);

  flipButton.addEventListener("click", () => {
    card.classList.toggle("is-revealed");
    flipButton.setAttribute(
      "aria-label",
      card.classList.contains("is-revealed")
        ? `${idiom.chengyu}, скрыть значение`
        : `${idiom.chengyu}, показать значение`,
    );
  });

  return card;
}

function renderCards() {
  cardsElement.replaceChildren();
  cards = new Map();
  idioms.forEach((idiom, index) => {
    const card = makeCard(idiom, index);
    cards.set(idiom.chengyu, card);
    cardsElement.append(card);
  });
}

function refreshView() {
  const now = Date.now();
  const counts = { new: 0, review: 0, learned: 0 };

  idioms.forEach((idiom) => {
    const card = cards.get(idiom.chengyu);
    const category = getCategory(idiom, now);
    counts[category] += 1;
    updateCard(idiom, card, now);
  });

  categories.forEach((category) => {
    document.querySelector(`[data-count="${category}"]`).textContent = counts[category];
    const filterButton = document.querySelector(`[data-filter="${category}"]`);
    const isActive = category === selectedFilter;
    filterButton.classList.toggle("is-active", isActive);
    filterButton.setAttribute("aria-pressed", String(isActive));
  });

  progressElement.textContent =
    `Новое: ${counts.new} · Повторить: ${counts.review} · Запомнил: ${counts.learned}`;
  emptyStateElement.hidden = counts[selectedFilter] !== 0;
  if (selectedFilter === "new" && counts.new === 0) {
    emptyStateElement.textContent = "Новых выражений пока нет.";
  } else if (selectedFilter === "review" && counts.review === 0) {
    emptyStateElement.textContent = "Сейчас повторять нечего — загляни сюда позже.";
  } else if (selectedFilter === "learned" && counts.learned === 0) {
    emptyStateElement.textContent = "Здесь появятся выражения, которые ты запомнил.";
  }
}

function setAuthButtons() {
  loginButton.hidden = !cloudClient || Boolean(currentUser);
  logoutButton.hidden = !currentUser;
  addButton.hidden = !isAdmin;
  accountEmailElement.hidden = !currentUser;
  accountEmailElement.textContent = currentUser ? currentUser.email : "";
}

async function updateAuthState(session) {
  currentUser = session ? session.user : null;
  isAdmin = false;
  setAuthButtons();
  if (!currentUser || !cloudClient) return;

  try {
    const { data, error } = await cloudClient
      .from("collection_admins")
      .select("email")
      .eq("email", currentUser.email)
      .maybeSingle();

    if (error) {
      showMessage(`Не удалось проверить права владельца: ${error.message}`, true);
      return;
    }

    isAdmin = Boolean(data);
    setAuthButtons();
    if (!isAdmin) {
      showMessage("Вход выполнен, но этому адресу не разрешено добавлять выражения.", true);
    } else {
      showMessage("Вы вошли как владелец и можете добавлять выражения.");
    }
  } catch (error) {
    showMessage(`Ошибка проверки прав владельца: ${error.message}`, true);
  }
}

function setupAuthentication() {
  if (!cloudClient) return;

  cloudClient.auth.onAuthStateChange((_event, session) => {
    window.setTimeout(() => {
      void updateAuthState(session);
    }, 0);
  });

  cloudClient.auth.getSession().then(({ data, error }) => {
    if (error) {
      showMessage(`Не удалось проверить вход: ${error.message}`, true);
      return;
    }
    void updateAuthState(data.session);
  }).catch((error) => {
    showMessage(`Не удалось проверить вход: ${error.message}`, true);
  });
}

async function submitLogin(event) {
  event.preventDefault();
  if (!cloudClient) {
    showFormMessage(loginMessage, "Сначала настройте подключение Supabase.", true);
    return;
  }

  const email = new FormData(event.currentTarget).get("email").toString().trim();
  showFormMessage(loginMessage, "Отправляем ссылку для входа…");
  try {
    const { error } = await cloudClient.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: window.location.href.split("#")[0] },
    });

    if (error) {
      showFormMessage(loginMessage, `Не удалось отправить ссылку: ${error.message}`, true);
      return;
    }
    showFormMessage(loginMessage, "Письмо отправлено. Открой ссылку в этом браузере.");
  } catch (error) {
    showFormMessage(loginMessage, `Ошибка отправки ссылки: ${error.message}`, true);
  }
}

async function submitEntry(event) {
  event.preventDefault();
  if (!cloudClient || !isAdmin) {
    showFormMessage(entryMessage, "Добавлять выражения может только владелец сборника.", true);
    return;
  }

  const form = event.currentTarget;
  const values = new FormData(form);
  const idiom = {
    chengyu: values.get("chengyu").toString().trim(),
    pinyin: values.get("pinyin").toString().trim(),
    meaning: values.get("meaning").toString().trim(),
    memory: values.get("memory").toString().trim(),
    image: values.get("image").toString().trim() || "💡",
  };
  const submitButton = form.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  showFormMessage(entryMessage, "Сохраняем выражение…");

  try {
    const { data, error } = await cloudClient
      .from("chengyu")
      .insert(idiom)
      .select("chengyu, pinyin, meaning, memory, image, position")
      .single();

    if (error) {
      showFormMessage(entryMessage, `Не удалось добавить выражение: ${error.message}`, true);
      return;
    }

    idioms.push({ ...data, tint: tintPalette[idioms.length % tintPalette.length] });
    progress = readProgress();
    renderCards();
    selectedFilter = "new";
    refreshView();
    form.reset();
    entryDialog.close();
    showMessage(`Добавлено: ${idiom.chengyu}. Выражение появилось в общем сборнике.`);
  } catch (error) {
    showFormMessage(entryMessage, `Ошибка сохранения: ${error.message}`, true);
  } finally {
    submitButton.disabled = false;
  }
}

function setupControls() {
  document.querySelectorAll("[data-filter]").forEach((button) => {
    button.addEventListener("click", () => {
      selectedFilter = button.dataset.filter;
      refreshView();
    });
  });

  document.querySelector("#reset-progress").addEventListener("click", () => {
    progress.clear();
    selectedFilter = "new";
    saveProgress();
    refreshView();
  });

  loginButton.addEventListener("click", () => {
    showFormMessage(loginMessage, "");
    loginDialog.showModal();
  });
  addButton.addEventListener("click", () => {
    showFormMessage(entryMessage, "");
    entryDialog.showModal();
  });
  logoutButton.addEventListener("click", async () => {
    try {
      const { error } = await cloudClient.auth.signOut();
      if (error) showMessage(`Не удалось выйти: ${error.message}`, true);
    } catch (error) {
      showMessage(`Ошибка выхода: ${error.message}`, true);
    }
  });
  document.querySelector("#login-form").addEventListener("submit", submitLogin);
  document.querySelector("#entry-form").addEventListener("submit", submitEntry);
  document.querySelectorAll("[data-close-dialog]").forEach((button) => {
    button.addEventListener("click", () => document.querySelector(`#${button.dataset.closeDialog}`).close());
  });

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) refreshView();
  });
}

async function initialize() {
  setupControls();
  setAuthButtons();
  const loaded = await loadCollection();
  if (!loaded) return;

  progress = readProgress();
  renderCards();
  refreshView();

  if (localStorage.getItem(storageKey) === null && progress.size > 0) {
    saveProgress();
  }

  if (cloudClient) setupAuthentication();
  window.setInterval(refreshView, 60 * 1000);
}

void initialize();
