const STORAGE_KEY = "ruang-latihan-upa-v1";
const LETTERS = ["A", "B", "C", "D"];
const NAVIGATOR_PAGE_SIZE = 60;
const MOTIVATION_INTERVAL_MS = 5 * 60 * 1000;
const MOTIVATION_HOLD_MS = 60 * 1000;
const MOTIVATION_EXIT_MS = 800;
const MOTIVATION_MESSAGES = [
  "DesyKUU sayang, sudah sampai sini. Lanjut satu soal lagi dan tetap tenang",
  "Istriku, tetap fokus. Usaha kecil yang konsisten juga berarti",
  "Hasianku, tarik napas sebentar. bisa kok, lanjut pelan-pelan aja yaaa",
  "Desyku sayang, pelan-pelan aja, yang penting terus maju",
  "Istriku, percaya sama dirimu; kau sudah belajar banyak sayang, pasti bisa !!!",
  "Hasianku, satu langkah kecil hari ini mendekatkanmu sama goals, SEMANGAT !!!",
];

const screens = {
  loading: document.querySelector("#loading-screen"),
  error: document.querySelector("#error-screen"),
  home: document.querySelector("#home-screen"),
  quiz: document.querySelector("#quiz-screen"),
  result: document.querySelector("#result-screen"),
};

const state = {
  questionBank: [],
  questions: [],
  answers: {},
  currentQuestion: 0,
  navigatorPage: 0,
  reviewFilter: "all",
  startedAt: null,
  finishedAt: null,
  motivationCount: 0,
  timerInterval: null,
  motivationTimeout: null,
};

const elements = {
  errorMessage: document.querySelector("#error-message"),
  questionTotal: document.querySelector("#question-total"),
  startButton: document.querySelector("#start-button"),
  restartButton: document.querySelector("#restart-button"),
  timer: document.querySelector("#timer"),
  progressLabel: document.querySelector("#progress-label"),
  answeredLabel: document.querySelector("#answered-label"),
  progressTrack: document.querySelector(".progress-track"),
  progressFill: document.querySelector("#progress-fill"),
  questionNumber: document.querySelector("#question-number"),
  questionText: document.querySelector("#question-text"),
  choices: document.querySelector("#choices"),
  questionGrid: document.querySelector("#question-grid"),
  navigatorHint: document.querySelector("#navigator-hint"),
  navigatorPagePrevious: document.querySelector("#navigator-page-previous"),
  navigatorPageNext: document.querySelector("#navigator-page-next"),
  navigatorPageLabel: document.querySelector("#navigator-page-label"),
  reviewFilters: document.querySelector("#review-filters"),
  reviewAllButton: document.querySelector("#review-all-button"),
  reviewWrongFilter: document.querySelector("#review-wrong-filter"),
  unansweredPanel: document.querySelector("#unanswered-panel"),
  unansweredCount: document.querySelector("#unanswered-count"),
  unansweredList: document.querySelector("#unanswered-list"),
  legendAnsweredLabel: document.querySelector("#legend-answered-label"),
  legendWrong: document.querySelector("#legend-wrong"),
  legendUnansweredLabel: document.querySelector("#legend-unanswered-label"),
  previousButton: document.querySelector("#previous-button"),
  nextButton: document.querySelector("#next-button"),
  finishButton: document.querySelector("#finish-button"),
  sidebarProgress: document.querySelector("#sidebar-progress"),
  reviewButton: document.querySelector("#review-button"),
  newSessionButton: document.querySelector("#new-session-button"),
  resultTime: document.querySelector("#result-time"),
  resultCorrect: document.querySelector("#result-correct"),
  resultScore: document.querySelector("#result-score"),
  resultAnswered: document.querySelector("#result-answered"),
  resultWrong: document.querySelector("#result-wrong"),
  resultUnanswered: document.querySelector("#result-unanswered"),
  reviewWrongButton: document.querySelector("#review-wrong-button"),
  motivationToast: document.querySelector("#motivation-toast"),
  motivationMessage: document.querySelector("#motivation-message"),
  dismissMotivation: document.querySelector("#dismiss-motivation"),
};

