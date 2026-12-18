const QUESTIONS = [
  {category:"Science",difficulty:"Easy",question:"What planet is known as the Red Planet?",answer:"Mars",accepted:["mars"]},
  {category:"Science",difficulty:"Medium",question:"What is the chemical symbol for gold?",answer:"Au",accepted:["au","gold symbol"]},
  {category:"Science",difficulty:"Hard",question:"What is the SI unit of electric capacitance?",answer:"Farad",accepted:["farad","farads"]},
  {category:"General Knowledge",difficulty:"Easy",question:"How many sides does a hexagon have?",answer:"6",accepted:["six"]},
  {category:"General Knowledge",difficulty:"Medium",question:"Which is the largest ocean on Earth?",answer:"Pacific Ocean",accepted:["pacific","pacific ocean"]},
  {category:"General Knowledge",difficulty:"Hard",question:"What is the only even prime number?",answer:"2",accepted:["two"]},
  {category:"Technology",difficulty:"Easy",question:"What does CPU stand for?",answer:"Central Processing Unit",accepted:["central processing unit"]},
  {category:"Technology",difficulty:"Medium",question:"Which language is primarily used to style web pages?",answer:"CSS",accepted:["css","cascading style sheets"]},
  {category:"Technology",difficulty:"Hard",question:"What does SQL stand for?",answer:"Structured Query Language",accepted:["structured query language"]},
  {category:"Geography",difficulty:"Easy",question:"What is the capital of Japan?",answer:"Tokyo",accepted:["tokyo"]},
  {category:"Geography",difficulty:"Medium",question:"Which country has the city of Marrakech?",answer:"Morocco",accepted:["morocco"]},
  {category:"Geography",difficulty:"Hard",question:"What is the smallest independent country by area?",answer:"Vatican City",accepted:["vatican city","vatican"]},
  {category:"Logic",difficulty:"Easy",question:"What comes next: 2, 4, 6, 8, ...?",answer:"10",accepted:["ten"]},
  {category:"Logic",difficulty:"Medium",question:"If you overtake the person in second place in a race, what place are you in?",answer:"Second",accepted:["2nd","second place"]},
  {category:"Logic",difficulty:"Hard",question:"A farmer has 17 sheep. All but 9 run away. How many remain?",answer:"9",accepted:["nine"]},
  {category:"Entertainment",difficulty:"Easy",question:"Which superhero is also known as the Dark Knight?",answer:"Batman",accepted:["batman"]},
  {category:"Entertainment",difficulty:"Medium",question:"What is the name of the fictional school in the Harry Potter series?",answer:"Hogwarts",accepted:["hogwarts","hogwarts school"]},
  {category:"Entertainment",difficulty:"Hard",question:"Who wrote the novel '1984'?",answer:"George Orwell",accepted:["george orwell","orwell"]},
  {category:"Science",difficulty:"Easy",question:"What gas do plants absorb from the atmosphere?",answer:"Carbon dioxide",accepted:["carbon dioxide","co2"]},
  {category:"Science",difficulty:"Medium",question:"What is the hardest naturally occurring substance?",answer:"Diamond",accepted:["diamond"]},
  {category:"Science",difficulty:"Hard",question:"Which subatomic particle has a negative electric charge?",answer:"Electron",accepted:["electron","electrons"]},
  {category:"General Knowledge",difficulty:"Easy",question:"How many days are there in a leap year?",answer:"366",accepted:["three hundred sixty six","three hundred and sixty six"]},
  {category:"General Knowledge",difficulty:"Medium",question:"Which instrument measures atmospheric pressure?",answer:"Barometer",accepted:["barometer"]},
  {category:"General Knowledge",difficulty:"Hard",question:"What is the name of the longest side of a right-angled triangle?",answer:"Hypotenuse",accepted:["hypotenuse"]},
  {category:"Technology",difficulty:"Easy",question:"What does URL stand for?",answer:"Uniform Resource Locator",accepted:["uniform resource locator"]},
  {category:"Technology",difficulty:"Medium",question:"What does HTTP stand for?",answer:"Hypertext Transfer Protocol",accepted:["hypertext transfer protocol"]},
  {category:"Geography",difficulty:"Easy",question:"On which continent is Egypt?",answer:"Africa",accepted:["africa"]},
  {category:"Geography",difficulty:"Medium",question:"What is the world's highest mountain above sea level?",answer:"Mount Everest",accepted:["everest","mount everest"]},
  {category:"Logic",difficulty:"Medium",question:"How many months have 28 days?",answer:"12",accepted:["twelve","all"]},
  {category:"Entertainment",difficulty:"Easy",question:"What is the name of Mickey Mouse's dog?",answer:"Pluto",accepted:["pluto"]}
];

