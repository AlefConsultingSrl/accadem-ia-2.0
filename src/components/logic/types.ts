import type { Tables } from "@/integrations/supabase/types";

export type QuestionRow = Tables<"questions">;
export type AreaRow = Tables<"areas">;

export interface AreaWithQuestions extends AreaRow {
  questions: QuestionRow[];
}

export interface LocalConnection {
  id: string;
  area_id: string;
  question_from_id: string;
  question_to_id: string;
  logic_text: string;
  isNew: boolean;
}

export interface NodePosition {
  id: string;
  x: number;
  y: number;
  type: "area" | "question";
  areaId: string;
  label: string;
  fullText: string;
}