function showScreen(name) {
  for (const [screenName, element] of Object.entries(screens)) {
    element.hidden = screenName !== name;
  }
}

function validQuestionBank(data) {
  return Array.isArray(data) && data.length > 0 && data.every((item, index) =>
    item &&
    item.id === index + 1 &&
    typeof item.question === "string" &&
    item.question.trim().length > 0 &&
    Array.isArray(item.choices) &&
    item.choices.length === 4 &&
    item.choices.every((choice) => typeof choice === "string" && choice.trim().length > 0) &&
    Number.isInteger(item.correctAnswer) &&
    item.correctAnswer >= 0 &&
    item.correctAnswer < item.choices.length
  );
}

function shuffleQuestions() {
  const shuffled = [...state.questionBank];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled;
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      answers: state.answers,
      questionOrder: state.questions.map((question) => question.id),
      currentQuestion: state.currentQuestion,
      navigatorPage: state.navigatorPage,
      startedAt: state.startedAt,
      finishedAt: state.finishedAt,
      motivationCount: state.motivationCount,
      motivationInterval: MOTIVATION_INTERVAL_MS,
    }));
  } catch (error) {
    console.error("Progres tidak dapat disimpan di browser.", error);
    document.querySelector("#saved-indicator").textContent = "Gagal menyimpan";
    document.querySelector("#saved-indicator").classList.add("save-error");
  }
}

function restoreState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (!saved || typeof saved !== "object") return;

    const questionsById = new Map(state.questionBank.map((question) => [question.id, question]));
    let migratedQuestionOrder = false;
    if (Array.isArray(saved.questionOrder)) {
      const order = saved.questionOrder;
      if (
        order.length !== state.questionBank.length ||
        new Set(order).size !== order.length ||
        !order.every((questionId) => Number.isInteger(questionId) && questionsById.has(questionId))
      ) {
        throw new Error("Urutan soal tersimpan tidak cocok dengan bank soal.");
      }
      state.questions = order.map((questionId) => questionsById.get(questionId));
    } else if (Number.isFinite(saved.startedAt) && saved.startedAt > 0) {
      state.questions = shuffleQuestions();
      migratedQuestionOrder = true;
    }

    const answers = saved.answers && typeof saved.answers === "object" ? saved.answers : {};
    for (const [questionId, choice] of Object.entries(answers)) {
      const question = questionsById.get(Number(questionId));
      if (question && Number.isInteger(choice) && choice >= 0 && choice < question.choices.length) {
        state.answers[questionId] = choice;
      }
    }

    const currentQuestion = Number(saved.currentQuestion);
    if (Number.isInteger(currentQuestion) && currentQuestion >= 0 && currentQuestion < state.questions.length) {
      state.currentQuestion = migratedQuestionOrder
        ? state.questions.findIndex((question) => question.id === state.questionBank[currentQuestion].id)
        : currentQuestion;
    }
    if (Number.isInteger(saved.navigatorPage) && saved.navigatorPage >= 0) {
      state.navigatorPage = saved.navigatorPage;
    }
    if (Number.isFinite(saved.startedAt) && saved.startedAt > 0) {
      state.startedAt = saved.startedAt;
    }
    if (Number.isFinite(saved.finishedAt) && saved.finishedAt >= state.startedAt) {
      state.finishedAt = saved.finishedAt;
    }
    if (
      saved.motivationInterval === MOTIVATION_INTERVAL_MS &&
      Number.isInteger(saved.motivationCount) &&
      saved.motivationCount >= 0
    ) {
      state.motivationCount = saved.motivationCount;
    }
  } catch (error) {
    console.error("Progres tersimpan tidak dapat dibaca.", error);
  }
}

function answeredCount() {
  return Object.keys(state.answers).length;
}

function correctCount() {
  return state.questions.reduce((count, question) =>
    count + (state.answers[question.id] === question.correctAnswer ? 1 : 0), 0);
}

