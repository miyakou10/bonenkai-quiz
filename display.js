import { initializeApp } from "https://www.gstatic.com/firebasejs/13.0.0/firebase-app.js";
import {
  getDatabase,
  ref,
  onValue,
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
const roomRef = ref(db, "rooms/bonenkai");

const LETTERS = ["A", "B", "C", "D", "E"];

const MEDALS = {
  1: "🥇",
  2: "🥈",
  3: "🥉",
  4: "🏅",
  5: "🏅",
};

const ids = [
  "displayLobby",
  "displayQuestion",
  "displayAnswers",
  "displayResult",
  "displayFinal",
];

const el = Object.fromEntries(
  [
    "displayLobby",
    "displayQuestion",
    "displayAnswers",
    "displayResult",
    "displayFinal",
    "displayQuestionNo",
    "displayAnswerCount",
    "displayQuestionText",
    "displayChoices",
    "displayQuestionStatus",
    "displayAnswersQuestion",
    "displayAnswerGroups",
    "displayResultQuestion",
    "displayCorrectAnswer",
    "displayResultStats",
    "displayWinner",
    "displayRanking",
  ].map((id) => [id, document.getElementById(id)]),
);

let roomData = null;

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

const participants = () =>
  Object.entries(roomData?.participants || {}).map(([id, p]) => ({
    id,
    ...p,
  }));

function getQuestions(phase = roomData?.phase) {
  return phase === "sample"
    ? roomData?.sampleQuestions || []
    : roomData?.questions || [];
}

function getAnswers(p, phase = roomData?.phase) {
  return phase === "sample" ? p.sampleAnswers || {} : p.answers || {};
}

function showScreen(id) {
  ids.forEach((key) => el[key].classList.add("hidden"));
  el[id].classList.remove("hidden");
}

function currentQuestion() {
  return (
    getQuestions()[roomData?.phase]?.[roomData?.currentQuestion] ||
    getQuestions()[roomData?.currentQuestion]
  );
}

function answerSnapshot() {
  return roomData?.previousAnswers?.answers || {};
}

function renderQuestion() {
  const q = currentQuestion();

  if (!q) {
    showScreen("displayLobby");
    return;
  }

  showScreen("displayQuestion");

  const questions = getQuestions();

  el.displayQuestionNo.textContent = `${roomData.phase === "sample" ? "SAMPLE " : "QUESTION "}${roomData.currentQuestion + 1} / ${questions.length}`;

  el.displayQuestionText.textContent = q.question;

  el.displayChoices.innerHTML = q.choices
    .map(
      (choice, i) => `
    <div class="display-choice">
      <span>${LETTERS[i] || i + 1}</span>
      <strong>${escapeHtml(choice)}</strong>
    </div>
  `,
    )
    .join("");

  const count = participants().filter(
    (p) => getAnswers(p)[roomData.currentQuestion] != null,
  ).length;

  el.displayAnswerCount.textContent = `${count} / ${participants().length}人 回答済み`;

  el.displayQuestionStatus.textContent =
    roomData.status === "question"
      ? "回答受付中"
      : "回答受付終了・発表をお待ちください";
}

function renderAnswerGroups() {
  const index =
    roomData.previousAnswers?.questionIndex ?? roomData.currentQuestion;

  const phase = roomData.previousAnswers?.phase || roomData.phase;
  const q = getQuestions(phase)[index];

  if (!q) return;

  showScreen("displayAnswers");

  el.displayAnswersQuestion.textContent = `第${index + 1}問：${q.question}`;

  const answers = answerSnapshot();

  const groups = q.choices
    .map((choice, choiceIndex) => {
      const names = Object.values(answers)
        .filter((a) => Number(a.choice) === choiceIndex)
        .map((a) => escapeHtml(a.name));

      return `
      <section class="display-answer-group">
        <h2>
          <span>${LETTERS[choiceIndex] || choiceIndex + 1}</span>
          ${escapeHtml(choice)}
          <small>${names.length}人</small>
        </h2>
        <div class="display-answer-names">
          ${
            names.length
              ? names.map((name) => `<span>${name}</span>`).join("")
              : "<span class='display-no-answer'>回答者なし</span>"
          }
        </div>
      </section>
    `;
    })
    .join("");

  // 未回答者のグループは表示しない。
  el.displayAnswerGroups.innerHTML = groups;
}

function renderCorrectResult() {
  const index =
    roomData.previousAnswers?.questionIndex ?? roomData.currentQuestion;

  const phase = roomData.previousAnswers?.phase || roomData.phase;
  const q = getQuestions(phase)[index];

  if (!q) return;

  showScreen("displayResult");

  el.displayResultQuestion.textContent = `第${index + 1}問`;

  el.displayCorrectAnswer.innerHTML = `
    <span class="display-answer-check">○</span>
    ${escapeHtml(q.choices[q.answer])}
  `;

  const answers = Object.values(answerSnapshot());

  const correct = answers
    .filter((a) => Number(a.choice) === q.answer)
    .sort((a, b) => Number(a.elapsedMs) - Number(b.elapsedMs));

  let previousElapsedMs = null;
  let currentRank = 0;

  const rows = correct.length
    ? correct
        .map((a, i) => {
          const elapsedMs = Number(a.elapsedMs);

          if (i === 0 || elapsedMs !== previousElapsedMs) {
            currentRank = i + 1;
          }

          previousElapsedMs = elapsedMs;

          return `
          <div class="display-speed-row ${
            currentRank <= 3 ? "display-speed-top" : ""
          }">
            <b>${MEDALS[currentRank] || ""} ${currentRank}位</b>
            <strong>${escapeHtml(a.name)} さん</strong>
            <span>${(elapsedMs / 1000).toFixed(2)}秒</span>
          </div>
        `;
        })
        .join("")
    : `<p class="display-top-three-empty">正解者はいません</p>`;

  el.displayResultStats.innerHTML = `
    <div class="display-correct-count">
      正解者 ${correct.length} / ${participants().length}人
    </div>
    <h2 class="display-speed-title">
      正解者全員の回答速度ランキング
    </h2>
    <div class="display-speed-ranking">${rows}</div>
  `;
}

function calculateRanking(phase) {
  const questions = getQuestions(phase);

  return participants()
    .map((p) => {
      const answers = getAnswers(p, phase);

      let correctCount = 0;
      let totalAnswerTime = 0;

      questions.forEach((q, i) => {
        const a = answers[i];

        if (!a) return;

        totalAnswerTime += Number(a.elapsedMs || 0);

        if (Number(a.choice) === q.answer) {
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
  showScreen("displayFinal");

  const ranking = calculateRanking(phase);
  const questions = getQuestions(phase);

  const heading = el.displayFinal.querySelector("h1");

  if (heading) {
    heading.textContent =
      phase === "sample" ? "サンプル問題 総合結果" : "最終結果";
  }

  // 別枠のトップ5は作らず、全員を一覧表示する。
  el.displayWinner.innerHTML = "";

  if (!ranking.length) {
    el.displayRanking.innerHTML = "<p>参加者はいません。</p>";
    return;
  }

  let currentRank = 0;

  el.displayRanking.innerHTML = ranking
    .map((p, i) => {
      const previous = ranking[i - 1];

      const sameRank =
        previous &&
        p.accuracy === previous.accuracy &&
        p.totalAnswerTime === previous.totalAnswerTime;

      if (!sameRank) currentRank = i + 1;

      const rankLabel = `${MEDALS[currentRank] || ""} ${currentRank}位`;

      return `
      <div class="display-rank-row">
        <b>${rankLabel}</b>
        <strong>${escapeHtml(p.name)}</strong>
        <span>${(p.accuracy * 100).toFixed(0)}%</span>
        <span>${p.correctCount}/${questions.length}問</span>
        <span>${(p.totalAnswerTime / 1000).toFixed(2)}秒</span>
      </div>
    `;
    })
    .join("");
}

function render() {
  if (!roomData) return;

  switch (roomData.status) {
    case "lobby":
      showScreen("displayLobby");
      break;

    case "question":
    case "result_ready":
      renderQuestion();
      break;

    case "answers_revealed":
      renderAnswerGroups();
      break;

    case "result":
      renderCorrectResult();
      break;

    case "sample_final":
      renderFinal("sample");
      break;

    case "final":
      renderFinal("main");
      break;

    default:
      showScreen("displayLobby");
  }
}

onValue(roomRef, (snapshot) => {
  roomData = snapshot.val();
  render();
});