function normalizeAnswer(value) {
  return String(value || "").normalize("NFKC").toLowerCase()
    .replace(/[^a-z0-9]+/g, " ").trim().replace(/\s+/g, " ");
}
function makeBotMessage(id, roomId, text, extra = {}) {
  return {
    id: id(), roomId: String(roomId), userId: "quiz-bot", username: "Quiz bot",
    displayName: "Quiz bot", rank: "BOT", avatar: "/quiz-bot-avatar.webp", system: false, isBot: true, isQuizBot: true,
    bot: "Quiz bot", text, reactions: {}, edited: false, deleted: false,
    pinned: false, time: Date.now(), delivered: true, ...extra
  };
}

function createQuizSystem({ pool, io, db, id }) {
  let timer = null;
  let busy = false;

  async function ensureSchema() {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS mc_quiz_state (
        id SMALLINT PRIMARY KEY CHECK (id = 1),
        room_id INTEGER REFERENCES rooms(id) ON DELETE CASCADE,
        active_question_id TEXT,
        question TEXT,
        answer TEXT,
        accepted_answers JSONB NOT NULL DEFAULT '[]'::jsonb,
        category TEXT,
        difficulty TEXT,
        asked_at TIMESTAMPTZ,
        expires_at TIMESTAMPTZ,
        next_question_at TIMESTAMPTZ
      );
      CREATE TABLE IF NOT EXISTS mc_quiz_points_ledger (
        id BIGSERIAL PRIMARY KEY,
        question_id TEXT NOT NULL UNIQUE,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        points INTEGER NOT NULL DEFAULT 15,
        awarded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS mc_quiz_points_user_time_idx
        ON mc_quiz_points_ledger(user_id, awarded_at DESC);
      CREATE INDEX IF NOT EXISTS mc_quiz_points_time_idx
        ON mc_quiz_points_ledger(awarded_at DESC);
      CREATE TABLE IF NOT EXISTS mc_quiz_used_questions (
        normalized_question TEXT PRIMARY KEY,
        question_text TEXT NOT NULL,
        used_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
    const room = await pool.query("SELECT id FROM rooms WHERE LOWER(name)='quiz room' LIMIT 1");
    if (!room.rowCount) throw new Error("Quiz Room was not created.");
    await pool.query(
      "INSERT INTO mc_quiz_state(id,room_id,next_question_at) VALUES(1,$1,NOW()) ON CONFLICT(id) DO UPDATE SET room_id=EXCLUDED.room_id",
      [room.rows[0].id]
    );
    // If the app restarts mid-round, that question must still count as used.
    await pool.query(
      "INSERT INTO mc_quiz_used_questions(normalized_question,question_text) SELECT LOWER(TRIM(REGEXP_REPLACE(question,'[^a-zA-Z0-9]+',' ','g'))),question FROM mc_quiz_state WHERE id=1 AND question IS NOT NULL ON CONFLICT(normalized_question) DO NOTHING"
    );
  }

  async function saveAndBroadcast(message) {
    await pool.query(
      "INSERT INTO room_messages(id,room_id,user_id,data,created_at) VALUES($1,$2,NULL,$3::jsonb,NOW())",
      [message.id, Number(message.roomId), JSON.stringify(message)]
    );
    db.messages ||= [];
    db.messages.push(message);
    io.to("room:" + message.roomId).emit("message", message);
  }

  async function tick() {
    if (busy) return;
    busy = true;
    try {
      const client = await pool.connect();
      const outbound = [];
      try {
        await client.query("BEGIN");
        const stateResult = await client.query("SELECT * FROM mc_quiz_state WHERE id=1 FOR UPDATE");
        if (!stateResult.rowCount) { await client.query("ROLLBACK"); return; }
        const state = stateResult.rows[0];
        const now = Date.now();
        const expiresAt = state.expires_at ? new Date(state.expires_at).getTime() : 0;
        const nextAt = state.next_question_at ? new Date(state.next_question_at).getTime() : 0;

        if (nextAt <= now) {
          // Close an unanswered round visibly before starting the next one.
          if (state.active_question_id && state.question && state.answer) {
            outbound.push(makeBotMessage(id, state.room_id,
              "⏰ Time's up! Nobody answered correctly. The correct answer was " + state.answer + ".",
              { quizAnswerReveal: true, quizQuestionId: String(state.active_question_id), quizCorrectAnswer: state.answer }));
          }

          // Durable history prevents repeats even after Render restarts or redeploys.
          const usedResult = await client.query("SELECT normalized_question FROM mc_quiz_used_questions");
          const usedQuestions = new Set(usedResult.rows.map(row => row.normalized_question));
          const available = QUESTIONS.filter(item => !usedQuestions.has(normalizeAnswer(item.question)));
          if (!available.length) {
            await client.query(
              "UPDATE mc_quiz_state SET active_question_id=NULL,question=NULL,answer=NULL,accepted_answers='[]'::jsonb,category=NULL,difficulty=NULL,asked_at=NULL,expires_at=NULL,next_question_at=NOW()+INTERVAL '100 years' WHERE id=1"
            );
            outbound.push(makeBotMessage(id, state.room_id,
              "📚 I've asked every question in my question bank. I won't repeat any questions.",
              { quizQuestionBankComplete: true }));
          } else {
            const question = available[Math.floor(Math.random() * available.length)];
            await client.query(
              "INSERT INTO mc_quiz_used_questions(normalized_question,question_text) VALUES($1,$2) ON CONFLICT(normalized_question) DO NOTHING",
              [normalizeAnswer(question.question), question.question]
            );
            const questionId = id();
            const askedAt = new Date();
            const next = new Date(now + 60 * 1000);
            await client.query(
              `UPDATE mc_quiz_state SET active_question_id=$1,question=$2,answer=$3,accepted_answers=$4::jsonb,
               category=$5,difficulty=$6,asked_at=$7,expires_at=$8,next_question_at=$9 WHERE id=1`,
              [questionId, question.question, question.answer, JSON.stringify([question.answer, ...(question.accepted || [])]), question.category, question.difficulty, askedAt, next, next]
            );
            outbound.push(makeBotMessage(id, state.room_id,
              question.question,
              { quizQuestion: true, quizQuestionId: questionId }));
          }
        }
        for (const message of outbound) {
          await client.query(
            "INSERT INTO room_messages(id,room_id,user_id,data,created_at) VALUES($1,$2,NULL,$3::jsonb,NOW())",
            [message.id, Number(message.roomId), JSON.stringify(message)]
          );
        }
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK").catch(() => {});
        throw error;
      } finally { client.release(); }
      for (const message of outbound) {
        db.messages ||= [];
        db.messages.push(message);
        io.to("room:" + message.roomId).emit("message", message);
      }
    } catch (error) {
      console.error("[QUIZ] scheduler failed:", error?.message || error);
    } finally { busy = false; }
  }

  async function handleAnswer(roomId, userId, rawAnswer, user) {
    const stateResult = await pool.query(
      "SELECT * FROM mc_quiz_state WHERE id=1 AND room_id=$1 AND active_question_id IS NOT NULL",
      [Number(roomId)]
    );
    if (!stateResult.rowCount) return false;
    const state = stateResult.rows[0];
    const accepted = Array.isArray(state.accepted_answers) ? state.accepted_answers : [];
    const guess = normalizeAnswer(rawAnswer);
    if (!guess || !accepted.some(answer => normalizeAnswer(answer) === guess)) return false;

    const client = await pool.connect();
    let won = false;
    let totalPoints = 0;
    try {
      await client.query("BEGIN");
      const claimed = await client.query(
        "UPDATE mc_quiz_state SET active_question_id=NULL,question=NULL,answer=NULL,accepted_answers='[]'::jsonb,category=NULL,difficulty=NULL,asked_at=NULL,expires_at=NULL WHERE id=1 AND active_question_id=$1 AND next_question_at > NOW() RETURNING id",
        [state.active_question_id]
      );
      if (claimed.rowCount) {
        const award = await client.query(
          "INSERT INTO mc_quiz_points_ledger(question_id,user_id,points) VALUES($1,$2,15) ON CONFLICT(question_id) DO NOTHING RETURNING id",
          [state.active_question_id, Number(userId)]
        );
        won = award.rowCount === 1;
        if (won) {
          const total = await client.query(
            "SELECT COALESCE(SUM(points),0)::int AS total_points FROM mc_quiz_points_ledger WHERE user_id=$1",
            [Number(userId)]
          );
          totalPoints = Number(total.rows[0]?.total_points || 0);
        }
      }
      await client.query(won ? "COMMIT" : "ROLLBACK");
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      throw error;
    } finally { client.release(); }
    if (!won) return false;

    const winner = String(user?.displayName || user?.username || "A player");
    const message = makeBotMessage(id, roomId,
      "🏆 " + winner + " wins this round! Their total is now " + totalPoints + " Quiz Points. Answer: " + state.answer + ".",
      { quizWinner: true, quizWinnerId: String(userId), quizWinnerDisplayName: winner, quizPointsAwarded: 15 });
    await saveAndBroadcast(message);
    io.emit("quiz:leaderboard-updated", { roomId: String(roomId) });
    return true;
  }

  async function leaderboard(period = "all-time") {
    const where = period === "daily" ? "AND awarded_at >= date_trunc('day', NOW())"
      : period === "weekly" ? "AND awarded_at >= date_trunc('week', NOW())" : "";
    const result = await pool.query(
      `SELECT user_id, SUM(points)::int AS points
       FROM mc_quiz_points_ledger WHERE TRUE ${where}
       GROUP BY user_id ORDER BY points DESC, user_id ASC LIMIT 50`
    );
    return result.rows.map(row => {
      const user = (db.users || []).find(item => String(item.id) === String(row.user_id));
      return user ? { id: String(user.id), username: user.username, displayName: user.displayName || user.username,
        avatar: user.avatar || "", rank: user.rank || "MEMBER", points: Number(row.points || 0) } : null;
    }).filter(Boolean);
  }

  async function start() {
    if (timer) clearInterval(timer);
    await tick();
    timer = setInterval(tick, 5000);
    timer.unref?.();
  }

  return { ensureSchema, start, handleAnswer, leaderboard };
}

module.exports = { createQuizSystem };
