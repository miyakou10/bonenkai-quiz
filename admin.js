import { initializeApp } from "https://www.gstatic.com/firebasejs/13.0.0/firebase-app.js";
import {
  getDatabase,
  ref,
  set,
  update,
  get,
  onValue,
  serverTimestamp,
  remove,
} from "https://www.gstatic.com/firebasejs/13.0.0/firebase-database.js";

const firebaseConfig = {
  apiKey: "AIzaSyDfLVi-Pn-txPql4-jq5SeyCSNZoB5i5d4",
  authDomain: "bonenkai-quiz.firebaseapp.com",
  databaseURL: "https://bonenkai-quiz-default-rtdb.firebaseio.com",
  projectId: "bonenkai-quiz",
  storageBucket: "bonenkai-quiz.firebasestorage.app",
  messagingSenderId: "1098766456590",
  appId: "1:1098766456590:web:6dd79790d75584c17c695f",
  measurementId: "G-JG20V7J6CB",
};

const app = initializeApp(firebaseConfig);
const db = getDatabase(app);
const ROOM = "bonenkai";
const TIME_LIMITS = {
  sample: 30,
  main: 10,
};

function getTimeLimit() {
  return TIME_LIMITS[roomData?.phase] ?? 10;
}
const LETTERS = ["A", "B", "C", "D"];

const roomRef = ref(db, `rooms/${ROOM}`);

const el = Object.fromEntries(
  [
    "participantCount",
    "participantList",
    "questionNumber",
    "questionText",
    "currentChoices",
    "answeredCount",
    "timer",
    "startBtn",
    "answersBtn",
    "correctBtn",
    "nextBtn",
    "finalBtn",
    "sampleFinalBtn",
    "normalPhaseBtn",
    "resetBtn",
    "finalPanel",
    "finalResults",
    "resultPreview",
  ].map((id) => [id, document.getElementById(id)]),
);

let roomData = null;
let timerId = null;

const SAMPLE_QUIZ_DATA = [
  {
    question: "日本で一番高い山は？",
    choices: ["富士山", "北岳", "奥穂高岳", "槍ヶ岳"],
    answer: 0,
  },
  {
    question: "1週間は何日？",
    choices: ["5日", "7日", "10日", "14日"],
    answer: 1,
  },
  {
    question: "信号機の「進め」を表す色は？",
    choices: ["赤", "黄", "青（緑）", "白"],
    answer: 2,
  },
];

