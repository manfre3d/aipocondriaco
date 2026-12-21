export interface Message {
  role: 'doctor' | 'patient';
  /** HTML for the doctor, plain text for the patient. */
  text: string;
  /** The doctor stepped out of character because the symptom may be real. */
  serious?: boolean;
}

export type PatientRecord = Record<string, string | number>;

export interface Portrait {
  image_url: string;
  title: string;
  description: string;
}

export type StreamEvent = { delta: string } | { serious: true };
