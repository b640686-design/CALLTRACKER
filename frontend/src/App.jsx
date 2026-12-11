
import { useState, useEffect, useRef } from "react";
import "./App.css";

const API =
    import.meta.env.VITE_API_URL || "http://localhost:3000";

const TYPES = {
    big: "💩 По-большому",
    small: "💧 По-маленькому",
    both: "🚽 Оба варианта"
};

const ACTIVITIES = [
    "TikTok",
    "YouTube",
    "Instagram",
    "Telegram",
    "Играл в игры",
    "Слушал музыку",
    "Читал",
    "Думал о жизни",
    "Просто сидел",
    "Ничего"
];

const STICKERS = ["💩", "🚽", "💨", "👑", "🧻"];

function formatTime(value) {
    const seconds = Math.max(0, Math.floor(Number(value) || 0));

    return [
        Math.floor(seconds / 3600),
        Math.floor(seconds / 60) % 60,
        seconds % 60
    ]
        .map(n => String(n).padStart(2, "0"))
        .join(":");
}

export default function App() {
    const [visits, setVisits] = useState([]);
    const [stats, setStats] = useState({});
    const [username, setUsername] = useState(
        localStorage.getItem("call_name") || ""
    );

    const [type, setType] = useState("big");
    const [activity, setActivity] = useState("TikTok");
    const [description, setDescription] = useState("");
    const [photo, setPhoto] = useState("💩");

    const [seconds, setSeconds] = useState(0);
    const [running, setRunning] = useState(false);

    const [sound, setSound] = useState(
        localStorage.getItem("call_sound") !== "off"
    );

    const [celebrate, setCelebrate] = useState(false);
    const [sending, setSending] = useState(false);
    const [loading, setLoading] = useState(true);
    const [online, setOnline] = useState(false);
    const [message, setMessage] = useState("");
    const [filter, setFilter] = useState("all");
    const [search, setSearch] = useState("");
    const [soundName, setSoundName] = useState("");

    const timerStart = useRef(0);
    const audioRef = useRef(null);
    const lastSound = useRef(-1);
    const notificationTimeout = useRef(null);
    const confettiTimeout = useRef(null);

    // ТРИ СЛУЧАЙНЫХ ЗВУКА ПУКА
    async function fart() {
        if (!sound) return;

        try {
            const AudioContext =
                window.AudioContext || window.webkitAudioContext;

            if (!AudioContext) return;

            if (!audioRef.current) {
                audioRef.current = new AudioContext();
            }

            const ctx = audioRef.current;

            if (ctx.state === "suspended") {
                await ctx.resume();
            }

            const variants = [
                {
                    name: "💨 CLASSIC",
                    type: "sawtooth",
                    start: 115,
                    end: 35,
                    duration: 0.28,
                    filter: 450,
                    wobble: 24,
                    depth: 14
                },
                {
                    name: "💣 HEAVY",
                    type: "square",
                    start: 65,
                    end: 25,
                    duration: 0.65,
                    filter: 190,
                    wobble: 18,
                    depth: 8
                },
                {
                    name: "🎺 TURBO",
                    type: "triangle",
                    start: 180,
                    end: 45,
                    duration: 0.45,
                    filter: 650,
                    wobble: 38,
                    depth: 25
                }
            ];

            let index;

            do {
                index = Math.floor(Math.random() * variants.length);
            } while (index === lastSound.current);

            lastSound.current = index;

            const v = variants[index];
            const now = ctx.currentTime;

            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            const lowpass = ctx.createBiquadFilter();
            const vibration = ctx.createOscillator();
            const vibrationGain = ctx.createGain();

            osc.type = v.type;

            osc.frequency.setValueAtTime(v.start, now);

            osc.frequency.exponentialRampToValueAtTime(
                v.end,
                now + v.duration
            );

            lowpass.type = "lowpass";
            lowpass.frequency.value = v.filter;

            gain.gain.setValueAtTime(0.001, now);

            gain.gain.linearRampToValueAtTime(
                0.13,
                now + 0.025
            );

            gain.gain.exponentialRampToValueAtTime(
                0.001,
                now + v.duration
            );

            vibration.frequency.value = v.wobble;
            vibrationGain.gain.value = v.depth;

            vibration.connect(vibrationGain);
            vibrationGain.connect(osc.frequency);

            osc.connect(lowpass);
            lowpass.connect(gain);
            gain.connect(ctx.destination);

            osc.start(now);
            vibration.start(now);

            osc.stop(now + v.duration);
            vibration.stop(now + v.duration);

            osc.onended = () => {
                osc.disconnect();
                gain.disconnect();
                lowpass.disconnect();
                vibration.disconnect();
                vibrationGain.disconnect();
            };

            setSoundName(v.name);

        } catch (error) {
            console.log("Ошибка звука:", error);
        }
    }

    // ВКЛЮЧЕНИЕ И ОТКЛЮЧЕНИЕ ЗВУКА
    function toggleSound() {
        const next = !sound;

        setSound(next);
        localStorage.setItem(
            "call_sound",
            next ? "on" : "off"
        );

        notify(
            next
                ? "🔊 Звуки включены"
                : "🔇 Звуки отключены"
        );
    }

    // УВЕДОМЛЕНИЯ
    function notify(text) {
        clearTimeout(notificationTimeout.current);

        setMessage(text);

        notificationTimeout.current = setTimeout(() => {
            setMessage("");
        }, 3500);
    }

    // ЗАГРУЗКА ПУБЛИКАЦИЙ
    async function loadData() {
        try {
            const [visitsRes, statsRes] = await Promise.all([
                fetch(`${API}/visits`),
                fetch(`${API}/stats`)
            ]);

            if (!visitsRes.ok || !statsRes.ok) {
                throw new Error("Ошибка сервера");
            }

            const visitsData = await visitsRes.json();
            const statsData = await statsRes.json();

            setVisits(
                Array.isArray(visitsData) ? visitsData : []
            );

            setStats(statsData);
            setOnline(true);

        } catch (error) {
            setOnline(false);
            console.log(error);

        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        loadData();

        const interval = setInterval(loadData, 5000);

        return () => {
            clearInterval(interval);
            clearTimeout(notificationTimeout.current);
            clearTimeout(confettiTimeout.current);
        };
    }, []);

    // СЕКУНДОМЕР
    function startTimer() {
        if (running) return;

        timerStart.current = Date.now() - seconds * 1000;
        setRunning(true);

        notify("🚽 Тронометр запущен!");
    }

    function stopTimer() {
        if (running) {
            setSeconds(
                Math.min(
                    86400,
                    Math.floor(
                        (Date.now() - timerStart.current) / 1000
                    )
                )
            );
        }

        setRunning(false);
        notify("⏱️ Тронометр остановлен");
    }

    function resetTimer() {
        setRunning(false);
        setSeconds(0);
        notify("🔄 Время сброшено");
    }

    useEffect(() => {
        if (!running) return;

        const interval = setInterval(() => {
            const elapsed = Math.floor(
                (Date.now() - timerStart.current) / 1000
            );

            setSeconds(Math.min(elapsed, 86400));

            if (elapsed >= 86400) {
                setRunning(false);
            }
        }, 250);

        return () => clearInterval(interval);
    }, [running]);

    // ОТПРАВКА ПУБЛИКАЦИИ
    async function publish() {
        if (!username.trim()) {
            notify("⚠️ Введи никнейм!");
            return;
        }

        if (seconds <= 0) {
            notify("⚠️ Укажи время посещения!");
            return;
        }

        if (sending) return;

        const duration = running
            ? Math.min(
                86400,
                Math.floor(
                    (Date.now() - timerStart.current) / 1000
                )
            )
            : seconds;

        setRunning(false);
        setSeconds(duration);
        setSending(true);

        try {
            const response = await fetch(`${API}/visits`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    username: username.trim(),
                    visit_type: type,
                    duration,
                    activity,
                    description: description.trim(),
                    photo
                })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.error || "Ошибка публикации"
                );
            }

            localStorage.setItem(
                "call_name",
                username.trim()
            );

            setSeconds(0);
            setDescription("");
            setCelebrate(true);

            notify("🎉 Публикация успешно отправлена!");

            clearTimeout(confettiTimeout.current);

            confettiTimeout.current = setTimeout(() => {
                setCelebrate(false);
            }, 2500);

            await loadData();

        } catch (error) {
            notify("❌ " + error.message);

        } finally {
            setSending(false);
        }
    }

    // ФИЛЬТРАЦИЯ ЛЕНТЫ
    const filteredVisits = visits.filter(visit => {
        const matchesType =
            filter === "all" || visit.visit_type === filter;

        const matchesSearch = (visit.username || "")
            .toLowerCase()
            .includes(search.toLowerCase());

        return matchesType && matchesSearch;
    });

    return (
        <div
            className="app"
            onClick={event => {
                const button = event.target.closest("button");

                if (
                    button &&
                    !button.disabled &&
                    !button.dataset.silent
                ) {
                    fart();
                }
            }}
        >
            <div className="background-orb orb-one"></div>
            <div className="background-orb orb-two"></div>
            <div className="background-orb orb-three"></div>

            <div className="poop-background" aria-hidden="true">
                {Array.from({ length: 30 }, (_, i) => (
                    <span
                        className="floating-poop"
                        key={i}
                        style={{
                            left: `${(i * 37) % 100}%`,
                            fontSize: `${15 + (i * 7) % 25}px`,
                            animationDuration: `${10 + (i * 3) % 15}s`,
                            animationDelay: `-${i * 1.7}s`,
                            opacity: 0.08 + (i % 5) * 0.04
                        }}
                    >
                        💩
                    </span>
                ))}
            </div>

            {/* ШАПКА САЙТА */}
            <header>
                <div className="brand">
                    <img className="brand-icon" src="/logo.png" alt="CALLTRACKER" />

                    <div>
                        <div className="logo">
                            CALLTRACKER
                        </div>

                        <small>THE NEXT GENERATION</small>
                    </div>
                </div>

                <div className="header-actions">
                    <div className={`server-status ${online ? "connected" : "disconnected"
                        }`}>
                        {online ? "● ONLINE" : "● OFFLINE"}
                    </div>

                    <button
                        className="sound-button"
                        data-silent="true"
                        onClick={toggleSound}
                    >
                        {sound ? "🔊" : "🔇"}
                    </button>
                </div>
            </header>

            <main>

                {/* ГЛАВНЫЙ ЭКРАН */}
                <section className="hero">
                    <div className="version-badge">
                        ✦ VERSION 2.0
                    </div>

                    <div className="mascot-container">
                        <div className="mascot-ring"></div>
                        <div className="mascot-ring second"></div>
                        <div className="mascot">💩</div>
                    </div>

                    <h1>CALLTRACKER</h1>

                    <p>FITNESSTRACKER УСТАРЕЛ.</p>

                    <strong>
                        Добро пожаловать в новую эру.
                    </strong>

                    <div className="hero-description">
                        Считай не шаги, а походы.
                    </div>

                    <button
                        className="hero-button"
                        onClick={() => {
                            document
                                .getElementById("new-visit")
                                ?.scrollIntoView({
                                    behavior: "smooth"
                                });
                        }}
                    >
                        🚽 Создать публикацию
                    </button>
                </section>

                {/* ОБЩАЯ СТАТИСТИКА */}
                <section className="stats">
                    <article>
                        <div className="stat-icon">💩</div>
                        <span>Всего походов</span>
                        <h2>{stats.total_visits || 0}</h2>
                        <small>За всё время</small>
                    </article>

                    <article>
                        <div className="stat-icon">👥</div>
                        <span>Никнеймов</span>
                        <h2>{stats.users || 0}</h2>
                        <small>Сообщество</small>
                    </article>

                    <article>
                        <div className="stat-icon">⏱️</div>
                        <span>Время на троне</span>

                        <h2>
                            {formatTime(stats.total_duration)}
                        </h2>

                        <small>Общее время</small>
                    </article>
                </section>

                {/* НОВОЕ ПОСЕЩЕНИЕ */}
                <section className="panel" id="new-visit">
                    <div className="section-heading">
                        <div className="section-icon">🚽</div>

                        <div>
                            <h2>Новое посещение</h2>
                            <small>Создай шуточную запись</small>
                        </div>
                    </div>

                    <label>Твой никнейм</label>

                    <input
                        value={username}
                        maxLength={30}
                        placeholder="Например, ToiletKing"
                        onChange={event =>
                            setUsername(event.target.value)
                        }
                    />

                    <label>Что произошло?</label>

                    <div className="choices type-choices">
                        {Object.entries(TYPES).map(([key, value]) => (
                            <button
                                key={key}
                                className={
                                    type === key ? "active" : ""
                                }
                                onClick={() => setType(key)}
                            >
                                {value}
                            </button>
                        ))}
                    </div>

                    {/* ТРОНОМЕТР */}
                    <div className={`timer ${running ? "timer-running" : ""
                        }`}>
                        <div className="timer-title">
                            Т Р О Н О М Е Т Р
                        </div>

                        <div className="timer-status">
                            {running
                                ? "🟢 Секундомер работает"
                                : "⚪ Секундомер остановлен"}
                        </div>

                        <div className="clock">
                            {formatTime(seconds)}
                        </div>

                        <div className="choices">
                            {!running ? (
                                <button
                                    className="start-button"
                                    onClick={startTimer}
                                >
                                    ▶ Старт
                                </button>
                            ) : (
                                <button
                                    className="stop-button"
                                    onClick={stopTimer}
                                >
                                    ⏸ Стоп
                                </button>
                            )}

                            <button onClick={resetTimer}>
                                ↻ Сброс
                            </button>
                        </div>
                    </div>

                    <label>Или укажи минуты вручную</label>

                    <input
                        type="number"
                        min="0"
                        max="1440"
                        step="0.5"
                        disabled={running}
                        value={
                            Number((seconds / 60).toFixed(2))
                        }
                        onChange={event => {
                            const minutes = Math.max(
                                0,
                                Math.min(
                                    1440,
                                    Number(event.target.value) || 0
                                )
                            );

                            setSeconds(Math.round(minutes * 60));
                        }}
                    />

                    {/* ЗАНЯТИЕ */}
                    <label>Чем занимался?</label>

                    <div className="activity-grid">
                        {ACTIVITIES.map(item => (
                            <button
                                key={item}
                                className={
                                    activity === item
                                        ? "active"
                                        : ""
                                }
                                onClick={() => setActivity(item)}
                            >
                                {item}
                            </button>
                        ))}
                    </div>

                    {/* КОММЕНТАРИЙ */}
                    <label>Комментарий</label>

                    <textarea
                        value={description}
                        maxLength={300}
                        placeholder="Расскажи смешную историю..."
                        onChange={event =>
                            setDescription(event.target.value)
                        }
                    />

                    <div className="character-count">
                        {description.length}/300
                    </div>

                    {/* СТИКЕРЫ */}
                    <label>Выбери мем-стикер</label>

                    <div className="stickers">
                        {STICKERS.map(sticker => (
                            <button
                                key={sticker}
                                className={
                                    photo === sticker
                                        ? "active"
                                        : ""
                                }
                                onClick={() => setPhoto(sticker)}
                            >
                                {sticker}
                            </button>
                        ))}
                    </div>

                    {/* ПРЕДПРОСМОТР */}
                    <div className="preview">
                        <small>ПРЕДПРОСМОТР ПУБЛИКАЦИИ</small>

                        <div className="post">
                            <div className="post-avatar">
                                {photo}
                            </div>

                            <div className="post-info">
                                <h3>
                                    {username || "Твой никнейм"}
                                </h3>

                                <p>{TYPES[type]}</p>
                                <p>⏱️ {formatTime(seconds)}</p>
                                <p>📱 {activity}</p>

                                {description && (
                                    <p>{description}</p>
                                )}
                            </div>
                        </div>
                    </div>

                    <button
                        className="publish"
                        disabled={sending || !online}
                        onClick={publish}
                    >
                        {sending
                            ? "⏳ Отправляем..."
                            : "💩 Опубликовать"}
                    </button>

                    <p className="privacy-note">
                        🌍 Публикация будет видна всем.
                        Используй вымышленные данные,
                        никнеймы и мемы.
                    </p>
                </section>

                {/* МИРОВАЯ ЛЕНТА */}
                <section className="panel feed-panel">
                    <div className="section-heading">
                        <div className="section-icon">🌍</div>

                        <div>
                            <h2>Мировая лента</h2>
                            <small>Последние публикации</small>
                        </div>
                    </div>

                    <div className="feed-toolbar">
                        <span className="live">
                            {online ? "● LIVE" : "● OFFLINE"}
                        </span>

                        <button onClick={loadData}>
                            ↻ Обновить
                        </button>
                    </div>

                    <input
                        className="search"
                        placeholder="🔍 Поиск по никнейму..."
                        value={search}
                        onChange={event =>
                            setSearch(event.target.value)
                        }
                    />

                    <div className="choices feed-filters">
                        {[
                            ["all", "🌍 Все"],
                            ["big", "💩"],
                            ["small", "💧"],
                            ["both", "🚽"]
                        ].map(([key, title]) => (
                            <button
                                key={key}
                                className={
                                    filter === key ? "active" : ""
                                }
                                onClick={() => setFilter(key)}
                            >
                                {title}
                            </button>
                        ))}
                    </div>

                    {loading && (
                        <div className="empty-feed">
                            <div className="loading-icon">💩</div>
                            <p>Загрузка публикаций...</p>
                        </div>
                    )}

                    {!loading && !online && (
                        <div className="empty-feed">
                            <h2>⚠️ Сервер недоступен</h2>
                            <p>Проверь подключение к backend.</p>
                        </div>
                    )}

                    {!loading &&
                        online &&
                        filteredVisits.length === 0 && (
                            <div className="empty-feed">
                                <div className="empty-icon">🚽</div>
                                <h2>Пока пусто</h2>
                                <p>Публикации не найдены.</p>
                            </div>
                        )}

                    {filteredVisits.map(visit => (
                        <article className="post" key={visit.id}>
                            <div className="post-avatar">
                                {STICKERS.includes(visit.photo)
                                    ? visit.photo
                                    : "💩"}
                            </div>

                            <div className="post-info">
                                <div className="post-heading">
                                    <h3>{visit.username}</h3>

                                    <span className="post-id">
                                        #{visit.id}
                                    </span>
                                </div>

                                <div className="post-type">
                                    {TYPES[visit.visit_type]}
                                </div>

                                <div className="post-details">
                                    <span>
                                        ⏱️ {formatTime(visit.duration)}
                                    </span>

                                    <span>
                                        📱 {visit.activity}
                                    </span>
                                </div>

                                {visit.description && (
                                    <p className="post-description">
                                        {visit.description}
                                    </p>
                                )}

                                <small>
                                    {new Date(visit.created_at)
                                        .toLocaleString("ru-RU")}
                                </small>
                            </div>
                        </article>
                    ))}

                    <div className="feed-footer">
                        Автообновление каждые 5 секунд
                    </div>
                </section>

                {/* ПРОВЕРКА ЗВУКОВ */}
                <section className="panel sound-panel">
                    <h2>🔊 FART ENGINE 2.0</h2>

                    <p>
                        Три случайных синтезированных звука.
                    </p>

                    <div className="sound-types">
                        <span>💨 Classic</span>
                        <span>💣 Heavy</span>
                        <span>🎺 Turbo</span>
                    </div>

                    <button
                        className="publish"
                        disabled={!sound}
                        onClick={() => {
                            notify("💨 Проверка звука");
                        }}
                    >
                        💨 Проверить звук
                    </button>

                    {soundName && (
                        <p className="current-sound">
                            Последний звук: {soundName}
                        </p>
                    )}
                </section>

            </main>

            {/* УВЕДОМЛЕНИЯ */}
            {message && (
                <div className="toast">
                    {message}
                </div>
            )}

            {/* КОНФЕТТИ */}
            {celebrate && (
                <div className="confetti">
                    {Array.from({ length: 45 }, (_, index) => (
                        <span
                            key={index}
                            style={{
                                left: `${index * 2.2}%`,
                                animationDelay:
                                    `${(index % 9) * 0.08}s`,
                                fontSize:
                                    `${25 + (index % 5) * 7}px`
                            }}
                        >
                            {["💩", "🎉", "🚽", "✨", "💨"][index % 5]}
                        </span>
                    ))}
                </div>
            )}

            {/* ПОДВАЛ */}
            <footer>
                <div className="footer-logo">
                    💩 CALLTRACKER
                </div>

                <p>FITNESSTRACKER УСТАРЕЛ.</p>

                <p>Каждый поход имеет значение.</p>

                <small>
                    © 2026 CALLTRACKER · Version 2.0
                </small>
            </footer>
        </div>
    );
}