const QUIZ_DATA = [
  {
    question: "【麻雀】リーチを宣言した後、自分の手牌を自由に変更できる？",
    choices: ["できる", "できない", "伏せ牌で切るならできる"],
    answer: 1,
  },
  {
    question: "【麻雀】この中で最も点数が高い役満は何？",
    choices: ["国士無双", "四暗刻", "大三元", "全部同じ"],
    answer: 3,
  },
  {
    question:
      "【ダーツ】ダーツボードで、数字の「20」のエリアの一番外側にある細いリングに入ると何点？",
    choices: ["20点", "40点", "60点", "80点"],
    answer: 1,
  },
  {
    question:
      "【ダーツ】ダーツを投げるときに持つ、先端についている針のような部分を何という？",
    choices: ["チップ", "シャフト", "バレル", "フライト"],
    answer: 0,
  },
  {
    question: "【旅行】ラスベガスがあるアメリカの州はどこ？",
    choices: ["カリフォルニア州", "テキサス州", "フロリダ州", "ネバダ州"],
    answer: 3,
  },
  {
    question: "【旅行】日本からハワイへ行く場合、到着する主な空港はどれ？",
    choices: [
      "ダニエル・K・イノウエ国際空港",
      "ロサンゼルス国際空港",
      "グアム国際空港",
      "ジョン・F・ケネディ国際空港",
    ],
    answer: 0,
  },
  {
    question: "【盆栽・観葉植物】枝や幹を曲げて樹形を整えるために使う道具は？",
    choices: ["剪定ばさみ", "支柱", "針金", "添え木"],
    answer: 2,
  },
  {
    question:
      "【盆栽・観葉植物】盆栽を育てる場所として、基本的に適しているのは？",
    choices: [
      "一日中暗い玄関",
      "一日中エアコンが当たる室内",
      "日光と風通しが確保できる屋外",
      "暖房の近く",
    ],
    answer: 2,
  },
  {
    question: "【将棋】将棋で、成ることができない駒はどれ？",
    choices: ["銀将", "金将", "桂馬", "香車"],
    answer: 1,
  },
  {
    question: "【将棋】「二歩」とは、どんな反則？",
    choices: [
      "1回の手番で2回動くこと",
      "同じ縦の列に自分の歩を2枚置くこと",
      "歩を2マス進めること",
      "歩で相手の駒を2枚取ること",
    ],
    answer: 0,
  },
  {
    question: "【格闘技】UFCの本拠地がある国はどこ？",
    choices: ["日本", "イギリス", "タイ", "アメリカ"],
    answer: 3,
  },
  {
    question:
      "【格闘技】2018年のRIZIN.13で、那須川天心とキックボクシングルールで対戦した総合格闘家は誰？",
    choices: ["朝倉海", "堀口恭司", "扇久保博正", "所英男"],
    answer: 1,
  },
  {
    question: "【Mr.Children】「HANABI」が主題歌として使われたテレビドラマは？",
    choices: [
      "コード・ブルー",
      "オレンジデイズ",
      "ビューティフルライフ",
      "HERO",
    ],
    answer: 0,
  },
  {
    question:
      "【Mr.Children】「高ければ高い壁の方が」のフレーズが登場する曲は？",
    choices: [
      "光の射す方へ",
      "終わりなき旅",
      "innocent world",
      "Tomorrow never knows",
    ],
    answer: 1,
  },
  {
    question: "【ブラインドドール】？",
    choices: ["", "", "", ""],
    answer: 0,
  },
  {
    question: "【ブラインドドール】？",
    choices: ["", "", "", ""],
    answer: 0,
  },
  {
    question: "【動物】？",
    choices: ["", "", "", ""],
    answer: 0,
  },
  {
    question: "【動物】？",
    choices: ["", "", "", ""],
    answer: 0,
  },
  {
    question: "【ポケモン】？",
    choices: ["", "", "", ""],
    answer: 0,
  },
  {
    question: "【ポケモン】？",
    choices: ["", "", "", ""],
    answer: 0,
  },
  {
    question: "【ディズニー】？",
    choices: ["", "", "", ""],
    answer: 0,
  },
  {
    question: "【ディズニー】？",
    choices: ["", "", "", ""],
    answer: 0,
  },
  {
    question: "【競馬】？",
    choices: ["", "", "", ""],
    answer: 0,
  },
  {
    question: "【競馬】？",
    choices: ["", "", "", ""],
    answer: 0,
  },
  {
    question: "【カフェ】？",
    choices: ["", "", "", ""],
    answer: 0,
  },
  {
    question: "【カフェ】？",
    choices: ["", "", "", ""],
    answer: 0,
  },
  {
    question: "【アウトドアアクティビティ】？",
    choices: ["", "", "", ""],
    answer: 0,
  },
  {
    question: "【アウトドアアクティビティ】？",
    choices: ["", "", "", ""],
    answer: 0,
  },
];

const escapeHtml = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;",
      })[c],
  );

const show = (node) => node?.classList.remove("hidden");
const hide = (node) => node?.classList.add("hidden");

const participants = () =>
  Object.entries(roomData?.participants || {}).map(([id, p]) => ({
    id,
    ...p,
  }));

function getQuestions() {
  return roomData?.phase === "sample"
    ? roomData.sampleQuestions || SAMPLE_QUIZ_DATA
    : roomData?.questions || QUIZ_DATA;
}

function getAnswerCollection(participant) {
  return roomData?.phase === "sample"
    ? participant.sampleAnswers
    : participant.answers;
}

function currentQuestion() {
  return getQuestions()[roomData?.currentQuestion] || null;
}

