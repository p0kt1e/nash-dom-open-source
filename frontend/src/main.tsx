import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";
type AnyRow = Record<string, any>;
type Tab =
  | "home"
  | "food"
  | "tasks"
  | "shopping"
  | "cats"
  | "stock"
  | "finance";
const labels: Record<Tab, string> = {
  home: "Главная",
  food: "Меню",
  tasks: "Дела",
  shopping: "Покупки",
  cats: "Кошки",
  stock: "Запасы",
  finance: "Бюджет",
};
const icons: Record<Tab, string> = {
  home: "🏡",
  food: "🍓",
  tasks: "✍️",
  shopping: "🛒",
  cats: "🐾",
  stock: "▤",
  finance: "₽",
};
const categories: Record<string, string> = {
  food: "Продукты",
  cat_food: "Сухой корм",
  litter: "Наполнитель",
  household: "Для дома",
  other: "Другое",
};
async function api(path: string, method = "GET", data?: unknown) {
  const r = await fetch(`${import.meta.env.VITE_API_URL}/api/${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      "X-Telegram-Init-Data": window.Telegram?.WebApp?.initData || "",
    },
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  if (!r.ok) {
    let detail = "Ошибка запроса";
    try {
      const v = await r.json();
      detail =
        typeof v.detail === "string" ? v.detail : JSON.stringify(v.detail);
    } catch {}
    throw Error(detail);
  }
  return r.json();
}
const money = (n: number) =>
  new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency: "RUB",
    maximumFractionDigits: 0,
  }).format(n || 0);
function App() {
  const [tab, setTab] = useState<Tab>("home");
  const [items, setItems] = useState<Record<string, AnyRow[]>>({
    tasks: [],
    shopping: [],
  });
  const [stock, setStock] = useState<AnyRow[]>([]),
    [pets, setPets] = useState<AnyRow[]>([]),
    [care, setCare] = useState<AnyRow[]>([]),
    [expenses, setExpenses] = useState<AnyRow[]>([]),
    [budgets, setBudgets] = useState<AnyRow[]>([]),
    [analytics, setAnalytics] = useState<AnyRow>({
      spending: [],
      consumption: [],
      total: 0,
    });
  const [menu, setMenu] = useState<AnyRow[]>([]);
  const [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [value, setValue] = useState("");
  const [inv, setInv] = useState({
    name: "",
    category: "cat_food",
    unit: "кг",
    quantity: "0",
    threshold: "0",
  });
  const [expense, setExpense] = useState({
    category: "Продукты",
    amount: "",
    description: "",
    spent_on: new Date().toLocaleDateString("en-CA"),
  });
  const [careDraft, setCareDraft] = useState({
    title: "",
    pet_id: "",
    interval_days: "7",
  });
  const [budgetDraft, setBudgetDraft] = useState({
    category: "Продукты",
    monthly_limit: "",
  });
  const [menuDraft, setMenuDraft] = useState({
    day: new Date().toLocaleDateString("en-CA"),
    meal: "Ужин",
    title: "",
  });
  async function refresh() {
    try {
      const [tasks, shopping, s, p, c, e, b, a, m] = await Promise.all([
        api("items/tasks"),
        api("items/shopping"),
        api("inventory"),
        api("pets"),
        api("care"),
        api("expenses"),
        api("budgets"),
        api("analytics"),
        api("menu"),
      ]);
      setItems({ tasks, shopping });
      setStock(s);
      setPets(p);
      setCare(c);
      setExpenses(e);
      setBudgets(b);
      setAnalytics(a);
      setMenu(m);
      setError("");
    } catch (err) {
      setError(String(err));
    }
  }
  useEffect(() => {
    refresh();
  }, []);
  async function act(path: string, method: string, data?: unknown) {
    try {
      await api(path, method, data);
      setNotice("Сохранено");
      await refresh();
    } catch (err) {
      setError(String(err));
    }
  }
  const list = (kind: "tasks" | "shopping") => (
    <section className="card">
      <h2>{kind === "tasks" ? "✓ Наши дела" : "🛒 Покупки"}</h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (value.trim()) {
            act("items/" + kind, "POST", { title: value.trim() });
            setValue("");
          }
        }}
      >
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={kind === "tasks" ? "Новое дело" : "Что купить?"}
          required
        />
        <button>Добавить</button>
      </form>
      {items[kind].map((x) => (
        <div className="item" key={x.id}>
          <input
            type="checkbox"
            checked={!!x.done}
            onChange={() => act("items/" + x.id, "PATCH", { done: !x.done })}
          />
          <span className={x.done ? "done" : ""}>{x.title}</span>
          <button
            className="delete"
            onClick={() => act("items/" + x.id, "DELETE")}
          >
            ×
          </button>
        </div>
      ))}
      {!items[kind].length && <p className="muted">Пока ничего нет</p>}
    </section>
  );
  const today = new Date().toLocaleDateString("en-CA");
  return (
    <main>
      <header>
        <h1>Дом 💝</h1>
        <p>Меню, покупки и расходы</p>
      </header>
      {error && (
        <p className="error" role="alert">
          {error}{" "}
          <button className="tiny" onClick={() => setError("")}>
            ×
          </button>
        </p>
      )}
      {notice && (
        <p className="muted" onClick={() => setNotice("")}>
          {notice} ✓
        </p>
      )}
      {tab === "home" && (
        <>
          <section className="card">
            <h2>🍓 Меню</h2>
            {menu.filter((x) => x.day === today).length ? (
              menu
                .filter((x) => x.day === today)
                .map((x) => (
                  <div className="meal" key={x.meal}>
                    <small>{x.meal}</small>
                    <strong>{x.title}</strong>
                  </div>
                ))
            ) : (
              <p className="muted">Меню ещё не заполнено. Есть предложения? </p>
            )}
            <button className="outline" onClick={() => setTab("food")}>
              Открыть меню
            </button>
          </section>
          <section className="card">
            <h2>🐾 Кошачьи запасы</h2>
            {stock
              .filter((x) => ["cat_food", "litter"].includes(x.category))
              .map((x) => (
                <p key={x.id}>
                  {x.name}:{" "}
                  <b>
                    {x.quantity} {x.unit}
                  </b>{" "}
                  {x.low ? "⚠️ Мало" : ""}
                </p>
              ))}
            <button className="outline" onClick={() => setTab("cats")}>
              Открыть кошек
            </button>
          </section>
          <section className="card">
            <h2>Список дел</h2>
            <p>
              {items.tasks.filter((x) => x.done).length} из {items.tasks.length}{" "}
              выполнено
            </p>
            <button className="outline" onClick={() => setTab("tasks")}>
              Открыть дела
            </button>
          </section>
          <section className="card">
            <h2>💗 Расходы за месяц</h2>
            <strong className="big">{money(analytics.total)}</strong>
            <button className="outline" onClick={() => setTab("finance")}>
              Аналитика
            </button>
          </section>
        </>
      )}
      {tab === "food" && (
        <>
          <section className="card">
            <h2>🍽 Меню</h2>
            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault();
                act("menu", "PUT", menuDraft);
                setMenuDraft((p) => ({ ...p, title: "" }));
              }}
            >
              <input
                type="date"
                value={menuDraft.day}
                onChange={(e) =>
                  setMenuDraft((p) => ({ ...p, day: e.target.value }))
                }
              />
              <select
                value={menuDraft.meal}
                onChange={(e) =>
                  setMenuDraft((p) => ({ ...p, meal: e.target.value }))
                }
              >
                {["Завтрак", "Обед", "Ужин", "Перекус"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
              <input
                required
                placeholder="Название блюда"
                value={menuDraft.title}
                onChange={(e) =>
                  setMenuDraft((p) => ({ ...p, title: e.target.value }))
                }
              />
              <button>Добавить / заменить</button>
            </form>
            {menu.map((x) => (
              <div className="meal" key={x.day + x.meal}>
                <small>
                  {x.day} · {x.meal}
                </small>
                <strong>{x.title}</strong>
              </div>
            ))}
          </section>
        </>
      )}
      {(tab === "tasks" || tab === "shopping") && list(tab)}
      {tab === "cats" && (
        <>
          <section className="card">
            <h2>🐈 Наши кошки</h2>
            {pets.map((p) => (
              <div className="pet" key={p.id}>
                <strong>🐾 {p.name}</strong>
                <textarea
                  placeholder="Особенности, заметки"
                  defaultValue={p.notes}
                  key={p.id}
                  onBlur={(e) => {
                    if (e.target.value !== p.notes)
                      act("pets/" + p.id, "PATCH", { notes: e.target.value });
                  }}
                />
              </div>
            ))}
          </section>
          <section className="card">
            <h2>🥣 Корм и наполнитель</h2>
            {stock.filter((x) => ["cat_food", "litter"].includes(x.category))
              .length ? (
              stock
                .filter((x) => ["cat_food", "litter"].includes(x.category))
                .map((x) => (
                  <div className="meal" key={x.id}>
                    <strong>
                      {x.name}: {x.quantity} {x.unit}
                    </strong>
                    <small>
                      {x.days_left === null
                        ? "Прогноз появится после списаний"
                        : `Примерно на ${x.days_left} дн. по расходу за 30 дней`}
                      {x.low ? " · Мало запаса" : ""}
                    </small>
                    <div className="actions">
                      <button
                        className="outline"
                        onClick={() => {
                          const n = prompt(
                            "Сколько добавить (" + x.unit + ")?",
                          );
                          if (n && Number(n) > 0)
                            act("inventory/" + x.id + "/movement", "POST", {
                              delta: Number(n),
                              note: "Пополнение",
                            });
                        }}
                      >
                        + Приход
                      </button>
                      <button
                        className="outline"
                        onClick={() => {
                          const n = prompt(
                            "Сколько израсходовано (" + x.unit + ")?",
                          );
                          if (n && Number(n) > 0)
                            act("inventory/" + x.id + "/movement", "POST", {
                              delta: -Number(n),
                              note: "Расход",
                            });
                        }}
                      >
                        − Расход
                      </button>
                    </div>
                  </div>
                ))
            ) : (
              <p className="muted">
                Добавь корм и наполнитель во вкладке «Запасы»
              </p>
            )}
          </section>
          <section className="card">
            <h2>🩷 Уход и напоминания</h2>
            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault();
                act("care", "POST", {
                  title: careDraft.title,
                  pet_id: careDraft.pet_id ? Number(careDraft.pet_id) : null,
                  interval_days: Number(careDraft.interval_days),
                });
                setCareDraft((p) => ({ ...p, title: "" }));
              }}
            >
              <input
                required
                placeholder="Например, обнять Па"
                value={careDraft.title}
                onChange={(e) =>
                  setCareDraft((p) => ({ ...p, title: e.target.value }))
                }
              />
              <select
                value={careDraft.pet_id}
                onChange={(e) =>
                  setCareDraft((p) => ({ ...p, pet_id: e.target.value }))
                }
              >
                <option value="">Для всех</option>
                {pets.map((p) => (
                  <option value={p.id} key={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <label>
                Повтор каждые{" "}
                <input
                  type="number"
                  min="1"
                  max="3650"
                  value={careDraft.interval_days}
                  onChange={(e) =>
                    setCareDraft((p) => ({
                      ...p,
                      interval_days: e.target.value,
                    }))
                  }
                />{" "}
                дней
              </label>
              <button>Добавить уход</button>
            </form>
            {care.map((x) => (
              <div className="meal" key={x.id}>
                <strong>
                  {x.title} {x.pet_name ? "· " + x.pet_name : ""}
                </strong>
                <small>
                  Следующий раз: {x.due_on}
                  {x.overdue ? " · Просрочено" : ""}
                </small>
                <div className="actions">
                  <button onClick={() => act("care/" + x.id + "/done", "POST")}>
                    Выполнено
                  </button>
                  <button
                    className="delete"
                    onClick={() => act("care/" + x.id, "DELETE")}
                  >
                    ×
                  </button>
                </div>
              </div>
            ))}
            <p className="muted">
              Сроки отображаются здесь. Telegram-уведомления подключим отдельно.
            </p>
          </section>
        </>
      )}
      {tab === "stock" && (
        <>
          <section className="card">
            <h2>📦 Добавить запас</h2>
            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault();
                act("inventory", "POST", {
                  ...inv,
                  quantity: Number(inv.quantity),
                  threshold: Number(inv.threshold),
                });
                setInv((p) => ({ ...p, name: "", quantity: "0" }));
              }}
            >
              <input
                required
                placeholder="Название, например сухой корм"
                value={inv.name}
                onChange={(e) =>
                  setInv((p) => ({ ...p, name: e.target.value }))
                }
              />
              <div className="split">
                <select
                  value={inv.category}
                  onChange={(e) =>
                    setInv((p) => ({ ...p, category: e.target.value }))
                  }
                >
                  {Object.entries(categories).map(([key, v]) => (
                    <option value={key} key={key}>
                      {v}
                    </option>
                  ))}
                </select>
                <select
                  value={inv.unit}
                  onChange={(e) =>
                    setInv((p) => ({ ...p, unit: e.target.value }))
                  }
                >
                  {["кг", "г", "л", "мл", "шт"].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </div>
              <label>
                Сейчас есть{" "}
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={inv.quantity}
                  onChange={(e) =>
                    setInv((p) => ({ ...p, quantity: e.target.value }))
                  }
                />
              </label>
              <label>
                Порог «мало»{" "}
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={inv.threshold}
                  onChange={(e) =>
                    setInv((p) => ({ ...p, threshold: e.target.value }))
                  }
                />
              </label>
              <button>Добавить запас</button>
            </form>
          </section>
          <section className="card">
            <h2>🧊 Все запасы</h2>
            {stock.map((x) => (
              <div className="meal" key={x.id}>
                <strong>
                  {x.name} · {x.quantity} {x.unit}
                </strong>
                <small>
                  {categories[x.category]} ·{" "}
                  {x.low ? "⚠️ Пора пополнить" : "В запасе"}
                  {x.days_left !== null ? " · ~" + x.days_left + " дн." : ""}
                </small>
                <div className="actions">
                  <button
                    className="outline"
                    onClick={() => {
                      const n = prompt("Приход (" + x.unit + ")");
                      if (n && Number(n) > 0)
                        act("inventory/" + x.id + "/movement", "POST", {
                          delta: Number(n),
                          note: "Пополнение",
                        });
                    }}
                  >
                    + Приход
                  </button>
                  <button
                    className="outline"
                    onClick={() => {
                      const n = prompt("Расход (" + x.unit + ")");
                      if (n && Number(n) > 0)
                        act("inventory/" + x.id + "/movement", "POST", {
                          delta: -Number(n),
                          note: "Расход",
                        });
                    }}
                  >
                    − Расход
                  </button>
                  <button
                    className="delete"
                    onClick={() => {
                      if (confirm("Удалить запас и всю историю?"))
                        act("inventory/" + x.id, "DELETE");
                    }}
                  >
                    ×
                  </button>
                </div>
              </div>
            ))}
          </section>
          <section className="card">
            <h2>📊 Расход за месяц</h2>
            {analytics.consumption.length ? (
              analytics.consumption.map((x: AnyRow) => (
                <div className="item" key={x.name}>
                  <span>{x.name}</span>
                  <b>
                    {x.used} {x.unit}
                  </b>
                </div>
              ))
            ) : (
              <p className="muted">Пока нет списаний</p>
            )}
          </section>
        </>
      )}
      {tab === "finance" && (
        <>
          <section className="card">
            <h2>💸 Семейные расходы</h2>
            <strong className="big">{money(analytics.total)}</strong>
            <p className="muted">
              За {analytics.month} · только внесённые покупки
            </p>
            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault();
                act("expenses", "POST", {
                  ...expense,
                  amount: Number(expense.amount),
                });
                setExpense((p) => ({ ...p, amount: "", description: "" }));
              }}
            >
              <input
                placeholder="Категория"
                required
                value={expense.category}
                onChange={(e) =>
                  setExpense((p) => ({ ...p, category: e.target.value }))
                }
              />
              <input
                placeholder="На что потратили"
                required
                value={expense.description}
                onChange={(e) =>
                  setExpense((p) => ({ ...p, description: e.target.value }))
                }
              />
              <input
                type="number"
                min="0.01"
                step="0.01"
                placeholder="Сумма ₽"
                required
                value={expense.amount}
                onChange={(e) =>
                  setExpense((p) => ({ ...p, amount: e.target.value }))
                }
              />
              <input
                type="date"
                value={expense.spent_on}
                onChange={(e) =>
                  setExpense((p) => ({ ...p, spent_on: e.target.value }))
                }
              />
              <button>Записать расход</button>
            </form>
            {analytics.spending.map((x: AnyRow) => (
              <div className="item" key={x.category}>
                <span>{x.category}</span>
                <b>{money(x.total)}</b>
              </div>
            ))}
          </section>
          <section className="card">
            <h2>🎯 Бюджет по категориям</h2>
            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault();
                act("budgets", "PUT", {
                  category: budgetDraft.category,
                  monthly_limit: Number(budgetDraft.monthly_limit),
                });
              }}
            >
              <input
                required
                value={budgetDraft.category}
                onChange={(e) =>
                  setBudgetDraft((p) => ({ ...p, category: e.target.value }))
                }
                placeholder="Категория"
              />
              <input
                required
                min="0"
                type="number"
                placeholder="Лимит в месяц ₽"
                value={budgetDraft.monthly_limit}
                onChange={(e) =>
                  setBudgetDraft((p) => ({
                    ...p,
                    monthly_limit: e.target.value,
                  }))
                }
              />
              <button>Сохранить лимит</button>
            </form>
            {budgets.map((x) => {
              const spent =
                analytics.spending.find(
                  (y: AnyRow) => y.category === x.category,
                )?.total || 0;
              return (
                <div className="meal" key={x.category}>
                  <strong>{x.category}</strong>
                  <small>
                    {money(spent)} из {money(x.monthly_limit)}{" "}
                    {spent > x.monthly_limit ? "⚠️ Превышен" : ""}
                  </small>
                  <div className="progress">
                    <div
                      style={{
                        width: `${x.monthly_limit ? Math.min(100, (spent / x.monthly_limit) * 100) : 100}%`,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </section>
          <section className="card">
            <h2>🧾 Последние покупки</h2>
            {expenses.slice(0, 15).map((x) => (
              <div className="item" key={x.id}>
                <span>
                  {x.description}
                  <small className="muted">
                    {" "}
                    · {x.spent_on} · {x.category}
                  </small>
                </span>
                <b>{money(x.amount)}</b>
                <button
                  className="delete"
                  onClick={() => act("expenses/" + x.id, "DELETE")}
                >
                  ×
                </button>
              </div>
            ))}
          </section>
        </>
      )}
      <nav>
        {(Object.keys(labels) as Tab[]).map((key) => (
          <button
            key={key}
            className={tab === key ? "active" : ""}
            onClick={() => {
              setTab(key);
              setValue("");
              setNotice("");
            }}
          >
            <span>{icons[key]}</span>
            {labels[key]}
          </button>
        ))}
      </nav>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
