export interface FormActionState {
  message: string;
  inviteCode?: string;
  details?: {
    count?: number;
    delivered?: number;
    failed?: number;
    removed?: number;
  };
}