function answeredParticipants() {
  return participants().filter(
    (p) => getAnswerCollection(p)?.[roomData.currentQuestion] != null,
  );
}

function renderParticipants() {
  const list = participants();

  el.participantCount.textContent = list.length;
  el.participantList.className = list.length
    ? "participant-list"
    : "participant-list empty";

  el.participantList.innerHTML = list.length
    ? list
        .map(
          (p) =>
            `<span class="participant-chip">👤 ${escapeHtml(p.name)}</span>`,
        )
        .join("")
    : "参加者を待っています…";
}

function setButtons() {
  const status = roomData.status;

  [
    el.startBtn,
    el.answersBtn,
    el.correctBtn,
    el.nextBtn,
    el.finalBtn,
    el.sampleFinalBtn,
    el.normalPhaseBtn,
  ].forEach(hide);

  if (status === "lobby") show(el.startBtn);

  if (status === "result_ready") show(el.answersBtn);

  if (status === "answers_revealed") show(el.correctBtn);

  if (status === "result") {
    const questions = getQuestions();

    if (roomData.currentQuestion < questions.length - 1) {
      show(el.nextBtn);
    } else if (roomData.phase === "sample") {
      show(el.sampleFinalBtn);
    } else {
      show(el.finalBtn);
    }
  }

  if (status === "sample_final") {
    show(el.normalPhaseBtn);
  }
}

function renderQuestion() {
  const q = currentQuestion();

  if (!q) return renderLobby();

  const questions = getQuestions();
  const index = roomData.currentQuestion;

  el.questionNumber.textContent = `${roomData.phase === "sample" ? "SAMPLE" : "QUESTION"} ${index + 1} / ${questions.length}`;

  el.questionText.textContent = q.question;

  el.currentChoices.innerHTML = q.choices
    .map((choice, i) => {
      const revealed = roomData.status === "result";
      const correct = revealed && i === q.answer;
      const dim = revealed && i !== q.answer;

      return `
      <div class="host-choice ${correct ? "correct-choice" : ""} ${dim ? "incorrect-choice" : ""}">
        <span class="choice-letter">${LETTERS[i] || i + 1}</span>
        <span>${escapeHtml(choice)}</span>
        ${correct ? '<b class="correct-mark">○</b>' : ""}
      </div>
    `;
    })
    .join("");

  el.answeredCount.textContent = `${answeredParticipants().length} / ${participants().length}`;

  el.resultPreview.textContent =
    roomData.status === "result_ready"
      ? "回答受付終了。回答一覧を公開できます。"
      : roomData.status === "answers_revealed"
        ? "回答一覧を公開中。正解はまだ非公開です。"
        : "";

  if (["result_ready", "answers_revealed"].includes(roomData.status)) {
    show(el.resultPreview);
  } else {
    hide(el.resultPreview);
  }

  setButtons();
}

function renderLobby() {
  el.questionNumber.textContent = "LOBBY";
  el.questionText.textContent = "ゲーム開始待ち";
  el.currentChoices.innerHTML = "";
  el.answeredCount.textContent = `0 / ${participants().length}`;
  el.timer.textContent = "";

  hide(el.resultPreview);
  setButtons();
}

function stopTimer() {
  if (timerId) clearInterval(timerId);
  timerId = null;
}

function startTimer() {
  stopTimer();

  if (roomData?.status !== "question" || !roomData.questionStartedAt) {
    el.timer.textContent = "";
    return;
  }

  const startedAt = Number(roomData.questionStartedAt);

  timerId = setInterval(() => {
    const elapsed = (Date.now() - startedAt) / 1000;
    const remaining = Math.max(0, getTimeLimit() - elapsed);

    el.timer.textContent = `${remaining.toFixed(1)}s`;

    if (elapsed >= getTimeLimit()) {
      stopTimer();
      markResultReady();
    }
  }, 100);
}

async function markResultReady() {
  if (roomData?.status !== "question") return;

  await update(roomRef, {
    status: "result_ready",
    revealed: false,
  });
}

