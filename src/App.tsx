import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "./supabase";
import Quiz from "./components/Quiz";
import type { Attempt, LeaderboardEntry } from "./types";
import "./App.css";

type Page = "quiz" | "history" | "leaderboard";

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState("");

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setUser(session?.user ?? null);
        setAuthLoading(false);
      }
    );

    return () => {
      data.subscription.unsubscribe();
    };
  }, []);

  async function signIn() {
    setAuthBusy(true);
    setAuthError("");

    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "github",
        options: {
          redirectTo:
            window.location.origin + import.meta.env.BASE_URL,
        },
      });

      if (error) throw error;
    } catch (error) {
      setAuthError(
        error instanceof Error ? error.message : String(error)
      );
    } finally {
      setAuthBusy(false);
    }
  }

  async function signOut() {
    setAuthBusy(true);
    setAuthError("");

    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
    } catch (error) {
      setAuthError(
        error instanceof Error ? error.message : String(error)
      );
    } finally {
      setAuthBusy(false);
    }
  }

  return (
    <main className="app">
      <header>
        <h1>CyberQuiz</h1>
        <p>Test your cybersecurity knowledge, one question at a time.</p>
      </header>

      {authError && (
        <p className="error" role="alert">
          {authError}
        </p>
      )}

      {authLoading ? (
        <p role="status">Checking sign-in...</p>
      ) : user ? (
        <>
          <div className="account">
            <span>
              Signed in as{" "}
              <strong>
                {user.user_metadata.user_name ?? "Player"}
              </strong>
            </span>

            <button disabled={authBusy} onClick={signOut}>
              Sign out
            </button>
          </div>

          <Dashboard key={user.id} userId={user.id} />
        </>
      ) : (
        <section className="card">
          <h2>Welcome to CyberQuiz</h2>
          <p>
            Answer 10 questions about phishing, passwords, networking,
            and more. Review your answers and track your progress.
          </p>
          <p>Sign in to play and save your scores.</p>

          <button disabled={authBusy} onClick={signIn}>
            {authBusy ? "Connecting..." : "Sign in with GitHub"}
          </button>
        </section>
      )}

      <footer>CyberQuiz · Rich Internet Applications Final Project</footer>
    </main>
  );
}

function Dashboard({ userId }: { userId: string }) {
  const [page, setPage] = useState<Page>("quiz");

  return (
    <>
      <nav aria-label="Main navigation">
        <button
          aria-current={page === "quiz" ? "page" : undefined}
          onClick={() => setPage("quiz")}
        >
          Quiz
        </button>

        <button
          aria-current={page === "history" ? "page" : undefined}
          onClick={() => setPage("history")}
        >
          My scores
        </button>

        <button
          aria-current={page === "leaderboard" ? "page" : undefined}
          onClick={() => setPage("leaderboard")}
        >
          Leaderboard
        </button>
      </nav>

      {/* Keep the quiz mounted so changing tabs preserves answers. */}
      <div hidden={page !== "quiz"}>
        <Quiz />
      </div>

      {page === "history" && <History userId={userId} />}
      {page === "leaderboard" && <Leaderboard userId={userId} />}
    </>
  );
}

function History({ userId }: { userId: string }) {
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [best, setBest] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadHistory() {
      try {
        const [recent, highest] = await Promise.all([
          supabase
            .from("quiz_attempts")
            .select("id, score, total, created_at")
            .eq("user_id", userId)
            .order("created_at", { ascending: false })
            .limit(50),

          supabase
            .from("quiz_attempts")
            .select("score")
            .eq("user_id", userId)
            .order("score", { ascending: false })
            .limit(1),
        ]);

        if (recent.error) throw recent.error;
        if (highest.error) throw highest.error;

        if (active) {
          setAttempts(recent.data ?? []);
          setBest(highest.data?.[0]?.score ?? null);
        }
      } catch (error) {
        if (active) {
          setError(
            error instanceof Error ? error.message : String(error)
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadHistory();

    return () => {
      active = false;
    };
  }, [userId]);

  if (loading) return <p role="status">Loading your scores...</p>;
  if (error) return <p role="alert" className="error">{error}</p>;

  return (
    <section className="card">
      <h2>My scores</h2>

      {attempts.length === 0 ? (
        <p>Complete a quiz to see your scores here.</p>
      ) : (
        <>
          <p><strong>Personal best: {best}/10</strong></p>
          <p>Your latest 50 attempts are shown below.</p>

          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Score</th>
              </tr>
            </thead>

            <tbody>
              {attempts.map((attempt) => (
                <tr key={attempt.id}>
                  <td>
                    {new Date(attempt.created_at).toLocaleString()}
                  </td>
                  <td>{attempt.score}/{attempt.total}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </section>
  );
}

function Leaderboard({ userId }: { userId: string }) {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadLeaderboard() {
      try {
        const { data, error } = await supabase.rpc(
          "get_quiz_leaderboard"
        );

        if (error) throw error;
        if (active) setEntries(data ?? []);
      } catch (error) {
        if (active) {
          setError(
            error instanceof Error ? error.message : String(error)
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadLeaderboard();

    return () => {
      active = false;
    };
  }, []);

  if (loading) return <p role="status">Loading leaderboard...</p>;
  if (error) return <p role="alert" className="error">{error}</p>;

  return (
    <section className="card">
      <h2>Leaderboard</h2>
      <p>Top 10 players by best score. Equal scores are ties.</p>
      <p>Your player label: Player-{userId.slice(0, 8)}</p>

      {entries.length === 0 ? (
        <p>No scores yet. Finish a quiz to get started!</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Rank</th>
              <th>Player</th>
              <th>Best score</th>
            </tr>
          </thead>

          <tbody>
            {entries.map((entry) => (
              <tr key={entry.player}>
                <td>
                  {entries.findIndex(
                    (item) => item.best_score === entry.best_score
                  ) + 1}
                </td>
                <td>{entry.player}</td>
                <td>{entry.best_score}/10</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}