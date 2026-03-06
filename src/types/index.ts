export type Status = 'todo' | 'in_progress' | 'done';

export interface CardType {
  id: number;
  sliceId: number;
  title: string;
  description: string | null;
  status: Status;
  difficulty: number | null;
  estimatedHours: number | null;
  realHours: number | null;
  startedAt: Date | null;
  completedAt: Date | null;
}
