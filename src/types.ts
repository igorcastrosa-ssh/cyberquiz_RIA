export type Question = {
  id: number;
  question: string;
  options: string[];
};

export type ReviewedQuestion = Question & {
  selected_answer: number;
  correct_answer: number;
  explanation: string;
};

export type QuizResult = {
  attempt_id: string;
  score: number;
  total: number;
  review: ReviewedQuestion[];
};

export type Attempt = {
  id: string;
  score: number;
  total: number;
  created_at: string;
};

export type LeaderboardEntry = {
  player: string;
  best_score: number;
};