async function snapshotAnswers() {
  if (roomData?.status !== "result_ready") return;

  const index = roomData.currentQuestion;
  const q = currentQuestion();
  const snapshot = {};

  participants().forEach((p) => {
    const answer = getAnswerCollection(p)?.[index];

    if (!answer) return;

    snapshot[p.id] = {
      name: p.name,
      choice: Number(answer.choice),
      elapsedMs: Number(answer.elapsedMs || 0),
      correct: Number(answer.choice) === q.answer,
    };
  });

  await update(roomRef, {
    status: "answers_revealed",
    revealed: false,
    previousAnswers: {
      phase: roomData.phase,
      questionIndex: index,
      answers: snapshot,
    },
  });
}

async function revealCorrectAnswer() {
  if (roomData?.status !== "answers_revealed") return;

  await update(roomRef, {
    status: "result",
    revealed: true,
  });
}

async function startSampleGame() {
  if (roomData?.status !== "lobby") return;

  await update(roomRef, {
    phase: "sample",
    status: "question",
    currentQuestion: 0,
    sampleQuestions: SAMPLE_QUIZ_DATA,
    questions: QUIZ_DATA,
    questionStartedAt: serverTimestamp(),
    revealed: false,
    previousAnswers: null,
  });
}

async function nextQuestion() {
  if (roomData?.status !== "result") return;

  const next = roomData.currentQuestion + 1;
  const questions = getQuestions();

  if (next >= questions.length) return;

  await update(roomRef, {
    status: "question",
    currentQuestion: next,
    questionStartedAt: serverTimestamp(),
    revealed: false,
    previousAnswers: null,
  });
}

async function showSampleFinal() {
  if (roomData?.phase !== "sample" || roomData?.status !== "result") {
    return;
  }

  if (roomData.currentQuestion !== getQuestions().length - 1) return;

  await update(roomRef, {
    status: "sample_final",
    revealed: true,
    questionStartedAt: null,
  });
}

function calculateRanking(phase) {
  const questions =
    phase === "sample"
      ? roomData.sampleQuestions || SAMPLE_QUIZ_DATA
      : roomData.questions || QUIZ_DATA;

  return participants()
    .map((p) => {
      const answerMap =
        phase === "sample" ? p.sampleAnswers || {} : p.answers || {};

      let correctCount = 0;
      let totalAnswerTime = 0;

      questions.forEach((q, i) => {
        const answer = answerMap[i];

        if (!answer) return;

        totalAnswerTime += Number(answer.elapsedMs || 0);

        if (Number(answer.choice) === q.answer) {
          correctCount++;
        }
      });

      return {
        ...p,
        correctCount,
        totalAnswerTime,
        accuracy: questions.length ? correctCount / questions.length : 0,
      };
    })
    .sort(
      (a, b) =>
        b.accuracy - a.accuracy || a.totalAnswerTime - b.totalAnswerTime,
    );
}

function renderFinal(phase) {
  stopTimer();

  const ranking = calculateRanking(phase);
  const questions =
    phase === "sample"
      ? roomData.sampleQuestions || SAMPLE_QUIZ_DATA
      : roomData.questions || QUIZ_DATA;

  show(el.finalPanel);

  if (!ranking.length) {
    el.finalResults.innerHTML = "<p>参加者はいません。</p>";
    return;
  }

  const winner = ranking[0];
  let currentRank = 0;

  const medals = {
    1: "🥇",
    2: "🥈",
    3: "🥉",
    4: "🏅",
    5: "🏅",
  };

  const rows = ranking
    .map((p, i) => {
      const previous = ranking[i - 1];

      const sameRank =
        previous &&
        p.accuracy === previous.accuracy &&
        p.totalAnswerTime === previous.totalAnswerTime;

      if (!sameRank) currentRank = i + 1;

      return `
      <div class="rank-row">
        <b>${medals[currentRank] || ""} ${currentRank}位</b>
        <strong>${escapeHtml(p.name)}</strong>
        <span>${(p.accuracy * 100).toFixed(0)}%（${p.correctCount}/${questions.length}）</span>
        <span>${(p.totalAnswerTime / 1000).toFixed(2)}秒</span>
      </div>
    `;
    })
    .join("");

  el.finalResults.innerHTML = `
    <div class="winner-card">
      <div class="winner-crown">🏆</div>
      <div class="step">WINNER</div>
      <h3>${escapeHtml(winner.name)} さん</h3>
      <div class="winner-stats">
        正答率 <b>${(winner.accuracy * 100).toFixed(0)}%</b>
        正解 <b>${winner.correctCount}/${questions.length}</b>
        総回答時間 <b>${(winner.totalAnswerTime / 1000).toFixed(2)}秒</b>
      </div>
    </div>
    <div class="ranking">${rows}</div>
    <p class="result-note">
      順位は正答率、同率の場合は総回答時間の短さで決定します。
    </p>
  `;
}

