import { useEffect, useRef, useState } from "react";
import { supabase } from "../supabase";
import type { Question, QuizResult } from "../types";

export default function Quiz() {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<number[]>([]);
  const [current, setCurrent] = useState(0);
  const [result, setResult] = useState<QuizResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  // Prevent overlapping submissions from repeated clicks.
  const submissionInProgress = useRef(false);

  useEffect(() => {
    let active = true;

    async function loadQuestions() {
      try {
        const { data, error } = await supabase
          .from("quiz_questions")
          .select("id, question, options")
          .gte("id", 1)
          .lte("id", 10)
          .order("id");

        if (error) throw error;
        if (!data || data.length !== 10) {
          throw new Error("Expected 10 questions. Check your database.");
        }

        if (active) {
          setQuestions(data);
          setAnswers(Array(data.length).fill(-1));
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

    void loadQuestions();

    return () => {
      active = false;
    };
  }, []);

  function chooseAnswer(optionIndex: number) {
    setAnswers((previous) =>
      previous.map((answer, index) =>
        index === current ? optionIndex : answer
      )
    );
  }

  async function submitQuiz() {
    if (
      submissionInProgress.current ||
      answers.some((answer) => answer === -1)
    ) {
      return;
    }

    submissionInProgress.current = true;
    setSubmitting(true);
    setError("");

    try {
      const { data, error } = await supabase.rpc("submit_quiz", {
        p_answers: answers,
      });

      if (error) throw error;
      if (!data) throw new Error("No result was returned.");

      setResult(data as QuizResult);
    } catch (error) {
      setError(
        error instanceof Error ? error.message : String(error)
      );
    } finally {
      submissionInProgress.current = false;
      setSubmitting(false);
    }
  }

  function restartQuiz() {
    setAnswers(Array(questions.length).fill(-1));
    setCurrent(0);
    setResult(null);
    setError("");
  }

  if (loading) {
    return <p role="status">Loading questions...</p>;
  }

  if (questions.length === 0) {
    return <p role="alert">{error || "No questions available."}</p>;
  }

  if (result) {
    return (
      <section>
        <div className="card">
          <h2>Quiz complete!</h2>
          <p className="score">
            {result.score} / {result.total}
          </p>
          <p>Your score has been saved.</p>
          <button onClick={restartQuiz}>Try again</button>
        </div>

        <h2>Review your answers</h2>

        {result.review.map((question) => {
          const correct =
            question.selected_answer === question.correct_answer;

          return (
            <article className="card" key={question.id}>
              <h3>
                {question.id}. {question.question}
              </h3>

              <p className={correct ? "correct" : "incorrect"}>
                {correct ? "Correct" : "Incorrect"}
              </p>

              <p>
                Your answer:{" "}
                {question.options[question.selected_answer]}
              </p>

              {!correct && (
                <p>
                  Correct answer:{" "}
                  {question.options[question.correct_answer]}
                </p>
              )}

              <p>{question.explanation}</p>
            </article>
          );
        })}
      </section>
    );
  }

  const question = questions[current];

  return (
    <section className="card">
      <p>
        Question {current + 1} of {questions.length}
      </p>

      <progress
        value={current + 1}
        max={questions.length}
        aria-label="Quiz progress"
      />

      <h2>{question.question}</h2>

      <div className="options">
        {question.options.map((option, index) => (
          <button
            key={index}
            className={
              answers[current] === index
                ? "option selected"
                : "option"
            }
            aria-pressed={answers[current] === index}
            disabled={submitting}
            onClick={() => chooseAnswer(index)}
          >
            {option}
          </button>
        ))}
      </div>

      <div className="button-row">
        <button
          disabled={current === 0 || submitting}
          onClick={() => setCurrent(current - 1)}
        >
          Previous
        </button>

        {current < questions.length - 1 ? (
          <button
            disabled={answers[current] === -1}
            onClick={() => setCurrent(current + 1)}
          >
            Next
          </button>
        ) : (
          <button
            disabled={submitting || answers.includes(-1)}
            onClick={submitQuiz}
          >
            {submitting ? "Saving..." : "Submit quiz"}
          </button>
        )}
      </div>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}