function wrongCount() {
  return answeredCount() - correctCount();
}

function visibleQuestionIndices() {
  return state.questions.reduce((indices, question, index) => {
    const answer = state.answers[question.id];
    const isWrong = Number.isInteger(answer) && answer !== question.correctAnswer;
    if (!state.finishedAt || state.reviewFilter === "all" || isWrong) {
      indices.push(index);
    }
    return indices;
  }, []);
}

function formatDuration(milliseconds) {
  const totalSeconds = Math.max(0, Math.floor(milliseconds / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return [hours, minutes, seconds].map((value) => String(value).padStart(2, "0")).join(":");
}

function elapsedTime() {
  if (!state.startedAt) return 0;
  return (state.finishedAt || Date.now()) - state.startedAt;
}

function updateTimer() {
  elements.timer.textContent = formatDuration(elapsedTime());
}

function hideMotivation() {
  window.clearTimeout(state.motivationTimeout);
  elements.motivationMessage.classList.remove("is-entering", "is-exiting");
  elements.motivationToast.hidden = true;
}

function showMotivation(messageIndex) {
  const message = MOTIVATION_MESSAGES[messageIndex % MOTIVATION_MESSAGES.length];
  elements.motivationMessage.textContent = message;
  elements.motivationMessage.classList.remove("is-entering", "is-exiting");
  elements.motivationToast.hidden = false;
  window.clearTimeout(state.motivationTimeout);
  void elements.motivationMessage.offsetWidth;
  elements.motivationMessage.classList.add("is-entering");
  state.motivationTimeout = window.setTimeout(() => {
    elements.motivationMessage.classList.remove("is-entering");
    elements.motivationMessage.classList.add("is-exiting");
    state.motivationTimeout = window.setTimeout(hideMotivation, MOTIVATION_EXIT_MS);
  }, MOTIVATION_HOLD_MS);
}

function checkMotivation() {
  if (!state.startedAt || state.finishedAt || screens.quiz.hidden || !elements.motivationToast.hidden) return;

  const dueCount = Math.floor(elapsedTime() / MOTIVATION_INTERVAL_MS);
  if (dueCount <= state.motivationCount || document.visibilityState !== "visible") return;

  state.motivationCount = dueCount;
  saveState();
  showMotivation(dueCount - 1);
}

function startTimer() {
  window.clearInterval(state.timerInterval);
  updateTimer();
  checkMotivation();
  if (!state.finishedAt) {
    state.timerInterval = window.setInterval(() => {
      updateTimer();
      checkMotivation();
    }, 1000);
  }
}

function renderHome() {
  showScreen("home");
  elements.questionTotal.textContent = String(state.questions.length);

  const hasSavedSession = Boolean(state.startedAt);
  elements.restartButton.hidden = !hasSavedSession;
  elements.startButton.textContent = !hasSavedSession
    ? "Mulai latihan"
    : state.finishedAt
      ? "Lihat hasil latihan"
      : "Lanjutkan latihan";
}

function renderQuestion() {
  const question = state.questions[state.currentQuestion];
  if (!question) return;

  elements.questionNumber.textContent = `SOAL ${state.currentQuestion + 1}`;
  elements.questionText.textContent = question.question;
  elements.choices.replaceChildren();

  question.choices.forEach((choiceText, index) => {
    const label = document.createElement("label");
    label.className = "choice";
    const isSelected = state.answers[question.id] === index;
    const isCorrect = index === question.correctAnswer;
    if (isSelected) label.classList.add("is-selected");
    if (state.finishedAt && isCorrect) label.classList.add("is-correct");
    if (state.finishedAt && isSelected && !isCorrect) label.classList.add("is-incorrect");

    const input = document.createElement("input");
    input.type = "radio";
    input.name = `question-${question.id}`;
    input.value = String(index);
    input.checked = state.answers[question.id] === index;
    input.disabled = Boolean(state.finishedAt);
    input.setAttribute("aria-label", `Pilihan ${LETTERS[index]}`);
    input.addEventListener("change", () => {
      state.answers[question.id] = index;
      state.finishedAt = null;
      saveState();
      renderQuestion();
      renderProgress();
    });

    const letter = document.createElement("span");
    letter.className = "choice-letter";
    letter.textContent = LETTERS[index];

    const text = document.createElement("span");
    text.textContent = choiceText;

    label.append(input, letter, text);
    if (state.finishedAt && (isCorrect || isSelected)) {
      const result = document.createElement("span");
      result.className = "choice-result";
      result.textContent = isCorrect
        ? question.correctAnswerNote
          ? `Kunci: ${question.correctAnswerNote}`
          : "Kunci jawaban"
        : "Jawabanmu";
      label.append(result);
    }
    elements.choices.append(label);
  });

  const visibleIndices = visibleQuestionIndices();
  const visiblePosition = visibleIndices.indexOf(state.currentQuestion);
  elements.previousButton.disabled = visiblePosition <= 0;
  elements.nextButton.disabled = visiblePosition < 0 || visiblePosition >= visibleIndices.length - 1;
  document.querySelector("#saved-indicator").textContent = "Tersimpan otomatis";
  document.querySelector("#saved-indicator").classList.remove("save-error");
}

function renderProgress() {
  const total = state.questions.length;
  const answered = answeredCount();
  const wrong = wrongCount();
  const percentage = total ? (answered / total) * 100 : 0;
  elements.progressLabel.textContent = `Soal ${state.currentQuestion + 1} dari ${total}`;
  elements.answeredLabel.textContent = `${answered} dijawab`;
  elements.sidebarProgress.textContent = state.finishedAt && state.reviewFilter === "wrong"
    ? `${wrong} salah`
    : `${answered}/${total}`;
  elements.progressFill.style.width = `${percentage}%`;
  elements.progressTrack.setAttribute("aria-valuenow", String(Math.round(percentage)));
  elements.reviewFilters.hidden = !state.finishedAt;
  elements.reviewAllButton.classList.toggle("is-active", state.reviewFilter === "all");
  elements.reviewWrongFilter.classList.toggle("is-active", state.reviewFilter === "wrong");
  elements.reviewWrongFilter.textContent = `Salah saja (${wrong})`;
  elements.reviewWrongFilter.disabled = wrong === 0;
  elements.navigatorHint.textContent = state.finishedAt && state.reviewFilter === "wrong"
    ? "Fokus pada soal yang salah"
    : "Pilih nomor untuk berpindah";
  elements.legendAnsweredLabel.textContent = state.finishedAt ? "Benar" : "Sudah dijawab";
  elements.legendWrong.hidden = !state.finishedAt;
  elements.legendUnansweredLabel.textContent = state.finishedAt ? "Kosong" : "Belum dijawab";

  for (const button of elements.questionGrid.children) {
    const questionIndex = Number(button.dataset.questionIndex);
    const question = state.questions[questionIndex];
    const questionId = question.id;
    const isAnswered = Object.hasOwn(state.answers, questionId);
    const isWrong = state.finishedAt && isAnswered && state.answers[questionId] !== question.correctAnswer;
    button.classList.toggle("is-current", questionIndex === state.currentQuestion);
    button.classList.toggle("is-answered", isAnswered && !isWrong);
    button.classList.toggle("is-wrong", Boolean(isWrong));
    button.classList.toggle("is-unanswered", Boolean(state.finishedAt) && !isAnswered);
    button.setAttribute("aria-current", questionIndex === state.currentQuestion ? "step" : "false");
  }
  renderUnansweredList();
}

function renderQuestionGrid() {
  const visibleIndices = visibleQuestionIndices();
  const pageCount = Math.max(1, Math.ceil(visibleIndices.length / NAVIGATOR_PAGE_SIZE));
  state.navigatorPage = Math.min(state.navigatorPage, pageCount - 1);
  const pageStart = state.navigatorPage * NAVIGATOR_PAGE_SIZE;
  const pageIndices = visibleIndices.slice(pageStart, pageStart + NAVIGATOR_PAGE_SIZE);
  const fragment = document.createDocumentFragment();
  pageIndices.forEach((questionIndex) => {
    const question = state.questions[questionIndex];
    const button = document.createElement("button");
    button.className = "question-number-button";
    button.type = "button";
    button.textContent = String(questionIndex + 1);
    button.dataset.questionIndex = String(questionIndex);
    const answer = state.answers[question.id];
    const status = !state.finishedAt
      ? answer === undefined ? "belum dijawab" : "sudah dijawab"
      : answer === undefined ? "kosong" : answer === question.correctAnswer ? "benar" : "salah";
    button.setAttribute("aria-label", `Buka soal ${questionIndex + 1}, ${status}`);
    button.addEventListener("click", () => goToQuestion(questionIndex));
    fragment.append(button);
  });
  elements.questionGrid.replaceChildren(fragment);

  const pageEnd = Math.min(pageStart + pageIndices.length, visibleIndices.length);
  elements.navigatorPageLabel.textContent = state.finishedAt && state.reviewFilter === "wrong"
    ? `Soal salah ${visibleIndices.length ? pageStart + 1 : 0}–${pageEnd} dari ${visibleIndices.length}`
    : `Soal ${pageStart + 1}–${pageEnd} dari ${state.questions.length}`;
  elements.navigatorPagePrevious.disabled = state.navigatorPage === 0;
  elements.navigatorPageNext.disabled = state.navigatorPage >= pageCount - 1;
}

function renderUnansweredList() {
  const unansweredCount = state.questions.reduce((count, question) =>
    count + (Object.hasOwn(state.answers, question.id) ? 0 : 1), 0);
  elements.unansweredPanel.hidden = Boolean(state.finishedAt) || unansweredCount === 0;
  elements.unansweredCount.textContent = String(unansweredCount);
  const fragment = document.createDocumentFragment();
  state.questions.forEach((question, questionIndex) => {
    if (Object.hasOwn(state.answers, question.id)) return;

    const button = document.createElement("button");
    button.className = "unanswered-link";
    button.type = "button";
    button.textContent = String(questionIndex + 1);
    button.setAttribute("aria-label", `Buka soal ${questionIndex + 1} yang belum dijawab`);
    button.addEventListener("click", () => goToQuestion(questionIndex));
    fragment.append(button);
  });
  elements.unansweredList.replaceChildren(fragment);
}

function renderQuiz() {
  showScreen("quiz");
  elements.finishButton.hidden = Boolean(state.finishedAt);
  renderQuestionGrid();
  renderQuestion();
  renderProgress();
  startTimer();
}

function goToQuestion(index) {
  if (index < 0 || index >= state.questions.length) return;
  state.currentQuestion = index;
  const visiblePosition = visibleQuestionIndices().indexOf(index);
  if (visiblePosition >= 0) {
    state.navigatorPage = Math.floor(visiblePosition / NAVIGATOR_PAGE_SIZE);
  }
  saveState();
  renderQuestionGrid();
  renderQuestion();
  renderProgress();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function navigateRelative(direction) {
  const visibleIndices = visibleQuestionIndices();
  const currentPosition = visibleIndices.indexOf(state.currentQuestion);
  const target = visibleIndices[currentPosition + direction];
  if (target !== undefined) goToQuestion(target);
}

function changeNavigatorPage(direction) {
  const visibleCount = visibleQuestionIndices().length;
  const pageCount = Math.max(1, Math.ceil(visibleCount / NAVIGATOR_PAGE_SIZE));
  state.navigatorPage = Math.max(0, Math.min(state.navigatorPage + direction, pageCount - 1));
  saveState();
  renderQuestionGrid();
  renderProgress();
}

function setReviewFilter(filter) {
  if (!state.finishedAt || (filter === "wrong" && wrongCount() === 0)) return;
  state.reviewFilter = filter;
  state.navigatorPage = 0;
  const visibleIndices = visibleQuestionIndices();
  if (visibleIndices.length && !visibleIndices.includes(state.currentQuestion)) {
    state.currentQuestion = visibleIndices[0];
  }
  renderQuestionGrid();
  renderQuestion();
  renderProgress();
}

function finishSession() {
  const unanswered = state.questions.length - answeredCount();
  if (unanswered > 0 && !window.confirm(`Masih ada ${unanswered} soal yang belum dijawab. Selesaikan latihan sekarang?`)) {
    return;
  }

  state.finishedAt = Date.now();
  hideMotivation();
  state.reviewFilter = "all";
  state.navigatorPage = 0;
  saveState();
  renderResult();
}

function renderResult() {
  window.clearInterval(state.timerInterval);
  showScreen("result");
  const correct = correctCount();
  elements.resultTime.textContent = formatDuration(elapsedTime());
  elements.resultCorrect.textContent = `${correct} dari ${state.questions.length}`;
  elements.resultScore.textContent = `${Math.round((correct / state.questions.length) * 100)}%`;
  elements.resultAnswered.textContent = `${answeredCount()} dari ${state.questions.length}`;
  elements.resultWrong.textContent = `${wrongCount()} soal`;
  elements.resultUnanswered.textContent = `${state.questions.length - answeredCount()} soal`;
  elements.reviewWrongButton.hidden = wrongCount() === 0;
}

function resetSession() {
  if (!window.confirm("Mulai latihan baru? Progres dan jawaban pada sesi ini akan dihapus.")) return;
  window.clearInterval(state.timerInterval);
  state.answers = {};
  state.currentQuestion = 0;
  state.navigatorPage = 0;
  state.reviewFilter = "all";
  state.startedAt = null;
  state.finishedAt = null;
  state.motivationCount = 0;
  hideMotivation();
  localStorage.removeItem(STORAGE_KEY);
  renderHome();
}

function initialize() {
  try {
    const questionBank = window.QUESTION_BANK;
    if (!validQuestionBank(questionBank)) {
      throw new Error("Format questions.js tidak sesuai: setiap soal harus memiliki empat pilihan.");
    }

    state.questionBank = questionBank;
    state.questions = [...questionBank];
    restoreState();
    renderHome();
  } catch (error) {
    console.error("Gagal memuat bank soal.", error);
    elements.errorMessage.textContent = error.message || "Terjadi kesalahan saat memuat bank soal.";
    showScreen("error");
  }
}

elements.startButton.addEventListener("click", () => {
  if (!state.startedAt) {
    state.questions = shuffleQuestions();
    state.currentQuestion = 0;
    state.navigatorPage = 0;
    state.startedAt = Date.now();
  }
  saveState();
  if (state.finishedAt) renderResult();
  else renderQuiz();
});

elements.restartButton.addEventListener("click", resetSession);
elements.previousButton.addEventListener("click", () => navigateRelative(-1));
elements.nextButton.addEventListener("click", () => navigateRelative(1));
elements.navigatorPagePrevious.addEventListener("click", () => changeNavigatorPage(-1));
elements.navigatorPageNext.addEventListener("click", () => changeNavigatorPage(1));
elements.finishButton.addEventListener("click", finishSession);
elements.reviewButton.addEventListener("click", () => {
  state.reviewFilter = "all";
  state.navigatorPage = 0;
  renderQuiz();
});
elements.reviewWrongButton.addEventListener("click", () => {
  state.reviewFilter = "wrong";
  state.navigatorPage = 0;
  const firstWrong = visibleQuestionIndices()[0];
  if (firstWrong !== undefined) state.currentQuestion = firstWrong;
  renderQuiz();
});
elements.reviewAllButton.addEventListener("click", () => setReviewFilter("all"));
elements.reviewWrongFilter.addEventListener("click", () => setReviewFilter("wrong"));
elements.newSessionButton.addEventListener("click", resetSession);
elements.dismissMotivation.addEventListener("click", hideMotivation);
document.addEventListener("visibilitychange", checkMotivation);

initialize();