async function startNormalPhase() {
  if (roomData?.status !== "sample_final") return;

  if (!confirm("サンプル結果を終了して通常問題を開始しますか？")) {
    return;
  }

  const updates = {};

  participants().forEach((p) => {
    updates[`participants/${p.id}/sampleAnswers`] = null;
  });

  updates.phase = "main";
  updates.status = "question";
  updates.currentQuestion = 0;
  updates.questionStartedAt = Date.now();
  updates.revealed = false;
  updates.previousAnswers = null;
  updates.questions = QUIZ_DATA;
  updates.sampleQuestions = SAMPLE_QUIZ_DATA;

  await update(roomRef, updates);
}

async function showFinal() {
  if (roomData?.phase !== "main" || roomData?.status !== "result") {
    return;
  }

  if (roomData.currentQuestion !== getQuestions().length - 1) return;

  await update(roomRef, {
    status: "final",
    revealed: true,
    questionStartedAt: null,
  });
}

async function resetGame() {
  if (!confirm("参加者・回答・進行状況をすべてリセットしますか？")) {
    return;
  }

  stopTimer();

  await set(roomRef, {
    status: "lobby",
    phase: "sample",
    currentQuestion: -1,
    questionStartedAt: null,
    revealed: false,
    sampleQuestions: SAMPLE_QUIZ_DATA,
    questions: QUIZ_DATA,
    participants: {},
    previousAnswers: null,
  });
}

el.startBtn.addEventListener("click", startSampleGame);
el.answersBtn.addEventListener("click", snapshotAnswers);
el.correctBtn.addEventListener("click", revealCorrectAnswer);
el.nextBtn.addEventListener("click", nextQuestion);
el.sampleFinalBtn.addEventListener("click", showSampleFinal);
el.normalPhaseBtn.addEventListener("click", startNormalPhase);
el.finalBtn.addEventListener("click", showFinal);
el.resetBtn.addEventListener("click", resetGame);

async function ensureRoom() {
  const snap = await get(roomRef);

  if (!snap.exists()) {
    await set(roomRef, {
      status: "lobby",
      phase: "sample",
      currentQuestion: -1,
      questionStartedAt: null,
      revealed: false,
      sampleQuestions: SAMPLE_QUIZ_DATA,
      questions: QUIZ_DATA,
      participants: {},
      previousAnswers: null,
    });
  } else {
    const data = snap.val();
    const updates = {};

    if (!data.questions) updates.questions = QUIZ_DATA;
    if (!data.sampleQuestions) updates.sampleQuestions = SAMPLE_QUIZ_DATA;
    if (!data.phase && data.status === "lobby") updates.phase = "sample";

    if (Object.keys(updates).length) {
      await update(roomRef, updates);
    }
  }
}

await ensureRoom();

onValue(roomRef, (snap) => {
  roomData = snap.val();

  if (!roomData) return;

  renderParticipants();

  hide(el.finalPanel);

  if (roomData.status === "sample_final") {
    setButtons();
    renderFinal("sample");
    return;
  }

  if (roomData.status === "final") {
    setButtons();
    renderFinal("main");
    return;
  }

  if (roomData.status === "lobby") {
    stopTimer();
    renderLobby();
    return;
  }

  renderQuestion();

  if (roomData.status === "question") {
    startTimer();
  } else {
    stopTimer();
  }
});
